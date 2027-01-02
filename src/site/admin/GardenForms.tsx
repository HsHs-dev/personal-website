import { useState, type ReactNode } from 'react';
import type { LibraryRoom } from '../../content/libraryModel';
import { fits, lettersOf, longDate, INKS, LOOKS, STAMP_SHAPES, topicSlug, type Garden, type GardenRoom, type Ink, type Kind, type Letter, type Look, type Section, type SmallWords, type Stage, type Stamp, type StampShape, type Topic, usualIcon, USUAL_ICONS } from '../../content/gardenModel';
import { Plant, PLANTS, Pressed, Stamp as Label } from '../garden/Plants';
import { DrawingPad } from './DrawingPad';
import { Handle, useReorder } from './Reorder';
import { newId, today } from './noteFiles';
import { Dialog, Wrong } from './WorkForms';
import { WATER_WORDS } from '../../content/water';
import { IconChoice } from './PaintingPicker';
import { Words } from './Words';

export type GardenForms = { room: GardenRoom; garden: Garden; /** The room as it is online: what is in it has its id for good. */ was: GardenRoom; change: (next: Partial<GardenRoom>) => void; wrong: string[]; onClose: () => void };
const count = (n: number, one: string, many: string) => (n === 1 ? 'One ' + one : n ? n + ' ' + many : 'None yet');

/** Things of the room in a list: taken by their six dots, each opening into its form, a new one at the end, and one less if nothing needs it. */
export function Things<T>({ all, put, name, row, form, make, add, only, remove, start }: { all: T[]; put: (next: T[]) => void; name: (one: T) => string; row: (one: T) => ReactNode; form: (one: T, set: (next: Partial<T>) => void) => ReactNode; make: () => T; /** What its button says; without words there is none. */ add: string; /** Why it can't go, if it can't. */ only: (one: T) => string | null; remove: string; start?: number }) {
  const [open, setOpen] = useState<number | null>(start ?? null);
  const { list, handle } = useReorder(all.length, (from, to) => put(all.toSpliced(from, 1).toSpliced(to, 0, all[from])));
  return (
    <>
      <ol ref={list} className="room-stops on-paper">
        {all.map((one, i) => {
          const isOpen = open === i, why = only(one);
          return (
            <li key={i} className="room-card" data-open={isOpen || undefined}>
              <h2>{open === null && all.length > 1 && <Handle name={name(one) || 'this one'} at={i} of={all.length} {...handle(i)} />}<button type="button" className="thing-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)}>{row(one)}</button></h2>
              {isOpen && (
                <div className="room-in">
                  {form(one, (next) => put(all.map((other, at) => (at === i ? { ...other, ...next } : other))))}
                  <footer>{why ? <span className="desk-hint">{why}</span> : <button type="button" className="desk-plain is-danger" onClick={() => { put(all.toSpliced(i, 1)); setOpen(null); }}>{remove}</button>}</footer>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {add && <button type="button" className="desk-plain" onClick={() => { put([...all, make()]); setOpen(all.length); }}>{add}</button>}
    </>
  );
}
/** A name, and the id that comes from it for as long as nobody can know the old one. */
const renamed = <T extends { id: string }>(one: T, words: string, all: T[], was: T[], used: boolean, otherwise: string) => (used || was.some(({ id }) => id === one.id) || one.id === 'all' ? {} : { id: newId(all.filter((other) => other !== one).map(({ id }) => id), words, otherwise) });

const INK_NAMES: Record<Ink, string> = { dashed: 'A dashed outline', soft: 'Pale', full: 'Full' };
/** The phases a note grows through, from the youngest to the oldest: their names, their plants, their ink. */
export function PhasesForm({ room, garden, was, change, wrong, onClose }: GardenForms) {
  const [drawing, setDrawing] = useState<((points: string) => void) | null>(null), using = (id: string) => garden.notes.filter((note) => fits(note, { stage: id })).length;
  return (
    <Dialog name="The phases" onClose={onClose}>
      <p className="desk-hint">From the youngest to the oldest. A new note starts in the first.</p>
      <Things<Stage>
        all={room.stages} put={(stages) => change({ stages })} name={({ name }) => name} add="Add a phase" remove="Delete the phase"
        row={(one) => <><Label stage={{ ...one, name: one.name || 'No name yet' }} /><small>{count(using(one.id), 'note', 'notes')}</small></>}
        make={() => ({ id: newId(room.stages.map(({ id }) => id), '', 'phase'), name: '', many: '', words: '', plant: 'leaf', ink: 'soft' })}
        only={({ id }) => (using(id) ? 'Notes are in it. Let them grow into another one first.' : room.stages.length < 2 ? 'The Garden needs at least one.' : null)}
        form={(one, set) => <>
          <div className="room-line">
            <label className="room-label">Name<input value={one.name} dir="auto" maxLength={24} autoFocus={!one.name} onChange={(event) => { const name = event.target.value; set({ name, ...renamed(one, name, room.stages, was.stages, using(one.id) > 0, 'phase'), ...((!one.many || one.many === one.name || one.many === one.name + 's') && { many: name && name + (/ing$|s$/.test(name) ? '' : 's') }) }); }} /></label>
            <label className="room-label">Several of them<input value={one.many} dir="auto" maxLength={24} onChange={(event) => set({ many: event.target.value })} /></label>
          </div>
          <label className="room-label">What it means<input value={one.words} dir="auto" maxLength={80} onChange={(event) => set({ words: event.target.value })} /></label>
          <fieldset className="room-kept">
            <legend>Its plant</legend>
            <div className="room-line plant-set">
              {Object.entries(PLANTS).map(([id, name]) => <button key={id} type="button" aria-pressed={one.plant === id} aria-label={name} title={name} onClick={() => set({ plant: id })}><Plant stage={{ plant: id }} size={28} /></button>)}
              {!PLANTS[one.plant] && <button type="button" aria-pressed="true" aria-label="The one I drew" title="The one I drew" onClick={() => setDrawing(() => (plant: string) => set({ plant }))}><Plant stage={one} size={28} /></button>}
              <button type="button" className="desk-plain" onClick={() => setDrawing(() => (plant: string) => set({ plant }))}>{PLANTS[one.plant] ? 'Draw one' : 'Draw it again'}</button>
            </div>
          </fieldset>
          <div className="room-line">
            <label className="room-label">How it is inked<select value={one.ink} onChange={(event) => set({ ink: event.target.value as Ink })}>{INKS.map((ink) => <option key={ink} value={ink}>{INK_NAMES[ink]}</option>)}</select></label>
            <label className="room-tick"><input className="section-colour" type="color" value={one.colour ?? '#3f7a4a'} onChange={(event) => set({ colour: event.target.value })} />Colour</label>
            {one.colour && <button type="button" className="desk-plain" onClick={() => set({ colour: undefined })}>The Garden’s green</button>}
          </div>
        </>}
      />
      <Wrong wrong={wrong} />
      {drawing && <DrawingPad says={{ title: 'Draw its plant', hint: 'A few lines, as large as you like. It is shown small, so the simpler the better.', done: 'Use it' }} onOutline={drawing} onClose={() => setDrawing(null)} />}
    </Dialog>
  );
}

const SHAPE_NAMES: Record<StampShape, string> = { box: 'Box', oval: 'Oval', round: 'Round', seal: 'Seal', ticket: 'Ticket' };
/** The rubber stamps: their words, their shape, their ink. */
export function StampsForm({ room, garden, was, change, wrong, onClose }: GardenForms) {
  const using = (id: string) => garden.notes.filter((note) => fits(note, { stamp: id })).length;
  return (
    <Dialog name="The stamps" onClose={onClose}>
      <p className="desk-hint">Whatever you want to press on a note: where it was written, what it cost you, who it is for. They are filters on the page too.</p>
      <Things<Stamp>
        all={room.stamps} put={(stamps) => change({ stamps })} name={({ words }) => words} add="Make a stamp" remove="Throw the stamp away"
        row={(one) => <><Pressed stamps={[{ ...one, words: one.words || 'No words yet' }]} on="desk" /><small>{using(one.id) ? 'On ' + (using(one.id) === 1 ? 'one note' : using(one.id) + ' notes') : 'Not used yet'}</small></>}
        make={() => ({ id: newId(room.stamps.map(({ id }) => id), '', 'stamp'), words: '', colour: '#b3372c', shape: 'box' })}
        only={({ id }) => (using(id) ? 'It is on notes. Take it off them first.' : null)}
        form={(one, set) => <>
          <div className="room-line">
            <label className="room-label">Its words<input value={one.words} dir="auto" maxLength={32} autoFocus={!one.words} onChange={(event) => { const words = event.target.value; set({ words, ...renamed(one, words, room.stamps, was.stamps, using(one.id) > 0, 'stamp') }); }} /></label>
            <label className="room-label project-word">An emoji over them<input value={one.mark ?? ''} maxLength={12} onChange={(event) => set({ mark: event.target.value.trim() || undefined })} /></label>
          </div>
          <label className="room-label">What it means (said when it is pointed at, or chosen)<input value={one.means ?? ''} dir="auto" maxLength={100} onChange={(event) => set({ means: event.target.value || undefined })} /></label>
          <div className="room-line note-chips" role="group" aria-label="Shape">{STAMP_SHAPES.map((shape) => <button key={shape} type="button" className="desk-plain" aria-pressed={one.shape === shape} onClick={() => set({ shape })}>{SHAPE_NAMES[shape]}</button>)}<label className="room-tick"><input className="section-colour" type="color" value={one.colour} onChange={(event) => set({ colour: event.target.value })} />Ink</label></div>
        </>}
      />
      <Wrong wrong={wrong} />
    </Dialog>
  );
}

const LOOK_NAMES: Record<Look, string> = { cards: 'Large cards, with their drawings', list: 'Rows', shelf: 'Pots on a shelf', slips: 'Slips of paper', year: 'The year’s bed: what I did on GitHub, day by day' };
/** The sections of the front page: which notes, how they look, in which order. */
export function GardenSections({ room, garden, was, change, wrong, onClose }: GardenForms) {
  const { sections, stages, kinds, stamps } = room, title = (slug: string) => garden.notes.find((note) => note.slug === slug)?.title;
  const rule = (one: Section, set: (next: Partial<Section>) => void, key: 'kind' | 'stage' | 'topic' | 'stamp', label: string, all: { id: string; name: string }[]) => all.length > 0 && (
    <label className="room-label">{label}<select value={one.of?.[key] ?? ''} onChange={(event) => { const of = { ...one.of, [key]: event.target.value || undefined }; set({ of }); }}><option value="">Any</option>{all.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select></label>
  );
  return (
    <Dialog name="The sections" onClose={onClose}>
      <p className="desk-hint">The front page, from the top. One without notes isn’t shown. When somebody filters or searches, only the one with every note is there.</p>
      <Things<Section>
        all={sections} put={(next) => change({ sections: next })} name={({ name }) => name} add="Add a section" remove="Delete the section"
        row={(one) => <><span dir="auto">{one.name || 'No name yet'}</span><small>{one.id === 'all' ? 'Every note' : LOOK_NAMES[one.look].split(/[,:]/)[0]}</small></>}
        make={() => ({ id: newId(sections.map(({ id }) => id), '', 'section'), name: '', look: 'cards', notes: [] })}
        only={({ id }) => (id === 'all' ? 'Every note is in this one, so it stays.' : null)}
        form={(one, set) => <>
          <label className="room-label">Its name<input value={one.name} dir="auto" maxLength={60} autoFocus={!one.name} onChange={(event) => { const name = event.target.value; set({ name, ...renamed(one, name, sections, was.sections, false, 'section') }); }} /></label>
          {one.id !== 'all' && <label className="room-tick"><input type="checkbox" checked={!one.quiet} onChange={(event) => set({ quiet: event.target.checked ? undefined : true })} />Write its name over it</label>}
          <label className="room-label">A line under its name<input value={one.line ?? ''} dir="auto" maxLength={160} onChange={(event) => set({ line: event.target.value || undefined })} /></label>
          <IconChoice label="Its icon" icon={one.icon} usual={usualIcon(one, sections.indexOf(one))} change={(icon) => set({ icon })} />
          <label className="room-label">How its notes look<select value={one.look} onChange={(event) => set({ look: event.target.value as Look })}>{LOOKS.filter((look) => look !== 'year' || one.id !== 'all').map((look) => <option key={look} value={look}>{LOOK_NAMES[look]}</option>)}</select></label>
          {one.id !== 'all' && one.look !== 'year' && (
            <fieldset className="room-kept">
              <legend>Which notes</legend>
              <div className="room-line note-chips" role="group" aria-label="Which notes"><button type="button" className="desk-plain" aria-pressed={!!one.notes} onClick={() => set({ notes: one.notes ?? [], of: undefined })}>I choose them</button><button type="button" className="desk-plain" aria-pressed={!one.notes} onClick={() => set({ notes: undefined, of: one.of ?? {} })}>All that fit</button></div>
              {one.notes ? <Chosen notes={one.notes.filter(title)} title={(slug) => title(slug)!} all={garden.notes} put={(notes) => set({ notes })} /> : (
                <>
                  <div className="room-line">{rule(one, set, 'kind', 'Kind', kinds)}{rule(one, set, 'topic', 'Topic', garden.topics)}</div>
                  <div className="room-line">{rule(one, set, 'stage', 'Phase', stages)}{rule(one, set, 'stamp', 'Stamp', stamps.map(({ id, words }) => ({ id, name: words })))}</div>
                </>
              )}
              <label className="room-label project-word">At most<input value={one.most ?? ''} inputMode="numeric" maxLength={3} placeholder="All" onChange={(event) => set({ most: Number(event.target.value.replace(/\D/g, '')) || undefined })} /></label>
            </fieldset>
          )}
        </>}
      />
      <Wrong wrong={wrong} />
    </Dialog>
  );
}
function Chosen({ notes, title, all, put }: { notes: string[]; title: (slug: string) => string; all: Garden['notes']; put: (notes: string[]) => void }) {
  const { list, handle } = useReorder(notes.length, (from, to) => put(notes.toSpliced(from, 1).toSpliced(to, 0, notes[from])));
  return (
    <>
      <ol ref={list} className="room-stops chosen-notes">{notes.map((slug, i) => <li key={slug} className="room-card"><h2>{notes.length > 1 && <Handle name={title(slug)} at={i} of={notes.length} {...handle(i)} />}<span className="card-row" dir="auto">{title(slug)}</span><button type="button" className="room-off" aria-label={`Take ${title(slug)} out`} onClick={() => put(notes.toSpliced(i, 1))}>×</button></h2></li>)}</ol>
      <label className="room-label">Add a note<select value="" onChange={(event) => { if (event.target.value) put([...notes, event.target.value]); }}><option value="">Choose…</option>{all.filter(({ slug }) => !notes.includes(slug)).map(({ slug, title: name }) => <option key={slug} value={slug}>{name}</option>)}</select></label>
    </>
  );
}

/** The kinds of notes, and the topics. */
export function KindsForm({ room, garden, was, change, wrong, onClose }: GardenForms) {
  const of = (key: 'kind' | 'topic', id: string) => garden.notes.filter((note) => fits(note, { [key]: id })).length;
  return (
    <Dialog name="Kinds and topics" onClose={onClose}>
      <h3 className="room-heading">Kinds of notes</h3>
      <Things<Kind>
        all={room.kinds} put={(kinds) => change({ kinds })} name={({ name }) => name} add="Add a kind" remove="Delete the kind"
        row={(one) => <><span dir="auto">{one.name || 'No name yet'}</span><small>{count(of('kind', one.id), 'note', 'notes')}</small></>}
        make={() => ({ id: newId(room.kinds.map(({ id }) => id), '', 'kind'), name: '', many: '' })}
        only={({ id }) => (of('kind', id) ? 'Notes are of this kind. Give them another first.' : room.kinds.length < 2 ? 'The Garden needs at least one.' : null)}
        form={(one, set) => <>
          <div className="room-line">
            <label className="room-label">Name<input value={one.name} dir="auto" maxLength={24} autoFocus={!one.name} onChange={(event) => { const name = event.target.value; set({ name, ...renamed(one, name, room.kinds, was.kinds, of('kind', one.id) > 0, 'kind'), ...((!one.many || one.many === one.name + 's') && { many: name && name + 's' }) }); }} /></label>
            <label className="room-label">Several of them<input value={one.many} dir="auto" maxLength={24} onChange={(event) => set({ many: event.target.value })} /></label>
          </div>
          <label className="room-label">What they are (said when they are chosen)<input value={one.words ?? ''} dir="auto" maxLength={120} onChange={(event) => set({ words: event.target.value || undefined })} /></label>
        </>}
      />
      <h3 className="room-heading">Topics</h3>
      <p className="desk-hint">Each has a page of its own, as soon as a note is about it.</p>
      <Things<Topic>
        all={room.topics} put={(topics) => change({ topics })} name={({ name }) => name} add="Add a topic" remove="Delete the topic"
        row={(one) => <><span dir="auto">{one.name || 'No name yet'}</span><small>{count(of('topic', one.id), 'note', 'notes')}</small></>}
        make={() => ({ id: newId(room.topics.map(({ id }) => id), '', 'topic'), name: '' })}
        only={({ id }) => (of('topic', id) ? 'Notes are about it. Take it off them first.' : null)}
        form={(one, set) => <>
          <label className="room-label">Name<input value={one.name} dir="auto" maxLength={40} autoFocus={!one.name} onChange={(event) => { const name = event.target.value.replace(/[,[\]]/g, ''), id = topicSlug(name); set({ name, ...(!of('topic', one.id) && !was.topics.some((other) => other.id === one.id) && id && !room.topics.some((other) => other !== one && other.id === id) && { id }) }); }} /></label>
          <label className="room-label">What its page says under the name<textarea rows={2} value={one.words ?? ''} dir="auto" onChange={(event) => set({ words: event.target.value.replace(/\n/g, ' ') || undefined })} /></label>
        </>}
      />
      <Wrong wrong={wrong} />
    </Dialog>
  );
}

/** The page at /now. It is written anew now and then: what was there before is kept, and can still be read. */
export function NowForm({ room, change, wrong, onClose }: GardenForms) {
  const { now } = room, letters = lettersOf(now), [last, ...before] = letters, day = today();
  const setNow = (next: Partial<GardenRoom['now']>) => change({ now: { ...now, ...next } });
  const put = (next: Letter[]) => setNow({ letters: next.length ? next : undefined }), set = (letter: Letter, next: Partial<Letter>) => put(letters.map((one) => (one === letter ? { ...one, ...next } : one)));
  const write = (letter: Letter, label: string) => (
    <>
      <Words label={label} page hint="What would you tell a friend you haven’t seen in a year?" value={letter.text} change={(text) => set(letter, { text })} />
      <div className="room-line">
        <label className="room-label">Written on<input type="date" value={letter.date} max={day} onChange={(event) => { if (event.target.value && !letters.some((one) => one !== letter && one.date === event.target.value)) set(letter, { date: event.target.value }); }} /></label>
        <button type="button" className="desk-plain is-danger" onClick={() => put(letters.filter((one) => one !== letter))}>Delete this one</button>
      </div>
    </>
  );
  return (
    <Dialog name="The Now page" onClose={onClose}>
      {last ? <>
        <p className="desk-hint">At <a href="/now" target="_blank" rel="noopener">/now</a>, and linked from the Now card, whose lines stand beside it. A few honest paragraphs are enough.</p>
        <section className="room-card">
          {write(last, 'What you’re doing now')}
          <div className="room-line">
            <label className="room-label">Where you are<input value={now.place ?? ''} dir="auto" maxLength={60} onChange={(event) => setNow({ place: event.target.value || undefined })} /></label>
            <label className="room-label">What this page is, in a line<input value={now.about ?? ''} dir="auto" maxLength={140} onChange={(event) => setNow({ about: event.target.value || undefined })} /></label>
          </div>
        </section>
        <div className="room-line">
          <button type="button" className="desk-plain" disabled={last.date >= day} onClick={() => put([{ date: day, text: last.text }, ...letters])}>Things have changed: write a new one</button>
          <span className="desk-hint">{last.date >= day ? 'This one is from today, so change it as you like.' : 'It starts as a copy of this one, which is then kept under “Before this”.'}</span>
        </div>
        {before.length > 0 && <h3 className="room-heading">Before this</h3>}
        {before.map((letter) => <details key={letter.date} className="room-card note-more"><summary>{longDate(letter.date)}</summary>{write(letter, 'What it said')}</details>)}
      </> : <>
        <p className="desk-hint">A page of its own at /now: what you’re doing these days, with its date. It isn’t there until you begin it.</p>
        <button type="button" className="desk-plain" onClick={() => put([{ date: day, text: '' }])}>Begin the page</button>
      </>}
      <Wrong wrong={wrong} />
    </Dialog>
  );
}

const SMALL: [keyof SmallWords, string][] = [['sure', 'Over how sure I am'], ['inside', 'Over its headings'], ['grown', 'Over how it has grown'], ['stages', 'Over the phases'], ['links', 'Over the notes that link to it'], ['rooted', 'Under that'], ['alone', 'If none does'], ['empty', 'If nothing fits a filter'], ['drawing', 'On a sketch, until there is a drawing'], ['water', 'At the watering can under a note (empty: no can)'], ['watered', 'When its plant flowers']];
const ICONS: [keyof typeof USUAL_ICONS, string][] = [['grown', 'The icon at how it has grown'], ['stages', 'At the phases'], ['links', 'At the notes that link to it']];
/** The page's own words, and the Now card. */
export function GardenPage({ room, shelves, change, wrong, onClose }: GardenForms & { shelves: LibraryRoom['shelves'] }) {
  const { now } = room, setNow = (next: Partial<GardenRoom['now']>) => change({ now: { ...now, updated: today(), ...next } });
  const { list, handle } = useReorder(now.items.length, (from, to) => setNow({ items: now.items.toSpliced(from, 1).toSpliced(to, 0, now.items[from]) }));
  const item = (i: number, next: Partial<(typeof now.items)[number]>) => setNow({ items: now.items.map((one, at) => (at === i ? { ...one, ...next } : one)) });
  return (
    <Dialog name="The page itself" onClose={onClose}>
      <section className="room-card">
        <label className="room-label">Over the title, if anything<input value={room.eyebrow} dir="auto" maxLength={60} onChange={(event) => change({ eyebrow: event.target.value })} /></label>
        <label className="room-label">The title<input value={room.title} dir="auto" maxLength={40} onChange={(event) => change({ title: event.target.value })} /></label>
        <label className="room-label">What it is<textarea rows={3} value={room.lead} dir="auto" onChange={(event) => change({ lead: event.target.value.replace(/\n/g, ' ') })} /></label>
      </section>
      <section>
        <h3 className="room-heading">The Now card</h3>
        <p className="desk-hint">What you’re doing these days. A change here is dated today.</p>
        <ol ref={list} className="room-stops now-rows">{now.items.map((one, i) => <li key={i} className="room-card"><h2>{now.items.length > 1 && <Handle name={one.label || 'this line'} at={i} of={now.items.length} {...handle(i)} />}<span className="now-row"><input value={one.label} dir="auto" maxLength={24} aria-label={`Line ${i + 1}, before it`} placeholder="Building" onChange={(event) => item(i, { label: event.target.value })} /><input value={one.text} dir="auto" aria-label={`Line ${i + 1}`} placeholder="What it is" onChange={(event) => item(i, { text: event.target.value })} /></span><button type="button" className="room-off" aria-label={`Take out ${one.label || 'the line'}`} onClick={() => setNow({ items: now.items.toSpliced(i, 1) })}>×</button></h2></li>)}</ol>
        <div className="room-line now-end">
          <button type="button" className="desk-plain" onClick={() => setNow({ items: [...now.items, { label: '', text: '' }] })}>Add a line</button>
          <label className="room-label">Books from the shelf<select value={now.reading} onChange={(event) => setNow({ reading: event.target.value })}><option value="">None</option>{shelves.map(({ id, button }) => <option key={id} value={id}>{button}</option>)}</select></label>
        </div>
      </section>
      <details className="room-card note-more">
        <summary>The small words and icons around a note</summary>
        <div className="room-form">{SMALL.map(([key, label]) => <label key={key} className="room-label">{label}<input value={room.words[key] ?? WATER_WORDS[key as keyof typeof WATER_WORDS]} dir="auto" onChange={(event) => change({ words: { ...room.words, [key]: event.target.value } })} /></label>)}</div>
        <div className="room-form">{ICONS.map(([key, label]) => (
          <div key={key} className="room-label">{label}<IconChoice label={label} icon={room.icons?.[key]} usual={USUAL_ICONS[key] || undefined} change={(icon) => { const icons = { ...room.icons, [key]: icon }; change({ icons: Object.values(icons).some((one) => one !== undefined) ? icons : undefined }); }} /></div>
        ))}</div>
      </details>
      <Wrong wrong={wrong} />
    </Dialog>
  );
}
