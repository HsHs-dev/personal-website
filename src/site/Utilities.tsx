export { Colophon } from './colophon/Colophon';

export function Accessibility() {
  return (
    <article className="page-column prose">
      <h1 tabIndex={-1}>Accessibility</h1>
      <p className="lead">The site is built around plain links, readable text, and a layout that works with a keyboard or touch.</p>
      <section><h2>Getting around</h2><p>There is no navigation bar: the doors in the hall lead into the rooms, and each door’s name is an ordinary link, so every room can be reached without the 3D scene. If all of it is too much, the red button left of the doors keeps only a simple version of the site, in plain text, until you rebuild it. In every room a small door in the top right corner leads back to the hall. Tab moves between links and controls; Enter follows the selected link.</p></section>
      <section><h2>Day and night</h2><p>The site follows your system’s light or dark setting until you choose. The pull chain on the lamp on the hall’s right-hand wall, and the chain beside each room’s little door, are buttons: a click, Enter or Space switches the whole site between day and night (or draw the chain down by hand), and the site remembers the choice. Every room has a night version with the same text and contrast.</p></section>
      <section><h2>Motion</h2><p>The doors on the home page animate when opened; if your device asks for reduced motion, they open without the animation, and the other small animations are left out too. The screen in the hall’s wall never flashes, and with reduced motion it holds one still picture. The About page walks its path one step per scroll, swipe or arrow key, and the year tabs jump to any point; with reduced motion it is one finished page that scrolls normally. The Library shows one book at a time: the arrow keys step through them, Enter opens the page of the one that is out, and its Index lists every book.</p></section>
      <section><h2>Sound</h2><p>The site plays a few quiet sounds: a soft key press on the corner keys and the little doors, a switch on the sound button and on the lamp’s chain, the doors as they open, on the home page an afternoon outside the window (a small breeze, a bird now and then; at night a cricket, and an owl far off), and in the garden a few low, very quiet notes, like still water. Nothing plays until you first click or press a key, and until then the speaker button shows the sound as off. The round speaker button in the bottom right corner mutes everything, and the site remembers that choice. No information is ever given only by sound.</p></section>
      <section><h2>Drawings and games</h2><p>In the guest book, text, stickers and shapes can be placed, moved and resized from the keyboard; drawing by hand needs a mouse, a pen or a finger. The working drawings on the Work pages are ordinary buttons and links, and say in words what they show. My CV is a real page as well as a PDF, and the page is the better one for a screen reader.</p></section>
      <section><h2>How I check</h2><p>I aim for WCAG 2.2, level AA. Every kind of page is tested against it with axe, by day and by night, on a wide screen and a narrow one, and walked through with the Tab key alone. A machine only finds some of the problems, so if you meet one, I’d like to know.</p></section>
      <section><h2>Feedback</h2><p>If you find an access issue, <a href="/contact">please let me know</a>.</p></section>
    </article>
  );
}

