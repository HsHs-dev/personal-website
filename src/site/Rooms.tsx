import { useEffect } from 'react';
import { langOf } from '../content/me';
import { Reflection } from './library/Reflection';
import { left } from './library/left';
import { LibraryShelf } from './library/LibraryShelf';
import { garden, libraryRoom, type Book as BookItem } from '../content/house';
import type { Shelf } from '../content/libraryModel';

export function Library() {
  return <LibraryShelf />;
}

export function Book({ book, shelves = libraryRoom.shelves }: { book: BookItem; shelves?: Shelf[] }) {
  const shelf = shelves.find(({ id }) => id === book.status)!;
  // The way back to the Library leads to this book.
  useEffect(() => left.on(book.slug), [book.slug]);
  return (
    <article className="page-column prose book-detail">
      {book.cover && <img className="book-detail-cover" src={book.cover} alt={`${book.title} cover`} width={200} height={300} />}
      <div>
        <h1 tabIndex={-1} dir="auto" lang={langOf(book.title)}>{book.title}</h1>
        <p className="lead" dir="auto" lang={langOf(book.author)}>{book.author}</p>
        <p className="book-shelf">{shelf.label === shelf.button ? `On the ${shelf.button} shelf` : shelf.label}</p>
        {book.notes && <section><h2>Reading notes</h2><p dir="auto">{book.notes}</p></section>}
        {book.reflection && <Reflection text={book.reflection} />}
        {(garden.bookMentions.get(book.slug) ?? []).length > 0 && (
          <section className="book-mentions">
            <h2>In the garden</h2>
            <ul>{garden.bookMentions.get(book.slug)!.map((mention) => <li key={mention.slug}><a href={'/garden/' + mention.slug} dir="auto">{mention.title}</a></li>)}</ul>
          </section>
        )}
        <p><a href="/library">Back to the library</a></p>
      </div>
    </article>
  );
}

