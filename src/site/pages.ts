import { createElement, lazy, type ComponentType } from 'react';

/**
 * Each page's code is its own file, loaded only when that page is visited (the hall's GSAP and 3D
 * glue, the Library's shelf, the About path...). The site prerenders every page and the browser
 * replaces that HTML when it starts, so a page must never have to wait for its code while on screen:
 * `preloadRoute` is awaited before the app starts and before each move to another page, and a page
 * whose code is in renders straight away, with no Suspense fallback (renderToString can't wait either).
 */
function page<P extends object>(source: string, load: () => Promise<ComponentType<P>>) {
  let ready: ComponentType<P> | null = null;
  let loading: Promise<void> | null = null;
  const preload = () => (loading ??= load().then((component) => { ready = component; }));
  const Lazy = lazy(() => preload().then(() => ({ default: ready! })));
  const Page = (props: P) => createElement((ready ?? Lazy) as ComponentType<P>, props);
  return Object.assign(Page, { preload, source });
}

export const HomeRoom = page('src/site/home/HomeRoom.tsx', () => import('./home/HomeRoom').then((m) => m.HomeRoom));
export const AboutJourney = page('src/site/about/AboutJourney.tsx', () => import('./about/AboutJourney').then((m) => m.AboutJourney));
export const Work = page('src/site/work/Work.tsx', () => import('./work/Work').then((m) => m.Work));
export const Project = page('src/site/work/Project.tsx', () => import('./work/Project').then((m) => m.Project));
export const Cv = page('src/site/cv/Cv.tsx', () => import('./cv/Cv').then((m) => m.Cv));
export const Library = page('src/site/Rooms.tsx', () => import('./Rooms').then((m) => m.Library));
export const Book = page('src/site/Rooms.tsx', () => import('./Rooms').then((m) => m.Book));
export const GardenIndex = page('src/site/garden/GardenIndex.tsx', () => import('./garden/GardenIndex').then((m) => m.GardenIndex));
export const GardenNote = page('src/site/garden/GardenNote.tsx', () => import('./garden/GardenNote').then((m) => m.GardenNote));
export const GardenFollow = page('src/site/garden/GardenFollow.tsx', () => import('./garden/GardenFollow').then((m) => m.GardenFollow));
export const Paintbox = page('src/site/garden/Paintbox.tsx', () => import('./garden/Paintbox').then((m) => m.Paintbox));
export const NowPage = page('src/site/garden/NowPage.tsx', () => import('./garden/NowPage').then((m) => m.NowPage));
export const Uses = page('src/site/uses/Uses.tsx', () => import('./uses/Uses').then((m) => m.Uses));
/** (Its 3D is a file of its own again, fetched once the page is there.) */
export const Apart = page('src/site/apart/Apart.tsx', () => import('./apart/Apart').then((m) => m.Apart));
export const Contact = page('src/site/contact/Contact.tsx', () => import('./contact/Contact').then((m) => m.Contact));
export const Accessibility = page('src/site/Utilities.tsx', () => import('./Utilities').then((m) => m.Accessibility));
export const Colophon = page('src/site/Utilities.tsx', () => import('./Utilities').then((m) => m.Colophon));
export const Lost = page('src/site/lost/Lost.tsx', () => import('./lost/Lost').then((m) => m.Lost));
export const GuestBook = page('src/site/guestbook/GuestBook.tsx', () => import('./guestbook/GuestBook').then((m) => m.GuestBook));

const all = [HomeRoom, AboutJourney, Work, Project, Cv, Library, Book, GardenIndex, GardenNote, GardenFollow, Paintbox, NowPage, Uses, Apart, Contact, Accessibility, Colophon, Lost, GuestBook];

/** The pages a path may show (the hall's for "/"). Any other address may turn out to be the 404, so it comes too. */
function pagesFor(path: string): { preload: () => Promise<void>; source: string }[] {
  const [first = '', second] = path.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').slice(1);
  const pages = (() => {
    switch (first) {
      case '': return [HomeRoom];
      case 'about': return [AboutJourney];
      case 'work': return second ? [Project] : [Work];
      case 'cv': return [Cv];
      case 'library': return [Library, Book];
      case 'garden': return second === 'follow' ? [GardenFollow] : second === 'paintbox' ? [Paintbox] : second && second !== 'topics' ? [GardenNote] : [GardenIndex];
      case 'now': return [NowPage];
      case 'uses': return [Uses];
      case 'apart': return [Apart];
      case 'contact': return [Contact];
      case 'accessibility': case 'colophon': return [Accessibility, Colophon];
      case 'guestbook': return [GuestBook];
      default: return [];
    }
  })() as { preload: () => Promise<void>; source: string }[];
  if (first) pages.push(Lost);
  return pages;
}

/**
 * Loads the code a path needs. The 404 only comes along in case: without it the page itself still opens
 * (and an address that does turn out to be the 404 says that it didn't load).
 */
export const preloadRoute = (path: string): Promise<unknown> => Promise.all(pagesFor(path).map((p) => (p.source === Lost.source ? p.preload().catch(() => undefined) : p.preload())));

/** The source files a path needs: the prerender links their built CSS and code from the page's HTML. */
export const routeSources = (path: string) => [...new Set(pagesFor(path).map((p) => p.source))];

/** Every page's code: for the prerender, which renders them all with renderToString. */
export const preloadAllRoutes = () => Promise.all(all.map((p) => p.preload()));
