/**
 * A boop (after Josh W. Comeau, joshwcomeau.com/react/boop): a part of something springs to another pose
 * when you reach for it, then, a moment later, springs back by itself, whether or not you are still
 * there. Real spring physics, so a boop caught halfway carries its speed into the next one rather than
 * jumping, and the parts of one icon can each have their own spring.
 *
 * Poses are CSS transforms on the element, in its own units (an SVG part: the icon's 24-unit grid),
 * about its transform-origin (set transform-box: fill-box in CSS to make that the part's own box).
 * Nothing moves for people who ask their system for less motion.
 */
export type Pose = { x: number; y: number; rotate: number; scale: number; scaleX: number; scaleY: number };
export type Spring = { stiffness?: number; damping?: number };
type Boop = Partial<Pose> & Spring & { timing?: number; delay?: number };

const REST: Pose = { x: 0, y: 0, rotate: 0, scale: 1, scaleX: 1, scaleY: 1 };
const keys = Object.keys(REST) as (keyof Pose)[];
type State = { at: Pose; speed: Pose; target: Pose; spring: Required<Spring>; frame: number; timers: number[]; last: number };
const states = new WeakMap<Element, State>();

export const lessMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function draw(element: HTMLElement | SVGElement, { x, y, rotate, scale, scaleX, scaleY }: Pose) {
  element.style.transform = `translate(${x.toFixed(3)}px, ${y.toFixed(3)}px) rotate(${rotate.toFixed(3)}deg) scale(${(scale * scaleX).toFixed(4)}, ${(scale * scaleY).toFixed(4)})`;
}

function run(element: HTMLElement | SVGElement, state: State) {
  cancelAnimationFrame(state.frame);
  state.last = performance.now();
  const tick = (now: number) => {
    // Small fixed steps (a spring is stiff enough to blow up with one long step after a hiccup).
    let left = Math.min((now - state.last) / 1000, 0.064);
    state.last = now;
    const { stiffness, damping } = state.spring;
    while (left > 0) {
      const dt = Math.min(left, 1 / 240);
      left -= dt;
      for (const key of keys) {
        const force = -stiffness * (state.at[key] - state.target[key]) - damping * state.speed[key];
        state.speed[key] += force * dt;
        state.at[key] += state.speed[key] * dt;
      }
    }
    const settled = keys.every((key) => Math.abs(state.at[key] - state.target[key]) < 0.0005 && Math.abs(state.speed[key]) < 0.005);
    if (settled) { state.at = { ...state.target }; draw(element, state.at); return; }
    draw(element, state.at);
    state.frame = requestAnimationFrame(tick);
  };
  state.frame = requestAnimationFrame(tick);
}

/** Boop a part: spring to `pose` (only the values given), hold `timing` ms, spring back to rest. */
export function boop(element: HTMLElement | SVGElement | null, { timing = 150, delay = 0, stiffness = 300, damping = 10, ...pose }: Boop) {
  if (!element || lessMotion()) return;
  let state = states.get(element);
  if (!state) {
    state = { at: { ...REST }, speed: { x: 0, y: 0, rotate: 0, scale: 0, scaleX: 0, scaleY: 0 }, target: { ...REST }, spring: { stiffness, damping }, frame: 0, timers: [], last: 0 };
    states.set(element, state);
  }
  const s = state;
  s.timers.forEach(clearTimeout);
  s.timers = [
    window.setTimeout(() => {
      s.spring = { stiffness, damping };
      s.target = { ...REST, ...pose };
      run(element, s);
      s.timers.push(window.setTimeout(() => { s.target = { ...REST }; run(element, s); }, timing));
    }, delay),
  ];
}

/**
 * Wire an element to boop when you reach for it: a pointer coming over it, a keyboard landing on it
 * (focus-visible only: not after a click), or a finger pressing it on a touch screen.
 */
export function boopOn(fire: (element: Element) => void) {
  return {
    onPointerEnter: (event: { pointerType: string; currentTarget: Element }) => { if (event.pointerType === 'mouse' || event.pointerType === 'pen') fire(event.currentTarget); },
    onPointerDown: (event: { pointerType: string; currentTarget: Element }) => { if (event.pointerType === 'touch') fire(event.currentTarget); },
    onFocus: (event: { currentTarget: Element }) => { if (event.currentTarget.matches(':focus-visible')) fire(event.currentTarget); },
  };
}
