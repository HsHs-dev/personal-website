import { useLayoutEffect, useRef, useState } from 'react';
import { AboutScene } from '../design-preview/Scenes';
const pages = [
  ['Notebook', 'About me', 'I’m Hassan. I study medicine and computer science.'],
  ['Working desk', 'At my desk', 'My projects range from browser games to a web server written in x86-64 assembly.'],
  ['Bookshelf', 'On my shelf', 'My shelf includes novels by Dostoevsky and books on creative work by Austin Kleon and Cal Newport.'],
];
export function Notebook({ turn }: { turn: () => void }) {
  const [page, setPage] = useState(0),
    [open, setOpen] = useState(false);
  const cover = useRef<HTMLButtonElement>(null),
    heading = useRef<HTMLHeadingElement>(null);
  const touched = useRef(false);
  useLayoutEffect(() => {
    if (touched.current) (open ? heading.current : cover.current)?.focus({ preventScroll: true });
  }, [open, page]);
  function choose(i: number) {
    touched.current = true;
    turn();
    setPage(i);
    setOpen(true);
  }
  return (
    <>
      <section className="notebook-intro">
        <div>
          <h1 tabIndex={-1}>About Hassan</h1>
          <p>Self-taught computer science student and MBBS candidate.</p>
        </div>
        <AboutScene />
      </section>
      <section className="journal-layout">
        <aside>
          <h2>Around the room</h2>
          <div className="journal-tabs">
            {pages.map(([label], i) => (
              <button key={label} aria-pressed={open && page === i} onClick={() => choose(i)}>
                {label}
              </button>
            ))}
          </div>
        </aside>
        <div className="journal" data-open={open}>
          <button
            ref={cover}
            className="journal-cover"
            onClick={() => choose(page)}
            disabled={open}
            aria-hidden={open}
          >
            <span>
              Hassan’s
              <br />
              notebook
            </span>
            <img alt="" src="/brand/threshold.svg" width="64" height="64" />
          </button>
          {open && (
            <article key={page} className="journal-page" aria-live="polite">
              <small>
                {page + 1} / {pages.length}
              </small>
              <h2 ref={heading} tabIndex={-1}>
                {pages[page][1]}
              </h2>
              <p>{pages[page][2]}</p>
              <div>
                <button onClick={() => choose((page + 1) % pages.length)}>Turn page →</button>
                <button
                  onClick={() => {
                    turn();
                    setOpen(false);
                  }}
                >
                  Close
                </button>
              </div>
            </article>
          )}
        </div>
      </section>
    </>
  );
}
