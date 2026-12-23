import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { crtFragment } from '../tv/crt';
import { play, preload } from '../sound';
import { theTelevision, type Television } from '../tv/television';

/** What is on, in words, kept up with. */
function useOn(tv: Television) {
  return useSyncExternalStore(tv.subscribe, () => tv.name, () => tv.name);
}

/** The page's own control over the screen that the scene draws in the wall: a click changes what is on. */
export function WallScreen({ rect }: { rect: { left: number; top: number; width: number; height: number } }) {
  const [tv] = useState(theTelevision);
  const [turned, setTurned] = useState(false);
  const on = useOn(tv);
  useEffect(() => { tv.beside('below'); }, [tv]);
  return (
    <>
      <button
        className="hall-screen" type="button" data-press="hi75-soft" title="Change the channel" aria-label="The screen in the wall: change the channel"
        style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
        onPointerEnter={() => preload('static')}
        onClick={() => { tv.next(); play('static'); setTurned(true); }}
      />
      <span className="visually-hidden" role="status">{turned && `Channel ${tv.channel}: ${on}`}</span>
    </>
  );
}

/** Draws the television's picture behind the glass of a canvas of its own, without three.js. Null where there is no WebGL. */
function glassOf(canvas: HTMLCanvasElement, tv: Television) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  const shader = (type: number, source: string) => { const made = gl.createShader(type)!; gl.shaderSource(made, source); gl.compileShader(made); return made; };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, 'attribute vec2 at; varying vec2 vUv; void main() { vUv = at * 0.5 + 0.5; gl_Position = vec4(at, 0.0, 1.0); }'));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, 'precision highp float;' + crtFragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'at');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'at'), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
  const place = (name: string) => gl.getUniformLocation(program, name);
  const time = place('time'), snow = place('snow'), dots = place('dots');
  return {
    draw(now: number, calm: boolean) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tv.canvas);
      gl.uniform1f(time, calm ? 0.4 : (now / 1000) % 100); gl.uniform1f(snow, tv.snow); gl.uniform2f(dots, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

/** The same screen for where the doors fill the wall (phones), or there is no 3D: the page draws it by itself. */
export function FloorScreen({ active }: { active: boolean }) {
  const screen = useRef<HTMLDivElement>(null);
  const [tv] = useState(() => (typeof document === 'undefined' ? null : theTelevision()));
  const [turned, setTurned] = useState(false);
  const on = useSyncExternalStore(tv?.subscribe ?? (() => () => undefined), () => tv?.name ?? '', () => '');
  useEffect(() => {
    const box = screen.current;
    if (!active || !tv || !box) return;
    tv.beside('left');
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, canvas: HTMLCanvasElement | null = null, glass: ReturnType<typeof glassOf> = null, plain: CanvasRenderingContext2D | null = null;
    const turn = (now: number) => {
      frame = requestAnimationFrame(turn);
      if (!canvas || !tv.tick(now, calm.matches)) return;
      if (glass) glass.draw(now, calm.matches); else plain?.drawImage(tv.canvas, 0, 0, canvas.width, canvas.height);
    };
    // It is on only while it can be seen (and never where the scene draws its own).
    // (A quick scroll is told of in one go, out of sight and in it: only the last of them holds.)
    const seen = new IntersectionObserver((news) => {
      cancelAnimationFrame(frame);
      if (!news.at(-1)?.isIntersecting) return;
      if (!canvas) {
        const made = canvas = document.createElement('canvas'), size = Math.min(window.devicePixelRatio || 1, 3);
        made.width = Math.round(box.clientWidth * size); made.height = Math.round(box.clientHeight * size);
        glass = glassOf(made, tv);
        if (!glass) { plain = made.getContext('2d'); }
        box.append(made);
      }
      frame = requestAnimationFrame(turn);
    });
    seen.observe(box);
    return () => { cancelAnimationFrame(frame); seen.disconnect(); glass?.dispose(); canvas?.remove(); };
  }, [active, tv]);
  return (
    <div className="hall-screen-floor">
      <button type="button" data-press="hi75-soft" aria-label="The screen: change the channel" onClick={() => { tv?.next(); play('static'); setTurned(true); }}><span ref={screen} /></button>
      <span className="visually-hidden" role="status">{turned && tv && `Channel ${tv.channel}: ${on}`}</span>
    </div>
  );
}
