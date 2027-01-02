import { me } from './me';
import gardenFiles from 'virtual:garden-files';
import { books, garden, projects, rooms, shelfLabel } from './house';
import { lettersOf, longDate } from './gardenModel';
import { howManyPaintings } from './paintbox';
// The home page's picture is a photograph of the hall itself (scripts/hall-card.mjs), not drawn here.
import hallCard from './hall-card.json';
// (And that of the hall taken apart: scripts/apart-card.mjs.)
import apartCard from './apart-card.json';

/**
 * Link previews: the picture a page shows when its link is shared (WhatsApp, Telegram, iMessage, X…).
 * Every page has its own, drawn at build time by scripts/share-cards.mjs from what is listed here:
 * the room's colours, a line above the title, the title, a line or two under it, and a picture
 * (a book's cover, a project's screenshot, a note's drawing, an envelope, a room's door).
 *
 * A note in the Garden can have one drawn whole instead: its `preview`, or public/garden/previews/<note>.png (1200x630).
 */
export type Palette = 'home' | 'about' | 'work' | 'library' | 'garden' | 'contact' | 'plain';
export type Picture =
  | { kind: 'portrait' }
  | { kind: 'door'; door: 'about' | 'work' | 'library' | 'garden' | 'plain' }
  /** The Contact page's: who it is to, line by line, and its stamp (src/site/contact/stamps.txt). */
  | { kind: 'envelope'; to: string[]; stamp: string }
  | { kind: 'cover'; src?: string; aspect: number; spine: string; title: string }
  | { kind: 'shot'; src: string }
  | { kind: 'drawing'; src?: string; seed: string };
export type Card = {
  path: string;
  /** Where the picture is served from. */
  image: string;
  /** Drawn by the build (false: a picture made by hand, used as it is). */
  drawn: boolean;
  palette: Palette;
  eyebrow: string;
  title: string;
  text?: string;
  /** A small line at the bottom right (a note's dates). */
  aside?: string;
  picture: Picture;
  alt: string;
};

const site = 'Hassan’s Digital Space';
const file = (path: string) => '/share' + (path || '/home') + '.jpg';
// The picture's address carries a fingerprint of what is on it: apps keep a preview by its picture's
// address, so a retitled page or a book moved to another shelf is fetched afresh. (Bump DESIGN when
// scripts/share-cards.mjs draws differently.)
const DESIGN = 1;
const fingerprint = (value: unknown) => {
  let hash = 2166136261;
  for (const char of JSON.stringify(value) + DESIGN) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return hash.toString(36);
};
const card = (c: Omit<Card, 'image' | 'drawn' | 'alt'> & { alt?: string }): Card => ({
  ...c, image: file(c.path) + '?v=' + fingerprint(c), drawn: true, alt: c.alt ?? site + ': ' + c.title + (c.text ? '. ' + c.text : ''),
});

function build(): Card[] {
  const cards: Card[] = [
    { ...card({ path: '', palette: 'home', eyebrow: 'A personal website', title: site,
      text: 'The things I make, the books I read, and the ideas I’m still thinking through.',
      picture: { kind: 'portrait' },
      alt: 'My hall in afternoon light: four doors (About, Work, Library and Garden), the guest book on its lectern, a clock and a lamp, with my portrait and the name Hassan’s Digital Space.' }),
      image: '/brand/hall-card.jpg?v=' + hallCard.v, drawn: false },
  ];
  for (const room of rooms) {
    const door = room.id as 'about' | 'work' | 'library' | 'garden';
    cards.push(card({ path: '/' + room.id, palette: door, eyebrow: 'Room ' + room.number, title: room.name, text: room.caption, picture: { kind: 'door', door } }));
  }
  for (const p of projects)
    cards.push(card({ path: '/work/' + p.slug, palette: 'work', eyebrow: 'Work · ' + p.group, title: p.title, text: p.description,
      picture: p.still ? { kind: 'shot', src: p.still } : { kind: 'door', door: 'work' } }));
  for (const b of books)
    cards.push(card({ path: '/library/' + b.slug, palette: 'library', eyebrow: 'Library · ' + shelfLabel(b.status), title: b.title, text: 'by ' + b.author,
      picture: { kind: 'cover', src: b.cover, aspect: b.aspect ?? 0.66, spine: b.spine ?? '#6b4a2e', title: b.title } }));
  for (const n of garden.notes) {
    const drawnWhole = n.preview ?? gardenFiles.previews?.[n.slug];
    const c = card({ path: '/garden/' + n.slug, palette: 'garden', eyebrow: 'Garden · ' + n.stage.name + ' ' + n.kind.name.toLowerCase(),
      title: n.title, text: n.summary || undefined, aside: 'Tended ' + longDate(n.tended),
      picture: { kind: 'drawing', src: n.cover, seed: n.slug } });
    cards.push(drawnWhole ? { ...c, image: drawnWhole, drawn: false } : c);
  }
  for (const { date } of lettersOf(garden.room.now).slice(0, 1)) cards.push(card({ path: '/now', palette: 'garden', eyebrow: 'Garden · Now', title: 'What I’m doing now', text: 'What I’d tell a friend I haven’t seen in a year.', aside: 'Written ' + longDate(date), picture: { kind: 'door', door: 'garden' } }));
  cards.push(card({ path: '/garden/follow', palette: 'garden', eyebrow: 'Garden · Follow', title: 'Follow the Garden', text: 'Every note, as it grows, in your feed reader.', picture: { kind: 'door', door: 'garden' } }));
  cards.push(card({ path: '/garden/paintbox', palette: 'garden', eyebrow: 'Garden · The Paintbox', title: 'The Paintbox', text: howManyPaintings + ' small watercolours, to browse and to take with you.', picture: { kind: 'drawing', src: '/garden/drawings/watering-can-night.webp', seed: 'paintbox' } }));
  for (const t of garden.topics) {
    const count = garden.notes.filter((n) => n.topics.some((x) => x.id === t.id)).length;
    cards.push(card({ path: '/garden/topics/' + t.id, palette: 'garden', eyebrow: 'Garden · Topic', title: t.name, text: count + (count === 1 ? ' note' : ' notes') + ' on ' + t.name.toLowerCase() + ', growing in public.', picture: { kind: 'drawing', seed: 'topic-' + t.id } }));
  }
  cards.push(card({ path: '/guestbook', palette: 'library', eyebrow: 'Guest book', title: 'Sign my guest book', text: 'Draw, write, paste a picture: leave a little mark.', picture: { kind: 'door', door: 'plain' } }));
  cards.push(card({ path: '/guestbook/sign', palette: 'library', eyebrow: 'Guest book', title: 'A page, all yours', text: 'Pens, brushes, stickers and pictures.', picture: { kind: 'door', door: 'plain' } }));
  cards.push({ ...card({ path: '/apart', palette: 'plain', eyebrow: 'About this site', title: 'The house, taken apart', picture: { kind: 'door', door: 'plain' },
    alt: 'The hall of my website coming apart into its layers: a sketch of what is behind the wall, a photograph, the walls, a window, four doors, and the page’s own words in front.' }),
    image: '/brand/apart-card.jpg?v=' + apartCard.v, drawn: false });
  cards.push(card({ path: '/uses', palette: 'plain', eyebrow: 'My desk', title: 'What’s on my desk', text: 'The things I work with, drawn from the real ones.', picture: { kind: 'door', door: 'plain' } }));
  cards.push(card({ path: '/contact', palette: 'contact', eyebrow: 'Contact', title: 'Say hello', text: 'Let’s connect like it’s 1995.',
    picture: { kind: 'envelope', to: ['Hassan Siddig', 'hshsdev.pages.dev', 'Saudi Arabia'], stamp: '/stamps/5e586833.webp' } }));
  cards.push(card({ path: '/cv', palette: 'work', eyebrow: 'CV', title: me.name, text: 'My CV, as a PDF to take with you, or awake.', picture: { kind: 'door', door: 'work' } }));
  cards.push(card({ path: '/accessibility', palette: 'plain', eyebrow: 'Accessibility', title: 'Accessibility', text: 'Keyboard navigation, motion and reading preferences.', picture: { kind: 'door', door: 'plain' } }));
  cards.push(card({ path: '/colophon', palette: 'plain', eyebrow: 'Colophon', title: 'How this home was made', text: 'The artwork, typefaces and sounds in it.', picture: { kind: 'door', door: 'plain' } }));
  return cards;
}

export const shareCards = build();
const byPath = new Map(shareCards.map((c) => [c.path, c]));
export const cardFor = (path: string) => byPath.get(path) ?? byPath.get('')!;
