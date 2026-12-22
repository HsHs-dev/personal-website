import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { books, entries, garden, projects } from './content/house';
import { metadata } from './content/metadata';
import { HouseCorner, RoomExit, RoomLightChain } from './site/HouseCorner';
import { AboutJourney } from './site/about/AboutJourney';
import { Contact } from './site/Postcard';
import { Book, Library, Project, Work } from './site/Rooms';
import { GardenIndex } from './site/garden/GardenIndex';
import { GardenNote } from './site/garden/GardenNote';
import { GardenFollow } from './site/garden/GardenFollow';
import { Accessibility, Colophon } from './site/Utilities';
import { Lost } from './site/lost/Lost';
import { useRoute } from './site/useRoute';
import { installSoundListeners } from './site/sound';
import { HomeRoom } from './site/home/HomeRoom';
import { GuestBook } from './site/guestbook/GuestBook';

// The guest book's drawing desk and its admin page load only when visited (they carry the drawing tools).
const GuestEditor = lazy(() => import('./site/guestbook/Editor'));
const GuestAdmin = lazy(() => import('./site/guestbook/Admin'));
/** A page of the guest book: /guestbook/<its id>. */
const guestPage = (path: string) => /^\/guestbook\/[a-z0-9]{6,24}$/.test(path) && path !== '/guestbook/sign' && path !== '/guestbook/admin' ? path.slice(11) : null;

/** Each room has its own atmosphere; the header and page take on the room's flavor. */
function roomOf(path: string) {
  const first = path.split('/')[1] ?? '';
  return ['about', 'work', 'library', 'garden', 'contact', 'colophon', 'guestbook'].includes(first) ? first : path ? 'other' : 'home';
}

export default function App({ initialPath }: { initialPath?: string } = {}) {
  const place = useRoute(initialPath);
  const [path] = place.url.split('?');
  const main = useRef<HTMLElement>(null);
  const homeMain = useRef<HTMLElement>(null);
  const last = useRef(place.url);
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

    if (last.current === place.url) return;
    last.current = place.url;
    window.scrollTo(0, place.scroll);
    (path ? main : homeMain).current?.querySelector('h1')?.focus({ preventScroll: true });
  }, [place, path]);

  function page() {
    switch (path) {
      case '/about': return <AboutJourney />;
      case '/work': return <Work />;
      case '/library': return <Library />;
      case '/garden': return <GardenIndex />;
      case '/garden/follow': return <GardenFollow />;
      case '/contact': return <Contact />;
      case '/accessibility': return <Accessibility />;
      case '/colophon': return <Colophon />;
      case '/guestbook': return <GuestBook />;
      case '/guestbook/sign': return <Suspense fallback={<p className="gb-wait">Laying out the pens…</p>}><GuestEditor /></Suspense>;
      case '/guestbook/admin': return <Suspense fallback={null}><GuestAdmin /></Suspense>;
    }
    const guest = guestPage(path);
    if (guest) return <GuestBook key={guest} open={guest} />;
    const project = projects.find((item) => path === '/work/' + item.slug);
    if (project) return <Project project={project} />;
    const book = books.find((item) => path === '/library/' + item.slug);
    if (book) return <Book book={book} />;
    const note = garden.notes.find((item) => path === '/garden/' + item.slug);
    if (note) return <GardenNote key={note.slug} note={note} />;
    const topic = garden.topics.find((item) => path === '/garden/topics/' + item.slug);
    return topic ? <GardenIndex key={topic.slug} topic={topic.slug} /> : <Lost />;
  }

  // An address with no page behind it: the 404, on the hall's own wall.
  const lost = !!path && !entries.some((entry) => entry.path === path) && !guestPage(path) && path !== '/guestbook/admin';
  const room = lost ? 'lost' : roomOf(path);
  return (
    <div className="site" data-room={room}>
      <a className="skip-link" href="#content">Skip to content</a>
      {hallBuilt && (
        <main ref={homeMain} id={path ? undefined : 'content'} className="page-shell page-shell--room" tabIndex={-1} hidden={!!path} style={path ? { display: 'none' } : undefined}>
          <HomeRoom active={!path} exitFrom={exitFrom} />
        </main>
      )}
      {path && (
        <main ref={main} key={place.url} id="content" className={lost || path === '/about' || path === '/library' || path === '/colophon' || path.startsWith('/guestbook') ? 'page-shell page-shell--room' : 'page-shell'} tabIndex={-1}>
          {page()}
        </main>
      )}
      {/* The guest book's drawing desk takes the whole screen and has its own way back. */}
      {/* The house's own controls (the way back, the light, the sound), one landmark for all of them. */}
      {path !== '/guestbook/sign' && (
        <nav aria-label="The house">
          {path && <RoomExit room={lost ? 'other' : room} />}
          {path && <RoomLightChain />}
          <HouseCorner />
        </nav>
      )}
    </div>
  );
}
