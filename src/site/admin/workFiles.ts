import { written } from '../../content/files';
import { assembled, isProjectAddress, movingOf, picturesOfProject, projectFaults, workFaults, type ProjectRecord, type Section, type Sections, type WorkRoom } from '../../content/workModel';
import { slugOf } from '../../content/readme';
import { key } from './formDraft';
import { filesOf, textOf, type Edits, type Online, type RoomOfFiles } from './roomFiles';

/** The Work room's files at the desk, and what can be done to them (roomFiles.ts has what every room of files shares). */
export const ROOM = 'work.json';
export const recordOf = (slug: string) => `projects/${slug}.json`, pageOf = (slug: string) => `projects/${slug}.md`;

const built = {
  ...import.meta.glob<string>('../../../content/projects/*.{json,md}', { eager: true, query: '?raw', import: 'default' }),
  ...import.meta.glob<string>('../../../content/work.json', { eager: true, query: '?raw', import: 'default' }),
};
let mine: Promise<Online> | undefined;
export const WORK: RoomOfFiles = {
  id: 'work', room: ROOM, things: 'projects', said: { many: 'projects', room: 'arranged the room' }, built: () => (mine ??= filesOf(built)), alone: ['cv.pdf'], tidies: true,
  wants: (record, page) => picturesOfProject(record ? (JSON.parse(record) as ProjectRecord) : null, page).flatMap((name) => [name, movingOf(name) + '.gif', movingOf(name) + '.webp']),
  ownerOf: (picture) => picture.split('/')[0], wrongs: (online, edits) => wrongs(online, edits),
};

/** Everything as it stands here. */
export function stands(online: Online, edits: Edits): { room: WorkRoom; groups: Sections; records: Record<string, ProjectRecord> } {
  const room = JSON.parse(textOf(ROOM, online, edits)!) as WorkRoom, records: Record<string, ProjectRecord> = {};
  for (const file of new Set([...Object.keys(online), ...Object.keys(edits)])) {
    const slug = /^projects\/(.+)\.json$/.exec(file)?.[1], text = slug && textOf(file, online, edits);
    if (text) records[slug] = JSON.parse(text) as ProjectRecord;
  }
  return { room, records, groups: assembled(room, records, (slug) => textOf(pageOf(slug), online, edits) !== null) };
}
/** (In the order they are written in a file.) */
const KEYS = ['name', 'line', 'tech', 'source', 'live', 'open', 'commits', 'first', 'last', 'result', 'card', 'icon', 'still', 'readme'] as const;
/** A project's record with something changed; what is emptied leaves it. */
export function changed(text: string, next: Partial<ProjectRecord>) {
  const project = { ...JSON.parse(text), ...next } as Record<string, unknown>, always = ['name', 'line', 'tech'];
  return written(Object.fromEntries(KEYS.flatMap((key) => (always.includes(key) || (project[key] !== undefined && project[key] !== '' && project[key] !== false) ? [[key, project[key]]] : []))));
}
/** What stands in the way of publishing: by project, and of the room itself (''). Only what was changed here is looked at. */
export function wrongs(online: Online, edits: Edits): Map<string, string[]> {
  const { room, records } = stands(online, edits), out = new Map<string, string[]>(), all = workFaults(room, Object.keys(records));
  if (all.length && Object.keys(edits).length) out.set('', all);
  for (const [slug, record] of Object.entries(records)) if (edits[recordOf(slug)]) { const wrong = projectFaults(record); if (wrong.length) out.set(slug, wrong); }
  return out;
}

const section = (room: WorkRoom, id: string, next: (projects: string[]) => string[]): WorkRoom => ({ ...room, sections: room.sections.map((one) => (one.id === id ? { ...one, projects: next(one.projects) } : one)) });
export const without = (room: WorkRoom, slug: string): WorkRoom => ({ ...room, cards: room.cards.filter((one) => one !== slug), sections: room.sections.map((one) => ({ ...one, projects: one.projects.filter((other) => other !== slug) })) });
/** A project into a section: as its last, or at a place in it. Its card stays. */
export const into = (room: WorkRoom, slug: string, id: string, at = Infinity) => section({ ...without(room, slug), cards: room.cards }, id, (projects) => projects.toSpliced(at, 0, slug));
/** The room as one list, as the desk shows it: a section's heading, its projects, the next heading. A null is a heading. */
export const lines = (room: WorkRoom) => room.sections.flatMap(({ id, projects }): { id: string; slug: string | null }[] => [{ id, slug: null }, ...projects.map((slug) => ({ id, slug }))]);
/** A project taken elsewhere in that list: it goes into the section whose heading is above it then. */
export function carried(room: WorkRoom, from: number, to: number): WorkRoom {
  const all = lines(room), rest = all.toSpliced(from, 1), at = Math.max(1, to), heading = rest.slice(0, at).findLastIndex(({ slug }) => !slug);
  return all[from].slug ? into(room, all[from].slug, rest[heading].id, at - heading - 1) : room;
}
/** An address nobody has. (It is in links and in what search engines know, so it stays when the name changes.) */
export function newAddress(taken: string[], ...names: string[]) {
  const name = names.map((one) => slugOf(one).slice(0, 60).replace(/-$/, '')).find((one) => one && isProjectAddress(one)) ?? 'project-' + key();
  for (let n = 1; ; n++) { const slug = n > 1 ? `${name}-${n}` : name; if (!taken.includes(slug) && isProjectAddress(slug)) return slug; }
}
export const newSection = (room: WorkRoom): Section => { const ids = room.sections.map(({ id }) => id); let n = ids.length + 1; while (ids.includes('section-' + n)) n++; return { id: 'section-' + n, name: '', line: '', colour: '#5a92e8', projects: [], courses: [] }; };
