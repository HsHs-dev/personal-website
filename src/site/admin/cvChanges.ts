import { claims, type Cv } from '../cv/model';

/** What a new CV changes on its page, for the desk to say before it goes online. */
export type CvChanges = {
  /** How much of it answers a click, in the new one and in the one online. */ now: number; was: number;
  gone: string[]; fresh: string[];
  /** Words that would wake one more, said by neither. */ could: string[];
  /** Projects on it that the Work room doesn't have (found by their link to GitHub). */ strangers: string[];
  /** A telephone number that would be on the page. */ phone: string | null;
};

const ways: Record<string, string> = { type: 'Typography', width: 'Responsive design', order: 'Accessibility', tags: 'Semantic HTML', layers: 'CSS', motion: 'Motion' };
/** Everything on it that answers, by name. */
const answers = (cv: Cv) => new Map(cv.order.map((id) => [id, cv.found[id] ? `“${cv.found[id][0].replace(/, all.*/, '')}”` : cv.speed[id] ? `The speed test of ${cv.speed[id].title}` : cv.evidence[id]?.name ?? ways[id] ?? id]));
const number = /(?:\+|\b00)\d[\d ()-]{7,}\d|\b05\d[\d -]{6,9}\d\b/;

export function changesOf(was: Cv, now: Cv): CvChanges {
  const [before, after] = [answers(was), answers(now)], only = (one: Map<string, string>, other: Map<string, string>) => [...one].filter(([id]) => !other.has(id)).map(([, name]) => name);
  const entries = now.blocks.filter(({ kind, section }) => kind === 'entry' && /project/i.test(section));
  return {
    now: after.size, was: before.size, gone: only(before, after), fresh: only(after, before),
    could: claims.filter(([id]) => !before.has(id) && !after.has(id)).map(([, , says]) => says),
    strangers: entries.filter(({ entry }) => !now.projectOf(entry)).map(({ text }) => text.split(' | ')[0]),
    phone: now.blocks.map(({ text }) => number.exec(text)?.[0]).find(Boolean) ?? null,
  };
}
