import { isProjectAddress, movingOf, picturesOfProject, projectFaults, workFaults, type ProjectRecord, type WorkRoom } from '../src/content/workModel';
import { filesRoom, slugIn, type FilesRoom } from './filesRoom';
import type { Change } from './github';
import { pictureFrom } from './picture';
import { aRepo, isRepo, myRepos } from './repos';
import type { Log } from './rooms';
import { fail, json, type Env } from './visitor';

const PICTURES = 'public/work/';
/** The Work room at the desk: a file for each project, one for its page, one for the room; and my CV, which hangs in it. */
const WORK: FilesRoom = {
  name: 'Work', said: { many: 'projects', room: 'arranged the room' },
  room: 'work.json', things: 'projects', isAddress: isProjectAddress,
  pictures: { folder: PICTURES, isName: (name) => { const [, slug] = /^([a-z0-9-]+)\/[a-z0-9-]{1,80}\.(?:webp|png|gif)$/.exec(name) ?? []; return name === 'cv.pdf' || (!!slug && isProjectAddress(slug)); }, most: 4_000_000, pdf: true },
  wants: (record, page) => picturesOfProject(JSON.parse(record) as ProjectRecord, page).flatMap((name) => [name, movingOf(name) + '.gif', movingOf(name) + '.webp']),
  async check({ changes, there, sent, room }) {
    const out: Change[] = [], has = (name: string) => sent.has(name) || there.has(PICTURES + name);
    const projects = new Set([...there.keys()].flatMap((path) => /^content\/projects\/(.+)\.json$/.exec(path)?.[1] ?? []));
    for (const [file, { text }] of changes) {
      const { slug, kind } = slugIn(WORK, file) ?? {};
      if (!slug) continue;
      const record = kind === 'json' && text !== null ? (JSON.parse(text) as ProjectRecord) : null, name = record?.name || slug;
      if (kind === 'json') { if (text === null) projects.delete(slug); else projects.add(slug); }
      const [fault] = record ? projectFaults(record) : [];
      if (fault) return `${name}: ${fault}`;
      const missing = picturesOfProject(record, kind === 'md' ? text : null).find((picture) => !has(picture));
      if (missing) return `${name}: there is no picture ${missing}`;
      // A project that goes takes its page and its pictures with it.
      if (kind === 'json' && text === null) for (const path of there.keys()) if (path === `content/projects/${slug}.md` || path.startsWith(`${PICTURES}${slug}/`)) out.push({ path, gone: true });
    }
    for (const file of changes.keys()) { const { slug, kind } = slugIn(WORK, file) ?? {}; if (kind === 'md' && changes.get(file)!.text !== null && !projects.has(slug!)) return `There is no project ${slug} to write about`; }
    const [wrong] = workFaults((await room()) as WorkRoom, [...projects]);
    if (wrong) return wrong;
    for (const [name, sha] of sent) out.push({ path: name === 'cv.pdf' ? 'public/cv.pdf' : PICTURES + name, sha });
    return out;
  },
};

export async function work([what]: (string | undefined)[], request: Request, env: Env, log: Log): Promise<Response | null> {
  const asked = new URL(request.url).searchParams;
  if (request.method === 'GET' && what === 'repos') { const repos = await myRepos(env); return repos ? json({ repos }) : fail(502, 'GitHub isn’t answering right now. Try again in a minute, or add it by hand'); }
  if (request.method === 'GET' && what === 'repo') {
    const name = asked.get('name') ?? '';
    const repo = isRepo(name) ? await aRepo(env, name, (asked.get('folder') ?? '').slice(0, 200)) : null;
    return repo ? json(repo) : fail(404, 'There is no such project on GitHub that everybody can see');
  }
  if (request.method === 'GET' && what === 'get') return pictureFrom(asked.get('url') ?? '');
  return filesRoom(WORK, what, request, env, log);
}
