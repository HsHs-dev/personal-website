export { Colophon } from './colophon/Colophon';
import { rooms } from '../content/house';

export function Accessibility() {
  return (
    <article className="page-column prose">
      <h1 tabIndex={-1}>Accessibility</h1>
      <p className="lead">The site is built around plain links, readable text, and a layout that works with a keyboard or touch.</p>
      <section><h2>Getting around</h2><p>There is no navigation bar: the doors in the hall lead into the rooms, and each door’s name is an ordinary link, so every room can be reached without the 3D scene. In every room a small door in the top right corner leads back to the hall. Tab moves between links and controls; Enter follows the selected link.</p></section>
      <section><h2>Day and night</h2><p>The site follows your system’s light or dark setting until you choose. The pull chain on the lamp on the hall’s right-hand wall, and the chain beside each room’s little door, are buttons: a click, Enter or Space switches the whole site between day and night (or draw the chain down by hand), and the site remembers the choice. Every room has a night version with the same text and contrast.</p></section>
      <section><h2>Motion</h2><p>The doors on the home page animate when opened; if your device asks for reduced motion, they open without the animation, and the other small animations are left out too. The About page walks its path one step per scroll, swipe or arrow key, and the year tabs jump to any point; with reduced motion it is one finished page that scrolls normally. The Library shows one book at a time: the arrow keys step through them, and its Index lists every book.</p></section>
      <section><h2>Sound</h2><p>The site plays a few quiet sounds: a soft key press on the corner keys and the little doors, a switch on the sound button and on the lamp’s chain, the doors as they open, and on the home page an afternoon outside the window (a small breeze, a bird now and then). Nothing plays until you first click or press a key. The round speaker button in the bottom right corner mutes everything, and the site remembers that choice. No information is ever given only by sound.</p></section>
      <section><h2>Feedback</h2><p>If you find an access issue, <a href="/contact">please let me know</a>.</p></section>
    </article>
  );
}

export function Missing() {
  return (
    <article className="page-column prose">
      <h1 tabIndex={-1}>Page not found</h1>
      <p className="lead">That page isn’t here. You can choose a room instead.</p>
      <ul>{rooms.map((room) => <li key={room.id}><a href={'/' + room.id}>{room.name}</a></li>)}</ul>
    </article>
  );
}
