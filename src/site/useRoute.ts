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

export function useRoute(initialPath?: string) {
  const [place, setPlace] = useState<Place>(() => ({ url: initialPath ?? current(), scroll: 0 }));
  useEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    function update() {
      setPlace({url: current(), scroll: history.state?.scroll || 0, door: history.state?.door});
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
    window.addEventListener('popstate', update);
    document.addEventListener('click', click);
    return () => {
      history.scrollRestoration = previous;
      window.removeEventListener('popstate', update);
      document.removeEventListener('click', click);
    };
  }, []);
  return place;
}
