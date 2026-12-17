import { isRtl, titleParts } from './books';
import type { Book } from './books';
import '@fontsource/aref-ruqaa/arabic-700.css';
import './book3d.css';

/**
 * One book, built in CSS 3D: a front cover (the real cover image), the spine with its title, the page
 * edges and the top. How it stands depends on where it is: spine out, face out, or lying in a pile.
 */
export function Book3D({ book }: { book: Book }) {
  return (
    <span className={isRtl(book) ? 'book3d is-rtl' : 'book3d'} aria-hidden="true">
      <span className="book3d-cover">
        {book.cover ? <img src={book.cover} alt="" loading="lazy" decoding="async" /> : <PlainCover book={book} />}
      </span>
      <span className="book3d-spine"><span dir="auto">{book.title}</span></span>
      <span className="book3d-pages" />
      <span className="book3d-top" />
      <span className="book3d-back" />
    </span>
  );
}


/** A cover for a book with no picture: a cloth binding with its title and author stamped on it. */
function PlainCover({ book }: { book: Book }) {
  const [title, subtitle] = titleParts(book.title);
  return (
    <span className="book3d-plain" dir={isRtl(book) ? 'rtl' : 'ltr'}>
      <span className="book3d-plain-title">{title}</span>
      {subtitle && <span className="book3d-plain-sub">{subtitle}</span>}
      <span className="book3d-plain-rule" />
      {book.author && book.author !== 'Unknown' && <span className="book3d-plain-author" dir="auto">{book.author}</span>}
    </span>
  );
}
