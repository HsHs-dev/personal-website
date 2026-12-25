import { written } from '../../content/files';
import { hallFaults, picturesOfHall, SOURCES, type HallRoom, type Source, type Story } from '../../content/hallModel';
import { filesOf, textOf, type Edits, type Online, type RoomOfFiles } from './roomFiles';

/** The hall's file at the desk: one, with the doorbell and the newspaper in it (roomFiles.ts has what every room of files shares). */
export const ROOM = 'hall.json';
const built = import.meta.glob<string>('../../../content/hall.json', { eager: true, query: '?raw', import: 'default' });
let mine: Promise<Online> | undefined;
const read = (text: string | null) => JSON.parse(text!) as HallRoom;
export const HALL: RoomOfFiles = {
  id: 'hall', at: '/', room: ROOM, things: 'hall', said: { many: 'things', room: 'changed the newspaper, the doorbell or the dress' }, built: () => (mine ??= filesOf(built)), tidies: true,
  wants: () => [], ownerOf: () => '', own: (text) => { try { return picturesOfHall(read(text)); } catch { return []; } },
  wrongs: (online, edits) => { const wrong = Object.keys(edits).length ? hallFaults(stands(online, edits)) : []; return new Map(wrong.length ? [['', wrong]] : []); },
};
export const stands = (online: Online, edits: Edits) => read(textOf(ROOM, online, edits));
export const kept = (room: HallRoom) => written(room);

/** What a story could say, to begin with. */
const FIRST: Record<Source, Pick<Story, 'kicker' | 'heading' | 'text'>> = {
  workshop: { kicker: 'Now being built', heading: '{name} takes shape in the workshop', text: '{about}' },
  now: { kicker: '{label}', heading: '{what}', text: '' },
  book: { kicker: 'On the desk', heading: '{book}', text: 'By {author}.' },
  note: { kicker: 'In the garden', heading: '{note}', text: '{summary}' },
  project: { kicker: 'Work', heading: '{project}', text: '{line}' },
  guest: { kicker: 'Visitors', heading: '{guest} was here', text: 'Their page is the newest in the guest book.' },
  bell: { kicker: 'At the door', heading: '{rings} people rang the bell', text: '' },
  words: { kicker: '', heading: '', text: '' },
};
export const firstWords = (source: Source) => FIRST[source];
/** A story about something else: words with a blank that it doesn't know are begun again, the others stay. */
export function about(story: Story, source: Source): Partial<Story> {
  const has = Object.keys(SOURCES[source].blanks), was = Object.keys(SOURCES[story.source].blanks), stays = (words: string) => ![...words.matchAll(/\{(\w+)\}/g)].some(([, name]) => was.includes(name) && !has.includes(name));
  const same = stays(story.kicker) && stays(story.heading) && stays(story.text) && !!story.heading.trim();
  return { source, of: undefined, ...(!same && FIRST[source]), ...(story.picture === 'own' && !SOURCES[source].picture && { picture: undefined }) };
}
