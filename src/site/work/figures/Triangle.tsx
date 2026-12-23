import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { css } from './colours';

const W = 400, H = 352;
const corners = [[200, 12], [388, 338], [12, 338]] as const;
/** The three weights of a point, as pytri works them out: a 2 by 2 system, solved with its determinant. */
function weights(x: number, y: number): [number, number, number] {
  const [[ax, ay], [bx, by], [cx, cy]] = corners;
  const det = (ax - cx) * (by - cy) - (bx - cx) * (ay - cy);
  const u = ((by - cy) * (x - cx) - (bx - cx) * (y - cy)) / det;
  const v = ((ax - cx) * (y - cy) - (ay - cy) * (x - cx)) / det;
  return [u, v, 1 - u - v];
}
const inside = (x: number, y: number) => {
  // Outside, the nearest mix there is: weights below nothing become nothing.
  const w = weights(x, y).map((n) => Math.max(0, n)), sum = w[0] + w[1] + w[2];
  const [a, b, c] = w.map((n) => n / sum);
  return { x: a * corners[0][0] + b * corners[1][0] + c * corners[2][0], y: a * corners[0][1] + b * corners[1][1] + c * corners[2][1] };
};

/** The RGB triangle, filled in one pixel at a time. Drag the point: three weights are its place and its colour. */
export function Triangle() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [at, setAt] = useState({ x: 200, y: 200 });
  const [a, b, c] = weights(at.x, at.y).map((n) => Math.max(0, n));

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    const scale = 2, image = context.createImageData(W * scale, H * scale);
    for (let y = 0, i = 0; y < H * scale; y++) for (let x = 0; x < W * scale; x++, i += 4) {
      const w = weights((x + 0.5) / scale, (y + 0.5) / scale);
      if (w[0] < 0 || w[1] < 0 || w[2] < 0) continue;
      for (let k = 0; k < 3; k++) image.data[i + k] = w[k] * 255;
      image.data[i + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  }, []);

  function move(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setAt(inside(((event.clientX - box.left) / box.width) * W, ((event.clientY - box.top) / box.height) * H));
  }
  function onKeyDown(event: KeyboardEvent) {
    const step = ({ ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] } as Record<string, [number, number]>)[event.key];
    if (!step) return;
    event.preventDefault();
    setAt(inside(at.x + step[0], at.y + step[1]));
  }
  const mix = [a, b, c].map((n) => Math.round(n * 255));
  const parts = [['Red', a, '#f26e64'], ['Green', b, '#78d769'], ['Blue', c, '#69a5f0']] as const;
  return (
    <div className="triangle">
      <div
        className="triangle-face" role="slider" tabIndex={0} aria-label="A point in the triangle" aria-valuenow={Math.round(a * 100)} aria-valuetext={parts.map(([name, n]) => `${name} ${Math.round(n * 100)}%`).join(', ')}
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); move(event); }} onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event); }} onKeyDown={onKeyDown}
      >
        <canvas ref={canvas} width={W * 2} height={H * 2} />
        <i style={{ left: (at.x / W) * 100 + '%', top: (at.y / H) * 100 + '%', background: `rgb(${mix.join(' ')})` }} />
      </div>
      <div className="ladder" aria-hidden="true">
        {parts.map(([name, n, tint]) => <i key={name} style={css({ '--h': Math.max(0.12, n).toFixed(3), '--c': tint })}><span>{Math.round(n * 100)}%</span></i>)}
      </div>
    </div>
  );
}
