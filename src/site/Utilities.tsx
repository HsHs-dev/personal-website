import { rooms } from '../content/house';
import tokens from '../../docs/design/tokens.json';
import type { CSSProperties } from 'react';

export function Accessibility() {
  return (
    <article className="reading-column prose">
      <p className="eyebrow">A note on access</p>
      <h1 tabIndex={-1}>Accessibility</h1>
      <p className="lead">The site is built around plain links, readable text, and a layout that works with a keyboard or touch.</p>
      <section><h2>Getting around</h2><p>Use the navigation links to go directly to a room. Tab moves between links and controls; Enter follows the selected link.</p></section>
      <section><h2>Appearance and motion</h2><p>Use the theme control in the header to switch between light and dark. The first visit follows your device’s color preference. The site has no animated scenes or sound.</p></section>
      <section><h2>Feedback</h2><p>If you find an access issue, <a href="/contact">please let me know</a>.</p></section>
    </article>
  );
}

export function Colophon() {
  const colors = Object.entries(tokens.colors).filter(([name]) => ['vellum', 'linen', 'ink', 'spruce', 'honey', 'copper', 'ocean', 'foam', 'seaglass'].includes(name));
  return (
    <article className="reading-column prose">
      <p className="eyebrow">Colophon</p>
      <h1 tabIndex={-1}>A few things behind the site</h1>
      <p className="lead">A small set of materials, used consistently across the rooms.</p>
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
        <p>The H-shaped threshold mark is used in the browser icon and site name. Content stays in a narrow reading column, with spacing based on 8-pixel steps.</p>
        <p><a href="/brand/threshold.svg" download>Download the vector mark</a></p>
      </section>
      <section><h2>Made with</h2><p>React and TypeScript. Project and room illustrations are drawn in code. Book cover images are served locally.</p></section>
      <p><a href="/accessibility">Accessibility information</a></p>
    </article>
  );
}

export function Missing() {
  return (
    <article className="reading-column prose">
      <p className="eyebrow">404</p>
      <h1 tabIndex={-1}>Page not found</h1>
      <p className="lead">That page isn’t here. You can choose a room instead.</p>
      <ul>{rooms.map((room) => <li key={room.id}><a href={'/' + room.id}>{room.name}</a></li>)}</ul>
    </article>
  );
}
