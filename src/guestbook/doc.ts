/**
 * A guest book page: what a guest drew, wrote and pasted, in the order they did it (so it can be
 * replayed). Shared by the editor, the reader and the server, which checks every page against it
 * before it is kept (validate below): nothing here is ever turned into HTML, it is only drawn.
 *
 * The canvas is endless; coordinates are page units (1 unit = 1 CSS pixel at 100% zoom), clamped to
 * ±LIMIT. Each item carries `t`, the milliseconds since the guest started, for the replay.
 */
export const VERSION = 1;
export const LIMIT = 20000;

export const papers = ['blank', 'lined', 'grid', 'dotted', 'kraft', 'black'] as const;
export type Paper = (typeof papers)[number];

export const pens = ['pencil', 'pen', 'brush', 'marker', 'eraser'] as const;
export type Pen = (typeof pens)[number];

export const shapes = ['line', 'arrow', 'rect', 'ellipse'] as const;
export type ShapeKind = (typeof shapes)[number];

export const fonts = ['caveat', 'sriracha', 'aref', 'lilita', 'fraunces'] as const;
export type Font = (typeof fonts)[number];

export const stickers = ['rug', 'lamp', 'clock', 'door-about', 'door-work', 'door-library', 'door-garden', 'firefly', 'plant', 'books', 'heart', 'star', 'tomato', 'quill'] as const;
export type Sticker = (typeof stickers)[number];

export const frames = ['polaroid', 'tape', 'plain'] as const;
export type Frame = (typeof frames)[number];

/** A point: x, y, pressure (0 to 1), and the time it was drawn (ms since the stroke began). */
export type Point = [x: number, y: number, pressure: number, t: number];

export type Stroke = { type: 'stroke'; t: number; pen: Pen; color: string; size: number; points: Point[] };
export type Shape = { type: 'shape'; t: number; shape: ShapeKind; color: string; size: number; fill: boolean; x1: number; y1: number; x2: number; y2: number };
export type Text = { type: 'text'; t: number; text: string; font: Font; color: string; size: number; x: number; y: number; rotate: number };
export type StickerItem = { type: 'sticker'; t: number; sticker: Sticker; x: number; y: number; scale: number; rotate: number };
export type ImageItem = { type: 'image'; t: number; image: string; x: number; y: number; w: number; h: number; rotate: number; frame: Frame; caption: string };
export type Item = Stroke | Shape | Text | StickerItem | ImageItem;

export type Doc = { v: typeof VERSION; paper: Paper; frame: boolean; items: Item[] };

/** A page Hassan deletes can be restored for this many days; then it is erased. */
export const BIN_DAYS = 30;
export const MAX_ITEMS = 4000;
export const MAX_POINTS = 150_000;
export const MAX_DOC_BYTES = 1_500_000;
export const MAX_IMAGES = 6;
export const MAX_IMAGE_BYTES = 450_000;
export const MAX_THUMB_BYTES = 150_000;
export const MAX_NAME = 40;
export const MAX_TEXT = 500;
export const MAX_CAPTION = 80;

const color = /^#[0-9a-f]{6}$/i;
const imageId = /^[a-z0-9]{6,24}$/;
const num = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const coord = (v: unknown) => num(v, -LIMIT, LIMIT);
const one = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v);
const text = (v: unknown, max: number) => typeof v === 'string' && [...v].length <= max;

/** Checks a page from a stranger; returns why it was refused, or null. */
export function validate(doc: unknown): string | null {
  if (!doc || typeof doc !== 'object') return 'not a page';
  const d = doc as Record<string, unknown>;
  if (d.v !== VERSION) return 'unknown version';
  if (!one(papers, d.paper)) return 'unknown paper';
  if (typeof d.frame !== 'boolean') return 'bad frame';
  if (!Array.isArray(d.items) || d.items.length > MAX_ITEMS) return 'too many things on the page';
  let points = 0;
  const images = new Set<string>();
  for (const raw of d.items) {
    if (!raw || typeof raw !== 'object') return 'bad item';
    const it = raw as Record<string, unknown>;
    if (!num(it.t, 0, 1e8)) return 'bad time';
    switch (it.type) {
      case 'stroke': {
        if (!one(pens, it.pen) || typeof it.color !== 'string' || !color.test(it.color) || !num(it.size, 1, 200)) return 'bad stroke';
        if (!Array.isArray(it.points) || it.points.length < 1) return 'bad stroke';
        points += it.points.length;
        if (points > MAX_POINTS) return 'too much ink';
        for (const p of it.points) if (!Array.isArray(p) || p.length !== 4 || !coord(p[0]) || !coord(p[1]) || !num(p[2], 0, 1) || !num(p[3], 0, 1e7)) return 'bad point';
        break;
      }
      case 'shape':
        if (!one(shapes, it.shape) || typeof it.color !== 'string' || !color.test(it.color) || !num(it.size, 1, 100) || typeof it.fill !== 'boolean') return 'bad shape';
        if (![it.x1, it.y1, it.x2, it.y2].every(coord)) return 'bad shape';
        break;
      case 'text':
        if (!text(it.text, MAX_TEXT) || !one(fonts, it.font) || typeof it.color !== 'string' || !color.test(it.color) || !num(it.size, 8, 400)) return 'bad text';
        if (!coord(it.x) || !coord(it.y) || !num(it.rotate, -180, 180)) return 'bad text';
        break;
      case 'sticker':
        if (!one(stickers, it.sticker) || !coord(it.x) || !coord(it.y) || !num(it.scale, 0.1, 10) || !num(it.rotate, -180, 180)) return 'bad sticker';
        break;
      case 'image':
        if (typeof it.image !== 'string' || !imageId.test(it.image) || !one(frames, it.frame) || !text(it.caption, MAX_CAPTION)) return 'bad image';
        if (!coord(it.x) || !coord(it.y) || !num(it.w, 8, 4000) || !num(it.h, 8, 4000) || !num(it.rotate, -180, 180)) return 'bad image';
        images.add(it.image);
        break;
      default:
        return 'unknown item';
    }
  }
  if (images.size > MAX_IMAGES) return 'too many pictures';
  return null;
}

/** The images a page uses, by id. */
export const imagesOf = (doc: Doc) => [...new Set(doc.items.flatMap((it) => (it.type === 'image' ? [it.image] : [])))];

/** Who signed, tidied: one line, no control characters, at most MAX_NAME characters. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  const name = raw.replace(/\s+/g, ' ').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
  if (!name || [...name].length > MAX_NAME) return null;
  return name;
}

/** The page's title. */
export const wasHere = (name: string) => `${name} was here`;
