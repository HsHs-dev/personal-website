import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { fakeD1 } from './fixtures/d1.mjs';
import { fakeGitHub } from './fixtures/github.mjs';
// The rooms changed from the back office (server/rooms.ts): who may, what may be written, and that nothing is lost.

const site = 'https://hshsdev.pages.dev', PASSWORD = 'correct horse battery staple';
const { outputFiles } = await build({ entryPoints: ['server/guestbook.ts'], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
const ABOUT = readFileSync('content/about.md', 'utf8').replaceAll('\r\n', '\n');
const WEBP = Buffer.from('RIFF\0\0\0\0WEBPVP8 ').toString('base64');
let copies = 0;
async function desk(t, { key = 'the-key' } = {}) {
  const { handle } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text + `\n// rooms ${++copies}`).toString('base64'));
  const git = fakeGitHub({ 'content/about.md': ABOUT, 'src/App.tsx': 'code', 'public/about/keepsakes/old.webp': 'a picture' });
  t.mock.method(globalThis, 'fetch', git.fetch);
  const noted = t.mock.method(console, 'error', () => undefined);
  const env = { GUESTBOOK_DEV: '1', ADMIN_PASSWORD: PASSWORD, GUESTBOOK: fakeD1(), GITHUB_KEY: key };
  const until = String(Date.now() + 60_000), cookie = `hds_admin=${until}.${createHmac('sha256', 'hds-guestbook-admin|' + PASSWORD).update(until).digest('hex')}`;
  const call = async (path, body, headers = { cookie }) => {
    const res = await handle(new Request(site + '/api/guestbook/admin/' + path, { method: body ? 'POST' : 'GET', headers: { origin: site, ...headers }, body: body && JSON.stringify(body) }), env);
    return { status: res.status, body: await res.json() };
  };
  return { git, call, env, noted };
}
const more = ABOUT.replace('## Where to next?', '## 2027: Networks\n\n🌐\n\nPackets.\n\n## Where to next?');

test('only whoever is signed in reads or publishes a room, and only from this site', async (t) => {
  const { git, call } = await desk(t);
  for (const [path, body] of [['rooms/about'], ['rooms/about', { text: more, base: 'x' }], ['rooms/about/versions'], [`rooms/about/versions/${'a'.repeat(40)}`]]) assert.equal((await call(path, body, {})).status, 401, path);
  assert.equal((await call('rooms/about', { text: more, base: 'x' }, { origin: 'https://evil.example' })).status, 403);
  assert.deepEqual(git.asked, []);
});

test('a room is read, changed and published as one commit; the history says what changed', async (t) => {
  const { git, call } = await desk(t);
  const { body: { text, base } } = await call('rooms/about');
  assert.equal(text, ABOUT);
  const done = await call('rooms/about', { text: more.replace('🌐', 'net-1.webp My first network'), base, pictures: [{ name: 'net-1.webp', data: WEBP }, { name: 'unused.webp', data: WEBP }] });
  assert.equal(done.status, 200, done.body.error);
  assert.match(git.read('content/about.md').toString(), /## 2027: Networks\n\nnet-1\.webp My first network\n/);
  assert.equal(git.read('public/about/keepsakes/net-1.webp').toString('base64'), WEBP);
  assert.equal(git.read('src/App.tsx').toString(), 'code');
  assert.throws(() => git.read('public/about/keepsakes/unused.webp').length);
  assert.deepEqual(git.log(), ['About: added 2027 Networks', 'First']);
  assert.equal(done.body.commit, git.head);
  // The answer's base is where the next change starts from.
  assert.equal((await call('rooms/about', { text: ABOUT, base: done.body.base })).status, 200);
  assert.deepEqual((await call('log')).body.log.map(({ action, page, detail }) => [action, page, detail]), [['room', 'about', 'took out 2027 Networks'], ['room', 'about', 'added 2027 Networks']]);
});

test('a change made elsewhere is never written over; a push of something else in between does not matter', async (t) => {
  const { git, call } = await desk(t);
  const { body: { base } } = await call('rooms/about');
  git.meanwhile = () => git.push({ 'content/books/new.json': '{}' }, 'A book');
  assert.equal((await call('rooms/about', { text: more, base })).status, 200);
  assert.deepEqual(git.log(), ['About: added 2027 Networks', 'A book', 'First']);
  const late = await call('rooms/about', { text: ABOUT + 'More.\n', base });
  assert.equal(late.status, 409);
  assert.match(late.body.error, /changed somewhere else/);
});

test('what the site could not be built from is refused, in words', async (t) => {
  const { git, call } = await desk(t);
  const { body: { base } } = await call('rooms/about');
  const said = async (text, pictures) => { const { status, body } = await call('rooms/about', { text, base, pictures }); assert.equal(status, 400); return body.error; };
  assert.match(await said(more.replace('## 2027: Networks', '## 27: Networks')), /Networks: a stop is its year and its name/);
  assert.match(await said(more.replace('Packets.', '')), /no story yet/);
  assert.match(await said(more.replace('🌐', 'gone.webp A picture')), /there is no gone\.webp/);
  assert.equal(await said(ABOUT), 'Nothing is different');
  assert.match(await said(more, [{ name: '../../src/App.tsx', data: WEBP }]), /WebP or a PNG/);
  assert.match(await said(more, [{ name: 'page.webp', data: Buffer.from('<script>').toString('base64') }]), /WebP or a PNG/);
  assert.match(await said('x'.repeat(3_100_000)), /too much/);
  // A picture that is there already needs no sending.
  assert.equal((await call('rooms/about', { text: more.replace('🌐', 'old.webp A picture'), base })).status, 200);
  assert.equal(git.log().length, 2);
  assert.equal((await call('rooms/kitchen')).status, 404);
  assert.equal((await call('rooms/constructor')).status, 404);
});

test('older versions can be read, and the rebuilding followed', async (t) => {
  const { git, call } = await desk(t);
  const { body: { base } } = await call('rooms/about');
  const { body: { commit } } = await call('rooms/about', { text: more, base });
  const { body: { versions } } = await call('rooms/about/versions');
  assert.deepEqual(versions.map(({ words }) => words), ['About: added 2027 Networks', 'First']);
  assert.equal((await call('rooms/about/versions/' + versions[1].id)).body.text, ABOUT);
  const state = async (...checks) => { git.checks = checks; return (await call('rooms/about/progress/' + commit)).body.state; };
  assert.equal(await state({ name: 'checks', status: 'completed', conclusion: 'success' }), 'building');
  assert.equal(await state({ name: 'Cloudflare Pages', status: 'in_progress', conclusion: null }), 'building');
  assert.equal(await state({ name: 'Cloudflare Pages', status: 'completed', conclusion: 'success' }), 'live');
  assert.equal(await state({ name: 'Cloudflare Pages', status: 'completed', conclusion: 'failure' }), 'failed');
});

test('with no key the desk says so, and with one that has run out too; the key itself is never said', async (t) => {
  const none = await desk(t, { key: undefined });
  none.env.GITHUB_KEY = undefined;
  assert.deepEqual((await none.call('rooms/about')).body, { text: null });
  assert.equal((await none.call('rooms/about', { text: more, base: 'x' })).status, 503);
  const old = await desk(t, { key: 'run-out' });
  const { status, body } = await old.call('rooms/about');
  assert.equal(status, 502);
  assert.match(body.error, /may have run out/);
  assert.doesNotMatch(old.noted.mock.calls.map(({ arguments: said }) => said.join(' ')).join(), /run-out/);
});
