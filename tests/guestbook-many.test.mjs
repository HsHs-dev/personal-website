import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { build } from 'esbuild';
import { fakeD1 } from './fixtures/d1.mjs';
// The back office with a full guest book (server/guestbook.ts): D1 takes at most 100 bound values a query.
const bundle = await build({ entryPoints: ['server/guestbook.ts'], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
const { handle } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

test('the back office lists 150 pages, each with its own stamps', async () => {
  const env = { ADMIN_PASSWORD: 'correct horse battery staple', GUESTBOOK: fakeD1() }, at = 'https://hshsdev.pages.dev/api/guestbook/';
  assert.equal((await handle(new Request(at + 'pages'), env)).status, 200);
  const put = (sql, ...values) => env.GUESTBOOK.prepare(sql).bind(...values).run();
  for (let n = 1; n <= 150; n++) await put('INSERT INTO pages (id, number, name, paper, doc, ip, created) VALUES (?, ?, ?, ?, ?, ?, ?)', 'page' + n, n, 'Guest', 'lined', '{}', 'x', n);
  for (const [page, ip] of [['page1', 'a'], ['page150', 'a'], ['page150', 'b']]) await put('INSERT INTO stamps (page, kind, ip, created) VALUES (?, ?, ?, ?)', page, 'heart', ip, 1);
  const until = String(Date.now() + 60_000), sig = createHmac('sha256', 'hds-guestbook-admin|' + env.ADMIN_PASSWORD).update(until).digest('hex');
  const res = await handle(new Request(at + 'admin/pages', { headers: { cookie: `hds_admin=${until}.${sig}` } }), env);
  assert.equal(res.status, 200);
  const { pages } = await res.json(), stamps = (id) => pages.find((p) => p.id === id).stamps;
  assert.equal(pages.length, 150);
  assert.deepEqual([stamps('page1'), stamps('page2'), stamps('page150')], [{ heart: 1 }, {}, { heart: 2 }]);
});
