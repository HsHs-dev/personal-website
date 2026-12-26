import { LAYERS, type Apart } from '../../content/hallModel';
import { Things } from './GardenForms';

/** The hall taken apart, at /apart: my words about each of its layers, and the order they are told in. (The layers themselves are the hall's.) */
export function ApartForm({ apart, change }: { apart: Apart; change: (next: Partial<Apart>) => void }) {
  return (
    <section className="room-card">
      <h2 className="room-heading">The hall, taken apart</h2>
      <p className="desk-hint">At <a href="/apart" target="_blank" rel="noopener">/apart</a>, behind the lever on the colophon. What a layer is stays as it is; what you call it and say about it is yours.</p>
      <label className="room-label">Its title<input value={apart.title} dir="auto" maxLength={60} onChange={(event) => change({ title: event.target.value })} /></label>
      <label className="room-label">Under its title<input value={apart.words} dir="auto" maxLength={120} onChange={(event) => change({ words: event.target.value })} /></label>
      <Things<Apart['layers'][number]>
        all={apart.layers} put={(layers) => change({ layers })} name={({ name }) => name} add="" remove="Delete the layer"
        row={({ id, name, text }) => <><span dir="auto">{name || LAYERS[id]}</span><small dir="auto">{text}</small></>}
        make={() => apart.layers[0]} only={() => 'The hall is made of all eight: each is told about.'}
        form={(layer, set) => (
          <>
            <label className="room-label">What you call it<input value={layer.name} dir="auto" maxLength={24} onChange={(event) => set({ name: event.target.value })} /></label>
            <label className="room-label">About this layer<textarea rows={5} value={layer.text} dir="auto" maxLength={320} onChange={(event) => set({ text: event.target.value })} /></label>
            <label className="room-label">A small fact under it (may be empty)<input value={layer.fact} dir="auto" maxLength={160} onChange={(event) => set({ fact: event.target.value })} /></label>
          </>
        )}
      />
    </section>
  );
}
