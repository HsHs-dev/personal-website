import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { gitName, whatChanges, written } from '../src/content/files.ts';
import { addressFor, bookFaults, isbnForms, isbnHolds, isbnOf, onShelf, roomFaults, spineColour } from '../src/content/libraryModel.ts';
import { fakeD1 } from './fixtures/d1.mjs';
import { fakeGitHub } from './fixtures/github.mjs';
// The Library's files (src/content/libraryModel.ts), and changing them from the back office (server/library.ts, server/catalogue.ts).

const ROOM = { shelves: [{ id: 'reading', button: 'Reading', label: 'Reading it now', empty: 'Nothing.' }, { id: 'want', button: 'Might read', label: 'Might read', empty: 'Nothing.' }], order: { reading: ['dune'] } };
const book = (title, more = {}) => ({ title, author: 'Ada Writer', group: 'General', status: 'want', ...more });
const WEBP = Buffer.from('RIFF\0\0\0\0WEBPVP8 ').toString('base64');

test('every record is written as the desk would write it, so a change touches only what was changed', async () => {
  const { shelves } = JSON.parse(readFileSync('content/library.json', 'utf8'));
  for (const name of readdirSync('content/books').filter((file) => file.endsWith('.json'))) {
    const text = readFileSync('content/books/' + name, 'utf8').replaceAll('\r\n', '\n');
    assert.equal(written(JSON.parse(text)), text, name);
    assert.deepEqual(bookFaults(JSON.parse(text), shelves), [], name);
  }
  assert.equal(await gitName('كتاب\n'), execFileSync('git', ['hash-object', '--stdin'], { input: 'كتاب\n' }).toString().trim());
});

test('books stand in my order, then by title; what is wrong is said in words', () => {
  const books = ['zebra', 'dune', 'apple', 'middle'].map((slug) => ({ slug, title: slug, status: slug === 'middle' ? 'want' : 'reading' }));
  assert.deepEqual(onShelf('reading', books, { reading: ['zebra', 'gone', 'dune'] }).map(({ slug }) => slug), ['zebra', 'dune', 'apple']);
  assert.deepEqual(onShelf('reading', books, {}).map(({ slug }) => slug), ['apple', 'dune', 'zebra']);
  assert.deepEqual(onShelf('constructor', books, {}), []);
  assert.match(bookFaults(book(''), ROOM.shelves)[0], /title/);
  assert.match(bookFaults(book('A', { status: 'lost' }), ROOM.shelves)[0], /reading, want/);
  assert.match(bookFaults(book('A', { onclick: 'x' }), ROOM.shelves)[0], /onclick/);
  assert.equal(bookFaults(book('A', { cover: '/covers/../x.webp' }), ROOM.shelves).length, 1);
  assert.deepEqual(roomFaults(ROOM), []);
  for (const room of [{}, { ...ROOM, shelves: [] }, { ...ROOM, order: { lost: [] } }, { ...ROOM, shelves: [ROOM.shelves[0], ROOM.shelves[0]] }, { ...ROOM, shelves: [{ ...ROOM.shelves[0], button: ' ' }] }]) assert.ok(roomFaults(room).length, JSON.stringify(room));
});

test('an ISBN is found in what was typed; a new book gets an address of its own', () => {
  for (const [typed, isbn] of [['978-0-7352-1129-2', '9780735211292'], ['Dune 0 441 01359 7', '0441013597'], ['080442957x', '080442957X'], ['1984', undefined], ['12345678901234', undefined]]) assert.equal(isbnOf(typed), isbn, typed);
  const there = { dune: { title: 'Dune', author: 'Frank Herbert' } }, at = (title, author, isbn) => addressFor({ title, author, isbn }, (slug) => there[slug]);
  assert.deepEqual(at('Dune', 'F. Herbert'), { already: 'dune' });
  assert.deepEqual(at('Dune: The Butlerian Jihad', 'Brian Herbert'), { slug: 'dune-the-butlerian-jihad' });
  assert.deepEqual(at('كتاب تجريبي', 'مؤلف'), { slug: 'ktab-tjryby' });
  assert.deepEqual(at('吾輩は猫である', '夏目漱石', '9784101010014'), { slug: 'isbn-9784101010014' });
  assert.deepEqual(at('Browse', 'Ada Writer'), { slug: 'browse-writer' });
  for (const [isbn, holds] of [['9781492043447', true], ['9781492043448', false], ['080442957X', true], ['0804429570', false]]) assert.equal(isbnHolds(isbn), holds, isbn);
  assert.deepEqual([isbnForms('1492043451'), isbnForms('978-1-492-04345-4'), isbnForms('9791032305690'), isbnForms()], [['1492043451', '9781492043454'], ['1492043451', '9781492043454'], ['9791032305690'], []]);
  assert.equal(spineColour(1, 1, 1), '#9e9e9e');
  const did = (file, isNew, text) => ({ file, isNew, text });
  assert.equal(whatChanges([did('books/a.json', true, '{"title":"A"}'), did('books/a.md', true, 'x'), did('books/b.md', false, 'x'), did('books/c.json', false, null), did('library.json', false, '{}')], { many: 'books', room: 'arranged the shelves' }), 'added A; took out c; changed b; arranged the shelves');
});

const site = 'https://hshsdev.pages.dev', PASSWORD = 'correct horse battery staple';
const { outputFiles } = await build({ entryPoints: ['server/guestbook.ts'], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
let copies = 0;
async function desk(t, { key = 'the-key', web } = {}) {
  const { handle } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text + `\n// library ${++copies}`).toString('base64'));
  const git = fakeGitHub({ 'content/library.json': written(ROOM), 'content/about.md': 'x', 'content/books/dune.json': written(book('Dune', { status: 'reading', cover: '/covers/dune.webp' })), 'content/books/dune.md': 'Sand.\n', 'content/books/dune-two.json': written(book('Dune Two', { cover: '/covers/dune-two.webp' })), 'public/covers/dune.webp': 'old', 'public/covers/dune-two.webp': 'other', 'src/App.tsx': 'code' });
  const asked = [];
  t.mock.method(globalThis, 'fetch', (url, init) => { asked.push(String(url)); return new URL(url).host === 'api.github.com' ? git.fetch(url, init) : web ? web(new URL(url)) : Promise.reject(new Error('offline')); });
  t.mock.method(console, 'error', () => undefined);
  const env = { GUESTBOOK_DEV: '1', ADMIN_PASSWORD: PASSWORD, GUESTBOOK: fakeD1(), GITHUB_KEY: key };
  const until = String(Date.now() + 60_000), cookie = `hds_admin=${until}.${createHmac('sha256', 'hds-guestbook-admin|' + PASSWORD).update(until).digest('hex')}`;
  const raw = (path, body, headers = { cookie }) => handle(new Request(site + '/api/guestbook/admin/rooms/library' + path, { method: body ? 'POST' : 'GET', headers: { origin: site, ...headers }, body: body && JSON.stringify(body) }), env);
  const once = async (...args) => { const res = await raw(...args); return { status: res.status, body: await res.json() }; };
  // (Covers are sent one by one, before the change that uses them.)
  const call = async (path, { covers, ...body } = {}, ...more) => {
    const pictures = [];
    for (const { name, data } of covers ?? []) { const sent = await once('/picture', { data }); if (sent.status !== 200) return sent; pictures.push({ name, sha: sent.body.sha }); }
    return once(path, 'changes' in body ? { ...body, ...(covers && { pictures }) } : undefined, ...more);
  };
  return { git, call, raw, asked, env, files: (await call('')).body.files };
}

test('only whoever is signed in gets in, for the catalogues too', async (t) => {
  const { call, asked } = await desk(t);
  asked.length = 0;
  for (const [path, body] of [[''], ['', { changes: [] }], ['/find?q=dune'], ['/cover?url=https://x.example/a.jpg'], ['/file?name=library.json'], ['/versions?of=dune']]) assert.equal((await call(path, body, {})).status, 401, path);
  assert.deepEqual(asked, []);
});

test('a book is added with its cover, another changed, and the shelves arranged, all in one commit', async (t) => {
  const { git, call, files } = await desk(t);
  assert.deepEqual(Object.keys(files).sort(), ['books/dune-two.json', 'books/dune.json', 'books/dune.md', 'library.json']);
  assert.equal(files['library.json'], await gitName(written(ROOM)));
  assert.equal((await call('/file?name=books/dune.md')).body.text, 'Sand.\n');
  const done = await call('', {
    changes: [
      { file: 'books/new.json', was: null, text: written(book('New', { cover: '/covers/new--a1b2c.webp' })) }, { file: 'books/new.md', was: null, text: 'Good.\n' },
      { file: 'books/dune.json', was: files['books/dune.json'], text: written(book('Dune', { cover: '/covers/dune--zz9.webp' })) },
      { file: 'library.json', was: files['library.json'], text: written({ ...ROOM, order: { want: ['new', 'dune'] } }) },
    ],
    covers: [{ name: 'new--a1b2c.webp', data: WEBP }, { name: 'dune--zz9.webp', data: WEBP }, { name: 'nobodys.webp', data: WEBP }],
  });
  assert.equal(done.status, 200, done.body.error);
  assert.deepEqual(git.log(), ['Library: added New; changed Dune; arranged the shelves', 'First']);
  const now = Object.keys((await call('')).body.files);
  assert.ok(now.includes('books/new.md') && now.includes('books/dune.md'));
  assert.equal(git.read('public/covers/new--a1b2c.webp').toString('base64'), WEBP);
  // Its old cover went; that of the book with the longer name did not, nor came one that nobody has.
  for (const [path, is] of [['public/covers/dune.webp', false], ['public/covers/dune--zz9.webp', true], ['public/covers/dune-two.webp', true], ['public/covers/nobodys.webp', false], ['src/App.tsx', true]]) assert.equal(!!git.read(path), is, path);
});

test('a deleted book takes its page and its cover with it, and can be brought back whole', async (t) => {
  const { git, call, files } = await desk(t);
  assert.equal((await call('', { changes: [{ file: 'books/dune.json', was: files['books/dune.json'], text: null }] })).status, 200);
  for (const path of ['content/books/dune.json', 'content/books/dune.md', 'public/covers/dune.webp']) assert.equal(git.read(path), undefined, path);
  assert.ok(git.read('content/books/dune-two.json') && git.read('public/covers/dune-two.webp'));
  const { body: { versions } } = await call('/versions?of=dune');
  assert.deepEqual(versions.map(({ words }) => words), ['Library: took out dune', 'First']);
  assert.equal((await call(`/versions?of=dune&at=${versions[0].id}`)).status, 404);
  const { body: old } = await call(`/versions?of=dune&at=${versions[1].id}`);
  assert.equal(JSON.parse(old.text).title, 'Dune');
  assert.deepEqual([old.words, Object.entries(old.pictures).map(([name, data]) => [name, Buffer.from(data, 'base64').toString()])], ['Sand.\n', [['dune.webp', 'old']]]);
});

test('a book has a picture of its back, beside its cover; the one it had before goes', async (t) => {
  const { git, call, files } = await desk(t), dune = (more) => written(book('Dune', { status: 'reading', cover: '/covers/dune.webp', ...more }));
  assert.equal((await call('', { changes: [{ file: 'books/dune.json', was: files['books/dune.json'], text: dune({ back: '/covers/dune--b1.webp' }) }], covers: [{ name: 'dune--b1.webp', data: WEBP }] })).status, 200);
  assert.ok(git.read('public/covers/dune.webp') && git.read('public/covers/dune--b1.webp'));
  const again = { changes: [{ file: 'books/dune.json', was: await gitName(dune({ back: '/covers/dune--b1.webp' })), text: dune({ back: '/covers/dune--b2.webp' }) }] };
  assert.match((await call('', again)).body.error, /there is no picture dune--b2\.webp/);
  assert.equal((await call('', { ...again, covers: [{ name: 'dune--b2.webp', data: WEBP }] })).status, 200);
  assert.deepEqual(['dune.webp', 'dune--b1.webp', 'dune--b2.webp'].map((name) => !!git.read('public/covers/' + name)), [true, false, true]);
});

test('the barcode on a book’s back is the one of its ISBN', async () => {
  const { outputFiles: [{ text }] } = await build({ entryPoints: ['src/site/library/barcode.ts'], bundle: true, format: 'esm', write: false }), { barcode } = await import('data:text/javascript;base64,' + Buffer.from(text).toString('base64'));
  // Read as a scanner does: each digit's seven bars on the left say which digit and which hand; the hands say the first.
  const read = (bars) => {
    const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'], R = L.map((b) => b.replace(/./g, (x) => 1 - x)), G = R.map((b) => [...b].reverse().join(''));
    assert.equal(bars.length, 95);
    assert.deepEqual([bars.slice(0, 3), bars.slice(45, 50), bars.slice(92)], ['101', '01010', '101']);
    const sevens = (from) => Array.from({ length: 6 }, (_, i) => bars.slice(from + i * 7, from + i * 7 + 7));
    const left = sevens(3), hands = left.map((b) => (L.includes(b) ? 'L' : 'G')).join('');
    return ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'].indexOf(hands) + left.map((b) => (L.includes(b) ? L : G).indexOf(b)).join('') + sevens(50).map((b) => R.indexOf(b)).join('');
  };
  for (const [isbn, number] of [['9780735211292', '9780735211292'], ['1492043451', '9781492043454'], ['9791032305690', '9791032305690']]) { const code = barcode(isbn); assert.equal(code.number, number); assert.equal(read(code.bars), number); }
  assert.equal(barcode(undefined), null);
});

test('a file changed elsewhere is not written over; another one changed meanwhile does not matter', async (t) => {
  const { git, call, files } = await desk(t);
  const change = { changes: [{ file: 'books/dune.md', was: files['books/dune.md'], text: 'More sand.\n' }] };
  git.meanwhile = () => git.push({ 'content/books/dune-two.json': written(book('Dune Two', { pages: 9 })) }, 'Theirs');
  assert.equal((await call('', change)).status, 200);
  assert.deepEqual(git.log(), ['Library: changed dune', 'Theirs', 'First']);
  const late = await call('', { changes: [{ file: 'books/dune.md', was: files['books/dune.md'], text: 'Mine.\n' }] });
  assert.deepEqual([late.status, late.body.clash], [409, ['books/dune.md']]);
  assert.equal((await call('', { changes: [{ file: 'books/dune.json', was: null, text: written(book('Dune')) }] })).status, 409);
});

test('what is no book is refused, in words, and nothing else can be written', async (t) => {
  const { git, call, files } = await desk(t);
  const said = async (changes, covers) => { const { status, body } = await call('', { changes, covers }); assert.equal(status, 400, JSON.stringify(changes)); return body.error; };
  for (const file of ['about.md', '../src/App.tsx', 'books/../../src/App.tsx', 'books/browse.json', 'books/A.json', 'books/a.tsx', undefined]) assert.match(await said([{ file, was: null, text: '{}' }]), /no file of the Library room/);
  assert.match(await said([{ file: 'library.json', was: files['library.json'], text: null }]), /no file of the Library room/);
  assert.match(await said([{ file: 'books/a.json', was: null, text: '{' }]), /damaged/);
  assert.match(await said([{ file: 'books/a.json', was: null, text: written(book('A', { status: 'lost' })) }]), /^A: It stands on no shelf/);
  assert.match(await said([{ file: 'books/a.json', was: null, text: written(book('A', { cover: '/covers/none.webp' })) }]), /there is no picture none\.webp/);
  assert.match(await said([{ file: 'books/ghost.md', was: null, text: 'Boo' }]), /no book ghost/);
  assert.match(await said([{ file: 'library.json', was: files['library.json'], text: written({ ...ROOM, shelves: [] }) }]), /shelves/);
  assert.match(await said([{ file: 'books/a.json', was: null, text: written(book('A')) }], [{ name: 'a--x.webp', data: Buffer.from('<svg>').toString('base64') }]), /a WebP, a PNG, a GIF or a JPEG/);
  assert.match(await said([]), /nothing/);
  assert.deepEqual(git.log(), ['First']);
  assert.equal((await call('/file?name=../src/App.tsx')).status, 404);
  assert.equal((await call('/versions?of=../about')).status, 404);
});

test('the catalogues are asked together: the same book from two of them is one; asleep ones do not matter', async (t) => {
  const answers = {
    'www.goodreads.com': [{ title: 'Dune (Dune, #1)', bookTitleBare: 'Dune', author: { name: 'Frank Herbert' }, numPages: 658, imageUrl: 'https://i.gr-assets.com/books/1l/44767458._SX50_.jpg' }, { title: 'No Picture', author: { name: 'X Y' }, imageUrl: 'https://s.gr-assets.com/nophoto/book.png' }],
    'openlibrary.org': { docs: [{ title: 'Dune', author_name: ['F. Herbert'], cover_i: 77, first_publish_year: 1965 }, { title: 'Dune Messiah', author_name: ['Frank Herbert'] }] },
  };
  const { call, asked } = await desk(t, { web: async (url) => (answers[url.host] ? Response.json(answers[url.host]) : new Response('busy', { status: 429 })) });
  const { body } = await call('/find?q=dune');
  assert.deepEqual(body.books.map(({ title }) => title), ['Dune', 'No Picture', 'Dune Messiah']);
  assert.deepEqual(body.books[0], { title: 'Dune', author: 'Frank Herbert', pages: 658, year: 1965, covers: ['https://i.gr-assets.com/books/1l/44767458.jpg', 'https://covers.openlibrary.org/b/id/77-L.jpg'] });
  assert.deepEqual([body.books[1].covers, body.asleep], [[], false]);
  await call('/find?q=' + encodeURIComponent('978-0-441-01359-3'));
  assert.ok(asked.some((url) => url.includes('isbn=9780441013593')) && asked.some((url) => decodeURIComponent(url).includes('isbn:9780441013593')));
  answers['www.goodreads.com'] = answers['openlibrary.org'] = undefined;
  assert.deepEqual((await call('/find?q=dune')).body, { books: [], silent: ['Goodreads', 'Open Library', 'Google Books'], asleep: true });
});

test('the ISBN of an e-book leads to the printed book, and to what the others know of it', async (t) => {
  const printed = '9781492043454', page = '<head><script type="application/ld+json">' + JSON.stringify({ '@type': 'Book', name: 'Fundamentals of Software Architecture', isbn: printed, numberOfPages: 432, datePublished: '2020-01-29', author: [{ name: 'Mark Richards' }, { name: 'Neal Ford' }] }) + '</script></head>';
  const web = async (url) => {
    if (url.host === 'www.oreilly.com') return url.pathname.endsWith('/9781492043447/') ? new Response(page, { headers: { 'content-type': 'text/html' } }) : new Response('', { status: 404 });
    if (url.host === 'www.goodreads.com') return Response.json(url.searchParams.get('q') === printed ? [{ bookTitleBare: 'Fundamentals of Software Architecture: An Engineering Approach', author: { name: 'Mark Richards' }, numPages: 422, imageUrl: 'https://i.gr-assets.com/books/44._SX50_.jpg' }] : []);
    return url.host === 'openlibrary.org' ? Response.json({ docs: [] }) : new Response('busy', { status: 429 });
  };
  const { call } = await desk(t, { web });
  assert.deepEqual((await call('/find?q=9781492043447')).body, { books: [{ title: 'Fundamentals of Software Architecture', author: 'Mark Richards, Neal Ford', pages: 432, year: 2020, isbn: '9781492043447', covers: ['https://www.oreilly.com/library/cover/9781492043447/1000w/', 'https://i.gr-assets.com/books/44.jpg'] }], silent: ['Google Books'], asleep: false });
  assert.deepEqual((await call('/find?q=9780441013593')).body, { books: [], silent: ['Google Books'], asleep: false });
});

test('a picture comes through the desk only if it is one, and can do nothing there', async (t) => {
  const web = async (url) => ({ '/a.jpg': new Response('picture', { headers: { 'content-type': 'image/jpeg' } }), '/a.svg': new Response('<svg><script/></svg>', { headers: { 'content-type': 'image/svg+xml' } }), '/page': new Response('<html>', { headers: { 'content-type': 'text/html' } }), '/huge': new Response(new Uint8Array(9_000_000), { headers: { 'content-type': 'image/png' } }) })[url.pathname] ?? new Response('', { status: 404 });
  const { raw } = await desk(t, { web }), get = (url) => raw('/cover?url=' + encodeURIComponent(url));
  const good = await get('https://x.example/a.jpg');
  assert.deepEqual([good.status, await good.text(), good.headers.get('x-content-type-options')], [200, 'picture', 'nosniff']);
  assert.match((await get('https://x.example/a.svg')).headers.get('content-security-policy'), /default-src 'none'.*sandbox/);
  for (const [url, status] of [['https://x.example/page', 400], ['https://x.example/huge', 400], ['https://x.example/none', 502], ['http://x.example/a.jpg', 400], ['https://x.example:8443/a.jpg', 400], ['file:///etc/passwd', 400], ['dune', 400]]) assert.equal((await get(url)).status, status, url);
});

test('with no key the Library can still be tried, catalogues included', async (t) => {
  const { call, files } = await desk(t, { key: '', web: async () => Response.json([]) });
  assert.equal(files, null);
  assert.equal((await call('', { changes: [] })).status, 503);
  assert.equal((await call('/find?q=dune')).status, 200);
});
