import { useSyncExternalStore } from 'react';
import type { GardenNote, Stage } from '../../content/gardenModel';
import { stageNames as names, stageWords } from '../../content/gardenModel';


/** A growth stage as a little plant: a sprout, a bud, a tree. */
export function Plant({ stage, size = 22 }: { stage: Stage; size?: number }) {
  return (
    <svg className="plant" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {stage === 'seedling' && <><path d="M12 21v-8" /><path d="M12 13c0-4-3-6-7-6 0 4 3 6 7 6z" /><path d="M12 11c0-3 2.5-5 6-5 0 3-2.5 5-6 5z" /></>}
      {stage === 'budding' && <><path d="M12 21V10" /><path d="M12 10c-2.5 0-4-2-4-4.5C8 3 12 2 12 2s4 1 4 3.5C16 8 14.5 10 12 10z" /><path d="M12 16c-2 0-4-1-5-3" /><path d="M12 18c2 0 4-1 5-3" /></>}
      {stage === 'evergreen' && <><path d="M12 22v-5" /><path d="M12 2 6 10h3l-4 7h14l-4-7h3z" /></>}
    </svg>
  );
}

/** A stage's stamp: a seedling's dashed outline, budding's pale green, evergreen's dark. */
export function Stamp({ stage, words = false }: { stage: Stage; words?: boolean }) {
  return (
    <span className={'stamp is-' + stage}>
      <Plant stage={stage} />
      {names[stage]}
      {words && <span className="stamp-words"> · {stageWords[stage].toLowerCase()}</span>}
    </span>
  );
}

/** The key to the stamps. */
export function StageKey() {
  return (
    <ul className="stage-key">
      {(['seedling', 'budding', 'evergreen'] as const).map((stage) => (
        <li key={stage}><Stamp stage={stage} /><span>{stageWords[stage]}</span></li>
      ))}
    </ul>
  );
}

/** A sketch from a note's name: two wandering lines and three dots, the same every time. */
function sketch(slug: string) {
  let seed = 0;
  for (const char of slug) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const line = (y: number) => {
    let d = 'M20 ' + y, x = 20;
    while (x < 500) { x += 40 + random() * 50; y = Math.max(40, Math.min(190, y + (random() - 0.5) * 90)); d += 'H' + x.toFixed(0) + 'V' + y.toFixed(0); }
    return d;
  };
  const lines = [line(170), line(120)];
  const dots = Array.from({ length: 3 }, () => [80 + random() * 360, 50 + random() * 120]);
  return { lines, dots };
}

/**
 * A note's cover: its drawing (public/garden/covers/<note>.png, .jpg, .webp or .svg) if there is one;
 * otherwise a sketch made from its name, with a pencil note that a drawing is coming.
 */
export function Cover({ note }: { note: GardenNote }) {
  if (note.cover) return <img className="garden-cover" src={note.cover} alt="" loading="lazy" decoding="async" />;
  const { lines, dots } = sketch(note.slug);
  return (
    <span className="garden-cover garden-sketch">
      <svg viewBox="0 0 520 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="520" height="220" className="sketch-ground" />
        <path d={lines[0]} className="sketch-line" />
        <path d={lines[1]} className="sketch-line is-gold" />
        {dots.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" className="sketch-dot" />)}
      </svg>
      <span className="sketch-note" aria-hidden="true">a drawing is coming</span>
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
