import { COVER_HEIGHT, isRightToLeft, spineColour } from '../../content/libraryModel';

/**
 * Covers at the desk: a picture from a catalogue, a link or this computer, made ready for the shelf as
 * scripts/cover.mjs does it: no taller than it is ever shown, a WebP, with the colour its spine will have.
 */
export type Cover = { data: string; spine: string; aspect: number; height: number; /** How good it is, beside others. */ score: number };

async function picture(blob: Blob) {
  const url = URL.createObjectURL(blob), image = new Image();
  try { image.src = url; await image.decode(); return image; } catch { return null; } finally { URL.revokeObjectURL(url); }
}
/** Null if it is no picture, or a catalogue's way of saying that it has none. One I chose myself is trusted further. */
export async function readCover(blob: Blob, title: string, chosen = false): Promise<Cover | null> {
  const image = await picture(blob);
  if (!image) return null;
  const drawing = blob.type === 'image/svg+xml', w = image.naturalWidth || 600, h = image.naturalHeight || 900;
  if (w < 80 || h < 100) return null;
  const k = drawing ? COVER_HEIGHT / h : Math.min(1, COVER_HEIGHT / h), canvas = document.createElement('canvas');
  canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  c.imageSmoothingQuality = 'high';
  c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height);
  c.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = c.getImageData(0, 0, canvas.width, canvas.height), shades = new Uint32Array(256), pixels = data.length / 4;
  let sum = 0, squares = 0;
  for (let i = 0; i < data.length; i += 4) { const v = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) | 0; shades[v]++; sum += v; squares += v * v; }
  // One flat colour; or, from a catalogue, small and with hardly anything on it.
  const flat = Math.sqrt(Math.max(0, squares / pixels - (sum / pixels) ** 2)) < 4;
  const detail = shades.reduce((bits, n) => (n ? bits - (n / pixels) * Math.log2(n / pixels) : bits), 0);
  if (flat || (!chosen && detail < 2.2 && h < 260)) return null;
  // The spine is the edge it is on: the left, or for Arabic the right.
  const strip = Math.max(2, Math.round(canvas.width * 0.12)), edge = c.getImageData(isRightToLeft(title) ? canvas.width - strip : 0, 0, strip, canvas.height).data;
  const mean = [0, 1, 2].map((channel) => { let total = 0; for (let i = channel; i < edge.length; i += 4) total += edge[i]; return total / (edge.length / 4) / 255; });
  const aspect = Math.round((w / h) * 100) / 100;
  return {
    data: canvas.toDataURL('image/webp', 0.84), spine: spineColour(mean[0], mean[1], mean[2]), aspect: Math.min(1.5, Math.max(0.4, aspect)), height: canvas.height,
    // Books are taller than wide; a square picture is mostly a crop, or an advertisement.
    score: Math.min(drawing ? COVER_HEIGHT : h, 1600) * (aspect >= 0.5 && aspect <= 0.88 ? 1 : 0.45),
  };
}
export const coverAt = (url: string) => '/api/guestbook/admin/rooms/library/cover?url=' + encodeURIComponent(url);
/** A cover from somewhere on the web, brought here by the server (server/catalogue.ts). */
export async function fetchCover(url: string, title: string, chosen = false): Promise<Cover | null> {
  const res = await fetch(coverAt(url)).catch(() => null);
  if (!res?.ok) { if (chosen) throw new Error(((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? 'That picture didn’t arrive'); return null; }
  return readCover(await res.blob(), title, chosen);
}
/** All those that are covers, the best first. */
export const fetchCovers = async (urls: string[], title: string) => (await Promise.all(urls.map((url) => fetchCover(url, title)))).filter((cover) => cover !== null).sort((a, b) => b.score - a.score);
/** (A browser that cannot write WebP answers with a PNG.) A new picture is a new address: no browser shows the old one. */
export const coverName = (slug: string, data: string) => `${slug}--${Math.random().toString(36).slice(2, 7)}.${data.startsWith('data:image/webp') ? 'webp' : 'png'}`;
