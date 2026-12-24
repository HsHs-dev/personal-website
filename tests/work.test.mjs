import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { build } from 'esbuild';
import { gitName, written } from '../src/content/files.ts';
import { fakeD1 } from './fixtures/d1.mjs';
import { fakeGitHub } from './fixtures/github.mjs';
// Changing the Work room from the back office (server/work.ts, server/repos.ts), over a GitHub in memory.

const project = (name, more = {}) => ({ name, line: 'A thing.', tech: ['C'], source: 'https://github.com/HsHs-dev/' + name.toLowerCase(), ...more });
const section = (id, projects) => ({ id, name: id, line: 'All of them.', colour: '#5a92e8', projects, courses: [] });
const ROOM = { lead: 'Things.', cards: ['alpha'], sections: [section('one', ['alpha', 'beta']), section('two', [])], building: '', end: { title: 'End', line: 'Bye.' } };
const PNG = Buffer.from('\x89PNG\r\n\x1a\n0000', 'latin1').toString('base64'), PDF = Buffer.from('%PDF-1.7 my cv').toString('base64');
const site = 'https://hshsdev.pages.dev', PASSWORD = 'correct horse battery staple';
const { outputFiles } = await build({ entryPoints: ['server/guestbook.ts'], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
let copies = 0;
/** `repos`: what the public GitHub answers, by address (its other half, the site's own repository, is the one in memory). */
async function desk(t, { key = 'the-key', repos = {} } = {}) {
  const { handle } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text + `\n// work ${++copies}`).toString('base64'));
  const git = fakeGitHub({ 'content/work.json': written(ROOM), 'content/projects/alpha.json': written(project('Alpha', { icon: '/work/alpha/icon.webp' })), 'content/projects/alpha.md': 'Words.\n\n![](/work/alpha/shot.webp)\n', 'content/projects/beta.json': written(project('Beta')), 'public/work/alpha/icon.webp': 'icon', 'public/work/alpha/shot.webp': 'shot', 'public/work/alpha/shot-moving.gif': 'moving', 'public/work/beta/x.webp': 'x', 'public/cv.pdf': 'old', 'src/App.tsx': 'code' });
  const asked = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const { host, pathname, search } = new URL(url), path = pathname.slice(1) + search;
    if (host !== 'api.github.com' || pathname.startsWith('/repos/HsHs-dev/personal-website/')) return git.fetch(url, init);
    asked.push([path, !!init.headers.authorization]);
    // The desk's key opens one repository only: GitHub refuses it for the others, though anybody may read them.
    if (init.headers.authorization) return Response.json({ message: 'Not Found' }, { status: 404 });
    const answer = repos[path];
    return answer ? Response.json(answer.json ?? answer, { headers: answer.link ? { link: answer.link } : {} }) : Response.json({ message: 'Not Found' }, { status: 404 });
  });
  t.mock.method(console, 'error', () => undefined);
  const env = { GUESTBOOK_DEV: '1', ADMIN_PASSWORD: PASSWORD, GUESTBOOK: fakeD1(), GITHUB_KEY: key };
  const until = String(Date.now() + 60_000), cookie = `hds_admin=${until}.${createHmac('sha256', 'hds-guestbook-admin|' + PASSWORD).update(until).digest('hex')}`;
  const call = async (path, body, headers = { cookie }) => { const res = await handle(new Request(site + '/api/guestbook/admin/rooms/work' + path, { method: body ? 'POST' : 'GET', headers: { origin: site, ...headers }, body: body && JSON.stringify(body) }), env); return { status: res.status, body: await res.json() }; };
  const send = async (data) => (await call('/picture', { data })).body.sha;
  return { git, call, send, asked, files: (await call('')).body.files };
}

test('only whoever is signed in gets in', async (t) => {
  const { git, call, asked } = await desk(t);
  git.asked.length = 0;
  for (const [path, body] of [[''], ['', { changes: [] }], ['/picture', { data: PNG }], ['/repos'], ['/repo?name=HsHs-dev/alpha'], ['/get?url=https://x.example/a.png'], ['/file?name=work.json'], ['/versions?of=alpha']]) assert.equal((await call(path, body, {})).status, 401, path);
  assert.deepEqual([asked, git.asked], [[], []]);
});

test('a project comes in with its page and its pictures, into a section, in one commit; a CV beside it', async (t) => {
  const { git, call, send, files } = await desk(t);
  assert.deepEqual(Object.keys(files).sort(), ['projects/alpha.json', 'projects/alpha.md', 'projects/beta.json', 'work.json']);
  const room = { ...ROOM, sections: [ROOM.sections[0], section('two', ['gamma'])] };
  const changes = [{ file: 'projects/gamma.json', was: null, text: written(project('Gamma', { card: '/work/gamma/card-1.png' })) }, { file: 'projects/gamma.md', was: null, text: 'It is.\n\n![Look](/work/gamma/shot-1.png)\n' }, { file: 'work.json', was: files['work.json'], text: written(room) }];
  assert.match((await call('', { changes })).body.error, /Gamma: there is no picture gamma\/card-1\.png/);
  const sha = await send(PNG), pictures = [...['gamma/card-1.png', 'gamma/shot-1.png'].map((name) => ({ name, sha })), { name: 'cv.pdf', sha: await send(PDF) }];
  const done = await call('', { changes, pictures });
  assert.equal(done.status, 200, done.body.error);
  assert.deepEqual(git.log(), ['Work: added Gamma; arranged the room; a new CV', 'First']);
  assert.equal(git.read('public/work/gamma/shot-1.png').toString('base64'), PNG);
  assert.equal(git.read('public/cv.pdf').toString('base64'), PDF);
  // The CV can be all that is new.
  assert.equal((await call('', { changes: [], pictures: [{ name: 'cv.pdf', sha: await send(Buffer.from('%PDF-1.7 another').toString('base64')) }] })).status, 200);
  assert.equal(git.log()[0], 'Work: a new CV');
});

test('a deleted project takes its page and its pictures along, and can be brought back whole', async (t) => {
  const { git, call, files } = await desk(t), room = { ...ROOM, cards: [], sections: [section('one', ['beta']), section('two', [])] };
  const gone = { file: 'projects/alpha.json', was: files['projects/alpha.json'], text: null };
  assert.match((await call('', { changes: [gone] })).body.error, /no project alpha/);
  assert.equal((await call('', { changes: [gone, { file: 'work.json', was: files['work.json'], text: written(room) }] })).status, 200);
  for (const [path, is] of [['content/projects/alpha.md', false], ['public/work/alpha/icon.webp', false], ['public/work/alpha/shot-moving.gif', false], ['public/work/beta/x.webp', true], ['src/App.tsx', true]]) assert.equal(!!git.read(path), is, path);
  const { body: { versions } } = await call('/versions?of=alpha');
  assert.deepEqual(versions.map(({ words }) => words), ['Work: took out alpha; arranged the room', 'First']);
  const { body: old } = await call(`/versions?of=alpha&at=${versions[1].id}`);
  assert.equal(JSON.parse(old.text).name, 'Alpha');
  assert.deepEqual(Object.fromEntries(Object.entries(old.pictures).map(([name, data]) => [name, Buffer.from(data, 'base64').toString()])), { 'alpha/icon.webp': 'icon', 'alpha/shot.webp': 'shot', 'alpha/shot-moving.gif': 'moving' });
});

test('a picture that left its page goes with that change; one still on it stays', async (t) => {
  const { git, call, files } = await desk(t);
  assert.equal((await call('', { changes: [{ file: 'projects/alpha.md', was: files['projects/alpha.md'], text: 'Only words.\n' }], pictures: ['alpha/shot.webp', 'alpha/shot-moving.gif', 'alpha/shot-moving.webp'].map((name) => ({ name, sha: null })) })).status, 200);
  assert.deepEqual(['shot.webp', 'shot-moving.gif', 'icon.webp'].map((name) => !!git.read('public/work/alpha/' + name)), [false, false, true]);
  assert.equal(git.log()[0], 'Work: changed alpha');
});

test('what the site could not be built from is refused, and nothing else can be written', async (t) => {
  const { git, call, send, files } = await desk(t), sha = await send(PNG);
  const said = async (body) => { const { status, body: { error } } = await call('', { changes: [], ...body }); assert.equal(status, 400, JSON.stringify(body)); return error; };
  for (const file of ['about.md', 'projects/../../src/App.tsx', 'projects/A.json', 'projects/keypad.json', 'library.json']) assert.match(await said({ changes: [{ file, was: null, text: '{}' }] }), /no file of the Work room/);
  for (const name of ['../../src/App.tsx', 'alpha/../../x.png', 'alpha/x.svg', 'cv.png', 'keypad/x.png', 'digits.bin', 'alpha/x.html']) assert.match(await said({ pictures: [{ name, sha }] }), /no picture of the Work room/, name);
  assert.match(await said({ pictures: [{ name: 'alpha/x.png', sha: 'main' }] }), /no picture/);
  assert.match(await said({ changes: [{ file: 'projects/new.json', was: null, text: written(project('New')) }] }), /new is in no section/);
  assert.match(await said({ changes: [{ file: 'projects/ghost.md', was: null, text: 'Boo' }] }), /no project ghost/);
  assert.match(await said({ changes: [{ file: 'work.json', was: files['work.json'], text: written({ ...ROOM, sections: [] }) }] }), /sections/);
  assert.match(await said({ changes: [{ file: 'projects/beta.json', was: files['projects/beta.json'], text: written(project('Beta', { live: 'javascript:alert(1)' })) }] }), /https/);
  assert.match((await call('/picture', { data: Buffer.from('<svg onload="x">').toString('base64') })).body.error, /WebP, a PNG, a GIF or a JPEG/);
  assert.equal((await call('', { changes: [{ file: 'projects/beta.json', was: await gitName('older'), text: written(project('Beta')) }] })).status, 409);
  assert.deepEqual(git.log(), ['First']);
});

const raw = (name, more = {}) => ({ full_name: 'HsHs-dev/' + name, description: 'Does things.', language: 'C', pushed_at: '2026-12-01T10:00:00Z', homepage: '', fork: false, archived: false, private: false, ...more });
const day = (date) => ({ commit: { author: { date: date + 'T10:00:00Z' } } });
test('my projects are read from GitHub: the public ones, without the key where it does not open them', async (t) => {
  const { call, asked } = await desk(t, { repos: {
    'users/HsHs-dev/repos?per_page=100&sort=pushed&page=1': [raw('thing', { homepage: 'https://thing.example/' }), raw('secret', { private: true }), raw('odd', { homepage: 'javascript:alert(1)' })],
    'repos/HsHs-dev/thing': raw('thing', { homepage: 'https://thing.example/' }), 'repos/HsHs-dev/secret': raw('secret', { private: true }),
    'repos/HsHs-dev/thing/languages': { C: 900, Makefile: 20, Python: 200 },
    'repos/HsHs-dev/thing/commits?per_page=1': { json: [day('2026-12-01')], link: '<https://api.github.com/x?per_page=1&page=2>; rel="next", <https://api.github.com/x?per_page=1&page=42>; rel="last"' },
    'repos/HsHs-dev/thing/commits?per_page=1&page=42': [day('2026-03-05')],
    'repos/HsHs-dev/thing/readme': { path: 'docs/README.md', content: Buffer.from('# Thing\n\nسلام').toString('base64') },
  } });
  const { body: { repos } } = await call('/repos');
  assert.deepEqual(repos.map(({ name, home }) => [name, home]), [['HsHs-dev/thing', 'https://thing.example/'], ['HsHs-dev/odd', '']]);
  assert.ok(asked.some(([, keyed]) => !keyed));
  const { body } = await call('/repo?name=HsHs-dev/thing');
  assert.deepEqual(body, { name: 'HsHs-dev/thing', about: 'Does things.', home: 'https://thing.example/', languages: ['C', 'Python'], commits: 42, first: '2026-03-05', last: '2026-12-01', readme: '# Thing\n\nسلام', base: 'https://github.com/HsHs-dev/thing/blob/HEAD/docs/', raw: 'https://raw.githubusercontent.com/HsHs-dev/thing/HEAD/docs/' });
  for (const name of ['HsHs-dev/secret', 'HsHs-dev/none', '../x', 'a/b/c', '']) assert.equal((await call('/repo?name=' + encodeURIComponent(name))).status, 404, name);
});
