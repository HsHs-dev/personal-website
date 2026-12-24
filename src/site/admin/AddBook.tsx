import { useEffect, useRef, useState } from 'react';
import type { Book } from '../../content/house';
import { isbnHolds, isbnOf, sameBook, type Shelf } from '../../content/libraryModel';
import { coverAt } from './covers';
import { ask } from './desk';

/** A book as a catalogue knows it (server/catalogue.ts). */
export type Found = { title: string; author: string; pages?: number; year?: number; isbn?: string; covers: string[] };

/** A name or an ISBN goes in; the books it could be come out, and one of them goes on the shelf. */
export function AddBook({ books, shelves, shelf, groups, add, show, onSignedOut, onClose }: { books: Book[]; shelves: Shelf[]; shelf: string; groups: string[]; add: (book: Found, shelf: string, group: string) => void; show: (slug: string) => void; onSignedOut: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [words, setWords] = useState('');
  const [to, setTo] = useState(shelf);
  const [group, setGroup] = useState('General');
  const [answer, setAnswer] = useState<{ words: string; books: Found[]; silent: string[]; asleep: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const asked = words.trim(), waiting = asked.length > 1 && answer?.words !== asked && !error;
  useEffect(() => { dialog.current?.showModal(); }, []);
  // Asked once the typing rests. An answer to what is no longer the question is let go.
  useEffect(() => {
    if (asked.length < 2) return;
    let here = true;
    const rest = window.setTimeout(() => {
      ask<{ books: Found[]; silent: string[]; asleep: boolean }>('rooms/library/find?q=' + encodeURIComponent(asked)).then((found) => { if (here) setAnswer({ words: asked, ...found }); }, (e: Error & { status?: number }) => { if (!here) return; if (e.status === 401) onSignedOut(); else setError(e.message); });
    }, 500);
    return () => { here = false; clearTimeout(rest); };
  }, [asked, onSignedOut]);
  const isbn = isbnOf(asked), silent = answer?.silent.join(' and ');
  const none = (isbn && !isbnHolds(isbn) ? 'That ISBN has a slip in it: its last digit doesn’t fit the others.' : isbn ? 'No catalogue knows that number. E-books often have one of their own: try the book’s name.' : 'No catalogue knows that one. Try fewer words, or add it by hand.') + (silent ? ` (${silent} didn’t answer.)` : '');
  const found = asked.length > 1 ? answer?.books ?? [] : [];
  return (
    <dialog ref={dialog} className="draw" aria-label="Add a book" onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="draw-in room-card">
        <header><h2>Add a book</h2><button type="button" className="desk-plain" onClick={() => dialog.current?.close()}>Close</button></header>
        <input className="desk-find" type="search" dir="auto" value={words} onChange={(event) => { setWords(event.target.value); setError(null); }} placeholder="Its name, or its ISBN" aria-label="The book’s name or ISBN" autoFocus />
        <div className="room-line">
          <label className="room-label">Onto the shelf<select value={to} onChange={(event) => setTo(event.target.value)}>{shelves.map(({ id, button }) => <option key={id} value={id}>{button}</option>)}</select></label>
          <label className="room-label">Category<select value={group} onChange={(event) => setGroup(event.target.value)}>{[...new Set(['General', ...groups])].map((name) => <option key={name}>{name}</option>)}</select></label>
        </div>
        <p className="desk-hint" role="status">
          {error ?? (asked.length < 2 ? 'In English or Arabic. The author’s name beside it helps with a common title.' : waiting ? 'Asking the catalogues…' : answer?.asleep ? 'None of the catalogues is answering right now. Add it by hand, and look for its cover later.' : found.length ? 'Which one is it?' : none)}
        </p>
        {found.length > 0 && (
          <ol className="books-found" data-waiting={waiting || undefined}>
            {found.map((book, i) => {
              const mine = books.find((other) => sameBook(other, book));
              return (
                <li key={book.title + i}>
                  <button type="button" onClick={() => (mine ? show(mine.slug) : add(book, to, group))}>
                    <span className="books-thumb">{book.covers[0] && <img src={coverAt(book.covers[0])} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}</span>
                    <span className="books-name"><b dir="auto">{book.title}</b><small dir="auto">{book.author || 'Author unknown'}</small><small>{[book.pages && book.pages + ' pages', book.year].filter(Boolean).join(', ')}</small></span>
                    <em>{mine ? 'On your shelves: open it' : 'Add'}</em>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
        {asked.length > 1 && !waiting && <button type="button" className="desk-plain" onClick={() => add({ title: isbnOf(asked) ? '' : asked, isbn: isbnOf(asked), author: '', covers: [] }, to, group)}>Add it by hand</button>}
      </div>
    </dialog>
  );
}
