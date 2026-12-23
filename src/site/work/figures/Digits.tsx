import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { colour, css } from './colours';

const N = 28, HIDDEN = 128, samples = [2, 4, 6, 7, 9];
type Net = { m0: Int8Array; m1: Int8Array; samples: Int8Array[] };

/** The classifier's four steps, as in classify.s: multiply, ReLU, multiply, argmax. */
function classify({ m0, m1 }: Net, input: ArrayLike<number>) {
  const hidden = Array.from({ length: HIDDEN }, (_, r) => {
    let sum = 0;
    for (let c = 0; c < N * N; c++) sum += m0[r * N * N + c] * input[c];
    return Math.max(0, sum);
  });
  return Array.from({ length: 10 }, (_, r) => hidden.reduce((sum, h, c) => sum + m1[r * HIDDEN + c] * h, 0));
}

/** A drawing made ready the way MNIST's were: fitted into 20 by 20, then centred by its weight in 28 by 28. */
function prepare(ink: Float32Array) {
  let left = N, right = -1, top = N, bottom = -1;
  ink.forEach((v, i) => { if (v > 0.1) { const x = i % N, y = (i / N) | 0; left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); } });
  if (right < 0) return null;
  const scale = Math.max(right - left + 1, bottom - top + 1) / 20;
  const at = (x: number, y: number) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const v = (a: number, b: number) => (a < 0 || b < 0 || a >= N || b >= N ? 0 : ink[b * N + a]);
    return (v(x0, y0) * (1 - fx) + v(x0 + 1, y0) * fx) * (1 - fy) + (v(x0, y0 + 1) * (1 - fx) + v(x0 + 1, y0 + 1) * fx) * fy;
  };
  const cx = (left + right) / 2, cy = (top + bottom) / 2;
  const draw = (ox: number, oy: number) => Float32Array.from({ length: N * N }, (_, i) => at(cx + ((i % N) - 13.5 + ox) * scale, cy + (((i / N) | 0) - 13.5 + oy) * scale));
  const first = draw(0, 0);
  let sum = 0, mx = 0, my = 0;
  first.forEach((v, i) => { sum += v; mx += v * (i % N); my += v * ((i / N) | 0); });
  return draw(mx / sum - 13.5, my / sum - 13.5).map((v) => Math.round(Math.min(1, v) * 16));
}

export function Digits() {
  const [net, setNet] = useState<Net | null>(null);
  const [picture, setPicture] = useState<{ ink: Float32Array; sample: number | null }>({ ink: new Float32Array(N * N), sample: null });
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const near = new IntersectionObserver((news) => {
      if (!news.at(-1)!.isIntersecting) return;
      near.disconnect();
      void fetch('/work/digits.bin').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((data) => {
        const all = new Int8Array(data), a = HIDDEN * N * N, b = a + 10 * HIDDEN;
        const loaded = { m0: all.subarray(0, a), m1: all.subarray(a, b), samples: samples.map((_, i) => all.subarray(b + i * N * N, b + (i + 1) * N * N)) };
        setNet(loaded);
        setPicture((now) => (now.ink.some(Boolean) ? now : { ink: Float32Array.from(loaded.samples[0], (v) => v / 16), sample: 0 }));
      }).catch(() => {});
    }, { rootMargin: '400px' });
    near.observe(box.current!);
    return () => near.disconnect();
  }, []);

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    const image = context.createImageData(N, N);
    picture.ink.forEach((v, i) => { image.data.set([255, 255, 255, Math.round(Math.min(1, v) * 255)], i * 4); });
    context.putImageData(image, 0, 0);
  }, [picture]);

  function stroke(event: PointerEvent<HTMLCanvasElement>, begin = false) {
    const area = event.currentTarget.getBoundingClientRect();
    const to = { x: ((event.clientX - area.left) / area.width) * N - 0.5, y: ((event.clientY - area.top) / area.height) * N - 0.5 };
    const start = begin || !last.current ? to : last.current;
    last.current = to;
    // The first stroke over one of the examples starts a clean sheet.
    const ink = begin && picture.sample !== null ? new Float32Array(N * N) : picture.ink.slice();
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - start.x, to.y - start.y) * 2));
    for (let s = 0; s <= steps; s++) {
      const px = start.x + ((to.x - start.x) * s) / steps, py = start.y + ((to.y - start.y) * s) / steps;
      for (let y = Math.max(0, Math.floor(py - 2)); y <= Math.min(N - 1, py + 2); y++) for (let x = Math.max(0, Math.floor(px - 2)); x <= Math.min(N - 1, px + 2); x++)
        ink[y * N + x] = Math.max(ink[y * N + x], Math.min(1, Math.max(0, 2.1 - Math.hypot(x - px, y - py))));
    }
    setPicture({ ink, sample: null });
  }

  const input = net && (picture.sample !== null ? net.samples[picture.sample] : prepare(picture.ink));
  const scores = net && input ? classify(net, input) : null;
  const answer = scores ? scores.indexOf(Math.max(...scores)) : null;
  const low = scores ? Math.min(...scores) : 0, high = scores ? Math.max(...scores) : 1;
  return (
    <div className="digits" ref={box}>
      <div className="digits-pad">
        <canvas
          ref={canvas} width={N} height={N} role="img" aria-label={answer === null ? 'Draw a digit here' : `A handwritten digit, read as ${answer}`}
          onPointerDown={(event) => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); stroke(event, true); }}
          onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) stroke(event); }}
          onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }}
        />
        <div className="chips">
          {samples.map((digit, i) => <button key={digit} type="button" data-press="hi75-soft" aria-label={`Use a handwritten ${digit}`} aria-pressed={picture.sample === i} disabled={!net} onClick={() => setPicture({ ink: Float32Array.from(net!.samples[i], (v) => v / 16), sample: i })}>{digit}</button>)}
          <button type="button" data-press="hi75-soft" onClick={() => setPicture({ ink: new Float32Array(N * N), sample: null })}>Clear</button>
        </div>
      </div>
      <div>
        <div className="ladder ladder--scores" aria-hidden="true">
          {Array.from({ length: 10 }, (_, digit) => <i key={digit} data-on={answer === digit || undefined} style={css({ '--h': scores ? (0.14 + 0.86 * ((scores[digit] - low) / (high - low || 1)) ** 2).toFixed(3) : 0.14, '--c': colour(digit) })}><span>{digit}</span></i>)}
        </div>
        <p className="digits-says" role="status">{answer === null ? 'Draw a digit.' : `It reads ${answer}.`}</p>
      </div>
    </div>
  );
}
