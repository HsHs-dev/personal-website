import { useState } from 'react';
import { barcode, barsPath } from './barcode';
import { isRtl, titleParts } from './books';
import type { Book } from '../../content/house';
import '@fontsource/aref-ruqaa/arabic-700.css';
import './book3d.css';

/**
 * One book, built in CSS 3D: a front cover (the real cover image), the spine with its title, the page
 * edges and the top. How it stands depends on where it is: spine out, face out, or lying in a pile.
 * On a shelf, where only its spine is seen, the picture waits until the book is `near` (about to come out)
 * or the pointer reaches it; from then on it stays. Until it has arrived, the book has a plain cover.
 */
export function Book3D({ book, near }: { book: Book; near: boolean }) {
  const [pictured, setPictured] = useState(near);
  if (near && !pictured) setPictured(true);
  return (
    <span className={isRtl(book) ? 'book3d is-rtl' : 'book3d'} aria-hidden="true" onPointerEnter={() => setPictured(true)}>
      <span className="book3d-cover">
        {(pictured || !book.cover) && <PlainCover book={book} />}
        {pictured && book.cover && <img src={book.cover} alt="" decoding="async" />}
      </span>
      <span className="book3d-spine"><span dir="auto">{book.title}</span></span>
      <span className="book3d-pages" />
      <span className="book3d-top" />
      <span className="book3d-back">{pictured && (book.back ? <img src={book.back} alt="" decoding="async" /> : <PlainBack book={book} />)}</span>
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

/** A back for a book with no picture of it: the same cloth, my line about the book, and its barcode. */
function PlainBack({ book }: { book: Book }) {
  const code = barcode(book.isbn);
  return (
    <span className="book3d-plain is-back" dir={isRtl(book) ? 'rtl' : 'ltr'}>
      {book.notes ? <span className="book3d-plain-notes" dir="auto">“{book.notes}”</span> : <span className="book3d-plain-sub">{titleParts(book.title)[0]}</span>}
      <span className="book3d-plain-foot">
        <span>{book.group}</span>
        {code && <svg viewBox="-9 -4 113 52" role="presentation"><rect x="-9" y="-4" width="113" height="52" fill="#fffdf6" /><path d={barsPath(code.bars, 36)} fill="#1b1712" /><text x="47.5" y="45" textAnchor="middle" fontSize="8" letterSpacing="0.6" fill="#1b1712">{code.number}</text></svg>}
      </span>
    </span>
  );
}
