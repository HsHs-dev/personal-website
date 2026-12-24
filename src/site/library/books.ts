import type { Book } from '../../content/house';
import { isRightToLeft } from '../../content/libraryModel';

// Spines for books without a colour of their own: cloth and leather tones, picked from the title.
const cloth = ['#6d2f2a', '#2f4a5c', '#3f5b3a', '#7b5d2c', '#4b3a5c', '#8a4b2b', '#2d3b36', '#5c1a1f'];
export function spineOf(book: Pick<Book, 'slug' | 'title' | 'spine' | 'pages'>) {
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
export const thickness = (book: Pick<Book, 'slug' | 'title' | 'spine' | 'pages'>) => Math.round(Math.min(44, Math.max(15, (book.pages ?? 300) * 0.07)));
/** Right-to-left books (an Arabic, Persian, Urdu or Hebrew title): bound with the spine on the right. */
export const isRtl = (book: Pick<Book, 'slug' | 'title' | 'spine' | 'pages'>) => isRightToLeft(book.title);
/** A title and its subtitle ("The Art of Learning: An Inner Journey" → both parts). */
export function titleParts(title: string): [string, string?] {
  const at = title.search(/[:：]\s/);
  return at > 0 ? [title.slice(0, at).trim(), title.slice(at + 1).trim()] : [title];
}
/** Whether this is a Mac (or iPhone, iPad): its shortcuts use ⌘, not Ctrl. */
export const mac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
