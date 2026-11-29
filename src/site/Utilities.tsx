import { rooms } from '../content/house';
import { Hero } from './shared';

export function Accessibility({preferences}: {preferences: () => void}) {
  return <><Hero title="Accessibility">
    <button className="dp-button primary" onClick={preferences}>Open preferences</button></Hero>
    <article className="dp-prose dp-utility-prose"><h2>Getting around</h2>
    <p>The Rooms menu links directly to every room. Use Tab to move, Enter to follow a link, and Escape to close Preferences or cancel a door while it opens.</p>
    <h2>Motion and sound</h2><p>The entrance respects your device’s reduced-motion setting. You can also reduce motion or pause scenery in Preferences. Sound starts off.</p>
    <h2>Reading</h2><p>Switch the Library from shelf to list, or choose paper in Preferences for Garden notes.</p>
    <a href="/contact">Send accessibility feedback</a></article></>;
}

export function Missing() {
  return <><Hero eyebrow="404" title="Page not found">
    <a className="dp-button primary" href="/">Back to the doors</a></Hero>
    <nav aria-label="Find a room" className="dp-actions">{rooms.map(r =>
      <a key={r.id} href={'/' + r.id}>{r.name}</a>)}</nav></>;
}
