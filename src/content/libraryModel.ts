/**
 * The Library's files, and the rules they keep: a record for each book (content/books/<book>.json), what I
 * think of it beside that, if I wrote it (<book>.md), and the shelves with the order I put them in
 * (content/library.json). The site, the back office's form, the server and the commands all read them here.
 */
export type Shelf = {
  /** What a book's `status` says. It stays the same when the shelf gets another name. */
  id: string;
  /** Its button at the bottom of the room. */ button: string;
  /** Said of a book that stands on it. */ label: string;
  /** Said when nothing does. */ empty: string;
};
export type LibraryRoom = {
  shelves: Shelf[];
  /** The books of a shelf in my own order. One that is not listed comes after them; a shelf that is not here goes by title. */
  order: Record<string, string[]>;
};
export type BookRecord = {
  title: string; isbn?: string; author: string; group: string; cover?: string; status: string;
  /** How thick it is. */ pages?: number;
  /** The colour of its spine. Without one, the title picks a cloth. */ spine?: string;
  /** The cover's width for its height. */ aspect?: number;
  /** A picture of its back. Without one it has a cloth back, with my line about it. */ back?: string;
  /** A line about it, beside it on the shelf and on its page. */ notes?: string;
};
const KEYS = ['title', 'isbn', 'author', 'group', 'cover', 'status', 'pages', 'spine', 'aspect', 'back', 'notes'];
export const MOST_SHELVES = 6;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const isAddress = (slug: string) => SLUG.test(slug) && slug.length <= 80 && slug !== 'browse';

// ---------- reading and writing ----------
export const written = (value: BookRecord | LibraryRoom) => JSON.stringify(value, null, 2) + '\n';
/** What is wrong with a book's record, in words. */
export function bookFaults(book: BookRecord, shelves: Shelf[]): string[] {
  const said = (value: unknown) => typeof value === 'string' && value.trim().length > 0, faults: string[] = [];
  if (!book || typeof book !== 'object' || Array.isArray(book)) return ['It is no record of a book'];
  if (!said(book.title)) faults.push('It needs a title');
  if (!said(book.author)) faults.push('It needs an author');
  if (!said(book.group)) faults.push('It needs a category');
  if (!shelves.some(({ id }) => id === book.status)) faults.push('It stands on no shelf: its status is one of ' + shelves.map(({ id }) => id).join(', '));
  if (book.pages !== undefined && !(Number.isInteger(book.pages) && book.pages > 0 && book.pages < 20_000)) faults.push('Its pages are a whole number');
  if (book.spine !== undefined && !/^#[0-9a-f]{6}$/i.test(book.spine)) faults.push('Its spine is a colour such as #7b5d2c');
  if (book.aspect !== undefined && !(book.aspect >= 0.4 && book.aspect <= 1.5)) faults.push('Its cover’s width for its height (aspect) is between 0.4 and 1.5');
  if (book.cover !== undefined && !/^\/covers\/[\w.-]+\.(webp|png|jpe?g)$/i.test(book.cover)) faults.push('Its cover is a picture in public/covers');
  if (book.back !== undefined && !/^\/covers\/[\w.-]+\.(webp|png|jpe?g)$/i.test(book.back)) faults.push('Its back is a picture in public/covers');
  if (book.notes !== undefined && typeof book.notes !== 'string') faults.push('Its notes are words');
  if (book.isbn !== undefined && !isbnOf(String(book.isbn))) faults.push('Its ISBN is 10 or 13 digits');
  for (const key of Object.keys(book)) if (!KEYS.includes(key)) faults.push(`It has a “${key}”, which means nothing here`);
  return faults;
}
/** What is wrong with the shelves, in words. */
export function roomFaults(room: LibraryRoom): string[] {
  if (!Array.isArray(room?.shelves) || !room.shelves.length || typeof room.order !== 'object' || !room.order) return ['The Library needs its shelves and their order'];
  const faults: string[] = [], ids = room.shelves.map(({ id }) => id);
  if (ids.length > MOST_SHELVES) faults.push(`There is room for ${MOST_SHELVES} shelves`);
  if (new Set(ids).size < ids.length || !ids.every((id) => SLUG.test(id))) faults.push('Every shelf needs an id of its own, in small letters');
  for (const shelf of room.shelves) for (const key of ['button', 'label', 'empty'] as const) if (typeof shelf[key] !== 'string' || !shelf[key].trim()) faults.push(`The shelf ${shelf.button || shelf.id} is missing its words (${key})`);
  for (const [id, list] of Object.entries(room.order)) if (!ids.includes(id) || !Array.isArray(list) || !list.every((slug) => typeof slug === 'string')) faults.push(`The order of “${id}” is not a list of books on a shelf there is`);
  return faults;
}

// ---------- on the shelves ----------
type Standing = { slug: string; title: string; status: string };
export const byTitle = (a: { title: string }, b: { title: string }) => a.title.localeCompare(b.title);
/** The books of one shelf, in the order they stand. */
export function onShelf<T extends Standing>(id: string, books: T[], order: LibraryRoom['order']) {
  const place = new Map((Object.hasOwn(order, id) ? order[id] : []).map((slug, at) => [slug, at]));
  return books.filter(({ status }) => status === id).sort((a, b) => (place.get(a.slug) ?? Infinity) - (place.get(b.slug) ?? Infinity) || byTitle(a, b));
}
/** Every book, shelf by shelf. */
export const arranged = <T extends Standing>(books: T[], { shelves, order }: LibraryRoom) => shelves.flatMap(({ id }) => onShelf(id, books, order));

/** What a change does, for the history. A book whose record is not in it is called by its address, unless `nameOf` knows better. */
export function whatChanges(changes: { file: string; isNew: boolean; text: string | null }[], nameOf = (slug: string) => slug) {
  const books = new Map<string, { did: 'added' | 'took out' | 'changed'; name: string }>();
  for (const { file, isNew, text } of changes) {
    const [, slug, kind] = /^books\/(.+)\.(json|md)$/.exec(file) ?? [];
    if (!slug || (kind === 'md' && books.has(slug))) continue;
    if (kind === 'md') { books.set(slug, { did: 'changed', name: nameOf(slug) }); continue; }
    books.set(slug, text === null ? { did: 'took out', name: nameOf(slug) } : { did: isNew ? 'added' : 'changed', name: (JSON.parse(text) as BookRecord).title });
  }
  const parts = (['added', 'took out', 'changed'] as const).flatMap((did) => {
    const names = [...books.values()].filter((book) => book.did === did).map(({ name }) => name);
    return names.length ? [did + ' ' + (names.length > 3 ? names.length + ' books' : names.join(', '))] : [];
  });
  if (changes.some(({ file }) => file === 'library.json')) parts.push('arranged the shelves');
  return parts.join('; ');
}
/** What git calls a file with these words: the same for the same words, so two copies are compared without fetching either. */
export async function gitName(text: string) {
  const bytes = new TextEncoder().encode(text), head = new TextEncoder().encode(`blob ${bytes.length}\0`), whole = new Uint8Array(head.length + bytes.length);
  whole.set(head); whole.set(bytes, head.length);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', whole))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ---------- titles and names ----------
/** The ISBN in some words, without its dashes, if there is one. */
export const isbnOf = (words: string) => /(?<![\dX])(97[89]\d{10}|\d{9}[\dX])(?![\dX])/i.exec(words.replace(/(?<=\d)[-\s](?=[\dX])/gi, ''))?.[1].toUpperCase();
/** Whether an ISBN's last digit fits the others, as it does unless one was mistyped. */
export const isbnHolds = (isbn: string) => {
  const digits = [...isbn].map((digit) => (digit === 'X' ? 10 : Number(digit)));
  return isbn.length === 13 ? digits.reduce((sum, digit, i) => sum + digit * (i % 2 ? 3 : 1), 0) % 10 === 0 : digits.reduce((sum, digit, i) => sum + digit * (10 - i), 0) % 11 === 0;
};
/** An ISBN in both its forms, old (10) and new (13), to be found by either. */
export function isbnForms(isbn = '') {
  const plain = isbnOf(isbn);
  if (!plain) return [];
  const nine = plain.length === 10 ? plain.slice(0, 9) : plain.startsWith('978') ? plain.slice(3, 12) : '';
  if (!nine) return [plain];
  const old = [...'0123456789X'].find((digit) => isbnHolds(nine + digit))!, now = [...'0123456789'].find((digit) => isbnHolds('978' + nine + digit))!;
  return [nine + old, '978' + nine + now];
}
/** A title or name, folded for comparing: no accents or tashkeel, the alef, yaa and taa marbuta forms
 *  made one, lower case, punctuation as spaces. */
export function fold(text = '') {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').replace(/\u0640/g, '').replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
    .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
/** A book's main title: what comes before its subtitle. */
export const mainTitle = (title: string) => title.split(/\s*[:«(]|\s+[-–—]\s+/)[0].replace(/[.…\s]+$/, '').trim() || title;
/** The family name of a book's first author ("David Thomas and Andrew Hunt" → "thomas"). */
export const surnameOf = (author = '') => fold(author.split(/,|\band\b|&|\s\u0648\s/)[0]).split(' ').filter((word) => word.length > 1).pop() ?? '';
/** Catalogue titles, shelf-ready: no "(3rd Edition)" on the end, and proper apostrophes. */
export const tidyTitle = (title: string) => title.replace(/\s*[([](?:[^)\]]*\b(?:edition|ed\.)|revised|updated)[^)\]]*[)\]]\s*$/i, '').replace(/(\w)'(\w)/g, '$1’$2').trim();
/** Right-to-left titles (Arabic, Persian, Urdu, Hebrew…): their books have the spine on the right. */
export const isRightToLeft = (title: string) => /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(title);

type Named = { title: string; author?: string };
/**
 * Whether two books are the same one: the same title (whoever is said to have written it: names are spelt in
 * many ways), or the same but for a subtitle that only one of them gives, by the same person. "Dune" by Frank
 * Herbert and "Dune: The Butlerian Jihad" by Brian Herbert are two, and so are the books on C and C++.
 */
export function sameBook(one: Named, other: Named) {
  const words = (title: string) => fold(title.replaceAll('+', ' plus ').replaceAll('#', ' sharp '));
  const [a, b] = [one, other].map(({ title }) => ({ whole: words(title), main: words(mainTitle(title)) }));
  if (a.whole === b.whole) return true;
  if (a.main !== b.main || (a.whole !== a.main && b.whole !== b.main)) return false;
  // "F. Herbert" is Frank Herbert; Brian Herbert is not. (A family name alone, or nobody, could be either.)
  const [mine, theirs] = [one, other].map(({ author }) => namesIn(author));
  if (!mine.length || !theirs.length || [...mine, ...theirs].some(({ family }) => family === 'unknown')) return true;
  return mine.some((me) => theirs.some((them) => me.family === them.family && (!me.first || !them.first || me.first === them.first)));
}
/** Everybody who wrote a book: the family name, and the first letter of the first name. */
function namesIn(author = '') {
  return author.split(/;|&|\band\b|\s\u0648\s/).flatMap((part) => {
    const names = part.split(/[,\u060C]/).map(fold).filter(Boolean);
    // "Herbert, Frank" is one person; "David Thomas, Andrew Hunt" are two.
    if (names.length > 1 && !names[0].includes(' ')) return [{ family: names[0], first: names[1][0] }];
    return names.map((name) => ({ family: name.split(' ').pop()!, first: name.includes(' ') ? name[0] : '' }));
  });
}

// ---------- addresses ----------
// Arabic letters as Latin ones, for file names and web addresses (كتاب تجريبي → ktab-tjryby).
const ARABIC: Record<string, string> = { 'ا': 'a', 'أ': 'a', 'إ': 'i', 'آ': 'a', 'ء': '', 'ؤ': 'u', 'ئ': 'i', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'ة': 'a', 'و': 'w', 'ي': 'y', 'ى': 'a' };
/** Words as a web address: small Latin letters, numbers and dashes. */
export const addressOf = (words: string) => words
  .replace(/[\u0600-\u06FF]/g, (char) => ARABIC[char] ?? (/[\u0660-\u0669]/.test(char) ? String(char.charCodeAt(0) - 0x0660) : ''))
  .normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/**
 * The address of a new book: its main title; if another book has that, its whole title; if that one too, the
 * title and its author. Or the book that is there already, if it is this one.
 */
export function addressFor(book: Named & { isbn?: string }, there: (slug: string) => Named | undefined): { slug: string } | { already: string } {
  const names = [addressOf(mainTitle(book.title)), addressOf(book.title), addressOf(book.title + ' ' + surnameOf(book.author)), book.isbn ? 'isbn-' + book.isbn.toLowerCase() : ''].map((name) => name.slice(0, 80).replace(/-$/, '')).filter(isAddress);
  for (const slug of new Set(names)) {
    const other = there(slug);
    if (!other) return { slug };
    if (sameBook(other, book)) return { already: slug };
  }
  return { slug: '' };
}

// ---------- covers ----------
/** Covers are saved this tall at most: sharp on high-density screens when a book is drawn out. */
export const COVER_HEIGHT = 900;
/** An average colour (0 to 1 each), as a spine: lightness kept between 16% and 62%, the hue and saturation as found. */
export function spineColour(r: number, g: number, b: number) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let l = (max + min) / 2, h = 0;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  l = Math.min(0.62, Math.max(0.16, l));
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r1, g1, b1] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r1, g1, b1].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}
/** The pictures a book asks for, by name: its cover and its back. */
export const picturesOf = ({ cover, back }: Pick<BookRecord, 'cover' | 'back'>) => [cover, back].flatMap((path) => (path ? [path.slice('/covers/'.length)] : []));
/** Those there are of a book, asked for or not: <book>.webp, or <book>--<something>.webp (one given at the desk: a new picture is a new address). */
export const coversOf = (slug: string, names: Iterable<string>) => [...names].filter((name) => name.replace(/(?:--[a-z0-9]+)?\.(webp|png|jpe?g)$/i, '') === slug);
