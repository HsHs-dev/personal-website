import { hallFaults, isPaperPicture, picturesOfHall, type HallRoom } from '../src/content/hallModel';
import { filesRoom, type FilesRoom } from './filesRoom';
import { pictureFrom } from './picture';
import type { Log } from './rooms';
import type { Env } from './visitor';

const PICTURES = 'public/hall/paper/';
/** The hall at the desk: one file, with the newspaper on its floor, and the pictures that came with it. */
const HALL: FilesRoom = {
  name: 'Hall', said: { many: 'things', room: 'changed the newspaper, the doorbell or the dress' }, room: 'hall.json', things: 'hall', isAddress: () => false, wants: () => [],
  pictures: { folder: PICTURES, isName: isPaperPicture, most: 4_000_000 },
  async check({ there, sent, room }) {
    const hall = (await room()) as HallRoom, [wrong] = hallFaults(hall);
    if (wrong) return wrong;
    const missing = picturesOfHall(hall).find((name) => !sent.has(name) && !there.has(PICTURES + name));
    return missing ? `There is no picture ${missing}` : [...sent].map(([name, sha]) => ({ path: PICTURES + name, sha }));
  },
};

export async function hall([what]: (string | undefined)[], request: Request, env: Env, log: Log): Promise<Response | null> {
  if (request.method === 'GET' && what === 'get') return pictureFrom(new URL(request.url).searchParams.get('url') ?? '');
  return filesRoom(HALL, what, request, env, log);
}
