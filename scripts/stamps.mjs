/**
 * The stamps on the contact page's envelope (src/site/contact/stamps.txt, one a line).
 *   npm run stamps                       writes stamps.json, and gets the pictures that are not in public/stamps yet
 *   node scripts/stamps.mjs --check      (every build) writes stamps.json, and stops if a picture is missing
 * Each scan comes from Wikimedia Commons once, is cut out of its background and saved twice: small for the
 * envelope, large for looking at it closely. The pictures are kept in the project, so that every build has
 * them all, whether Commons can be reached or not.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { cutOut } from './stamp-cut.mjs';

const root = new URL('../', import.meta.url), out = new URL('public/stamps/', root);
const agent = { 'user-agent': 'HassansDigitalSpace/1.0 (https://hshsdev.pages.dev/contact)' };
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

export function read(text) {
  return text.split('\n').filter((line) => line.trim() && !line.startsWith('#')).map((line) => {
    const [country, file, year, name, note = '', part = ''] = line.split('|').map((cell) => cell.trim());
    return { id: createHash('md5').update(file + part).digest('hex').slice(0, 8), country, file, year: Number(year), name, note, part };
  });
}

export async function get(url) {
  for (let tries = 0; ; tries++) {
    const res = await fetch(url, { headers: agent, signal: AbortSignal.timeout(20_000) });
    if (res.ok) return res;
    // Asked to stay away for a while, it does: the rest is for another time.
    const after = res.headers.get('retry-after') ?? '', asked = Number(after) || Math.ceil((Date.parse(after) - Date.now()) / 1000) || 2 ** tries;
    if (asked > 60) throw Object.assign(new Error(`Wikimedia asks to wait ${asked} seconds`), { wait: asked });
    if (tries >= 4 || (res.status !== 429 && res.status < 500)) throw new Error(`${res.status} for ${url}`);
    await wait(Math.max(1, asked) * 1000);
  }
}

/** Where each file's picture is, at the size nearest what is needed. */
async function addresses(files) {
  const found = new Map();
  for (let i = 0; i < files.length; i += 40) {
    const query = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', titles: files.slice(i, i + 40).map((f) => 'File:' + f).join('|'), prop: 'imageinfo', iiprop: 'url|size', iiurlwidth: '960' });
    const { query: { pages, normalized = [] } } = await (await get('https://commons.wikimedia.org/w/api.php?' + query)).json();
    const asked = new Map(normalized.map(({ from, to }) => [to, from]));
    for (const { title, imageinfo } of pages) if (imageinfo) found.set((asked.get(title) ?? title).slice(5), imageinfo[0].width > 960 ? imageinfo[0].thumburl : imageinfo[0].url);
  }
  return found;
}

export async function picture(bytes, part) {
  let image = sharp(bytes).toColourspace('srgb');
  const { width, height } = await image.metadata();
  if (/\d/.test(part)) {
    const [l, t, r, b] = part.split(' ').map(Number);
    image = image.extract({ left: Math.round(l * width), top: Math.round(t * height), width: Math.round((r - l) * width), height: Math.round((b - t) * height) });
  }
  const { data, info } = await image.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const keep = cutOut(data, info.width, info.height, { triangle: part.startsWith('triangle'), onWhite: part.endsWith('on white'), plain: part === 'background' });
  const cut = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).extract(keep).png().toBuffer();
  const size = (side, quality) => sharp(cut).resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true }).webp({ quality, alphaQuality: 90 }).toBuffer();
  return { small: await size(240, 82), large: await size(800, 84) };
}

if (process.argv[1]?.endsWith('stamps.mjs')) {
  const stamps = read(readFileSync(new URL('src/site/contact/stamps.txt', root), 'utf8'));
  const list = {};
  for (const { id, country, year, name, note } of stamps) (list[country] ??= []).push(note ? [id, year, name, note] : [id, year, name]);
  const json = '{\n' + Object.entries(list).map(([c, s]) => `  "${c}": ${JSON.stringify(s)}`).join(',\n') + '\n}\n', to = new URL('src/site/contact/stamps.json', root);
  if (!existsSync(to) || readFileSync(to, 'utf8') !== json) writeFileSync(to, json);

  mkdirSync(out, { recursive: true });
  const missing = stamps.filter(({ id }, i) => !['.webp', '-s.webp'].every((end) => existsSync(new URL(id + end, out))) && stamps.findIndex((s) => s.id === id) === i);
  if (missing.length && process.argv.includes('--check')) {
    console.error(`Stamps without a picture in public/stamps: ${missing.length}. Run npm run stamps, and commit what it brings.\n` + missing.map((s) => `${s.country} ${s.name}`).join('\n'));
    process.exit(1);
  }
  let unreachable = false;
  const save = async (stamp, bytes) => {
    const { small, large } = await picture(bytes, stamp.part);
    writeFileSync(new URL(stamp.id + '-s.webp', out), small);
    writeFileSync(new URL(stamp.id + '.webp', out), large);
  };
  const ours = missing.filter((s) => s.file.startsWith('scans/')), queue = missing.filter((s) => !ours.includes(s));
  for (const stamp of ours) await save(stamp, readFileSync(new URL('src/site/contact/' + stamp.file, root)));
  let failed = [];
  try {
    const where = queue.length ? await addresses(queue.map((s) => s.file)) : new Map();
    await Promise.all([1, 2, 3].map(async () => {
      for (let stamp; (stamp = queue.shift());) {
        try {
          const url = where.get(stamp.file);
          if (!url) throw new Error('not on Commons');
          await save(stamp, Buffer.from(await (await get(url)).arrayBuffer()));
        } catch (error) {
          failed.push(`${stamp.country} ${stamp.file}: ${error.message}`);
          if (error.wait) failed.push(...queue.splice(0).map((s) => `${s.country} ${s.file}: not asked for`));
        }
      }
    }));
  } catch (error) { unreachable = true; failed = queue.map((s) => s.file); console.warn('Wikimedia Commons can’t be reached:', error.cause?.message ?? error.message); }
  console.log(`Stamps: ${stamps.length} from ${Object.keys(list).length} countries, ${missing.length - failed.length} pictures fetched, ${failed.length} missing.`);
  if (failed.length && !unreachable) console.warn(failed.join('\n'));
  if (failed.length) { console.error('Run npm run stamps again later: it goes on where it stopped.'); process.exitCode = 1; }
}
