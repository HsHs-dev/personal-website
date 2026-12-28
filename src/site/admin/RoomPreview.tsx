import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import type { About } from '../../content/aboutModel';
import gardenFiles from 'virtual:garden-files';
import { buildGarden, type GardenRoom } from '../../content/gardenModel';
import { books as shelves, type Book as BookItem } from '../../content/house';
import type { Shelf } from '../../content/libraryModel';
import { parseMarkdown } from '../../content/markdown';
import { wayTo, type Sections, type WorkRoom } from '../../content/workModel';
import { AboutJourney } from '../about/AboutJourney';
import { CvContext, understand } from '../cv/model';
import type { CvFile } from '../cv/read';
import { GardenIndex } from '../garden/GardenIndex';
import { askRings } from '../home/useDoorbell';
import { FrontPage, Folded } from '../paper/Newspaper';
import { storiesOf, type Guests } from '../paper/facts';
import type { Paper } from '../../content/hallModel';
import { GardenNote } from '../garden/GardenNote';
import { NowPage } from '../garden/NowPage';
import { LibraryShelf } from '../library/LibraryShelf';
import { Book } from '../Rooms';
import { setTheme, type Theme } from '../theme';
import { Borrowed, type Shown } from '../pictures';
import { Project } from '../work/Project';
import { Work } from '../work/Work';

/** What the form tells the room in the frame: how it would look now, and which step to walk to. */
export type Tell = {
  room?: About; walkTo?: { step: number };
  library?: { books: BookItem[]; shelves: Shelf[]; /** The book in the form: drawn out, or its page. */ show: string | null; page: boolean };
  work?: { room: WorkRoom; groups: Sections; /** Pictures that are only at the desk yet. */ pictures: Record<string, Shown>; /** The project in the form: its row, or its page. */ show: string | null; page: string | null };
  garden?: { room: GardenRoom; /** Every note, as it is written. */ sources: Record<string, string>; pictures: Record<string, Shown>; show: string | null; page: boolean; /** The Now page instead. */ now: boolean };
  hall?: { paper: Paper; pictures: Record<string, Shown> };
  /** A new CV, as its page would be; null: back to the room. */ cv?: { file: CvFile; groups: Sections } | null;
  theme?: Theme;
};
/** Shows where something is, once it is drawn. */
const find = (selector: string) => { const timer = window.setTimeout(() => document.querySelector(selector)?.scrollIntoView({ block: 'center', behavior: 'instant' }), 50); return () => clearTimeout(timer); };

function GardenPreview({ room, sources, pictures, show, page, now }: NonNullable<Tell['garden']>) {
  const garden = useMemo(() => buildGarden(sources, { room, books: shelves, covers: gardenFiles.covers }), [room, sources]), note = garden.notes.find(({ slug }) => slug === show), isPage = page && !!note;
  useEffect(() => { if (show && !isPage) return find(`.garden a[href="/garden/${CSS.escape(show)}"]`); }, [show, isPage]);
  useEffect(() => { if (isPage) window.scrollTo({ top: 0, behavior: 'instant' }); }, [isPage, show]);
  return <Borrowed value={pictures}>{now ? <NowPage garden={garden} /> : isPage ? <GardenNote key={show} note={note} garden={garden} /> : <GardenIndex garden={garden} />}</Borrowed>;
}

function WorkPreview({ room, groups, pictures, show, page }: NonNullable<Tell['work']>) {
  const project = groups.flatMap(({ projects }) => projects).find(({ slug }) => slug === show), way = project && wayTo(project), blocks = useMemo(() => (page === null ? undefined : parseMarkdown(page)), [page]);
  const isPage = page !== null && !!project;
  // Its row, where it is now.
  useEffect(() => {
    if (isPage || !way) return;
    return find(`.apps li:has(h3 a[href="${CSS.escape(way)}"])`);
  }, [way, isPage, groups]);
  useEffect(() => { if (isPage) window.scrollTo({ top: 0, behavior: 'instant' }); }, [isPage, show]);
  return <Borrowed value={pictures}>{isPage ? <Project key={show} project={project} groups={groups} blocks={blocks} /> : <Work room={room} groups={groups} />}</Borrowed>;
}

const Cv = lazy(() => import('../cv/Cv').then((m) => ({ default: m.Cv })));
function CvPreview({ file, groups }: NonNullable<Tell['cv']>) {
  const cv = useMemo(() => understand(file, groups), [file, groups]);
  return <CvContext value={cv}><Suspense fallback={null}><Cv trial /></Suspense></CvContext>;
}

/** The newspaper: as it lies on the floor, and as it is read. */
function PaperPreview({ paper, pictures }: NonNullable<Tell['hall']>) {
  const [guests, setGuests] = useState<Guests>({ names: ['A visitor'], total: 1 }), [now] = useState(() => new Date());
  useEffect(() => { void fetch('/api/guestbook/pages?limit=7').then(async (res) => { const { pages, total } = (await res.json()) as { pages: { name: string }[]; total: number }; if (pages.length) setGuests((had) => ({ ...had, names: pages.map(({ name }) => name), total })); }).catch(() => {}); void askRings().then((rings) => { if (rings) setGuests((had) => ({ ...had, rings })); }); }, []);
  const stories = storiesOf(paper, now, guests);
  return (
    <Borrowed value={pictures}>
      <div className="paper-trial">
        {!paper.shown && <p>It isn’t in the hall now.</p>}
        <div className="hall-paper"><Folded paper={paper} stories={stories} now={now} /></div>
        <div className="paper-hand"><FrontPage paper={paper} stories={stories} now={now} held /></div>
      </div>
    </Borrowed>
  );
}

/** The room itself, in a frame beside the form (roomParts.tsx), showing what is written there before it is published. */
export default function RoomPreview() {
  const [told, setTold] = useState<Tell>({});
  useEffect(() => {
    if (window.parent === window) return;
    const listen = (event: MessageEvent<Tell>) => {
      if (event.origin !== location.origin || event.source !== window.parent) return;
      if (event.data.theme) setTheme(event.data.theme);
      setTold((was) => ({ ...was, ...event.data }));
    };
    // Links stay where they are: this is a place to look, not to go.
    const stay = (event: MouseEvent) => { if ((event.target as Element).closest('a')) event.preventDefault(); };
    window.addEventListener('message', listen);
    document.addEventListener('click', stay, { capture: true });
    window.parent.postMessage('ready', location.origin);
    return () => { window.removeEventListener('message', listen); document.removeEventListener('click', stay, { capture: true }); };
  }, []);
  if (told.cv) return <CvPreview {...told.cv} />;
  if (told.hall) return <PaperPreview {...told.hall} />;
  if (told.garden) return <div className="page-shell"><GardenPreview {...told.garden} /></div>;
  if (told.work) return <WorkPreview {...told.work} />;
  if (told.library) {
    const { books, shelves, show, page } = told.library, book = page && books.find(({ slug }) => slug === show);
    if (book) return <div className="page-shell"><Book book={book} shelves={shelves} /></div>;
    // (The shelf measures its books once: with others on it, or thicker ones, it is a new shelf.)
    return <LibraryShelf key={books.map(({ slug, status, pages, aspect }) => [slug, status, pages, aspect]).join()} books={books} shelves={shelves} show={show ?? undefined} />;
  }
  return told.room ? <AboutJourney room={told.room} walkTo={told.walkTo} /> : null;
}
