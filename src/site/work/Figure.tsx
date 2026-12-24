import { useState } from 'react';
import type { Block } from '../../content/markdown';
import type { Project } from '../../content/house';
import { Digits } from './figures/Digits';
import { History } from './figures/History';
import { KeyPad } from './figures/KeyPad';
import { Challenges, Instruction, Moods, Notes, SerialLine, SourceFiles } from './figures/ladder';
import { LiveFrame } from './figures/LiveFrame';
import { Projection } from './figures/Projection';
import { RequestTrace } from './figures/RequestTrace';
import { Triangle } from './figures/Triangle';
import { usePicture, type Shown } from './pictures';

/** The drawings a page can ask for, as ![what to do with it](figure:notes). */
const figures: Record<string, () => React.ReactNode> = {
  notes: () => <Notes />, keypad: () => <KeyPad />, moods: () => <Moods />, triangle: () => <Triangle />, projection: () => <Projection />, digits: () => <Digits />, serial: () => <SerialLine />,
  instruction: () => <Instruction />, history: () => <History />, request: () => <RequestTrace />, files: () => <SourceFiles />, challenges: () => <Challenges />,
};
const Drawing = ({ name }: { name: string }) => figures[name]?.() ?? null;
/** What each of them is, for choosing one at the desk. Some draw a project of their own and say little beside another. */
// eslint-disable-next-line react-refresh/only-export-components -- it belongs to the drawings.
export const FIGURES: Record<string, string> = {
  notes: 'Memory Sequence’s notes', keypad: 'Memory Sequence’s keypad', moods: 'Brutal Tomato’s three colours', triangle: 'A turning triangle', projection: 'A cube to drag', digits: 'A digit to draw', serial: 'A serial line',
  instruction: 'A machine instruction', history: 'A Git history', request: 'A request, step by step', files: 'Files of source', challenges: 'The Frontend Mentor challenges',
};
/** What is on a project's large card: one of the drawings, or a picture. */
export function CardArt({ project: { card } }: { project: Project }) {
  const pictureAt = usePicture(), name = /^figure:(.+)$/.exec(card ?? '')?.[1];
  if (!card) return null;
  if (name) return <Drawing name={name} />;
  const { src, width, height } = pictureAt(card);
  return <img className="card-picture" src={src} alt="" width={width} height={height} loading="lazy" />;
}

/** A recording. It plays by itself, unless less motion was asked for, and it can always be stopped. */
function Moving({ src, moving, alt, width, height }: Shown & { alt: string }) {
  const [playing, setPlaying] = useState(() => typeof matchMedia === 'undefined' || !matchMedia('(prefers-reduced-motion: reduce)').matches);
  return (
    <div className="moving">
      <img src={playing ? moving : src} alt={alt} width={width} height={height} loading="lazy" />
      <button type="button" className="pill pill--quiet" data-press="hi75-soft" onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
    </div>
  );
}

export function Figure({ block, project }: { block: Extract<Block, { kind: 'image' }>; project: Project }) {
  const name = /^figure:(.+)$/.exec(block.src)?.[1], pictureAt = usePicture();
  if (name) {
    const drawing = name === 'live' ? project.live && <LiveFrame still={project.still && pictureAt(project.still).src} title={project.title} url={project.live} /> : <Drawing name={name} />;
    return <figure className={'figure figure--' + name}>{drawing}{block.alt && <figcaption>{block.alt}</figcaption>}</figure>;
  }
  const { src, width = 1600, height = 1000, moving } = pictureAt(block.src);
  // A small recording is not blown up: it is shown at most at twice its size.
  return (
    <figure className="figure figure--picture" style={{ maxWidth: Math.min(1000, width * (moving ? 1.6 : 1)) }}>
      {moving ? <Moving src={src} moving={moving} alt={block.alt} width={width} height={height} /> : <img src={src} alt={block.alt} width={width} height={height} loading="lazy" />}
    </figure>
  );
}
