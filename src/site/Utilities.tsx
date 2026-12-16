import { rooms } from '../content/house';
import tokens from '../../docs/design/tokens.json';
import type { CSSProperties } from 'react';

export function Accessibility() {
  return (
    <article className="page-column prose">
      <h1 tabIndex={-1}>Accessibility</h1>
      <p className="lead">The site is built around plain links, readable text, and a layout that works with a keyboard or touch.</p>
      <section><h2>Getting around</h2><p>Use the navigation links to go directly to a room. On the home page, each door’s name is an ordinary link, so the rooms can be reached without the 3D scene. Tab moves between links and controls; Enter follows the selected link.</p></section>
      <section><h2>Appearance and motion</h2><p>Use the theme control in the header to switch between light and dark. The first visit follows your device’s color preference. The doors on the home page animate when opened; if your device asks for reduced motion, they open without the animation. The site has no sound.</p></section>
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
        <p>The site uses the platform’s system sans-serif stack, with native font fallbacks for Arabic and other writing systems. Headings and body text share the same family; size and weight provide the hierarchy.</p>
      </section>
      <section>
        <h2>Mark and layout</h2>
        <p>The mark is a pixel-art portrait of Hassan, used in the header, the browser icon and the link preview. Every page shares one reading column, with spacing based on 8-pixel steps.</p>
        <p><a href="/brand/mark.svg" download>Download the mark (SVG)</a></p>
      </section>
      <section><h2>Made with</h2><p>React and TypeScript, built with Vite and hosted on Cloudflare Pages. The doors are drawn with Three.js; the desk illustration is SVG written by hand. Book covers are served locally.</p></section>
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
