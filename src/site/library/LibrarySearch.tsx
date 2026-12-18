import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { isRtl, mac, shelved, shelves, spineOf, statusOf } from './books';
import type { Book } from './books';
import './search.css';

/**
 * Searching the Library (Ctrl K, ⌘K or /): every book by its title, author or group, in English or
 * Arabic, forgiving of accents, tashkeel and the different forms of alef, yaa and taa marbuta. Arabic
 * titles can also be found by their Latin spelling (العصفورية as "asfwrya"). The arrow keys move through
 * the results; Enter draws the book out on the shelf; Ctrl/⌘ Enter opens its page.
 */

/** One character, folded for matching: no accents or tashkeel, one form per Arabic letter, lower case. */
function foldChar(char: string) {
  const plain = char
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/\u0640/g, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .toLowerCase();
  return plain.replace(/[^\p{L}\p{N}]/gu, ' ');
}
/** A text folded, with where each folded character came from in the original (to highlight matches). */
function folded(text: string) {
  let out = '';
  const from: number[] = [];
  Array.from(text).reduce((at, char) => {
    for (const f of foldChar(char)) { out += f; from.push(at); }
    return at + char.length;
  }, 0);
  return { text: out, from };
}
const fold = (text: string) => folded(text).text.replace(/\s+/g, ' ').trim();

type Field = { text: string; from: number[]; original: string };
type Hit = { book: Book; score: number; title: [number, number][]; author: [number, number][] };

function field(original: string): Field {
  return { ...folded(original), original };
}
/** Where a word of the query is in a field: at the start (best), at the start of a word, or anywhere. */
function find(token: string, f: Field): { at: number; rank: number } | undefined {
  const at = f.text.indexOf(token);
  if (at < 0) return undefined;
  if (at === 0) return { at, rank: 3 };
  const word = f.text.search(new RegExp('(?:^|\\s)' + token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  return word >= 0 ? { at: word === 0 ? 0 : word + 1, rank: 2 } : { at, rank: 1 };
}
const span = (f: Field, at: number, length: number): [number, number] => {
  const start = f.from[at];
  const last = f.from[at + length - 1];
  return [start, last + Array.from(f.original.slice(last))[0].length];
};

const index = shelved.map((book) => ({
  book,
  title: field(book.title),
  author: field(book.author),
  other: fold(book.group + ' ' + book.slug.replace(/-/g, ' ')),
}));

function search(query: string): Hit[] {
  const tokens = fold(query).split(' ').filter(Boolean);
  if (!tokens.length) return index.map(({ book }) => ({ book, score: 0, title: [], author: [] }));
  const hits: Hit[] = [];
  for (const entry of index) {
    let score = 0;
    const title: [number, number][] = [], author: [number, number][] = [];
    let all = true;
    for (const token of tokens) {
      const inTitle = find(token, entry.title);
      if (inTitle) { score += 20 * inTitle.rank + (inTitle.at === 0 ? 20 : 0); title.push(span(entry.title, inTitle.at, token.length)); continue; }
      const inAuthor = find(token, entry.author);
      if (inAuthor) { score += 8 * inAuthor.rank; author.push(span(entry.author, inAuthor.at, token.length)); continue; }
      if (entry.other.includes(token)) { score += 4; continue; }
      all = false;
      break;
    }
    if (!all) continue;
    // The whole query as written: as the title's beginning, or a phrase in it, ranks above scattered
    // words; and the more of the title it covers, the better ("The Art of Learning" for "art of learning").
    const whole = tokens.join(' '), name = fold(entry.book.title);
    if (name.startsWith(whole)) score += 60;
    else if (name.includes(whole)) score += 30;
    score += Math.round(40 * Math.min(1, whole.length / name.length));
    hits.push({ book: entry.book, score, title, author });
  }
  // Best first; equal ones in shelf order (the sort is stable).
  return hits.sort((a, b) => b.score - a.score);
}

/** A text with its matched parts marked. */
function Marked({ text, ranges }: { text: string; ranges: [number, number][] }) {
  if (!ranges.length) return <>{text}</>;
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const parts: ReactNode[] = [];
  let at = 0;
  for (const [start, end] of sorted) {
    if (start < at) continue;
    parts.push(text.slice(at, start), <mark key={start}>{text.slice(start, end)}</mark>);
    at = end;
  }
  parts.push(text.slice(at));
  return <>{parts}</>;
}

const shelfOf = (book: Book) => shelves.find((shelf) => shelf.status === statusOf(book))!.label;

export function LibrarySearch({ onChoose, onClose }: { onChoose: (book: Book) => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const hits = useMemo(() => search(query), [query]);
  const chosen = Math.min(active, Math.max(0, hits.length - 1));

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    input.current?.focus();
    return () => opener?.focus?.({ preventScroll: true });
  }, []);
  // The chosen result stays in view as the arrow keys move.
  useEffect(() => {
    list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [chosen, hits]);

  const open = (book: Book, page: boolean) => {
    if (page) window.location.assign('/library/' + book.slug);
    else onChoose(book);
  };
  const onKey = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step) {
      event.preventDefault();
      if (hits.length) setActive((chosen + step + hits.length) % hits.length);
    } else if (event.key === 'Enter' && hits[chosen]) {
      event.preventDefault();
      open(hits[chosen].book, event.ctrlKey || event.metaKey);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    } else if (event.key === 'Tab') {
      // Focus stays in the search while it is open.
      event.preventDefault();
    }
  };

  return (
    <div className="library-search" onPointerDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="library-search-box" role="dialog" aria-modal="true" aria-label="Search the library" onKeyDown={onKey}>
        <div className="library-search-field">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
          <input
            ref={input}
            type="search"
            dir="auto"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setActive(0); }}
            placeholder="Search books, authors, groups…"
            role="combobox"
            aria-expanded="true"
            aria-controls={id}
            aria-activedescendant={hits[chosen] ? id + '-' + chosen : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd onClick={onClose}>Esc</kbd>
        </div>
        <ul className="library-search-results" id={id} ref={list} role="listbox" aria-label="Books">
          {hits.map(({ book, title, author }, k) => (
            <li
              key={book.slug}
              id={id + '-' + k}
              role="option"
              aria-selected={k === chosen}
              onPointerMove={() => { if (k !== chosen) setActive(k); }}
              onClick={(event) => open(book, event.ctrlKey || event.metaKey)}
            >
              <span className="library-search-cover" style={{ background: spineOf(book) }}>
                {book.cover && <img src={book.cover} alt="" loading="lazy" decoding="async" />}
              </span>
              <span className="library-search-text">
                <span className={'library-search-title' + (isRtl(book) ? ' is-rtl' : '')} dir="auto"><Marked text={book.title} ranges={title} /></span>
                <span className="library-search-author" dir="auto"><Marked text={book.author} ranges={author} /></span>
              </span>
              <span className="library-search-shelf">{shelfOf(book)}</span>
            </li>
          ))}
        </ul>
        {!hits.length && <p className="library-search-empty" dir="auto">No book matches “{query}”.</p>}
        <p className="library-search-help" aria-hidden="true">
          <span><kbd>↑</kbd><kbd>↓</kbd> to move</span>
          <span><kbd>Enter</kbd> to draw it out</span>
          <span><kbd>{mac() ? '⌘' : 'Ctrl'}</kbd><kbd>Enter</kbd> to open its page</span>
          <span className="library-search-count">{hits.length} of {shelved.length}</span>
        </p>
      </div>
    </div>
  );
}
