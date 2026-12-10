import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { localRepository } from '../../server/local';
import { ClientProjects } from '../../server/client-projects';

const resources: { directory: string; close: () => void }[] = [];
afterEach(async () => {
  for (const item of resources.splice(0)) {
    item.close();
    await rm(item.directory, { recursive: true, force: true });
  }
});
async function setup() {
  const directory = await mkdtemp(join(tmpdir(), 'barghino-clients-'));
  const local = await localRepository(directory);
  resources.push({ directory, close: local.close });
  let now = 100000;
  const portal = new ClientProjects(local.repository.db, {
    salt: 'test-salt'.repeat(8),
    authenticateAdmin: async (request) =>
      request.headers.get('x-test-admin') === 'yes' ? {} : null,
    now: () => now,
  });
  const request = (
    path: string,
    data?: unknown,
    cookie = '',
    admin = false,
    origin = 'https://test.example',
  ) =>
    new Request(`https://test.example${path}`, {
      method: data === undefined ? 'GET' : 'POST',
      headers: {
        Origin: origin,
        Cookie: cookie,
        'Content-Type': 'application/json',
        ...(admin ? { 'x-test-admin': 'yes' } : {}),
      },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    });
  const create = async (name: string) => {
    const response = await portal.handle(request('/api/admin/client-accounts', { name }, '', true));
    expect(response?.status).toBe(201);
    return (await response?.json()) as { account: { id: string; name: string }; key: string };
  };
  const signIn = async (key: string) => {
    const response = await portal.handle(request('/api/client/login', { key }));
    expect(response?.status).toBe(200);
    expect(response?.headers.get('set-cookie')).toContain('HttpOnly; Secure; SameSite=Strict');
    return response?.headers.get('set-cookie')?.split(';')[0] as string;
  };
  return {
    portal,
    request,
    create,
    signIn,
    db: local.repository.db,
    advance: (seconds: number) => {
      now += seconds;
    },
  };
}
const draft = (clientId: string) => ({
  clientId,
  title: 'Private tower project',
  location: 'Tehran',
  summary: 'Coordination update',
  stages: [
    { id: crypto.randomUUID(), title: 'Scope agreed', state: 'done', note: 'Drawings recorded' },
    {
      id: crypto.randomUUID(),
      title: 'Installation',
      state: 'active',
      note: 'Next coordination meeting',
    },
  ],
});

describe('private D1 client projects', () => {
  it('isolates clients and admin roles, and stores only hashes of access keys and sessions', async () => {
    const { portal, request, create, signIn, db } = await setup();
    const alice = await create('Alice');
    const bob = await create('Bob');
    const saved = await portal.handle(
      request('/api/admin/client-projects', draft(alice.account.id), '', true),
    );
    expect(saved?.status).toBe(201);
    const aliceCookie = await signIn(alice.key);
    const bobCookie = await signIn(bob.key);
    const a = await (
      await portal.handle(request('/api/client/projects', undefined, aliceCookie))
    )?.json();
    const b = await (
      await portal.handle(
        request(`/api/client/projects?clientId=${alice.account.id}`, undefined, bobCookie),
      )
    )?.json();
    expect(a.projects).toHaveLength(1);
    expect(b.projects).toHaveLength(0);
    expect(
      (await portal.handle(request('/api/admin/client-projects', undefined, aliceCookie)))?.status,
    ).toBe(401);
    expect(
      (await portal.handle(request('/api/client/projects', undefined, '', true)))?.status,
    ).toBe(401);
    expect(
      (
        await portal.handle(
          request(`/api/client/projects/${a.projects[0].id}`, undefined, bobCookie),
        )
      )?.status,
    ).toBe(404);
    const accounts = await db.all<{ key_hash: string }>('SELECT key_hash FROM client_accounts');
    expect(accounts.every((row) => /^[a-f0-9]{64}$/.test(row.key_hash))).toBe(true);
    expect(JSON.stringify(accounts)).not.toContain(alice.key);
    const sessions = await db.all<{ digest: string }>('SELECT digest FROM client_sessions');
    expect(JSON.stringify(sessions)).not.toContain(aliceCookie.split('=')[1]);
    const publicAccountData = await (
      await portal.handle(request('/api/admin/client-projects', undefined, '', true))
    )?.text();
    expect(publicAccountData).not.toContain('key_hash');
    expect(publicAccountData).not.toContain(alice.key);
  });
  it('enforces expiry, logout, key rotation and revocation without deleting project records', async () => {
    const { portal, request, create, signIn, advance } = await setup();
    const owner = await create('Owner');
    await portal.handle(request('/api/admin/client-projects', draft(owner.account.id), '', true));
    const old = await signIn(owner.key);
    advance(8 * 60 * 60 + 1);
    expect((await portal.handle(request('/api/client/projects', undefined, old)))?.status).toBe(
      401,
    );
    const cookie = await signIn(owner.key);
    await portal.handle(request('/api/client/logout', {}, cookie));
    expect((await portal.handle(request('/api/client/projects', undefined, cookie)))?.status).toBe(
      401,
    );
    const session = await signIn(owner.key);
    const rotation = await (
      await portal.handle(
        request(`/api/admin/client-accounts/${owner.account.id}/rotate`, {}, '', true),
      )
    )?.json();
    expect((await portal.handle(request('/api/client/projects', undefined, session)))?.status).toBe(
      401,
    );
    expect((await portal.handle(request('/api/client/login', { key: owner.key })))?.status).toBe(
      401,
    );
    const fresh = await signIn(rotation.key);
    expect((await portal.handle(request('/api/client/projects', undefined, fresh)))?.status).toBe(
      200,
    );
    await portal.handle(
      request(`/api/admin/client-accounts/${owner.account.id}/revoke`, {}, '', true),
    );
    expect((await portal.handle(request('/api/client/projects', undefined, fresh)))?.status).toBe(
      401,
    );
    expect((await portal.handle(request('/api/client/login', { key: rotation.key })))?.status).toBe(
      401,
    );
    const stored = await (
      await portal.handle(request('/api/admin/client-projects', undefined, '', true))
    )?.json();
    expect(stored.projects).toHaveLength(1);
  });
  it('prevents stale writes, duplicate stages, invalid states and changing ownership of an existing project', async () => {
    const { portal, request, create } = await setup();
    const one = await create('One');
    const two = await create('Two');
    const project = await (
      await portal.handle(request('/api/admin/client-projects', draft(one.account.id), '', true))
    )?.json();
    const update = { ...project, title: 'Updated' };
    expect(
      (await portal.handle(request('/api/admin/client-projects', update, '', true)))?.status,
    ).toBe(200);
    expect(
      (await portal.handle(request('/api/admin/client-projects', update, '', true)))?.status,
    ).toBe(409);
    expect(
      (
        await portal.handle(
          request('/api/admin/client-projects', { ...project, clientId: two.account.id }, '', true),
        )
      )?.status,
    ).toBe(409);
    expect(
      (
        await portal.handle(
          request(
            '/api/admin/client-projects',
            { ...draft(one.account.id), stages: [project.stages[0], project.stages[0]] },
            '',
            true,
          ),
        )
      )?.status,
    ).toBe(400);
    expect(
      (
        await portal.handle(
          request(
            '/api/admin/client-projects',
            { ...draft(one.account.id), stages: [{ ...project.stages[0], state: 'invented' }] },
            '',
            true,
          ),
        )
      )?.status,
    ).toBe(400);
  });
  it('rejects cross-origin sign-in, insecure transport and oversized bodies; rate limits concurrent attempts', async () => {
    const { portal, request } = await setup();
    expect(
      (await portal.handle(request('/api/client/login', {}, '', false, 'https://evil.test')))
        ?.status,
    ).toBe(403);
    expect(
      (await portal.handle(new Request('http://test.example/api/client/login', { method: 'POST' })))
        ?.status,
    ).toBe(403);
    expect(
      (await portal.handle(request('/api/client/login', { key: 'x'.repeat(33000) })))?.status,
    ).toBe(413);
    const statuses = await Promise.all(
      Array.from(
        { length: 12 },
        async () => (await portal.handle(request('/api/client/login', { key: 'invalid' })))?.status,
      ),
    );
    expect(statuses.filter((status) => status === 401)).toHaveLength(9);
    expect(statuses.filter((status) => status === 429)).toHaveLength(3);
  });
});
