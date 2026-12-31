import { written } from '../../content/files';
import { gardenFaults, noteFaults, picturesOfNote, readNote, titleOfNote, validDate, writeNote, type GardenRoom, type NoteDraft } from '../../content/gardenModel';
import { addressOf } from '../../content/libraryModel';
import { movingOf } from '../../content/workModel';
import { key } from './formDraft';
import { filesOf, textOf, type Edits, type Online, type RoomOfFiles } from './roomFiles';

/** The Garden's files at the desk, and what can be done to them (roomFiles.ts has what every room of files shares). */
export const ROOM = 'garden.json';
export const noteAt = (slug: string) => `garden/${slug}.md`;

const built = {
  ...import.meta.glob<string>('../../../content/garden/*.md', { eager: true, query: '?raw', import: 'default' }),
  ...import.meta.glob<string>('../../../content/garden.json', { eager: true, query: '?raw', import: 'default' }),
};
let mine: Promise<Online> | undefined;
export const GARDEN: RoomOfFiles = {
  id: 'garden', room: ROOM, things: 'garden', single: true, said: { many: 'notes', room: 'arranged the garden', titleOf: titleOfNote }, built: () => (mine ??= filesOf(built)), tidies: true,
  wants: (note) => picturesOfNote(note).flatMap((name) => (name.startsWith('images/') ? [name, movingOf(name) + '.gif', movingOf(name) + '.webp'] : [name])),
  ownerOf: (picture) => picture.replace(/^\w+\//, '').split(/\/|--|\./)[0], wrongs: (online, edits) => wrongs(online, edits),
};

/** Everything as it stands here: the room, every note as it is written, and as a form has it. */
export function stands(online: Online, edits: Edits): { room: GardenRoom; sources: Record<string, string>; drafts: Record<string, NoteDraft> } {
  const room = JSON.parse(textOf(ROOM, online, edits)!) as GardenRoom, sources: Record<string, string> = {}, drafts: Record<string, NoteDraft> = {};
  for (const file of new Set([...Object.keys(online), ...Object.keys(edits)])) {
    const slug = /^garden\/(.+)\.md$/.exec(file)?.[1], text = slug && textOf(file, online, edits);
    // (One whose header cannot be read is left to GitHub: the build says what is wrong with it.)
    if (text) try { drafts[slug] = readNote(text).draft; sources[slug] = text; } catch { /* not here */ }
  }
  return { room, sources, drafts };
}
/** What stands in the way of publishing: by note, and of the room itself (''). Only what was changed here is looked at. */
export function wrongs(online: Online, edits: Edits): Map<string, string[]> {
  const { room, drafts } = stands(online, edits), out = new Map<string, string[]>();
  if (edits[ROOM]) { const wrong = gardenFaults(room); if (wrong.length) out.set('', wrong); }
  for (const [slug, draft] of Object.entries(drafts)) if (edits[noteAt(slug)] || edits[ROOM]) { const wrong = noteFaults(draft, room); if (wrong.length) out.set(slug, wrong); }
  return out;
}

/** Today, where I am. */
export const today = () => { const now = new Date(), two = (n: number) => String(n).padStart(2, '0'); return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`; };
export const emptyNote = (more: Partial<NoteDraft>): NoteDraft => ({ title: '', kind: '', stage: '', topics: [], stamps: [], planted: today(), tended: '', summary: '', sure: '', cover: '', preview: '', colour: '', icon: '', paper: '', grew: [], body: '', other: {}, ...more });
/**
 * A note grows into another phase: that is written down, for today. What was written of the same day's change before is
 * not kept twice, and a note that goes back to where it was online has not grown.
 */
export function grown(draft: NoteDraft, stage: string, was: NoteDraft | undefined, room: GardenRoom): NoteDraft {
  const day = today(), said = (id: string) => `Now ${room.stages.find((one) => one.id === id)?.name.toLowerCase() ?? id}`, others = draft.grew.filter((step) => !(step.date === day && step.stage && step.text === said(step.stage)));
  return { ...draft, stage, grew: was && (was.stage || room.stages[0].id) !== stage ? [{ date: day, stage, text: said(stage) }, ...others] : others };
}
/** A note from somebody's Markdown file: its header if it has one (what means nothing here is let go), or its first heading as its title. */
export function fromMarkdown(name: string, text: string, room: GardenRoom): NoteDraft {
  let draft: NoteDraft;
  try { ({ draft } = readNote(text)); } catch { draft = emptyNote({ body: text }); }
  const heading = /^\s*#\s+(.+?)\s*#*\s*(?:\n|$)/.exec(draft.body), known = (all: { id: string }[], id: string) => (all.some((one) => one.id === id) ? id : '');
  return {
    ...draft, title: draft.title || heading?.[1] || name.replace(/\.\w+$/, ''), body: heading && (!draft.title || draft.title === heading[1]) ? draft.body.slice(heading[0].length).replace(/^\n+/, '') : draft.body,
    kind: known(room.kinds, draft.kind) || room.kinds[0].id, stage: known(room.stages, draft.stage) || room.stages[0].id, stamps: draft.stamps.filter((id) => known(room.stamps, id)), planted: validDate(draft.planted) ? draft.planted : today(),
    cover: '', preview: '', colour: '', paper: '', other: {},
  };
}
/** The address of a new note, from its title (Arabic is spelled out). */
export function newNoteAddress(taken: string[], title: string) {
  const name = addressOf(title.split(/\s*[:«(]|\s+[-–—]\s+/)[0]).slice(0, 60).replace(/-$/, '') || addressOf(title).slice(0, 60).replace(/-$/, '') || 'note-' + key();
  for (let n = 1; ; n++) { const slug = n > 1 ? `${name}-${n}` : name; if (!taken.includes(slug) && slug !== 'follow' && slug !== 'paintbox' && slug !== 'topics') return slug; }
}
/** An id for something new in the room, from its name; the same letters again get a number. */
export function newId(taken: string[], name: string, otherwise: string) {
  const plain = addressOf(name).replace(/^[^a-z]+/, '').slice(0, 40).replace(/-$/, '') || otherwise;
  for (let n = 1; ; n++) { const id = n > 1 ? `${plain}-${n}` : plain; if (!taken.includes(id)) return id; }
}
export const write = (draft: NoteDraft) => writeNote(draft);
export const roomText = (room: GardenRoom) => written(room);
