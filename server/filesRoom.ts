import { whatChanges, type Said } from '../src/content/files';
import { BRANCH, commit, decode, fileAt, github, GitHubError, listing, pictureKind, versionsOf, type Change } from './github';
import type { Log } from './rooms';
import { fail, json, small, type Env } from './visitor';

/**
 * What the rooms of many files have in common (the Library, Work). The desk has their files as the site was built,
 * and is told here what git calls each of them now: it asks only for those that changed since. A change says what it
 * was made from, so two that do not touch the same file never clash. A picture is sent by itself, before the change
 * that uses it, and is known from then on by what git calls it: so there may be many, and large ones.
 */
export type Asked = { was: string | null; text: string | null };
export type Look = {
  /** What is to change, by file. */ changes: Map<string, Asked>;
  /** Everything there is now, by path, with what git calls it. */ there: Map<string, string>;
  /** The pictures that came with the change, by name. */ sent: Map<string, string>;
  /** The room's own file, as it will be. */ room: () => Promise<unknown>;
};
export type FilesRoom = {
  name: string; said: Said;
  /** Its own file, and the folder of its things (both in content/). */ room: string; things: string;
  /** A thing is one file, its page (<slug>.md), and not a record with a page beside it. */ single?: boolean;
  isAddress: (slug: string) => boolean;
  /** Where its pictures are, what they may be called there, and how large one may be. */
  pictures: { folder: string; isName: (name: string) => boolean; most: number; /** (The CV comes the same way.) */ pdf?: boolean };
  /** What the site could not be built from, in words; or what else goes with the change. */
  check: (look: Look) => Promise<string | Change[]>;
  /** The pictures a thing asks for, by name. (`record` is the page, where a thing is one file.) */
  wants: (record: string, page: string | null) => string[];
};
const MAX_BYTES = 2_000_000, MAX_CHANGES = 400, MAX_PICTURES = 200;

export const slugIn = (spec: Pick<FilesRoom, 'things' | 'isAddress' | 'single'>, file: unknown) => {
  const [, folder, slug, kind] = /^([a-z]+)\/([a-z0-9-]+)\.(json|md)$/.exec(String(file)) ?? [];
  return folder === spec.things && spec.isAddress(slug) && !(spec.single && kind === 'json') ? { slug, kind } : null;
};

/** One picture, by itself: kept by git until a change uses it (or thrown away, if none ever does). */
async function takePicture(spec: FilesRoom, request: Request, env: Env) {
  const body = await small<{ data?: string }>(request, spec.pictures.most * 1.4), data = body?.data;
  if (typeof data !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return fail(400, `That picture is too large, or arrived damaged (at most ${Math.round(spec.pictures.most / 1e5) / 10} MB)`);
  if (!pictureKind(decode(data.slice(0, 64))) && !(spec.pictures.pdf && data.startsWith('JVBERi'))) return fail(400, 'A picture has to be a WebP, a PNG, a GIF or a JPEG');
  const { sha } = await github<{ sha: string }>(env, 'git/blobs', { content: data, encoding: 'base64' });
  return json({ sha });
}

async function publish(spec: FilesRoom, request: Request, env: Env, log: Log) {
  const body = await small<{ changes?: { file?: string; was?: string | null; text?: string | null }[]; pictures?: { name?: string; sha?: string | null }[] }>(request, MAX_BYTES);
  const asked = body?.changes ?? [], pictures = body?.pictures ?? [], isFile = (file: unknown): file is string => file === spec.room || !!slugIn(spec, file);
  if (!Array.isArray(asked) || !Array.isArray(pictures) || !(asked.length + pictures.length) || asked.length > MAX_CHANGES || pictures.length > MAX_PICTURES) return fail(400, 'That is nothing, or too much to publish at once');
  const changes = new Map<string, Asked>(), sent = new Map<string, string>(), gone: string[] = [];
  for (const { file, was = null, text } of asked) {
    if (!isFile(file) || changes.has(file) || (text !== null && typeof text !== 'string') || (was !== null && typeof was !== 'string') || (file === spec.room && text === null)) return fail(400, `That is no file of the ${spec.name} room`);
    if (text && text.length > 200_000) return fail(400, 'That is too long for one page');
    changes.set(file, { was, text });
  }
  for (const { name, sha } of pictures) {
    if (typeof name !== 'string' || !spec.pictures.isName(name) || (sha !== null && !/^[0-9a-f]{40}$/.test(String(sha)))) return fail(400, `That is no picture of the ${spec.name} room`);
    if (sha) sent.set(name, sha); else gone.push(name);
  }
  let said = '';
  const done = await commit(env, async (head) => {
    const there = await listing(env, head), folder = spec.pictures.folder;
    const clash = [...changes].filter(([file, { was }]) => (there.get('content/' + file) ?? null) !== was).map(([file]) => file);
    if (clash.length) return json({ error: 'Some of it was changed somewhere else since you opened it', clash }, 409);
    const room = async () => JSON.parse(changes.get(spec.room)?.text ?? (await fileAt(env, 'content/' + spec.room, head)).text) as unknown;
    let more: string | Change[];
    try { more = await spec.check({ changes, there, sent, room }); }
    catch (error) { if (error instanceof SyntaxError) more = 'A record arrived damaged. Try again'; else throw error; }
    if (typeof more === 'string') return fail(400, more);
    const out = new Map<string, Change>(more.map((change) => [change.path, change]));
    for (const [file, { text }] of changes) {
      const path = 'content/' + file;
      if (text !== null) out.set(path, { path, text }); else if (there.has(path)) out.set(path, { path, gone: true });
    }
    for (const name of gone) if (there.has(folder + name) && !out.has(folder + name)) out.set(folder + name, { path: folder + name, gone: true });
    if (!out.size) return fail(400, 'Nothing is different');
    said = [whatChanges([...changes].map(([file, { was, text }]) => ({ file, isNew: was === null, text })), spec.said), ...(sent.has('cv.pdf') ? ['a new CV'] : [])].filter(Boolean).join('; ') || 'pictures';
    return { message: spec.name + ': ' + said, changes: [...out.values()] };
  });
  if (done instanceof Response) return done;
  await log(said);
  return json(done);
}

/** A file as it was at a commit, or null if it was not there. */
const asItWas = (env: Env, file: string, at: string) => fileAt(env, file, at).then(({ text }) => text, (error) => { if (error instanceof GitHubError && error.status === 404) return null; throw error; });

/** A thing of the room and its page: when they changed, or how they were at a commit, with the pictures that are gone since. */
async function versions(spec: FilesRoom, env: Env, slug: string, at: string | null) {
  if (!spec.isAddress(slug) || (at && !/^[0-9a-f]{40}$/.test(at))) return null;
  const file = `content/${spec.things}/${slug}.`, record = file + (spec.single ? 'md' : 'json'), page = spec.single ? null : file + 'md', { folder, isName } = spec.pictures;
  if (!at) {
    const all = (await Promise.all([record, page].flatMap((file) => file ?? []).map((file) => versionsOf(env, file)))).flat();
    return json({ versions: [...new Map(all.map((version) => [version.id, version])).values()].sort((a, b) => b.at - a.at) });
  }
  const [text, words] = await Promise.all([asItWas(env, record, at), page && asItWas(env, page, at)]);
  if (text === null) return fail(404, 'It wasn’t there then');
  const there = await listing(env, BRANCH), pictures: Record<string, string> = {};
  for (const name of spec.wants(text, words).slice(0, 20)) if (isName(name) && !there.has(folder + name)) {
    const old = await github<{ content: string }>(env, `contents/${folder}${name}?ref=${at}`).catch(() => null);
    if (old?.content) pictures[name] = old.content.replace(/\s/g, '');
  }
  return json({ text, words, pictures });
}

/** Answers what every room of many files is asked; null for the rest, which is the room's own. */
export async function filesRoom(spec: FilesRoom, what: string | undefined, request: Request, env: Env, log: Log): Promise<Response | null> {
  if (request.method !== 'GET') return what === 'picture' ? takePicture(spec, request, env) : what ? null : publish(spec, request, env, log);
  const asked = new URL(request.url).searchParams, keyed = !!env.GITHUB_KEY;
  if (!what) return json({ files: keyed ? Object.fromEntries([...(await listing(env, BRANCH))].flatMap(([path, sha]) => (path === 'content/' + spec.room || (path.startsWith('content/') && slugIn(spec, path.slice(8))) ? [[path.slice(8), sha]] : []))) : null });
  if (what !== 'file' && what !== 'versions') return null;
  if (!keyed) return fail(503, 'The desk has no key to GitHub yet (GITHUB_KEY)');
  if (what === 'versions') return versions(spec, env, asked.get('of') ?? '', asked.get('at'));
  const file = asked.get('name');
  return file === spec.room || slugIn(spec, file) ? json({ text: (await fileAt(env, 'content/' + file, BRANCH)).text }) : null;
}
