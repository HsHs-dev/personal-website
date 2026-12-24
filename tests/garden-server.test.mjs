import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { build } from 'esbuild';
import { gitName, written } from '../src/content/files.ts';
import { plainRoom } from '../src/content/gardenModel.ts';
import { fakeD1 } from './fixtures/d1.mjs';
import { fakeGitHub } from './fixtures/github.mjs';
// Changing the Garden from the back office (server/garden.ts), over a GitHub in memory.

const note = (title, more = '', words = 'Words.') => `---\ntitle: ${title}\n${more}planted: 2026-12-01\n---\n\n${words}\n`;
const PNG = Buffer.from('\x89PNG\r\n\x1a\n0000', 'latin1').toString('base64'), JPG = Buffer.from('\xff\xd8\xff\xe00000', 'latin1').toString('base64');
const site = 'https://hshsdev.pages.dev', PASSWORD = 'correct horse battery staple';
const { outputFiles } = await build({ entryPoints: ['server/guestbook.ts'], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
let copies = 0;
async function desk(t) {
  const { handle } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text + `\n// garden ${++copies}`).toString('base64'));
  const git = fakeGitHub({ 'content/garden.json': written(plainRoom), 'content/garden/fern.md': note('Fern', 'cover: /garden/covers/fern--a1.webp\n', '![](/garden/images/fern/leaf-b2.webp)'), 'content/garden/fern-two.md': note('Fern two'), 'public/garden/covers/fern--a1.webp': 'cover', 'public/garden/covers/fern-two--z.webp': 'other', 'public/garden/images/fern/leaf-b2.webp': 'leaf', 'src/App.tsx': 'code' });
  t.mock.method(globalThis, 'fetch', (url, init) => git.fetch(url, init));
  t.mock.method(console, 'error', () => undefined);
  const env = { GUESTBOOK_DEV: '1', ADMIN_PASSWORD: PASSWORD, GUESTBOOK: fakeD1(), GITHUB_KEY: 'the-key' };
  const until = String(Date.now() + 60_000), cookie = `hds_admin=${until}.${createHmac('sha256', 'hds-guestbook-admin|' + PASSWORD).update(until).digest('hex')}`;
  const call = async (path, body, headers = { cookie }) => { const res = await handle(new Request(site + '/api/guestbook/admin/rooms/garden' + path, { method: body ? 'POST' : 'GET', headers: { origin: site, ...headers }, body: body && JSON.stringify(body) }), env); return { status: res.status, body: await res.json() }; };
  const send = async (data) => (await call('/picture', { data })).body.sha;
  return { git, call, send, files: (await call('')).body.files };
}

test('only whoever is signed in gets in', async (t) => {
  const { git, call } = await desk(t);
  git.asked.length = 0;
  for (const [path, body] of [[''], ['', { changes: [] }], ['/picture', { data: PNG }], ['/get?url=https://x.example/a.png'], ['/file?name=garden.json'], ['/versions?of=fern']]) assert.equal((await call(path, body, {})).status, 401, path);
  assert.deepEqual(git.asked, []);
});

test('a note is planted with its drawings, another grows, and the room gets a stamp, in one commit', async (t) => {
  const { git, call, send, files } = await desk(t);
  assert.deepEqual(Object.keys(files).sort(), ['garden.json', 'garden/fern-two.md', 'garden/fern.md']);
  const room = { ...plainRoom, stamps: [{ id: 'exam', words: 'Exam week', colour: '#b3372c', shape: 'box' }] };
  const moss = note('Moss', 'stamps: [exam]\ncover: /garden/covers/moss--c3.png\npreview: /garden/previews/moss--d4.jpg\n', '![](/garden/images/moss/it-e5.png)');
  const changes = [{ file: 'garden/moss.md', was: null, text: moss }, { file: 'garden/fern-two.md', was: files['garden/fern-two.md'], text: note('Fern two', 'stage: budding\n') }];
  assert.match((await call('', { changes })).body.error, /Moss: there is no stamp "exam"/);
  changes.push({ file: 'garden.json', was: files['garden.json'], text: written(room) });
  assert.match((await call('', { changes })).body.error, /Moss: there is no picture covers\/moss--c3\.png/);
  const png = await send(PNG), done = await call('', { changes, pictures: [{ name: 'covers/moss--c3.png', sha: png }, { name: 'images/moss/it-e5.png', sha: png }, { name: 'previews/moss--d4.jpg', sha: await send(JPG) }] });
  assert.equal(done.status, 200, done.body.error);
  assert.deepEqual(git.log(), ['Garden: added Moss; changed Fern two; arranged the garden', 'First']);
  assert.equal(git.read('public/garden/previews/moss--d4.jpg').toString('base64'), JPG);
});

test('a deleted note takes its drawings along, not those of its neighbour, and can be brought back whole', async (t) => {
  const { git, call, files } = await desk(t);
  assert.equal((await call('', { changes: [{ file: 'garden/fern.md', was: files['garden/fern.md'], text: null }] })).status, 200);
  for (const [path, is] of [['public/garden/covers/fern--a1.webp', false], ['public/garden/images/fern/leaf-b2.webp', false], ['public/garden/covers/fern-two--z.webp', true], ['content/garden/fern-two.md', true]]) assert.equal(!!git.read(path), is, path);
  const { body: { versions } } = await call('/versions?of=fern');
  assert.deepEqual(versions.map(({ words }) => words), ['Garden: took out fern', 'First']);
  const { body: old } = await call(`/versions?of=fern&at=${versions[1].id}`);
  assert.match(old.text, /title: Fern/);
  assert.deepEqual(Object.keys(old.pictures).sort(), ['covers/fern--a1.webp', 'images/fern/leaf-b2.webp']);
});

test('what the site could not be built from is refused, and nothing else can be written', async (t) => {
  const { git, call, send, files } = await desk(t), sha = await send(PNG);
  const said = async (body) => { const { status, body: { error } } = await call('', { changes: [], ...body }); assert.equal(status, 400, JSON.stringify(body)); return error; };
  for (const file of ['about.md', 'garden/fern.json', 'garden/../about.md', 'garden/follow.md', 'garden/Fern.md', 'work.json']) assert.match(await said({ changes: [{ file, was: null, text: note('X') }] }), /no file of the Garden room/);
  for (const name of ['../../src/App.tsx', 'covers/x.svg', 'images/x.png', 'images/../x/y.png', 'previews/x.webp', 'covers/x.html']) assert.match(await said({ pictures: [{ name, sha }] }), /no picture of the Garden room/, name);
  assert.match(await said({ changes: [{ file: 'garden/new.md', was: null, text: note('New', 'stage: rotten\n') }] }), /New: stage is one of/);
  assert.match(await said({ changes: [{ file: 'garden/new.md', was: null, text: '---\nnonsense\n---\n' }] }), /new: Expected/);
  assert.match(await said({ changes: [{ file: 'garden.json', was: files['garden.json'], text: written({ ...plainRoom, stages: [] }) }] }), /at least one phase/);
  assert.equal((await call('', { changes: [{ file: 'garden/fern.md', was: await gitName('older'), text: note('Fern') }] })).status, 409);
  assert.deepEqual(git.log(), ['First']);
});
