import { afterEach, describe, it, expect } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { localRepository } from '../../server/local';
import { AdminAuth, digest } from '../../server/admin-auth';

const resources: { directory: string; close: () => void }[] = [];
afterEach(async () => {
  for (const item of resources.splice(0)) {
    item.close();
    await rm(item.directory, { recursive: true, force: true });
  }
});
async function setup() {
  const directory = await mkdtemp(join(tmpdir(), 'barghino-auth-'));
  const local = await localRepository(directory);
  resources.push({ directory, close: local.close });
  const key = `bg_${randomBytes(32).toString('base64url')}`;
  const secrets = {
    ADMIN_KEY_HASH: await digest(key),
    IP_HASH_SALT: randomBytes(32).toString('hex'),
  };
  let now = 100000;
  const auth = new AdminAuth(local.repository.db, secrets, () => now);
  const request = (
    path = '/login',
    body: unknown = { key },
    origin = 'https://test.example',
    cookie = '',
  ) =>
    new Request(`https://test.example/api/auth${path}`, {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        'cf-connecting-ip': '127.0.0.1',
        Cookie: cookie,
      },
      body: JSON.stringify(body),
    });
  return {
    auth,
    key,
    request,
    db: local.repository.db,
    secrets,
    advance: (seconds: number) => {
      now += seconds;
    },
  };
}

describe('D1 administrator sessions without an external access service', () => {
  it('issues a secure opaque cookie, stores only its digest, revokes logout and rejects replay', async () => {
    const { auth, request, db } = await setup();
    const response = await auth.handle(request());
    expect(response?.status).toBe(200);
    const setCookie = response?.headers.get('set-cookie') as string;
    expect(setCookie).toContain('HttpOnly; Secure; SameSite=Strict');
    expect(setCookie).toContain('Max-Age=3600');
    const cookie = setCookie.split(';')[0];
    const protectedRequest = new Request('https://test.example/api/admin/posts', {
      headers: { Cookie: cookie },
    });
    expect(await auth.authenticate(protectedRequest)).toEqual({
      email: 'Administrator',
      local: false,
    });
    const rows = await db.all<{ digest: string }>('SELECT digest FROM admin_sessions');
    expect(rows).toHaveLength(1);
    expect(cookie).not.toContain(rows[0].digest);
    expect(
      (await auth.handle(request('/logout', {}, 'https://test.example', cookie)))?.status,
    ).toBe(200);
    expect(await auth.authenticate(protectedRequest)).toBeNull();
  });
  it('rejects cross-origin sign-in, missing setup, insecure transport, expired and rotated-key sessions', async () => {
    const { auth, request, db, secrets, advance } = await setup();
    expect((await auth.handle(request('/login', {}, 'https://evil.example')))?.status).toBe(403);
    expect((await new AdminAuth(db, {}).handle(request()))?.status).toBe(503);
    expect(
      (await auth.handle(new Request('http://test.example/api/auth/login', { method: 'POST' })))
        ?.status,
    ).toBe(403);
    const cookie = (await auth.handle(request()))?.headers
      .get('set-cookie')
      ?.split(';')[0] as string;
    const protectedRequest = new Request('https://test.example/api/admin/media', {
      headers: { Cookie: cookie },
    });
    expect(
      await new AdminAuth(
        db,
        { ...secrets, ADMIN_KEY_HASH: await digest('rotated') },
        () => 100000,
      ).authenticate(protectedRequest),
    ).toBeNull();
    advance(3601);
    expect(await auth.authenticate(protectedRequest)).toBeNull();
  });
  it('bounds simultaneous invalid guesses atomically and reopens after the time window', async () => {
    const { auth, request, key, advance } = await setup();
    const statuses = (
      await Promise.all(
        Array.from({ length: 8 }, () =>
          auth.handle(request('/login', { key: `bg_${'A'.repeat(43)}` })),
        ),
      )
    ).map((result) => result?.status);
    expect(statuses.filter((status) => status === 401)).toHaveLength(5);
    expect(statuses.filter((status) => status === 429)).toHaveLength(3);
    expect((await auth.handle(request('/login', { key })))?.status).toBe(429);
    advance(901);
    expect((await auth.handle(request('/login', { key })))?.status).toBe(200);
  });
  it('rejects oversized streamed input before storing a session', async () => {
    const { auth, db } = await setup();
    const response = await auth.handle(
      new Request('https://test.example/api/auth/login', {
        method: 'POST',
        headers: { Origin: 'https://test.example', 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'A'.repeat(1000) }),
      }),
    );
    expect(response?.status).toBe(413);
    expect(await db.all('SELECT * FROM admin_sessions')).toHaveLength(0);
  });
});
