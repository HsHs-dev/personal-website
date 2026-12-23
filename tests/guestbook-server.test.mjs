import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { build } from 'esbuild';
import { fakeD1 } from './fixtures/d1.mjs';
// The guest book's back end (server/guestbook.ts) where it can go wrong: failures, abuse, moderation.
let copies = 0;
/** A module of its own each time (it remembers having set up its database once): a last line makes it a new one. */
const load = async (entry) => {
  const { outputFiles } = await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text + `\n// ${++copies}`).toString('base64'));
};
const { network } = await load('server/visitor.ts');

const site = 'https://hshsdev.pages.dev', TOKEN = 'XXXX.DUMMY.TOKEN.XXXX', PASSWORD = 'correct horse battery staple';
/** A fresh copy of the server, over a fresh book with one page in it. */
async function book() {
  const { handle } = await load('server/guestbook.ts');
  const env = { GUESTBOOK_DEV: '1', ADMIN_PASSWORD: PASSWORD, GUESTBOOK: fakeD1() };
  const until = String(Date.now() + 60_000), cookie = `hds_admin=${until}.${createHmac('sha256', 'hds-guestbook-admin|' + PASSWORD).update(until).digest('hex')}`;
  const call = async (path, { body, ip = '203.0.113.9', headers = {} } = {}) => {
    const res = await handle(new Request(site + '/api/guestbook/' + path, { method: body ? 'POST' : 'GET', headers: { origin: site, 'cf-connecting-ip': ip, ...headers }, body: body && JSON.stringify(body) }), env);
    return { status: res.status, body: await res.json() };
  };
  await call('pages');
  await env.GUESTBOOK.prepare('INSERT INTO pages (id, number, name, paper, doc, ip, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind('page01', 1, 'Sam', 'lined', '{}', 'x', 1).run();
  return {
    env, call,
    report: (ip, turnstile = TOKEN) => call('pages/page01/report', { ip, body: { reason: 'spam', turnstile } }),
    shown: async () => (await call('pages/page01')).status === 200,
    desk: (body, query = '') => call('admin/pages' + (body ? '/page01' : query), { body, headers: { cookie } }),
  };
}

test('a database failure is written down and answered in the book’s own words', async (t) => {
  const { env, call } = await book(), log = t.mock.method(console, 'error', () => {});
  env.GUESTBOOK.prepare = () => { throw new Error('D1_ERROR: gone'); };
  for (const path of ['pages', 'pages/page01', 'pages/page01/thumb', 'images/x']) {
    const { status, body } = await call(path);
    assert.equal(status, 500, path); assert.match(body.error, /Try again in a minute/);
  }
  assert.equal(log.mock.callCount(), 4);
});
test('a page size or place that is no whole number is put right', async () => {
  const { call } = await book();
  for (const query of ['limit=1.5', 'limit=abc', 'limit=-3', 'limit=1e99', 'limit=Infinity', 'before=1.5', 'before=-1', 'before=x']) assert.equal((await call('pages?' + query)).status, 200, query);
  assert.equal((await call('pages?limit=0.5')).body.pages.length, 1);
});

test('an address is told apart by its network: a whole IPv4 address, the first half of an IPv6 one', () => {
  assert.equal(network('203.0.113.9'), '203.0.113.9');
  assert.equal(network('2001:db8:1:2:3:4:5:6'), network('2001:db8:1:2::1'));
  assert.equal(network('2001:DB8:0001:2::1'), network('2001:db8:1:2:ffff::'));
  assert.notEqual(network('2001:db8:1:2::1'), network('2001:db8:1:3::1'));
  assert.equal(network('2001:db8::1'), network('2001:db8:0:0:9::1'));
  assert.notEqual(network('2001:db8::1'), network('2001:db8:0:1::1'));
  assert.equal(network('::ffff:203.0.113.9'), '203.0.113.9');
  // An IPv4 address written as an IPv6 one is still that one address, however it is spelt.
  for (const same of ['::ffff:cb00:7109', '0:0:0:0:0:ffff:203.0.113.9', '::FFFF:CB00:7109']) assert.equal(network(same), '203.0.113.9', same);
  assert.equal(network('::1'), network('::2'));
  assert.equal(network('fe80::'), network('fe80:0:0:0::7'));
});
test('three addresses on one home’s network are one person; three homes hide a page', async () => {
  const { env, report, shown } = await book();
  for (const end of ['1', '2', '3', '4']) assert.equal((await report('2001:db8:1:2::' + end)).status, 200);
  assert.ok(await shown(), 'one person cannot hide a page');
  await report('2001:db8:1:3::1');
  assert.ok(await shown());
  await report('198.51.100.7');
  assert.ok(!(await shown()), 'three can');
  await report('198.51.100.8');
  const { results } = await env.GUESTBOOK.prepare('SELECT actor, action, page FROM modlog').all();
  assert.deepEqual(results.map((row) => ({ ...row })), [{ actor: 'reports', action: 'hide', page: 'page01' }], 'written in the log, once');
});
test('a report without the person check is refused, and counts for nothing', async () => {
  const { report, desk, shown } = await book();
  for (const [ip, token] of [['198.51.100.1', undefined], ['198.51.100.2', 'nope'], ['198.51.100.3', '']]) assert.equal((await report(ip, token ?? null)).status, 403);
  assert.ok(await shown());
  assert.equal((await desk()).body.pages[0].reports, 0);
});
test('a page Hassan has looked at and kept is not hidden by reports, but he is still told', async () => {
  const { report, desk, shown } = await book();
  for (const n of [1, 2, 3]) await report('198.51.100.' + n);
  assert.ok(!(await shown()));
  assert.equal((await desk({ action: 'show' })).status, 200);
  for (const n of [1, 2, 3, 4]) assert.equal((await report('198.51.100.' + n)).status, 200);
  assert.ok(await shown(), 'the same people cannot hide it again');
  assert.equal((await desk()).body.pages[0].reports, 4);
  await desk({ action: 'hide' });
  assert.ok(!(await shown()), 'he still can');
});
test('wrong passwords are counted for the whole of an IPv6 network', async () => {
  const { call } = await book();
  const guess = (end) => call('admin/login', { ip: '2001:db8:9:9::' + end, body: { password: 'wrong' } });
  for (const end of [1, 2, 3, 4, 5]) assert.equal((await guess(end)).status, 401);
  assert.equal((await guess(6)).status, 429);
});
/** The next time a row goes into (or changes) this table, the database fails. */
const breaks = (env, what) => { env.GUESTBOOK.exec(`CREATE TRIGGER broken BEFORE ${what} BEGIN SELECT RAISE(ABORT, 'gone'); END`); return () => env.GUESTBOOK.exec('DROP TRIGGER broken'); };

test('a report that failed halfway counts when it is sent again', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { env, report, desk } = await book();
  const mend = breaks(env, 'UPDATE ON pages');
  assert.equal((await report('198.51.100.1')).status, 500);
  mend();
  assert.equal((await report('198.51.100.1')).status, 200);
  assert.equal((await desk()).body.pages[0].reports, 1);
  await report('198.51.100.1');
  assert.equal((await desk()).body.pages[0].reports, 1, 'once a person');
});
test('a page is put back as a whole or not at all', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { env, report, shown, desk } = await book();
  for (const n of [1, 2, 3]) await report('198.51.100.' + n);
  const mend = breaks(env, 'INSERT ON modlog');
  assert.equal((await desk({ action: 'show' })).status, 500);
  assert.ok(!(await shown()), 'still hidden');
  assert.equal((await desk()).body.pages[0].reports, 3);
  mend();
  assert.equal((await desk({ action: 'show' })).status, 200);
  assert.ok(await shown());
});
test('no part of the back office answers without the password', async () => {
  const { call } = await book();
  const forged = `hds_admin=${Date.now() + 60_000}.${'0'.repeat(64)}`;
  for (const headers of [{}, { cookie: forged }]) {
    for (const path of ['admin/pages', 'admin/pages/page01/thumb', 'admin/log', 'admin/messages', 'admin/other']) assert.equal((await call(path, { headers })).status, 401, path);
    for (const path of ['admin/pages/page01', 'admin/messages/letter1']) assert.equal((await call(path, { headers, body: { action: 'delete' } })).status, 401, path);
  }
  assert.equal((await call('pages/page01')).status, 200, 'and the page is still there');
});
test('the person check must pass, for this site; when it cannot be asked, that is written down', async (t) => {
  const { env, report, desk } = await book(), log = t.mock.method(console, 'error', () => {});
  env.TURNSTILE_SECRET = 'a-real-secret';
  let answer;
  // (An answer that never comes is not waited for all day.)
  t.mock.method(globalThis, 'fetch', async (_, { signal }) => { assert.ok(signal instanceof AbortSignal); return answer(); });
  const says = (body) => () => Response.json(body);
  const tries = [
    [says({ success: true, hostname: 'elsewhere.example' }), 403, 0],
    [says({ success: false, 'error-codes': ['timeout-or-duplicate'] }), 403, 0],
    [says({ success: false, 'error-codes': ['invalid-input-secret'] }), 403, 1],
    [() => { throw new Error('unreachable'); }, 403, 2],
    [says({ success: true, hostname: 'hshsdev.pages.dev' }), 200, 2],
  ];
  for (const [next, status, logged] of tries) { answer = next; assert.equal((await report('198.51.100.1', 'a-token')).status, status); assert.equal(log.mock.callCount(), logged); }
  assert.ok(!JSON.stringify(log.mock.calls.map((c) => c.arguments.map(String))).includes('a-real-secret'));
  delete env.TURNSTILE_SECRET;
  assert.equal((await desk()).body.pages[0].reports, 1);
});

test('fifty guesses sent at once are still only five guesses', async () => {
  const { call } = await book();
  const guess = (password) => call('admin/login', { body: { password } });
  const answers = await Promise.all(Array.from({ length: 50 }, (_, i) => guess('wrong guess ' + i)));
  assert.equal(answers.filter(({ status }) => status === 401).length, 5);
  assert.equal(answers.filter(({ status }) => status === 429).length, 45);
  assert.equal((await guess(PASSWORD)).status, 429);
});
test('signing in is no guess: it leaves all five for the next time', async () => {
  const { call } = await book();
  const guess = (password) => call('admin/login', { body: { password } });
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < 4; i++) assert.equal((await guess('not the password')).status, 401);
    assert.equal((await guess(PASSWORD)).status, 200);
  }
});
test('a small request that is not small is not read', async () => {
  const { call, env } = await book(), padding = 'x'.repeat(5000);
  assert.equal((await call('pages/page01/stamp', { body: { kind: 'heart', padding } })).status, 400);
  assert.equal((await call('pages/page01/report', { body: { reason: 'spam', turnstile: TOKEN, padding } })).status, 403);
  assert.equal((await call('admin/login', { body: { password: PASSWORD, padding } })).status, 401);
  assert.equal((await env.GUESTBOOK.prepare('SELECT COUNT(*) AS n FROM stamps').first()).n, 0);
  assert.equal((await call('pages/page01/stamp', { body: { kind: 'heart' } })).status, 200);
});
test('every page can be moderated, however many there are, and the reported ones come first', async () => {
  const { env, desk, report } = await book();
  for (let n = 2; n <= 250; n++) await env.GUESTBOOK.prepare('INSERT INTO pages (id, number, name, paper, doc, ip, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind('guest' + n, n, 'Guest ' + n, 'lined', '{}', 'x', n).run();
  await report('198.51.100.1');
  const first = (await desk()).body;
  assert.deepEqual([first.pages.length, first.total, first.pages[0].id, first.pages[1].number], [200, 250, 'page01', 250]);
  assert.equal((await desk(undefined, '?limit=400')).body.pages.length, 250);
  assert.equal((await desk(undefined, '?limit=x')).body.pages.length, 200);
});
