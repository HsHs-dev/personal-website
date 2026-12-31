import { lazy, Suspense, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { Course, ProjectRecord, Section, Sections, WorkRoom } from '../../content/workModel';
import type { CvFile } from '../cv/read';
import { Handle, useReorder } from './Reorder';
import { newSection } from './workFiles';

const CvCheck = lazy(() => import('./CvCheck'));

/** A window over the desk, for a part of the room. */
export function Dialog({ name, onClose, children }: { name: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} className="draw" aria-label={name} onClose={(event) => { if (event.target === event.currentTarget) onClose(); /* (Not when a window in it closes.) */ }} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="draw-in"><header><h2>{name}</h2><button type="button" className="desk-plain" onClick={() => dialog.current?.close()}>Done</button></header>{children}</div>
    </dialog>
  );
}
type Forms = { room: WorkRoom; change: (next: WorkRoom) => void; wrong: string[]; onClose: () => void };
export const Wrong = ({ wrong }: { wrong: string[] }) => wrong.length > 0 && <ul className="room-wrong">{wrong.map((words) => <li key={words}>{words}</li>)}</ul>;

/** The sections: what they are called, their order, the courses under them, a new one, and one less when it is empty. */
export function SectionsForm({ room, change, wrong, onClose }: Forms) {
  const { sections } = room, [open, setOpen] = useState<string | null>(null);
  const put = (next: Section[]) => change({ ...room, sections: next }), set = (id: string, next: Partial<Section>) => put(sections.map((one) => (one.id === id ? { ...one, ...next } : one)));
  const { list, handle } = useReorder(sections.length, (from, to) => put(sections.toSpliced(from, 1).toSpliced(to, 0, sections[from])));
  const add = () => { const one = newSection(room); put([...sections, one]); setOpen(one.id); };
  return (
    <Dialog name="The sections" onClose={onClose}>
      <p className="desk-hint">In the order they have on the page. Their names are in the glass bar at the top too, so short ones are better.</p>
      <ol ref={list} className="room-stops">
        {sections.map((section, i) => {
          const { id, name, line, colour, courses, projects } = section, isOpen = open === id;
          const setCourse = (at: number, next: Partial<Course>) => set(id, { courses: courses.map((course, n) => (n === at ? { ...course, ...next } : course)) });
          return (
            <li key={id} className="room-card">
              <h2>{!open && sections.length > 1 && <Handle name={name} at={i} of={sections.length} {...handle(i)} />}<button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : id)}><span dir="auto"><i className="section-dot" style={{ background: colour }} />{name || 'No name yet'}</span><small>{projects.length === 1 ? 'One project' : projects.length ? projects.length + ' projects' : 'Empty'}</small></button></h2>
              {isOpen && (
                <div className="room-in">
                  <div className="room-line">
                    <label className="room-label">Name<input value={name} dir="auto" maxLength={40} autoFocus={!name} onChange={(event) => set(id, { name: event.target.value })} /></label>
                    <label className="room-tick"><input className="section-colour" type="color" value={colour} onChange={(event) => set(id, { colour: event.target.value })} />Colour</label>
                  </div>
                  <p className="desk-hint">The colour is for icons that nobody drew.</p>
                  <label className="room-label">A line under it<input value={line} dir="auto" onChange={(event) => set(id, { line: event.target.value })} /></label>
                  <fieldset className="room-kept">
                    <legend>Studied in</legend>
                    <ul>{courses.map((course, at) => (
                      <li key={at}>
                        <input value={course.name} dir="auto" aria-label={`Course ${at + 1}`} placeholder="The course" onChange={(event) => setCourse(at, { name: event.target.value })} />
                        <input value={course.href} type="url" dir="ltr" aria-label={`The link of course ${at + 1}`} placeholder="https://…" onChange={(event) => setCourse(at, { href: event.target.value.trim() })} />
                        <button type="button" className="room-off" aria-label={`Take out ${course.name || 'the course'}`} onClick={() => set(id, { courses: courses.toSpliced(at, 1) })}>×</button>
                      </li>
                    ))}</ul>
                    <div className="room-line"><button type="button" className="desk-plain" onClick={() => set(id, { courses: [...courses, { name: '', href: '' }] })}>Add a course</button></div>
                  </fieldset>
                  <footer>{projects.length ? <span className="desk-hint">Only an empty section can be deleted. Move its projects elsewhere first.</span> : sections.length > 1 && <button type="button" className="desk-plain is-danger" onClick={() => { put(sections.toSpliced(i, 1)); setOpen(null); }}>Delete the section</button>}</footer>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <Wrong wrong={wrong} />
      <button type="button" className="desk-plain" onClick={add}>Add a section</button>
    </Dialog>
  );
}

/** The room's own words, the order of the cards at its top, and my CV. */
export function RoomForm({ room, groups, records, cv, read, setCv, lookAtCv, say, change, wrong, onClose }: Forms & { groups: Sections; records: Record<string, ProjectRecord>; /** The one that waits to be published. */ cv?: string; /** What is in it, once it is read. */ read?: CvFile; setCv: (data: string | null) => void; lookAtCv: () => void; say: (words: string) => void }) {
  const [reading, setReading] = useState(false), [refused, setRefused] = useState<string | null>(null);
  const { cards, end } = room, file = useRef<HTMLInputElement>(null), name = useId();
  const { list, handle } = useReorder(cards.length, (from, to) => change({ ...room, cards: cards.toSpliced(from, 1).toSpliced(to, 0, cards[from]) }));
  const take = async (picked: File) => {
    if (picked.size > 3_900_000) { say('That PDF is larger than 4 MB'); return; }
    if ((await picked.slice(0, 5).text()) !== '%PDF-') { say('A CV has to be a PDF'); return; }
    setReading(true); setRefused(null);
    try {
      const data = await new Promise<string>((done, failed) => { const reader = new FileReader(); reader.onload = () => done(reader.result as string); reader.onerror = () => failed(new Error('it could not be opened')); reader.readAsDataURL(picked); });
      // One that the page can't be made from would stop the whole site from being built: it isn't taken.
      await (await import('./cvReading')).readPdf(data);
      setCv(data);
    } catch (e) { setRefused(`“${picked.name}” can’t be the CV: ${(e as Error).message}. The one before stays.`); } finally { setReading(false); }
  };
  return (
    <Dialog name="The page itself" onClose={onClose}>
      <section className="room-card">
        <label className="room-label">Under the title<input value={room.lead} dir="auto" onChange={(event) => change({ ...room, lead: event.target.value })} /></label>
        <label className="room-label">Being built, near the end (empty: it isn’t there)<textarea rows={2} value={room.building} dir="auto" onChange={(event) => change({ ...room, building: event.target.value.replace(/\n/g, ' ') })} /></label>
        <label className="room-label">The last heading<input value={end.title} dir="auto" onChange={(event) => change({ ...room, end: { ...end, title: event.target.value } })} /></label>
        <label className="room-label">The line under it, and at the top of the page<input value={end.line} dir="auto" onChange={(event) => change({ ...room, end: { ...end, line: event.target.value } })} /></label>
      </section>
      <section aria-labelledby={name}>
        <h3 id={name} className="room-heading">The large cards</h3>
        <p className="desk-hint">{cards.length ? 'The first is the widest. A project gets on one from its own form.' : 'None. A project gets on one from its own form.'}</p>
        <ol ref={list} className="room-stops">{cards.map((slug, i) => <li key={slug} className="room-card"><h2>{cards.length > 1 && <Handle name={records[slug]?.name ?? slug} at={i} of={cards.length} {...handle(i)} />}<span className="card-row" dir="auto">{records[slug]?.name ?? slug}</span><button type="button" className="room-off" aria-label={`Take ${records[slug]?.name ?? slug} off its card`} onClick={() => change({ ...room, cards: cards.toSpliced(i, 1) })}>×</button></h2></li>)}</ol>
      </section>
      <section className="room-card">
        <h3 className="room-heading">My CV</h3>
        <p className="desk-hint">{cv ? 'A new one is waiting to be published.' : 'The PDF is the only place it is written: the page at /cv is made from it when the site is built.'} One column, with its headings larger than the text, as now.</p>
        <div className="room-line">
          <button type="button" className="desk-plain" disabled={reading} onClick={() => file.current?.click()}>{reading ? 'Reading it…' : cv ? 'Choose another PDF' : 'Replace the PDF'}</button>
          {read && <button type="button" className="desk-plain" onClick={lookAtCv}>Look at the new page</button>}
          {cv && <a className="desk-plain" href={cv} target="_blank" rel="noopener">The new PDF</a>}
          <a className="desk-plain" href="/cv.pdf" target="_blank" rel="noopener">The one online</a>
          {cv && <button type="button" className="desk-plain" onClick={() => setCv(null)}>Keep the one online</button>}
          <input ref={file} type="file" accept="application/pdf,.pdf" hidden onChange={(event) => { const picked = event.target.files?.[0]; event.target.value = ''; if (picked) void take(picked); }} />
        </div>
        {refused && <p className="room-wrong" role="alert">{refused}</p>}
        {read && <Suspense fallback={null}><CvCheck file={read} groups={groups} /></Suspense>}
      </section>
      <Wrong wrong={wrong} />
    </Dialog>
  );
}
