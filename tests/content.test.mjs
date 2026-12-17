import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { parsePost } from '../src/content/parsePost.ts';

test('authoring books, projects, categories and posts uses independent files', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'hds-content-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  for (const type of ['books', 'projects', 'categories', 'posts'])
    await mkdir(join(cwd, 'content', type), { recursive: true });
  const script = resolve('scripts/content.mjs');
  const run = (...args) =>
    spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });
  for (const args of [
    ['book', 'A Test Book', 'An Author', 'Fiction'],
    [
      'project',
      'A Test Project',
      'A useful tool.',
      'https://github.com/example/tool',
    ],
    ['category', 'Fieldwork'],
    [
      'post',
      'A Test Post',
      'fieldwork',
      'A short summary.',
      '## First section\n\nOne paragraph.\n\nAnother paragraph.',
    ],
    ['check'],
  ]) {
    const result = run(...args);
    assert.equal(result.status, 0, result.stderr);
  }
  assert.equal(
    parsePost(await readFile(join(cwd, 'content/posts/a-test-post.md'), 'utf8'))
      .sections[0][0],
    'First section',
  );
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
  assert.notEqual(
    run('post', 'Invalid post', 'missing', 'Summary', 'Body').status,
    0,
  );
});

test('a book added by ISBN gets its title, author, pages, shelf, a WebP cover and a spine colour', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'hds-book-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  for (const type of ['books', 'projects', 'categories', 'posts'])
    await mkdir(join(cwd, 'content', type), { recursive: true });
  const run = (...args) =>
    spawnSync(process.execPath, ['--import', resolve('tests/fixtures/fake-catalogue.mjs'), resolve('scripts/content.mjs'), ...args], { cwd, encoding: 'utf8' });
  const added = run('book', '978-0-00-000000-2', 'reading');
  assert.equal(added.status, 0, added.stderr);
  const book = JSON.parse(await readFile(join(cwd, 'content/books/a-catalogued-book.json'), 'utf8'));
  assert.equal(book.title, 'A Catalogued Book');
  assert.equal(book.author, 'Ada Writer');
  assert.equal(book.status, 'reading');
  assert.equal(book.pages, 412);
  assert.equal(book.cover, '/covers/a-catalogued-book.webp');
  assert.match(book.spine, /^#[0-9a-f]{6}$/);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(book.spine.slice(i, i + 2), 16));
  assert.ok(r > g + 30 && r > b + 30, 'the spine takes the red of the cover’s left edge: ' + book.spine);
  const cover = await readFile(join(cwd, 'public/covers/a-catalogued-book.webp'));
  assert.equal(cover.subarray(8, 12).toString(), 'WEBP');
  // The same book again is refused, and nothing is overwritten.
  assert.notEqual(run('book', '9780000000002').status, 0);
  // An ISBN nobody knows fails with a clear message, and leaves nothing behind.
  const unknown = run('book', '9780000000019');
  assert.notEqual(unknown.status, 0);
  assert.match(unknown.stderr, /No catalogue knows ISBN 9780000000019/);
  // By hand: the shelf word can come anywhere after the title.
  assert.equal(run('book', 'Handmade', 'Some Author', 'want', 'Fiction').status, 0);
  const manual = JSON.parse(await readFile(join(cwd, 'content/books/handmade.json'), 'utf8'));
  assert.deepEqual([manual.author, manual.group, manual.status], ['Some Author', 'Fiction', 'want']);
  assert.equal(run('check').status, 0);
});
