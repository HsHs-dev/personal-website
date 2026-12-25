import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { onPage, planHall, UPPER, type HallPlan, type HallSpace } from '../../components/doors/layout';
import { OCCASIONS, type Occasion } from '../../content/dress';
import './hall-dress.css';

/**
 * The hall, dressed: lanterns and lights in Ramadan; paper flags and balloons at Eid al-Fitr; flags and a sheep at Eid
 * al-Adha. All of it hangs in front of the 3D hall, placed with the hall's own plan (layout.ts), in the gaps between
 * the doors, so no door and no name is ever covered. What it hangs by moves only when it is touched.
 */
export function HallDress({ occasion, hall }: { occasion: Occasion; hall: HallSpace }) {
  const layer = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<{ width: number; height: number } | null>(null);
  useLayoutEffect(() => {
    const node = layer.current!, measure = () => setRoom({ width: node.clientWidth, height: node.clientHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, []);
  return (
    <>
      <div ref={layer} className="hall-dress" data-for={occasion} aria-hidden="true">
        {room && room.width > 0 && <Hung occasion={occasion} width={room.width} plan={planHall(room.width, room.height, 4, hall)} top={hall.top?.(room.width, planHall(room.width, room.height, 4, hall).grid) ?? 0} />}
      </div>
      <p className="visually-hidden">The hall is dressed for {OCCASIONS[occasion].name}.</p>
    </>
  );
}

function Hung({ occasion, width, plan, top }: { occasion: Occasion; width: number; plan: HallPlan; top: number }) {
  const { unit, grid, doors } = plan, wall = plan.centre * 2;
  // Under the hall's sign where that hangs at the top (on phones it has a second line), and over the tallest door.
  const from = top + (top ? (width < 600 ? 22 : 4) : 10), tallest = onPage(plan, 0, (grid ? UPPER : 0) + 5.3, 0.35).y;
  const sag = Math.max(8, Math.min(44, tallest - from - 24)), flag = Math.max(0.55, Math.min(1, (tallest - from - sag) / 26));
  // The gaps between the doors, in world units: three in a row, or the one between the two columns.
  const gaps = grid ? [0] : [0, 1, 2].map((i) => (doors[i][0] + doors[i + 1][0]) / 2);
  const at = (x: number) => plan.centre + x * unit;
  const landing = onPage(plan, 0, grid ? UPPER : 0, 0.3).y;
  if (occasion === 'ramadan') {
    const ends = grid ? [-1, 1].map((side) => side * (doors[1][0] + 2)).filter((x) => (Math.abs(x) + 0.5) * unit < plan.centre) : [doors[3][0] + 1.7];
    const roomy = grid && doors[1][0] > 2.4;
    const places: [x: number, long: number, size: number, glass: string][] = roomy ? [[-0.5, 1.1, 0.62, 'ruby'], [0.55, 0.35, 0.5, 'teal']] : grid ? [[0, 0.85, 0.6, 'ruby']] : [[gaps[0], 0.8, 0.62, 'ruby'], [gaps[1], 0.35, 0.5, 'teal'], [gaps[2], 0.75, 0.62, 'amber']];
    ends.forEach((x, i) => places.push([x, i ? 0.7 : 0.3, 0.5, i ? 'amber' : 'violet']));
    // From the ceiling; where my name hangs there, from the string of lights under it.
    const every = Math.max(120, unit * 2.1), wide = wall / swagsOf(wall, every);
    const hook = (x: number) => { if (!top) return 0; const t = (at(x) % wide) / wide; return from + 4 * sag * t * (1 - t); };
    return (
      <>
        <Line wall={wall} from={from} sag={sag} every={every} lights />
        {places.map(([x, long, size, glass], i) => (
          <Swings key={i} style={{ left: at(x), top: hook(x), width: size * unit }} late={i}>
            <Lantern glass={glass} cord={Math.max(8, ((from + long * unit - hook(x)) / (size * unit)) * 60)} />
          </Swings>
        ))}
      </>
    );
  }
  return (
    <>
      <Line wall={wall} from={from} sag={sag} every={Math.max(170, unit * 3.35)} flag={flag} />
      {occasion === 'fitr'
        ? <Swings style={{ left: at(gaps.at(-1)!), top: landing - unit * 3.3, width: unit * 0.94 }} from="bottom"><Balloons /></Swings>
        : <Swings style={{ left: at(gaps[grid ? 0 : 1]), top: landing - unit * 0.76, width: unit * 0.96 }} hops><Sheep /></Swings>}
    </>
  );
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Something that moves when it is touched, and a little when it is hung up: it swings by its cord, or hops. */
function Swings({ children, style, from = 'top', hops, late = 0 }: { children: ReactNode; style: CSSProperties; from?: 'top' | 'bottom'; hops?: boolean; late?: number }) {
  const thing = useRef<HTMLDivElement>(null), moving = useRef<Animation | null>(null);
  const move = (far: number, delay = 0) => {
    if (calm() || moving.current?.playState === 'running') return;
    moving.current = thing.current!.animate(hops
      ? { translate: ['0 0', '0 -16%', '0 0', '0 -5%', '0 0'], easing: 'ease-in-out' }
      : { rotate: [0, far, -far * 0.7, far * 0.42, -far * 0.2, 0].map((turn) => turn + 'deg'), easing: 'ease-in-out' }, { duration: hops ? 620 : 2600, delay });
  };
  // Just hung up.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once
  useEffect(() => { if (!hops) move(2, late * 140); }, []);
  return <div ref={thing} className="dress-thing" data-from={from} style={style} onPointerEnter={() => move(from === 'top' ? 7 : 4)}>{children}</div>;
}

const swagsOf = (wall: number, every: number) => Math.max(2, Math.round(wall / every));
/** Along the top of the wall: small lights on a wire, or paper flags on a string. */
function Line({ wall, from, sag, every, lights, flag = 1 }: { wall: number; from: number; sag: number; every: number; lights?: boolean; /** How large the flags are. */ flag?: number }) {
  const swags = swagsOf(wall, every), wide = wall / swags, each = Math.max(3, Math.round(wide / (lights ? 25 : 36 * flag))), size = Math.min(lights ? 1 : flag, wide / each / (lights ? 22 : 34));
  const on = (t: number) => from + 4 * sag * t * (1 - t);
  const things = Array.from({ length: swags * each }, (_, n) => { const t = ((n % each) + 0.5) / each; return { x: (Math.floor(n / each) + t) * wide, y: on(t), turn: (Math.atan2(4 * sag * (1 - 2 * t), wide) * 180) / Math.PI, n }; });
  return (
    <svg className={lights ? 'dress-line dress-lights' : 'dress-line dress-flags'} width={wall} height={from + sag + 40}>
      {lights && <defs><radialGradient id="dress-glow"><stop offset="0" stopColor="#ffd07a" stopOpacity="0.62" /><stop offset="0.4" stopColor="#ffb457" stopOpacity="0.2" /><stop offset="1" stopColor="#ffb457" stopOpacity="0" /></radialGradient></defs>}
      <path className="dress-string" d={`M0 ${from}` + Array.from({ length: swags }, (_, i) => ` Q${(i + 0.5) * wide} ${from + sag * 2} ${(i + 1) * wide} ${from}`).join('')} />
      {things.map(({ x, y, turn, n }) => (lights
        ? <g key={n} transform={`translate(${x.toFixed(1)} ${(y + 5).toFixed(1)}) scale(${size.toFixed(2)})`}><circle className="dress-glow" r="14" fill="url(#dress-glow)" /><path className="dress-cap" d="M-2 -7h4v4h-4z" /><ellipse className={'dress-bulb is-' + (n % 4)} rx="3.3" ry="4.6" /></g>
        : <g key={n} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${size.toFixed(2)})`}><path className={'dress-flag is-' + (n % 4)} d="M-13 0h26v27l-6.5-5-6.5 5-6.5-5-6.5 5z" /><path className="dress-cut" d="M0 5l4 5-4 5-4-5zM-8 4l2 2.5-2 2.5-2-2.5zM8 4l2 2.5-2 2.5-2-2.5z" /></g>))}
    </svg>
  );
}

/** A brass lantern with glass panes, 60 wide and 112 tall, on a cord of the given length. */
function Lantern({ glass, cord }: { glass: string; cord: number }) {
  const id = 'glass-' + glass;
  return (
    <svg viewBox={`0 0 60 ${(cord + 112).toFixed(1)}`} className={'dress-lantern is-' + glass}>
      <defs>
        <linearGradient id={id + '-brass'}><stop offset="0" stopColor="#80571c" /><stop offset="0.35" stopColor="#f1cd7c" /><stop offset="0.6" stopColor="#c8973f" /><stop offset="1" stopColor="#7a5117" /></linearGradient>
        <radialGradient id={id + '-lit'} cx="0.5" cy="0.62" r="0.62"><stop offset="0" stopColor="#fff6d0" /><stop offset="0.35" stopColor="#ffd98a" stopOpacity="0.75" /><stop offset="1" stopColor="#ffb457" stopOpacity="0" /></radialGradient>
        <radialGradient id={id + '-glow'}><stop offset="0" stopColor="#ffd07a" stopOpacity="0.5" /><stop offset="0.45" stopColor="#ffb457" stopOpacity="0.17" /><stop offset="1" stopColor="#ffb457" stopOpacity="0" /></radialGradient>
      </defs>
      <path className="dress-cord" d={`M30 0V${cord}`} />
      <g transform={`translate(30 ${cord})`}>
        <circle className="dress-glow" cy="64" r="112" fill={`url(#${id}-glow)`} />
        <circle className="dress-ring" cy="5" r="4.6" />
        <g fill={`url(#${id}-brass)`} className="dress-brass">
          <path d="M-3 10h6l3 7H-6z" /><path d="M-21 35C-19 21-8 19 0 15c8 4 19 6 21 20z" /><path d="M-26 34h52l-3 6h-46z" /><path d="M-20 88h40l4 7h-48z" /><path d="M-10 95h20l-4 6H-6z" />
        </g>
        <path className="dress-pane" d="M-22 40h44l5 34-9 14h-36l-9-14z" />
        <path className="dress-lit" d="M-22 40h44l5 34-9 14h-36l-9-14z" fill={`url(#${id}-lit)`} />
        <path className="dress-lead" d="M-22 40l-5 34 9 14M22 40l5 34-9 14M-8 40l-3 34 3 14M8 40l3 34-3 14M-27 74h54M-24.5 57l16.5 0M8 57h16.5" />
        {/* The hilal, as it stands in the west on the first evening: lit from below, its horns up. */}
        <path className="dress-hilal" transform="translate(0 61) rotate(48) scale(1.35)" d="M-5.9-8.1A10 10 0 1 1-5.9 8.1 8.2 8.2 0 1 0-5.9-8.1z" />
        <path className="dress-lead" d="M0 101v6" /><circle className="dress-bead" cy="109" r="2.6" />
      </g>
    </svg>
  );
}

/** Three balloons on one ribbon, tied to nothing you can see. */
function Balloons() {
  return (
    <svg viewBox="0 0 100 330" className="dress-balloons">
      <defs>{['teal', 'gold', 'red'].map((name) => <radialGradient key={name} id={'balloon-' + name} cx="0.35" cy="0.3" r="0.8"><stop offset="0" className={`is-${name}-light`} /><stop offset="0.45" className={'is-' + name} /><stop offset="1" className={`is-${name}-dark`} /></radialGradient>)}</defs>
      <path className="dress-ribbon" d="M27 124C30 200 46 250 50 322M73 96C78 180 54 240 50 322M46 68C44 160 52 240 50 322" />
      {([['teal', 27, 92], ['gold', 73, 64], ['red', 46, 34]] as const).map(([name, x, y]) => (
        <g key={name} transform={`translate(${x} ${y})`} fill={`url(#balloon-${name})`}><path d="M-4 36h8L0 30z" /><path d="M0-32c15 0 25 12 25 28C25 14 10 32 0 32S-25 14-25-4C-25-20-15-32 0-32z" /><path className="dress-shine" d="M-15-10c0-8 4-13 9-14-3 4-5 9-5 15z" /></g>
      ))}
    </svg>
  );
}

/** A sheep, who has heard what day it is. */
function Sheep() {
  return (
    <svg viewBox="0 0 100 82" className="dress-sheep">
      <defs><radialGradient id="dress-wool" cx="0.4" cy="0.25" r="0.85"><stop offset="0" stopColor="#fffaf0" /><stop offset="0.6" stopColor="#efe2cb" /><stop offset="1" stopColor="#bfa684" /></radialGradient></defs>
      <ellipse className="dress-ground" cx="52" cy="78" rx="40" ry="4" />
      <path className="dress-legs" d="M36 56v21M46 58v19M66 58v19M76 56v21" />
      <path fill="url(#dress-wool)" d="M30 60c-9 0-14-7-11-14-7-4-6-14 2-16 0-9 10-13 16-8 4-8 17-8 21-1 6-5 16-2 17 6 8-1 13 7 9 13 7 5 4 15-4 16-2 7-12 9-17 4-6 5-15 4-18-1-4 3-11 4-15 1z" />
      <path className="dress-curl" d="M36 32c3-3 8-2 9 2M52 28c3-3 8-2 9 2M44 45c3-3 8-2 9 2M62 42c3-3 8-2 9 2M74 34c3-2 6-1 7 2" />
      <path className="dress-ear" d="M10 33c-6-2-9 1-9 5 4 2 8 1 10-1zM29 33c6-3 9-1 10 3-4 3-8 2-11 0z" />
      <path className="dress-face" d="M20 24c8 0 11 6 10 14-1 9-5 16-10 16S11 47 10 38c-1-8 2-14 10-14z" />
      <path fill="url(#dress-wool)" d="M9 29c-2-6 3-10 7-8 3-5 10-4 11 0 5 0 6 6 3 9-6-3-14-4-21-1z" />
      <g className="dress-eyes"><circle cx="15.5" cy="37" r="2.7" /><circle cx="24.5" cy="37" r="2.7" /></g><circle cx="16" cy="37.4" r="1.3" /><circle cx="24" cy="37.4" r="1.3" />
      <path className="dress-nose" d="M17.5 47l2.5 2 2.5-2" />
    </svg>
  );
}
