import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import '@fontsource-variable/caveat';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/600-italic.css';
import '@fontsource-variable/fraunces/soft.css';
import { countryName, getPage, guestNumber, listPages, longDay, myStamps, rememberStamp, reportPage, stampPage, thumbUrl } from '../../guestbook/api';
import type { PageSummary, Stamp } from '../../guestbook/api';
import { wasHere } from '../../guestbook/doc';
import { opening, rules } from './copy';
import { bookOpen, pageTurn, preloadPageTurn } from './pageSound';
import './guestbook.css';

const Viewer = lazy(() => import('./Viewer'));

/**
 * The guest book, open on its lectern: a leather book with gilt edges, closed until you open it.
 * Its first two pages say what you can do and the house rules; after them, one page per guest,
 * newest first. Pages turn like paper (a leaf lifts and falls over the spine); on a phone the book
 * shows one page at a time.
 */
type Leaf = { kind: 'directions' } | { kind: 'rules' } | { kind: 'guest'; page: PageSummary } | { kind: 'end' } | { kind: 'loading' };
type Turn = { dir: 1 | -1; from: number; to: number };
const TURN_MS = 700;
const OPEN_MS = 950;
const SETTLE_MS = 280;

const useSingle = () => {
  const query = '(max-width: 820px)';
  const [single, setSingle] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const change = () => setSingle(list.matches);
    list.addEventListener('change', change);
    return () => list.removeEventListener('change', change);
  }, []);
  return single;
};

export function GuestBook({ open: openId }: { open?: string }) {
  const single = useSingle();
  const [pages, setPages] = useState<PageSummary[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [opened, setOpened] = useState(!!openId);
  const [opening_, setOpening] = useState(false);
  // Which page is on the left (spread) or shown (single): an index into the leaves. Until the reader
  // turns a page, the book is open where the link pointed (or at the start).
  const [at, setAt] = useState<number | null>(null);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [viewing, setViewing] = useState<{ id: string; replay: boolean } | null>(null);
  const loading = useRef(false);
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => preloadPageTurn(), []);

  const leaves: Leaf[] = useMemo(() => {
    const list: Leaf[] = [{ kind: 'directions' }, { kind: 'rules' }, ...pages.map((page) => ({ kind: 'guest' as const, page }))];
    list.push(done ? { kind: 'end' } : { kind: 'loading' });
    // A spread always has a right-hand page.
    if (!single && list.length % 2) list.push({ kind: 'end' });
    return list;
  }, [pages, done, single]);

  const step = single ? 1 : 2;
  // Opened by a link to one page: the book opens there once that page has been read in.
  const soughtIndex = openId ? leaves.findIndex((leaf) => leaf.kind === 'guest' && leaf.page.id === openId) : -1;
  const start = at ?? Math.max(0, soughtIndex);
  // Keep the open page aligned to a spread when the layout changes.
  const shown = single ? start : start - (start % 2);
  const last = leaves.length - step;

  // Read more pages in before the reader reaches the end (or while looking for a linked page).
  const wantMore = !done && (shown + step * 3 >= leaves.length || (!!openId && at === null && soughtIndex < 0));
  useEffect(() => {
    if (!wantMore || loading.current) return;
    loading.current = true;
    let alive = true;
    listPages(pages.at(-1)?.number, 12)
      .then((list) => {
        if (!alive) return;
        setPages((old) => [...old, ...list.pages.filter((p) => !old.some((o) => o.id === p.id))]);
        setTotal(list.total);
        if (list.pages.length < 12) setDone(true);
        setError(null);
      })
      .catch((e) => { if (alive) { setError((e as Error).message); setDone(true); } })
      .finally(() => { loading.current = false; });
    return () => { alive = false; loading.current = false; };
  }, [wantMore, pages]);

  // A linked page that is not in the book (hidden, or gone): open it on its own if it can be.
  const missing = !!openId && done && soughtIndex < 0;
  useEffect(() => {
    if (!missing || !openId) return;
    let alive = true;
    getPage(openId).then(() => alive && setViewing({ id: openId, replay: false })).catch(() => alive && setError('That page is not in the book any more.'));
    return () => { alive = false; };
  }, [missing, openId]);

  const go = useCallback((dir: 1 | -1) => {
    if (turn) return;
    const to = Math.max(0, Math.min(last, shown + dir * step));
    if (to === shown) return;
    pageTurn();
    if (reduced) { setAt(to); return; }
    setTurn({ dir, from: shown, to });
    window.setTimeout(() => { setAt(to); setTurn(null); }, TURN_MS);
  }, [turn, last, shown, step, reduced]);

  useEffect(() => {
    if (!opened || viewing) return;
    const key = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement)?.closest('input, textarea, select, [contenteditable]')) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); go(1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); go(-1); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [opened, viewing, go]);

  // Swipes on touch screens.
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (event: React.PointerEvent) => { if (event.pointerType !== 'mouse') swipe.current = { x: event.clientX, y: event.clientY }; };
  const onPointerUp = (event: React.PointerEvent) => {
    const s = swipe.current; swipe.current = null;
    if (!s) return;
    const dx = event.clientX - s.x, dy = event.clientY - s.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1);
  };

  // The closed book stands at an angle (its spine showing); it turns to face you, then the cover swings.
  const [settling, setSettling] = useState(false);
  const openBook = () => {
    if (settling) return;
    if (reduced) { bookOpen(); setOpened(true); return; }
    setSettling(true);
    window.setTimeout(() => {
      bookOpen();
      setOpening(true);
      window.setTimeout(() => { setOpened(true); setOpening(false); }, OPEN_MS);
    }, SETTLE_MS);
  };

  const view = (id: string, replay: boolean) => setViewing({ id, replay });

  const leaf = (index: number): ReactNode => {
    const l = leaves[index];
    if (!l) return <div className="gb-page gb-page--blank" />;
    switch (l.kind) {
      case 'directions': return <Directions />;
      case 'rules': return <Rules total={total} />;
      case 'guest': return <GuestPage page={l.page} onView={view} />;
      case 'end': return <EndPage />;
      case 'loading': return <div className="gb-page gb-page--blank"><p className="gb-loading">{error ?? 'Turning to the next pages…'}</p></div>;
    }
  };

  // What lies flat while a leaf turns, and what the turning leaf shows on each side.
  let left = shown, right = shown + 1;
  let turning: { side: 'left' | 'right'; front: number; back: number } | null = null;
  if (turn && !single) {
    if (turn.dir === 1) { right = turn.to + 1; turning = { side: 'right', front: turn.from + 1, back: turn.to }; }
    else { left = turn.to; turning = { side: 'left', front: turn.from, back: turn.to + 1 }; }
  }
  if (turn && single) turning = { side: 'right', front: turn.dir === 1 ? turn.from : turn.to, back: -1 };
  const singleUnder = turn && single ? (turn.dir === 1 ? turn.to : turn.from) : shown;

  const phase = opened ? 'open' : opening_ ? 'opening' : 'closed';
  const spreadLabel = single ? `Page ${shown + 1}` : `Pages ${shown + 1} and ${shown + 2}`;

  return (
    <div className="gb-room">
      <h1 className="gb-title" tabIndex={-1}>The guest book</h1>

      <div className={'gb-stage' + (single ? ' is-single' : '')} onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
        {/* One book throughout: closed, its cover lies over the pages; opening, the cover swings over the
            spine and its inside is the first page, landing exactly where that page lies once open. */}
        <div className={`gb-book is-${phase}${turn ? ' is-turning' : ''}`} aria-roledescription={phase === 'open' ? 'book' : undefined}>
          {phase === 'closed' ? (
            <button type="button" className={'gb-cover' + (settling ? ' is-settling' : '')} onClick={openBook} aria-label="Open the guest book">
              <span className="gb-cover-body">
              <span className="gb-cover-spine" aria-hidden="true" />
              <span className="gb-cover-pages" aria-hidden="true" />
              <span className="gb-cover-face">
                <span className="gb-cover-tooling" aria-hidden="true" />
                <span className="gb-cover-title">Guests</span>
                <span className="gb-cover-sub">Hassan’s Digital Space</span>
                <span className="gb-cover-hint">Open me</span>
              </span>
              </span>
            </button>
          ) : (
            <>
              <div className="gb-boards" aria-hidden="true" />
              <div className="gb-spread" aria-live="polite" aria-label={spreadLabel}>
                {single ? (
                  <div className="gb-half gb-half--single">{leaf(singleUnder)}</div>
                ) : (
                  <>
                    <div className="gb-half gb-half--left">{leaf(left)}</div>
                    <div className="gb-half gb-half--right">{leaf(right)}</div>
                  </>
                )}
                {turning && (
                  <div
                    className={`gb-turning gb-turning--${turning.side} gb-turning--${turn!.dir === 1 ? 'next' : 'prev'}${single ? ' gb-turning--single' : ''}`}
                    style={{ '--turn-ms': `${TURN_MS}ms` } as CSSProperties}
                    aria-hidden="true"
                    inert
                  >
                    <div className="gb-turning-face gb-turning-front">{leaf(turning.front)}</div>
                    <div className="gb-turning-face gb-turning-back">{turning.back >= 0 ? leaf(turning.back) : <div className="gb-page gb-page--blank" />}</div>
                  </div>
                )}
                {phase === 'opening' && (
                  <div className={`gb-turning gb-turning--cover${single ? ' gb-turning--single' : ''}`} style={{ '--turn-ms': `${OPEN_MS}ms` } as CSSProperties} aria-hidden="true" inert>
                    <div className="gb-turning-face gb-turning-front"><span className="gb-cover-face">
                <span className="gb-cover-tooling" aria-hidden="true" />
                <span className="gb-cover-title">Guests</span>
                <span className="gb-cover-sub">Hassan’s Digital Space</span>
                <span className="gb-cover-hint">Open me</span>
              </span></div>
                    <div className="gb-turning-face gb-turning-back">{single ? <div className="gb-page gb-page--blank" /> : leaf(0)}</div>
                  </div>
                )}
              </div>
              {phase === 'open' && <span className="gb-ribbon" aria-hidden="true" />}
            </>
          )}
        </div>
      </div>

      {opened && (
        <nav className="gb-turns" aria-label="Turn the pages">
          <button type="button" onClick={() => go(-1)} disabled={shown === 0 || !!turn} aria-keyshortcuts="ArrowLeft">← <span>Back</span></button>
          <span className="gb-folio">{spreadLabel}</span>
          <button type="button" onClick={() => go(1)} disabled={shown >= last || !!turn} aria-keyshortcuts="ArrowRight"><span>Next</span> →</button>
        </nav>
      )}

      {viewing && (
        <Suspense fallback={null}>
          <Viewer id={viewing.id} replay={viewing.replay} onClose={() => setViewing(null)} />
        </Suspense>
      )}
    </div>
  );
}

function Directions() {
  return (
    <article className="gb-page gb-page--directions">
      <h2 className="gb-hand">{opening.welcome}</h2>
      <p className="gb-intro">{opening.intro}</p>
      <h3 className="gb-small-caps">What you can do</h3>
      <ul className="gb-can">
        {opening.can.map(([icon, what, how]) => (
          <li key={what}><span className="gb-can-icon" aria-hidden="true">{icon}</span><span><strong>{what}</strong> {how}</span></li>
        ))}
      </ul>
    </article>
  );
}

function Rules({ total }: { total: number | null }) {
  return (
    <article className="gb-page gb-page--rules">
      <h2 className="gb-hand">{rules.title}</h2>
      <ol className="gb-rules">{rules.list.map((rule) => <li key={rule}>{rule}</li>)}</ol>
      <p className="gb-note">{rules.after}</p>
      <p className="gb-note gb-note--privacy">{rules.privacy}</p>
      <div className="gb-sign-here">
        <a className="gb-sign" href="/guestbook/sign" data-press="low-thumps">
          <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 34L30 6c5 3 6 11 2 19-4 8-12 12-20 13z" fill="currentColor" opacity=".18" /><path d="M8 34L30 6M6 37l3-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          {rules.sign}
        </a>
        {total !== null && <p className="gb-counter" aria-label={`${total} guests so far`}><span className="gb-counter-digits" aria-hidden="true">{String(total).padStart(5, '0').split('').map((digit, i) => <span key={i}>{digit}</span>)}</span><span className="gb-counter-label" aria-hidden="true">guests so far</span></p>}
      </div>
    </article>
  );
}

function EndPage() {
  return (
    <article className="gb-page gb-page--end">
      <p className="gb-hand">That’s everyone so far.</p>
      <a className="gb-sign gb-sign--small" href="/guestbook/sign" data-press="low-thumps">Sign the next page</a>
    </article>
  );
}

const STAMPS: { kind: Stamp; label: string; mark: string }[] = [
  { kind: 'heart', label: 'Love this page', mark: '♥' },
  { kind: 'star', label: 'Star this page', mark: '★' },
  { kind: 'plus', label: 'Plus one', mark: '+1' },
];

function GuestPage({ page, onView }: { page: PageSummary; onView: (id: string, replay: boolean) => void }) {
  const [stamps, setStamps] = useState(page.stamps);
  const [mine, setMine] = useState<Stamp[]>(() => myStamps()[page.id] ?? []);
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);
  const [noPicture, setNoPicture] = useState(false);
  const press = async (kind: Stamp) => {
    if (mine.includes(kind)) return;
    setMine((m) => [...m, kind]);
    setStamps((s) => ({ ...s, [kind]: (s[kind] ?? 0) + 1 }));
    rememberStamp(page.id, kind);
    try { const out = await stampPage(page.id, kind); setStamps(out.stamps); } catch { /* keep the optimistic count */ }
  };
  return (
    <article className={`gb-page gb-page--guest gb-paper--${page.paper}`}>
      <header className="gb-guest-head">
        <h2 className="gb-hand" dir="auto">{wasHere(page.name)}</h2>
        <p className="gb-guest-meta">Guest {guestNumber(page.number)} · {longDay(page.created)}</p>
      </header>
      <button type="button" className="gb-drawing" onClick={() => onView(page.id, false)} aria-label={`Open ${page.name}’s page`}>
        {noPicture
          ? <span className="gb-drawing-missing">Open the page to see it</span>
          : <img src={thumbUrl(page.id)} alt={`${page.name}’s page in the guest book`} loading="lazy" decoding="async" onError={() => setNoPicture(true)} />}
      </button>
      {page.country && (
        <span className="gb-postmark" aria-label={`Posted from ${countryName(page.country)}`}>
          <span>Posted from</span><strong>{countryName(page.country)}</strong><span>{new Date(page.created).getFullYear()}</span>
        </span>
      )}
      {page.reply && <aside className="gb-reply" dir="auto"><p>{page.reply}</p><span>Hassan</span></aside>}
      <footer className="gb-guest-foot">
        <div className="gb-stamps" role="group" aria-label="Stamp this page">
          {STAMPS.map(({ kind, label, mark }) => (
            <button key={kind} type="button" className="gb-stamp" aria-pressed={mine.includes(kind)} aria-label={`${label}${stamps[kind] ? ` (${stamps[kind]})` : ''}`} onClick={() => void press(kind)}>
              <span aria-hidden="true">{mark}</span>{stamps[kind] ? <span className="gb-stamp-count" aria-hidden="true">{stamps[kind]}</span> : null}
            </button>
          ))}
        </div>
        <div className="gb-actions">
          <button type="button" onClick={() => onView(page.id, true)}>▶ Replay</button>
          <button type="button" onClick={() => void navigator.clipboard?.writeText(`${location.origin}/guestbook/${page.id}`)}>Copy link</button>
          {reported ? <span className="gb-reported">Reported. Thank you.</span> : <button type="button" className="gb-report" onClick={() => setReporting(true)}>Report</button>}
        </div>
      </footer>
      {reporting && (
        <form className="gb-report-form" onSubmit={(event) => {
          event.preventDefault();
          const reason = new FormData(event.currentTarget).get('reason') as string;
          void reportPage(page.id, reason).finally(() => { setReported(true); setReporting(false); });
        }}>
          <p>What’s wrong with this page?</p>
          <select name="reason" defaultValue="unkind" aria-label="Reason">
            <option value="unkind">Hateful or unkind</option>
            <option value="sexual">Sexual or violent</option>
            <option value="private">Someone’s private details</option>
            <option value="spam">Spam or ads</option>
            <option value="other">Something else</option>
          </select>
          <div><button type="submit">Report it</button><button type="button" onClick={() => setReporting(false)}>Never mind</button></div>
        </form>
      )}
    </article>
  );
}
