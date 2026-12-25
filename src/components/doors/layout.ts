/**
 * Where everything in the hall stands, worked out from the window's size alone: no 3D needed. The scene
 * lays itself out with it, and so does the page before the scene exists (its picture, the door names, the
 * floor), so the two agree to the pixel and nothing moves when the 3D takes over.
 */
export interface HallSpace {
  /** Pixels of floor to keep in front of the doors. */
  floorSpace: number | ((width: number, grid: boolean) => number);
  /** Stacked: floor on top of that, for what else lies there. The hall is as much taller, so the doors stay as large. */ more?: number;
  /** Width of the right-hand wall. */
  side?: (width: number, grid: boolean) => number;
  /** A band kept clear at the top. */
  top?: (width: number, grid: boolean) => number;
}
export interface HallPlan {
  /** Doors stacked two by two. */
  grid: boolean;
  side: number;
  /** The floor line, px from the top. */
  floor: number;
  /** Pixels to a world unit. */
  unit: number;
  /** Where world x = 0 (the middle of the back wall) falls, px. */
  centre: number;
  /** Each door's place in the world: [x, y]. */
  doors: [number, number][];
}

/** The rest camera looks down on the hall a little: from (0, 2.3, 26) at the wall. */
const TILT = Math.hypot(2.3, 26), COS = 26 / TILT, SIN = 2.3 / TILT;
/** The stacked top row stands on a landing, with room under it for the lower row's names. */
export const UPPER = 7.8;
/** A row of doors stands this much left of the middle: the wall right of it also has the guest book and the screen. */
const LEFT = 0.65;
/** Doors with their crowns (arch, transom, pediment, arbor) stand about this tall. */
const TALL = 5.3;

export function planHall(width: number, height: number, count: number, hall: HallSpace): HallPlan {
  // The doors as large as they can be: a row of four, or two by two when that gives bigger doors (phones,
  // tablets standing up). The floor keeps a fixed band for names, rug and chalk; any height left over is
  // shared between a little more wall and a little more floor, never a void.
  const floorFor = (stacked: boolean) => {
    const more = stacked ? hall.more ?? 0 : 0;
    return more + Math.min(typeof hall.floorSpace === 'function' ? hall.floorSpace(width, stacked) : hall.floorSpace, (height - more) * (stacked ? 0.5 : 0.42));
  };
  const rowSide = hall.side?.(width, false) ?? 0, gridSide = hall.side?.(width, true) ?? 0;
  const rowTop = hall.top?.(width, false) ?? 0, gridTop = hall.top?.(width, true) ?? 0;
  const rowWidth = count * 3.35 + (width - rowSide < 1250 ? 3.4 : 4.4);
  const rowScale = Math.min((width - rowSide) / rowWidth, (height - floorFor(false) - rowTop) / (TALL + 0.5));
  const gridScale = count > 2 ? Math.min((width - gridSide) / 7.6, (height - floorFor(true) - gridTop) / (UPPER + TALL + 1)) : 0;
  // A row needs room for each door's name under it; otherwise stack two by two.
  const rowFits = (width - rowSide) / count >= 215;
  const grid = count > 2 && (!rowFits || gridScale > rowScale * 1.08);
  const side = grid ? gridSide : rowSide, top = grid ? gridTop : rowTop, unit = grid ? gridScale : rowScale;
  const content = (grid ? UPPER + TALL + 1 : TALL + 0.5) * unit;
  const spare = Math.max(0, height - floorFor(grid) - top - content);
  // Columns far enough apart that their names never touch, close enough to stay on screen.
  const half = nameHalf(width, side, grid);
  const gridX = Math.max(1.3, Math.min(Math.max(2.6, (half + 8) / unit), ((width - side) / 2 - half - 4) / unit));
  return {
    grid, side, unit, floor: top + content + spare * 0.3, centre: (width - side) / 2,
    doors: Array.from({ length: count }, (_, i) => [grid ? (i % 2 ? gridX : -gridX) : (i - (count - 1) / 2) * 3.35 - LEFT, grid && i < 2 ? UPPER : 0]),
  };
}
/** The farthest right of the last door that the guest book ever stands. The hall's kept picture has it there. */
export const BOOK_FAR = 3.05;
/**
 * How far right of the last door the guest book stands (and the screen over it): midway between the Garden
 * door's vine and the corner, but never into the corner (the inkpot's arm reaches about 0.85 past its post).
 */
export function bookBeside(plan: HallPlan) {
  const room = plan.centre / plan.unit - Math.max(...plan.doors.map(([x]) => x));
  return Math.max(1.8, Math.min(BOOK_FAR, (1.34 + room) / 2 - 0.05, room - 0.95));
}
/** The red button hangs this far left of the first door's middle: between it and the edge of the wall. */
export const BUTTON_LEFT = 2.1;
/** Half a name: stacked, each of the two takes at most half the back wall (less 8 px, as the page sets them). */
export const nameHalf = (width: number, side: number, grid: boolean) => (grid ? Math.min(((width - side) / 2 - 8) / 2, 100) : Math.min((width - side) * 0.25, 100));

/** Where a point in the hall falls on the page, px. */
export const onPage = (plan: HallPlan, x: number, y: number, z: number) => ({ x: plan.centre + x * plan.unit, y: plan.floor - (y * COS - z * SIN) * plan.unit });
