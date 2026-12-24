import type { AboutDraft, KeepsakeDraft, StopDraft } from '../../content/aboutModel';

/** A stop and a keepsake in the form keep their own identity, wherever they are moved. */
export type Kept = KeepsakeDraft & { key: string };
export type FormStop = Omit<StopDraft, 'keepsakes'> & { key: string; keepsakes: Kept[] };
export type FormDraft = Omit<AboutDraft, 'stops'> & { stops: FormStop[] };
export const key = () => Math.random().toString(36).slice(2, 10);
export const toForm = (draft: AboutDraft): FormDraft => ({ ...draft, stops: draft.stops.map((stop) => ({ ...stop, key: key(), keepsakes: stop.keepsakes.map((keepsake) => ({ ...keepsake, key: key() })) })) });
