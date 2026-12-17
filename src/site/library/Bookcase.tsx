import { books } from '../../content/house';
import { Book3D } from './Book3D';
import { bookStyle, shelves, statusOf } from './books';
import './bookcase.css';

/**
 * The Library's bookcase: three shelves, each with its brass plate. What is being read stands face out,
 * a ribbon marking the place; what has been read stands spine out in a row; what is waiting lies in a
 * pile. Pointing at a book draws it out a little and turns it; following it opens its page.
 */
export function Bookcase() {
  return (
    <div className="bookcase">
      {shelves.map(({ status, plate, empty }) => {
        const shelf = books.filter((book) => statusOf(book) === status);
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
