import { parsePost } from '../src/content/parsePost.ts';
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

const folders = {
  book: 'books',
  project: 'projects',
  category: 'categories',
  post: 'posts',
};
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const nonempty = (value) =>
  typeof value === 'string' && value.trim().length > 0;
const base = 'content';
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
    if (data.spine !== undefined)
      requireField(
        /^#[0-9a-f]{6}$/i.test(data.spine),
        'spine must be a colour such as #7b5d2c',
      );
  }
  if (kind === 'project') {
    requireField(
      nonempty(data.description) && (data.live || data.source),
      'description and a live or source URL required',
    );
    for (const url of [data.live, data.source].filter(Boolean)) {
      requireField(
        ['https:', 'http:'].includes(new URL(url).protocol),
        'expected an HTTP(S) URL',
      );
    }
    if (data.tech)
      requireField(
        Array.isArray(data.tech) && data.tech.every(nonempty),
        'tech must be a list of names',
      );
    if (data.detail) {
      requireField(
        nonempty(data.detail.heading) && nonempty(data.detail.explanation),
        'project detail needs a heading and explanation',
      );
      if (data.detail.screenshot)
        requireField(
          (await stat('public/project-images/' + slug + '.webp')).isFile(),
          'screenshot missing',
        );
    }
  }
  if (kind === 'post') {
    requireField(nonempty(data.summary), 'summary required');
    requireField(
      slugPattern.test(data.topicSlug) &&
        (await readdir(join(base, 'categories'))).includes(
          data.topicSlug + '.json',
        ),
      'unknown category',
    );
    requireField(
      Array.isArray(data.sections) &&
        data.sections.length &&
        data.sections.every(
          (s) =>
            Array.isArray(s) &&
            s.length === 2 &&
            typeof s[0] === 'string' &&
            nonempty(s[1]),
        ),
      'each section needs a heading (may be empty) and body',
    );
  }
}

async function run() {
  const [operation, ...args] = process.argv.slice(2);
  if (operation === 'check') {
    for (const [kind, folder] of Object.entries(folders)) {
      for (const name of await readdir(join(base, folder))) {
        const extension = kind === 'post' ? '.md' : '.json';
        if (!name.endsWith(extension)) continue;
        const raw = await readFile(join(base, folder, name), 'utf8');
        await validate(
          kind,
          name.slice(0, -extension.length),
          kind === 'post' ? parsePost(raw) : JSON.parse(raw),
        );
      }
    }
    return;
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
      operation || (await field('Add book, project, category, or post'));
    if (!Object.hasOwn(folders, kind))
      throw new Error(
        'Choose book, project, category, or post. See content/README.md.',
      );
    let title = await field(
      kind === 'book'
        ? 'Title or ISBN'
        : kind === 'project'
          ? 'Title or GitHub repository URL'
          : 'Title',
    );
    const isbn = title.replace(/[- ]/g, '');
    const repository = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/?$/.exec(
      title,
    );
    let coverUrls = [];
    let imported;
    if (kind === 'book' && /^(?:\d{9}[\dX]|\d{13})$/i.test(isbn)) {
      // After the ISBN, in any order: the shelf (read, reading or want) and the group.
      const status = args.find((arg) => shelfWords.includes(arg)) ?? 'want';
      const group = args.find((arg) => !shelfWords.includes(arg)) || 'General';
      args.length = 0;
      const {lookupBook} = await import('./book-lookup.mjs');
      const book = await lookupBook(isbn);
      if ((!book.title || !book.author) && !terminal)
        throw new Error(
          'No catalogue knows ISBN ' +
            isbn +
            ' (or the network is down). Check the number, or add it by hand: npm run book -- "Title" "Author" ' +
            status,
        );
      title = book.title || (await field('Book title'));
      imported = {
        isbn,
        author: book.author || (await field('Author')),
        group,
        status,
        ...(book.pages ? { pages: book.pages } : {}),
      };
      coverUrls = book.covers;
    } else if (kind === 'project' && repository) {
      const response = await fetch(
        'https://api.github.com/repos/' + repository[1] + '/' + repository[2],
        { signal: AbortSignal.timeout(15000) },
      );
      if (!response.ok)
        throw new Error(
          'GitHub lookup failed (' +
            response.status +
            '). Add the project by title, description, and URL.',
        );
      const repo = await response.json();
      title = repo.name;
      imported = {
        source: repo.html_url,
        description:
          args.shift() ||
          repo.description ||
          (await field('One-sentence description')),
      };
      if (repo.language) imported.tech = [repo.language];
      if (/^https?:\/\//.test(repo.homepage || ''))
        imported.live = repo.homepage;
    }
    const generated = title
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const slug =
      generated ||
      (imported?.isbn && 'isbn-' + isbn) ||
      (await field('URL slug (Latin letters and numbers)'));
    let data = { title, ...imported };
    let markdown;
    if (kind === 'book' && !imported) {
      // A shelf word anywhere after the title is the shelf; the rest are author, then group.
      const given = args.findIndex((arg) => shelfWords.includes(arg));
      const shelf = given >= 0 ? args.splice(given, 1)[0] : undefined;
      data.author = await field('Author');
      data.group = await field('Shelf group', 'General');
      const status = shelf ?? (await field('Shelf: read, reading or want', 'want'));
      data.status = shelfWords.includes(status) ? status : 'want';
    }
    if (kind === 'project' && !imported) {
      data.description = await field('One-sentence description');
      const url = await field('Project or repository URL');
      data[new URL(url).hostname === 'github.com' ? 'source' : 'live'] = url;
    }
    if (kind === 'post') {
      const categories = (await readdir(join(base, 'categories')))
        .filter((n) => n.endsWith('.json'))
        .map((n) => n.slice(0, -5));
      data.topicSlug = await field('Category (' + categories.join(', ') + ')');
      data.summary = await field('One-sentence summary');
      const input = await field('Body, or @path to a text file');
      const body = input.startsWith('@')
        ? await readFile(input.slice(1), 'utf8')
        : input;
      markdown =
        '# ' +
        title +
        '\nCategory: ' +
        data.topicSlug +
        '\nSummary: ' +
        data.summary +
        '\n\n' +
        body.trim() +
        '\n';
      data = parsePost(markdown);
    }
    if (args.length)
      throw new Error(
        'Unexpected extra arguments. Quote text containing spaces.',
      );
    await validate(kind, slug, data);
    const file = join(
      base,
      folders[kind],
      slug + (kind === 'post' ? '.md' : '.json'),
    );
    if (
      (await readdir(join(base, folders[kind]))).includes(
        file.split(/[\\/]/).pop(),
      )
    )
      throw new Error(file + ' already exists. Edit it directly.');
    if (kind === 'book' && imported) {
      // The first cover that downloads and is a real picture: resized, saved as WebP, and its spine
      // colour taken from it. No cover at all is fine too: the bookcase draws a plain one.
      const { processCover } = await import('./cover.mjs');
      for (const url of coverUrls) {
        try {
          const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
          if (!response.ok) continue;
          const { webp, spine } = await processCover(Buffer.from(await response.arrayBuffer()));
          await mkdir('public/covers', { recursive: true });
          const name = '/covers/' + slug + '.webp';
          await writeFile(join('public', name), webp);
          data.cover = name;
          data.spine = spine;
          break;
        } catch {
          // not a usable picture: try the next source
        }
      }
      if (!data.cover) console.warn('No cover found. The book stands on the shelf with a plain one.');
      await validate(kind, slug, data);
    }
    const temp = file + '.' + randomUUID() + '.tmp';
    await writeFile(temp, markdown ?? JSON.stringify(data, null, 2) + '\n', {
      flag: 'wx',
    });
    try {
      await link(temp, file);
    } catch (error) {
      if (error.code === 'EEXIST')
        throw new Error(file + ' already exists. Edit it directly.');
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
