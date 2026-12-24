import list from './stamps.json';

/** The stamps of about a hundred countries (stamps.txt; `npm run stamps` turns it into stamps.json and pictures). */
export interface StampInfo { id: string; country: string; year: number; name: string; note?: string }
type Row = [id: string, year: number, name: string, note?: string];

const byCountry = new Map(Object.entries(list as unknown as Record<string, Row[]>).map(([country, rows]) => [country, rows.map(([id, year, name, note]): StampInfo => ({ id, country, year, name, note }))]));
const byId = new Map([...byCountry.values()].flat().map((stamp) => [stamp.id, stamp]));

export const countries = [...byCountry.keys()];
export const stampsOf = (country: string) => byCountry.get(country) ?? [];
export const findStamp = (id: string) => byId.get(id);
/** For somebody whose country is not known, or has no stamp here: the first stamp in the world. */
const FIRST = 'GB';

const said: Record<string, string> = { PS: 'Palestine', HK: 'Hong Kong', GB: 'Great Britain' };
const names = new Intl.DisplayNames(['en'], { type: 'region' });
export const countryName = (code: string) => said[code] ?? names.of(code) ?? code;

export const smallPicture = (id: string) => `/stamps/${id}-s.webp`;
export const largePicture = (id: string) => `/stamps/${id}.webp`;
/** The stamps somebody can post a letter with: their own country's, as at any post office. */
export const stampsFrom = (country: string | null | undefined) => { const own = stampsOf(country ?? ''); return own.length ? own : stampsOf(FIRST); };
