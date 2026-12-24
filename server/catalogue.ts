import { isbnOf, sameBook, tidyTitle } from '../src/content/libraryModel';
import { fail, type Env } from './visitor';

/**
 * The book catalogues, asked for the desk: a name or an ISBN goes in, and the books that could be meant come
 * out, each with the covers worth trying. Goodreads knows the most editions (Arabic ones above all), Open
 * Library and Google fill in what it does not know. Any of them may be asleep: the others still answer.
 */
export type Found = { title: string; author: string; pages?: number; year?: number; isbn?: string; covers: string[] };
const WHO = 'hshsdev-library (+https://hshsdev.pages.dev)', MOST = 10, MOST_COVERS = 6;

async function ask<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: { 'user-agent': WHO, accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
    return res.ok ? ((await res.json()) as T) : null;
  } catch { return null; }
}
const words = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const count = (value: unknown) => (Number.isInteger(value) && (value as number) > 0 && (value as number) < 20_000 ? (value as number) : undefined);

async function goodreads(q: string, isbn?: string): Promise<Found[] | null> {
  type Row = { title?: string; bookTitleBare?: string; author?: { name?: string }; numPages?: number; imageUrl?: string };
  const rows = await ask<Row[]>('https://www.goodreads.com/book/auto_complete?format=json&q=' + encodeURIComponent(q));
  if (!Array.isArray(rows)) return null;
  return rows.map((row) => ({
    title: words(row.bookTitleBare) || words(row.title), author: words(row.author?.name), pages: count(row.numPages), isbn: rows.length === 1 ? isbn : undefined,
    // (Without the size in its address, a picture is as large as they have it.)
    covers: /^https:/.test(row.imageUrl ?? '') && !/nophoto/.test(row.imageUrl!) ? [row.imageUrl!.replace(/\._S[XY]\d+(?:_S[XY]\d+)?_/, '')] : [],
  }));
}
async function openLibrary(q: string, isbn?: string): Promise<Found[] | null> {
  type Doc = { title?: string; author_name?: string[]; cover_i?: number; number_of_pages_median?: number; first_publish_year?: number };
  const answer = await ask<{ docs?: Doc[] }>(`https://openlibrary.org/search.json?limit=8&fields=title,author_name,cover_i,number_of_pages_median,first_publish_year&${isbn ? 'isbn=' + isbn : 'q=' + encodeURIComponent(q)}`);
  return answer?.docs?.map((doc) => ({
    title: words(doc.title), author: (doc.author_name ?? []).slice(0, 3).join(', '), pages: count(doc.number_of_pages_median), year: doc.first_publish_year, isbn,
    covers: [...(isbn ? [`https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`] : []), ...(doc.cover_i ? [`https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`] : [])],
  })) ?? null;
}
async function google(q: string, env: Env, isbn?: string): Promise<Found[] | null> {
  type Item = { id: string; volumeInfo?: { title?: string; subtitle?: string; authors?: string[]; pageCount?: number; publishedDate?: string; imageLinks?: object; industryIdentifiers?: { type: string; identifier: string }[] } };
  const answer = await ask<{ items?: Item[] }>('https://www.googleapis.com/books/v1/volumes?maxResults=8&q=' + encodeURIComponent(isbn ? 'isbn:' + isbn : q) + (env.GOOGLE_BOOKS_KEY ? '&key=' + encodeURIComponent(env.GOOGLE_BOOKS_KEY) : ''));
  if (!answer) return null;
  return (answer.items ?? []).map(({ id, volumeInfo: book = {} }) => ({
    title: words(book.title) + (book.subtitle && words(book.title).length < 12 ? ': ' + words(book.subtitle) : ''), author: (book.authors ?? []).join(', '), pages: count(book.pageCount), year: Number(book.publishedDate?.slice(0, 4)) || undefined,
    isbn: isbn ?? book.industryIdentifiers?.find(({ type }) => type === 'ISBN_13')?.identifier,
    covers: book.imageLinks ? ['&zoom=0', '&fife=w1000'].map((size) => `https://books.google.com/books/content?id=${encodeURIComponent(id)}&printsec=frontcover&img=1&source=gbs_api${size}`) : [],
  }));
}

export async function findBooks(q: string, env: Env): Promise<{ books: Found[]; asleep: boolean }> {
  const isbn = isbnOf(q), name = q.trim();
  if (name.length < 2) return { books: [], asleep: false };
  const every = (words: string, number?: string) => Promise.all([goodreads(number ?? words, number), openLibrary(words, number), google(words, env, number)]);
  let lists = await every(name, isbn);
  // An ISBN nobody knows, with a name beside it: then by the name.
  const rest = isbn ? name.replace(/[\dX\s-]{10,}/i, ' ').trim() : '';
  if (rest.length > 1 && !lists.some((list) => list?.length)) lists = await every(rest);
  // The best of each first, then the second of each…; the same book from two of them is one, with the covers of both.
  const books: Found[] = [];
  for (let i = 0; i < 20; i++) for (const list of lists) {
    const book = list?.[i];
    if (!book?.title) continue;
    const same = books.find((other) => sameBook(other, book));
    if (!same) { books.push({ ...book, title: tidyTitle(book.title), author: book.author.replace(/(\w)'(\w)/g, '$1’$2') }); continue; }
    same.covers = [...new Set([...same.covers, ...book.covers])].slice(0, MOST_COVERS);
    same.pages ??= book.pages; same.year ??= book.year; same.isbn ??= book.isbn; same.author ||= book.author;
  }
  return { books: books.slice(0, MOST), asleep: lists.every((list) => list === null) };
}

const MAX_PICTURE = 8_000_000;
/** A picture from somewhere else, through here: a browser may show one from another site, but not work on it. */
export async function coverFrom(address: string): Promise<Response> {
  if (!URL.canParse(address) || new URL(address).protocol !== 'https:' || new URL(address).port) return fail(400, 'A link begins with https://');
  let res: Response;
  try { res = await fetch(address, { headers: { 'user-agent': WHO, accept: 'image/*' }, signal: AbortSignal.timeout(15_000) }); } catch { return fail(502, 'That picture didn’t arrive'); }
  const type = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (!res.ok || !res.body) return fail(502, 'That picture didn’t arrive');
  if (!/^image\/(jpeg|png|webp|gif|avif|svg\+xml)$/.test(type)) return fail(400, 'That link is no picture. On most sites: right-click the picture, Copy image address');
  const parts: Uint8Array[] = [], reader = res.body.getReader();
  for (let size = 0; ;) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((size += value.length) > MAX_PICTURE) { await reader.cancel(); return fail(400, 'That picture is too large'); }
    parts.push(value);
  }
  // Opened by itself, it can do nothing: a drawing (SVG) may carry code.
  return new Response(new Blob(parts as Uint8Array<ArrayBuffer>[]), { headers: { 'content-type': type, 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
}
