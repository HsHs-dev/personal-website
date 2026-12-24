import { useState } from 'react';
import type { Shown } from './pictures';

/** A recording. It plays by itself, unless less motion was asked for, and it can always be stopped. */
export function Moving({ src, moving, alt, width, height }: Shown & { alt: string }) {
  const [playing, setPlaying] = useState(() => typeof matchMedia === 'undefined' || !matchMedia('(prefers-reduced-motion: reduce)').matches);
  return (
    <div className="moving">
      <img src={playing ? moving : src} alt={alt} width={width} height={height} loading="lazy" />
      <button type="button" className="pill pill--quiet" data-press="hi75-soft" onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
    </div>
  );
}
