import sharp from 'sharp';
import { buildGarden, kinds, stages } from '../src/content/gardenModel.ts';
import {
  readFile,
  mkdir,
  readdir,
  writeFile,
  link,
  unlink,
  stat,
} from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { mainTitle, sameBook, surnameOf } from './book-lookup.mjs';

const folders = {
  book: 'books',
};
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const nonempty = (value) =>
  typeof value === 'string' && value.trim().length > 0;
const base = 'content';
// Arabic letters as Latin ones, for file names and web addresses (كتاب تجريبي → ktab-tjryby).
const arabic = { 'ا': 'a', 'أ': 'a', 'إ': 'i', 'آ': 'a', 'ء': '', 'ؤ': 'u', 'ئ': 'i', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'ة': 'a', 'و': 'w', 'ي': 'y', 'ى': 'a' };
const transliterate = (text) => text.replace(/[\u0600-\u06FF]/g, (char) => arabic[char] ?? (/[\u0660-\u0669]/.test(char) ? String(char.charCodeAt(0) - 0x0660) : ''));
const shelfWords = ['read', 'reading', 'want'];

async function validate(kind, slug, data) {
  function requireField(condition, message) {
    if (!condition) throw new Error(kind + ' ' + slug + ': ' + message);
  }
  requireField(slugPattern.test(slug), 'use a lowercase URL slug with hyphens');
  requireField(nonempty(data.title), 'title required');
  if (data.order !== undefined)
    requireField(Number.isFinite(data.order), 'order must be a number');
  if (kind === 'book') {
    requireField(slug !== 'browse', '"browse" is the Library\'s own page: choose another file name');
    requireField(
      nonempty(data.author) && nonempty(data.group),
      'author and shelf group required',
    );
    if (data.cover) {
      requireField(
        /^\/covers\/[\w.-]+\.(webp|png|jpg|jpeg)$/i.test(data.cover),
        'use an image under public/covers',
      );
      requireField(
        (await stat(join('public', data.cover))).isFile(),
        'cover missing',
      );
    }
    if (data.notes !== undefined)
      requireField(typeof data.notes === 'string', 'notes must be text');
    if (data.status !== undefined)
      requireField(
        ['read', 'reading', 'want'].includes(data.status),
        'status must be read, reading or want',
      );
    if (data.pages !== undefined)
      requireField(
        Number.isInteger(data.pages) && data.pages > 0,
        'pages must be a whole number',
      );
    if (data.aspect !== undefined)
      requireField(
        Number.isFinite(data.aspect) && data.aspect >= 0.4 && data.aspect <= 1.5,
        'aspect (the cover\'s width for its height) must be between 0.4 and 1.5',
      );
    if (data.spine !== undefined)
      requireField(
        /^#[0-9a-f]{6}$/i.test(data.spine),
        'spine must be a colour such as #7b5d2c',
      );
  }
}

/**
 * Give a book its cover: from your own link or file (`source`), or the best of the catalogues' `urls`.
 * Writes /covers/<slug>.webp and sets the record's cover and spine colour. Returns the cover's height.
 */
async function saveCover(slug, data, { source, urls = [], onlyIfTallerThan = 0 }) {
  const { bestCover, processCover, readCoverSource, isRightToLeft } = await import('./cover.mjs');
  let bytes;
  if (source) {
    try {
      bytes = await readCoverSource(source);
    } catch (error) {
      throw new Error('Your cover could not be read: ' + error.message, { cause: error });
    }
  } else {
    const best = await bestCover(urls, { log: (line) => console.log(line) });
    if (!best) {
      if (!data.cover) console.warn('No cover found. The book stands on the shelf with a plain one; add one with --cover.');
      return 0;
    }
    if (best.height <= onlyIfTallerThan) {
      console.log('The catalogues have nothing sharper than the cover it has (' + onlyIfTallerThan + ' px tall).');
      return 0;
    }
    bytes = best.bytes;
  }
  let cover;
  try {
    cover = await processCover(bytes, { rtl: isRightToLeft(data.title), chosen: Boolean(source) });
  } catch (error) {
    throw new Error('That picture cannot be a cover: ' + error.message, { cause: error });
  }
  if (cover.height < 600) console.warn('The cover is only ' + cover.height + ' px tall, so it will look soft. A bigger one can be given with --cover.');
  await mkdir('public/covers', { recursive: true });
  const name = '/covers/' + slug + '.webp';
  await writeFile(join('public', name), cover.webp);
  data.cover = name;
  data.spine = cover.spine;
  data.aspect = cover.aspect;
  return cover.height;
}

/**
 * npm run cover -- <book> [link or file]: a new cover for a book on the shelves. With a link or a file,
 * that picture; without, the sharpest the catalogues have for its ISBN, used only if it is sharper than
 * the cover the book has now.
 */
async function replaceCover(args, coverSource) {
  const [slug, source = coverSource] = args;
  if (!slug || !slugPattern.test(slug)) throw new Error('Which book? npm run cover -- <file name in content/books, without .json> [link or file]');
  const file = join(base, 'books', slug + '.json');
  const data = JSON.parse(await readFile(file, 'utf8').catch(() => { throw new Error('No book called ' + slug + ' in content/books.'); }));
  const before = data.cover;
  let current = 0;
  if (before && !source) {
    const { inspectCover } = await import('./cover.mjs');
    current = (await inspectCover(await readFile(join('public', before)), { chosen: true }).catch(() => ({ height: 0 }))).height;
  }
  let urls = [];
  if (!source && data.isbn) {
    const { lookupBook } = await import('./book-lookup.mjs');
    urls = (await lookupBook(data.isbn)).covers;
  } else if (!source) {
    // No ISBN: searched by its title and author, as when it was added.
    const { findBook } = await import('./book-lookup.mjs');
    const found = await findBook(data.title, data.author);
    urls = found.covers;
    data.pages ??= found.pages;
    if (!urls.length) { console.log('The catalogues have no cover for ' + slug + '. Give one: npm run cover -- ' + slug + ' <link or file>'); return; }
  }
  const height = await saveCover(slug, data, { source, urls, onlyIfTallerThan: current });
  if (!height) return;
  await validate('book', slug, data);
  await writeFile(file, JSON.stringify(data, null, 2) + '\n');
  if (before && before !== data.cover) await unlink(join('public', before)).catch(() => undefined);
  console.log('New cover for ' + slug + ': ' + data.cover + ' (' + height + ' px tall), spine ' + data.spine);
}

/** The Garden's files: every note read and checked (headers, dates, links), and its drawings. */
async function gardenFiles() {
  const sources = {};
  const folder = join(base, 'garden');
  for (const name of await readdir(folder).catch(() => [])) if (name.endsWith('.md')) sources[name.slice(0, -3)] = await readFile(join(folder, name), 'utf8');
  const covers = {};
  for (const name of await readdir('public/garden/covers').catch(() => []))
    if (/\.(png|jpe?g|webp|avif|gif|svg)$/i.test(name)) covers[name.replace(/\.[^.]+$/, '')] = '/garden/covers/' + name;
  const books = [];
  for (const name of await readdir(join(base, 'books'))) if (name.endsWith('.json')) books.push({ slug: name.slice(0, -5), title: JSON.parse(await readFile(join(base, 'books', name), 'utf8')).title });
  return { sources, covers, books };
}

/** The About room's file (content/about.md), read as the site reads it. */
async function checkAbout(garden) {
  const { wikiLinks } = await import('../src/content/markdown.ts');
  const { readAbout } = await import('./about.ts');
  const about = readAbout();
  for (const { story } of about.stops) for (const { target } of wikiLinks(story)) if (!garden.resolve(target)) about.warnings.push('content/about.md: [[' + target + ']] is not planted yet');
  for (const warning of about.warnings) console.warn('Note: ' + warning);
  if (about.problems.length) throw new Error('The About room has ' + about.problems.length + ' problem' + (about.problems.length === 1 ? '' : 's') + ':\n  ' + about.problems.join('\n  '));
}

async function checkGarden() {
  const { sources, covers, books } = await gardenFiles();
  if (sources.follow !== undefined) throw new Error('content/garden/follow.md: "follow" is the Garden\'s own page (how to follow it): choose another file name');
  for (const name of Object.keys(sources)) if (!slugPattern.test(name)) throw new Error('content/garden/' + name + '.md: name the file in lowercase letters, numbers and hyphens (it is the note\'s web address)');
  const garden = buildGarden(sources, { covers, books });
  for (const warning of garden.warnings) console.warn('Note: ' + warning);
  for (const folder of ['covers', 'images'])
    for (const name of await readdir('public/garden/' + folder).catch(() => [])) {
      const { size } = await stat(join('public/garden', folder, name));
      if (size > 900_000) console.warn('Note: public/garden/' + folder + '/' + name + ' is ' + Math.round(size / 1000) + ' KB: export it smaller (about 1600 px wide) so the page opens quickly');
    }
  // Previews drawn by hand: a note's name, the size apps expect, and small enough that they show it.
  for (const name of await readdir('public/garden/previews').catch(() => [])) {
    const path = join('public/garden/previews', name), note = name.replace(/\.[^.]+$/, '');
    if (!/\.(png|jpe?g)$/i.test(name)) { console.warn('Note: ' + path + ': save a preview as .png or .jpg (apps do not show others)'); continue; }
    if (!(note in sources)) garden.problems.push(path + ': "' + note + '" is not the name of a note');
    const { width, height } = await sharp(path).metadata();
    if (width !== 1200 || height !== 630) console.warn('Note: ' + path + ' is ' + width + 'x' + height + ': draw previews at 1200x630, or apps crop them');
    const { size } = await stat(path);
    if (size > 600_000) console.warn('Note: ' + path + ' is ' + Math.round(size / 1000) + ' KB: WhatsApp leaves out preview pictures over about 600 KB; save it as a .jpg');
  }
  if (garden.problems.length) throw new Error('The garden has ' + garden.problems.length + ' problem' + (garden.problems.length === 1 ? '' : 's') + ':\n  ' + garden.problems.join('\n  '));
  return garden;
}

/**
 * npm run plant -- "Title" [essay|note|log|trail] [seedling|budding|evergreen] [Topic, Topic]:
 * a new note in content/garden, its header filled in (planted today), ready to write.
 */
async function plant(args) {
  const title = args.shift()?.trim();
  if (!title) throw new Error('What is it called? npm run plant -- "Title" [essay|note|log|trail]');
  const kind = args.find((arg) => kinds.includes(arg)) ?? 'note';
  const stage = args.find((arg) => stages.includes(arg)) ?? 'seedling';
  const topics = args.filter((arg) => !kinds.includes(arg) && !stages.includes(arg)).flatMap((arg) => arg.split(',')).map((t) => t.trim()).filter(Boolean);
  const named = title.split(/\s*[:«(]|\s+[-–—]\s+/)[0].replace(/[.…\s]+$/, '').trim() || title;
  const slug = transliterate(named).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!slug) throw new Error('Could not make a web address from that title.');
  await mkdir(join(base, 'garden'), { recursive: true });
  const file = join(base, 'garden', slug + '.md');
  const today = new Date().toISOString().slice(0, 10);
  const header = ['---', 'title: ' + title, 'kind: ' + kind, 'stage: ' + stage, 'topics: [' + topics.join(', ') + ']', 'planted: ' + today, 'summary: ', 'sure: ', '---', '', ''].join('\n');
  try {
    await writeFile(file, header + 'Start writing here. To link another note, put its title in double square brackets.\n', { flag: 'wx' });
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error(file + ' already exists. Edit it directly.', { cause: error });
    throw error;
  }
  console.log('Planted ' + file + (kind === 'essay' ? '\nIts drawing, when you have one: public/garden/covers/' + slug + '.png (or .jpg, .webp, .svg)' : ''));
}

async function run() {
  const [operation, ...args] = process.argv.slice(2);
  // --cover <link or file>, anywhere after the operation: your own cover for the book.
  const coverFlag = args.indexOf('--cover');
  let coverSource;
  if (coverFlag >= 0) {
    coverSource = args[coverFlag + 1];
    if (!coverSource) throw new Error('--cover needs a link or a file.');
    args.splice(coverFlag, 2);
  }
  if (operation === 'cover') return replaceCover(args, coverSource);
  if (operation === 'check') {
    // A book's reflections (content/books/<book>.md) belong to a book on the shelves.
    const bookFiles = await readdir(join(base, 'books'));
    for (const name of bookFiles.filter((file) => file.endsWith('.md')))
      if (!bookFiles.includes(name.slice(0, -3) + '.json'))
        throw new Error('content/books/' + name + ': reflections for a book that is not on the shelves (no ' + name.slice(0, -3) + '.json)');
    for (const [kind, folder] of Object.entries(folders)) {
      for (const name of await readdir(join(base, folder))) {
        if (!name.endsWith('.json')) continue;
        const raw = await readFile(join(base, folder, name), 'utf8');
        await validate(kind, name.slice(0, -5), JSON.parse(raw));
      }
    }
    await checkAbout(await checkGarden());
    return;
  }
  if (operation === 'plant') return plant(args);
  if (operation === 'post' || operation === 'category') {
    throw new Error('Garden notes are Markdown files now: npm run plant -- "Title" [essay|note|log|trail]. See content/README.md.');
  }
  if (operation === 'project') {
    throw new Error('Projects come from GitHub now: add a row to the profile README, then npm run projects. See content/README.md.');
  }
  const terminal = process.stdin.isTTY
    ? createInterface({ input: process.stdin, output: process.stdout })
    : undefined;
  try {
    async function field(prompt, fallback = '') {
      const argument = args.shift();
      const answer =
        argument ??
        (terminal
          ? await terminal.question(
              prompt + (fallback ? ' [' + fallback + ']' : '') + ': ',
            )
          : '');
      return answer.trim() || fallback;
    }
    const kind =
      operation || 'book';
    if (!Object.hasOwn(folders, kind))
      throw new Error(
        'Use npm run add for a book (garden notes: npm run plant; projects: npm run projects). See content/README.md.',
      );
    // A book's author, group and shelf can be given by name, in any order.
    const named = {};
    if (kind === 'book')
      for (let at; (at = args.findIndex((arg) => arg.startsWith('--'))) >= 0; ) {
        const [flag, value] = args.splice(at, 2);
        if (!['--author', '--group', '--shelf'].includes(flag)) throw new Error('Unknown option ' + flag + '. There are --author, --group, --shelf and --cover.');
        if (!value?.trim() || value.startsWith('--')) throw new Error(flag + ' needs a value after it.');
        named[flag.slice(2)] = value.trim();
      }
    if (named.shelf && !shelfWords.includes(named.shelf)) throw new Error('The shelf is one of: ' + shelfWords.join(', ') + '.');
    let title = await field(
      kind === 'book'
        ? 'Title or ISBN'
        : 'Title',
    );
    const isbn = title.replace(/[- ]/g, '');
    let coverUrls = [];
    let imported;
    if (kind === 'book' && /^(?:\d{9}[\dX]|\d{13})$/i.test(isbn)) {
      // After the ISBN, in any order: the shelf (read, reading or want) and the group.
      const status = named.shelf ?? args.find((arg) => shelfWords.includes(arg)) ?? 'want';
      const group = named.group ?? (args.find((arg) => !shelfWords.includes(arg)) || 'General');
      args.length = 0;
      const {lookupBook} = await import('./book-lookup.mjs');
      const book = await lookupBook(isbn);
      const author = book.author || named.author;
      if ((!book.title || !author) && !terminal)
        throw new Error(
          'No catalogue knows ISBN ' +
            isbn +
            ' (or the network is down). Check the number, or add it by hand: npm run book -- "Title" "Author" ' +
            status,
        );
      title = book.title || (await field('Book title'));
      imported = {
        isbn,
        author: author || (await field('Author')),
        group,
        status,
        ...(book.pages ? { pages: book.pages } : {}),
      };
      coverUrls = book.covers;
    }
    // A book's address is its main title (the subtitle would make it long).
    const address = (words) => transliterate(words)
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    let slug =
      address(kind === 'book' ? mainTitle(title) : title) ||
      (imported?.isbn && 'isbn-' + isbn) ||
      (await field('URL slug (Latin letters and numbers)'));
    let data = { title, ...imported };
    if (kind === 'book' && !imported) {
      // After the title: the author, then the group, with the shelf (one of its words) anywhere after the author.
      const given = args.findIndex((arg) => shelfWords.includes(arg));
      const shelf = named.shelf ?? (given >= 0 ? args.splice(given, 1)[0] : undefined);
      // The shelf straight after the title means the author was left out: what follows is the group, not them.
      if (!named.author && !terminal && (given === 0 || !args.length)) throw new Error('A book added by its title needs its author: npm run book -- "Title" --author "Their name"');
      data.author = named.author ?? (given === 0 && terminal ? (await terminal.question('Author: ')).trim() : await field('Author'));
      data.group = named.group ?? (await field('Shelf group', 'General'));
      const status = shelf ?? (await field('Shelf: read, reading or want', 'want'));
      data.status = shelfWords.includes(status) ? status : 'want';
      // No ISBN: the catalogues are searched by title and author for its cover and page count.
      if (!coverSource && !process.env.BOOK_OFFLINE) {
        const { findBook } = await import('./book-lookup.mjs');
        const found = await findBook(title, data.author);
        coverUrls = found.covers;
        if (found.pages) data.pages = found.pages;
      }
    }
    if (args.length)
      throw new Error(
        'Unexpected extra arguments. Quote text containing spaces.',
      );
    // If another book already stands at that address, this one's is its whole title, or that and its author.
    if (kind === 'book')
      for (const name of new Set([slug, address(title), address(title + ' ' + surnameOf(data.author))].filter(Boolean))) {
        slug = name;
        const there = await readFile(join(base, folders.book, slug + '.json'), 'utf8').then(JSON.parse, () => undefined);
        if (!there) break;
        if (sameBook(there, data))
          throw new Error(
            `${join(base, folders.book, slug + '.json')} already exists: “${there.title}” by ${there.author}. Edit it directly. ` +
              `(If this is another book, put what tells them apart in its title, such as “${mainTitle(title)}: ${data.author}”.)`,
          );
      }
    await validate(kind, slug, data);
    const file = join(
      base,
      folders[kind],
      slug + '.json',
    );
    if (
      (await readdir(join(base, folders[kind]))).includes(
        file.split(/[\\/]/).pop(),
      )
    )
      throw new Error(file + ' already exists. Edit it directly.');
    if (kind === 'book' && (imported || coverSource || coverUrls.length)) {
      // Your own cover if you gave one (it must work); otherwise the best the catalogues have. Either way
      // it is checked, resized, saved as WebP, and gives the spine its colour. No cover at all is fine
      // too: the Library draws a plain one.
      await saveCover(slug, data, coverSource ? { source: coverSource } : { urls: coverUrls });
      await validate(kind, slug, data);
    }
    const temp = file + '.' + randomUUID() + '.tmp';
    await writeFile(temp, JSON.stringify(data, null, 2) + '\n', {
      flag: 'wx',
    });
    try {
      await link(temp, file);
    } catch (error) {
      if (error.code === 'EEXIST')
        throw new Error(file + ' already exists. Edit it directly.', { cause: error });
      throw error;
    } finally {
      await unlink(temp);
    }
    console.log('Added ' + file);
  } finally {
    terminal?.close();
  }
}
run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
