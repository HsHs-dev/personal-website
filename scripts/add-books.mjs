// npm run books -- <list file> [shelf]
//
// Adds many books at once. One book per line:
//
//   Title — Author
//   Title — Author | Group
//   Title — Author | Group | read
//
// The shelf on a line wins over the one given to the command (the last one, if neither). A line without an
// author is shelved with "Unknown". Blank lines and lines starting with # are skipped. Books already on
// the shelves (the same title, or the same line twice) are skipped, and the summary says which. Each book is added exactly as
// `npm run book` would add it by title: the catalogues are searched for its cover and page count, and a
// book with no cover found stands on the shelf with a plain one. One book that fails does not stop the
// others; the summary at the end says what happened to each, and the lines that failed are kept in the
// list file (the rest are taken out of it), so it can simply be run again.
import { spawn } from 'node:child_process';
import { readFile, readdir, writeFile, appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fold, mainTitle, sameBook } from '../src/content/libraryModel.ts';

const shelfWords = JSON.parse(await readFile('content/library.json', 'utf8')).shelves.map(({ id }) => id);
const contentScript = fileURLToPath(new URL('./content.mjs', import.meta.url));

/** Looks again for a cover for each book that has none (the catalogues are slow at times). */
async function retryCovers(slugs) {
  const found = [];
  for (const slug of slugs) {
    const result = await new Promise((resolve) => {
      const child = spawn(process.execPath, [...process.execArgv, contentScript, 'cover', slug], { stdio: ['ignore', 'pipe', 'pipe'] });
      let output = '';
      child.stdout.on('data', (chunk) => { output += chunk; });
      child.stderr.on('data', (chunk) => { output += chunk; });
      child.on('close', () => resolve(output));
    });
    if (/New cover for/.test(result)) { found.push(slug); console.log('Cover found: ' + slug); }
  }
  return found;
}

// npm run books -- --set-covers <file>: a cover for each book listed, one per line as "book | link"
// (the book's file name in content/books). The lines that worked leave the file.
if (process.argv[2] === '--set-covers') {
  const file = process.argv[3];
  const lines = (await readFile(file, 'utf8')).split(/\r?\n/);
  const kept = [], done = [], failed = [];
  for (const line of lines) {
    const [slug, link] = line.split('|').map((part) => part.trim());
    if (!line.trim() || line.trim().startsWith('#') || !link) { kept.push(line); continue; }
    const output = await new Promise((resolve) => {
      const child = spawn(process.execPath, [...process.execArgv, contentScript, 'cover', slug, link], { stdio: ['ignore', 'pipe', 'pipe'] });
      let text = '';
      child.stdout.on('data', (chunk) => { text += chunk; });
      child.stderr.on('data', (chunk) => { text += chunk; });
      child.on('close', (code) => resolve({ code, text: text.trim() }));
    });
    if (output.code === 0 && /New cover for/.test(output.text)) { done.push(slug); console.log('Cover set: ' + slug); }
    else { failed.push(slug + ': ' + output.text.split('\n').pop()); kept.push(line); console.log('FAILED: ' + slug + ': ' + output.text.split('\n').pop()); }
  }
  await writeFile(file, kept.join('\n').replace(/\n+$/, '') + '\n');
  const summary = `Set ${done.length} cover${done.length === 1 ? '' : 's'}.` + (failed.length ? '\n\nNot set (still in the list):\n' + failed.map((line) => '- ' + line).join('\n') : '');
  console.log('\n' + summary);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, '### Covers\n\n' + summary + '\n');
  process.exit(0);
}

// npm run books -- --covers: look again for covers for every book on the shelves that has none.
if (process.argv[2] === '--covers') {
  const bare = [];
  for (const name of await readdir('content/books')) {
    if (!name.endsWith('.json')) continue;
    const book = JSON.parse(await readFile(join('content/books', name), 'utf8'));
    if (!book.cover) bare.push(name.slice(0, -5));
  }
  const found = await retryCovers(bare);
  const left = bare.filter((slug) => !found.includes(slug));
  const summary = `Found covers for ${found.length} of ${bare.length} books that had none.` + (left.length ? '\n\nStill plain:\n' + left.map((slug) => '- ' + slug).join('\n') : '');
  console.log('\n' + summary);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, '### Covers\n\n' + summary + '\n');
  process.exit(0);
}

const [listFile, defaultShelf = shelfWords.at(-1)] = process.argv.slice(2);
if (!listFile || !shelfWords.includes(defaultShelf)) {
  console.error('Usage: npm run books -- <list file> [' + shelfWords.join(' | ') + ']');
  process.exit(1);
}

const text = await readFile(listFile, 'utf8');
const lines = text.split(/\r?\n/);
const known = [];
for (const name of await readdir('content/books')) {
  if (!name.endsWith('.json')) continue;
  const book = JSON.parse(await readFile(join('content/books', name), 'utf8'));
  known.push(book);
}

/** One line of the list, as a book (or nothing, for blank lines and comments). */
function parse(line) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) return undefined;
  const [book, ...extra] = trimmed.split('|').map((part) => part.trim());
  const shelf = extra.find((part) => shelfWords.includes(part.toLowerCase()))?.toLowerCase() ?? defaultShelf;
  const group = extra.find((part) => part && !shelfWords.includes(part.toLowerCase())) || 'General';
  const split = book.match(/^(.*?)\s+[—–]\s+(.+)$/);
  const title = (split ? split[1] : book).trim();
  const author = (split ? split[2] : 'Unknown').trim();
  return { title, author, group, shelf };
}

/** Adds one book, as `npm run book` would, and says how it went. */
function add({ title, author, group, shelf }) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [...process.execArgv, contentScript, 'book', title, '--author', author, '--shelf', shelf, '--group', group], { stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', (chunk) => { output += chunk; });
    child.stderr.on('data', (chunk) => { output += chunk; });
    child.on('close', async (code) => {
      // Whether it got a cover: the record it wrote says.
      const file = /Added (\S+\.json)/.exec(output)?.[1];
      const record = file ? JSON.parse(await readFile(file, 'utf8').catch(() => '{}')) : {};
      resolve({ ok: code === 0, output: output.trim(), plain: code === 0 && !record.cover, slug: file?.split(/[\\/]/).pop().slice(0, -5) });
    });
  });
}

const jobs = [];
const kept = [];
const skipped = [];
for (const line of lines) {
  const book = parse(line);
  if (!book) {
    kept.push(line);
    continue;
  }
  const there = known.find((other) => sameBook(other, book));
  if (there) {
    skipped.push({ book, there });
    console.log('Skipped (already on the shelves): ' + book.title);
    continue;
  }
  known.push(book);
  jobs.push({ line, book });
}

// A few at a time: the catalogues answer slowly, and politely. Books that share a main title go one after
// the other, since the second takes its address from what the first left.
const results = new Array(jobs.length);
const rows = Map.groupBy(jobs.keys(), (at) => fold(mainTitle(jobs[at].book.title))).values();
await Promise.all(
  Array.from({ length: Math.min(4, jobs.length) }, async () => {
    for (const row of rows) for (const at of row) {
      results[at] = await add(jobs[at].book);
      const { ok, output, plain } = results[at];
      console.log((ok ? 'Added: ' : 'FAILED: ') + jobs[at].book.title + (ok ? (plain ? ' (plain cover)' : '') : '\n  ' + output.split('\n').pop()));
    }
  }),
);

// A second look for the books that found no cover the first time, one at a time.
const bare = results.filter((result) => result?.plain).map((result) => result.slug);
if (bare.length) {
  console.log('\nLooking again for ' + bare.length + ' covers…');
  const found = await retryCovers(bare);
  for (const result of results) if (result?.plain && found.includes(result.slug)) result.plain = false;
}

const added = jobs.filter((_, at) => results[at].ok);
const failed = jobs.filter((_, at) => !results[at].ok);
const plain = jobs.filter((_, at) => results[at].plain);
// The lines that failed stay in the list; the rest leave it.
await writeFile(listFile, [...kept, ...failed.map(({ line }) => line)].join('\n').replace(/\n+$/, '') + '\n');

const summary = [
  `Added ${added.length} book${added.length === 1 ? '' : 's'}` + (plain.length ? `, ${plain.length} with a plain cover (none found in the catalogues)` : '') + '.',
  ...(plain.length ? ['', 'Plain covers (give each a picture with "Change a book\'s cover"):', ...plain.map(({ book }) => '- ' + book.title)] : []),
  ...(skipped.length ? ['', 'Skipped, as already on the shelves or twice in the list (if one is another book, list it again with what tells them apart in its title, such as "Selected Poems: Philip Larkin"):', ...skipped.map(({ book, there }) => `- ${book.title}: there is “${there.title}” by ${there.author}`)] : []),
  ...(failed.length ? ['', 'Not added (still in the list):', ...failed.map(({ book }, at) => '- ' + book.title + ': ' + results[jobs.indexOf(failed[at])].output.split('\n').pop())] : []),
].join('\n');
console.log('\n' + summary);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, '### Books\n\n' + summary + '\n');
if (!added.length && failed.length) process.exitCode = 1;
