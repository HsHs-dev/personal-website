import { about } from './about';
import { GitHubError } from './github';
import { garden } from './garden';
import { hall } from './hall';
import { library } from './library';
import { work } from './work';
import { fail, type Env } from './visitor';

/**
 * The rooms, changed from the back office. What is written there is a commit to this project on GitHub, and the
 * site rebuilds itself from it. So the pages stay plain files, every change is kept, and any of them can be
 * taken back.
 *
 * Whoever is signed in can change the words of a room and give it pictures, and that is all: every room has its
 * own files in content/, checked here by the same rules as in its form, and never code.
 */
export type Log = (detail: string) => Promise<unknown>;
/** Answers what is asked of a room; null if there is no such thing in it. */
type Room = (path: (string | undefined)[], request: Request, env: Env, log: Log) => Promise<Response | null>;
const ROOMS: Record<string, Room> = { hall, about, library, work, garden };

/** /api/guestbook/admin/rooms/…, for whoever is signed in (server/guestbook.ts sees to that). */
export async function rooms([name, ...path]: (string | undefined)[], request: Request, env: Env, log: Log): Promise<Response> {
  const room = Object.hasOwn(ROOMS, name ?? '') ? ROOMS[name!] : undefined;
  if (!room) return fail(404, 'There is no such room');
  if (request.method !== 'GET' && !env.GITHUB_KEY) return fail(503, 'The desk has no key to GitHub yet (GITHUB_KEY)');
  // It is published by then: a history that cannot be written must not say otherwise.
  const noted: Log = (detail) => log(detail).catch((error) => console.error('rooms', error));
  try {
    return (await room(path, request, env, noted)) ?? fail(404, 'Nothing here');
  } catch (error) {
    console.error('rooms', error);
    const refused = error instanceof GitHubError && (error.status === 401 || error.status === 403);
    return fail(502, refused ? 'GitHub doesn’t accept the desk’s key: it may have run out. Make a new one (GITHUB_KEY)' : 'GitHub isn’t answering right now. What you wrote is kept here: try again in a minute');
  }
}
