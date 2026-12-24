/**
 * The rooms' files, as git sees them. A room of many things keeps a record for each (<slug>.json) and its page
 * beside it (<slug>.md), and one file for what they have in common. The desk, the server and the commands agree here.
 */
export const written = (value: object) => JSON.stringify(value, null, 2) + '\n';
/** What git calls a file with these words: the same for the same words, so two copies are compared without fetching either. */
export async function gitName(text: string) {
  const bytes = new TextEncoder().encode(text), head = new TextEncoder().encode(`blob ${bytes.length}\0`), whole = new Uint8Array(head.length + bytes.length);
  whole.set(head); whole.set(bytes, head.length);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', whole))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** A file changed: `isNew` if there was none, no text if there is none any more. */
export type FileChange = { file: string; isNew: boolean; text: string | null };
/** What the things of a room are called in the plural, and what a change to the room's own file is. */
export type Said = { many: string; room: string; /** Where a thing is one file, its page: what it is called there. */ titleOf?: (page: string) => string };
/** What a change does, for the history. A thing whose record is not in it is called by its address, unless `nameOf` knows better. */
export function whatChanges(changes: FileChange[], { many, room, titleOf }: Said, nameOf = (slug: string) => slug) {
  const things = new Map<string, { did: 'added' | 'took out' | 'changed'; name: string }>();
  for (const { file, isNew, text } of changes) {
    const [, slug, kind] = /^[a-z]+\/(.+)\.(json|md)$/.exec(file) ?? [];
    if (!slug || (kind === 'md' && things.has(slug))) continue;
    if (kind === 'md' && !titleOf) { things.set(slug, { did: 'changed', name: nameOf(slug) }); continue; }
    const record = text === null ? null : titleOf ? { title: titleOf(text) || slug } : (JSON.parse(text) as { title?: string; name?: string });
    things.set(slug, record ? { did: isNew ? 'added' : 'changed', name: record.title ?? record.name ?? slug } : { did: 'took out', name: nameOf(slug) });
  }
  const parts = (['added', 'took out', 'changed'] as const).flatMap((did) => {
    const names = [...things.values()].filter((thing) => thing.did === did).map(({ name }) => name);
    return names.length ? [did + ' ' + (names.length > 3 ? names.length + ' ' + many : names.join(', '))] : [];
  });
  if (changes.some(({ file }) => !file.includes('/'))) parts.push(room);
  return parts.join('; ');
}
