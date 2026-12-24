/**
 * Pictures at the desk, for a project or a note: made no larger than a page shows them, as WebP. A recording (a GIF or WebP
 * that moves) stays as it is, and gets a still for whoever asks for less motion: the same name, and "-moving".
 */
export type Ready = { still: string; moving?: string; /** It moves, but is too large to go online that way. */ heavy?: boolean };
const WIDEST = 1600, MOST = 3_900_000;

const asData = (blob: Blob) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result as string); reader.onerror = () => reject(reader.error!); reader.readAsDataURL(blob); });
/** More than one frame: a GIF says so before each of them, a WebP once. */
function moves(bytes: Uint8Array) {
  if (bytes[0] === 0x47 && bytes[1] === 0x49) { let frames = 0; for (let i = 0; i < bytes.length - 3 && frames < 2; i++) if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9 && bytes[i + 2] === 4) frames++; return frames > 1 ? 'gif' : null; }
  return String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP' && String.fromCharCode(...bytes.subarray(12, 16)) === 'VP8X' && bytes[20] & 2 ? 'webp' : null;
}
/** Null if it is no picture. `square`: an icon, cut to its middle. */
export async function readPicture(blob: Blob, square = false): Promise<Ready | null> {
  const url = URL.createObjectURL(blob), image = new Image();
  try { image.src = url; await image.decode(); } catch { return null; } finally { URL.revokeObjectURL(url); }
  const drawing = blob.type === 'image/svg+xml', w = image.naturalWidth || 1200, h = image.naturalHeight || 750, canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
  if (square) {
    const side = Math.min(w, h), to = drawing ? 384 : Math.min(384, side);
    canvas.width = canvas.height = to; c.imageSmoothingQuality = 'high';
    c.drawImage(image, (w - side) / 2, (h - side) / 2, side, side, 0, 0, to, to);
    return { still: canvas.toDataURL('image/webp', 0.9) };
  }
  const k = drawing ? WIDEST / w : Math.min(1, WIDEST / w);
  canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); c.imageSmoothingQuality = 'high';
  c.drawImage(image, 0, 0, canvas.width, canvas.height);
  const still = canvas.toDataURL('image/webp', 0.84), bytes = new Uint8Array(await blob.arrayBuffer()), kind = moves(bytes);
  if (!kind) return { still };
  if (blob.size > MOST) return { still, heavy: true };
  return { still, moving: await asData(new Blob([bytes], { type: 'image/' + kind })) };
}
const kindOf = (data: string) => (/^data:image\/(\w+)/.exec(data)?.[1] ?? 'webp').replace('jpeg', 'jpg');
/** A name for a file, from whatever it was called. */
export const plainName = (name: string) => name.replace(/\.\w+$/, '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48).replace(/-$/, '') || 'picture';
/** A mark that no picture had before: a new picture is a new address, so no browser shows the old one. */
export const newMark = () => Math.random().toString(36).slice(2, 7);
/** A picture under a name of its own (`path`, without its ending): its files by name, and its address on the page. */
export function filed(at: string, path: string, { still, moving }: Ready) {
  const first = `${path}.${kindOf(still)}`;
  return { src: at + first, files: { [first]: still, ...(moving && { [`${path}-moving.${kindOf(moving)}`]: moving }) } };
}
export const named = (slug: string, name: string, ready: Ready, mark = newMark()) => filed('/work/', `${slug}/${plainName(name)}-${mark}`, ready);
/** The whole picture of a link's preview: 1200 by 630, as the apps expect it, its middle if it is of another shape. */
export async function readPreview(blob: Blob): Promise<Ready | null> {
  const image = await createImageBitmap(blob).catch(() => null);
  if (!image) return null;
  const canvas = Object.assign(document.createElement('canvas'), { width: 1200, height: 630 }), c = canvas.getContext('2d')!, k = Math.max(1200 / image.width, 630 / image.height);
  c.imageSmoothingQuality = 'high'; c.fillStyle = '#ffffff'; c.fillRect(0, 0, 1200, 630);
  c.drawImage(image, 600 - (image.width * k) / 2, 315 - (image.height * k) / 2, image.width * k, image.height * k);
  return { still: canvas.toDataURL('image/jpeg', 0.86) };
}
/** A picture from somewhere on the web, brought here by the server (server/picture.ts). */
export async function fetchPicture(url: string, room = 'work'): Promise<Blob> {
  const res = await fetch(`/api/guestbook/admin/rooms/${room}/get?url=` + encodeURIComponent(url)).catch(() => null);
  if (!res?.ok) throw Object.assign(new Error(((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? 'That picture didn’t arrive'), { status: res?.status });
  return res.blob();
}
/** A short mark of what is in a file, the same for the same picture. */
export const markOf = async (blob: Blob) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', await blob.arrayBuffer()))].slice(0, 3).map((b) => b.toString(16).padStart(2, '0')).join('');

/** Pictures as addresses that a page can show, made once each. (As text they are megabytes, and would be sent to the preview at every letter.) */
const shown = new Map<string, string>();
export function shownAt(name: string, data: string) {
  const had = shown.get(name);
  if (had) return had;
  const [head, body] = data.split(','), url = URL.createObjectURL(new Blob([Uint8Array.from(atob(body), (letter) => letter.charCodeAt(0))], { type: /^data:([^;]+)/.exec(head)![1] }));
  shown.set(name, url);
  return url;
}
