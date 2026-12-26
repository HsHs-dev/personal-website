import { BOOK_FAR, bookBeside, onPage, planHall, type HallPlan, type HallSpace } from '../../components/doors/layout';
import pictures from './hall-pictures.json';

/** Wide enough for the hall's sign to stand on the floor, bottom left; narrower, it hangs along the top. */
export const SIGN_ON_FLOOR = 1200;

/**
 * Floor kept in front of the doors, in pixels (door labels, the rug and the chalk invitation), the
 * strip of the stage the right-hand wall takes, and (on narrower screens) a band at the top for the sign.
 */
export const HALL: HallSpace = {
  // Stacked, the floor also carries the guest book's lectern (a picture of it, about 190 px) and the red button (about 110).
  floorSpace: (_width: number, grid: boolean) => (grid ? 632 : 330),
  side: (width: number, grid: boolean) => Math.round(grid ? Math.max(58, width * 0.15) : Math.min(260, Math.max(150, width * 0.14))),
  top: (width: number, grid: boolean) => (!grid && width >= SIGN_ON_FLOOR ? 0 : grid ? 104 : 92),
};
/** With the newspaper lying on the phones' floor (its height and the space under it; --paper-room in home.css). */
export const WITH_PAPER: HallSpace = { ...HALL, more: 216 };
export const picture = (name: string) => `/hall/${name}.webp?v=${pictures.v}`;

const DOORS = ['about', 'work', 'library', 'garden'];

/**
 * How the hall's kept picture is laid out in a window `width` wide, px: which file, how wide that whole file is there and where it
 * begins (`from`), and the strip of the window it is seen in.
 */
export function pictureParts(plan: HallPlan, width: number, shape: { left: number; up: number; tall: number; back: number; side: number }) {
  const top = plan.floor - shape.up * plan.unit, tall = shape.tall * plan.unit;
  // The back wall's picture has the guest book as far right as it ever stands. Where it stands nearer, the
  // wall from just past the last door on is the same picture again, moved over by the difference.
  const back = plan.centre - shape.left * plan.unit, end = Math.min(plan.centre * 2, back + shape.back * plan.unit);
  const nearer = plan.grid ? 0 : (BOOK_FAR - bookBeside(plan)) * plan.unit;
  const cut = plan.centre + (Math.max(...plan.doors.map(([x]) => x)) + 1.55) * plan.unit;
  return ([['back', back, back, nearer ? cut : end], ['book', back - nearer, cut, nearer ? end : cut], ['side', width - plan.side, width - plan.side, width - plan.side + shape.side * plan.unit]] as const).map(([part, from, left, right]) => {
    const file = part === 'side' ? 'side' : 'back';
    return { part, file, left, right, from, whole: shape[file] * plan.unit, top, tall };
  });
}

/**
 * Sets the hall out before there is any 3D: the floor line, the door names, and the hall's own finished
 * picture under them, all from the window's size (the scene uses the same plan, so nothing moves when it
 * takes over). It runs twice: from a few lines inside the page itself, before any other script has
 * loaded, and again when React has built the room. No React and no three.js in here, so it stays small.
 */
export function placeHall(room: HTMLElement) {
  const set = (name: string, value: number) => room.style.setProperty(name, value.toFixed(2) + 'px');
  const hall = room.dataset.paper === undefined ? HALL : WITH_PAPER;
  let plan = planHall(room.clientWidth, room.clientHeight, DOORS.length, hall);
  // The room's own height depends on whether the doors stack, so that is settled first.
  if (room.dataset.layout !== (plan.grid ? 'stacked' : 'row')) {
    room.dataset.layout = plan.grid ? 'stacked' : 'row';
    plan = planHall(room.clientWidth, room.clientHeight, DOORS.length, hall);
  }
  const width = room.clientWidth, height = room.clientHeight;
  if (!width || !height) return;
  room.dataset.sign = !plan.grid && width >= SIGN_ON_FLOOR ? 'floor' : 'top';
  set('--floor-line', plan.floor); set('--floor-h', height - plan.floor); set('--side', plan.side);
  room.querySelectorAll<HTMLElement>('.hds-label').forEach((label) => {
    const at = plan.doors[DOORS.indexOf(label.dataset.door ?? '')];
    if (!at) return;
    const { x, y } = onPage(plan, at[0], at[1] - 0.12, 0.35);
    label.style.left = x + 'px'; label.style.top = y + 'px';
  });
  // Which picture fits: the row's, or the phones' (their two columns stand 1.9 units out from the middle).
  // Tablets in between, and windows wider or taller than the pictures reach, wait for the scene itself.
  const name = !plan.grid ? 'row' : Math.abs(plan.doors[1][0] - 1.9) < 0.08 ? 'phone' : null;
  const shape = name ? pictures.shapes[name] : null;
  if (!shape || plan.centre / plan.unit > shape.left + 0.05 || plan.floor / plan.unit > shape.up + 0.05) { delete room.dataset.picture; return; }
  const night = document.documentElement.dataset.theme === 'dark' ? 'night' : 'day';
  for (const { part, file, left, right, from, whole, top, tall } of pictureParts(plan, width, shape)) {
    const el = room.querySelector<HTMLElement>('.hall-picture-' + part);
    if (!el) continue;
    Object.assign(el.style, { left: left + 'px', top: top + 'px', width: Math.max(0, right - left) + 'px', height: tall + 'px', backgroundPosition: `${from - left}px 0`, backgroundSize: `${whole}px 100%`, backgroundImage: `url("${picture(`${name}-${file}-${night}`)}")` });
  }
  room.dataset.picture = '';
}
