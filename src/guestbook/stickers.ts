import type { Sticker } from './doc';

/**
 * The sticker sheet: the house's own things, drawn small, with a white die-cut edge like real vinyl
 * stickers (each drawing is outlined twice: a fat white stroke under the art). 120 x 120 each.
 */
const cut = (art: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><g stroke="#fffaf0" stroke-width="10" stroke-linejoin="round" fill="#fffaf0" filter="drop-shadow(0 2px 2px rgba(60,30,10,.35))">${art.replace(/fill="[^"]*"/g, '').replace(/stroke="[^"]*"/g, '')}</g>${art}</svg>`;

const door = (frame: string, leaf: string, crown: string, detail: string) => cut(`
  <rect x="30" y="34" width="60" height="76" rx="3" fill="${frame}"/>
  ${crown}
  <rect x="37" y="40" width="46" height="70" rx="2" fill="${leaf}"/>
  ${detail}
  <circle cx="76" cy="78" r="3" fill="#d6b16a"/>`);

export const stickerArt: Record<Sticker, string> = {
  rug: cut(`
    <g transform="rotate(-8 60 60)">
      <rect x="14" y="34" width="92" height="52" rx="2" fill="#9a2f20"/>
      <rect x="14" y="40" width="92" height="6" fill="#2b1a14"/><rect x="14" y="74" width="92" height="6" fill="#2b1a14"/>
      <path d="M28 60l8-8 8 8-8 8zM52 60l8-8 8 8-8 8zM76 60l8-8 8 8-8 8z" fill="#f1e3c6"/>
      <path d="M33 60l3-3 3 3-3 3zM57 60l3-3 3 3-3 3zM81 60l3-3 3 3-3 3z" fill="#d89a3c"/>
      <path d="M14 36h-6M14 44h-6M14 52h-6M14 60h-6M14 68h-6M14 76h-6M14 84h-6M106 36h6M106 44h6M106 52h6M106 60h6M106 68h6M106 76h6M106 84h6" stroke="#e9d7b4" stroke-width="2"/>
    </g>`),
  lamp: cut(`
    <path d="M78 14c-18 0-26 8-26 22" fill="none" stroke="#b8923f" stroke-width="5" stroke-linecap="round"/>
    <circle cx="82" cy="14" r="7" fill="#c9a24f"/>
    <path d="M26 66c0-18 12-30 26-30s26 12 26 30c-4 4-8-2-13 2s-9-2-13 2-9-2-13 2-9-2-13-6z" fill="#f2b880"/>
    <path d="M34 60c4-10 10-16 18-18" stroke="#fff1d9" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M52 72v26" stroke="#8a6a3a" stroke-width="2" stroke-dasharray="2 3"/><circle cx="52" cy="101" r="3.5" fill="#c9a24f"/>`),
  clock: cut(`
    <path d="M40 22h40l10 18v34l-30 34-30-34V40z" fill="#6b3a1e"/>
    <circle cx="60" cy="48" r="22" fill="#c9a24f"/><circle cx="60" cy="48" r="18" fill="#f6ecd6"/>
    <path d="M60 48V35M60 48l9 5" stroke="#2b1a14" stroke-width="3" stroke-linecap="round"/>
    <rect x="52" y="76" width="16" height="18" rx="2" fill="#3c2414"/><circle cx="60" cy="88" r="4" fill="#d6b16a"/>`),
  'door-about': door('#efe2c8', '#f6ead4', '<path d="M30 34a30 22 0 0 1 60 0z" fill="#fbf3e2"/><path d="M60 34L40 24M60 34L52 15M60 34l8-19M60 34l20-10" stroke="#f6a6c1" stroke-width="5"/>', '<circle cx="50" cy="56" r="5" fill="#ff9f43"/><rect x="58" y="50" width="12" height="12" fill="#ffd36e" transform="rotate(8 64 56)"/>'),
  'door-work': door('#5a3520', '#7a4a2b', '<rect x="30" y="20" width="60" height="16" fill="#5a3520"/><rect x="35" y="23" width="50" height="10" fill="#cfe0ea"/>', '<rect x="44" y="46" width="32" height="26" fill="#d9e3e8" stroke="#5a3520" stroke-width="2"/>'),
  'door-library': door('#4a2f1f', '#5a3a26', '<path d="M26 34L60 14l34 20z" fill="#5c3a26"/><circle cx="60" cy="27" r="3" fill="#d6b16a"/>', '<path d="M42 48h36M42 66h36M42 84h36" stroke="#3d2618" stroke-width="3"/><path d="M45 47v-14M50 47v-12M55 47v-15M62 47v-13M67 47v-12M45 65v-13M51 65v-14M58 65v-12M66 65v-15M72 65v-13" stroke="#c2703a" stroke-width="4"/>'),
  'door-garden': door('#3e5a3f', '#4c6b4a', '<path d="M30 34c6-14 54-14 60 0" fill="none" stroke="#7f9b62" stroke-width="5"/>', '<rect x="43" y="46" width="34" height="34" fill="#254344"/><circle cx="52" cy="58" r="2.5" fill="#d9ff9e"/><circle cx="66" cy="54" r="2" fill="#d9ff9e"/><circle cx="60" cy="70" r="2.5" fill="#d9ff9e"/>'),
  firefly: cut(`
    <circle cx="60" cy="68" r="30" fill="#e8ffb5" opacity=".55"/>
    <ellipse cx="60" cy="72" rx="12" ry="16" fill="#d9ff7a"/>
    <ellipse cx="60" cy="52" rx="9" ry="9" fill="#3b3326"/>
    <ellipse cx="44" cy="54" rx="16" ry="8" fill="#e9eef5" opacity=".85" transform="rotate(-25 44 54)"/>
    <ellipse cx="76" cy="54" rx="16" ry="8" fill="#e9eef5" opacity=".85" transform="rotate(25 76 54)"/>
    <path d="M56 44c-4-8-10-10-14-10M64 44c4-8 10-10 14-10" stroke="#3b3326" stroke-width="2.5" fill="none" stroke-linecap="round"/>`),
  plant: cut(`
    <path d="M40 78h40l-5 30H45z" fill="#bd825f"/><rect x="36" y="72" width="48" height="10" rx="2" fill="#c89170"/>
    <path d="M60 74C58 56 44 44 30 42c2 16 14 26 30 32zM60 74c2-20 16-34 32-36-2 18-14 30-32 36zM60 74c-2-24 2-42 0-58 8 14 10 34 0 58z" fill="#7f9b62"/>
    <path d="M60 74C52 60 44 52 34 46M60 74c6-14 16-24 28-30M60 74V24" stroke="#5f7a48" stroke-width="2" fill="none"/>`),
  books: cut(`
    <rect x="22" y="84" width="76" height="14" rx="2" fill="#925b4d"/>
    <rect x="28" y="70" width="64" height="14" rx="2" fill="#66837d"/>
    <rect x="24" y="56" width="70" height="14" rx="2" fill="#bfab68"/>
    <path d="M30 88h60M34 74h52M30 60h58" stroke="#f4e4bf" stroke-width="2" opacity=".7"/>
    <path d="M70 56c0-14 8-26 20-32l3 6c-10 6-16 14-16 26z" fill="#c14a3a"/>`),
  heart: cut(`<path d="M60 100C30 80 16 62 18 44c2-14 14-22 26-20 8 1 13 6 16 12 3-6 8-11 16-12 12-2 24 6 26 20 2 18-12 36-42 56z" fill="#d9534f"/><path d="M34 40c2-6 8-8 12-7" stroke="#ffd7d2" stroke-width="5" fill="none" stroke-linecap="round"/>`),
  star: cut(`<path d="M60 12l13 30 32 3-24 21 7 32-28-17-28 17 7-32-24-21 32-3z" fill="#ffc93c"/><path d="M60 30l5 13" stroke="#fff3c4" stroke-width="5" stroke-linecap="round"/>`),
  tomato: cut(`<circle cx="60" cy="66" r="36" fill="#e1442f"/><path d="M60 34l-10-10 6 12-16-4 12 10-12 6 16-2-2 12 6-12 6 12-2-12 16 2-12-6 12-10-16 4 6-12z" fill="#5e9a43"/><path d="M40 56c2-8 8-12 14-13" stroke="#ffb3a6" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="16" y="88" width="88" height="14" fill="#111" transform="rotate(-4 60 95)"/><text x="60" y="99" font-family="monospace" font-weight="700" font-size="11" fill="#ffe14d" text-anchor="middle" transform="rotate(-4 60 95)">BRUTAL!</text>`),
  quill: cut(`<path d="M30 104L86 18c10 6 12 22 4 38-8 18-26 30-44 34z" fill="#f1ece0"/><path d="M30 104L84 24" stroke="#b9ad92" stroke-width="2.5"/><path d="M58 66l14-4M50 76l16-2M66 52l14-8" stroke="#d9cfb8" stroke-width="2"/><path d="M26 110l6-8" stroke="#1c2430" stroke-width="4" stroke-linecap="round"/>`),
};

export const stickerNames: Record<Sticker, string> = {
  rug: 'The rug', lamp: 'The lamp', clock: 'The clock', 'door-about': 'About door', 'door-work': 'Work door', 'door-library': 'Library door', 'door-garden': 'Garden door',
  firefly: 'A firefly', plant: 'A plant', books: 'Books', heart: 'A heart', star: 'A star', tomato: 'The Brutal Tomato', quill: 'A quill',
};

/** Stickers as images, made once each. */
const cache = new Map<Sticker, HTMLImageElement>();
export function stickerImage(name: Sticker): HTMLImageElement {
  let image = cache.get(name);
  if (!image) {
    image = new Image();
    image.decoding = 'async';
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(stickerArt[name]);
    cache.set(name, image);
  }
  return image;
}
export const STICKER_SIZE = 120;
