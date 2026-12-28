import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { posix } from 'node:path';
import { connections, descriptions, documents, journeys, sourceFiles } from '../scripts/manual.mjs';

// The manual (docs/manual) goes out of date the day nothing notices. These notice.
const docs = documents(), files = sourceFiles(), told = descriptions(docs);

test('every file of the code is described in the manual, once', () => {
  assert.deepEqual(files.filter((path) => !told.has(path)), [],
    'Describe these in the chapter they belong to: a heading `### `path`` under "Pieces", and what the file is for.');
  assert.deepEqual([...told].filter(([, places]) => places.length > 1).map(([path]) => path), [], 'Described twice');
});

test('the manual describes no file that is gone', () => {
  assert.deepEqual([...told.keys()].filter((path) => !existsSync(path)), []);
  const named = docs.filter((doc) => /^(projects\/|14)/.test(doc.name)).flatMap((doc) => [...doc.text.matchAll(/`((?:src|server|scripts|tests|docs)\/[^`\s]+)`/g)].map(([, path]) => path));
  assert.deepEqual(named.filter((path) => !existsSync(path)), [], 'A project sends you to a file that is not there');
  assert.deepEqual(journeys().flatMap((j) => j.steps.map((s) => s.path)).filter((path) => !files.includes(path)), []);
});

test('the code that the manual quotes is still the code', () => {
  const flat = (text) => text.replace(/\s+/g, ' ').trim();
  const stale = docs.flatMap((doc) => doc.quotes.filter(({ path, text }) => !existsSync(path) || !flat(readFileSync(path, 'utf8')).includes(flat(text))).map(({ path, text }) => `${doc.name} quotes ${path}: ${text.split('\n')[0]}`));
  assert.deepEqual(stale, []);
});

test('links inside the manual lead somewhere', () => {
  const lost = [];
  for (const doc of docs) for (const link of doc.links) {
    if (/^(https?|mailto):/.test(link)) continue;
    const [file, part] = link.split('#');
    const to = file ? posix.normalize(posix.join(posix.dirname(doc.name), file)) : doc.name;
    const there = docs.find((other) => other.name === to);
    if (there ? part && !there.headings.some((h) => h.slug === part) : !existsSync(posix.join('docs/manual', to))) lost.push(`${doc.name}: ${link}`);
  }
  assert.deepEqual(lost, []);
});

test('the tests that a decision relies on exist', () => {
  const all = [...readdirSync('tests', { recursive: true }).filter((name) => /\.(mjs|ts)$/.test(name)).map((name) => 'tests/' + name), '.github/workflows/ci.yml']
    .map((path) => readFileSync(path, 'utf8').replaceAll('’', '\'').replaceAll('\\\'', '\'')).join('\n');
  const missing = docs.filter((doc) => /^decisions\/\d/.test(doc.name)).flatMap((doc) =>
    [...(/## Compliance\n([\s\S]*?)\n## /.exec(doc.text)?.[1] ?? '').matchAll(/“([^”]+)”/g)].filter(([, name]) => !all.includes(name.replaceAll('’', '\''))).map(([, name]) => `${doc.name}: ${name}`));
  assert.deepEqual(missing, []);
});

test('the map finds the connections in the code', () => {
  const edges = connections(files).map(([from, to, how]) => `${from} ${how} ${to}`);
  for (const known of [
    'src/App.tsx imports src/site/useRoute.ts',
    'src/site/pages.ts imports src/site/home/HomeRoom.tsx',
    'server/guestbook.ts imports src/guestbook/doc.ts',
    'src/guestbook/api.ts asks functions/api/guestbook/[[path]].ts',
    'package.json names scripts/cv.mjs',
  ]) assert.ok(edges.includes(known), known);
});
