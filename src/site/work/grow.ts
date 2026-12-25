import { flushSync } from 'react-dom';

/**
 * A project's icon grows out of the list into the top of the project's page, and shrinks back into its place on the
 * way back. The browser does it (a view transition): it takes a picture of the page before and after `change`, and moves
 * whatever has the same name in both from the one place to the other. Where a browser can't, or the visitor asked for
 * less motion, or there is no such icon to be seen, the page simply changes.
 */
export function growing(from: string, to: string, change: () => void) {
  const names = [...slugsOf(to).map((slug) => ({ slug, back: false })), ...(/^\/work(\/|\?|$)/.test(to) ? slugsOf(from) : []).map((slug) => ({ slug, back: true }))];
  const way = names.find(({ slug, back }) => (back ? onTop() : inList(slug)));
  if (!way || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { change(); return; }
  const named: HTMLElement[] = [], name = (el: HTMLElement | SVGElement | undefined, as: string) => { if (el) { el.style.viewTransitionName = as; named.push(el as HTMLElement); } };
  // The door, the light and the sound are the same on both pages: they stand still.
  document.querySelectorAll<HTMLElement>('nav[aria-label="The house"] > *').forEach((thing, i) => name(thing, 'house-' + (i + 1)));
  name(way.back ? onTop() : inList(way.slug), 'project-icon');
  const moved = document.startViewTransition(() => {
    clearTimeout(late);
    flushSync(change);
    name(way.back ? inList(way.slug) : onTop(), 'project-icon');
  });
  // A browser that is too busy to take its picture by now goes without: nobody waits for a page because of this.
  const late = window.setTimeout(() => moved.skipTransition(), 500);
  // (Another click before it is over breaks it off, which is no error.)
  moved.ready.catch(() => undefined);
  void moved.finished.catch(() => undefined).then(() => { for (const el of named) el.style.viewTransitionName = ''; });
}

const slugsOf = (url: string) => /^\/work\/([\w-]+)$/.exec(url.split('?')[0])?.slice(1) ?? [];
const seen = (icon: Element | null | undefined): icon is SVGElement => { const box = icon?.getBoundingClientRect(); return !!box && box.bottom > 0 && box.top < innerHeight; };
/** The large icon of the project's page. */
const onTop = () => { const icon = document.querySelector('.product-top .app-icon'); return seen(icon) ? icon : undefined; };
/** Its icon in a list or on a card. A project can be in both: the one that was clicked, or else the first in sight. */
function inList(slug: string) {
  const links = [...document.querySelectorAll(`:is(.apps, .card) a[href="/work/${slug}"]`)];
  const icons = links.sort((a, b) => Number(b === document.activeElement) - Number(a === document.activeElement)).map((link) => link.closest('li, header')?.querySelector('.app-icon'));
  return icons.find(seen);
}
