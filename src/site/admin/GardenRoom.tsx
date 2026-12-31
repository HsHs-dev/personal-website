import { useEffect, useMemo, useState } from 'react';
import gardenFiles from 'virtual:garden-files';
import { buildGarden, noteFaults, readNote, topicSlug, type GardenRoom as Room, type NoteDraft } from '../../content/gardenModel';
import { books, libraryRoom } from '../../content/house';
import { movingOf } from '../../content/workModel';
import '../garden/garden.css';
import type { Shown } from '../pictures';
import type { Say } from './Admin';
import { GardenPage, GardenSections, KindsForm, NowForm, PhasesForm, StampsForm } from './GardenForms';
import { GARDEN, newNoteAddress, noteAt, ROOM, roomText, stands, write as noteText } from './noteFiles';
import { NoteForm } from './NoteForm';
import { NoteRows } from './NoteRows';
import { PlantNote } from './PlantNote';
import { textOf } from './roomFiles';
import { Look, NoKey, Older } from './roomParts';
import { FilesBar, Gone, useRoomFiles } from './useRoomFiles';
import { shownAt } from './workPictures';

/**
 * The Garden, written and arranged without touching a file: notes are planted, grow from phase to phase, get their
 * stamps, topics and drawings; and the phases, stamps, kinds, topics, sections and words of the room itself are
 * changed here as well. A note that is not ready stays here while the others are published. server/garden.ts commits.
 */
type Window = 'plant' | 'phases' | 'stamps' | 'sections' | 'kinds' | 'page' | 'now' | 'older';

export function GardenRoom({ say, onSignedOut }: { say: Say; onSignedOut: () => void }) {
  const { work, setWork, error, load, write, addPictures, back, forget, held, hold, wrong, deleted, nameOf, bar } = useRoomFiles(GARDEN, say, onSignedOut);
  const [open, setOpen] = useState<string | null>(null);
  /** Which opening of a form this is: a note that gets another address meanwhile is still the same one. */
  const [visit, setVisit] = useState(0);
  const [looking, setLooking] = useState(false);
  const [page, setPage] = useState(true);
  /** The frame shows the Now page. */
  const [atNow, setAtNow] = useState(false);
  const [window_, setWindow] = useState<Window | null>(null);
  const now = useMemo(() => work && stands(work.online, work.edits), [work]);
  const garden = useMemo(() => now && buildGarden(now.sources, { room: now.room, books, covers: gardenFiles.covers }), [now]);
  const was = useMemo(() => (work ? (JSON.parse(work.online[ROOM].text) as Room) : null), [work]);

  // Pictures that are only here yet, as the page will show them: with their size, and their recording.
  const here = work?.pictures, [sizes, setSizes] = useState<Record<string, { width: number; height: number }>>({});
  useEffect(() => {
    for (const [name, data] of Object.entries(here ?? {})) if (!/-moving\.\w+$/.test(name)) { const image = new Image(); image.onload = () => setSizes((all) => (all[name] ? all : { ...all, [name]: { width: image.naturalWidth, height: image.naturalHeight } })); image.src = shownAt(name, data); }
  }, [here]);
  const pictures = useMemo(() => Object.fromEntries(Object.keys(here ?? {}).flatMap((name): [string, Shown][] => {
    if (/-moving\.\w+$/.test(name)) return [];
    const moving = ['gif', 'webp'].map((kind) => `${movingOf(name)}.${kind}`).find((other) => here![other]);
    return [['/garden/' + name, { src: shownAt(name, here![name]), ...sizes[name], ...(moving && { moving: shownAt(moving, here![moving]) }) }]];
  })), [here, sizes]);
  if (!work || !now || !garden || !was) return error ? <p className="desk-error" role="alert">{error} <button type="button" onClick={() => void load()}>Try again</button></p> : <p className="desk-wait">Opening the room…</p>;

  const { room, sources, drafts } = now, note = garden.notes.find(({ slug }) => slug === open), taken = [...Object.keys(sources), ...deleted];
  const setRoom = (next: Partial<Room>) => write(ROOM, (text) => roomText({ ...(JSON.parse(text!) as Room), ...next }));
  const setNote = (slug: string, next: Partial<NoteDraft>) => write(noteAt(slug), (text) => text && noteText({ ...readNote(text).draft, ...next }));
  const show = (slug: string | null) => { setOpen(slug); setVisit((n) => n + 1); setPage(true); setAtNow(false); setWindow(null); };
  const plant = (notes: NoteDraft[]) => {
    const all = [...taken];
    for (const draft of notes) { const slug = newNoteAddress(all, draft.title); all.push(slug); write(noteAt(slug), () => noteText(draft)); hold(slug, false); }
    if (notes.length) show(all.at(-1)!);
    if (notes.length > 1) say(`${notes.length} notes are planted`);
  };
  /** Another address, for a note that nobody has seen yet: its file, and what its pictures are called. */
  const rename = (slug: string, to: string) => {
    if (taken.includes(to) || to === 'follow' || to === 'paintbox' || to === 'topics') { say('Another page has that address'); return; }
    const moved = (words: string) => words.replaceAll(`/garden/images/${slug}/`, `/garden/images/${to}/`).replaceAll(`/garden/covers/${slug}--`, `/garden/covers/${to}--`).replaceAll(`/garden/previews/${slug}--`, `/garden/previews/${to}--`);
    const text = textOf(noteAt(slug), work.online, work.edits)!;
    setWork((w) => w && { ...w, pictures: Object.fromEntries(Object.entries(w.pictures).map(([name, data]) => [moved('/garden/' + name).slice('/garden/'.length), data])) });
    write(noteAt(slug), () => null); write(noteAt(to), () => moved(text));
    if (held.includes(slug)) { hold(slug, false); hold(to, true); }
    if (room.sections.some(({ notes }) => notes?.includes(slug))) setRoom({ sections: room.sections.map((one) => (one.notes ? { ...one, notes: one.notes.map((other) => (other === slug ? to : other)) } : one)) });
    setOpen(to);
  };
  const addTopic = (slug: string, name: string) => {
    const id = topicSlug(name), there = room.topics.find((topic) => topic.id === id), { topics } = drafts[slug];
    if (!there) setRoom({ topics: [...room.topics, { id, name }] });
    if (!topics.some((one) => topicSlug(one) === id)) setNote(slug, { topics: [...topics, name] });
  };
  const remove = (slug: string) => {
    const links = garden.notes.find((one) => one.slug === slug)?.backlinks.length ?? 0;
    write(noteAt(slug), () => null); hold(slug, false); setOpen(null);
    back(`“${nameOf(slug)}” is deleted${links ? `. ${links === 1 ? 'Another note links' : links + ' notes link'} to it` : ''}`);
  };
  const wrongOf = (slug: string) => (work.edits[noteAt(slug)] || work.edits[ROOM] ? noteFaults(drafts[slug], room) : []);
  const hasNow = !!room.now.letters?.length, forms = { room, garden, was, change: setRoom, wrong: wrong.get('') ?? [], onClose: () => setWindow(null) };

  return (
    <div className="rooms" data-looking={looking || undefined}>
      <FilesBar bar={bar} showWrong={() => { const first = [...wrong.keys()].find(Boolean); if (first) show(first); else { const words = (wrong.get('') ?? []).join(); setWindow(/phase/i.test(words) ? 'phases' : /stamp/i.test(words) ? 'stamps' : /section/i.test(words) ? 'sections' : /kind|topic/i.test(words) ? 'kinds' : /Now page/.test(words) ? 'now' : 'page'); } setLooking(false); }} />
      {work.noKey && <NoKey say={say} />}
      <div className="desk-filters rooms-switch" role="group" aria-label="Write or look">
        <button type="button" aria-pressed={!looking} onClick={() => setLooking(false)}>Write</button>
        <button type="button" aria-pressed={looking} onClick={() => setLooking(true)}>Look</button>
      </div>
      <div className="rooms-both">
        <div className="room-form">
          <NoteRows
            garden={garden} open={open} setOpen={show} wrong={wrong} onPlant={() => setWindow('plant')}
            mark={(slug) => { const edit = work.edits[noteAt(slug)]; return !edit ? null : held.includes(slug) ? 'Kept back' : edit.was === null ? 'New' : 'Changed'; }}
            rooms={[['The page itself', () => setWindow('page')], ['The Now page', () => { setAtNow(true); setWindow('now'); }], ['Sections', () => setWindow('sections')], ['Phases', () => setWindow('phases')], ['Stamps', () => setWindow('stamps')], ['Kinds and topics', () => setWindow('kinds')]]}
            form={note && (
              <NoteForm
                key={visit} note={note} draft={drafts[note.slug]} was={work.online[noteAt(note.slug)] && readNote(work.online[noteAt(note.slug)].text).draft} room={room} notes={garden.notes.filter((one) => one !== note)} wrong={wrongOf(note.slug)} say={say}
                change={(next) => setNote(note.slug, next)} rename={(to) => rename(note.slug, to)} onNamed={() => { if (/^note-[a-z0-9]{8}$/.test(note.slug) && drafts[note.slug].title.trim()) { const to = newNoteAddress(taken, drafts[note.slug].title); if (!to.startsWith('note-')) rename(note.slug, to); } }} addTopic={(name) => addTopic(note.slug, name)} addPictures={addPictures} pictureAt={(address) => pictures[address]?.src ?? address} onPage={() => setPage(true)}
                held={held.includes(note.slug)} hold={(on) => hold(note.slug, on)} online={!!work.online[noteAt(note.slug)]} onOlder={work.noKey ? undefined : () => setWindow('older')} onStamps={() => setWindow('stamps')} onPhases={() => setWindow('phases')} remove={() => remove(note.slug)}
              />
            )}
          />
          <Gone slugs={deleted} nameOf={nameOf} forget={forget} />
        </div>
        <div className="rooms-look">
          {(note || hasNow) && (
            <div className="desk-filters" role="group" aria-label="Look at">
              {note && <button type="button" aria-pressed={page && !atNow} onClick={() => { setPage(true); setAtNow(false); }}>The note</button>}
              <button type="button" aria-pressed={!(note && page) && !atNow} onClick={() => { setPage(false); setAtNow(false); }}>The Garden</button>
              {hasNow && <button type="button" aria-pressed={atNow} onClick={() => setAtNow(true)}>What I’m doing now</button>}
            </div>
          )}
          <Look room="garden" tell={{ garden: { room, sources, pictures, show: note?.slug ?? null, page: !!note && page, now: atNow && hasNow } }} />
        </div>
      </div>
      {window_ === 'plant' && <PlantNote room={room} plant={plant} onClose={() => setWindow(null)} />}
      {window_ === 'phases' && <PhasesForm {...forms} />}
      {window_ === 'stamps' && <StampsForm {...forms} />}
      {window_ === 'sections' && <GardenSections {...forms} />}
      {window_ === 'kinds' && <KindsForm {...forms} />}
      {window_ === 'now' && <NowForm {...forms} onClose={() => { setWindow(null); if (note) setAtNow(false); }} />}
      {window_ === 'page' && <GardenPage {...forms} shelves={libraryRoom.shelves} />}
      {window_ === 'older' && note && (
        <Older<{ text: string; pictures: Record<string, string> }>
          from={'rooms/garden/versions?of=' + note.slug} one={(id) => `rooms/garden/versions?of=${note.slug}&at=${id}`} hint={`“${note.title}” as it was. It goes into the form first: nothing changes online until you publish it.`}
          onClose={() => setWindow(null)} onSignedOut={onSignedOut}
          take={({ text, pictures: gone }) => {
            back('The older version is in the form');
            addPictures(Object.fromEntries(Object.entries(gone).map(([name, data]) => [name, `data:image/${name.split('.').pop()!.replace('jpg', 'jpeg')};base64,${data}`])));
            write(noteAt(note.slug), () => text);
          }}
        />
      )}
    </div>
  );
}
