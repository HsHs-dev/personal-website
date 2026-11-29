import { navigate } from './useRoute';
import { entries, rooms } from '../content/house';
import { Hero } from './shared';

export function Search({params}: {params: URLSearchParams}) {
  const q = params.get('q')?.trim() || '';
  const type = params.get('type') || 'All';
  const found = entries.filter(e => (type === 'All' || e.type === type) &&
    (e.title + ' ' + e.description).toLowerCase().includes(q.toLowerCase()));
  return <><Hero eyebrow="The house index" title="Find something in the house."/>
    <section className="dp-search"><form action="/search" method="get" onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const query = new URLSearchParams();
        for (const key of ['q', 'type']) {
          const value = String(data.get(key) || '').trim();
          if (value && !(key === 'type' && value === 'All')) query.set(key, value);
        }
        navigate(query.size ? '/search?' + query : '/search');
      }}>
      <label htmlFor="query">Search the house</label><div><input id="query" type="search" name="q" defaultValue={q}/>
      <button className="dp-button primary">Search</button></div>
      <label htmlFor="kind">Look in</label><select name="type" id="kind" defaultValue={type}>
      {['All', ...new Set(entries.map(e => e.type))].map(t => <option key={t}>{t}</option>)}</select></form>
      <p role="status">{found.length} results{q && ' for “' + q + '”'}</p>
      {found.map(e => <article className="dp-result" key={e.path}><p className="dp-eyebrow">{e.type}</p>
        <h2><a href={e.path}>{e.title}</a></h2><p>{e.description}</p></article>)}
      {!found.length && <a href="/search">Clear search and show all pages</a>}</section></>;
}

export function Accessibility({preferences}: {preferences: () => void}) {
  return <><Hero eyebrow="Accessibility" title="Make yourself comfortable.">
    <button className="dp-button primary" onClick={preferences}>Open preferences</button></Hero>
    <article className="dp-prose dp-utility-prose"><h2>Getting around</h2>
    <p>The Rooms menu links directly to every room. Use Tab to move, Enter to follow a link, and Escape to close Preferences or cancel a door while it opens.</p>
    <h2>Motion and sound</h2><p>The entrance respects your device’s reduced-motion setting. You can also reduce motion or pause scenery in Preferences. Sound starts off.</p>
    <h2>Reading</h2><p>Switch the Library from shelf to list, or choose paper in Preferences for Garden notes.</p>
    <a href="/contact">Send accessibility feedback</a></article></>;
}

export function Colophon() {
  return <><Hero eyebrow="Colophon" title="How this home was made."/><article className="dp-prose dp-utility-prose">
    <h2>The rooms</h2><p>The entrance uses Three.js. The room illustrations are original SVG drawings, and the book covers are built from type and CSS.</p>
    <h2>The lettering</h2><p>Fraunces and Instrument Sans set the house sign and navigation. Shantell Sans marks the notebook, IBM Plex the desk, Literata the reading loft, and Bricolage Grotesque the Garden. The door lettering uses Caveat. These fonts are self-hosted under the SIL Open Font License.</p>
    <h2>Field recordings</h2><p>Optional ambience uses three CC0 recordings from Freesound.</p>
    <ul><li><a href="https://freesound.org/people/moreliketrees/sounds/858679/">Wind in trees by moreliketrees</a></li>
    <li><a href="https://freesound.org/people/ceich93/sounds/263864/">Indoor fireplace by ceich93</a></li>
    <li><a href="https://freesound.org/people/SamuelGremaud/sounds/437063/">Stream by SamuelGremaud</a></li></ul>
    <h2>Your visit</h2><p>Your appearance and reading preferences are stored in this browser. Contact links open your email app.</p></article></>;
}

export function Missing() {
  return <><Hero eyebrow="404 / A wrong turn" title="This door doesn’t lead anywhere yet.">
    <a className="dp-button primary" href="/">Back to the doors</a></Hero>
    <nav aria-label="Find a room" className="dp-actions">{rooms.map(r =>
      <a key={r.id} href={'/' + r.id}>{r.name}</a>)}</nav></>;
}
