import type { CSSProperties } from 'react';
import { books } from '../../content/house';
import type { BookStatus } from '../../content/house';
import './bookcase.css';

type Book = (typeof books)[number];

const shelves: { status: BookStatus; plate: string; empty: string }[] = [
  { status: 'reading', plate: 'Reading now', empty: 'Nothing open right now.' },
  { status: 'read', plate: 'Read', empty: 'Nothing finished yet.' },
  { status: 'want', plate: 'Want to read', empty: 'The pile is empty, for once.' },
];

// Spines for books without a colour of their own: cloth and leather tones, picked from the title.
const cloth = ['#6d2f2a', '#2f4a5c', '#3f5b3a', '#7b5d2c', '#4b3a5c', '#8a4b2b', '#2d3b36', '#5c1a1f'];
function spineOf(book: Book) {
  if (book.spine) return book.spine;
  let hash = 0;
  for (const char of book.slug) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return cloth[hash % cloth.length];
}
/** Light or dark lettering, whichever reads on the spine. */
function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const luminance = 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  return luminance > 140 ? '#22160c' : '#f6ead4';
}
/** A spine as thick as the book: about a millimetre per dozen pages, within what looks right on a shelf. */
const thickness = (book: Book) => Math.round(Math.min(44, Math.max(15, (book.pages ?? 300) * 0.07)));

/**
 * One book, built in CSS 3D: a front cover (the real cover image), the spine with its title, the page
 * edges and the top. How it stands depends on its shelf: spine out, face out, or lying in a pile.
 */
/** A book's own measurements and colours, as CSS variables for the book and the space it takes on the shelf. */
function bookStyle(book: Book, index: number, shelf: Book[]) {
  const spine = spineOf(book);
  // In the pile, how thick the books lying on top of this one are (where its paper slip must go).
  const above = shelf.slice(index + 1).reduce((sum, other) => sum + thickness(other), 0);
  return { '--t': `${thickness(book)}px`, '--spine': spine, '--ink': inkOn(spine), '--i': index, '--above': `${above}px` } as CSSProperties;
}

function Book3D({ book }: { book: Book }) {
  return (
    <span className="book3d" aria-hidden="true">
      <span className="book3d-cover">
        {book.cover ? <img src={book.cover} alt="" loading="lazy" decoding="async" /> : <span className="book3d-plain" dir="auto">{book.title}</span>}
      </span>
      <span className="book3d-spine"><span dir="auto">{book.title}</span></span>
      <span className="book3d-pages" />
      <span className="book3d-top" />
      <span className="book3d-back" />
    </span>
  );
}

/**
 * The Library's bookcase: three shelves, each with its brass plate. What is being read stands face out,
 * a ribbon marking the place; what has been read stands spine out in a row; what is waiting lies in a
 * pile. Pointing at a book draws it out a little and turns it; following it opens its page.
 */
export function Bookcase() {
  return (
    <div className="bookcase">
      {shelves.map(({ status, plate, empty }) => {
        const shelf = books.filter((book) => (book.status ?? 'read') === status);
        return (
          <section key={status} className="bookcase-shelf" data-shelf={status} aria-labelledby={`shelf-${status}`}>
            <h2 id={`shelf-${status}`} className="bookcase-plate">
              <span className="bookcase-screw" aria-hidden="true" />
              {plate}
              <span className="bookcase-count">{shelf.length}</span>
              <span className="bookcase-screw" aria-hidden="true" />
            </h2>
            <div className="bookcase-cubby">
              <span className="bookcase-board" aria-hidden="true" />
              {shelf.length ? (
                <ul className="bookcase-row">
                  {shelf.map((book, index) => (
                    <li key={book.slug} style={bookStyle(book, index, shelf)}>
                      <a className="bookcase-book" href={'/library/' + book.slug}>
                        <Book3D book={book} />
                        <span className="bookcase-tag">
                          <strong dir="auto">{book.title}</strong>
                          <small dir="auto">{book.author}</small>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="bookcase-empty">{empty}</p>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
