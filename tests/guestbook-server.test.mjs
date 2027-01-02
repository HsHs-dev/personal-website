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
/** Fills in what a page leaves behind it, for page01 and for another that nobody touches. */
async function furnish(env, deleted = null) {
  const run = (sql, ...values) => env.GUESTBOOK.prepare(sql).bind(...values).run();
  await run('INSERT INTO pages (id, number, name, paper, doc, ip, created) VALUES (?, ?, ?, ?, ?, ?, ?)', 'page02', 2, 'Kim', 'lined', '{}', 'y', 2);
  for (const page of ['page01', 'page02']) {
    await run('INSERT INTO images (id, page, type, data) VALUES (?, ?, ?, ?)', 'img-' + page, page, 'image/png', new Uint8Array([1]));
    await run('INSERT INTO stamps (page, kind, ip, created) VALUES (?, ?, ?, ?)', page, 'heart', 'z', 1);
    await run('INSERT INTO reports (page, ip, reason, created) VALUES (?, ?, ?, ?)', page, 'z', 'spam', 1);
    await run('INSERT INTO modlog (at, actor, action, page, detail) VALUES (?, ?, ?, ?, ?)', 1, 'hassan', 'reply', page, 'Thank you, ' + page);
  }
  await run('UPDATE pages SET deleted = ? WHERE id = ?', deleted, 'page01');
}
/** What the whole database still holds of a page. */
async function traces(env, page) {
  const found = {};
  for (const [table, column] of [['pages', 'id'], ['images', 'page'], ['stamps', 'page'], ['reports', 'page']]) found[table] = (await env.GUESTBOOK.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${column} = ?`).bind(page).first()).n;
  found.quoted = (await env.GUESTBOOK.prepare('SELECT COUNT(*) AS n FROM modlog WHERE page = ? AND detail IS NOT NULL').bind(page).first()).n;
  return found;
}
const nothing = { pages: 0, images: 0, stamps: 0, reports: 0, quoted: 0 }, whole = { pages: 1, images: 1, stamps: 1, reports: 1, quoted: 1 };
const DAY = 86_400_000;

test('a deleted page can be restored for 30 days, and then nothing of it is left', async () => {
  const { env, desk, shown } = await book();
  await furnish(env, Date.now() - 29 * DAY);
  await desk();
  assert.deepEqual(await traces(env, 'page01'), whole, 'still in the bin');
  assert.equal((await desk({ action: 'restore' })).status, 200);
  assert.ok(await shown());
  await env.GUESTBOOK.prepare('UPDATE pages SET deleted = ? WHERE id = ?').bind(Date.now() - 31 * DAY, 'page01').run();
  await desk();
  assert.deepEqual(await traces(env, 'page01'), nothing);
  assert.deepEqual(await traces(env, 'page02'), whole, 'nobody else’s page is touched');
  assert.equal((await desk({ action: 'restore' })).status, 404);
});
test('the bin is emptied without the desk being opened, and trouble with it does not shut the book', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { env } = await book();
  await furnish(env, Date.now() - 31 * DAY);
  const read = async () => (await (await load('server/guestbook.ts')).handle(new Request(site + '/api/guestbook/pages'), env)).status;
  const mend = breaks(env, 'DELETE ON pages');
  assert.equal(await read(), 200);
  assert.deepEqual(await traces(env, 'page01'), whole, 'all of it or none');
  mend();
  assert.equal(await read(), 200);
  assert.deepEqual(await traces(env, 'page01'), nothing);
});
test('a page is erased at once only when it is in the bin already', async () => {
  const { env, desk } = await book();
  await furnish(env);
  assert.equal((await desk({ action: 'erase' })).status, 409);
  assert.deepEqual(await traces(env, 'page01'), whole);
  await desk({ action: 'delete' });
  assert.equal((await desk({ action: 'erase' })).status, 200);
  assert.deepEqual(await traces(env, 'page01'), nothing);
  assert.deepEqual(await traces(env, 'page02'), whole);
  const { results } = await env.GUESTBOOK.prepare("SELECT action FROM modlog WHERE page = 'page01' ORDER BY id").all();
  assert.deepEqual(results.map((row) => row.action), ['reply', 'delete', 'erase'], 'the history still says what was done');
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
test('a note is watered ten times at most by one visitor, and what is counted is people', async () => {
  const { env, call } = await book(), water = (cans, ip, note = 'a-note') => call('water/' + note, { body: { cans }, ip });
  assert.deepEqual((await call('water/a-note')).body, { count: 0 });
  assert.deepEqual((await water(3)).body, { count: 1 });
  assert.deepEqual((await water(10)).body, { count: 1 }, 'the same visitor again');
  assert.equal((await env.GUESTBOOK.prepare('SELECT cans FROM waterings').first()).cans, 10, 'ten is all there is');
  assert.deepEqual((await water(4, '198.51.100.7')).body, { count: 2 });
  assert.deepEqual((await call('water/a-note')).body, { count: 2 });
  for (const wrong of [0, -1, 11, 1.5, '3', null]) assert.equal((await water(wrong)).status, 400, String(wrong));
  for (const wrong of ['A-Note', '-x', 'a.b', 'x'.repeat(81)]) assert.equal((await water(1, undefined, wrong)).status, 404, wrong);
  const kept = JSON.stringify((await env.GUESTBOOK.prepare('SELECT * FROM waterings').all()).results);
  assert.ok(!kept.includes('203.0.113.9') && !kept.includes('198.51.100.7'), 'no address is kept');
});
test('a can is only for a note that there is, and nobody waters sixty new ones in an hour', async () => {
  const { env, call } = await book(), water = (note) => call('water/' + note, { body: { cans: 1 } });
  env.ASSETS = { fetch: async (url) => new Response('', { status: String(url).includes('/garden/note-') ? 200 : 404 }) };
  assert.equal((await water('nothing-here')).status, 404);
  for (let i = 0; i < 60; i++) assert.equal((await water('note-' + i)).status, 200);
  assert.equal((await water('note-60')).status, 429);
  assert.equal((await water('note-5')).status, 200, 'one begun already goes on');
});
test('the year on GitHub: each day, its public projects and their commits, and quietly nothing when it doesn’t answer', async (t) => {
  const { env, call } = await book(), log = t.mock.method(console, 'error', () => {});
  assert.deepEqual(await call('year'), { status: 200, body: { error: 'GitHub does not answer' } }, 'without a key');
  env.GITHUB_KEY = 'a-key';
  const day = (i) => new Date(Date.UTC(2025, 11, 28 + i)).toISOString().slice(0, 10), asked = [];
  const on = (nameWithOwner, isPrivate) => ({ repository: { nameWithOwner, isPrivate }, contributions: { nodes: [{ occurredAt: '2026-12-24T08:00:00Z', commitCount: 2 }] } });
  let answer = { data: { user: { contributionsCollection: { contributionCalendar: { weeks: [{ contributionDays: Array.from({ length: 371 }, (_, i) => ({ date: day(i), contributionCount: 4 })) }] }, commitContributionsByRepository: [on('HsHs-dev/open', false), on('HsHs-dev/secret', true)] } } } };
  const commit = (date, message) => ({ commit: { message, author: { date } } });
  t.mock.method(globalThis, 'fetch', async (url, init) => { asked.push({ url, init }); return new Response(JSON.stringify(url.endsWith('/graphql') ? answer : [commit('2026-12-24T20:30:00Z', 'The second\n\nAt length'), commit('2026-12-24T12:00:00Z', 'Merge branch main'), commit('2026-12-23T21:05:00Z', 'The first')])); });
  const { body } = await call('year');
  assert.deepEqual(Object.keys(body), ['from', 'days', 'repos', 'work']); assert.deepEqual([body.from, body.days.length, body.repos], ['2025-12-28', 371, ['HsHs-dev/open']]);
  assert.equal(asked[0].url, 'https://api.github.com/graphql'); assert.equal(asked[0].init.headers.authorization, 'Bearer a-key');
  const close = await call('year/2026-12-24');
  assert.deepEqual(close.body, [{ name: 'open', url: 'https://github.com/HsHs-dev/open/commits?author=HsHs-dev&since=2026-12-24&until=2026-12-24', commits: 2, pushed: [{ at: '00:05', words: 'The first' }, { at: '23:30', words: 'The second' }] }]);
  const { searchParams } = new URL(asked.at(-1).url);
  assert.deepEqual([searchParams.get('since'), searchParams.get('until')], ['2026-12-23T21:00:00.000Z', '2026-12-24T20:59:59.000Z'], 'my day, not Greenwich’s');
  assert.ok(!asked.some(({ url }) => url.includes('secret')));
  assert.deepEqual((await call('year/2026-12-25')).body, []);
  for (const no of ['year/2020-01-01', 'year/tomorrow']) assert.equal((await call(no)).status, 404, no);
  answer = { errors: [{ message: 'no' }] };
  assert.deepEqual((await call('year')).body, { error: 'GitHub does not answer' });
  assert.equal((await call('year/2026-12-24')).status, 404);
  assert.ok(log.mock.callCount() >= 2);
  assert.equal((await call('year', { body: {} })).status, 405);
});
