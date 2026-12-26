import { ON_DESK, type Desk, type OnDesk } from '../../content/hallModel';
import { Things } from './GardenForms';

type Row = Desk['inside']['rows'][number];
const all = Object.keys(ON_DESK) as OnDesk[];

/** What is on my desk, at /uses: which of the drawn things stand there, and my words about each; and what runs in the laptop. */
export function DeskForm({ desk, change }: { desk: Desk; change: (next: Partial<Desk>) => void }) {
  const { title, words, note, things, inside } = desk, away = all.filter((id) => !things.some((thing) => thing.id === id));
  return (
    <section className="room-card">
      <h2 className="room-heading">My desk</h2>
      <p className="desk-hint">At <a href="/uses" target="_blank" rel="noopener">/uses</a>, and linked from About, the Now page and the colophon. Take a thing off the desk and it leaves the drawing too; you can put it back later.</p>
      <label className="room-label">The desk’s title<input value={title} dir="auto" maxLength={60} onChange={(event) => change({ title: event.target.value })} /></label>
      <label className="room-label">Under the desk’s title<input value={words} dir="auto" maxLength={200} onChange={(event) => change({ words: event.target.value })} /></label>
      <label className="room-label">On the sticky note (three short lines)<textarea rows={3} value={note.join('\n')} dir="auto" onChange={(event) => change({ note: event.target.value.split('\n').slice(0, 3) })} /></label>
      <Things<Desk['things'][number]>
        all={things} put={(next) => change({ things: next })} name={({ name }) => name} add={away.length ? 'Put back: ' + ON_DESK[away[0]].toLowerCase() : ''} remove="Take it off the desk"
        row={({ id, name, text }) => <><span dir="auto">{name || ON_DESK[id]}</span><small dir="auto">{text}</small></>}
        make={() => ({ id: away[0], name: ON_DESK[away[0]].replace(/^The (.)/, (_, letter: string) => letter.toUpperCase()), text: '' })}
        only={() => (things.length < 2 ? 'A desk with nothing on it has nothing to say.' : null)}
        form={(thing, set) => (
          <>
            <label className="room-label">What it is<input value={thing.name} dir="auto" maxLength={40} onChange={(event) => set({ name: event.target.value })} /></label>
            <label className="room-label">About it<textarea rows={3} value={thing.text} dir="auto" maxLength={240} onChange={(event) => set({ text: event.target.value })} /></label>
          </>
        )}
      />
      <label className="room-label">Over the list of what can’t be drawn<input value={inside.title} dir="auto" maxLength={60} onChange={(event) => change({ inside: { ...inside, title: event.target.value } })} /></label>
      <Things<Row>
        all={inside.rows} put={(rows) => change({ inside: { ...inside, rows } })} name={({ label }) => label} add="Add a line" remove="Delete the line"
        row={({ label, text }) => <><span dir="auto">{label || 'A new line'}</span><small dir="auto">{text}</small></>} make={() => ({ label: '', text: '' })} only={() => null}
        form={(row, set) => (
          <div className="room-line">
            <label className="room-label">What<input value={row.label} dir="auto" maxLength={40} placeholder="Editor" onChange={(event) => set({ label: event.target.value })} /></label>
            <label className="room-label">Which<input value={row.text} dir="auto" maxLength={160} placeholder="Neovim" onChange={(event) => set({ text: event.target.value })} /></label>
          </div>
        )}
      />
    </section>
  );
}
