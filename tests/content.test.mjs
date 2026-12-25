import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFile, mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { sameBook } from '../src/content/libraryModel.ts';

/** An empty project to add things to, gone after the test. */
/** A Work room with one project in it, and the Garden's room. */
async function work(cwd) {
  await mkdir(join(cwd, 'content/projects'), { recursive: true });
  await writeFile(join(cwd, 'content/projects/thing.json'), JSON.stringify({ name: 'Thing', line: 'A thing.', tech: ['C'], source: 'https://github.com/me/thing' }));
  await copyFile('content/garden.json', join(cwd, 'content/garden.json'));
  await writeFile(join(cwd, 'content/hall.json'), JSON.stringify({ paper: { shown: true, phones: true, name: 'News', lettering: 'roman', colour: 'white', left: '', right: '', line: { left: '', middle: '{date}', right: '' }, tilt: 0, rooms: true, stories: [{ id: 'one', source: 'words', kicker: '', heading: 'Nothing happened', text: '' }] } }));
  await writeFile(join(cwd, 'content/work.json'), JSON.stringify({ lead: 'Things.', cards: [], sections: [{ id: 'things', name: 'Things', line: 'All of them.', colour: '#5a92e8', projects: ['thing'], courses: [] }], building: '', end: { title: 'End', line: 'Bye.' } }));
}

async function shelves(t) {
  const cwd = await mkdtemp(join(tmpdir(), 'hds-content-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  for (const folder of ['content/books', 'content/garden', 'public/covers']) await mkdir(join(cwd, folder), { recursive: true });
  await copyFile('content/library.json', join(cwd, 'content/library.json'));
  await work(cwd);
  return cwd;
}

test('authoring books and garden notes uses independent files', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'hds-content-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  for (const type of ['books', 'projects', 'garden'])
    await mkdir(join(cwd, 'content', type), { recursive: true });
  await copyFile('content/about.md', join(cwd, 'content/about.md'));
  await copyFile('content/library.json', join(cwd, 'content/library.json'));
  await work(cwd);
  const script = resolve('scripts/content.mjs');
  const run = (...args) =>
    spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8', env: { ...process.env, BOOK_OFFLINE: '1' } });
  for (const args of [
    ['book', 'A Test Book', 'An Author', 'Fiction'],
    ['plant', 'Debugging is a differential diagnosis: notes', 'essay', 'budding', 'Medicine, Systems'],
    ['check'],
  ]) {
    const result = run(...args);
    assert.equal(result.status, 0, result.stderr);
  }
  // A planted note: named after its main title, its header filled in, planted today.
  const planted = await readFile(join(cwd, 'content/garden/debugging-is-a-differential-diagnosis.md'), 'utf8');
  assert.match(planted, /^---\ntitle: Debugging is a differential diagnosis: notes\nkind: essay\nstage: budding\ntopics: \[Medicine, Systems\]\nplanted: \d{4}-\d{2}-\d{2}\n/);
  assert.notEqual(run('plant', 'Debugging is a differential diagnosis').status, 0, 'the same note twice is refused');
  assert.notEqual(
    run('book', 'A Test Book', 'Other Author', 'Fiction').status,
    0,
  );
  assert.equal(
    JSON.parse(
      await readFile(join(cwd, 'content/books/a-test-book.json'), 'utf8'),
    ).author,
    'An Author',
  );
  // A note with a mistake in its header stops the check, and says where.
  await writeFile(join(cwd, 'content/garden/broken.md'), '---\ntitle: Broken\nstage: blooming\nplanted: yesterday\n---\nWords.\n');
  const broken = run('check');
  assert.notEqual(broken.status, 0);
  assert.match(broken.stderr, /broken\.md: stage is one of seedling, budding, evergreen, not "blooming"/);
  assert.match(broken.stderr, /broken\.md: planted needs a date/);
  // So does one in the About room.
  await rm(join(cwd, 'content/garden/broken.md'));
  await writeFile(join(cwd, 'content/about.md'), '# Hi.\n\n## 2003 Najran\n\nA story.\n');
  assert.match(run('check').stderr, /content\/about\.md, line 3: a stop is its year and its name/);
  await copyFile('content/about.md', join(cwd, 'content/about.md'));
  // And in the Work room: a page that asks for a drawing nobody made, a picture that is not there, a project in no section.
  await writeFile(join(cwd, 'content/projects/thing.md'), 'Words.\n\n![](figure:unicorn)\n');
  assert.match(run('check').stderr, /projects\/thing\.md: there is no drawing unicorn/);
  await writeFile(join(cwd, 'content/projects/thing.md'), 'Words.\n\n![](/work/thing/shot.webp)\n');
  assert.match(run('check').stderr, /there is no public\/work\/thing\/shot\.webp/);
  await rm(join(cwd, 'content/projects/thing.md'));
  await copyFile(join(cwd, 'content/projects/thing.json'), join(cwd, 'content/projects/other.json'));
  assert.match(run('check').stderr, /work\.json: other is in no section/);
  // The old kinds point to the new way.
  assert.match(run('post', 'Old', 'x').stderr, /npm run plant/);
  assert.match(run('project', 'Old', 'x').stderr, /back office/);
});

test('a book added by ISBN gets its title, author, pages, shelf, the sharpest cover and a spine colour', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'hds-book-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  for (const type of ['books', 'projects', 'categories', 'posts'])
    await mkdir(join(cwd, 'content', type), { recursive: true });
  await copyFile('content/about.md', join(cwd, 'content/about.md'));
  await copyFile('content/library.json', join(cwd, 'content/library.json'));
  await work(cwd);
  const run = (...args) =>
    spawnSync(process.execPath, ['--import', pathToFileURL(resolve('tests/fixtures/fake-catalogue.mjs')).href, resolve('scripts/content.mjs'), ...args], { cwd, encoding: 'utf8' });
  const sharp = (await import('sharp')).default;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  const added = run('book', '978-0-00-000000-2', 'reading');
  assert.equal(added.status, 0, added.stderr);
  const book = JSON.parse(await readFile(join(cwd, 'content/books/a-catalogued-book.json'), 'utf8'));
  assert.deepEqual([book.title, book.author, book.status, book.pages], ['A Catalogued Book', 'Ada Writer', 'reading', 412]);
  assert.equal(book.cover, '/covers/a-catalogued-book.webp');
  // Of Open Library's 450 px cover, Google's 900 px one and Google's grey "no image" card, the 900 px one.
  const saved = await readFile(join(cwd, 'public/covers/a-catalogued-book.webp'));
  assert.equal(saved.subarray(8, 12).toString(), 'WEBP');
  assert.equal((await sharp(saved).metadata()).height, 900);
  const [r, g, b] = rgb(book.spine);
  assert.ok(r > g + 30 && r > b + 30, 'a left-to-right book’s spine takes the red of the cover’s left edge: ' + book.spine);

  // The same book again is refused, and nothing is overwritten.
  assert.notEqual(run('book', '9780000000002').status, 0);
  // An ISBN nobody knows fails with a clear message, and leaves nothing behind.
  const unknown = run('book', '9780000000019');
  assert.notEqual(unknown.status, 0);
  assert.match(unknown.stderr, /No catalogue knows ISBN 9780000000019/);

  // By hand, with your own cover: an Arabic title is right-to-left, so its spine is on the right (blue).
  assert.equal(run('book', 'كتاب تجريبي', 'Some Author', 'want', 'Fiction', '--cover', 'https://covers.example/mine.jpg').status, 0);
  const [arabic] = (await readdir(join(cwd, 'content/books'))).filter((name) => name.startsWith('isbn') || !name.startsWith('a-catalogued'));
  const mine = JSON.parse(await readFile(join(cwd, 'content/books', arabic), 'utf8'));
  assert.deepEqual([mine.author, mine.group, mine.status], ['Some Author', 'Fiction', 'want']);
  const [r2, , b2] = rgb(mine.spine);
  assert.ok(b2 > r2 + 30, 'a right-to-left book’s spine takes the blue of the cover’s right edge: ' + mine.spine);

  // A new cover for a book on the shelves: from a file, replacing the old one.
  const photo = join(cwd, 'photo.jpg');
  await sharp(Buffer.from(Array.from({ length: 500 * 760 * 3 }, (_, i) => 60 + ((i * 7919) % 89))), { raw: { width: 500, height: 760, channels: 3 } }).composite([{ input: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="500" height="760"><circle cx="250" cy="380" r="120" fill="#ddaa33"/><text x="60" y="140" font-size="70">Photo</text></svg>'), left: 0, top: 0 }]).jpeg().toFile(photo);
  const changed = run('cover', 'a-catalogued-book', photo);
  assert.equal(changed.status, 0, changed.stderr);
  assert.equal((await sharp(await readFile(join(cwd, 'public/covers/a-catalogued-book.webp'))).metadata()).height, 760);
  // Without a file, it looks again, and keeps what it has unless the catalogues have something sharper.
  const again = run('cover', 'a-catalogued-book');
  assert.equal(again.status, 0, again.stderr);
  assert.equal((await sharp(await readFile(join(cwd, 'public/covers/a-catalogued-book.webp'))).metadata()).height, 900);
  assert.match(run('cover', 'a-catalogued-book').stdout, /nothing sharper/);
  // A picture that is not a cover is refused.
  const blank = join(cwd, 'blank.png');
  await sharp({ create: { width: 400, height: 600, channels: 3, background: '#cccccc' } }).png().toFile(blank);
  assert.notEqual(run('cover', 'a-catalogued-book', blank).status, 0);

  // A plain typographic cover someone chose (black words on white: little entropy) is taken.
  const words = join(cwd, 'words.png');
  const text = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#fff"/><text x="60" y="300" font-size="90" font-family="sans-serif">STEAL</text></svg>';
  await sharp(Buffer.from(text)).png().toFile(words);
  const typographic = run('cover', 'a-catalogued-book', words);
  assert.equal(typographic.status, 0, typographic.stderr);
  assert.equal(JSON.parse(await readFile(join(cwd, 'content/books/a-catalogued-book.json'), 'utf8')).aspect, 1);

  // Many books at once, from a list: searched by title for a cover and pages; the ones already on the
  // shelves and repeated lines skipped; an Arabic title never takes an English edition's cover.
  const list = join(cwd, 'to-add.txt');
  await writeFile(list, ['# my list', 'Searchable Book — Bea Finder | Science', 'A Catalogued Book — Ada Writer', 'كتاب بلا غلاف — مؤلف ما', 'كتاب عربي — مؤلف | Faith', 'Searchable Book — Bea Finder', ''].join('\n'));
  const batch = spawnSync(process.execPath, ['--import', pathToFileURL(resolve('tests/fixtures/fake-catalogue.mjs')).href, resolve('scripts/add-books.mjs'), list], { cwd, encoding: 'utf8' });
  assert.equal(batch.status, 0, batch.stderr + batch.stdout);
  assert.match(batch.stdout, /Added 3 books, 1 with a plain cover/);
  const searched = JSON.parse(await readFile(join(cwd, 'content/books/searchable-book.json'), 'utf8'));
  assert.deepEqual([searched.status, searched.group, searched.pages, searched.cover], ['want', 'Science', 222, '/covers/searchable-book.webp']);
  // An Arabic edition's cover comes from Goodreads (the most read edition, at full size).
  const goodreads = JSON.parse(await readFile(join(cwd, 'content/books/ktab-arby.json'), 'utf8'));
  assert.deepEqual([goodreads.cover, goodreads.group], ['/covers/ktab-arby.webp', 'Faith']);
  const arabicFile = (await readdir(join(cwd, 'content/books'))).find((name) => name.startsWith('ktab-bla'));
  assert.ok(arabicFile, 'the Arabic book is added');
  assert.equal(JSON.parse(await readFile(join(cwd, 'content/books', arabicFile), 'utf8')).cover, undefined);
  assert.equal(await readFile(list, 'utf8'), '# my list\n');

  assert.equal(run('check').status, 0);
});

test('a book added by its title says who wrote it, by name or in order, or is not added', async (t) => {
  const cwd = await shelves(t), record = async (slug) => { const { author, group, status } = JSON.parse(await readFile(join(cwd, 'content/books', slug + '.json'), 'utf8')); return [author, group, status]; };
  const run = (...args) => spawnSync(process.execPath, [resolve('scripts/content.mjs'), 'book', ...args], { cwd, encoding: 'utf8', env: { ...process.env, BOOK_OFFLINE: '1' } });
  // What "Add a book" on GitHub runs when the author is left out: the group is not the author.
  for (const args of [['A Lonely Title', '--shelf', 'want', '--group', 'General'], ['A Lonely Title', 'want', 'General'], ['A Lonely Title']]) {
    const refused = run(...args);
    assert.notEqual(refused.status, 0, args.join(' '));
    assert.match(refused.stderr, /author/i, args.join(' '));
  }
  assert.deepEqual(await readdir(join(cwd, 'content/books')), []);
  assert.equal(run('A Named Book', '--author', 'Ada Writer', '--shelf', 'reading', '--group', 'Science').status, 0);
  assert.deepEqual(await record('a-named-book'), ['Ada Writer', 'Science', 'reading']);
  assert.equal(run('A Placed Book', 'Bea Finder', 'read', 'Fiction').status, 0);
  assert.deepEqual(await record('a-placed-book'), ['Bea Finder', 'Fiction', 'read']);
  // A misspelt option is not taken for an author.
  assert.match(run('Another Book', '--auther', 'Ada Writer').stderr, /--auther/);
  assert.match(run('Another Book', '--author').stderr, /--author/);
  assert.match(run('Another Book', '--author', 'Ada Writer', '--shelf', 'lost').stderr, /shelf/i);
  // An ISBN whose author no catalogue knows takes the one that was given.
  const byNumber = spawnSync(process.execPath, ['--import', pathToFileURL(resolve('tests/fixtures/fake-catalogue.mjs')).href, resolve('scripts/content.mjs'), 'book', '9780000000026', '--author', 'Ada Writer', '--shelf', 'want'], { cwd, encoding: 'utf8' });
  assert.equal(byNumber.status, 0, byNumber.stderr);
  assert.deepEqual(await record('a-book-by-nobody'), ['Ada Writer', 'General', 'want']);
});

test('one person’s name is one person, however it is written', () => {
  const same = (one, other) => sameBook({ title: 'A Book', author: one }, { title: 'A Book: Its Subtitle', author: other });
  for (const [one, other] of [['Frank Herbert', 'F. Herbert'], ['Frank Herbert', 'Herbert, Frank'], ['Robert C. Martin', 'Martin, Robert C.'], ['Herbert', 'Frank Herbert'], ['David Thomas and Andrew Hunt', 'Andrew Hunt, David Thomas'], ['David Thomas & Andrew Hunt', 'Andrew Hunt'], ['Unknown', 'Frank Herbert'], ['مصطفى لطفي المنفلوطي', 'المنفلوطي']]) assert.equal(same(one, other), true, one + ' / ' + other);
  for (const [one, other] of [['Frank Herbert', 'Brian Herbert'], ['Herbert, Frank', 'Herbert, Brian'], ['Frank Herbert', 'Philip Larkin'], ['David Thomas and Andrew Hunt', 'Dylan Moore, Alan Hunter']]) assert.equal(same(one, other), false, one + ' / ' + other);
});

test('two books that share a main title are two books, and a list says what it skipped', async (t) => {
  const cwd = await shelves(t), list = join(cwd, 'to-add.txt');
  const node = (script, ...args) => spawnSync(process.execPath, ['--import', pathToFileURL(resolve('tests/fixtures/fake-catalogue.mjs')).href, resolve(script), ...args], { cwd, encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: '' } });
  const add = (title, author) => spawnSync(process.execPath, [resolve('scripts/content.mjs'), 'book', title, '--author', author], { cwd, encoding: 'utf8', env: { ...process.env, BOOK_OFFLINE: '1' } });
  assert.equal(add('Dune', 'Frank Herbert').status, 0);
  await writeFile(list, ['Dune: The Butlerian Jihad — Brian Herbert', 'Dune: a desert story — Frank Herbert', 'dune — F. Herbert', 'Cosmos: Volume One — Ada Writer', 'Cosmos: Volume Two — Ada Writer', 'Cosmos: Volume Two — Ada Writer'].join('\n') + '\n');
  const batch = node('scripts/add-books.mjs', list);
  assert.equal(batch.status, 0, batch.stderr + batch.stdout);
  const titles = await Promise.all((await readdir(join(cwd, 'content/books'))).map(async (name) => JSON.parse(await readFile(join(cwd, 'content/books', name), 'utf8')).title));
  assert.deepEqual(titles.sort(), ['Cosmos: Volume One', 'Cosmos: Volume Two', 'Dune', 'Dune: The Butlerian Jihad']);
  assert.match(batch.stdout, /Added 3 books/);
  const skipped = batch.stdout.slice(batch.stdout.indexOf('Added 3 books'));
  for (const title of ['Dune: a desert story', 'dune', 'Cosmos: Volume Two']) assert.ok(skipped.includes('- ' + title + ': '), title + ' is in what is said at the end:\n' + skipped);
  // Whichever comes first, each has an address of its own; and no book is added twice.
  const addresses = async () => (await readdir(join(cwd, 'content/books'))).map((name) => name.slice(0, -5)).sort();
  assert.equal(add('Ulysses: A Reader’s Guide', 'Ada Writer').status, 0);
  assert.equal(add('Ulysses', 'James Joyce').status, 0);
  assert.equal(add('The C Programming Language', 'Brian Kernighan').status, 0);
  assert.equal(add('The C++ Programming Language', 'Bjarne Stroustrup').status, 0);
  const all = ['cosmos', 'cosmos-volume-two', 'dune', 'dune-the-butlerian-jihad', 'the-c-programming-language', 'the-c-programming-language-stroustrup', 'ulysses', 'ulysses-joyce'];
  assert.deepEqual(await addresses(), all);
  for (const [title, author] of [['Ulysses', 'James Joyce'], ['Ulysses', 'J. Joyce'], ['The C++ Programming Language', 'Bjarne Stroustrup'], ['Dune: The Butlerian Jihad', 'Brian Herbert']]) assert.match(add(title, author).stderr, /already/, title);
  // The very same title is taken for the same book, whoever is said to have written it. What it says to do then works.
  assert.equal(add('Selected Poems', 'W. H. Auden').status, 0);
  assert.match(add('Selected Poems', 'Philip Larkin').stderr, /“Selected Poems” by W\. H\. Auden.*Selected Poems: Philip Larkin/s);
  assert.equal(add('Selected Poems: Philip Larkin', 'Philip Larkin').status, 0);
  assert.deepEqual(await addresses(), [...all, 'selected-poems', 'selected-poems-philip-larkin'].sort());
});
