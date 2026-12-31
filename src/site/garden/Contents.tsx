import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import type { Block } from '../../content/markdown';

type Heading = Extract<Block, { kind: 'heading' }>;

/**
 * What is in a note, as a small plant in the margin: a twig for every heading, as long as its words, on a stem that
 * turns green as far as you have read. Come near, and the names unfold one after another (after Maggie Appleton's
 * table of contents). Where there is no margin or no mouse, it is a slip above the text that opens with a tap.
 */
export function Contents({ title, headings }: { title: string; headings: Heading[] }) {
  const id = useId(), nav = useRef<HTMLElement>(null);
  const [at, setAt] = useState(-1), [open, setOpen] = useState(false);

  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame = 0;
      const places = headings.map((heading) => document.getElementById(heading.id)?.getBoundingClientRect().top ?? Infinity);
      // The line that is being read is a little above the middle of the screen; at the page's end, everything is.
      const ended = innerHeight + scrollY >= document.documentElement.scrollHeight - 4, line = innerHeight * 0.35;
      const now = ended ? headings.length - 1 : places.findLastIndex((top) => top <= line);
      const from = places[now], to = places[now + 1] ?? nav.current!.parentElement!.getBoundingClientRect().bottom;
      const part = now < 0 ? 0 : ended ? 1 : Math.min(1, Math.max(0, (line - from) / Math.max(1, to - from)));
      nav.current!.style.setProperty('--read', String(now < 0 ? 0 : Math.min(1, (now + 0.5 + part) / headings.length)));
      setAt(now);
    };
    const soon = () => { frame ||= requestAnimationFrame(look); };
    look();
    window.addEventListener('scroll', soon, { passive: true });
    window.addEventListener('resize', soon);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', soon); window.removeEventListener('resize', soon); };
  }, [headings]);

  return (
    <div className="garden-margin">
      <nav ref={nav} className="garden-contents" aria-label={title} data-open={open ? '' : undefined}>
        <p className="garden-contents-title">{title}</p>
        <button type="button" className="garden-contents-title" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          {title}
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="m2 4 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <ol id={id}>
          {headings.map((heading, i) => (
            <li key={heading.id} data-level={heading.level} data-read={i <= at ? '' : undefined} style={{ '--i': i, '--long': Math.min(1, heading.plain.length / 32) } as CSSProperties}>
              <a href={'#' + heading.id} aria-current={i === at ? 'location' : undefined} onClick={() => setOpen(false)}><i aria-hidden="true" /><span dir="auto">{heading.plain}</span></a>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}
