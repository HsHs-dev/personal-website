import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

test('authoring books, projects and garden notes uses independent files', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'hds-content-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  for (const type of ['books', 'projects', 'garden'])
    await mkdir(join(cwd, 'content', type), { recursive: true });
  const script = resolve('scripts/content.mjs');
  const run = (...args) =>
    spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8', env: { ...process.env, BOOK_OFFLINE: '1' } });
  for (const args of [
    ['book', 'A Test Book', 'An Author', 'Fiction'],
    [
      'project',
      'A Test Project',
      'A useful tool.',
      'https://github.com/example/tool',
    ],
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
  assert.equal(
    JSON.parse(
      await readFile(join(cwd, 'content/projects/a-test-project.json'), 'utf8'),
    ).source,
    'https://github.com/example/tool',
  );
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
  assert.match(broken.stderr, /broken\.md: stage is seedling, budding or evergreen/);
  assert.match(broken.stderr, /broken\.md: planted needs a date/);
  // The old kinds point to the new way.
  assert.match(run('post', 'Old', 'x').stderr, /npm run plant/);
});

test('a book added by ISBN gets its title, author, pages, shelf, the sharpest cover and a spine colour', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'hds-book-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  for (const type of ['books', 'projects', 'categories', 'posts'])
    await mkdir(join(cwd, 'content', type), { recursive: true });
  const run = (...args) =>
    spawnSync(process.execPath, ['--import', resolve('tests/fixtures/fake-catalogue.mjs'), resolve('scripts/content.mjs'), ...args], { cwd, encoding: 'utf8' });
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
  const batch = spawnSync(process.execPath, ['--import', resolve('tests/fixtures/fake-catalogue.mjs'), resolve('scripts/add-books.mjs'), list], { cwd, encoding: 'utf8' });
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
