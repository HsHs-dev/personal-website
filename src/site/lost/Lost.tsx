import { useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';
import { entries } from '../../content/house';
import './lost.css';

const noChange = () => () => {};

/** How many single-letter edits turn one word into another. */
function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const kept = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = kept;
    }
  }
  return row[b.length];
}

/** The address as it reads; one that is no proper text (a stray %) as it was typed. */
function readable(path: string) {
  try { return decodeURIComponent(path); } catch { return path; }
}

/**
 * The pages someone most likely meant: those whose address is a few letters away from the one they
 * typed (a slipped letter, an old name), the closest first; or, failing that, pages whose address
 * holds the last word they typed.
 */
function suggestions(path: string) {
  const asked = readable(path).toLowerCase().replace(/\/+$/, '');
  if (!asked || asked === '/404') return [];
  const last = asked.split('/').pop() ?? '';
  const scored = entries
    .map((entry) => {
      const whole = distance(asked, entry.path) / Math.max(asked.length, entry.path.length);
      const tail = distance(last, entry.path.split('/').pop() ?? '') / Math.max(last.length, 1);
      return { entry, score: Math.min(whole, tail) };
    })
    .filter(({ score }) => score <= 0.4)
    .sort((a, b) => a.score - b.score);
  if (scored.length) return scored.slice(0, 3).map(({ entry }) => entry);
  return last.length > 2 ? entries.filter((entry) => entry.path.includes(last)).slice(0, 3) : [];
}

const doors = [
  { id: 'about', name: 'About', colour: '#bd825f' },
  { id: 'work', name: 'Work', colour: '#42494a' },
  { id: 'library', name: 'Library', colour: '#6c4f30' },
  { id: 'garden', name: 'Garden', colour: '#254344' },
];

/**
 * The 404 page: a stretch of the hall's wall where someone has drawn a door in chalk, with a brass 404
 * on it. It says which address was knocked on, offers the pages that were probably meant, and the four
 * real doors (and the hall) to go back through.
 */
export function Lost() {
  // The address is only known in the browser (the page itself is the same file for every address).
  const path = useSyncExternalStore(noChange, () => location.pathname, () => '');
  const meant = suggestions(path);
  return (
    <div className="lost">
      <div className="lost-door" aria-hidden="true">
        <svg viewBox="0 0 220 340" className="lost-chalk-door">
          <path d="M14 334 L12 24 Q12 10 26 9 L192 7 Q207 7 207 22 L209 333" />
          <path d="M34 312 L33 46 Q34 32 48 31 L172 30 Q186 31 186 45 L187 312" className="is-faint" />
          <circle cx="168" cy="186" r="7" />
          <path d="M0 336 Q110 330 220 337" className="is-floor" />
        </svg>
        <span className="lost-plaque">404</span>
      </div>

      <div className="lost-words">
        <p className="lost-chalk">No room here.</p>
        <h1 tabIndex={-1}>This door was never built</h1>
        <p className="lost-lead">
          {path && path !== '/404' ? <>You knocked on <code dir="ltr">{readable(path)}</code>, but nothing’s behind it. </> : 'Nothing’s behind this one. '}
          The link may be old, or a letter slipped.
        </p>

        {meant.length > 0 && (
          <section className="lost-meant" aria-labelledby="lost-meant">
            <h2 id="lost-meant">Perhaps you meant</h2>
            <ul>
              {meant.map((entry) => (
                <li key={entry.path}>
                  <a href={entry.path}>
                    <span className="lost-meant-kind">{entry.type}</span>
                    <span className="lost-meant-title" dir="auto">{entry.title}</span>
                    <span className="lost-meant-path" dir="ltr">{entry.path}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        <nav className="lost-doors" aria-label="The rooms">
          <p>Or take a real door:</p>
          <ul>
            {doors.map((door) => (
              <li key={door.id}>
                <a href={'/' + door.id} style={{ '--door': door.colour } as CSSProperties} data-press="hi75-soft">
                  <span className="lost-mini-door" aria-hidden="true" />
                  {door.name}
                </a>
              </li>
            ))}
          </ul>
          <a className="lost-hall" href="/" data-press="hi75-soft">← Back to the hall</a>
        </nav>
      </div>
    </div>
  );
}
