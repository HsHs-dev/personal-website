import { gitName, type Said } from '../../content/files';

/**
 * A room of many files at the desk (the Library, Work). `online` is what is published; `edits` is what was changed
 * here, each with what it was made from. Everything a form shows follows from these two, and only files are ever
 * changed: so a change is thrown away, undone or kept in this browser file by file, and nothing else is touched.
 */
export type Online = Record<string, { sha: string; text: string }>;
export type Edits = Record<string, { was: string | null; text: string | null }>;
/** What a room says of itself; the rest it has from useRoomFiles.ts. */
export type RoomOfFiles = {
  /** Its name to the server (rooms/<id>) and on the site (/<id>). */ id: string; /** Its address, where that is another. */ at?: string;
  /** Its own file, and the folder of its things. */ room: string; things: string;
  /** A thing is one file, its page (<slug>.md), and not a record with a page beside it. */ single?: boolean;
  said: Said;
  /** The files that this site was built from. */ built: () => Promise<Online>;
  /** The pictures a thing asks for, by name, from its record and its page. */ wants: (record: string | null, page: string | null) => string[];
  /** The thing a picture belongs to, by its name. */ ownerOf: (picture: string) => string;
  /** The pictures that the room's own file asks for, by name. */ own?: (room: string) => string[];
  /** Files that go online by themselves, with no record that asks for them (the CV). */ alone?: string[];
  /** Whether a picture that no page asks for any more is taken out with that change. (The Library's server sees to it itself.) */ tidies?: boolean;
  /** What stands in the way of publishing: by thing, and of the room itself (''). */ wrongs: (online: Online, edits: Edits) => Map<string, string[]>;
};
/** The files as they lie in content/ (raw), with what git calls each. */
export const filesOf = async (raw: Record<string, string>): Promise<Online> => Object.fromEntries(await Promise.all(Object.entries(raw).map(async ([path, words]) => { const text = words.replaceAll('\r\n', '\n'); return [path.replace(/^.*\/content\//, ''), { sha: await gitName(text), text }] as const; })));

/** A file as it stands here: changed, or as it is online. Null if there is none. */
export const textOf = (file: string, online: Online, edits: Edits) => (Object.hasOwn(edits, file) ? edits[file].text : online[file]?.text ?? null);
/** The edits with one more. One that ends where it began is none. */
export function edit(edits: Edits, online: Online, file: string, text: string | null): Edits {
  const now = online[file], before = edits[file], others = Object.fromEntries(Object.entries(edits).filter(([name]) => name !== file));
  if ((now?.text ?? null) === text) return others;
  return { ...others, [file]: { was: before ? before.was : now?.sha ?? null, text } };
}

/** Pictures are too much for localStorage, so they wait in the browser's own database. (In a private window they are kept as long as it is open.) */
const store = async (mode: IDBTransactionMode) => {
  const db = await new Promise<IDBDatabase>((resolve, reject) => { const asked = indexedDB.open('hds-desk', 1); asked.onupgradeneeded = () => { asked.result.createObjectStore('pictures'); }; asked.onsuccess = () => resolve(asked.result); asked.onerror = () => reject(asked.error!); });
  const work = db.transaction('pictures', mode);
  work.oncomplete = work.onabort = () => db.close();
  return work.objectStore('pictures');
};
export const keptPictures = async (room: string): Promise<Record<string, string>> => {
  try { const asked = (await store('readonly')).get(room); return await new Promise((resolve) => { asked.onsuccess = () => resolve((asked.result as Record<string, string> | undefined) ?? {}); asked.onerror = () => resolve({}); }); } catch { return {}; }
};
export const keepPictures = (room: string, pictures: Record<string, string>) => void store('readwrite').then((all) => { all.put(pictures, room); }, () => {});
