import { useEffect, useState } from 'react';

const current = () => location.pathname.replace(/\/+$/, '') + location.search;
type Place = { url: string; scroll: number; door?: string };

export function navigate(href: string) {
  const url = new URL(href, location.href);
  if (url.href === location.href) return;
  history.replaceState({...history.state, scroll: window.scrollY}, '');
  history.pushState({}, '', url);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

/** `prepare` loads a page's code before the page changes, so a page never shows blank while it loads. */
export function useRoute(initialPath?: string, prepare?: (path: string) => Promise<unknown>) {
  const [place, setPlace] = useState<Place>(() => ({ url: initialPath ?? current(), scroll: 0 }));
  useEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    let latest = 0;
    function update() {
      const next = {url: current(), scroll: history.state?.scroll || 0, door: history.state?.door};
      const ticket = ++latest;
      // The newest move wins: an earlier page whose code arrives late never replaces it.
      const go = () => { if (ticket === latest) setPlace(next); };
      if (prepare) prepare(next.url).then(go, go); else go();
    }
    function click(event: MouseEvent) {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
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
    document.addEventListener('click', outside, { capture: true });
    document.addEventListener('click', click);
    document.addEventListener('pointerover', warm, { passive: true });
    document.addEventListener('focusin', warm);
    return () => {
      history.scrollRestoration = previous;
      window.removeEventListener('popstate', update);
      document.removeEventListener('click', outside, { capture: true });
      document.removeEventListener('click', click);
      document.removeEventListener('pointerover', warm);
      document.removeEventListener('focusin', warm);
    };
  }, [prepare]);
  return place;
}
