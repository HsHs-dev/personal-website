import { useEffect, useId, useRef, useState } from 'react';
import { BEND, bends, lens } from './lens';

/**
 * The glass of a bar, in three layers. Lowest, a clear sheet whose rim bends the page like the edge of a lens
 * (lens.ts; in Chromium only). On it the frost, so the names can be read: it reaches past the bar on every side, so
 * it takes colour from what is near it and not only from what is behind it, and is then cut back to the bar's shape
 * (after Josh W. Comeau, joshwcomeau.com/css/backdrop-filter). Over both the light, which follows the pointer.
 */
export function Glass() {
  const body = useRef<HTMLElement>(null), light = useRef<HTMLElement>(null);
  const id = 'lens' + useId().replace(/\W/g, '');
  const [rim, setRim] = useState<ReturnType<typeof lens> | null>(null);

  useEffect(() => {
    if (!bends()) return;
    const bar = body.current!.parentElement!;
    const cut = () => {
      const width = bar.offsetWidth, height = bar.offsetHeight;
      if (width && height) setRim((was) => (was?.width === width && was.height === height ? was : lens(width, height)));
    };
    const sized = new ResizeObserver(cut);
    sized.observe(bar);
    return () => sized.disconnect();
  }, []);

  // The light in the rim turns towards the pointer, and there is a little of it under the pointer itself.
  useEffect(() => {
    const shine = light.current!, bar = shine.parentElement!;
    let frame = 0;
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = bar.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
        shine.style.setProperty('--x', x + 'px');
        shine.style.setProperty('--y', y + 'px');
        const over = x > 0 && y > 0 && x < box.width && y < box.height;
        if (over) shine.dataset.on = ''; else delete shine.dataset.on;
      });
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(frame); };
  }, []);

  return (
    <>
      {rim && (
        <>
          <svg className="glass-lens" width="0" height="0" aria-hidden="true">
            <filter id={id} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="0" y="0" width={rim.width} height={rim.height} colorInterpolationFilters="sRGB">
              <feImage href={rim.map} x="0" y="0" width={rim.width} height={rim.height} preserveAspectRatio="none" result="map" />
              <feDisplacementMap in="SourceGraphic" in2="map" scale={BEND * 2} xChannelSelector="R" yChannelSelector="G" />
              <feGaussianBlur stdDeviation="0.9" />
            </filter>
          </svg>
          <i className="glass-rim" style={{ backdropFilter: `url(#${id}) saturate(160%) brightness(var(--lit))` }} aria-hidden="true" />
        </>
      )}
      <i className="glass" ref={body} data-rim={rim ? '' : undefined} aria-hidden="true" />
      <i className="glass-light" ref={light} aria-hidden="true" />
    </>
  );
}
