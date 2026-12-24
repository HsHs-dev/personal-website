import { finish, readDraft, whatChanged, type FindArt } from '../src/content/aboutModel';
import { fail, json, small, type Env } from './visitor';

/**
 * The rooms, changed from the back office. What is written there is a commit to this project on GitHub, made
 * with a key that can do nothing else, and the site rebuilds itself from it as from any other commit. So the
 * pages stay plain files, every change is kept, and any of them can be taken back.
 *
 * Whoever is signed in can change the words of a room and add pictures to it, and that is all: a room is one
 * file in content/, checked here by the same rules as in the form, and never code.
 */
const REPO = 'HsHs-dev/personal-website', BRANCH = 'main';
const MAX_BYTES = 3_000_000, MAX_PICTURES = 12, MAX_PICTURE_BYTES = 250_000;

type Room = { file: string; pictures: string; /** What is wrong with the text, in words; or what it changes. */ read: (text: string, was: string, hasPicture: (name: string) => boolean) => { wrong: string } | { changes: string; pictures: string[] } };
const ROOMS: Record<string, Room> = {
  about: {
    file: 'content/about.md', pictures: 'public/about/keepsakes/',
    read(text, was, hasPicture) {
      const { draft, faults } = readDraft(text);
      // The drawings are looked up when the site is built (the set is too large to have here): the form offers only those there are.
      const find: FindArt = ({ kind, what }) => (kind !== 'file' || hasPicture(what) ? { src: what, name: what } : undefined);
      const first = [...faults, ...finish(draft, find).faults][0];
      if (first) return { wrong: (first.stop === undefined ? '' : (draft.stops[first.stop].place || 'A stop') + ': ') + first.words };
      return { changes: whatChanged(readDraft(was).draft, draft), pictures: draft.stops.flatMap(({ keepsakes }) => keepsakes.flatMap(({ kind, what }) => (kind === 'file' ? [what] : []))) };
    },
  },
};

const encode = (bytes: Uint8Array) => { let text = ''; for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(text); };
const decode = (base64: string) => Uint8Array.from(atob(base64.replace(/\s/g, '')), (letter) => letter.charCodeAt(0));
/** A picture is what its first bytes say, not its name. */
const pictureKind = (bytes: Uint8Array) => {
  const first = String.fromCharCode(...bytes.subarray(0, 12));
  return first.startsWith('RIFF') && first.slice(8) === 'WEBP' ? 'webp' : first.startsWith('\x89PNG\r\n\x1a\n') ? 'png' : null;
};

class GitHubError extends Error { status: number; constructor(status: number, words: string) { super(words); this.status = status; } }
/** One question to GitHub about this project. */
async function github<T>(env: Env, path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<T> {
  const res = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    method, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15_000),
    headers: { authorization: 'Bearer ' + env.GITHUB_KEY, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'hshsdev-back-office', ...(body ? { 'content-type': 'application/json' } : {}) },
  });
  if (!res.ok) throw new GitHubError(res.status, `GitHub ${method} ${path}: ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`);
  return (await res.json()) as T;
}
type File = { sha: string; content: string };
const fileAt = async (env: Env, file: string, ref: string) => {
  const { sha, content } = await github<File>(env, `contents/${file}?ref=${ref}`);
  return { sha, text: new TextDecoder().decode(decode(content)) };
};
const there = (env: Env, file: string, ref: string) => github<File>(env, `contents/${file}?ref=${ref}`).then(() => true, (error) => { if (error instanceof GitHubError && error.status === 404) return false; throw error; });

async function publish(room: Room, name: string, request: Request, env: Env, log: (detail: string) => Promise<unknown>) {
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
  // Somebody else's commit may come in between (a book added on GitHub, say): then once more, on top of it.
  for (let again = 1; ; again--) {
    const { object: head } = await github<{ object: { sha: string } }>(env, `git/ref/heads/${BRANCH}`);
    const now = await fileAt(env, room.file, head.sha);
    if (now.sha !== base) return fail(409, 'This room was changed somewhere else since you opened it');
    if (now.text === text) return fail(400, 'Nothing is different');
    const files = new Map([...sent.keys()].map((file) => [file, true]));
    for (const file of readDraft(text).draft.stops.flatMap(({ keepsakes }) => keepsakes.flatMap(({ kind, what }) => (kind === 'file' ? [what] : []))))
      if (!files.has(file)) files.set(file, await there(env, room.pictures + file, head.sha));
    const read = room.read(text, now.text, (file) => !!files.get(file));
    if ('wrong' in read) return fail(400, read.wrong);
    const { tree: old } = await github<{ tree: { sha: string } }>(env, 'git/commits/' + head.sha);
    const entry = { mode: '100644', type: 'blob' };
    const pictures = await Promise.all([...sent].filter(([file]) => read.pictures.includes(file)).map(async ([file, content]) => ({ ...entry, path: room.pictures + file, sha: (await github<{ sha: string }>(env, 'git/blobs', { content, encoding: 'base64' })).sha })));
    const tree = await github<{ sha: string }>(env, 'git/trees', { base_tree: old.sha, tree: [{ ...entry, path: room.file, content: text }, ...pictures] });
    const message = name[0].toUpperCase() + name.slice(1) + ': ' + read.changes;
    const commit = await github<{ sha: string }>(env, 'git/commits', { message, tree: tree.sha, parents: [head.sha], author: { name: 'hshs-dev', email: 'officialhassansmail@gmail.com' } });
    try { await github(env, `git/refs/heads/${BRANCH}`, { sha: commit.sha, force: false }, 'PATCH'); }
    catch (error) { if (again && error instanceof GitHubError && error.status === 422) continue; throw error; }
    // It is published now: a history that cannot be written must not say otherwise.
    await log(read.changes).catch((error) => console.error('rooms', error));
    return json({ commit: commit.sha, base: (await fileAt(env, room.file, commit.sha)).sha });
  }
}

/** How the site's rebuilding from a commit goes. */
async function progress(commit: string, env: Env) {
  const { check_runs: runs } = await github<{ check_runs: { name: string; status: string; conclusion: string | null }[] }>(env, `commits/${commit}/check-runs?per_page=50`);
  const pages = runs.find(({ name }) => name === 'Cloudflare Pages');
  return json({ state: pages?.status !== 'completed' ? 'building' : pages.conclusion === 'success' ? 'live' : 'failed' });
}

/** /api/guestbook/admin/rooms/…, for whoever is signed in (server/guestbook.ts sees to that). */
export async function rooms([name, what, which]: (string | undefined)[], request: Request, env: Env, log: (detail: string) => Promise<unknown>): Promise<Response> {
  const room = Object.hasOwn(ROOMS, name ?? '') ? ROOMS[name!] : undefined;
  if (!room) return fail(404, 'There is no such room');
  const get = request.method === 'GET';
  if (!env.GITHUB_KEY) return get && !what ? json({ text: null }) : fail(503, 'The desk has no key to GitHub yet (GITHUB_KEY)');
  try {
    if (get && !what) { const { sha, text } = await fileAt(env, room.file, BRANCH); return json({ text, base: sha }); }
    if (request.method === 'POST' && !what) return await publish(room, name!, request, env, log);
    if (get && what === 'versions' && !which) {
      const commits = await github<{ sha: string; commit: { message: string; author: { date: string } } }[]>(env, `commits?path=${room.file}&sha=${BRANCH}&per_page=30`);
      return json({ versions: commits.map(({ sha, commit }) => ({ id: sha, at: Date.parse(commit.author.date), words: commit.message.split('\n')[0].slice(0, 200) })) });
    }
    if (which && /^[0-9a-f]{40}$/.test(which)) {
      if (get && what === 'versions') return json({ text: (await fileAt(env, room.file, which)).text });
      if (get && what === 'progress') return await progress(which, env);
    }
  } catch (error) {
    console.error('rooms', error);
    const refused = error instanceof GitHubError && (error.status === 401 || error.status === 403);
    return fail(502, refused ? 'GitHub doesn’t accept the desk’s key: it may have run out. Make a new one (GITHUB_KEY)' : 'GitHub isn’t answering right now. What you wrote is kept here: try again in a minute');
  }
  return fail(404, 'Nothing here');
}
