import { gardenFaults, noteFaults, picturesOfNote, readNote, titleOfNote, type GardenRoom } from '../src/content/gardenModel';
import { filesRoom, slugIn, type FilesRoom } from './filesRoom';
import type { Change } from './github';
import { pictureFrom } from './picture';
import type { Log } from './rooms';
import type { Env } from './visitor';

const PICTURES = 'public/garden/', SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** The Garden at the desk: one file for each note, and one for the room (its phases, stamps, sections, words). */
const GARDEN: FilesRoom = {
  name: 'Garden', said: { many: 'notes', room: 'arranged the garden', titleOf: titleOfNote },
  room: 'garden.json', things: 'garden', single: true, isAddress: (slug) => SLUG.test(slug) && slug.length <= 80 && slug !== 'follow' && slug !== 'paintbox' && slug !== 'topics',
  pictures: { folder: PICTURES, isName: (name) => /^(?:covers\/[a-z0-9-]{1,100}\.(?:webp|png|gif)|images\/[a-z0-9-]{1,80}\/[a-z0-9-]{1,80}\.(?:webp|png|gif)|previews\/[a-z0-9-]{1,100}\.(?:png|jpg))$/.test(name), most: 4_000_000 },
  wants: (note) => picturesOfNote(note),
  async check({ changes, there, sent, room }) {
    const out: Change[] = [], garden = (await room()) as GardenRoom, [wrong] = changes.has('garden.json') ? gardenFaults(garden) : [];
    if (wrong) return wrong;
    for (const [file, { text }] of changes) {
      const { slug } = slugIn(GARDEN, file) ?? {};
      if (!slug) continue;
      if (text === null) {
        // A note takes its drawings along.
        for (const path of there.keys()) if (path.startsWith(`${PICTURES}images/${slug}/`) || [`${PICTURES}covers/${slug}`, `${PICTURES}previews/${slug}`].some((name) => path.startsWith(name + '.') || path.startsWith(name + '--'))) out.push({ path, gone: true });
        continue;
      }
      let read: ReturnType<typeof readNote>;
      try { read = readNote(text); } catch (error) { return `${slug}: ${(error as Error).message}`; }
      const [fault] = [...read.problems, ...noteFaults(read.draft, garden)], missing = picturesOfNote(text).find((name) => !sent.has(name) && !there.has(PICTURES + name));
      if (fault) return `${read.draft.title || slug}: ${fault}`;
      if (missing) return `${read.draft.title}: there is no picture ${missing}`;
    }
    for (const [name, sha] of sent) out.push({ path: PICTURES + name, sha });
    return out;
  },
};

export async function garden([what]: (string | undefined)[], request: Request, env: Env, log: Log): Promise<Response | null> {
  if (request.method === 'GET' && what === 'get') return pictureFrom(new URL(request.url).searchParams.get('url') ?? '');
  return filesRoom(GARDEN, what, request, env, log);
}
