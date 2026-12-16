import { useId } from 'react';
import { RUG_H, RUG_W, foldGeometry } from './rugFold';

/**
 * A Sadu-style woven rug, drawn as SVG: a red field, black and cream bands,
 * a row of stepped diamonds and ochre teeth, with fringe at both short ends.
 * Purely decorative.
 */
const RED = '#9a2f20';
const DEEP = '#2b1a14';
const CREAM = '#f1e3c6';
const OCHRE = '#d89a3c';

const W = RUG_W;
const H = RUG_H;
const x0 = 24; // fringe width on each side
const inner = W - x0 * 2;

function teeth(y: number, size: number, color: string, flip = false) {
  const count = Math.floor(inner / size);
  const step = inner / count;
  let d = '';
  for (let i = 0; i < count; i++) {
    const x = x0 + i * step;
    d += flip ? `M${x} ${y}L${x + step / 2} ${y - size * 0.8}L${x + step} ${y}Z` : `M${x} ${y}L${x + step / 2} ${y + size * 0.8}L${x + step} ${y}Z`;
  }
  return <path d={d} fill={color} />;
}

function diamonds(cy: number, size: number) {
  const count = 9;
  const step = inner / count;
  const shapes = [];
  for (let i = 0; i < count; i++) {
    const cx = x0 + step * (i + 0.5);
    const s = size;
    // A stepped diamond: the woven look comes from stairs, not smooth diagonals.
    const steps = 4;
    const unit = s / steps;
    let outer = `M${cx} ${cy - s}`;
    for (let k = 0; k < steps; k++) outer += `h${unit}v${unit}`;
    for (let k = 0; k < steps; k++) outer += `h-${unit}v${unit}`;
    for (let k = 0; k < steps; k++) outer += `h-${unit}v-${unit}`;
    for (let k = 0; k < steps; k++) outer += `h${unit}v-${unit}`;
    shapes.push(<path key={'o' + i} d={outer + 'Z'} fill={i % 2 ? CREAM : DEEP} />);
    shapes.push(<rect key={'c' + i} x={cx - unit * 0.6} y={cy - unit * 0.6} width={unit * 1.2} height={unit * 1.2} fill={i % 2 ? RED : OCHRE} />);
  }
  return shapes;
}

function fringe(x: number, dir: 1 | -1) {
  const lines = [];
  for (let y = 10; y < H - 6; y += 7) lines.push(<line key={y} x1={x} y1={y} x2={x + dir * (x0 - 4)} y2={y + (y % 2 ? 2 : -1)} stroke={CREAM} strokeWidth="2.2" strokeLinecap="round" opacity=".85" />);
  return lines;
}

export function Rug({ className, foldable = false }: { className?: string; foldable?: boolean }) {
  const id = useId().replace(/:/g, '');
  const flat = foldGeometry(0);
  if (!foldable) return <svg className={className} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false"><RugArt /></svg>;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false" overflow="visible">
      <defs>
        <clipPath id={`${id}-body`}><polygon className="fold-body" points={flat.body} /></clipPath>
        <clipPath id={`${id}-corner`}><polygon className="fold-corner" points={flat.corner} /></clipPath>
        <filter id={`${id}-lift`} x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="4" dy="5" stdDeviation="4" floodColor="#1e0800" floodOpacity="0.55" /></filter>
      </defs>
      {/* Chalked on the boards under the rug: seen only where the corner has been turned back. */}
      <g className="rug-hint" fontFamily="Sriracha, cursive" fontSize="34" fill="#fbe8cc" filter="url(#chalk)" transform="rotate(-5 60 270)">
        <text x="12" y="252">Konami</text>
        <text x="16" y="289">code</text>
      </g>
      <g clipPath={`url(#${id}-body)`}><RugArt /></g>
      {/* The flap: the corner, reflected over the crease. Its back shows the same weave, in shade. */}
      <g className="fold-flap" transform={flat.flap} filter={`url(#${id}-lift)`}>
        <g clipPath={`url(#${id}-corner)`}><RugArt /></g>
      </g>
      <polygon className="fold-shade" points={flat.shade} fill="#2a0c04" opacity="0.38" />
      <line className="fold-crease" {...flat.crease} stroke="#ffd9b0" strokeOpacity="0.55" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function RugArt() {
  const band = (y: number, h: number, color: string) => <rect x={x0} y={y} width={inner} height={h} fill={color} />;
  return (
    <>
      {fringe(x0, -1)}
      {fringe(W - x0, 1)}
      {band(0, H, RED)}
      {band(0, 16, DEEP)}
      {band(16, 8, CREAM)}
      {band(24, 10, DEEP)}
      {teeth(34, 16, OCHRE)}
      {band(H - 16, 16, DEEP)}
      {band(H - 24, 8, CREAM)}
      {band(H - 34, 10, DEEP)}
      {teeth(H - 34, 16, OCHRE, true)}
      {band(86, 6, CREAM)}
      {band(H - 92, 6, CREAM)}
      {diamonds(H / 2, 46)}
      {band(118 - 70, 4, DEEP)}
      {band(H - 52, 4, DEEP)}
    </>
  );
}
