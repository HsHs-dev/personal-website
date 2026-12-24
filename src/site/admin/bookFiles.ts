import type { Book } from '../../content/house';
import { addressFor, arranged, bookFaults, gitName, onShelf, roomFaults, written, type BookRecord, type LibraryRoom } from '../../content/libraryModel';

/**
 * The Library's files at the desk. `online` is what is published; `edits` is what was changed here, each with
 * what it was made from. Everything the form shows follows from these two, and only files are ever changed:
 * so a change is thrown away, undone or kept in this browser file by file, and nothing else is touched.
 */
export type Online = Record<string, { sha: string; text: string }>;
export type Edits = Record<string, { was: string | null; text: string | null }>;
export const ROOM = 'library.json';
export const recordOf = (slug: string) => `books/${slug}.json`, pageOf = (slug: string) => `books/${slug}.md`;

/** The files this site was built from. (Raw, as they lie in content/.) */
const built = {
  ...import.meta.glob<string>('../../../content/books/*.{json,md}', { eager: true, query: '?raw', import: 'default' }),
  ...import.meta.glob<string>('../../../content/library.json', { eager: true, query: '?raw', import: 'default' }),
};
let mine: Promise<Online> | undefined;
export const builtFiles = () => (mine ??= Promise.all(Object.entries(built).map(async ([path, raw]) => { const text = raw.replaceAll('\r\n', '\n'); return [path.replace(/^.*\/content\//, ''), { sha: await gitName(text), text }] as const; })).then(Object.fromEntries<{ sha: string; text: string }>));

/** A file as it stands here: changed, or as it is online. Null if there is none. */
export const textOf = (file: string, online: Online, edits: Edits) => (Object.hasOwn(edits, file) ? edits[file].text : online[file]?.text ?? null);
/** The edits with one more. One that ends where it began is none. */
export function edit(edits: Edits, online: Online, file: string, text: string | null): Edits {
  const now = online[file], before = edits[file], others = Object.fromEntries(Object.entries(edits).filter(([name]) => name !== file));
  if ((now?.text ?? null) === text) return others;
  return { ...others, [file]: { was: before ? before.was : now?.sha ?? null, text } };
}
/** Everything as it stands here. */
export function stands(online: Online, edits: Edits): { room: LibraryRoom; books: Book[] } {
  const room = JSON.parse(textOf(ROOM, online, edits)!) as LibraryRoom, books: Book[] = [];
  for (const file of new Set([...Object.keys(online), ...Object.keys(edits)])) {
    const slug = /^books\/(.+)\.json$/.exec(file)?.[1], text = slug && textOf(file, online, edits);
    if (text) books.push({ ...(JSON.parse(text) as BookRecord), slug, reflection: textOf(pageOf(slug), online, edits) ?? undefined });
  }
  // (One on a shelf that is no more is not lost from sight: it is on the last, and said to be wrong.)
  const known = new Set(room.shelves.map(({ id }) => id));
  return { room, books: [...arranged(books, room), ...books.filter(({ status }) => !known.has(status))] };
}
const KEYS = ['title', 'isbn', 'author', 'group', 'cover', 'status', 'pages', 'spine', 'aspect', 'back', 'notes'] as const;
/** A book's record with something changed; what is emptied leaves it. What was there keeps its place in the file. */
export function changed(text: string, next: Partial<BookRecord>) {
  const book = { ...JSON.parse(text), ...next } as Record<string, unknown>;
  for (const key of KEYS) if (key !== 'title' && key !== 'author' && key !== 'group' && (book[key] === undefined || book[key] === '')) delete book[key];
  return written(book as BookRecord);
}
/** What stands in the way of publishing: by book, and of the shelves themselves (''). Only what was changed here is looked at. */
export function wrongs(online: Online, edits: Edits): Map<string, string[]> {
  const { room, books } = stands(online, edits), out = new Map<string, string[]>();
  if (edits[ROOM]) { const wrong = roomFaults(room); if (wrong.length) out.set('', wrong); }
  for (const { slug } of books) {
    if (!edits[recordOf(slug)] && !edits[ROOM]) continue;
    const wrong = bookFaults(JSON.parse(textOf(recordOf(slug), online, edits)!) as BookRecord, room.shelves);
    if (wrong.length) out.set(slug, wrong);
  }
  return out;
}
/** Puts a book elsewhere on its shelf. A shelf that goes by title again needs no list. */
export function place(room: LibraryRoom, books: Book[], slug: string, to: number): LibraryRoom {
  const { status } = books.find((book) => book.slug === slug)!, now = onShelf(status, books, room.order).map((book) => book.slug), from = now.indexOf(slug);
  return ordered(room, books, status, now.toSpliced(from, 1).toSpliced(Math.max(0, Math.min(now.length - 1, to)), 0, slug));
}
export function ordered(room: LibraryRoom, books: Book[], shelf: string, slugs: string[]): LibraryRoom {
  const plain = onShelf(shelf, books, {}).map(({ slug }) => slug), order: Record<string, string[]> = { ...room.order, [shelf]: plain.join() === slugs.join() ? [] : slugs };
  // (Written in the order of the shelves, whichever was changed first.)
  return { ...room, order: Object.fromEntries(room.shelves.flatMap(({ id }) => (order[id]?.length ? [[id, order[id]]] : []))) };
}
/** A new book's address, or the one that is this book already. */
export const newAddress = (books: Book[], book: { title: string; author: string; isbn?: string }) => addressFor(book, (slug) => books.find((other) => other.slug === slug));
