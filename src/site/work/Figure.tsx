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
import { pictures } from './pages';

/** The drawings a page can ask for, as ![what to do with it](figure:notes). */
const figures: Record<string, () => React.ReactNode> = {
  notes: () => <Notes />, keypad: () => <KeyPad />, moods: () => <Moods />, triangle: () => <Triangle />, projection: () => <Projection />, digits: () => <Digits />, serial: () => <SerialLine />,
  instruction: () => <Instruction />, history: () => <History />, request: () => <RequestTrace />, files: () => <SourceFiles />, challenges: () => <Challenges />,
};
export const Drawing = ({ name }: { name: string }) => figures[name]?.() ?? null;

/** A recording. It plays by itself, unless less motion was asked for, and it can always be stopped. */
function Moving({ src, alt, width, height }: { src: string; alt: string; width: number; height: number }) {
  const [playing, setPlaying] = useState(() => typeof matchMedia === 'undefined' || !matchMedia('(prefers-reduced-motion: reduce)').matches);
  return (
    <div className="moving">
      <img src={playing ? src.replace(/\.webp$/, '-moving.webp') : src} alt={alt} width={width} height={height} loading="lazy" />
      <button type="button" className="pill pill--quiet" data-press="hi75-soft" onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
    </div>
  );
}

export function Figure({ block, project }: { block: Extract<Block, { kind: 'image' }>; project: Project }) {
  const name = /^figure:(.+)$/.exec(block.src)?.[1];
  if (name) {
    const drawing = name === 'live' ? project.live && <LiveFrame slug={project.slug} title={project.title} url={project.live} /> : <Drawing name={name} />;
    return <figure className={'figure figure--' + name}>{drawing}{block.alt && <figcaption>{block.alt}</figcaption>}</figure>;
  }
  const size = pictures[block.src] ?? { width: 1600, height: 1000 };
  // A small recording is not blown up: it is shown at most at twice its size.
  return (
    <figure className="figure figure--picture" style={{ maxWidth: Math.min(1000, size.width * (size.moving ? 1.6 : 1)) }}>
      {size.moving ? <Moving src={block.src} alt={block.alt} width={size.width} height={size.height} /> : <img src={block.src} alt={block.alt} width={size.width} height={size.height} loading="lazy" />}
    </figure>
  );
}
