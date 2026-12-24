import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { build } from 'esbuild';
import { get, read } from '../scripts/stamps.mjs';

// The letterbox (server/contact.ts, src/site/contact/card.ts): what a card may hold, and the email it becomes.
const load = async (entry) => import('data:text/javascript;base64,' + Buffer.from((await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' })).outputFiles[0].contents).toString('base64'));
const { checkCard } = await load('src/site/contact/card.ts');
const { letter, handleContact } = await load('server/contact.ts');
const STAMP = JSON.parse(readFileSync('src/site/contact/stamps.json', 'utf8')).SD[0][0];
const good = { message: 'Hello', name: 'Leila', email: 'leila@example.com', stamp: STAMP };

test('a card needs words and a name; an address is up to them, but must be a whole one', () => {
  assert.deepEqual(checkCard(good).card, good);
  assert.equal(checkCard({ ...good, email: '' }).card.email, '');
  assert.deepEqual(Object.keys(checkCard({ message: ' \n ', name: '', email: 'leila@' }).problems), ['message', 'name', 'email']);
  for (const email of ['a@b', 'a b@c.com', 'a@b.com, c@d.com', '<a@b.com>', 'a@b.c']) assert.ok(checkCard({ ...good, email }).problems.email, email);
  for (const email of ['a+tag@mail.co.uk', "o'neil@example.sa", 'سلام@example.com']) assert.ok(checkCard({ ...good, email }).card, email);
  assert.ok(checkCard({ ...good, message: 'x'.repeat(2001) }).problems.message);
  assert.equal(checkCard({ ...good, stamp: 'nope' }).card.stamp, '');
  assert.equal(checkCard({ message: 1, name: {}, email: [] }).card, null);
});

test('nothing in a card can add a line to the email’s headers, or markup to its body', () => {
  const { card } = checkCard({ message: 'one\r\ntwo\u0000 <b>hi</b>', name: 'Eve\r\nBcc: all@example.com', email: 'eve@example.com' });
  assert.equal(card.name, 'Eve Bcc: all@example.com');
  assert.equal(card.message, 'one\ntwo <b>hi</b>');
  const mail = letter(card, 'SA');
  assert.ok(!/[\r\n]/.test(mail.subject));
  assert.ok(mail.html.includes('&lt;b&gt;hi&lt;/b&gt;') && !mail.html.includes('<b>'));
  assert.equal(mail.reply_to, 'eve@example.com');
  assert.deepEqual(mail.to, ['officialhassansmail@gmail.com']);
  assert.ok(!('reply_to' in letter({ ...card, email: '' }, null)));
});

test('only this site’s own pages may post', async () => {
  const send = (headers, method = 'POST') => handleContact(new Request('https://hshsdev.pages.dev/api/contact', { method, headers }), {});
  assert.equal((await send({ origin: 'https://evil.example' })).status, 403);
  assert.equal((await send({ origin: 'null' })).status, 403);
  assert.equal((await send({})).status, 403);
  assert.equal((await send({}, 'PUT')).status, 405);
  // Reading says which country's stamp to use, and nothing when that isn't known.
  assert.deepEqual(await (await send({}, 'GET')).json(), { country: null });
  assert.equal((await send({ origin: 'https://hshsdev.pages.dev' })).status, 503);
});

test('every stamp has a country, a year and words of its own, and the email shows the one that was used', () => {
  const list = JSON.parse(readFileSync('src/site/contact/stamps.json', 'utf8')), names = new Intl.DisplayNames(['en'], { type: 'region' });
  assert.ok(list.GB?.length, 'the first stamp in the world is what everyone else gets');
  for (const [country, stamps] of Object.entries(list)) {
    assert.notEqual(names.of(country), country, country);
    assert.equal(new Set(stamps.map(([id]) => id)).size, stamps.length, country);
    for (const [id, year, name] of stamps) { assert.match(id, /^[0-9a-f]{8}$/); assert.ok(year >= 1840 && year <= 1992, name); assert.ok(name); }
  }
  const mail = letter(good, 'SD');
  assert.ok(mail.text.includes('The Camel Post, Sudan, 1898') && mail.html.includes(`/stamps/${STAMP}-s.webp`));
});

test('every stamp has both its pictures in the project, so no build depends on Wikimedia', () => {
  const stamps = read(readFileSync('src/site/contact/stamps.txt', 'utf8'));
  assert.ok(stamps.length > 200);
  const needed = new Set(stamps.flatMap(({ id }) => [`${id}.webp`, `${id}-s.webp`])), there = new Set(readdirSync('public/stamps'));
  assert.deepEqual([...needed].filter((file) => !there.has(file)), [], 'run npm run stamps, and commit what it brings');
  assert.deepEqual([...there].filter((file) => !needed.has(file)), [], 'pictures of no stamp: a changed line in stamps.txt left them behind');
  const list = JSON.parse(readFileSync('src/site/contact/stamps.json', 'utf8'));
  assert.deepEqual(Object.values(list).flat().map(([id]) => id).sort(), stamps.map(({ id }) => id).sort(), 'stamps.json is up to date');
});
test('when Wikimedia asks to be left alone for a while, it is', async (t) => {
  let asked = 0;
  t.mock.method(globalThis, 'fetch', async () => { asked++; return new Response('', { status: 429, headers: { 'retry-after': '600' } }); });
  await assert.rejects(get('https://commons.wikimedia.org/one'), (error) => error.wait === 600);
  assert.equal(asked, 1);
  // Some servers give the time instead of the seconds.
  t.mock.method(globalThis, 'fetch', async () => { asked++; return new Response('', { status: 429, headers: { 'retry-after': new Date(Date.now() + 3_600_000).toUTCString() } }); });
  await assert.rejects(get('https://commons.wikimedia.org/when'), (error) => error.wait > 3000);
  assert.equal(asked, 2); asked = 0;
  // A short wait is waited for.
  t.mock.method(globalThis, 'fetch', async () => (++asked < 3 ? new Response('', { status: 429, headers: { 'retry-after': '1' } }) : new Response('a picture')));
  assert.equal(await (await get('https://commons.wikimedia.org/two')).text(), 'a picture');
});
test('a build stops at a stamp without its picture; fetching them stops when Wikimedia says so', () => {
  const here = mkdtempSync(join(tmpdir(), 'stamps-'));
  try {
    for (const folder of ['scripts', 'src/site/contact', 'public/stamps', 'node_modules/sharp']) mkdirSync(join(here, folder), { recursive: true });
    for (const file of ['stamps.mjs', 'stamp-cut.mjs']) copyFileSync('scripts/' + file, join(here, 'scripts', file));
    // (No picture ever arrives here, so none is cut.)
    writeFileSync(join(here, 'package.json'), '{ "type": "module" }'); writeFileSync(join(here, 'node_modules/sharp/index.js'), 'module.exports = null;');
    const files = Array.from({ length: 12 }, (_, i) => `One ${i}.jpg`), list = join(here, 'src/site/contact/stamps.txt');
    writeFileSync(list, files.map((file) => `SD | ${file} | 1898 | Stamp ${file}`).join('\n'));
    writeFileSync(join(here, 'busy.mjs'), `let asked = 0; process.on('exit', () => console.log('asked ' + asked));
      globalThis.fetch = async (url) => { asked++; return new URL(url).pathname === '/w/api.php'
        ? Response.json({ query: { pages: ${JSON.stringify(files)}.map((f) => ({ title: 'File:' + f, imageinfo: [{ width: 1, url: 'https://upload.wikimedia.org/x' }] })) } })
        : new Response('', { status: 429, headers: { 'retry-after': '600' } }); };`);
    const run = (...args) => spawnSync(process.execPath, ['--import', './busy.mjs', 'scripts/stamps.mjs', ...args], { cwd: here, encoding: 'utf8', timeout: 20_000 });
    const build = run('--check');
    assert.equal(build.status, 1); assert.match(build.stderr, /without a picture in public\/stamps: 12/); assert.match(build.stdout, /asked 0/);
    const fetching = run();
    assert.equal(fetching.status, 1); assert.match(fetching.stdout, /12 missing\.[\s\S]*asked 4/); assert.match(fetching.stderr, /again later/);
    for (const { id } of read(readFileSync(list, 'utf8'))) for (const end of ['.webp', '-s.webp']) writeFileSync(join(here, 'public/stamps', id + end), 'a picture');
    assert.equal(run('--check').status, 0);
    rmSync(join(here, 'public/stamps', read(readFileSync(list, 'utf8'))[3].id + '-s.webp'));
    assert.equal(run('--check').status, 1, 'the small picture counts too');
  } finally { rmSync(here, { recursive: true, force: true, maxRetries: 5 }); }
});

test('a letter goes with a stamp of the country it is posted from, whatever the page says', async () => {
  const { fakeD1 } = await import('./fixtures/d1.mjs'), db = fakeD1(), list = JSON.parse(readFileSync('src/site/contact/stamps.json', 'utf8'));
  const env = { GUESTBOOK: db, GUESTBOOK_DEV: '1' }, site = 'https://hshsdev.pages.dev';
  const post = async (country, stamp, ip) => {
    const body = JSON.stringify({ ...good, stamp, turnstile: 'XXXX.DUMMY.TOKEN.XXXX' });
    const request = new Request(site + '/api/contact', { method: 'POST', headers: { origin: site, 'content-type': 'application/json', 'content-length': String(body.length), 'cf-connecting-ip': ip }, body });
    Object.defineProperty(request, 'cf', { value: { country } });
    assert.equal((await handleContact(request, env)).status, 201);
    return (await db.prepare('SELECT stamp FROM messages ORDER BY rowid DESC LIMIT 1').all()).results[0].stamp;
  };
  const [saudi, indian, second] = [list.SA[0][0], list.IN[0][0], list.SA[1][0]];
  assert.equal(await post('SA', indian, '192.0.2.1'), saudi);
  assert.equal(await post('SA', second, '192.0.2.2'), second);
  // From nobody knows where: the first stamp in the world.
  assert.equal(await post('XX', indian, '192.0.2.3'), list.GB[0][0]);
});
