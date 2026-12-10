import type { DatabaseDriver } from './repository.ts';
import { digest } from './admin-auth.ts';
import type {
  ClientAccount,
  ClientProject,
  ProjectStage,
} from '../src/shared/config/client-project.ts';

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const sessionPattern = /^[A-Za-z0-9_-]{43}$/;
const lifetime = 8 * 60 * 60;
const randomToken = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
class PortalError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function text(value: unknown, max: number, required = false): string {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim()))
    throw new PortalError(400, 'Invalid project fields');
  return value.trim();
}
async function body(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    throw new PortalError(415, 'JSON required');
  const reader = request.body?.getReader();
  if (!reader) throw new PortalError(400, 'Request body required');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.byteLength;
      if (size > 32768) {
        await reader.cancel();
        throw new PortalError(413, 'Request too large');
      }
      chunks.push(next.value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new PortalError(400, 'Invalid JSON');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data))
    throw new PortalError(400, 'Invalid JSON');
  return data as Record<string, unknown>;
}
type Options = {
  salt?: string;
  local?: boolean;
  authenticateAdmin: (request: Request) => Promise<unknown>;
  now?: () => number;
};

export class ClientProjects {
  private now: () => number;
  private cookieName: string;
  constructor(
    private db: DatabaseDriver,
    private options: Options,
  ) {
    this.now = options.now ?? (() => Math.floor(Date.now() / 1000));
    this.cookieName = options.local ? 'barghino-client-local' : '__Host-barghino-client';
  }
  private transport(request: Request) {
    const url = new URL(request.url);
    return (
      url.protocol === 'https:' ||
      (this.options.local === true &&
        url.protocol === 'http:' &&
        ['127.0.0.1', 'localhost'].includes(url.hostname))
    );
  }
  private response(data: unknown, status = 200, session?: string, maxAge = lifetime) {
    return Response.json(data, {
      status,
      headers: {
        'Cache-Control': 'no-store, private',
        'X-Robots-Tag': 'noindex, nofollow',
        'X-Content-Type-Options': 'nosniff',
        ...(session !== undefined
          ? {
              'Set-Cookie': `${this.cookieName}=${session}; Path=/; HttpOnly;${this.options.local ? '' : ' Secure;'} SameSite=Strict; Max-Age=${maxAge}`,
            }
          : {}),
      },
    });
  }
  private cookie(request: Request) {
    return request.headers
      .get('cookie')
      ?.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${this.cookieName}=`))
      ?.slice(this.cookieName.length + 1);
  }
  private async client(request: Request): Promise<ClientAccount | null> {
    if (!this.transport(request)) return null;
    const session = this.cookie(request);
    if (!session || !sessionPattern.test(session)) return null;
    const rows = await this.db.all<ClientAccount>(
      'SELECT a.id,a.name,a.created_at AS createdAt FROM client_sessions s JOIN client_accounts a ON a.id=s.client_id WHERE s.digest=? AND s.key_version=a.key_hash AND s.expires>? LIMIT 1',
      [await digest(session), this.now()],
    );
    return rows[0] ?? null;
  }
  private async projects(clientId?: string) {
    const rows = await this.db.all<{ data: string }>(
      clientId
        ? 'SELECT data FROM client_projects WHERE client_id=? ORDER BY updated_at DESC LIMIT 100'
        : 'SELECT data FROM client_projects ORDER BY updated_at DESC LIMIT 500',
      clientId ? [clientId] : [],
    );
    return rows.map((row) => JSON.parse(row.data) as ClientProject);
  }
  private async reserve(request: Request) {
    if (!this.options.local && (this.options.salt?.length ?? 0) < 32)
      throw new PortalError(503, 'Client sign-in is not configured');
    const window = Math.floor(this.now() / 900);
    const global = `client-global:${window}`;
    const count = await this.db.all<{ count: number }>(
      'SELECT count FROM admin_login_limits WHERE bucket=?',
      [global],
    );
    if ((count[0]?.count ?? 0) >= 100)
      throw new PortalError(429, 'Too many attempts. Try again after 15 minutes.');
    const ip = await digest(
      `${this.options.salt ?? 'loopback-preview'}:${request.headers.get('cf-connecting-ip') ?? 'unknown'}`,
    );
    const reserve = async (bucket: string, max: number) =>
      (
        await this.db.all(
          'INSERT INTO admin_login_limits(bucket,count,expires) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 WHERE count<? RETURNING count',
          [bucket, (window + 1) * 900, max],
        )
      ).length > 0;
    if (!(await reserve(`client:${ip}:${window}`, 10)) || !(await reserve(global, 100)))
      throw new PortalError(429, 'Too many attempts. Try again after 15 minutes.');
  }
  async handle(request: Request): Promise<Response | null> {
    const path = new URL(request.url).pathname.replace(/\/$/, '');
    const admin = path.startsWith('/api/admin/client-');
    if (!admin && !path.startsWith('/api/client/')) return null;
    try {
      if (!this.transport(request)) throw new PortalError(403, 'Secure connection required');
      if (admin && !(await this.options.authenticateAdmin(request)))
        throw new PortalError(401, 'Administrator sign-in required');
      if (!['GET', 'POST'].includes(request.method))
        throw new PortalError(405, 'Method not allowed');
      if (request.method === 'POST') {
        const site = request.headers.get('sec-fetch-site');
        if (
          request.headers.get('origin') !== new URL(request.url).origin ||
          (site && site !== 'same-origin' && site !== 'none')
        )
          throw new PortalError(403, 'Cross-origin request rejected');
      }
      if (path === '/api/client/login' && request.method === 'POST') {
        await this.reserve(request);
        const data = await body(request);
        const key = typeof data.key === 'string' ? data.key : '';
        const match = key.match(/^bc_([a-f0-9-]{36})_([A-Za-z0-9_-]{43})$/);
        if (!match || !uuid.test(match[1])) throw new PortalError(401, 'Invalid client access key');
        const hash = await digest(key);
        const accounts = await this.db.all<{ id: string; key_hash: string }>(
          'SELECT id,key_hash FROM client_accounts WHERE id=?',
          [match[1]],
        );
        let difference = 0;
        const stored = accounts[0]?.key_hash ?? '';
        const validHash = /^[a-f0-9]{64}$/.test(stored);
        const expected = validHash ? stored : '0'.repeat(64);
        for (let index = 0; index < 64; index++)
          difference |= expected.charCodeAt(index) ^ hash.charCodeAt(index);
        if (!accounts.length || !validHash || difference)
          throw new PortalError(401, 'Invalid client access key');
        const session = randomToken();
        await this.db.batch([
          { sql: 'DELETE FROM client_sessions WHERE expires<=?', args: [this.now()] },
          { sql: 'DELETE FROM admin_login_limits WHERE expires<=?', args: [this.now()] },
          {
            sql: 'DELETE FROM client_sessions WHERE digest=?',
            args: [await digest(this.cookie(request) ?? '')],
          },
          {
            sql: 'INSERT INTO client_sessions(digest,client_id,key_version,expires) VALUES (?,?,?,?)',
            args: [await digest(session), match[1], hash, this.now() + lifetime],
          },
        ]);
        return this.response({ signedIn: true }, 200, session);
      }
      if (path === '/api/client/logout' && request.method === 'POST') {
        const session = this.cookie(request);
        if (session && sessionPattern.test(session))
          await this.db.run('DELETE FROM client_sessions WHERE digest=?', [await digest(session)]);
        return this.response({ signedOut: true }, 200, '', 0);
      }
      if (!admin) {
        const client = await this.client(request);
        if (!client) throw new PortalError(401, 'Client sign-in required');
        if (path === '/api/client/projects' && request.method === 'GET')
          return this.response({ client, projects: await this.projects(client.id) });
        throw new PortalError(404, 'Not found');
      }
      if (path === '/api/admin/client-projects' && request.method === 'GET') {
        const accounts = await this.db.all<ClientAccount>(
          'SELECT id,name,created_at AS createdAt FROM client_accounts ORDER BY created_at DESC LIMIT 500',
        );
        return this.response({ accounts, projects: await this.projects() });
      }
      if (path === '/api/admin/client-accounts' && request.method === 'POST') {
        const data = await body(request);
        const name = text(data.name, 120, true);
        const id = crypto.randomUUID();
        const key = `bc_${id}_${randomToken()}`;
        const createdAt = new Date(this.now() * 1000).toISOString();
        await this.db.run(
          'INSERT INTO client_accounts(id,name,key_hash,created_at) VALUES (?,?,?,?)',
          [id, name, await digest(key), createdAt],
        );
        return this.response({ account: { id, name, createdAt }, key }, 201);
      }
      const action = path.match(
        /^\/api\/admin\/client-accounts\/([a-f0-9-]{36})\/(rotate|revoke)$/,
      );
      if (action && request.method === 'POST') {
        const key = action[2] === 'rotate' ? `bc_${action[1]}_${randomToken()}` : null;
        const changes = await this.db.batch([
          {
            sql: 'UPDATE client_accounts SET key_hash=? WHERE id=?',
            args: [key ? await digest(key) : 'revoked', action[1]],
          },
          { sql: 'DELETE FROM client_sessions WHERE client_id=?', args: [action[1]] },
        ]);
        if (!changes[0]) throw new PortalError(404, 'Account not found');
        return this.response({ key, revoked: key === null });
      }
      if (path === '/api/admin/client-projects' && request.method === 'POST') {
        const data = await body(request);
        const clientId = text(data.clientId, 36, true);
        if (!uuid.test(clientId)) throw new PortalError(400, 'Invalid client');
        if (!Array.isArray(data.stages) || data.stages.length < 1 || data.stages.length > 12)
          throw new PortalError(400, 'Choose 1–12 project stages');
        const stages: ProjectStage[] = data.stages.map((value: unknown) => {
          if (!value || typeof value !== 'object' || Array.isArray(value))
            throw new PortalError(400, 'Invalid stage');
          const stage = value as Record<string, unknown>;
          const id = text(stage.id, 36, true);
          if (!uuid.test(id) || !['pending', 'active', 'done'].includes(stage.state as string))
            throw new PortalError(400, 'Invalid stage');
          return {
            id,
            title: text(stage.title, 140, true),
            state: stage.state as ProjectStage['state'],
            note: text(stage.note, 1800),
          };
        });
        if (
          new Set(stages.map((stage) => stage.id)).size !== stages.length ||
          stages.filter((stage) => stage.state === 'active').length > 1
        )
          throw new PortalError(400, 'Stage IDs must be unique; use one current stage');
        const id = data.id === undefined ? crypto.randomUUID() : text(data.id, 36, true);
        const expected = data.revision === undefined ? null : text(data.revision, 36, true);
        if (!uuid.test(id) || (expected !== null && !uuid.test(expected)))
          throw new PortalError(400, 'Invalid project revision');
        const accounts = await this.db.all('SELECT id FROM client_accounts WHERE id=?', [clientId]);
        if (!accounts.length) throw new PortalError(400, 'Client account not found');
        const project: ClientProject = {
          id,
          clientId,
          title: text(data.title, 180, true),
          location: text(data.location, 180),
          summary: text(data.summary, 3000),
          stages,
          revision: crypto.randomUUID(),
          updatedAt: new Date(this.now() * 1000).toISOString(),
        };
        const changed = await this.db.run(
          expected === null
            ? 'INSERT INTO client_projects(id,client_id,data,revision,updated_at) VALUES (?,?,?,?,?) ON CONFLICT(id) DO NOTHING'
            : 'UPDATE client_projects SET data=?,revision=?,updated_at=? WHERE id=? AND client_id=? AND revision=?',
          expected === null
            ? [id, clientId, JSON.stringify(project), project.revision, project.updatedAt]
            : [
                JSON.stringify(project),
                project.revision,
                project.updatedAt,
                id,
                clientId,
                expected,
              ],
        );
        if (!changed)
          throw new PortalError(409, 'Project changed in another session. Reload before saving.');
        return this.response(project, expected === null ? 201 : 200);
      }
      throw new PortalError(404, 'Not found');
    } catch (error) {
      if (error instanceof PortalError)
        return this.response({ error: error.message }, error.status);
      return this.response({ error: 'Client service is temporarily unavailable.' }, 503);
    }
  }
}
