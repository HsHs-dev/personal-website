import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { written } from '../src/content/files.ts';
import { ALWAYS, bellOf, fill, hallFaults, nth, picturesOfHall, printed, SOURCES } from '../src/content/hallModel.ts';
import { fakeD1 } from './fixtures/d1.mjs';
import { fakeGitHub } from './fixtures/github.mjs';
// The hall's newspaper: its rules (src/content/hallModel.ts), and printing it from the back office (server/hall.ts).

const story = (more = {}) => ({ id: 'one', source: 'words', kicker: '', heading: 'Nothing happened', text: 'All day.', ...more });
const hall = (stories = [story()], more = {}) => ({ paper: { shown: true, phones: true, name: 'News', lettering: 'roman', colour: 'white', left: '', right: '', line: { left: '', middle: '{date}', right: '' }, tilt: 0, rooms: true, stories, ...more } });

test('the paper that is in the house is written as the desk would write it, and nothing is wrong with it', () => {
  const text = readFileSync('content/hall.json', 'utf8').replaceAll('\r\n', '\n'), room = JSON.parse(text);
  assert.equal(written(room), text);
  assert.deepEqual(hallFaults(room), []);
});

test('the paper fills its blanks from the rooms, and leaves out what has nothing to say', () => {
  const always = Object.fromEntries(Object.keys(ALWAYS).map((name) => [name, name.toUpperCase()]));
  assert.equal(fill('{a} and {a}', { a: 'x' }), 'x and x');
  assert.equal(fill('{a}', { a: '' }), null);
  const { paper } = hall([story({ id: 'book', source: 'book', heading: '{book}, {date}', picture: 'own' }), story({ id: 'guest', source: 'guest', heading: '{guest} was here' }), story({ id: 'note', source: 'note', heading: 'A note', kicker: '{summary}', link: '/elsewhere' })]);
  const out = printed(paper, always, ({ source }) => ({ book: { values: { book: 'Dune' }, link: '/library/dune', picture: '/covers/dune.webp' }, guest: null, note: { values: {}, link: '/garden/x' } })[source]);
  assert.deepEqual(out.map(({ id, kicker, heading, link, picture }) => [id, kicker, heading, link, picture]), [['book', '', 'Dune, DATE', '/library/dune', '/covers/dune.webp'], ['note', '', 'A note', '/elsewhere', undefined]]);
});

test('what is wrong with the paper is said in words', () => {
  const says = (room, words) => assert.match(hallFaults(room).join('\n'), words);
  says({}, /needs its newspaper/);
  says(hall([]), /needs a story/);
  says(hall([story()], { name: ' ' }), /needs a name/);
  says(hall([story()], { lettering: 'comic' }), /no such lettering/);
  says(hall([story()], { tilt: 40 }), /15 degrees/);
  says(hall([story()], { left: '{book}' }), /Left of the name: there is no blank \{book\}/);
  says(hall([story({ heading: '' })]), /Story 1 needs a headline/);
  says(hall([story({ text: '{guest}' })]), /Story 1: there is no blank \{guest\}/);
  says(hall([story({ source: 'weather' })]), /about nothing/);
  says(hall([story({ link: 'javascript:alert(1)' })]), /leads to a page/);
  for (const picture of ['own', 'https://x.example/a.png', '/../secret.png']) says(hall([story({ picture })]), /picture is one of the site/);
  for (const source of Object.keys(SOURCES)) assert.deepEqual(hallFaults(hall([story({ source, text: Object.keys(SOURCES[source].blanks).map((name) => `{${name}}`).join(' ') })])), []);
  assert.deepEqual(picturesOfHall(hall([story({ picture: '/hall/paper/a-1.webp' }), story({ picture: '/brand/x.webp' })])), ['a-1.webp']);
});

const { outputFiles } = await build({ entryPoints: ['server/guestbook.ts'], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
test('the paper is printed with its picture in one commit, and an old picture goes', async (t) => {
  const { handle } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text + '\n// hall').toString('base64'));
  const git = fakeGitHub({ 'content/hall.json': written(hall([story({ picture: '/hall/paper/old-1.webp' })])), 'public/hall/paper/old-1.webp': 'old', 'src/App.tsx': 'code' });
  t.mock.method(globalThis, 'fetch', (url, init) => git.fetch(url, init));
  t.mock.method(console, 'error', () => undefined);
  const site = 'https://hshsdev.pages.dev', PASSWORD = 'correct horse battery staple', env = { GUESTBOOK_DEV: '1', ADMIN_PASSWORD: PASSWORD, GUESTBOOK: fakeD1(), GITHUB_KEY: 'the-key' };
  const until = String(Date.now() + 60_000), signed = { cookie: `hds_admin=${until}.${createHmac('sha256', 'hds-guestbook-admin|' + PASSWORD).update(until).digest('hex')}` };
  const call = async (path, body, headers = signed) => { const res = await handle(new Request(site + '/api/guestbook/admin/rooms/hall' + path, { method: body ? 'POST' : 'GET', headers: { origin: site, ...headers }, body: body && JSON.stringify(body) }), env); return { status: res.status, body: await res.json() }; };
  assert.equal((await call('', { changes: [] }, {})).status, 401);
  const { files } = (await call('')).body, was = files['hall.json'], to = (room) => [{ file: 'hall.json', was, text: written(room) }];
  assert.deepEqual(Object.keys(files), ['hall.json']);
  assert.match((await call('', { changes: to(hall([])) })).body.error, /needs a story/);
  const next = to(hall([story({ picture: '/hall/paper/new-2.webp' })]));
  assert.match((await call('', { changes: next })).body.error, /no picture new-2\.webp/);
  assert.match((await call('', { changes: next, pictures: [{ name: '../x.webp', sha: 'a'.repeat(40) }] })).body.error, /no picture of the Hall room/);
  const { sha } = (await call('/picture', { data: Buffer.from('\x89PNG\r\n\x1a\n0000', 'latin1').toString('base64') })).body;
  const done = await call('', { changes: next, pictures: [{ name: 'new-2.webp', sha }, { name: 'old-1.webp', sha: null }] });
  assert.equal(done.status, 200, done.body.error);
  assert.deepEqual(git.log(), ['Hall: changed something in the hall or on the desk', 'First']);
  assert.ok(git.read('public/hall/paper/new-2.webp') && !git.read('public/hall/paper/old-1.webp'));
});

test('the doorbell says which one you are, and what is wrong with its plate', () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 43, 111, 1002].map(nth), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '43rd', '111th', '1,002nd']);
  const bell = bellOf(hall());
  for (const [more, says] of [[{ words: '' }, /before it is rung/], [{ thanks: 'You are the {count}' }, /no blank \{count\}/], [{ after: 'A great many more than fit on it' }, /24 letters/], [{ from: 0 }, /whole number/]]) assert.match(hallFaults({ ...hall(), bell: { ...bell, ...more } }).join('\n'), says);
  assert.deepEqual(hallFaults({ ...hall(), bell }), []);
});

test('whoever rings the bell is counted once, only from this site', async () => {
  const { handle } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text + '\n// bell').toString('base64'));
  const site = 'https://hshsdev.pages.dev', env = { GUESTBOOK_DEV: '1', GUESTBOOK: fakeD1() };
  const call = async (method, ip, origin = site) => { const res = await handle(new Request(site + '/api/guestbook/bell', { method, headers: { origin, 'cf-connecting-ip': ip } }), env); return [res.status, await res.json()]; };
  assert.deepEqual(await call('GET', '203.0.113.1'), [200, { count: 0 }]);
  assert.deepEqual(await call('POST', '203.0.113.1'), [200, { count: 1, first: true }]);
  assert.deepEqual(await call('POST', '203.0.113.1'), [200, { count: 1, first: false }]);
  assert.deepEqual(await call('POST', '203.0.113.2'), [200, { count: 2, first: true }]);
  assert.equal((await call('POST', '203.0.113.3', 'https://elsewhere.example'))[0], 403);
  assert.deepEqual(await call('GET', '203.0.113.3'), [200, { count: 2 }]);
});

test('the desk has only what is drawn, each once and with its words', () => {
  const room = JSON.parse(readFileSync('content/hall.json', 'utf8')), wrong = (next) => hallFaults({ ...room, desk: { ...room.desk, ...next } }).join('\n');
  assert.equal(wrong({}), '');
  assert.match(wrong({ things: [] }), /empty/);
  assert.match(wrong({ things: [room.desk.things[0], room.desk.things[0]] }), /twice/);
  assert.match(wrong({ things: [{ ...room.desk.things[0], text: '' }] }), /The screen needs a name/);
  assert.match(wrong({ note: ['one', 'two', 'three', 'four'] }), /three lines/);
  assert.match(wrong({ inside: { title: 'In it', rows: [{ label: 'Editor', text: '' }] } }), /both its halves/);
  // The screen on the desk shows this file, and has room for so much.
  const shown = readFileSync('src/site/uses/touch.ts', 'utf8').trimEnd().split('\n');
  assert.ok(shown.length <= 11 && shown.every((line) => line.length <= 56), 'touch.ts is too long for the drawn screen');
});

test('the hall taken apart: each of its layers is told about, once', () => {
  const room = JSON.parse(readFileSync('content/hall.json', 'utf8')), { layers } = room.apart, wrong = (next) => hallFaults({ ...room, apart: { ...room.apart, ...next } }).join('\n');
  assert.equal(wrong({}), '');
  assert.match(wrong({ title: ' ' }), /needs a title/);
  assert.match(wrong({ layers: layers.slice(1) }), /told about once/);
  assert.match(wrong({ layers: [layers[0], ...layers.slice(0, -1)] }), /told about once/);
  assert.match(wrong({ layers: layers.map((layer) => (layer.id === 'window' ? { ...layer, text: '' } : layer)) }), /The window, taken apart/);
});
