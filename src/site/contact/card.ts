import { findStamp } from './stamps';

/** A letter from the contact page: what may be in it, checked the same way on the page and on the server. */
export interface Card { message: string; name: string; email: string; /** The stamp's id (stamps.json), or nothing. */ stamp: string }

export const MAX_MESSAGE = 2000, MAX_NAME = 60, MAX_EMAIL = 254;

/** One line of plain text: no line breaks or control characters (they have no place in a subject line). */
const line = (value: unknown, max: number) => (typeof value === 'string' ? value.replace(/[\p{Cc}\p{Cf}]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');

export function checkCard(raw: Partial<Record<keyof Card, unknown>>): { card: Card | null; problems: Partial<Record<keyof Card, string>> } {
  const problems: Partial<Record<keyof Card, string>> = {};
  // Line breaks stay; other control characters go.
  const message = typeof raw.message === 'string' ? raw.message.replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n\t]/gu, '').trim() : '';
  const name = line(raw.name, MAX_NAME), email = line(raw.email, MAX_EMAIL + 1);
  if (!message) problems.message = 'The letter is still empty';
  else if (message.length > MAX_MESSAGE) problems.message = `That’s more than one letter can hold (${MAX_MESSAGE} characters)`;
  if (!name) problems.name = 'Tell me who it’s from';
  // Only what is surely a slip: anything stricter turns away real addresses.
  if (email && (email.length > MAX_EMAIL || !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;".]{2,}$/.test(email))) problems.email = 'That address looks unfinished';
  const stamp = typeof raw.stamp === 'string' && findStamp(raw.stamp) ? raw.stamp : '';
  return { card: Object.keys(problems).length ? null : { message, name, email, stamp }, problems };
}
