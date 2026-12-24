import { bookFaults, coversOf, isAddress, picturesOf, roomFaults, whatChanges, type BookRecord, type LibraryRoom } from '../src/content/libraryModel';
import { coverFrom, findBooks } from './catalogue';
import { BRANCH, commit, decode, encode, fileAt, github, GitHubError, listing, pictureKind, versionsOf, type Change } from './github';
import type { Log } from './rooms';
import { fail, json, small, type Env } from './visitor';

/**
 * The Library at the desk: a file for each book, one for what I think of it, and one for the shelves. The desk
 * has the books as the site was built, and is told here what git calls each of them now: it asks only for those
 * that changed since. A change says what it was made from, so two that do not touch the same file never clash.
 */
const ROOM = 'content/library.json', COVERS = 'public/covers/';
const MAX_BYTES = 8_000_000, MAX_CHANGES = 400, MAX_COVERS = 12, MAX_COVER_BYTES = 600_000;
/** A file of this room, from content/: library.json, books/<book>.json or books/<book>.md. */
const slugIn = (file: unknown) => { const [, slug, kind] = /^books\/([a-z0-9-]+)\.(json|md)$/.exec(String(file)) ?? []; return slug && isAddress(slug) ? { slug, kind } : null; };
const isFile = (file: unknown): file is string => file === 'library.json' || !!slugIn(file);

async function publish(request: Request, env: Env, log: Log) {
  const body = await small<{ changes?: { file?: string; was?: string | null; text?: string | null }[]; covers?: { name?: string; data?: string }[] }>(request, MAX_BYTES);
  const asked = body?.changes, pictures = body?.covers ?? [];
  if (!Array.isArray(asked) || !asked.length || asked.length > MAX_CHANGES || !Array.isArray(pictures)) return fail(400, 'That is nothing, or too much to publish at once');
  const changes = new Map<string, { was: string | null; text: string | null }>();
  for (const { file, was = null, text } of asked) {
    if (!isFile(file) || changes.has(file) || (text !== null && typeof text !== 'string') || (was !== null && typeof was !== 'string') || (file === 'library.json' && text === null)) return fail(400, 'That is no book, and no shelf');
    if (text && text.length > 200_000) return fail(400, 'That is too long for one page');
    changes.set(file, { was, text });
  }
  if (pictures.length > MAX_COVERS) return fail(400, `At most ${MAX_COVERS} new covers at once`);
  const covers = new Map<string, string>();
  for (const { name, data } of pictures) {
    let bytes: Uint8Array;
    try { bytes = decode(String(data)); } catch { return fail(400, 'A cover arrived damaged. Try again'); }
    if (typeof name !== 'string' || !/^[a-z0-9-]{1,100}\.(webp|png)$/.test(name) || pictureKind(bytes) !== name.split('.')[1]) return fail(400, 'A cover has to be a WebP or a PNG');
    if (bytes.length > MAX_COVER_BYTES) return fail(400, 'A cover is too large');
    covers.set(name, encode(bytes));
  }
  // What is written there can be read, before anything is asked of GitHub.
  const books = new Map<string, BookRecord | null>();
  let room: LibraryRoom | undefined;
  try {
    for (const [file, { text }] of changes) {
      if (file === 'library.json') { room = JSON.parse(text!) as LibraryRoom; const [wrong] = roomFaults(room); if (wrong) return fail(400, wrong); }
      else if (file.endsWith('.json')) books.set(slugIn(file)!.slug, text === null ? null : (JSON.parse(text) as BookRecord));
    }
  } catch { return fail(400, 'A record arrived damaged. Try again'); }

  let said = '';
  const done = await commit(env, async (head) => {
    const there = await listing(env, head);
    const clash = [...changes].filter(([file, { was }]) => (there.get('content/' + file) ?? null) !== was).map(([file]) => file);
    if (clash.length) return json({ error: 'Some of it was changed somewhere else since you opened it', clash }, 409);
    const { shelves } = room ?? (JSON.parse((await fileAt(env, ROOM, head)).text) as LibraryRoom);
    const out: Change[] = [], coversThere = [...there.keys()].filter((path) => path.startsWith(COVERS)).map((path) => path.slice(COVERS.length));
    for (const [slug, book] of books) {
      if (book) {
        const [wrong] = bookFaults(book, shelves);
        if (wrong) return fail(400, `${book.title || slug}: ${wrong}`);
        const wanted = picturesOf(book), missing = wanted.find((name) => !covers.has(name) && !coversThere.includes(name));
        if (missing) return fail(400, `${book.title}: there is no picture ${missing}`);
        for (const name of new Set(wanted)) if (covers.has(name)) out.push({ path: COVERS + name, picture: covers.get(name)! });
        for (const old of coversOf(slug, coversThere)) if (!wanted.includes(old)) out.push({ path: COVERS + old, gone: true });
      } else {
        // What I thought of it goes with it.
        const page = `books/${slug}.md`;
        if (there.has('content/' + page) && !changes.has(page)) out.push({ path: 'content/' + page, gone: true });
        for (const old of coversOf(slug, coversThere)) out.push({ path: COVERS + old, gone: true });
      }
    }
    for (const [file, { text }] of changes) {
      const { slug, kind } = slugIn(file) ?? {};
      if (kind === 'md' && text !== null && !(books.has(slug!) ? books.get(slug!) : there.has(`content/books/${slug}.json`))) return fail(400, `There is no book ${slug} to write about`);
      if (text !== null) out.push({ path: 'content/' + file, text });
      else if (there.has('content/' + file)) out.push({ path: 'content/' + file, gone: true });
    }
    if (!out.length) return fail(400, 'Nothing is different');
    said = whatChanges([...changes].map(([file, { was, text }]) => ({ file, isNew: was === null, text })));
    return { message: 'Library: ' + said, changes: out };
  });
  if (done instanceof Response) return done;
  await log(said);
  return json(done);
}

/** A file as it was at a commit, or null if it was not there. */
const asItWas = (env: Env, file: string, at: string) => fileAt(env, file, at).then(({ text }) => text, (error) => { if (error instanceof GitHubError && error.status === 404) return null; throw error; });

export async function library([what]: (string | undefined)[], request: Request, env: Env, log: Log): Promise<Response | null> {
  if (request.method !== 'GET') return what ? null : publish(request, env, log);
  const asked = new URL(request.url).searchParams;
  // The catalogues need no key.
  if (what === 'find') return json(await findBooks((asked.get('q') ?? '').slice(0, 200), env));
  if (what === 'cover') return coverFrom(asked.get('url') ?? '');
  if (!env.GITHUB_KEY) return what ? fail(503, 'The desk has no key to GitHub yet (GITHUB_KEY)') : json({ files: null });
  if (!what) return json({ files: Object.fromEntries([...(await listing(env, BRANCH))].flatMap(([path, sha]) => (path.startsWith('content/') && isFile(path.slice(8)) ? [[path.slice(8), sha]] : []))) });
  if (what === 'file') { const file = asked.get('name'); return isFile(file) ? json({ text: (await fileAt(env, 'content/' + file, BRANCH)).text }) : null; }
  if (what === 'versions') {
    const slug = asked.get('book') ?? '', at = asked.get('at'), record = `content/books/${slug}.json`, page = `content/books/${slug}.md`;
    if (!isAddress(slug) || (at && !/^[0-9a-f]{40}$/.test(at))) return null;
    if (!at) {
      const all = (await Promise.all([versionsOf(env, record), versionsOf(env, page)])).flat();
      return json({ versions: [...new Map(all.map((version) => [version.id, version])).values()].sort((a, b) => b.at - a.at) });
    }
    const [text, words] = await Promise.all([asItWas(env, record, at), asItWas(env, page, at)]);
    if (text === null) return fail(404, 'The book wasn’t on the shelves then');
    // Its pictures may have been changed since: then the old ones come along.
    const there = await listing(env, BRANCH), pictures: Record<string, string> = {};
    for (const name of picturesOf(JSON.parse(text) as BookRecord)) if (/^[\w.-]+$/.test(name) && !there.has(COVERS + name)) {
      const old = await github<{ content: string }>(env, `contents/${COVERS}${name}?ref=${at}`).catch(() => null);
      if (old) pictures[name] = old.content.replace(/\s/g, '');
    }
    return json({ text, words, pictures });
  }
  return null;
}
