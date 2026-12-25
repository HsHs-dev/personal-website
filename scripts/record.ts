import { execFileSync } from 'node:child_process';
import type { Plugin } from 'vite';

/** The house's record, out of its own history: on the colophon. */
export type HouseRecord = { /** The first day, and how many changes since. Not there if the build was given only the end of the history. */ first?: string; changes?: number; /** The last one: its day, what it says, and its name in git. */ last: string; what: string; commit: string };

/**
 * What a change says of itself, for a card: its title, up to the colon that begins the explanation. (Those published
 * at the desk begin with their room, “Garden: …”, and are kept whole.)
 */
export const whatChanged = (title: string) => (/^(About|Work|Library|Garden|Hall): /.test(title) ? title : title.replace(/:\s.*$/, '')).trim();
const day = (seconds: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date(Number(seconds) * 1000));

/** Null where there is no history at all (the files without their repository). */
export function houseRecord(cwd = process.cwd(), whole = false): HouseRecord | null {
  const git = (...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 }).trim();
  try {
    // A host may fetch only the newest changes; the rest is asked for, and done without if it does not come.
    const short = () => git('rev-parse', '--is-shallow-repository') === 'true';
    if (whole && short()) try { git('fetch', '--unshallow', '--filter=tree:0', '--no-tags', 'origin'); } catch { /* Without them, then. */ }
    const [commit, at, title] = git('log', '-1', '--no-merges', '--format=%H%n%ct%n%s').split('\n');
    const record = { last: day(at), what: whatChanged(title), commit };
    if (short()) return record;
    const oldest = git('log', '--reverse', '--format=%ct').split('\n');
    return { first: day(oldest[0]), changes: oldest.length - 1, ...record };
  } catch { return null; }
}

/** The record as `virtual:house-record`, written down each time the site is built. */
export function recordOfTheHouse(): Plugin {
  const id = 'virtual:house-record';
  let whole = false, record: HouseRecord | null | undefined;
  return {
    name: 'house-record',
    configResolved(config) { whole = config.command === 'build'; },
    resolveId: (source) => (source === id ? '\0' + id : undefined),
    load: (resolved) => (resolved === '\0' + id ? 'export default ' + JSON.stringify((record ??= houseRecord(undefined, whole))) : undefined),
  };
}
