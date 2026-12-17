import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { toggleTheme } from '../theme';
import type { Theme } from '../theme';

export type HallLayout = { width: number; height: number; floor: number; side: number; grid: boolean };

/** How far the side wall is drawn in perspective: the eye's distance from the back wall, in pixels. */
const EYE = 1000;

/**
 * The right-hand wall of the hall, in one-point perspective: it runs from the back wall's right edge
 * towards the visitor, past the edge of the screen. The clock hangs flat on it; the lamp stands out
 * from it, so it is drawn facing the visitor at the point where it is fixed.
 */
export function SideWall({ layout, theme, children }: { layout: HallLayout; theme: Theme; children?: ReactNode }) {
  const { width, floor, side, grid } = layout;
  const corner = width - side;
  // Vanishing point: the middle of the back wall, at about door-handle height.
  const vx = corner / 2, vy = floor * (grid ? 0.5 : 0.6);
  // The depth at which the wall reaches the screen's edge; the wall runs a little past it.
  const reach = EYE * (1 - (corner - vx) / (width - vx));
  const depth = reach * 1.3;
  const wallHeight = floor + 900;
  const at = (z: number, yAtBack: number) => {
    const k = EYE / (EYE - z);
    return { x: vx + (corner - vx) * k, y: vy + (yAtBack - vy) * k, k };
  };
  // On the wall's own surface (local px): z along the wall, y up from the floor line at the back.
  const local = (z: number, heightAtBack: number) => ({ left: z, top: wallHeight - heightAtBack });
  const clockSize = Math.max(58, Math.min(150, floor * 0.2));
  const clock = local(reach * 0.38, floor * 0.74);
  const lampZ = reach * 0.84, lampHeight = floor * 0.47;
  // The brass plaque (about this site) is screwed to the lower wall, between the clock and the lamp.
  const plaque = local(reach * 0.18, floor * 0.2);
  const lamp = at(lampZ, floor - lampHeight);
  const lampSpot = local(lampZ, lampHeight);
  const night = theme === 'dark';

  return (
    <div className="side-wall" data-night={night || undefined} style={{ perspective: `${EYE}px`, perspectiveOrigin: `${vx}px ${vy}px` } as CSSProperties}>
      <div
        className="side-wall-plane"
        style={{ left: corner, top: floor - wallHeight, width: depth, height: wallHeight, '--lamp-x': `${lampSpot.left}px`, '--lamp-y': `${lampSpot.top}px` } as CSSProperties}
      >
        <div className="side-wall-skirting" />
        <WallClock style={{ left: clock.left - clockSize / 2, top: clock.top - clockSize / 2, width: clockSize, height: clockSize }} />
        {!grid && <div className="side-wall-plaque" style={{ left: plaque.left, top: plaque.top }}>{children}</div>}
      </div>
      <LampOnWall night={night} style={{ left: lamp.x, top: lamp.y, '--k': grid ? Math.min(0.72, lamp.k * 0.6) : lamp.k * Math.max(0.7, Math.min(1.5, floor / 480)) } as CSSProperties} />
      {/* The lamp's warm pool on the floor below it, at night. */}
      <div className="side-wall-pool" style={{ left: at(lampZ, floor).x, top: floor + (at(lampZ, floor).y - floor) } as CSSProperties} />
    </div>
  );
}

/** Hassan's time: the clock always shows the hour in Riyadh. */
const riyadh = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' });
const spoken = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Riyadh', hour: 'numeric', minute: '2-digit' });
function now() {
  const parts = Object.fromEntries(riyadh.formatToParts(new Date()).map((part) => [part.type, part.value]));
  return { h: Number(parts.hour) % 12, m: Number(parts.minute), s: Number(parts.second) };
}

function WallClock({ style }: { style: CSSProperties }) {
  const [time, setTime] = useState(now);
  useEffect(() => {
    // Tick on the second, like the real thing.
    let timer = 0;
    const tick = () => { setTime(now()); timer = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5); };
    tick();
    return () => clearTimeout(timer);
  }, []);
  const minute = time.m * 6 + time.s * 0.1, hour = time.h * 30 + time.m * 0.5, second = time.s * 6;
  return (
    <div className="wall-clock" role="img" aria-label={`A wall clock showing Hassan’s time in Riyadh: ${spoken.format(new Date())}`} style={style}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <radialGradient id="clock-face" cx="42%" cy="38%" r="70%"><stop offset="0" stopColor="#fffaf0" /><stop offset="1" stopColor="#efe2c6" /></radialGradient>
          <linearGradient id="clock-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f2d58c" /><stop offset=".5" stopColor="#b8913f" /><stop offset="1" stopColor="#7a5a20" /></linearGradient>
        </defs>
        <circle cx="50" cy="50" r="49" fill="url(#clock-brass)" />
        <circle cx="50" cy="50" r="43" fill="url(#clock-face)" stroke="#8a6a2c" strokeWidth="1" />
        {Array.from({ length: 60 }, (_, i) => (
          <line key={i} x1="50" y1={i % 5 ? 9.5 : 9} x2="50" y2={i % 5 ? 12 : 15} stroke="#3a2a14" strokeWidth={i % 5 ? 0.7 : 2.2} transform={`rotate(${i * 6} 50 50)`} />
        ))}
        {[12, 3, 6, 9].map((n, i) => {
          const a = (i * Math.PI) / 2;
          return <text key={n} x={50 + Math.sin(a) * 27} y={50 - Math.cos(a) * 27 + 4.6} textAnchor="middle" fontSize="12.5" fontWeight="600" fill="#3a2a14" fontFamily="'Cormorant Garamond', Georgia, serif">{n}</text>;
        })}
        <text x="50" y="66" textAnchor="middle" fontSize="5.2" letterSpacing="1.2" fill="#8a6a2c" fontFamily="'Bricolage Grotesque Variable', sans-serif" fontWeight="700">RIYADH</text>
        <g className="wall-clock-hand" style={{ rotate: `${hour}deg` }}><path d="M48.6 52 L49.3 27 L50 24 L50.7 27 L51.4 52 Z" fill="#2a1e10" /></g>
        <g className="wall-clock-hand" style={{ rotate: `${minute}deg` }}><path d="M49.1 53 L49.6 17 L50 14 L50.4 17 L50.9 53 Z" fill="#2a1e10" /></g>
        <g className="wall-clock-hand wall-clock-second" style={{ rotate: `${second}deg` }}><path d="M49.7 58 L50 13 L50.3 58 Z" fill="#c2412b" /><circle cx="50" cy="50" r="2.4" fill="#c2412b" /></g>
        <circle cx="50" cy="50" r="1.1" fill="#f2d58c" />
        {/* A glint across the glass. */}
        <path d="M22 34 A32 32 0 0 1 46 16" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </div>
  );
}

/**
 * An antique brass wall lamp with a frosted amber tulip shade and a pull chain. Pulling the chain
 * turns night on (the lamp lights) and off again: it is the house's day and night switch.
 */
function LampOnWall({ night, style }: { night: boolean; style: CSSProperties }) {
  return (
    <div className="hall-lamp" style={style}>
      <svg className="hall-lamp-art" viewBox="0 0 90 92" aria-hidden="true">
        <defs>
          <linearGradient id="lamp-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f4d98f" /><stop offset=".55" stopColor="#b48a3a" /><stop offset="1" stopColor="#6e4f1b" /></linearGradient>
          <radialGradient id="lamp-shade-on" cx="50%" cy="80%" r="80%"><stop offset="0" stopColor="#fff6dc" /><stop offset=".45" stopColor="#ffd38a" /><stop offset="1" stopColor="#f0a24a" /></radialGradient>
          <linearGradient id="lamp-shade-off" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#c98d4a" /><stop offset=".45" stopColor="#f1c98f" /><stop offset="1" stopColor="#b47838" /></linearGradient>
        </defs>
        {/* Backplate on the wall, and the arm curling out and down. */}
        <ellipse cx="80" cy="22" rx="6" ry="13" fill="url(#lamp-brass)" />
        <path d="M78 20 C 64 6, 44 4, 40 16 L40 24" fill="none" stroke="url(#lamp-brass)" strokeWidth="3.4" strokeLinecap="round" />
        <circle cx="62" cy="9.5" r="2.4" fill="url(#lamp-brass)" />
        <rect x="35.5" y="22" width="9" height="7" rx="1.5" fill="url(#lamp-brass)" />
        {/* The tulip shade: frosted amber glass with a fluted edge. */}
        <path className="hall-lamp-shade" d="M27 30 C 27 28, 53 28, 53 30 C 60 44, 66 56, 62 62 C 58 66, 22 66, 18 62 C 14 56, 20 44, 27 30 Z" fill={night ? 'url(#lamp-shade-on)' : 'url(#lamp-shade-off)'} stroke="#8a5a22" strokeWidth=".8" />
        <path d="M18 62 C 22 68, 30 64, 34 68 C 38 64, 42 68, 46 64 C 50 68, 58 64, 62 62" fill="none" stroke="#8a5a22" strokeWidth=".8" />
        {[30, 40, 50].map((x) => <path key={x} d={`M${x} 31 C ${x + (x - 40) * 0.25} 44, ${x + (x - 40) * 0.55} 56, ${x + (x - 40) * 0.6} 64`} fill="none" stroke="#fff" strokeOpacity={night ? 0.35 : 0.25} strokeWidth="1" />)}
        <ellipse cx="40" cy="64" rx="7" ry="3" fill={night ? '#fffbe9' : '#d8c4a0'} />
      </svg>
      <span className="hall-lamp-glow" aria-hidden="true" />
      {/* The chain is the switch: a real control, pulled with a click and a spring back. */}
      <button
        className="hall-lamp-chain"
        type="button"
        data-press="led-blacklight"
        aria-pressed={night}
        aria-label={night ? 'Pull the lamp chain: switch to daytime' : 'Pull the lamp chain: switch to night'}
        title={night ? 'Daytime' : 'Night'}
        onClick={() => toggleTheme()}
      >
        <svg viewBox="0 0 12 60" aria-hidden="true">
          <path d="M6 0 V44" stroke="#c9a24f" strokeWidth="1.6" strokeDasharray="2 1.4" />
          <path d="M6 44 C 2 50, 3 56, 6 59 C 9 56, 10 50, 6 44 Z" fill="url(#lamp-brass)" stroke="#6e4f1b" strokeWidth=".6" />
        </svg>
      </button>
    </div>
  );
}
