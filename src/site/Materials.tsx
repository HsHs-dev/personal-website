import roomsPalette from '../../docs/design-system/palette.json';
import tokens from '../../docs/design/tokens.json';
import { Instrument } from './HouseHeader';

export function Materials() {
  return (
    <article className="materials">
      <h1 tabIndex={-1}>Colophon</h1>
      <figure className="brand-proof">
        <img
          src="/brand/link-card.png"
          width="1200"
          height="630"
          alt="Hassan’s Digital Space wordmark and a print of the four doors"
        />
      </figure>
      <section>
        <h2>The room key</h2>
        <p>
          A doorway cut into the bow of a key. The small brass key on spruce is the favicon; the
          two-line wordmark sits beside it in the header.
        </p>
        <a href="/brand/room-key.svg" download>
          Download the vector mark
        </a>
      </section>
      <section>
        <h2>Paint box</h2>
        <div className="paint-box">
          {Object.entries(tokens.colors).map(([name, hex]) => (
            <div key={name}>
              <i style={{ backgroundColor: hex }} />
              <strong>{name}</strong>
              <code>{hex}</code>
            </div>
          ))}
        </div>
        <p>
          Day uses spruce ink on vellum. At night, sea glass and foam sit on ocean blue. Honey marks
          active controls.
        </p>
        <details className="room-paints">
          <summary>Room pigments and reading surfaces</summary>
          <div className="paint-box">
            {Object.entries(roomsPalette.colors).map(([name, c]) => (
              <div key={name}>
                <i style={{ backgroundColor: c.hex }} />
                <strong>{name}</strong>
                <code>{c.hex}</code>
              </div>
            ))}
          </div>
        </details>
      </section>
      <section>
        <h2>Type cabinet</h2>
        {tokens.type.map(([name, role, face]) => (
          <div className="type-row" key={name}>
            <span style={{ fontFamily: face }}>{name}</span>
            <small>{role}</small>
          </div>
        ))}
        <p>Fonts are self-hosted under the SIL Open Font License.</p>
      </section>
      <section>
        <h2>Objects and controls</h2>
        <div className="instrument-proof">
          {[
            'rooms',
            'day',
            'night',
            'sound',
            'mute',
            'prefs',
            'about',
            'work',
            'library',
            'garden',
            'contact',
          ].map((n) => (
            <figure key={n}>
              <Instrument name={n} />
              <figcaption>{n}</figcaption>
            </figure>
          ))}
        </div>
        <p>
          Each control has a 44 px target. Keyboard focus draws a 3 px outline with a 3 px gap.
          Raised actions compress by 2 px. The notebook turns in 320 ms and the shelf tilts toward
          the reader on focus. Reduced motion keeps both still.
        </p>
      </section>
      <section>
        <h2>Layout</h2>
        <div className="space-ruler">
          {tokens.spacing.map((s) => (
            <div key={s}>
              <i style={{ width: s }} />
              <code>{s} px</code>
            </div>
          ))}
        </div>
        <p>
          Content stops at 1200 px. Gutters grow from 16 px on small phones to 48 px on desktop.
        </p>
      </section>
      <section>
        <h2>Sound and artwork</h2>
        <p>
          The door has a short synthesized latch. Home and About are quiet. Garden mixes a low
          stream with distant birds. All audio starts off.
        </p>
        <ul>
          <li>
            <a href="https://freesound.org/people/WhisperingEarth/sounds/798842/">
              Morning Birds in a Quiet Urban Garden · WhisperingEarth
            </a>
          </li>
          <li>
            <a href="https://freesound.org/people/SamuelGremaud/sounds/437063/">
              Stream · SamuelGremaud
            </a>
          </li>
          <li>
            <a href="https://freesound.org/people/ceich93/sounds/263864/">
              Indoor fireplace · ceich93
            </a>
          </li>
        </ul>
        <p>
          The field recordings are CC0. Room illustrations and the Three.js doors are drawn in code.
          Edition covers come from{' '}
          <a href="https://openlibrary.org/dev/docs/api/covers">Open Library</a>. The pixel portrait
          belongs to <a href="https://github.com/HsHs-dev">Hassan’s GitHub profile</a>. On Home, the
          cartridge starts with two up arrows and ends in B, A.
        </p>
      </section>
    </article>
  );
}
