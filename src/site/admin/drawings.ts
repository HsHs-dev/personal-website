import { useEffect, useState } from 'react';
import type { KeepsakeDraft } from '../../content/aboutModel';
import { bare, HUNDRED, inInk, KEEPSAKES, spoken, type DrawingSet } from '../../content/ink';

/**
 * The drawings to choose keepsakes from: the list of them all first, then the shapes, a hundred at a time, as
 * they are needed (scripts/about.ts makes the files).
 */
let list: Promise<void> | null = null;
export let set: DrawingSet | null = null;
const places = new Map<string, number>(), byEmoji = new Map<string, string>();
const hundreds = new Map<number, Promise<void>>(), drawn = new Map<string, string>();

const read = async <T>(file: string) => { const res = await fetch(`${KEEPSAKES}set/${file}.json`); if (!res.ok) throw new Error('The drawings didn’t load'); return (await res.json()) as T; };
const loadSet = () => (list ??= read<DrawingSet>('list').then((all) => {
  all.drawings.forEach(([name, emoji], i) => { places.set(name, i); if (emoji) byEmoji.set(bare(emoji), name); });
  set = all;
}).catch((error) => { list = null; throw error; }));

/** The name of a keepsake's drawing; undefined for a picture or a note, null for one that is not in the set. */
export const nameOf = ({ kind, what }: Pick<KeepsakeDraft, 'kind' | 'what'>) => (kind === 'name' ? (places.has(what) ? what : null) : kind === 'emoji' ? byEmoji.get(bare(what)) ?? null : undefined);
/** A drawing in ink, as an address for a picture; nothing until its shapes are here. */
export const artOf = (name: string) => drawn.get(name);

async function need(names: string[]) {
  await loadSet();
  await Promise.all([...new Set(names.map((name) => places.get(name)).filter((at) => at !== undefined).map((at) => Math.floor(at / HUNDRED)))].map((hundred) => {
    const known = hundreds.get(hundred);
    if (known) return known;
    const coming = read<Record<string, string>>(String(hundred)).then((shapes) => { for (const [name, body] of Object.entries(shapes)) drawn.set(name, 'data:image/svg+xml,' + encodeURIComponent(inInk(name, body))); });
    hundreds.set(hundred, coming.catch((error) => { hundreds.delete(hundred); throw error; }));
    return hundreds.get(hundred);
  }));
}
/** Fetches the drawings of some keepsakes, or by their names; what uses it is drawn again when they are here. */
export function useDrawings(wanted: Pick<KeepsakeDraft, 'kind' | 'what'>[]) {
  const [, arrived] = useState(0), [failed, setFailed] = useState(false);
  const key = wanted.map(({ kind, what }) => kind + what).join('|');
  useEffect(() => {
    let here = true;
    void loadSet().then(() => need(wanted.map(nameOf).filter((name) => !!name) as string[])).then(() => { if (here) { setFailed(false); arrived((n) => n + 1); } }, () => { if (here) setFailed(true); });
    return () => { here = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` says all there is to know of `wanted`.
  }, [key]);
  return failed;
}

/** Those a search finds, in the order of the set; with no words, a group. The skin tones only answer their name. */
export function search(words: string, group: number) {
  if (!set) return [];
  const typed = words.trim().toLowerCase();
  if (!typed) return set.drawings.filter(([, , g]) => g === group);
  const named = byEmoji.get(bare(typed));
  if (named) return set.drawings.filter(([name]) => name === named);
  const parts = typed.split(/[\s-]+/), begins = (name: string) => Number(!parts.every((part) => name.split('-').some((word) => word === part)));
  return set.drawings.filter(([name]) => parts.every((part) => name.includes(part)) && (!name.endsWith('skin-tone') || typed.includes('skin'))).sort(([a], [b]) => begins(a) - begins(b));
}
export { spoken };

/** A picture of my own as a keepsake: small, whole, and as light as can be. Null if it cannot be read. */
export async function tinyPicture(file: Blob): Promise<string | null> {
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); } catch { return null; }
  const k = Math.min(1, 216 / Math.max(bitmap.width, bitmap.height)), canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * k)); canvas.height = Math.max(1, Math.round(bitmap.height * k));
  const c = canvas.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  c.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  // (A browser that cannot write WebP answers with a PNG.)
  return canvas.toDataURL('image/webp', 0.86);
}
