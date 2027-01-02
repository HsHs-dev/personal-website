import sharp from 'sharp';
import { buildGarden, gardenFaults, picturesOfNote } from '../src/content/gardenModel.ts';
import {
  readFile,
  mkdir,
  readdir,
  writeFile,
  link,
  unlink,
  stat,
} from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { addressFor, addressOf, bookFaults, isAddress, isRightToLeft, mainTitle, roomFaults } from '../src/content/libraryModel.ts';

const folders = {
  book: 'books',
};
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const base = 'content';
// The Library's shelves (content/library.json): a book's status is the id of one. New books go on the last.
const library = JSON.parse(await readFile(join(base, 'library.json'), 'utf8'));
const shelfWords = library.shelves.map(({ id }) => id), lastShelf = shelfWords.at(-1);

async function validate(kind, slug, data) {
  function requireField(condition, message) {
    if (!condition) throw new Error(kind + ' ' + slug + ': ' + message);
  }
  requireField(slugPattern.test(slug), 'use a lowercase URL slug with hyphens');
  if (kind === 'book') {
    requireField(isAddress(slug), 'choose another file name (small letters, numbers and dashes, and not "browse", the Library\'s own page)');
    const [wrong] = bookFaults(data, library.shelves);
    requireField(!wrong, wrong);
    for (const picture of [data.cover, data.back]) if (picture) requireField((await stat(join('public', picture)).catch(() => undefined))?.isFile(), 'there is no ' + picture);
  }
}

/**
 * Give a book its cover: from your own link or file (`source`), or the best of the catalogues' `urls`.
 * Writes /covers/<slug>.webp and sets the record's cover and spine colour. Returns the cover's height.
 */
async function saveCover(slug, data, { source, urls = [], onlyIfTallerThan = 0 }) {
  const { bestCover, processCover, readCoverSource } = await import('./cover.mjs');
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
    if (/\.(png|jpe?g|webp|avif|gif|svg)$/i.test(name) && !name.includes('--')) covers[name.replace(/\.[^.]+$/, '')] = '/garden/covers/' + name;
  const books = [];
  for (const name of await readdir(join(base, 'books'))) if (name.endsWith('.json')) books.push({ slug: name.slice(0, -5), title: JSON.parse(await readFile(join(base, 'books', name), 'utf8')).title });
  const room = JSON.parse(await readFile(join(base, 'garden.json'), 'utf8'));
  return { sources, covers, books, room };
}

/** The Work room's files: the room, every project's record, and that what a page or a card asks for is there. */
async function checkWork(garden) {
  const { projectFaults, workFaults } = await import('../src/content/workModel.ts'), { parseMarkdown, wikiLinks } = await import('../src/content/markdown.ts');
  const read = async (file) => { try { return JSON.parse(await readFile(join(base, file), 'utf8')); } catch (error) { throw new Error('content/' + file + ': ' + error.message, { cause: error }); } };
  const say = (file, [wrong]) => { if (wrong) throw new Error('content/' + file + ': ' + wrong); };
  // (The drawings there are: src/site/work/Figure.tsx lists them.)
  const list = /const figures: [^{]*\{([\s\S]*?)\n\};/.exec(await readFile(new URL('../src/site/work/Figure.tsx', import.meta.url), 'utf8'))[1], figures = [...list.matchAll(/(\w+): \(\) =>/g)].map(([, name]) => name);
  const files = await readdir(join(base, 'projects')), slugs = files.filter((name) => name.endsWith('.json')).map((name) => name.slice(0, -5));
  for (const slug of slugs) {
    const file = 'projects/' + slug + '.json', project = await read(file);
    say(file, [...projectFaults(project, figures)]);
    for (const picture of [project.card, project.icon, project.still]) if (picture?.startsWith('/')) await stat(join('public', picture)).catch(() => say(file, ['there is no public' + picture]));
  }
  for (const name of files.filter((file) => file.endsWith('.md'))) {
    const file = 'projects/' + name, text = await readFile(join(base, file), 'utf8');
    if (!slugs.includes(name.slice(0, -3))) say(file, ['a page for a project that has no record (no ' + name.slice(0, -3) + '.json)']);
    for (const [, src] of text.matchAll(/^!\[[^\]\n]*\]\(([^)\s]+)/gm)) {
      const figure = /^figure:(.*)$/.exec(src)?.[1];
      if (src.startsWith('demo:')) { noDemo(file, src); continue; }
      if (figure !== undefined) { if (figure !== 'live' && !figures.includes(figure)) say(file, ['there is no drawing ' + figure + ' (there are ' + figures.join(', ') + ')']); }
      else if (src.startsWith('/')) await stat(join('public', src)).catch(() => say(file, ['there is no public' + src]));
      else if (!/^https:\/\//.test(src)) say(file, ['a picture is in public/work/<project>/, and written /work/<project>/its-name.webp: ' + src]);
    }
    for (const { target } of wikiLinks(parseMarkdown(text))) if (!garden.resolve(target)) console.warn('Note: content/' + file + ': [[' + target + ']] is not planted yet');
  }
  say('work.json', workFaults(await read('work.json'), slugs));
}

/** Says so where a text asks for a demo that isn't in src/demos. (It doesn't stop the site: the page says it in its place.) */
function noDemo(file, src) {
  const name = src.slice('demo:'.length);
  if (!['.tsx', '/index.tsx'].some((end) => existsSync(new URL('../src/demos/' + name + end, import.meta.url)))) console.warn('Note: content/' + file + ': there is no demo "' + name + '" in src/demos');
}

/** The hall's file (content/hall.json): what the newspaper says, and that its pictures are there. */
async function checkHall() {
  const { hallFaults } = await import('../src/content/hallModel.ts');
  let hall;
  try { hall = JSON.parse(await readFile(join(base, 'hall.json'), 'utf8')); } catch (error) { throw new Error('content/hall.json: ' + error.message, { cause: error }); }
  const [wrong] = hallFaults(hall);
  if (wrong) throw new Error('content/hall.json: ' + wrong);
  for (const { picture } of hall.paper.stories) if (picture?.startsWith('/')) await stat(join('public', picture)).catch(() => { throw new Error('content/hall.json: there is no public' + picture); });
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
  const { sources, covers, books, room } = await gardenFiles();
  const [wrong] = gardenFaults(room);
  if (wrong) throw new Error('content/garden.json: ' + wrong);
  if (sources.paintbox !== undefined) throw new Error('content/garden/paintbox.md: "paintbox" is the Garden\'s own page: choose another file name');
  if (sources.follow !== undefined) throw new Error('content/garden/follow.md: "follow" is the Garden\'s own page (how to follow it): choose another file name');
  for (const name of Object.keys(sources)) if (!slugPattern.test(name)) throw new Error('content/garden/' + name + '.md: name the file in lowercase letters, numbers and hyphens (it is the note\'s web address)');
  const garden = buildGarden(sources, { covers, books, room });
  for (const [name, source] of Object.entries(sources)) for (const picture of picturesOfNote(source)) await stat(join('public/garden', picture)).catch(() => garden.problems.push('content/garden/' + name + '.md: there is no public/garden/' + picture));
  for (const [name, source] of Object.entries(sources)) for (const [, src] of source.matchAll(/^!\[[^\]\n]*\]\((demo:[^)\s]+)/gm)) noDemo('garden/' + name + '.md', src);
  for (const warning of garden.warnings) console.warn('Note: ' + warning);
  for (const folder of ['covers', 'images'])
    for (const name of await readdir('public/garden/' + folder, { recursive: true }).catch(() => [])) {
      const { size } = await stat(join('public/garden', folder, name));
      if (size > 900_000) console.warn('Note: public/garden/' + folder + '/' + name + ' is ' + Math.round(size / 1000) + ' KB: export it smaller (about 1600 px wide) so the page opens quickly');
    }
  // Previews drawn by hand: a note's name, the size apps expect, and small enough that they show it.
  for (const name of await readdir('public/garden/previews').catch(() => [])) {
    const path = join('public/garden/previews', name), note = name.replace(/(--\w+)?\.[^.]+$/, '');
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
  const { room } = await gardenFiles(), kinds = room.kinds.map(({ id }) => id), stages = room.stages.map(({ id }) => id);
  const kind = args.find((arg) => kinds.includes(arg)) ?? (kinds.includes('note') ? 'note' : kinds[0]);
  const stage = args.find((arg) => stages.includes(arg)) ?? stages[0];
  const topics = args.filter((arg) => !kinds.includes(arg) && !stages.includes(arg)).flatMap((arg) => arg.split(',')).map((t) => t.trim()).filter(Boolean);
  const named = title.split(/\s*[:«(]|\s+[-–—]\s+/)[0].replace(/[.…\s]+$/, '').trim() || title;
  const slug = addressOf(named);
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
    // The shelves, and the order of the books on them (one that is not there any more is passed over).
    const [wrong] = roomFaults(library);
    if (wrong) throw new Error('content/library.json: ' + wrong);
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
    const garden = await checkGarden();
    await checkAbout(garden);
    await checkWork(garden);
    await checkHall();
    return;
  }
  if (operation === 'plant') return plant(args);
  if (operation === 'post' || operation === 'category') {
    throw new Error('Garden notes are Markdown files now: npm run plant -- "Title" [essay|note|log|trail]. See content/README.md.');
  }
  if (operation === 'project') {
    throw new Error('A project is added in the back office (/admin, Rooms, Work), or as a file in content/projects. See content/README.md.');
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
        'Use npm run add for a book (garden notes: npm run plant; projects: in the back office). See content/README.md.',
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
      // After the ISBN, in any order: the shelf and the group.
      const status = named.shelf ?? args.find((arg) => shelfWords.includes(arg)) ?? lastShelf;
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
    let slug =
      addressOf(kind === 'book' ? mainTitle(title) : title) ||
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
      const status = shelf ?? (await field('Shelf: ' + shelfWords.join(', '), lastShelf));
      data.status = shelfWords.includes(status) ? status : lastShelf;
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
    if (kind === 'book') {
      const there = Object.fromEntries(await Promise.all((await readdir(join(base, folders.book))).filter((name) => name.endsWith('.json')).map(async (name) => [name.slice(0, -5), JSON.parse(await readFile(join(base, folders.book, name), 'utf8'))])));
      const at = addressFor(data, (name) => there[name]);
      if ('already' in at)
        throw new Error(
          `${join(base, folders.book, at.already + '.json')} already exists: “${there[at.already].title}” by ${there[at.already].author}. Edit it directly. ` +
            `(If this is another book, put what tells them apart in its title, such as “${mainTitle(title)}: ${data.author}”.)`,
        );
      if (at.slug) slug = at.slug;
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
