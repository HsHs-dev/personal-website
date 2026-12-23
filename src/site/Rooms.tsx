import { langOf } from '../content/me';
import { Reflection } from './library/Reflection';
import { LibraryShelf } from './library/LibraryShelf';
import { books, garden } from '../content/house';

export function Library() {
  return <LibraryShelf />;
}

export function Book({ book }: { book: typeof books[number] }) {
  return (
    <article className="page-column prose book-detail">
      {book.cover && <img className="book-detail-cover" src={book.cover} alt={`${book.title} cover`} width={200} height={300} />}
      <div>
        <h1 tabIndex={-1} dir="auto" lang={langOf(book.title)}>{book.title}</h1>
        <p className="lead" dir="auto" lang={langOf(book.author)}>{book.author}</p>
        <p className="book-shelf">{{ read: 'On the Read shelf', reading: 'Reading it now', want: 'On the Might read pile' }[book.status ?? 'read']}</p>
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

