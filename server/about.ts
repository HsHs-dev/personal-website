import { finish, readDraft, whatChanged, type FindArt } from '../src/content/aboutModel';
import { BRANCH, commit, decode, encode, fileAt, pictureKind, there, versionsOf } from './github';
import type { Log } from './rooms';
import { fail, json, small, type Env } from './visitor';

/** The About room at the desk: one file of words, and the pictures its keepsakes ask for. */
const FILE = 'content/about.md', PICTURES = 'public/about/keepsakes/';
const MAX_BYTES = 3_000_000, MAX_PICTURES = 12, MAX_PICTURE_BYTES = 250_000;
const picturesIn = (text: string) => readDraft(text).draft.stops.flatMap(({ keepsakes }) => keepsakes.flatMap(({ kind, what }) => (kind === 'file' ? [what] : [])));

/** What is wrong with the text, in words; or what it changes. */
function read(text: string, was: string, hasPicture: (name: string) => boolean): { wrong: string } | { changes: string } {
  const { draft, faults } = readDraft(text);
  // The drawings are looked up when the site is built (the set is too large to have here): the form offers only those there are.
  const find: FindArt = ({ kind, what }) => (kind !== 'file' || hasPicture(what) ? { src: what, name: what } : undefined);
  const first = [...faults, ...finish(draft, find).faults][0];
  if (first) return { wrong: (first.stop === undefined ? '' : (draft.stops[first.stop].place || 'A stop') + ': ') + first.words };
  return { changes: whatChanged(readDraft(was).draft, draft) };
}

async function publish(request: Request, env: Env, log: Log) {
  const body = await small<{ text?: string; base?: string; pictures?: { name?: string; data?: string }[] }>(request, MAX_BYTES);
  if (typeof body?.text !== 'string' || typeof body.base !== 'string') return fail(400, 'That is nothing, or too much to publish at once');
  const text = body.text, base = body.base, sent = new Map<string, string>();
  if ((body.pictures?.length ?? 0) > MAX_PICTURES) return fail(400, `At most ${MAX_PICTURES} new pictures at once`);
  for (const { name: file, data } of body.pictures ?? []) {
    let bytes: Uint8Array;
    try { bytes = decode(String(data)); } catch { return fail(400, 'A picture arrived damaged. Try again'); }
    if (typeof file !== 'string' || !/^[a-z0-9][a-z0-9-]{0,60}\.(webp|png)$/.test(file) || pictureKind(bytes) !== file.split('.')[1]) return fail(400, 'A picture has to be a WebP or a PNG');
    if (bytes.length > MAX_PICTURE_BYTES) return fail(400, 'A picture is too large');
    sent.set(file, encode(bytes));
  }
  let changes = '';
  const done = await commit(env, async (head) => {
    const now = await fileAt(env, FILE, head);
    if (now.sha !== base) return fail(409, 'This room was changed somewhere else since you opened it');
    if (now.text === text) return fail(400, 'Nothing is different');
    const files = new Map([...sent.keys()].map((file) => [file, true])), wanted = picturesIn(text);
    for (const file of wanted) if (!files.has(file)) files.set(file, await there(env, PICTURES + file, head));
    const what = read(text, now.text, (file) => !!files.get(file));
    if ('wrong' in what) return fail(400, what.wrong);
    changes = what.changes;
    return { message: 'About: ' + changes, changes: [{ path: FILE, text }, ...[...sent].filter(([file]) => wanted.includes(file)).map(([file, picture]) => ({ path: PICTURES + file, picture }))] };
  });
  if (done instanceof Response) return done;
  await log(changes);
  return json({ ...done, base: (await fileAt(env, FILE, done.commit)).sha });
}

export async function about([what, which]: (string | undefined)[], request: Request, env: Env, log: Log): Promise<Response | null> {
  const get = request.method === 'GET';
  if (get && !what) { if (!env.GITHUB_KEY) return json({ text: null }); const { sha, text } = await fileAt(env, FILE, BRANCH); return json({ text, base: sha }); }
  if (!get && !what) return publish(request, env, log);
  if (get && what === 'versions' && !which) return json({ versions: await versionsOf(env, FILE) });
  if (get && what === 'versions' && which && /^[0-9a-f]{40}$/.test(which)) return json({ text: (await fileAt(env, FILE, which)).text });
  return null;
}
