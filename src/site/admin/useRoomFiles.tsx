/* eslint-disable react-refresh/only-export-components -- the room's files and the bar that says how they stand. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { gitName, whatChanges } from '../../content/files';
import type { Say } from './Admin';
import { ask } from './desk';
import { edit, keepPictures, keptPictures, textOf, type Edits, type Online, type RoomOfFiles } from './roomFiles';
import { Rebuilding, started, useProgress } from './roomParts';

/**
 * What the desk does with a room of many files, whatever the room: reads what is online, keeps what is changed here
 * in this browser, says what clashes, undoes, and publishes (server/filesRoom.ts). The rooms' forms are their own.
 */
type Kept = { online: Online; edits: Edits; /** Pictures that this site does not have yet, by name (data:…). */ pictures: Record<string, string>; noKey: boolean };
const NOTHING: string[] = [];
const keptBack = (id: string): string[] => { try { return (JSON.parse(localStorage.getItem(`hds-desk-${id}-back`) ?? 'null') as string[] | null) ?? []; } catch { return []; } };
const keptEdits = (id: string): Edits => { try { return (JSON.parse(localStorage.getItem('hds-desk-' + id) ?? 'null') as Edits | null) ?? {}; } catch { return {}; } };
const keepEdits = (id: string, edits: Edits) => { try { if (Object.keys(edits).length) localStorage.setItem('hds-desk-' + id, JSON.stringify(edits)); else localStorage.removeItem('hds-desk-' + id); } catch { /* a private window, or full: kept as long as it is open */ } };
/** The files as they are online: those that this site was built from, and from GitHub only what changed since. */
async function readOnline({ id, built }: RoomOfFiles): Promise<{ online: Online; noKey: boolean }> {
  const [here, { files }] = await Promise.all([built(), ask<{ files: Record<string, string> | null }>('rooms/' + id)]);
  if (!files) return { online: here, noKey: true };
  const names = Object.keys(files), online: Online = {}, waiting = [...names];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let name = waiting.pop(); name; name = waiting.pop()) online[name] = here[name]?.sha === files[name] ? here[name] : { sha: files[name], text: (await ask<{ text: string }>(`rooms/${id}/file?name=` + encodeURIComponent(name))).text };
  }));
  return { online: Object.fromEntries(names.map((name) => [name, online[name]])), noKey: false };
}

export function useRoomFiles(spec: RoomOfFiles, say: Say, onSignedOut: () => void) {
  const [work, setWork] = useState<Kept | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useProgress();
  /** Things that are not ready yet: they stay here when the rest is published. */
  const [held, setHeld] = useState<string[]>(() => keptBack(spec.id));
  const { id, room, things, single, alone = NOTHING } = spec, recordOf = (slug: string) => `${things}/${slug}.${single ? 'md' : 'json'}`, pageOf = (slug: string) => `${things}/${slug}.md`;

  const failed = useCallback((e: unknown) => { if ((e as { status?: number }).status === 401) onSignedOut(); else setError((e as Error).message); }, [onSignedOut]);
  /** Reads what is online; `mine` is what is being written here, which is never lost to it. */
  const load = useCallback(async (mine?: Pick<Kept, 'edits' | 'pictures'>) => {
    try {
      const [now, here, { edits: before, pictures: kept }] = await Promise.all([readOnline(spec), spec.built(), mine ?? keptPictures(id).then((pictures) => ({ edits: keptEdits(id), pictures }))]);
      // (What is the same online by now is no change any more.)
      const edits = Object.fromEntries(Object.entries(before).filter(([file, { text }]) => (now.online[file]?.text ?? null) !== text));
      // A picture is kept until the site has it: its thing is still being changed, or published but not built yet.
      const own = (text?: string | null) => (text && spec.own?.(text)) || NOTHING, room = [...own(edits[spec.room]?.text), ...(now.online[spec.room] && here[spec.room]?.sha !== now.online[spec.room].sha ? own(now.online[spec.room].text) : NOTHING)];
      const pictures = Object.fromEntries(Object.entries(kept).filter(([name]) => alone.includes(name) || room.includes(name) || ['json', 'md'].some((kind) => { const file = `${things}/${spec.ownerOf(name)}.${kind}`; return file in edits || (now.online[file] && here[file]?.sha !== now.online[file].sha); })));
      setWork({ ...now, edits, pictures }); setError(null);
    } catch (e) { failed(e); }
  }, [spec, id, things, alone, failed]);
  useEffect(() => { const first = window.setTimeout(() => void load()); return () => clearTimeout(first); }, [load]);
  const edits = work?.edits, pictures = work?.pictures;
  useEffect(() => { if (edits) keepEdits(id, edits); }, [id, edits]);
  useEffect(() => { if (pictures) keepPictures(id, pictures); }, [id, pictures]);

  useEffect(() => { try { if (held.length) localStorage.setItem(`hds-desk-${id}-back`, JSON.stringify(held)); else localStorage.removeItem(`hds-desk-${id}-back`); } catch { /* a private window */ } }, [id, held]);
  const slugIn = (file: string) => (file === room ? null : file.replace(/^.*\/|\.\w+$/g, ''));
  /** The changes that go online with Publish. */
  const ready = useMemo(() => Object.fromEntries(Object.entries(edits ?? {}).filter(([file]) => !held.some((slug) => ['json', 'md'].some((kind) => file === `${things}/${slug}.${kind}`)))), [edits, held, things]);
  const wrong = useMemo(() => (work ? spec.wrongs(work.online, ready) : new Map<string, string[]>()), [spec, work, ready]);
  const files = Object.keys(ready), keptHere = [...new Set(Object.keys(edits ?? {}).filter((file) => !(file in ready)).map(slugIn))].length, loose = pictures ? alone.filter((name) => name in pictures) : NOTHING;
  /** Changes a file, whatever else happened to it meanwhile. */
  const write = (file: string, make: (text: string | null) => string | null) => setWork((w) => w && { ...w, edits: edit(w.edits, w.online, file, make(textOf(file, w.online, w.edits))) });
  const addPictures = (more: Record<string, string>) => setWork((w) => w && { ...w, pictures: { ...w.pictures, ...more } });
  /** Says what was done, with a way back to how it all stood before. */
  const back = (words: string) => { if (!work) return; const { edits: before, pictures: had } = work; say(words, () => setWork((w) => w && { ...w, edits: before, pictures: { ...w.pictures, ...had } })); };
  /** A thing goes back to how it is online. */
  const forget = (slug: string) => setWork((w) => w && { ...w, edits: Object.fromEntries(Object.entries(w.edits).filter(([file]) => file !== recordOf(slug) && file !== pageOf(slug))) });
  const drop = () => { back('Your changes are thrown away'); setWork((w) => w && { ...w, edits: Object.fromEntries(Object.entries(w.edits).filter(([file]) => !files.includes(file))), pictures: Object.fromEntries(Object.entries(w.pictures).filter(([name]) => !alone.includes(name))) }); };
  /** What a thing is called: here, or as it was if it is deleted. */
  const nameOf = (slug: string) => { const text = work && (work.edits[recordOf(slug)]?.text ?? work.online[recordOf(slug)]?.text), { titleOf } = spec.said, record = titleOf ? { title: (text && titleOf(text)) || undefined, name: undefined } : text ? (JSON.parse(text) as { title?: string; name?: string }) : null; return record?.title ?? record?.name ?? slug; };

  const publish = async () => {
    if (!work) return;
    const { edits: mine, online: was, pictures: here } = work, changed = [...new Set(files.flatMap((file) => slugIn(file) ?? []))];
    setBusy('Publishing…'); setError(null);
    try {
      const wanted = (slug: string, from: Edits) => spec.wants(textOf(recordOf(slug), was, from), textOf(pageOf(slug), was, from));
      const ofRoom = (from: Edits) => (files.includes(room) && spec.own?.(textOf(room, was, from)!)) || NOTHING;
      const send = [...new Set([...changed.flatMap((slug) => wanted(slug, mine)), ...ofRoom(mine), ...loose])].filter((name) => here[name]), sent: { name: string; sha: string | null }[] = [];
      // One after the other: each may be large.
      for (const [i, name] of send.entries()) { if (send.length > 1) setBusy(`Sending picture ${i + 1} of ${send.length}…`); sent.push({ name, sha: (await ask<{ sha: string }>(`rooms/${id}/picture`, { data: here[name].slice(here[name].indexOf(',') + 1) })).sha }); }
      setBusy('Publishing…');
      // A picture that was on its page and is not any more goes too. (An older version brings it back.)
      if (spec.tidies) for (const slug of changed) { const still = wanted(slug, mine); for (const name of wanted(slug, {})) if (spec.ownerOf(name) === slug && !still.includes(name) && textOf(recordOf(slug), was, mine)) sent.push({ name, sha: null }); }
      for (const name of ofRoom({})) if (!ofRoom(mine).includes(name)) sent.push({ name, sha: null });
      const { commit } = await ask<{ commit: string }>('rooms/' + id, { changes: files.map((file) => ({ file, ...mine[file] })), pictures: sent });
      const online = { ...was };
      for (const file of files) { const { text } = mine[file]; if (text === null) delete online[file]; else online[file] = { text, sha: await gitName(text) }; }
      setWork((w) => w && { ...w, online, edits: Object.fromEntries(Object.entries(w.edits).filter(([file, { text }]) => (online[file]?.text ?? null) !== text)), pictures: Object.fromEntries(Object.entries(w.pictures).filter(([name]) => !loose.includes(name))) });
      setProgress(started(commit));
    } catch (e) { if ((e as { status?: number }).status === 409) await load(work); else failed(e); }
    finally { setBusy(null); }
  };
  const clash = work ? Object.keys(work.edits).filter((file) => (work.online[file]?.sha ?? null) !== work.edits[file].was) : NOTHING;
  return {
    work, setWork, error, failed, load, held,
    /** Keeps a thing back when the rest is published, or lets it go. */
    hold: (slug: string, on: boolean) => setHeld((all) => (on ? [...all.filter((one) => one !== slug), slug] : all.filter((one) => one !== slug))),
    write, addPictures, back, forget, drop, wrong, clash, recordOf, pageOf, nameOf,
    /** What the bar needs. */
    bar: {
      at: spec.at ?? '/' + id, error, clash: [...new Set(clash.map((file) => slugIn(file)))].map((slug) => (slug ? nameOf(slug) : 'the room itself')), wrong: [...wrong.keys()].map((slug) => (slug ? nameOf(slug) || 'one without a name' : 'the room itself')), busy, back: keptHere, noKey: !!work?.noKey, progress, publish, drop,
      changes: work && files.length + loose.length ? [whatChanges(files.map((file) => ({ file, isNew: work.edits[file].was === null, text: work.edits[file].text })), spec.said, nameOf), loose.includes('cv.pdf') && 'a new CV'].filter(Boolean).join('; ') : '',
      theirs: () => setWork((w) => w && { ...w, edits: Object.fromEntries(Object.entries(w.edits).filter(([file]) => !clash.includes(file))) }),
      mine: () => setWork((w) => w && { ...w, edits: Object.fromEntries(Object.entries(w.edits).map(([file, my]) => [file, { ...my, was: w.online[file]?.sha ?? null }])) }),
    },
    /** What is deleted here and still online. */
    deleted: work ? files.flatMap((file) => (file !== room && file === recordOf(slugIn(file)!) && work.edits[file].text === null && work.online[file] ? [slugIn(file)!] : [])) : NOTHING,
  };
}

/** How the room stands, and what can be done about it. */
export function FilesBar({ bar: { at, error, clash, wrong, busy, back, noKey, progress, publish, drop, changes, theirs, mine }, showWrong }: { bar: ReturnType<typeof useRoomFiles>['bar']; showWrong: () => void }) {
  return (
    <div className="rooms-bar">
      <p role="status">
        {error ? <span className="room-wrong">{error}</span>
          : clash.length ? <>Changed somewhere else since you wrote this: {clash.join(', ')}.</>
          : changes ? (wrong.length ? <>Not ready to publish: {wrong.join(', ')}.</> : <>Not online yet: {changes}.</>)
          : <Rebuilding progress={progress} to={at} />}
        {back > 0 && !error && <> {back === 1 ? 'One is' : back + ' are'} kept back.</>}
      </p>
      <div className="room-line">
        {clash.length ? <>
          <button type="button" className="desk-plain" onClick={theirs}>Take those online</button>
          <button type="button" className="desk-plain" onClick={mine}>Keep mine, over them</button>
        </> : <>
          {wrong.length > 0 && <button type="button" className="desk-plain" onClick={showWrong}>Show me</button>}
          {changes && <button type="button" className="desk-plain" onClick={drop}>Throw away</button>}
          {!noKey && <button type="button" className="desk-main" disabled={!!busy || !changes || wrong.length > 0} onClick={() => void publish()}>{busy ?? 'Publish'}</button>}
        </>}
      </div>
    </div>
  );
}
/** What is deleted here, until it is published. */
export function Gone({ slugs, nameOf, forget }: { slugs: string[]; nameOf: (slug: string) => string; forget: (slug: string) => void }) {
  return slugs.length > 0 && <ul className="room-card books-gone">{slugs.map((slug) => <li key={slug}><span dir="auto">{nameOf(slug)}</span> <em>Deleted, still online until you publish</em><button type="button" className="desk-plain" onClick={() => forget(slug)}>Bring it back</button></li>)}</ul>;
}
