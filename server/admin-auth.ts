import type { DatabaseDriver } from './repository.ts';

export type AdminSecrets = { ADMIN_KEY_HASH?: string; IP_HASH_SALT?: string };
const cookieName = '__Host-barghino-admin';
const encoder = new TextEncoder();
const lifetime = 60 * 60;
export async function digest(value: string) {
  const buffer = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
function token() {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}
function cookie(request: Request) {
  return request.headers
    .get('cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1);
}
const response = (body: unknown, status = 200, session?: string, expiry = lifetime) =>
  Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...(session !== undefined
        ? {
            'Set-Cookie': `${cookieName}=${session}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${expiry}`,
          }
        : {}),
    },
  });

export class AdminAuth {
  constructor(
    private db: DatabaseDriver,
    private secrets: AdminSecrets,
    private now = () => Math.floor(Date.now() / 1000),
  ) {}
  private configured() {
    return (
      /^[a-f0-9]{64}$/.test(this.secrets.ADMIN_KEY_HASH ?? '') &&
      (this.secrets.IP_HASH_SALT?.length ?? 0) >= 32
    );
  }
  async authenticate(request: Request) {
    if (!this.configured() || new URL(request.url).protocol !== 'https:') return null;
    const session = cookie(request);
    if (!session || !/^[A-Za-z0-9_-]{43}$/.test(session)) return null;
    const rows = await this.db.all<{ digest: string }>(
      'SELECT digest FROM admin_sessions WHERE digest=? AND key_version=? AND expires>? LIMIT 1',
      [await digest(session), this.secrets.ADMIN_KEY_HASH as string, this.now()],
    );
    return rows.length ? { email: 'Administrator', local: false } : null;
  }
  async handle(request: Request): Promise<Response | null> {
    const path = new URL(request.url).pathname.replace(/\/$/, '');
    if (!['/api/auth/login', '/api/auth/logout'].includes(path)) return null;
    if (request.method !== 'POST') return response({ error: 'POST required' }, 405);
    if (new URL(request.url).protocol !== 'https:')
      return response({ error: 'Secure connection required' }, 403);
    const fetchSite = request.headers.get('sec-fetch-site');
    if (
      request.headers.get('origin') !== new URL(request.url).origin ||
      (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none')
    )
      return response({ error: 'Cross-origin request rejected' }, 403);
    if (!this.configured())
      return response(
        {
          error:
            'Administrator sign-in is not configured. Set ADMIN_KEY_HASH and IP_HASH_SALT in Worker secrets.',
        },
        503,
      );
    const now = this.now();
    if (path.endsWith('/logout')) {
      const session = cookie(request);
      if (session && /^[A-Za-z0-9_-]{43}$/.test(session))
        await this.db.run('DELETE FROM admin_sessions WHERE digest=?', [await digest(session)]);
      return response({ signedOut: true }, 200, '', 0);
    }
    const window = Math.floor(now / 900);
    const reserve = async (bucket: string, max: number) =>
      (
        await this.db.all<{ count: number }>(
          'INSERT INTO admin_login_limits(bucket,count,expires) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 WHERE count<? RETURNING count',
          [bucket, (window + 1) * 900, max],
        )
      ).length > 0;
    // Check the global cap before allocating an IP bucket; rejected IP attempts do not consume it.
    const global = await this.db.all<{ count: number }>(
      'SELECT count FROM admin_login_limits WHERE bucket=?',
      [`global:${window}`],
    );
    if ((global[0]?.count ?? 0) >= 50)
      return response({ error: 'Too many sign-in attempts. Try again after 15 minutes.' }, 429);
    const fingerprint = await digest(
      `${this.secrets.IP_HASH_SALT}:${request.headers.get('cf-connecting-ip') ?? 'unknown'}`,
    );
    if (!(await reserve(`${fingerprint}:${window}`, 5)))
      return response({ error: 'Too many sign-in attempts. Try again after 15 minutes.' }, 429);
    if (!(await reserve(`global:${window}`, 50)))
      return response({ error: 'Too many sign-in attempts. Try again after 15 minutes.' }, 429);
    if (!request.headers.get('content-type')?.startsWith('application/json'))
      return response({ error: 'JSON required' }, 415);
    if (Number(request.headers.get('content-length')) > 256)
      return response({ error: 'Request too large' }, 413);
    const reader = request.body?.getReader();
    if (!reader) return response({ error: 'Invalid sign-in' }, 400);
    let body = '',
      bytes = 0;
    try {
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.length;
        if (bytes > 256) {
          await reader.cancel();
          return response({ error: 'Request too large' }, 413);
        }
        body += decoder.decode(value, { stream: true });
      }
      body += decoder.decode();
    } finally {
      reader.releaseLock();
    }
    let key: unknown;
    try {
      key = JSON.parse(body).key;
    } catch {
      return response({ error: 'Invalid sign-in' }, 400);
    }
    if (typeof key !== 'string' || !/^bg_[A-Za-z0-9_-]{43}$/.test(key))
      return response({ error: 'Invalid administrator key' }, 401);
    const hash = await digest(key);
    let different = 0;
    for (let i = 0; i < 64; i++)
      different |= hash.charCodeAt(i) ^ (this.secrets.ADMIN_KEY_HASH as string).charCodeAt(i);
    if (different) return response({ error: 'Invalid administrator key' }, 401);
    const session = token();
    // Rotate the browser's previous session and prune only expired rows.
    const old = cookie(request);
    await this.db.batch([
      {
        sql: 'DELETE FROM admin_sessions WHERE expires<=? OR digest=?',
        args: [now, old && /^[A-Za-z0-9_-]{43}$/.test(old) ? await digest(old) : ''],
      },
      { sql: 'DELETE FROM admin_login_limits WHERE expires<=?', args: [now] },
      {
        sql: 'INSERT INTO admin_sessions(digest,key_version,expires) VALUES (?,?,?)',
        args: [await digest(session), hash, now + lifetime],
      },
    ]);
    return response({ signedIn: true }, 200, session);
  }
}
