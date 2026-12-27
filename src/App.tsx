import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { books, entries, garden, projects } from './content/house';
import { metadata } from './content/metadata';
import { HouseCorner, RoomExit, RoomLightChain } from './site/HouseCorner';
import { useRoute } from './site/useRoute';
import { AboutJourney, Accessibility, Book, Colophon, Contact, Cv, GardenFollow, GardenIndex, GardenNote, NowPage, Uses, Apart, GuestBook, HomeRoom, Library, Lost, preloadRoute, Project, Work } from './site/pages';
import { installSoundListeners, wantGardenAir } from './site/sound';
import { useTheme } from './site/theme';
import { PageBoundary } from './site/NotLoaded';

// The guest book's drawing desk and its admin page load only when visited (they carry the drawing tools).
const GuestEditor = lazy(() => import('./site/guestbook/Editor'));
const Admin = lazy(() => import('./site/admin/Admin'));
/** What the back office is writing, tried out in the room itself (a frame beside the form). */
const RoomPreview = lazy(() => import('./site/admin/RoomPreview'));
/** A page of the guest book: /guestbook/<its id>. */
const guestPage = (path: string) => /^\/guestbook\/[a-z0-9]{6,24}$/.test(path) && path !== '/guestbook/sign' ? path.slice(11) : null;

/** Each room has its own atmosphere; the header and page take on the room's flavor. */
function roomOf(path: string) {
  const first = path.split('/')[1] ?? '';
  // The CV is kept in the Work room.
  if (first === 'cv') return 'work';
  // What I'm doing now grows in the Garden.
  if (first === 'now') return 'garden';
  return ['about', 'work', 'library', 'garden', 'contact', 'colophon', 'guestbook', 'uses', 'apart', 'admin'].includes(first) ? first : path ? 'other' : 'home';
}

export default function App({ initialPath }: { initialPath?: string } = {}) {
  const place = useRoute(initialPath, preloadRoute);
  const [path] = place.url.split('?');
  const trying = /^\/admin\?room=(about|library|work|garden|hall)$/.exec(place.url)?.[1];
  const main = useRef<HTMLElement>(null);
  const homeMain = useRef<HTMLElement>(null);
  const last = useRef(place);
  // Once the hall has been built it stays: hidden and paused while a room is open, shown again
  // instantly on the way back, with no second loading.
  const [hallBuilt, setHallBuilt] = useState(!path);
  // Coming back to the hall from a door's room (by its little door, the logo or the back button), the
  // camera walks back out through that door. Only when the hall was already built: a first visit loads.
  const [visit, setVisit] = useState({ path, from: '', built: hallBuilt });
  if (visit.path !== path) setVisit({ path, from: visit.path, built: hallBuilt });
  if (!path && !hallBuilt) setHallBuilt(true);
  const door = visit.from.split('/')[1];
  const exitFrom = !path && visit.built && (door === 'about' || door === 'work' || door === 'library' || door === 'garden') ? door : null;

  useEffect(() => installSoundListeners(), []);

  useLayoutEffect(() => {
    const meta = metadata(path, document.documentElement.dataset.imageOrigin);
    document.title = meta.title;
    document.head.querySelectorAll('[data-page-meta]').forEach((element) => element.remove());
    for (const attributes of meta.tags) {
      const tag = document.createElement('meta');
      tag.dataset.pageMeta = '';
      for (const [key, value] of Object.entries(attributes)) tag.setAttribute(key, value);
      document.head.append(tag);
    }
    if (meta.canonical) {
      const link = document.createElement('link');
      link.dataset.pageMeta = '';
      link.rel = 'canonical';
      link.href = meta.canonical;
      document.head.append(link);
    }
    if (meta.data) {
      const script = document.createElement('script');
      script.dataset.pageMeta = '';
      script.type = 'application/ld+json';
      script.text = JSON.stringify(meta.data);
      document.head.append(script);
    }

    if (last.current === place) return;
    const samePage = last.current.url === place.url;
    last.current = place;
    // Back from a link within the page: to where it was followed. (Going there is the browser's own work.)
    if (samePage) { if (place.scroll !== undefined) window.scrollTo({ top: place.scroll, behavior: 'instant' }); return; }
    // (At once: the site scrolls smoothly within a page, and a new page would be seen sliding up to its top.)
    window.scrollTo({ top: place.scroll ?? 0, behavior: 'instant' });
    (path ? main : homeMain).current?.querySelector('h1')?.focus({ preventScroll: true });
  }, [place, path]);

  function page() {
    switch (path) {
      case '/about': return <AboutJourney />;
      case '/work': return <Work />;
      case '/cv': return <Cv />;
      case '/library': return <Library />;
      case '/garden': return <GardenIndex />;
      case '/now': return garden.room.now.letters?.length ? <NowPage /> : <Lost />;
      case '/uses': return <Uses />;
      case '/apart': return <Apart />;
      case '/garden/follow': return <GardenFollow />;
      case '/contact': return <Contact />;
      case '/accessibility': return <Accessibility />;
      case '/colophon': return <Colophon />;
      case '/guestbook': return <GuestBook />;
      case '/guestbook/sign': return <><h1 className="visually-hidden" tabIndex={-1}>Sign the guest book</h1><Suspense fallback={<p className="gb-wait">Laying out the pens…</p>}><GuestEditor /></Suspense></>;
      case '/admin': return <Suspense fallback={null}>{trying ? <RoomPreview /> : <Admin />}</Suspense>;
    }
    const guest = guestPage(path);
    if (guest) return <GuestBook key={guest} open={guest} />;
    const project = projects.find((item) => path === '/work/' + item.slug);
    if (project) return <Project project={project} />;
    const book = books.find((item) => path === '/library/' + item.slug);
    if (book) return <Book book={book} />;
    const note = garden.notes.find((item) => path === '/garden/' + item.slug);
    if (note) return <GardenNote key={note.slug} note={note} />;
    const topic = garden.topics.find((item) => path === '/garden/topics/' + item.id);
    return topic ? <GardenIndex key={topic.id} topic={topic.id} /> : <Lost />;
  }

  // An address with no page behind it: the 404, on the hall's own wall.
  const lost = !!path && !entries.some((entry) => entry.path === path) && !guestPage(path) && path !== '/admin';
  const room = lost ? 'lost' : trying ?? roomOf(path);

  // The Garden's air, heard on all its pages without a break, and quieter where there is something to read.
  const night = useTheme() === 'dark';
  const reading = path === '/now' || garden.notes.some((item) => path === '/garden/' + item.slug);
  const air = room !== 'garden' || trying ? null : reading ? 'garden-note' as const : 'garden' as const;
  useEffect(() => wantGardenAir(air && (night ? `${air}-night` as const : air)), [air, night]);

  return (
    <div className="site" data-room={room}>
      <a className="skip-link" href="#content">Skip to content</a>
      {hallBuilt && (
        <main ref={homeMain} id={path ? undefined : 'content'} className="page-shell page-shell--room" tabIndex={-1} hidden={!!path} style={path ? { display: 'none' } : undefined}>
          <PageBoundary><HomeRoom active={!path} exitFrom={exitFrom} /></PageBoundary>
        </main>
      )}
      {path && (
        <main ref={main} key={place.url} id="content" className={lost || path === '/about' || path === '/library' || path === '/colophon' || path === '/uses' || path === '/apart' || path.startsWith('/work') || path === '/cv' || path.startsWith('/guestbook') || path === '/admin' ? 'page-shell page-shell--room' : 'page-shell'} tabIndex={-1}>
          <PageBoundary>{page()}</PageBoundary>
        </main>
      )}
      {/* The guest book's drawing desk takes the whole screen and has its own way back. */}
      {/* The house's own controls (the way back, the light, the sound), one landmark for all of them. */}
      {path !== '/guestbook/sign' && !trying && (
        <nav aria-label="The house">
          {path && <RoomExit room={lost ? 'other' : room} />}
          {path && <RoomLightChain />}
          <HouseCorner />
        </nav>
      )}
    </div>
  );
}
