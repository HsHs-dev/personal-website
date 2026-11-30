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
