import { useState, type ReactNode } from 'react';
import type { Book } from '../../content/house';
import { byTitle, isbnForms, onShelf, surnameOf, type LibraryRoom } from '../../content/libraryModel';
import { spineOf } from '../library/books';
import { searcher } from '../search/search';
import { Handle, useReorder } from './Reorder';

/**
 * A shelf of the Library as a list: its books in the order they stand, each opening into its form. A book is
 * taken by its handle and put elsewhere (or moved with the arrow keys); a search or a category looks through
 * every shelf, and then nothing can be moved.
 */
export function BookRows({ books, room, shelf, setShelf, groups, open, setOpen, wrong, mark, move, sort, onAdd, onShelves, form }: {
  books: Book[]; room: LibraryRoom; shelf: string; setShelf: (id: string) => void; groups: string[];
  open: string | null; setOpen: (slug: string | null) => void; wrong: Map<string, string[]>; mark: (slug: string) => string | null;
  move: (slug: string, to: number) => void; sort: (how?: (a: Book, b: Book) => number) => void; onAdd: () => void; onShelves: () => void; form: ReactNode;
}) {
  const [words, setWords] = useState('');
  const [group, setGroup] = useState('');
  const looking = !!words.trim() || !!group;
  const some = group ? books.filter((book) => book.group === group) : books;
  const shown = words.trim() ? searcher(some.map((book) => ({ item: book, title: book.title, sub: book.author, other: [book.slug.replaceAll('-', ' '), ...isbnForms(book.isbn)].join(' ') })))(words).map(({ item }) => item) : group ? some : onShelf(shelf, books, room.order);
  const { list, handle } = useReorder(shown.length, (from, to) => move(shown[from].slug, to));
  return (
    <>
      <div className="room-line books-top">
        <button type="button" className="desk-main" onClick={onAdd}>Add a book</button>
        <input className="desk-find" type="search" value={words} onChange={(event) => setWords(event.target.value)} placeholder="Find a book on your shelves" aria-label="Find a book on your shelves" />
        <select className="desk-plain" aria-label="Category" value={group} onChange={(event) => setGroup(event.target.value)}>
          <option value="">Every category</option>
          {groups.map((name) => <option key={name}>{name}</option>)}
        </select>
      </div>
      {looking ? <p className="desk-hint" role="status">{shown.length === 1 ? 'One book' : shown.length + ' books'}, from every shelf.</p> : (
        <div className="room-line books-shelves">
          <div className="desk-filters" role="group" aria-label="Shelves">
            {room.shelves.map(({ id, button }) => <button key={id} type="button" aria-pressed={shelf === id} onClick={() => setShelf(id)}>{button} <span>{books.filter(({ status }) => status === id).length}</span></button>)}
          </div>
          <div className="room-line">
          {shown.length > 1 && (
            <select className="desk-plain" aria-label="Put the shelf in order" value="" onChange={(event) => sort(event.target.value === 'title' ? byTitle : event.target.value === 'author' ? (a, b) => surnameOf(a.author).localeCompare(surnameOf(b.author)) || byTitle(a, b) : (a, b) => (a.pages ?? Infinity) - (b.pages ?? Infinity) || byTitle(a, b))}>
              <option value="" disabled>{room.order[shelf] ? 'Order: your own' : 'Order: by title'}</option>
              <option value="title">By title</option><option value="author">By author</option><option value="pages">Shortest first</option>
            </select>
          )}
          <button type="button" className="desk-plain" onClick={onShelves}>Change the shelves</button>
          </div>
        </div>
      )}
      {!shown.length && <p className="desk-empty">{looking ? 'No such book on your shelves. Is it a new one? Add it.' : 'Nothing on this shelf yet.'}</p>}
      <ol ref={list} className="room-stops books-rows">
        {shown.map((book, at) => {
          const isOpen = open === book.slug, said = mark(book.slug);
          return (
            <li key={book.slug} className="room-card" data-open={isOpen || undefined}>
              <h2>
                {!looking && !open && shown.length > 1 && <Handle name={book.title} at={at} of={shown.length} {...handle(at)} />}
                <button type="button" className="books-one" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : book.slug)}>
                  <span className="books-thumb" style={{ background: spineOf(book) }}>{book.cover && <img src={book.cover} alt="" loading="lazy" decoding="async" />}</span>
                  <span className="books-name"><b dir="auto">{book.title || 'No title yet'}</b><small dir="auto">{book.author}</small></span>
                  {said && <em>{said}</em>}
                </button>
              </h2>
              {!isOpen && wrong.has(book.slug) && <p className="room-wrong">{wrong.get(book.slug)![0]}</p>}
              {isOpen && form}
            </li>
          );
        })}
      </ol>
    </>
  );
}
