/* eslint-disable react-refresh/only-export-components -- the plants, and what the desk says of them. */
import { useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { readOutline } from '../../content/aboutModel';
import { bedOf, type GardenNote, type GardenRoom, type Stage, type Stamp as Rubber } from '../../content/gardenModel';
import { usePicture } from '../pictures';

/** What can grow here, on a sheet of 24. A phase names one of these, or brings an outline of its own. */
const drawings: Record<string, ReactNode> = {
  seed: <><path d="M12 14c-3 0-4.5-1.8-4.5-4S10 5 12 3c2 2 4.5 4.8 4.5 7s-1.5 4-4.5 4z" /><path d="M4 18h16M7 21h10" /></>,
  sprout: <><path d="M12 21v-8" /><path d="M12 13c0-4-3-6-7-6 0 4 3 6 7 6z" /><path d="M12 11c0-3 2.5-5 6-5 0 3-2.5 5-6 5z" /></>,
  bud: <><path d="M12 21V10" /><path d="M12 10c-2.5 0-4-2-4-4.5C8 3 12 2 12 2s4 1 4 3.5C16 8 14.5 10 12 10z" /><path d="M12 16c-2 0-4-1-5-3" /><path d="M12 18c2 0 4-1 5-3" /></>,
  leaf: <><path d="M5 20C4 11 9 4 20 4c0 11-6 16-13 14" /><path d="M5 20c2-5 5-8 9-10" /></>,
  flower: <><path d="M12 22v-8.2" /><circle cx="12" cy="8" r="1.5" /><circle cx="12.0" cy="4.3" r="2.2" /><circle cx="15.52" cy="6.86" r="2.2" /><circle cx="14.17" cy="10.99" r="2.2" /><circle cx="9.83" cy="10.99" r="2.2" /><circle cx="8.48" cy="6.86" r="2.2" /><path d="M12 20c2.5 0 4-1.2 5-3.4" /></>,
  tulip: <><path d="M12 22v-9" /><path d="M12 13c-3 0-5-2-5-5V4l2.5 2L12 3l2.5 3L17 4v4c0 3-2 5-5 5z" /><path d="M12 20c-3 0-5-2-6-5M12 20c3 0 5-2 6-5" /></>,
  mushroom: <><path d="M4 12c0-5 3.5-8 8-8s8 3 8 8z" /><path d="M9.5 12c0 4-.5 6-1.5 8h8c-1-2-1.5-4-1.5-8" /><path d="M9 8h.01M14 7h.01" /></>,
  cactus: <><path d="M9.5 21V6a2.5 2.5 0 0 1 5 0v15" /><path d="M9.5 14H7a2 2 0 0 1-2-2v-2M14.5 12H17a2 2 0 0 0 2-2V8M7 21h10" /></>,
  fruit: <><path d="M12 8c-4-2.5-7 0-7 4.5S8.5 21 12 20c3.5 1 7-3 7-7.5S16 5.5 12 8z" /><path d="M12 8c0-2 .5-4 2.5-5" /></>,
  wheat: <><path d="M12 22V6" /><path d="M12 6c-1.5-1-1.5-3 0-4 1.5 1 1.5 3 0 4zM12 11c-3 0-4-1.5-4-4 2.5 0 4 1 4 4zM12 11c3 0 4-1.5 4-4-2.5 0-4 1-4 4zM12 16c-3 0-4-1.5-4-4 2.5 0 4 1 4 4zM12 16c3 0 4-1.5 4-4-2.5 0-4 1-4 4z" /></>,
  tree: <><path d="M12 22v-5" /><path d="M12 2 6 10h3l-4 7h14l-4-7h3z" /></>,
  oak: <><path d="M12 22v-8M12 18l3-2" /><path d="M7 15a4 4 0 0 1-1-7.8A5 5 0 0 1 15.5 5 4.5 4.5 0 0 1 18 13.5c-.7 1-2 1.5-3 1.5z" /></>,
  palm: <><path d="M11 22c0-5 .5-9 2-13" /><path d="M13 9c-3-3-6-3-9-1M13 9c-2-4-1-6 1-7M13 9c3-3 6-2 8 0M13 9c3 0 5 2 5 5M13 9c-3 0-5 2-6 5" /></>,
  fallen: <><path d="M12 3c1.5 2 2 3 2 4l3-1-.5 3.5L20 11l-3 2 .5 2.5L12 15l-5.5.5L7 13l-3-2 3.5-1.5L7 6l3 1c0-1 .5-2 2-4z" /><path d="M12 10v11" /></>,
  resting: <><path d="M4 19h16" /><path d="M8 19c0-3 1.5-5 4-5s4 2 4 5" /><path d="M9 4h4l-4 4h4M15.5 8h3l-3 3h3" /></>,
};
export const PLANTS: Record<string, string> = { seed: 'Seed', sprout: 'Sprout', bud: 'Bud', leaf: 'Leaf', flower: 'Flower', tulip: 'Tulip', mushroom: 'Mushroom', cactus: 'Cactus', fruit: 'Fruit', wheat: 'Wheat', tree: 'Fir', oak: 'Oak', palm: 'Palm', fallen: 'Fallen leaf', resting: 'Resting' };

/** A phase of growth, as its little plant. */
export function Plant({ stage: { plant }, size = 22 }: { stage: Pick<Stage, 'plant'>; size?: number }) {
  const mine = drawings[plant] ? null : readOutline(plant);
  return (
    <svg className="plant" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {drawings[plant] ?? (Array.isArray(mine) ? <path transform="translate(12 15.9) scale(0.35)" strokeWidth="4.9" d={mine.map((stroke) => 'M' + stroke.map((point) => point.join(' ')).join('L')).join('')} /> : drawings.sprout)}
    </svg>
  );
}
/** A colour of its own, for a phase that has one. (garden.css makes it dark or light enough to be read.) */
const tint = (colour?: string) => (colour ? { style: { '--tint': colour } as CSSProperties, 'data-tint': '' } : {});
/** The plant in its pot. */
export const Pot = ({ stage, size }: { stage: Stage; size?: number }) => <span className={'garden-pot is-' + stage.ink} role="img" aria-label={stage.name} {...tint(stage.colour)}><Plant stage={stage} size={size} /></span>;

/** A phase's label, inked as the room says: a dashed outline, pale, or full. */
export function Stamp({ stage, words = false }: { stage: Stage; words?: boolean }) {
  return (
    <span className={'stamp is-' + stage.ink} {...tint(stage.colour)}>
      <Plant stage={stage} />
      {stage.name}
      {words && stage.words && <span className="stamp-words"> · {stage.words.replace(/^\p{Lu}(?!\p{Lu})/u, (letter) => letter.toLowerCase())}</span>}
    </span>
  );
}

/** The key to the phases. The one that a note is in now is marked. */
export function StageKey({ stages, now }: { stages: Stage[]; now: Stage }) {
  return (
    <ul className="stage-key">
      {stages.map((stage) => (
        <li key={stage.id} aria-current={stage.id === now.id ? 'step' : undefined}><Stamp stage={stage} />{stage.words && <span dir="auto">{stage.words}</span>}</li>
      ))}
    </ul>
  );
}

/** How a stamp fell on the paper: never quite straight, and always the same on the same note. */
const lean = (words: string) => { let n = 7; for (const char of words) n = (n * 31 + char.charCodeAt(0)) >>> 0; return (n % 15) - 7; };
/** Rubber stamps, pressed on a note. */
export function Pressed({ stamps, on }: { stamps: Rubber[]; on: string }) {
  return stamps.length > 0 && (
    <ul className="pressed" aria-label="Stamps">
      {stamps.map(({ id, words, means, colour, shape, mark }) => (
        <li key={id} className={'rubber rubber--' + shape} title={means} style={{ '--ink-pad': colour, rotate: lean(on + id) + 'deg' } as CSSProperties}><span>{mark && <i aria-hidden="true">{mark}</i>}<b dir="auto">{words}</b></span></li>
      ))}
    </ul>
  );
}

/** The way back: a wooden board that points there. */
export const BackSign = ({ children }: { children: string }) => <a className="garden-sign" href="/garden" aria-label={'Back to ' + children} data-press="hi75-soft"><span dir="auto">{children}</span></a>;

/** The paintings beside headings (scripts/garden-paint.py). A section of the front page takes them in turn. */
export const DRAWN = ['tulip', 'mushroom', 'fir', 'butterfly', 'snail'] as const;
export const Drawing = ({ of }: { of: 'can' | 'pot' | 'root' | (typeof DRAWN)[number] }) => <i className="garden-drawing" style={{ '--day': `url(/garden/paint/${of}.webp)`, '--night': `url(/garden/paint/${of}-night.webp)` } as CSSProperties} aria-hidden="true" />;

/**
 * A note's cover: its drawing (given at the desk, or public/garden/covers/<note>.png, .jpg, .webp or .svg) if there
 * is one; otherwise one of four painted beds, always the same for the same note, with a pencil note that a drawing is coming.
 */
export function Cover({ note, room }: { note: GardenNote; room: GardenRoom }) {
  const pictureAt = usePicture();
  if (note.cover) return <img className="garden-cover" src={pictureAt(note.cover).src} alt="" loading="lazy" decoding="async" />;
  return (
    <span className="garden-cover garden-sketch" data-bed={bedOf(note.slug)} {...tint(note.colour)}>
      {room.words.drawing && <span className="sketch-note" aria-hidden="true">{room.words.drawing}</span>}
    </span>
  );
}

const noChange = () => () => {};
const mac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** The button that opens the Garden's search, with its shortcut. */
export function SearchButton({ onOpen }: { onOpen: () => void }) {
  // "⌘K" on a Mac, "Ctrl K" elsewhere (the page is first drawn without knowing which).
  const shortcut = useSyncExternalStore(noChange, () => (mac() ? '⌘K' : 'Ctrl K'), () => 'Ctrl K');
  return (
    <button type="button" className="garden-chip garden-search-open" onClick={onOpen} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K /" data-press="hi75-soft">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
      Search
      <kbd aria-hidden="true">{shortcut}</kbd>
    </button>
  );
}
