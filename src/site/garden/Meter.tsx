import { useImperativeHandle, useRef, type Ref } from 'react';
import { WHEELS, wheelsAt } from '../../content/water';

const figures = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
export type MeterHandle = { show: (cans: number) => void };

/**
 * A water meter: black wheels for whole cans, a red one for tenths, and a star that turns while water goes through.
 * It is moved by hand, many times a second, so React doesn't draw it again.
 */
export function Meter({ ref }: { ref: Ref<MeterHandle> }) {
  const wheels = useRef<(HTMLSpanElement | null)[]>([]), star = useRef<SVGSVGElement>(null);
  useImperativeHandle(ref, () => ({
    show(cans) {
      wheelsAt(cans).forEach((place, i) => { const wheel = wheels.current[i]; if (wheel) wheel.style.transform = `translateY(${-place * 100 / figures.length}%)`; });
      star.current!.style.transform = `rotate(${(cans % 1) * 360 * 2}deg)`;
    },
  }), []);
  return (
    <span className="meter" aria-hidden="true">
      <span className="meter-name">cans of water</span>
      <span className="meter-window">{WHEELS.map((power, i) => <span key={power} className={power < 0 ? 'is-red' : undefined}><span ref={(it) => { wheels.current[i] = it; }}>{figures.map((figure, k) => <b key={k}>{figure}</b>)}</span></span>)}</span>
      <svg ref={star} className="meter-star" viewBox="-10 -10 20 20"><path d="M0-9 2.2-3.8 7.8-4.5 4.4 0 7.8 4.5 2.2 3.8 0 9-2.2 3.8-7.8 4.5-4.4 0-7.8-4.5-2.2-3.8Z" /></svg>
    </span>
  );
}
