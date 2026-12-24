import { fail } from './visitor';

const MAX_PICTURE = 8_000_000;
/** A picture from somewhere else, through here: a browser may show one from another site, but not work on it. */
export async function pictureFrom(address: string): Promise<Response> {
  if (!URL.canParse(address) || new URL(address).protocol !== 'https:' || new URL(address).port) return fail(400, 'A link begins with https://');
  let res: Response;
  try { res = await fetch(address, { headers: { 'user-agent': 'hshsdev-back-office (+https://hshsdev.pages.dev)', accept: 'image/*' }, signal: AbortSignal.timeout(15_000) }); } catch { return fail(502, 'That picture didn’t arrive'); }
  const type = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (!res.ok || !res.body) return fail(502, 'That picture didn’t arrive');
  if (!/^image\/(jpeg|png|webp|gif|avif|svg\+xml)$/.test(type)) return fail(400, 'That link is no picture. On most sites: right-click the picture, Copy image address');
  const parts: Uint8Array[] = [], reader = res.body.getReader();
  for (let size = 0; ;) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((size += value.length) > MAX_PICTURE) { await reader.cancel(); return fail(400, 'That picture is too large'); }
    parts.push(value);
  }
  // Opened by itself, it can do nothing: a drawing (SVG) may carry code.
  return new Response(new Blob(parts as Uint8Array<ArrayBuffer>[]), { headers: { 'content-type': type, 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
}
