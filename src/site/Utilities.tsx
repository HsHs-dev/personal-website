import { rooms } from '../content/house';
import tokens from '../../docs/design/tokens.json';
import type { CSSProperties } from 'react';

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

export function Colophon() {
  const colors = Object.entries(tokens.colors).filter(([name]) => ['vellum', 'linen', 'ink', 'spruce', 'honey', 'copper', 'ocean', 'foam', 'seaglass'].includes(name));
  return (
    <article className="page-column prose">
      <h1 tabIndex={-1}>Colophon</h1>
      <p className="lead">The colors, type, and tools behind this site.</p>
      <section>
        <h2>Colors</h2>
        <div className="swatches">{colors.map(([name, value]) => <div className="swatch" key={name}>
          <span style={{ backgroundColor: value, '--swatch': value } as CSSProperties} />
          <strong>{name}</strong><code>{value}</code>
        </div>)}</div>
      </section>
      <section>
        <h2>Type</h2>
        <p>Reading pages use the platform’s system sans-serif stack, with native font fallbacks for Arabic and other writing systems. Each room on the home page signs its name in its own typeface: <a href="https://fonts.google.com/specimen/Lilita+One">Lilita One</a> for About, <a href="https://fonts.google.com/specimen/Barlow+Condensed">Barlow Condensed</a> for Work, <a href="https://fonts.google.com/specimen/Cormorant+Garamond">Cormorant Garamond</a> for the Library and <a href="https://fonts.google.com/specimen/Fraunces">Fraunces</a> for the Garden. The hall’s small print uses <a href="https://fonts.google.com/specimen/Bricolage+Grotesque">Bricolage Grotesque</a>, and the chalk on the floor is <a href="https://fonts.google.com/specimen/Sriracha">Sriracha</a>. The About room is handwritten in <a href="https://fonts.google.com/specimen/Caveat">Caveat</a>, with Arabic in <a href="https://fonts.google.com/specimen/Aref+Ruqaa">Aref Ruqaa</a>. All are open-source fonts under the SIL Open Font License, served from this site.</p>
      </section>
      <section>
        <h2>Mark and layout</h2>
        <p>The mark is a pixel-art portrait of Hassan, used in the corner key, the browser icon and the link preview. The clock on the hall’s side wall always shows the time in Riyadh, where Hassan is. Every page shares one reading column, with spacing based on 8-pixel steps.</p>
        <p><a href="/brand/mark.svg" download>Download the mark (SVG)</a></p>
      </section>
      <section><h2>Made with</h2><p>React and TypeScript, built with Vite and hosted on Cloudflare Pages. The doors, the wall and the afternoon light are drawn with <a href="https://threejs.org/">Three.js</a>. Motion uses <a href="https://gsap.com/">GSAP</a>, sound plays through <a href="https://howlerjs.com/">Howler</a>, and confetti comes from <a href="https://github.com/catdad/canvas-confetti">canvas-confetti</a>. The rug and the ink path in the About room are SVG written by hand. Book covers are served locally.</p></section>
      <section>
        <h2>Sounds and art</h2>
        <p>Every sound is a free recording, trimmed and mixed for this site:</p>
        <ul>
          <li>Keys, switches and the game pad: <a href="https://buttons.joshwcomeau.com/">Button Sounds</a> by Josh W. Comeau (MIT), recordings of real keyboards, footswitches and game controllers.</li>
          <li>Door handles, hinges and creaks, and the rug: <a href="https://kenney.nl/assets/rpg-audio">RPG Audio</a> by Kenney (CC0).</li>
          <li>The breeze and the whoosh: “Wind in the Trees” by Joseph Sardin, <a href="https://bigsoundbank.com/forest-wind-in-the-trees-s0904.html">BigSoundBank</a> (CC0).</li>
          <li>Birds: common chaffinch by radoslawpuchalka (<a href="https://www.inaturalist.org/observations/72679719">iNaturalist</a>), Eurasian blackbird by kpmcfarland (<a href="https://www.inaturalist.org/observations/28407810">iNaturalist</a>) and European robin by lindanorbury (<a href="https://www.inaturalist.org/observations/210033902">iNaturalist</a>), all CC0.</li>
          <li>The hall clock’s tick, when you take it down: “Tic tac mechanical alarm clock #4” by Joseph Sardin, BigSoundBank (CC0).</li>
          <li>The About room’s pen: “Pencil #1” and “Pencil #4” by Joseph Sardin, <a href="https://bigsoundbank.com/pencil-s0221.html">BigSoundBank</a> (CC0). The eraser when you walk back: “pencil_erase” by damsur on <a href="https://freesound.org/s/443241/">Freesound</a>, from the <a href="https://opengameart.org/node/132692">Pencil Sounds</a> pack on OpenGameArt (CC0).</li>
          <li>The far-off chorus: dawn chorus at Bryce Canyon National Park, <a href="https://www.nps.gov/subjects/sound/sounds-dawnchorus_bryce.htm">NPS Sound Gallery</a> (public domain).</li>
          <li>The keepsakes along the About path: drawings from <a href="https://openmoji.org/">OpenMoji</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>), recoloured in ink blue with a hand-drawn wobble; the changed files are shared under the same licence.</li>
          <li>The trophy: “Trophy” from Microsoft’s <a href="https://github.com/microsoft/fluentui-emoji">Fluent Emoji</a> (MIT licence).</li>
        </ul>
      </section>
      <p><a href="/accessibility">Accessibility information</a></p>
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
