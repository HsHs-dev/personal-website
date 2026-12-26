import { useEffect, useRef, type ReactNode } from 'react';
import { tokens } from '../../content/code';
import type { OnDesk } from '../../content/hallModel';
import { touch } from './touch';
import source from './touch.ts?raw';

/** The drawing is 1366 by 800. Everything stands where it does on my real desk, give or take the mess. */
type Props = { has: (id: OnDesk) => boolean; on: OnDesk | null; choose: (id: OnDesk | null, how: 'point' | 'press') => void; note: string[] };

export function DeskDrawing({ has, on, choose, note }: Props) {
  // (The cloth is everywhere: it is only spoken of when it is pressed, and it doesn't move.)
  const thing = (id: OnDesk, drawing: ReactNode) => has(id) && (
    <g className="desk-thing" data-thing={id} data-on={on === id || undefined}
      onPointerEnter={(event) => { if (event.pointerType === 'mouse' && id !== 'cloth') { touch(event.currentTarget); choose(id, 'point'); } }}
      onPointerLeave={(event) => { if (event.pointerType === 'mouse') choose(null, 'point'); }}
      onClick={(event) => { if (id !== 'cloth') touch(event.currentTarget); choose(id, 'press'); }}>{drawing}</g>
  );
  return (
    <svg className="desk-drawing" viewBox="0 0 1366 800" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="desk-cloth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9d2c8" /><stop offset="0.35" stopColor="#ece7df" /><stop offset="1" stopColor="#f3efe8" /></linearGradient>
        <linearGradient id="desk-sun" x1="0" y1="0" x2="1" y2="0.6"><stop offset="0" stopColor="#fff1c9" stopOpacity="0.75" /><stop offset="1" stopColor="#ffe2a0" stopOpacity="0" /></linearGradient>
        <linearGradient id="desk-lid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#35363b" /><stop offset="0.5" stopColor="#1d1e22" /><stop offset="1" stopColor="#131417" /></linearGradient>
        <linearGradient id="desk-pad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a4c52" /><stop offset="1" stopColor="#1c1d21" /></linearGradient>
        <linearGradient id="desk-mouse" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#46484f" /><stop offset="0.6" stopColor="#1d1e22" /><stop offset="1" stopColor="#101114" /></linearGradient>
        <radialGradient id="desk-drink" cx="0.45" cy="0.4" r="0.7"><stop offset="0" stopColor="#7a3a12" /><stop offset="0.7" stopColor="#4c1f08" /><stop offset="1" stopColor="#351304" /></radialGradient>
        <radialGradient id="desk-screen-glow"><stop offset="0" stopColor="#8fb6ff" stopOpacity="0.5" /><stop offset="1" stopColor="#8fb6ff" stopOpacity="0" /></radialGradient>
        <radialGradient id="desk-key-glow"><stop offset="0" stopColor="#b06bff" stopOpacity="0.55" /><stop offset="1" stopColor="#b06bff" stopOpacity="0" /></radialGradient>
        <clipPath id="desk-top"><path d={TOP} /></clipPath>
        <filter id="desk-soft" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="7" /></filter>
        <Prints />
      </defs>
      {/* (The wall itself is the page's, so that my name for all this can stand on it.) */}
      <path className="desk-sun desk-sun--wall" d="M0 20L620-150h270L150 420 0 470z" fill="url(#desk-sun)" />
      {/* The wall's foot, dark behind the table. */}
      <path d="M0 470L150 372H1216L1366 470V800H0z" fill="#7a4312" opacity="0.55" />
      <path d="M126 384L1240 384" stroke="#5c300a" strokeWidth="14" opacity="0.35" filter="url(#desk-soft)" />
      {thing('cloth', <Cloth />) || <path d={TOP} fill="#a8683a" />}
      <path className="desk-sun" d="M-80 640L180 372h360L120 800H-80z" fill="#fff0c4" opacity="0.32" clipPath="url(#desk-top)" />

      {thing('laptop', <Laptop />)}
      {thing('controller', <Controller lies={has('laptop')} />)}
      {thing('earphones', <Earphones />)}
      {thing('note', <Note lines={note} />)}
      {thing('glasses', <Glasses />)}
      {thing('drink', <Drink />)}
      {has('keyboard') && <><path className="desk-wire" d="M1010 520C1050 500 1066 540 1072 588" /><path className="desk-wire" d="M560 486C540 440 610 452 640 424" /></>}

      {/* Night falls on all of that; what glows by itself is drawn over it. */}
      <path className="desk-night" d="M0 470L150 372H1216L1366 470V800H0z" />
      <ellipse className="desk-glow" cx="683" cy="430" rx="430" ry="130" fill="url(#desk-screen-glow)" />
      {has('keyboard') && <ellipse className="desk-glow" cx="683" cy="560" rx="400" ry="110" fill="url(#desk-key-glow)" />}
      {thing('screen', <Screen />)}
      {thing('keyboard', <><Keyboard /><Mouse /></>)}
    </svg>
  );
}

/** The top of the table, from its far edge to below the picture. */
const TOP = 'M170 380H1196L1500 800H-134z';

/** The prints on the cloth: my own versions of what is on it, not the real pattern. */
function Prints() {
  return (
    <>
      <g id="print-daisy">
        <path d="M0-34c10-14 26-6 22 10 16-4 24 12 10 22 14 10 6 26-10 22 4 16-12 24-22 10-10 14-26 6-22-10-16 4-24-12-10-22-14-10-6-26 10-22-4-16 12-24 22-10z" fill="#f4ecd2" stroke="#4b3a2c" strokeWidth="2" transform="translate(0 2)" />
        <circle r="13" fill="#c4505f" /><path d="M-6-3l12 6M-6 4L6-4" stroke="#8c2f3d" strokeWidth="2" /><circle r="18" fill="none" stroke="#4b3a2c" strokeWidth="1.4" strokeDasharray="4 4" />
      </g>
      <g id="print-tulip"><path d="M0 34C-2 60 4 80 2 100" stroke="#4b3a2c" strokeWidth="2" fill="none" /><path d="M0 34C-34 22-40-14-28-28-14-22-6-6 0 6 6-6 14-22 28-28 40-14 34 22 0 34z" fill="#cf4a5a" /><path d="M0 32C-12 14-12-24 0-38c12 14 12 52 0 70z" fill="#e0697a" /><path d="M2 84c14-20 26-18 32-22-4 16-14 24-32 24z" fill="#3f8f5f" /></g>
      <g id="print-carrot"><path d="M-3-6c-14-14-12-28-4-36 2 12 6 20 7 30 0-14 2-26 8-34 6 12 4 24-3 36 8-8 14-12 22-12-4 12-12 18-22 20z" fill="#3f8f5f" /><path d="M-20 0c4-12 36-12 40 0 2 14-8 26-20 26S-22 14-20 0z" fill="#eba24d" stroke="#4b3a2c" strokeWidth="2" /><path d="M-12 8h12M2 16h10" stroke="#b86f22" strokeWidth="2" /></g>
      <g id="print-bee"><ellipse cx="0" cy="0" rx="20" ry="13" fill="#f3d27a" stroke="#4b3a2c" strokeWidth="2" /><path d="M-4-13v26M5-13v26" stroke="#4b3a2c" strokeWidth="4" /><circle cx="-23" cy="-2" r="10" fill="#f7ead0" stroke="#4b3a2c" strokeWidth="2" /><circle cx="-26" cy="-3" r="1.6" fill="#4b3a2c" /><path d="M-28-11c-3-7-8-6-9-10M-20-12c0-7 4-7 4-11" stroke="#4b3a2c" strokeWidth="1.6" fill="none" /><path d="M-2-13c-8-18 10-22 8-2M6-13c4-18 20-14 8 0" fill="#ffffffcc" stroke="#4b3a2c" strokeWidth="1.6" /><path d="M24 2c10 6 16-6 26 0" stroke="#4b3a2c" strokeWidth="1.6" fill="none" strokeDasharray="3 4" /></g>
      <g id="print-bear" stroke="#6b4b30" strokeWidth="2.2">
        <circle cx="-38" cy="-40" r="17" fill="#e7c391" /><circle cx="38" cy="-40" r="17" fill="#e7c391" /><circle cx="-38" cy="-40" r="8" fill="#f3dcb8" /><circle cx="38" cy="-40" r="8" fill="#f3dcb8" />
        <path d="M-40 60c-12 40 2 66 40 66s52-26 40-66z" fill="#e7c391" /><ellipse cx="-34" cy="122" rx="20" ry="13" fill="#f3dcb8" /><ellipse cx="34" cy="122" rx="20" ry="13" fill="#f3dcb8" />
        <ellipse cx="0" cy="0" rx="54" ry="48" fill="#ecca9b" /><ellipse cx="0" cy="16" rx="25" ry="19" fill="#f8e7cb" /><ellipse cx="0" cy="8" rx="8" ry="5.5" fill="#5a3c26" />
        <path d="M0 13v8M-9 22q9 8 18 0" fill="none" /><circle cx="-20" cy="-8" r="3" fill="#5a3c26" /><circle cx="20" cy="-8" r="3" fill="#5a3c26" />
        <path d="M-40 46q40 24 80 0l6 14q-46 26-92 0z" fill="#d8606c" /><path d="M-14 58l8 26 10-22z" fill="#c4505f" />
      </g>
    </>
  );
}
/** Where each print lies: what, x, y, how large, how turned. Further back is smaller, and everything lies flat. */
const PRINTED: [string, number, number, number, number][] = [
  ['daisy', 262, 418, 0.55, -8], ['bee', 398, 404, 0.5, 6], ['tulip', 214, 440, 0.4, 10], ['carrot', 1000, 414, 0.5, 8], ['bee', 1130, 436, 0.6, -10], ['daisy', 1180, 500, 0.75, 12], ['tulip', 1010, 456, 0.5, -14],
  ['bear', 1262, 624, 1, 8], ['daisy', 1160, 706, 1.05, -12], ['carrot', 1040, 742, 1, 6], ['bee', 1010, 684, 0.8, -6], ['bear', 474, 684, 0.95, -8],
  ['daisy', 330, 720, 1.1, 10], ['carrot', 346, 632, 0.8, -10], ['bee', 214, 672, 0.95, 10], ['bear', 70, 716, 1.05, -12], ['tulip', 590, 712, 0.9, -6], ['daisy', 802, 792, 1.2, 0], ['carrot', 652, 786, 1, -8], ['daisy', 1330, 776, 1.2, 8], ['tulip', 176, 756, 0.9, 12],
];
function Cloth() {
  return (
    <g clipPath="url(#desk-top)">
      <path d={TOP} fill="url(#desk-cloth)" />
      {PRINTED.map(([what, x, y, size, turn], i) => <use key={i} href={'#print-' + what} transform={`translate(${x} ${y}) scale(${size} ${(size * 0.74).toFixed(3)}) rotate(${turn})`} />)}
      <path d="M300 380C340 520 250 640 280 800M905 380c-30 120 60 260 20 420M1130 380c60 160 120 300 150 420" fill="none" stroke="#b9ae9f" strokeWidth="5" opacity="0.28" filter="url(#desk-soft)" />
    </g>
  );
}

function Laptop() {
  return (
    <g transform="translate(-16 0)">
      <path d="M66 492L356 478 388 612 36 636z" fill="#2b1a08" opacity="0.45" filter="url(#desk-soft)" transform="translate(8 12)" />
      <path d="M36 612L386 592 388 604 34 626z" fill="#0b0c0e" /><path d="M70 474L352 462 386 592 36 612z" fill="url(#desk-lid)" /><path d="M70 474L352 462l2 6-285 12z" fill="#5a5c63" opacity="0.7" />
      <path d="M200 474l70-3 40 128-150 9z" fill="#fff" opacity="0.045" />
    </g>
  );
}
/** A gamepad, seen from above and behind. */
function Controller({ lies }: { lies: boolean }) {
  return (
    <g transform={`translate(192 ${lies ? 520 : 532}) rotate(-7)`}>
      <ellipse cx="4" cy="40" rx="98" ry="24" fill="#000" opacity="0.5" filter="url(#desk-soft)" />
      <path d="M-62-34c-20 0-32 20-38 48-6 26-2 42 12 44 16 2 24-24 40-32h96c16 8 24 34 40 32 14-2 18-18 12-44-6-28-18-48-38-48-10 0-14 5-24 5h-76c-10 0-14-5-24-5z" fill="url(#desk-pad)" stroke="#0c0d0f" strokeWidth="2" />
      <path d="M-60-34c6-10 30-10 38 2M22-32c8-12 32-12 38-2" fill="none" stroke="#0c0d0f" strokeWidth="6" strokeLinecap="round" />
      <circle cx="-54" cy="-6" r="14" fill="#101114" /><circle cx="-54" cy="-9" r="10" fill="#34363b" /><circle cx="24" cy="13" r="13" fill="#101114" /><circle cx="24" cy="10" r="9.5" fill="#34363b" />
      <path d="M-30 6h8v-8h9v8h8v9h-8v8h-9v-8h-8z" fill="#101114" /><circle cx="0" cy="-20" r="7" fill="#f3f4f6" />
      <circle cx="54" cy="-20" r="5" fill="#e0b13c" /><circle cx="54" cy="4" r="5" fill="#4aa35a" /><circle cx="42" cy="-8" r="5" fill="#3d7fc4" /><circle cx="66" cy="-8" r="5" fill="#c9463d" />
    </g>
  );
}
function Earphones() {
  const wire = 'M404 420C360 392 300 408 322 432S430 452 408 428 338 420 360 444 452 440 434 414M322 432c-24 6-30 20-22 26M360 444c-4 14 4 20 16 18';
  return (
    <g fill="none" strokeLinecap="round">
      <path d={wire} stroke="#5b4a35" strokeWidth="6" opacity="0.25" transform="translate(4 6)" /><path d={wire} stroke="#b9b4ac" strokeWidth="5.5" /><path d={wire} stroke="#fbfaf7" strokeWidth="3.6" />
      {[[298, 462, -24], [380, 463, 28]].map(([x, y, turn]) => <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`}><path d="M0-10v10" stroke="#fbfaf7" strokeWidth="7" /><ellipse cx="0" cy="4" rx="9" ry="8" fill="#fbfaf7" stroke="#b9b4ac" /><ellipse cx="0" cy="11" rx="7" ry="6" fill="#f07a22" stroke="#b9530d" /></g>)}
    </g>
  );
}
function Note({ lines }: { lines: string[] }) {
  return (
    <g>
      <path d="M868 420l96-14 24 60-100 16z" fill="#4a3208" opacity="0.4" filter="url(#desk-soft)" transform="translate(5 8)" />
      <g transform="matrix(0.985 -0.14 0.38 0.86 862 418)"><rect width="98" height="72" fill="#f7e27a" /><path d="M98 54v18H78z" fill="#d4b945" />{lines.map((line, i) => <text key={i} x="9" y={24 + i * 21} className="desk-hand">{line}</text>)}</g>
      <path d="M812 446l74 16" stroke="#e8447a" strokeWidth="8" strokeLinecap="round" /><path d="M886 462l9 2" stroke="#7a1f3f" strokeWidth="4" strokeLinecap="round" />
      <g transform="translate(62 4)"><path d="M980 404l-46 64" stroke="#4a3208" strokeWidth="8" opacity="0.25" transform="translate(4 6)" /><path d="M980 404l-46 64" stroke="#f3f4f6" strokeWidth="8" strokeLinecap="round" /><path d="M980 404l-18 25" stroke="#2743b8" strokeWidth="9" strokeLinecap="round" /><path d="M934 468l-4 6" stroke="#2743b8" strokeWidth="4" strokeLinecap="round" /></g>
    </g>
  );
}
/** My glasses, taken off and put down with their arms towards the keyboard. */
function Glasses() {
  const left = 'M-78 8C-82-22-66-34-42-34-20-34-8-24-10 2-12 28-26 40-44 40-64 40-76 30-78 8z', right = 'M78 8C82-22 66-34 42-34 20-34 8-24 10 2 12 28 26 40 44 40 64 40 76 30 78 8z';
  return (
    <g transform="translate(900 700) rotate(-9) scale(0.92 0.76)">
      <g fill="none" stroke="#2b1a08" strokeWidth="9" opacity="0.28" filter="url(#desk-soft)" transform="translate(8 16)"><path d={left} /><path d={right} /></g>
      <path d="M-76-12C-70-50-56-70-48-84M76-12C70-50 58-70 52-86" fill="none" stroke="#1a1614" strokeWidth="7" strokeLinecap="round" /><path d="M-76-14C-70-50-57-68-50-80M76-14C70-50 59-68 53-82" fill="none" stroke="#6a5a50" strokeWidth="1.8" />
      <g fill="#fff" fillOpacity="0.34" stroke="#1a1614" strokeWidth="8"><path d={left} /><path d={right} /></g><path d="M-11-6Q0-18 11-6" fill="none" stroke="#1a1614" strokeWidth="8" strokeLinecap="round" />
      <path d="M-62-14l18-10M-60 2l32-20M26-14l18-10M28 2l32-20" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.75" />
    </g>
  );
}
/** A glass with four lobes, like a flower, and something dark in it. */
function Drink() {
  const rim = 'M0-46C14-58 46-56 50-32 72-26 76-2 58 8 58 30 26 38 0 28-26 38-58 30-58 8-76-2-72-26-50-32-46-56-14-58 0-46z';
  return (
    <g transform="translate(716 678)">
      <ellipse cx="8" cy="78" rx="96" ry="36" fill="#2b1a08" opacity="0.35" filter="url(#desk-soft)" />
      <ellipse cx="0" cy="70" rx="88" ry="34" fill="#8d6f28" /><ellipse cx="0" cy="65" rx="88" ry="34" fill="#cfae58" /><path d="M-64 50l34 34M-26 34l40 62M26 34l32 52M-76 72l66-36M-44 90l100-48M10 96l66-28" stroke="#8a6a26" strokeWidth="2.5" opacity="0.5" />
      <path d="M52 22c40-12 58 10 38 32-12 12-30 12-42 4" fill="none" stroke="#a9826080" strokeWidth="12" /><path d="M54 18c40-10 56 12 36 32" fill="none" stroke="#fff" strokeWidth="3" opacity="0.65" />
      <path d="M-65-6C-64 26-50 52-44 72c16 14 72 14 88 0 6-20 20-46 21-78z" fill="#6b3513" /><path d="M-65-6C-64 26-50 52-44 72c16 14 72 14 88 0 6-20 20-46 21-78z" fill="url(#desk-drink)" opacity="0.75" />
      <path d="M-46 64c18 16 74 16 92 0l-2 8c-16 14-72 14-88 0z" fill="#e8c9a0" opacity="0.7" /><path d="M-22 26c-2 18-4 32-4 48M24 26c2 18 3 32 3 48" stroke="#000" strokeWidth="5" opacity="0.18" fill="none" />
      <path d="M-52 18c4 18 8 30 12 42" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.45" fill="none" /><path d="M46 22c-2 12-5 22-8 32" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.35" fill="none" />
      <g transform="scale(1 0.62)"><path d={rim} fill="#d9bd98" /><path d={rim} fill="#8f5a2c" transform="translate(0 5) scale(0.93)" /><path d={rim} fill="url(#desk-drink)" transform="translate(0 10) scale(0.84 0.8)" /><path d="M-34 8c8-14 24-18 36-14" stroke="#c98a52" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.7" /><path d={rim} fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="3" /></g>
      <g className="desk-steam"><path d="M-18-26c-10-18 10-26 0-46" /><path d="M8-30c-10-20 12-30 2-54" /><path d="M30-24c-8-16 8-22 0-38" /></g>
    </g>
  );
}

const lines = tokens(source.trimEnd(), 'ts').reduce<{ text: string; kind?: string }[][]>((all, { text, kind }) => {
  text.split('\n').forEach((part, i) => { if (i) all.push([]); if (part) all.at(-1)!.push({ text: part, kind }); });
  return all;
}, [[]]);
function Screen() {
  return (
    <g>
      <path d="M592 400l-34 40h250l-34-40z" fill="#000" opacity="0.4" filter="url(#desk-soft)" transform="translate(4 10)" />
      <path className="desk-dark" d="M664 330h38l5 74h-48z" /><path className="desk-dark" d="M598 400h170l32 34q2 8-8 8H574q-10 0-8-8z" /><path d="M598 400h170l4 4H594z" fill="#5a5c63" opacity="0.7" />
      <rect className="desk-dark" x="424" y="48" width="518" height="306" rx="7" /><rect x="431" y="55" width="504" height="284" fill="#0c1a1a" /><path d="M431 346h504" stroke="#33353b" />
      <rect x="431" y="55" width="504" height="22" fill="#12241f" /><text className="desk-code" x="444" y="71"><tspan className="code-comment">touch.ts</tspan></text>
      {lines.map((line, i) => <text key={i} className="desk-code" x="444" y={98 + i * 20}><tspan className="code-comment">{String(i + 1).padStart(2) + '  '}</tspan>{line.map(({ text, kind }, j) => <tspan key={j} className={kind && 'code-' + kind}>{text}</tspan>)}</text>)}
      <rect x="431" y="317" width="504" height="22" fill="#1d3f35" /><text className="desk-code" x="444" y="333">NORMAL</text><text className="desk-code" x="922" y="333" textAnchor="end">Neovim</text>
    </g>
  );
}

/** The keyboard's rows: the name of each key's code, and how wide it is (a normal key is 1). A gap has no name. */
const ROWS: [code: string, wide: number][][] = [
  [['Escape', 1], ['', 1], ...many('F1 F2 F3 F4'), ['', 0.5], ...many('F5 F6 F7 F8'), ['', 0.5], ...many('F9 F10 F11 F12'), ['', 0.4], ...many('PrintScreen ScrollLock Pause')],
  [...many('Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal'), ['Backspace', 2], ['', 0.4], ...many('Insert Home PageUp'), ['', 0.4], ...many('NumLock NumpadDivide NumpadMultiply NumpadSubtract')],
  [['Tab', 1.5], ...many('KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight'), ['Backslash', 1.5], ['', 0.4], ...many('Delete End PageDown'), ['', 0.4], ...many('Numpad7 Numpad8 Numpad9 NumpadAdd')],
  [['CapsLock', 1.75], ...many('KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote'), ['Enter', 2.25], ['', 3.8], ...many('Numpad4 Numpad5 Numpad6'), ['NumpadAdd', 1]],
  [['ShiftLeft', 2.25], ...many('KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash'), ['ShiftRight', 2.75], ['', 1.4], ['ArrowUp', 1], ['', 1.4], ...many('Numpad1 Numpad2 Numpad3 NumpadEnter')],
  [['ControlLeft', 1.25], ['MetaLeft', 1.25], ['AltLeft', 1.25], ['Space', 6.25], ['AltRight', 1.25], ['MetaRight', 1.25], ['ContextMenu', 1.25], ['ControlRight', 1.25], ['', 0.4], ...many('ArrowLeft ArrowDown ArrowRight'), ['', 0.4], ['Numpad0', 2], ['NumpadDecimal', 1], ['NumpadEnter', 1]],
];
function many(codes: string): [string, number][] { return codes.split(' ').map((code) => [code, 1]); }
/** A place on the keyboard, in keys from its left and rows from its back, on the picture: nearer is wider. */
const at = (key: number, row: number) => { const near = row / 6; return [683 + (key - 11.4) * (23.6 + near * 2.6), 480 + row * 15.4 + near * 6]; };
const keys = ROWS.flatMap((row, r) => {
  let from = 0;
  return row.flatMap(([code, wide]) => {
    const left = from + 0.07, right = (from += wide) - 0.07, top = r + (r ? 0.1 : -0.05), foot = r + (r ? 0.9 : 0.75);
    return code ? [{ code, d: 'M' + [at(left, top), at(right, top), at(right, foot), at(left, foot)].map((place) => place.map((n) => n.toFixed(1)).join(' ')).join('L') + 'z' }] : [];
  });
});
function Keyboard() {
  const board = useRef<SVGGElement>(null);
  // Whoever types here types there.
  useEffect(() => {
    const press = (event: KeyboardEvent) => board.current?.querySelectorAll(`[data-code="${CSS.escape(event.code)}"]`).forEach((key) => key.classList.toggle('is-down', event.type === 'keydown'));
    const letGo = () => board.current?.querySelectorAll('.is-down').forEach((key) => key.classList.remove('is-down'));
    window.addEventListener('keydown', press); window.addEventListener('keyup', press); window.addEventListener('blur', letGo);
    return () => { window.removeEventListener('keydown', press); window.removeEventListener('keyup', press); window.removeEventListener('blur', letGo); };
  }, []);
  return (
    <g ref={board}>
      <path d="M404 474H962L1010 622H358z" fill="#1c0d2c" opacity="0.5" filter="url(#desk-soft)" transform="translate(4 12)" />
      <path className="desk-dark" d="M412 464H954l16 8 26 116-22 34H392l-22-34 26-116z" /><path className="desk-plate" d="M412 472H954L976 588H390z" />
      {keys.map(({ code, d }, i) => <path key={i} className="desk-key" data-code={code} d={d} />)}
      <path d="M378 590H988l-16 28H394z" fill="#17181c" /><path d="M378 590H988" stroke="#a65cff" strokeWidth="1.5" opacity="0.8" />
    </g>
  );
}
function Mouse() {
  return (
    <g>
      <path d="M1050 600c14-14 44-14 58 0l30 74c6 26-10 38-34 38s-46-8-50-32z" fill="#000" opacity="0.4" filter="url(#desk-soft)" transform="translate(8 10)" />
      <path d="M1046 598c8-14 44-16 56-2l32 72c10 26-6 42-32 42s-46-10-50-34z" fill="url(#desk-mouse)" stroke="#0c0d0f" strokeWidth="2" /><path d="M1072 588l14 52M1053 640q34-14 66-6" fill="none" stroke="#0a0b0d" strokeWidth="3" /><path d="M1072 600l5 20" stroke="#5a5c63" strokeWidth="8" strokeLinecap="round" />
      <path d="M1056 676c14 24 44 26 62 14" fill="none" stroke="#a65cff" strokeWidth="2.5" opacity="0.8" />
    </g>
  );
}
