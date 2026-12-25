import { useEffect, useLayoutEffect, useState } from 'react';
import { growing } from './work/grow';

const current = () => location.pathname.replace(/\/+$/, '') + location.search;
/** `scroll`: how far down it was left; undefined for a place that is new. */
type Place = { url: string; scroll?: number; door?: string };
/** The place on screen. While the next page is still on its way, it is not the one in the address. */
let shown = '';
/** Keeps how far down the page is with its place in the browser's history, for coming back to it. */
function keepScroll() {
  // (What follows the question mark is the same page: the CV changes it by itself.)
  if (shown.split('?')[0] !== current().split('?')[0]) return;
  try { history.replaceState({ ...history.state, scroll: Math.round(window.scrollY) }, ''); } catch { /* A browser that is asked too often says no: the last one stands. */ }
}

export function navigate(href: string) {
  const url = new URL(href, location.href);
  if (url.href === location.href) return;
  keepScroll();
  history.pushState({}, '', url);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

/** `prepare` loads a page's code before the page changes, so a page never shows blank while it loads. */
export function useRoute(initialPath?: string, prepare?: (path: string) => Promise<unknown>) {
  const [place, setPlace] = useState<Place>(() => ({ url: initialPath ?? current(), scroll: 0 }));
  useLayoutEffect(() => { shown = place.url; }, [place]);
  useEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    // The browser leaves the place to this page (above), so after a reload too.
    if (history.state?.scroll !== undefined) window.scrollTo({ top: history.state.scroll, behavior: 'instant' });
    // Kept a moment after each scroll, not only when a link is followed: Forward and reload give no notice.
    let settle = 0;
    const scrolled = () => { window.clearTimeout(settle); settle = window.setTimeout(keepScroll, 150); };
    let latest = 0;
    function update() {
      window.clearTimeout(settle);
      const next = {url: current(), scroll: history.state?.scroll as number | undefined, door: history.state?.door};
      const ticket = ++latest;
      // The newest move wins: an earlier page whose code arrives late never replaces it.
      const go = () => { if (ticket === latest) growing(shown, next.url, () => { if (ticket === latest) setPlace(next); }); };
      // Code that did not arrive: the browser opens the page itself. (Asking again from here is not enough:
      // Vite counts a stylesheet that failed as loaded, and the page would come without its styles.)
      const reload = () => { if (ticket === latest) location.reload(); };
      if (prepare) prepare(next.url).then(go, reload); else go();
    }
    function click(event: MouseEvent) {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
      if (anchor?.hash && !anchor.target && anchor.origin === location.origin) keepScroll();
      if (!anchor || anchor.target || anchor.hasAttribute('download') || anchor.origin !== location.origin || anchor.hash) return;
      // A file (the feed, a picture, the mark): the browser opens it, not the house.
      if (/\.[a-z0-9]{2,5}$/i.test(anchor.pathname)) return;
      event.preventDefault();
      navigate(anchor.href);
    }
    // A link out of the house opens in a new tab, whoever wrote it and wherever it is, so the house stays
    // open behind it. Set as it is clicked, before the browser follows it (Enter on a link is a click too).
    function outside(event: MouseEvent) {
      const anchor = (event.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]');
      if (!anchor || !/^https?:$/.test(anchor.protocol) || anchor.origin === location.origin) return;
      anchor.target = '_blank';
      anchor.relList.add('noopener');
    }
    // A pointer resting on a link (or focus landing on one) starts loading that page's code.
    function warm(event: Event) {
      const anchor = (event.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]');
      if (prepare && anchor && anchor.origin === location.origin && !anchor.target && !/\.[a-z0-9]{2,5}$/i.test(anchor.pathname)) void prepare(anchor.pathname).catch(() => undefined);
    }
    window.addEventListener('popstate', update);
    window.addEventListener('scroll', scrolled, { passive: true });
    document.addEventListener('click', outside, { capture: true });
    document.addEventListener('click', click);
    document.addEventListener('pointerover', warm, { passive: true });
    document.addEventListener('focusin', warm);
    return () => {
      history.scrollRestoration = previous;
      window.clearTimeout(settle);
      window.removeEventListener('popstate', update);
      window.removeEventListener('scroll', scrolled);
      document.removeEventListener('click', outside, { capture: true });
      document.removeEventListener('click', click);
      document.removeEventListener('pointerover', warm);
      document.removeEventListener('focusin', warm);
    };
  }, [prepare]);
  return place;
}
