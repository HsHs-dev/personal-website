import type { CSSProperties, ReactNode } from 'react';
import tokens from '../../../docs/design/tokens.json';
import './colophon.css';

const link = (href: string, text: ReactNode) => <a href={href}>{text}</a>;

/** One sheet pinned to the wall: tilted a little, held by a pin or tape; it straightens when pointed at. */
function Poster({ kind, tilt, hold = 'pin', children, label }: { kind: string; tilt: number; hold?: 'pin' | 'tape'; children: ReactNode; label: string }) {
  return (
    <section className={'poster poster-' + kind} style={{ '--tilt': `${tilt}deg` } as CSSProperties} aria-label={label}>
      <span className={'poster-' + hold} aria-hidden="true" />
      {children}
    </section>
  );
}

const typefaces: [name: string, where: string, style: CSSProperties][] = [
  ['Bricolage Grotesque', 'the hall’s sign', { fontFamily: "'Bricolage Grotesque Variable', sans-serif", fontWeight: 800 }],
  ['Lilita One', 'the About door', { fontFamily: "'Lilita One', sans-serif" }],
  ['Barlow Condensed', 'the Work door', { fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 600, textTransform: 'uppercase' }],
  ['Cormorant Garamond', 'the Library', { fontFamily: "'Cormorant Garamond', serif", fontStyle: 'italic', fontWeight: 600 }],
  ['Fraunces', 'the Garden', { fontFamily: "'Fraunces Variable', serif", fontWeight: 600 }],
  ['Sriracha', 'chalk on the floor', { fontFamily: "'Sriracha', cursive" }],
  ['Caveat', 'the About room’s hand', { fontFamily: "'Caveat Variable', cursive", fontWeight: 600 }],
  ['عارف رقعة', 'Aref Ruqaa, in Arabic', { fontFamily: "'Aref Ruqaa', serif" }],
];

/**
 * The colophon, as a wall in the house: the hall's plaster, in its afternoon light (or by the lamp at
 * night), with a poster pinned up for each room in that room's own typeface and colours, saying what it
 * is made of; paint chips for the palette, a gig flyer for the sounds, a card of the typefaces, and a
 * polaroid of the architect.
 */
export function Colophon() {
  return (
    <div className="colophon">
      <header className="colophon-head">
        <p className="colophon-chalk">About this site</p>
        <h1 tabIndex={-1}>How this house was made</h1>
        <p className="colophon-lead">Everything that went into it, pinned to the wall.</p>
      </header>

      <div className="colophon-wall">
        <div className="colophon-column">
        <Poster kind="hall" tilt={-1.5} label="The hall">
          <p className="poster-kicker">Now showing</p>
          <h2>The Hall</h2>
          <p className="poster-sub">four doors, a clock, a lamp and a rug</p>
          <ul>
            <li>Doors, wall and afternoon light in {link('https://threejs.org/', 'Three.js')}: real wood and glass, the sun from a window you never see, the moon at night</li>
            <li>A schoolhouse clock on Riyadh time; take it down and it ticks</li>
            <li>A lamp whose chain switches the whole house between day and night</li>
            <li>A Sadu rug in hand-written SVG, which knows a code</li>
          </ul>
        </Poster>

        <figure className="poster poster-polaroid" style={{ '--tilt': '4deg' } as CSSProperties}>
          <span className="poster-tape" aria-hidden="true" />
          <img src="/brand/hall-face-384.webp" alt="Hassan’s pixel-art portrait" width="192" height="192" loading="lazy" />
          <figcaption>the architect<br /><span>Hassan Siddig Mahmoud, Riyadh</span></figcaption>
        </figure>

        <Poster kind="about" tilt={2.5} label="The About room">
          <h2>About</h2>
          <p className="poster-hand">the person behind the door</p>
          <p>A walk through a life on notebook paper, drawn as you scroll with {link('https://gsap.com/', 'GSAP')}. The pen and the eraser are real recordings; the keepsakes are {link('https://openmoji.org/', 'OpenMoji')} drawings, redrawn in ink.</p>
          <span className="poster-glass" aria-hidden="true" />
        </Poster>

        </div>
        <div className="colophon-column">
        <Poster kind="work" tilt={-2} hold="tape" label="The Work room">
          <p className="poster-plate">Work</p>
          <h2>Things I’ve put into the world</h2>
          <dl>
            <div><dt>Engine</dt><dd>React &amp; TypeScript</dd></div>
            <div><dt>Built with</dt><dd>{link('https://vite.dev/', 'Vite')}</dd></div>
            <div><dt>Hosted on</dt><dd>{link('https://pages.cloudflare.com/', 'Cloudflare Pages')}</dd></div>
            <div><dt>Tested with</dt><dd>{link('https://playwright.dev/', 'Playwright')}</dd></div>
            <div><dt>Source</dt><dd>{link('https://github.com/HsHs-dev/personal-website', 'on GitHub')}</dd></div>
          </dl>
        </Poster>

        <Poster kind="library" tilt={1.2} label="The Library">
          <h2>Library</h2>
          <p className="poster-sub">knowledge I am building</p>
          <p>One book at a time, after Ravi Klaassens’ {link('https://a24.raviklaassens.com/', 'A24 library')}. Books are built in CSS 3D from their covers, found through Open Library and Google Books, and resized by {link('https://sharp.pixelplumbing.com/', 'sharp')}, which also picks each spine’s colour.</p>
        </Poster>

        <Poster kind="flyer" tilt={-3} label="The sounds">
          <p className="poster-kicker">Live, every visit</p>
          <h2>The Sounds</h2>
          <ul>
            <li><strong>{link('https://buttons.joshwcomeau.com/', 'Button Sounds')}</strong> by Josh W. Comeau: keys, switches, the lamp</li>
            <li><strong>{link('https://kenney.nl/assets/rpg-audio', 'Kenney')}</strong>: doors, hinges, the rug</li>
            <li><strong>Joseph Sardin</strong>, {link('https://bigsoundbank.com/', 'BigSoundBank')}: the breeze, the pen, the clock</li>
            <li><strong>The birds</strong> of {link('https://www.inaturalist.org/', 'iNaturalist')}: radoslawpuchalka, kpmcfarland, lindanorbury</li>
            <li><strong>Dawn chorus</strong>, {link('https://www.nps.gov/subjects/sound/sounds-dawnchorus_bryce.htm', 'Bryce Canyon, NPS')}</li>
            <li><strong>The eraser</strong>, damsur on {link('https://freesound.org/s/443241/', 'Freesound')}</li>
          </ul>
          <p className="poster-small">Played through {link('https://howlerjs.com/', 'Howler')}. Free recordings (CC0, MIT, public domain), trimmed and mixed for this house.</p>
          <ul className="poster-tabs" aria-label="Take one">
            <li><a href="/accessibility">Accessibility</a></li>
            <li><a href="/brand/mark.svg" download>The mark (SVG)</a></li>
            <li><a href="/contact">Say hello</a></li>
          </ul>
        </Poster>

        </div>
        <div className="colophon-column">
        <Poster kind="garden" tilt={2} hold="tape" label="The Garden">
          <h2>Garden</h2>
          <p className="poster-sub">growing thoughts</p>
          <p>Notes written in Markdown and grown in public. At night, fireflies.</p>
        </Poster>

        <Poster kind="type" tilt={-1} label="Typefaces">
          <h2>Typefaces</h2>
          <ul>
            {typefaces.map(([name, where, style]) => (
              <li key={name}><span style={style} dir="auto">{name}</span><small>{where}</small></li>
            ))}
          </ul>
          <p className="poster-small">All open source (SIL Open Font License), served from this site.</p>
        </Poster>

        <Poster kind="chips" tilt={0.8} hold="tape" label="Colours">
          <h2>Colours</h2>
          <ul>
            {Object.entries(tokens.colors).map(([name, value]) => (
              <li key={name} style={{ '--chip': value } as CSSProperties}><span /><strong>{name}</strong><code>{value.toLowerCase()}</code></li>
            ))}
          </ul>
          <p className="poster-highlighters">
            <small>Selecting text marks it in each room’s highlighter:</small>{' '}
            {Object.entries(tokens.highlighters).map(([room, { mark, ink }]) => (
              <mark key={room} style={{ background: mark, color: ink }}>{room}</mark>
            ))}
          </p>
        </Poster>

        <Poster kind="note" tilt={-4} hold="tape" label="Thanks">
          <h2>Thank you</h2>
          <p>{link('https://www.joshwcomeau.com/', 'Josh W. Comeau')}, for the care in every click · {link('https://momen.codes/', 'Momen Abdelwadoud')}, for the walk through a life · {link('https://a24.raviklaassens.com/', 'Ravi Klaassens')}, for one book at a time · {link('https://teachyourselfcs.com/', 'Teach Yourself CS')}</p>
          <p className="poster-small">Also: {link('https://gsap.com/', 'GSAP')}, {link('https://github.com/catdad/canvas-confetti', 'canvas-confetti')}, {link('https://simpleicons.org/', 'Simple Icons')} and {link('https://github.com/microsoft/fluentui-emoji', 'Fluent Emoji')}’s trophy.</p>
        </Poster>
        </div>
      </div>
    </div>
  );
}
