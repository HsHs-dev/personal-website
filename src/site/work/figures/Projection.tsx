import { useRef, useState, type PointerEvent } from 'react';
import { colour } from './colours';

// The cube in tsoding-formula's main.lua: eight corners, a quarter out from the middle.
const corners = [[1, 1, 1], [-1, 1, 1], [-1, -1, 1], [1, -1, 1], [1, 1, -1], [-1, 1, -1], [-1, -1, -1], [1, -1, -1]].map((c) => c.map((n) => n / 4));
const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];

/** A cube on a flat screen: divide x and y by how far away the corner is, and that is all. */
export function Projection() {
  const [distance, setDistance] = useState(1);
  const [turn, setTurn] = useState(0.6);
  const from = useRef({ x: 0, turn: 0 });
  const points = corners.map(([x, y, z]) => {
    const deep = x * Math.sin(turn) + z * Math.cos(turn) + distance;
    return [200 + ((x * Math.cos(turn) - z * Math.sin(turn)) / deep) * 200, 150 - (y / deep) * 200, deep] as const;
  });
  const near = points.reduce((best, p, i) => (p[2] < points[best][2] ? i : best), 0);
  const drag = (event: PointerEvent<SVGSVGElement>) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) setTurn(from.current.turn - (event.clientX - from.current.x) / 120); };
  return (
    <div className="figure-box projection">
      <svg viewBox="0 0 400 300" role="img" aria-label={`A wireframe cube seen from ${distance.toFixed(1)} away.`} onPointerDown={(event) => { from.current = { x: event.clientX, turn }; event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={drag}>
        {edges.map(([a, b], i) => <line key={i} x1={points[a][0]} y1={points[a][1]} x2={points[b][0]} y2={points[b][1]} />)}
        {points.map(([x, y, deep], i) => <circle key={i} cx={x} cy={y} r={Math.min(12, 5 / deep)} fill={colour(i)} />)}
      </svg>
      <p className="projection-sum">x ÷ z = <b>{(corners[near][0]).toFixed(2)} ÷ {points[near][2].toFixed(2)}</b></p>
      <div className="figure-row figure-row--sliders">
        <label>Distance <input type="range" min={0.5} max={3} step={0.01} value={distance} onChange={(event) => setDistance(+event.target.value)} /></label>
        <label>Turn <input type="range" min={-3.14} max={3.14} step={0.01} value={((turn + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI} onChange={(event) => setTurn(+event.target.value)} /></label>
      </div>
    </div>
  );
}
