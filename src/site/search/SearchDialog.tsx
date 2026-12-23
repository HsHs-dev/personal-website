import { langOf } from '../../content/me';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { KeyboardEvent, ReactNode } from 'react';
import type { Hit } from './search';
import './search.css';

const mac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export type Row = { thumb: ReactNode; title: string; sub: string; side?: string; rtl?: boolean };

/**
 * The house's search dialog (the Library's and the Garden's): a card over the room with a field and
 * the results, marked in the room's highlighter. The arrow keys move; Enter chooses; Ctrl/⌘ Enter
 * opens the page; Escape, or a click outside, closes it and puts focus back where it was.
 */
export function SearchDialog<T>({
  label, listLabel, placeholder, run, total, keyOf, row, href, onChoose, onClose, enterSays,
}: {
  label: string;
  listLabel: string;
  placeholder: string;
  run: (query: string) => Hit<T>[];
  total: number;
  keyOf: (item: T) => string;
  row: (item: T) => Row;
  href: (item: T) => string;
  /** What Enter does (with no Ctrl/⌘): by default it opens the page. */
  onChoose?: (item: T) => void;
  onClose: () => void;
  enterSays: string;
}) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const hits = useMemo(() => run(query), [run, query]);
  const chosen = Math.min(active, Math.max(0, hits.length - 1));

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    input.current?.focus();
    return () => opener?.focus?.({ preventScroll: true });
  }, []);
  // The chosen result stays in view as the arrow keys move.
  useEffect(() => {
    list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [chosen, hits]);

  const open = (item: T, page: boolean) => {
    if (page || !onChoose) window.location.assign(href(item));
    else onChoose(item);
  };
  const onKey = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step) {
      event.preventDefault();
      if (hits.length) setActive((chosen + step + hits.length) % hits.length);
    } else if (event.key === 'Enter' && hits[chosen]) {
      event.preventDefault();
      open(hits[chosen].item, event.ctrlKey || event.metaKey);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    } else if (event.key === 'Tab') {
      // Focus stays in the search while it is open.
      event.preventDefault();
    }
  };

  // Out of the room's own layer (at night each room's main is a layer of its own), so the dialog sits
  // above the room's fixed controls (the little door, the light chain, the sound button), and inside
  // .site so it keeps the room's colours.
  const host = typeof document === 'undefined' ? null : document.querySelector('.site') ?? document.body;
  const dialog = (
    <div className="site-search" onPointerDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="site-search-box" role="dialog" aria-modal="true" aria-label={label} onKeyDown={onKey}>
        <div className="site-search-field">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
          <input
            ref={input}
            type="search"
            dir="auto"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setActive(0); }}
            placeholder={placeholder}
            role="combobox"
            aria-expanded="true"
            aria-controls={id}
            aria-activedescendant={hits[chosen] ? id + '-' + chosen : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd onClick={onClose}>Esc</kbd>
        </div>
        <ul className="site-search-results" id={id} ref={list} role="listbox" aria-label={listLabel}>
          {hits.map(({ item, title, sub }, k) => {
            const shown = row(item);
            return (
              <li
                key={keyOf(item)}
                id={id + '-' + k}
                role="option"
                data-press="hi75-soft"
                aria-selected={k === chosen}
                onPointerMove={() => { if (k !== chosen) setActive(k); }}
                onClick={(event) => open(item, event.ctrlKey || event.metaKey)}
              >
                <span className="site-search-cover">{shown.thumb}</span>
                <span className="site-search-text">
                  <span className={'site-search-title' + (shown.rtl ? ' is-rtl' : '')} dir="auto" lang={langOf(shown.title)}><Marked text={shown.title} ranges={title} /></span>
                  <span className="site-search-author" dir="auto"><Marked text={shown.sub} ranges={sub} /></span>
                </span>
                {shown.side && <span className="site-search-shelf">{shown.side}</span>}
              </li>
            );
          })}
        </ul>
        {!hits.length && <p className="site-search-empty" dir="auto">Nothing matches “{query}”.</p>}
        <p className="site-search-help" aria-hidden="true">
          <span><kbd>↑</kbd><kbd>↓</kbd> to move</span>
          <span><kbd>Enter</kbd> {enterSays}</span>
          {onChoose && <span><kbd>{mac() ? '⌘' : 'Ctrl'}</kbd><kbd>Enter</kbd> to open its page</span>}
          <span className="site-search-count">{hits.length} of {total}</span>
        </p>
      </div>
    </div>
  );
  return host ? createPortal(dialog, host) : dialog;
}

/** A text with its matched parts marked. */
function Marked({ text, ranges }: { text: string; ranges: [number, number][] }) {
  if (!ranges.length) return <>{text}</>;
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const parts: ReactNode[] = [];
  let at = 0;
  for (const [start, end] of sorted) {
    if (start < at) continue;
    parts.push(text.slice(at, start), <mark key={start}>{text.slice(start, end)}</mark>);
    at = end;
  }
  parts.push(text.slice(at));
  return <>{parts}</>;
}

