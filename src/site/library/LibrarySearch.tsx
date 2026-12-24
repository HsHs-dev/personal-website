import { useMemo } from 'react';
import type { Book } from '../../content/house';
import { isbnForms } from '../../content/libraryModel';
import { isRtl, spineOf } from './books';
import { searcher } from '../search/search';
import { SearchDialog } from '../search/SearchDialog';

/**
 * Searching the Library (Ctrl K, ⌘K or /): every book by its title, author, category or ISBN, in English or
 * Arabic; Arabic titles can also be found by their Latin spelling (العصفورية as "asfwrya"). Enter draws
 * the book out on the shelf; Ctrl/⌘ Enter opens its page.
 */
export function LibrarySearch({ books, shelfOf, onChoose, onClose }: { books: Book[]; shelfOf: (book: Book) => string; onChoose: (book: Book) => void; onClose: () => void }) {
  const search = useMemo(() => searcher(books.map((book) => ({ item: book, title: book.title, sub: book.author, other: book.group + ' ' + [book.slug.replace(/-/g, ' '), ...isbnForms(book.isbn)].join(' ') }))), [books]);
  return (
    <SearchDialog
      label="Search the library"
      listLabel="Books"
      placeholder="Search books, authors, categories…"
      run={search}
      total={books.length}
      keyOf={(book) => book.slug}
      href={(book) => '/library/' + book.slug}
      onChoose={onChoose}
      onClose={onClose}
      enterSays="to draw it out"
      row={(book) => ({
        thumb: <span className="site-search-book" style={{ background: spineOf(book) }}>{book.cover && <img src={book.cover} alt="" loading="lazy" decoding="async" />}</span>,
        title: book.title,
        sub: book.author,
        side: shelfOf(book),
        rtl: isRtl(book),
      })}
    />
  );
}
