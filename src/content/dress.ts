/**
 * What the hall wears, and when: Ramadan and the two Eids, by the Umm al-Qura calendar (the Saudi one), which every
 * modern browser knows. A day there begins at sunset, so the dress is up from six the evening before, in Riyadh.
 * The moon decides in the end: a beginning can be moved by a day at the desk (`moon`), for that year alone.
 */
export const OCCASIONS = {
  ramadan: { name: 'Ramadan', month: 9, day: 1, days: 30 },
  fitr: { name: 'Eid al-Fitr', month: 10, day: 1, days: 3 },
  adha: { name: 'Eid al-Adha', month: 12, day: 10, days: 4 },
} as const;
export type Occasion = keyof typeof OCCASIONS;
export const isOccasion = (name: unknown): name is Occasion => typeof name === 'string' && Object.hasOwn(OCCASIONS, name);
export type Dress = {
  /** What the calendar says, one of them whatever the day, or nothing. */ wear: 'calendar' | Occasion | 'nothing';
  /** Beginnings that the moon moved, by their key (1448-ramadan): a day earlier (-1) or later (1). */ moon: Record<string, number>;
};
/** One of them in one year; `from` and `to` are its first day and the day after its last, as days since 1970. */
export type Turn = { key: string; occasion: Occasion; from: number; to: number };

const DAY = 86_400_000;
/** The day it is in Riyadh, where it is already tomorrow from six in the evening. */
export const dayOf = (now: Date) => Math.floor((now.getTime() + (3 + 6) * 3_600_000) / DAY);
/** A day's date, for writing it out (use the time zone UTC). */
export const dateOf = (day: number) => new Date(day * DAY + DAY / 2);

let calendar: Intl.DateTimeFormat | null | undefined;
function hijri(day: number) {
  calendar ??= new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
  const part = Object.fromEntries(calendar.formatToParts(dateOf(day)).map(({ type, value }) => [type, parseInt(value)]));
  return { year: part.year, month: part.month, day: part.day };
}
/** (A browser without that calendar would quietly answer with another one. Then there is no dress.) */
const known = () => { try { hijri(0); return calendar!.resolvedOptions().calendar === 'islamic-umalqura'; } catch { return false; } };

/** Every turn that begins in these days, in order, moved by the moon where the desk says so. */
export function turns(from: number, days: number, moon: Dress['moon']): Turn[] {
  if (!known()) return [];
  const found: Turn[] = [];
  for (let day = from; day < from + days; day++) {
    const date = hijri(day), occasion = (Object.keys(OCCASIONS) as Occasion[]).find((id) => OCCASIONS[id].month === date.month && OCCASIONS[id].day === date.day);
    if (!occasion) continue;
    const key = `${date.year}-${occasion}`, start = day + (moon[key] ?? 0), before = found.at(-1);
    // Ramadan lasts until its Eid, whichever day that is.
    if (occasion === 'fitr' && before?.occasion === 'ramadan') before.to = start;
    found.push({ key, occasion, from: start, to: start + OCCASIONS[occasion].days });
  }
  return found;
}

/** What the hall wears now; null is its everyday self. */
export function worn({ wear, moon }: Dress, now: Date): Occasion | null {
  if (wear !== 'calendar') return wear === 'nothing' ? null : wear;
  const today = dayOf(now);
  return turns(today - 33, 36, moon).find((turn) => today >= turn.from && today < turn.to)?.occasion ?? null;
}
