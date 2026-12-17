import type { CSSProperties } from 'react';
import { books } from '../../content/house';
import type { BookStatus } from '../../content/house';

export type Book = (typeof books)[number];

/** The Library's shelves, in the order they are shown: what is open now, what is done, what waits. */
export const shelves: { status: BookStatus; plate: string; empty: string; label: string }[] = [
  { status: 'reading', plate: 'Reading now', empty: 'Nothing open right now.', label: 'Reading it now' },
  { status: 'read', plate: 'Read', empty: 'Nothing finished yet.', label: 'Read' },
  { status: 'want', plate: 'Want to read', empty: 'The pile is empty, for once.', label: 'Want to read' },
];
export const statusOf = (book: Book): BookStatus => book.status ?? 'read';
/** Every book, shelf by shelf. */
export const shelved = shelves.flatMap(({ status }) => books.filter((book) => statusOf(book) === status));

// Spines for books without a colour of their own: cloth and leather tones, picked from the title.
const cloth = ['#6d2f2a', '#2f4a5c', '#3f5b3a', '#7b5d2c', '#4b3a5c', '#8a4b2b', '#2d3b36', '#5c1a1f'];
export function spineOf(book: Book) {
  if (book.spine) return book.spine;
  let hash = 0;
  for (const char of book.slug) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return cloth[hash % cloth.length];
}
/** Light or dark lettering, whichever reads on the spine. */
export function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const luminance = 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  return luminance > 140 ? '#22160c' : '#f6ead4';
}
/** A spine as thick as the book: about a millimetre per dozen pages, within what looks right on a shelf. */
export const thickness = (book: Book) => Math.round(Math.min(44, Math.max(15, (book.pages ?? 300) * 0.07)));

/** A book's own measurements and colours, as CSS variables for the book and the space it takes on the shelf. */
export function bookStyle(book: Book, index: number, shelf: Book[]) {
  const spine = spineOf(book);
  // In the pile, how thick the books lying on top of this one are (where its paper slip must go).
  const above = shelf.slice(index + 1).reduce((sum, other) => sum + thickness(other), 0);
  return { '--t': `${thickness(book)}px`, '--spine': spine, '--ink': inkOn(spine), '--i': index, '--above': `${above}px` } as CSSProperties;
}
