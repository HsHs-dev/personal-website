import { bookFaults, coversOf, isAddress, picturesOf, roomFaults, type BookRecord, type LibraryRoom } from '../src/content/libraryModel';
import { findBooks } from './catalogue';
import { filesRoom, slugIn, type FilesRoom } from './filesRoom';
import type { Change } from './github';
import { pictureFrom } from './picture';
import type { Log } from './rooms';
import { json, type Env } from './visitor';

const COVERS = 'public/covers/';
/** The Library at the desk: a file for each book, one for what I think of it, and one for the shelves. */
const LIBRARY: FilesRoom = {
  name: 'Library', said: { many: 'books', room: 'arranged the shelves' },
  room: 'library.json', things: 'books', isAddress,
  pictures: { folder: COVERS, isName: (name) => /^[a-z0-9-]{1,100}\.(webp|png)$/.test(name), most: 600_000 },
  wants: (record) => picturesOf(JSON.parse(record) as BookRecord),
  async check({ changes, there, sent, room }) {
    const { shelves, ...rest } = (await room()) as LibraryRoom, out: Change[] = [], [wrong] = changes.has('library.json') ? roomFaults({ shelves, ...rest }) : [];
    if (wrong) return wrong;
    const coversThere = [...there.keys()].filter((path) => path.startsWith(COVERS)).map((path) => path.slice(COVERS.length));
    for (const [file, { text }] of changes) {
      const { slug, kind } = slugIn(LIBRARY, file) ?? {};
      if (!slug) continue;
      if (kind === 'md') {
        const record = changes.get(`books/${slug}.json`);
        if (text !== null && !(record ? record.text : there.has(`content/books/${slug}.json`))) return `There is no book ${slug} to write about`;
        continue;
      }
      const book = text === null ? null : (JSON.parse(text) as BookRecord), [fault] = book ? bookFaults(book, shelves) : [];
      if (fault) return `${book!.title || slug}: ${fault}`;
      const wanted = book ? picturesOf(book) : [], missing = wanted.find((name) => !sent.has(name) && !coversThere.includes(name));
      if (missing) return `${book!.title}: there is no picture ${missing}`;
      for (const name of new Set(wanted)) if (sent.has(name)) out.push({ path: COVERS + name, sha: sent.get(name)! });
      for (const old of coversOf(slug, coversThere)) if (!wanted.includes(old)) out.push({ path: COVERS + old, gone: true });
      // What I thought of it goes with it.
      if (!book && there.has(`content/books/${slug}.md`)) out.push({ path: `content/books/${slug}.md`, gone: true });
    }
    return out;
  },
};

export async function library([what]: (string | undefined)[], request: Request, env: Env, log: Log): Promise<Response | null> {
  const asked = new URL(request.url).searchParams, get = request.method === 'GET';
  // The catalogues need no key.
  if (get && what === 'find') return json(await findBooks((asked.get('q') ?? '').slice(0, 200), env));
  if (get && what === 'cover') return pictureFrom(asked.get('url') ?? '');
  return filesRoom(LIBRARY, what, request, env, log);
}
