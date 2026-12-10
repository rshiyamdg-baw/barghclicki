import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { Repository } from '../server/repository.ts';
import { d1Driver } from '../server/d1.ts';
import { randomBytes } from 'node:crypto';
import { digest } from '../server/admin-auth.ts';
const key = `bg_${randomBytes(32).toString('base64url')}`;
const mf = new Miniflare(
  convertV4MiniflareOptions({
    modules: true,
    scriptPath: resolve('.worker-build/index.js'),
    compatibilityDate: '2026-09-01',
    d1Databases: { DB: 'runtime-check' },
    bindings: { ADMIN_KEY_HASH: await digest(key), IP_HASH_SALT: randomBytes(32).toString('hex') },
  }),
);
try {
  const db = await mf.getD1Database('DB');
  for (const name of [
    '0001_content',
    '0002_experience',
    '0003_d1_media',
    '0004_admin_auth',
    '0005_client_projects',
  ])
    await db.exec((await readFile(`migrations/${name}.sql`, 'utf8')).replaceAll('\n', ' '));
  const store = new Repository(d1Driver(db));
  const meta = {
    key: `${crypto.randomUUID()}.mp4`,
    name: 'runtime.mp4',
    type: 'video/mp4',
    size: 262144 + 12,
    createdAt: new Date().toISOString(),
  };
  await store.beginMedia(meta);
  const chunk = new Uint8Array(262144);
  chunk.set(new TextEncoder().encode('ftypisom'), 4);
  assert.equal(await store.appendMedia(meta.key, 0, chunk.buffer), true);
  assert.equal(await store.appendMedia(meta.key, 1, new Uint8Array(12).buffer), true);
  assert.deepEqual(await store.finishMedia(meta.key), meta);
  const first = await mf.dispatchFetch(`https://example.test/media/${meta.key}`);
  assert.equal(first.status, 200);
  assert.equal((await first.arrayBuffer()).byteLength, meta.size);
  const partial = await mf.dispatchFetch(`https://example.test/media/${meta.key}`, {
    headers: { Range: 'bytes=262140-262149' },
  });
  assert.equal(partial.status, 206);
  assert.equal((await partial.arrayBuffer()).byteLength, 10);
  const head = await mf.dispatchFetch(`https://example.test/media/${meta.key}`, { method: 'HEAD' });
  assert.equal(head.headers.get('content-length'), String(meta.size));
  assert.equal((await mf.dispatchFetch('https://example.test/api/admin/posts')).status, 401);
  const login = await mf.dispatchFetch('https://example.test/api/auth/login', {
    method: 'POST',
    headers: { Origin: 'https://example.test', 'Content-Type': 'application/json' },
    body: JSON.stringify({ key }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  assert.equal(
    (
      await mf.dispatchFetch('https://example.test/api/admin/posts', {
        headers: { Cookie: cookie },
      })
    ).status,
    200,
  );
  const provision = await mf.dispatchFetch('https://example.test/api/admin/client-accounts', {
    method: 'POST',
    headers: { Origin: 'https://example.test', Cookie: cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Runtime client' }),
  });
  assert.equal(provision.status, 201);
  const client = await provision.json();
  const project = await mf.dispatchFetch('https://example.test/api/admin/client-projects', {
    method: 'POST',
    headers: { Origin: 'https://example.test', Cookie: cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      clientId: client.account.id,
      title: 'Runtime private report',
      location: '',
      summary: 'D1 report check',
      stages: [
        {
          id: crypto.randomUUID(),
          title: 'Coordination',
          state: 'active',
          note: 'Recorded by admin',
        },
      ],
    }),
  });
  assert.equal(project.status, 201);
  const clientLogin = await mf.dispatchFetch('https://example.test/api/client/login', {
    method: 'POST',
    headers: { Origin: 'https://example.test', 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: client.key }),
  });
  assert.equal(clientLogin.status, 200);
  const clientCookie = clientLogin.headers.get('set-cookie').split(';')[0];
  const dashboard = await mf.dispatchFetch('https://example.test/api/client/projects', {
    headers: { Cookie: clientCookie },
  });
  assert.equal(dashboard.status, 200);
  assert.equal((await dashboard.json()).projects[0].title, 'Runtime private report');
  assert.equal(
    (
      await mf.dispatchFetch('https://example.test/api/admin/client-projects', {
        headers: { Cookie: clientCookie },
      })
    ).status,
    401,
  );
  const revoke = await mf.dispatchFetch(
    `https://example.test/api/admin/client-accounts/${client.account.id}/revoke`,
    {
      method: 'POST',
      headers: {
        Origin: 'https://example.test',
        Cookie: cookie,
        'Content-Type': 'application/json',
      },
      body: '{}',
    },
  );
  assert.equal(revoke.status, 200);
  assert.equal(
    (
      await mf.dispatchFetch('https://example.test/api/client/projects', {
        headers: { Cookie: clientCookie },
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await mf.dispatchFetch('https://example.test/api/auth/logout', {
        method: 'POST',
        headers: { Origin: 'https://example.test', Cookie: cookie },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await mf.dispatchFetch('https://example.test/api/admin/posts', {
        headers: { Cookie: cookie },
      })
    ).status,
    401,
  );
  const post = {
    id: crypto.randomUUID(),
    locale: 'en',
    title: 'D1 check',
    slug: 'd1-check',
    category: '',
    excerpt: 'Runtime check',
    body: 'A checked upload.',
    cover: `/media/${meta.key}`,
    coverAlt: 'Check',
    status: 'draft',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    revision: crypto.randomUUID(),
  };
  assert.equal(await store.savePost(post, null), true);
  assert.equal(await store.deleteMedia(meta.key), false);
  assert.equal(await store.deletePost(post.id, post.revision), true);
  assert.equal(await store.deleteMedia(meta.key), true);
  assert.equal((await store.mediaUsage()).used, 0);
  console.log(
    'D1 runtime: binary upload/ranges, protected admin, private client reports, access revocation and transactional references passed.',
  );
} finally {
  await mf.dispose();
}
