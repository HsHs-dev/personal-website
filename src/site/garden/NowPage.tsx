import { useState } from 'react';
import { books as shelves, garden as here, type Book } from '../../content/house';
import { lettersOf, longDate, type Garden } from '../../content/gardenModel';
import { parseMarkdown } from '../../content/markdown';
import { Markdown } from '../Markdown';
import { BackSign } from './Plants';
import './garden.css';

/** "2026-12-25" as "December 2026". */
const monthOf = (date: string) => new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/**
 * What I'm doing these days, as I'd tell a friend after a year: a page that is rewritten now and then, not added to
 * (content/garden.json, `now.letters`). What the Now card says stands beside it, and what I wrote before is kept.
 */
export function NowPage({ garden = here, books = shelves }: { garden?: Garden; books?: Book[] }) {
  const { room: { title, now } } = garden, letters = lettersOf(now), [chosen, setChosen] = useState<string | null>(null);
  const letter = letters.find(({ date }) => date === chosen) ?? letters[0], old = letter !== letters[0];
  const reading = books.filter((book) => book.status === now.reading).slice(0, 2);
  if (!letter) return null;
  return (
    <article className="garden garden-note garden-now-page">
      <p className="garden-back"><BackSign>{title}</BackSign></p>
      <header className="garden-note-head">
        <h1 tabIndex={-1}>{old ? 'Then' : 'Now'}</h1>
        <p className="garden-dates" aria-live="polite"><span>Written <time dateTime={letter.date}>{longDate(letter.date)}</time></span>{now.place && !old && <span dir="auto">{now.place}</span>}{old && <button type="button" onClick={() => setChosen(null)}>Back to now</button>}</p>
      </header>
      <div className="garden-note-body">
        <div className="garden-note-text">
          {now.about && !old && <aside className="garden-sure" aria-label="What this page is"><p className="garden-hand">What this page is</p><p dir="auto">{now.about}</p></aside>}
          <Markdown blocks={parseMarkdown(letter.text)} links={{ resolve: garden.resolve }} className="garden-prose" />
        </div>
        <aside className="garden-note-side" aria-label="Beside it">
          {!old && now.items.length > 0 && (
            <section>
              <p className="garden-side-title">At a glance</p>
              <dl className="garden-glance">{now.items.map(({ label, text }, i) => <div key={i}><dt dir="auto">{label}</dt><dd dir="auto">{text}</dd></div>)}</dl>
            </section>
          )}
          {!old && reading.length > 0 && (
            <section>
              <p className="garden-side-title">Reading</p>
              <ul className="garden-glance">{reading.map((book) => <li key={book.slug}><a href={'/library/' + book.slug} dir="auto" className={/[\u0600-\u06FF]/.test(book.title) ? 'is-arabic' : undefined}>{book.title}</a></li>)}</ul>
            </section>
          )}
          {!old && <p className="garden-now-more"><a href="/uses">What’s on my desk</a></p>}
          {letters.length > 1 && (
            <section aria-label="Before this">
              <p className="garden-side-title">Before this</p>
              <ol className="garden-growth">{letters.map((one, i) => <li key={one.date} className={one === letter ? 'is-latest' : undefined}><button type="button" aria-pressed={one === letter} aria-label={longDate(one.date)} onClick={() => { setChosen(one.date); window.scrollTo({ top: 0 }); }}>{i === 0 ? 'Now' : monthOf(one.date)}</button></li>)}</ol>
            </section>
          )}
        </aside>
      </div>
    </article>
  );
}
