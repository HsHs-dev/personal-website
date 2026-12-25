import type { CSSProperties, ReactNode } from 'react';
import record from 'virtual:house-record';
import paints from '../../../docs/design/paints.json';
import tokens from '../../../docs/design/tokens.json';
import { garden, workGroups, workRoom } from '../../content/house';
import { longDate } from '../../content/gardenModel';
import { countries, smallPicture, stampsOf } from '../contact/stamps';
import pictures from '../home/hall-pictures.json';
import { picture } from '../home/placeHall';
import { AppIcon } from '../work/AppIcon';
import { Code } from '../Code';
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

/** When the house was begun, how often it was changed, and the last of it (scripts/record.ts): filled in by every build. */
function Record() {
  if (!record) return null;
  return (
    <section className="poster house-record" style={{ '--tilt': '1.6deg' } as CSSProperties} aria-labelledby="house-record">
      <span className="poster-pin" aria-hidden="true" />
      <h2 id="house-record">House record</h2>
      <p className="house-record-stamp">Still building</p>
      <dl>
        {record.first && <><dt>First brick</dt><dd>{longDate(record.first)}</dd></>}
        {record.changes && <><dt>Changes since</dt><dd>{record.changes.toLocaleString('en-GB')}</dd></>}
        <dt>Last touched</dt><dd><time dateTime={record.last}>{longDate(record.last)}</time></dd>
        <dt>What changed</dt><dd><a href={'https://github.com/HsHs-dev/personal-website/commit/' + record.commit} target="_blank" rel="noopener noreferrer">{record.what}</a></dd>
      </dl>
    </section>
  );
}

const dabs = ['number', 'keyword', 'string', 'function', 'type', 'ink'];
const sample = `// drop the lowest bit
while (x) {
  x &= x - 1;
  n++;
}
printf("%d\\n", n);`;

/** A tin of the house's own paint: a colour scheme for code, to take home. Its label is painted with what is in it (docs/design/paints.json). */
function Tin({ paint, about }: { paint: keyof typeof paints; about: string }) {
  const { name } = paints[paint], file = '/paints/' + paint;
  return (
    <section className={'tin paint-' + paint} aria-labelledby={'tin-' + paint}>
      <span className="tin-handle" aria-hidden="true" />
      <svg className="tin-top" viewBox="0 0 300 64" aria-hidden="true">
        <defs><linearGradient id="tin-metal"><stop offset="0" stopColor="#77746e" /><stop offset=".25" stopColor="#eceae4" /><stop offset=".55" stopColor="#aaa7a0" /><stop offset="1" stopColor="#66635d" /></linearGradient></defs>
        <path className="tin-wall" d="M0 22v42h300V22z" />
        <path fill="url(#tin-metal)" d="M0 20v18c0 24 300 24 300 0V20z" />
        <ellipse fill="url(#tin-metal)" cx="150" cy="20" rx="150" ry="19" />
        <ellipse className="tin-paint" cx="150" cy="20" rx="134" ry="14.5" />
        <path className="tin-paint" d="M196 33c2 0 4 25 9 25s3-13 8-13 3 8 8 8 5-13 9-22z" />
      </svg>
      <div className="tin-label">
        <h2 id={'tin-' + paint}>{name}</h2>
        <p className="tin-by">my paint, to take home</p>
        <pre><Code text={sample} lang="c" /></pre>
        <p className="tin-dabs" aria-hidden="true">{dabs.map((dab) => <span key={dab} style={{ background: `var(--paint-${dab})` }} />)}</p>
        <p>{about}</p>
        <ul className="tin-take" aria-label="Take it for">
          <li><a href={file + '.lua'} download>Neovim</a></li>
          <li><a href={file + '.theme'} download>Xfce Terminal</a></li>
          <li><a href={file + '.json'} download>Windows Terminal</a></li>
        </ul>
        <details>
          <summary>How to put it on</summary>
          <dl>
            <dt>Neovim</dt><dd>Put the file in <code>~/.config/nvim/colors</code>, then type <code>:colorscheme {paint}</code>.</dd>
            <dt>Xfce Terminal</dt><dd>Put it in <code>~/.local/share/xfce4/terminal/colorschemes</code>, then pick it in Preferences, Colors, Load Presets.</dd>
            <dt>Windows Terminal</dt><dd>In Settings, open the JSON file and paste it into the <code>"schemes"</code> list. Then pick it as your colour scheme.</dd>
          </dl>
        </details>
      </div>
      <span className="tin-foot" aria-hidden="true" />
      <span className="tin-shelf" aria-hidden="true" />
    </section>
  );
}

const typefaces: [name: string, where: string, style: CSSProperties][] = [
  ['Bricolage Grotesque', 'the hall’s sign', { fontFamily: "'Bricolage Grotesque Variable', sans-serif", fontWeight: 800 }],
  ['Lilita One', 'the About door', { fontFamily: "'Lilita One', sans-serif" }],
  ['Barlow Condensed', 'the Work door', { fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 600, textTransform: 'uppercase' }],
  ['Inter', 'the Work room', { fontFamily: "'Inter Variable', sans-serif", fontWeight: 700, letterSpacing: '-0.045em' }],
  ['TeX Gyre Heros', 'the CV', { fontFamily: "'CV Heros', Helvetica, Arial, sans-serif", fontWeight: 700 }],
  ['Cormorant Garamond', 'the Library', { fontFamily: "'Cormorant Garamond', serif", fontStyle: 'italic', fontWeight: 600 }],
  ['Fraunces', 'the Garden, the letterbox', { fontFamily: "'Fraunces Variable', serif", fontWeight: 600 }],
  ['UnifrakturMaguntia', 'the newspaper’s name', { fontFamily: "'UnifrakturMaguntia', serif" }],
  ['Newsreader', 'the newspaper', { fontFamily: "'Newsreader Variable', serif", fontWeight: 600 }],
  ['Sriracha', 'chalk on the floor', { fontFamily: "'Sriracha', cursive" }],
  ['Caveat', 'anything written by hand', { fontFamily: "'Caveat Variable', cursive", fontWeight: 600 }],
  ['عارف رقعة', 'Aref Ruqaa, in Arabic', { fontFamily: "'Aref Ruqaa', serif" }],
];

// One leaf out of the stamp album, each country's best-known one.
const leaf = ['SA', 'GB', 'KE', 'US', 'CH', 'ZA', 'MY', 'AF', 'BR'].map((country) => stampsOf(country)[0]);
const collection = countries.flatMap(stampsOf);
const made = workGroups.flatMap((group) => group.projects);
const shown = ['memory-sequence', 'brutal-tomato', 'pytri', 'gitlet', 'risc-v-digit-classifier', 'assembly-server', '3d-projection', 'hassans-digital-space'].flatMap((slug) => made.find((p) => p.slug === slug) ?? []);

/**
 * The colophon, as a wall in the house: the hall's plaster, in its afternoon light (or by the lamp at
 * night), with a poster pinned up for each room in that room's own typeface and colours, saying what it
 * is made of; the plans of the house, a teletext page for the screen, paint chips for the palette, a gig flyer for the sounds, a card of the typefaces, and a
 * polaroid of the architect.
 */
export function Colophon() {
  return (
    <div className="colophon">
      <div className="colophon-top">
        <header className="colophon-head">
          <p className="colophon-chalk">About this site</p>
          <h1 tabIndex={-1}>How this house was made</h1>
          <p className="colophon-lead">Everything that went into it, pinned to the wall.</p>
        </header>
        <Record />
      </div>

      <div className="colophon-wall">
        <div className="colophon-column">
        <Poster kind="hall" tilt={-1.5} label="The hall">
          <p className="poster-kicker">Now showing</p>
          <h2>The Hall</h2>
          <p className="poster-sub">four doors, a clock, a lamp, a rug, a screen and a red button</p>
          <ul>
            <li>Doors, wall and afternoon light in {link('https://threejs.org/', 'Three.js')}: real wood and glass, the sun from a window you never see, the moon at night</li>
            <li>A schoolhouse clock on Riyadh time; take it down and it ticks</li>
            <li>A lamp whose chain switches the whole house between day and night</li>
            <li>A Sadu rug in hand-written SVG, which knows a code</li>
          </ul>
        </Poster>

        <figure className="poster poster-polaroid" style={{ '--tilt': '4deg' } as CSSProperties}>
          <span className="poster-tape" aria-hidden="true" />
          <img src="/brand/hall-face-384.webp" alt="My pixel-art portrait" width="192" height="192" loading="lazy" />
          <figcaption>the architect<br /><span>Hassan Siddig Mahmoud, Riyadh</span></figcaption>
        </figure>

        <Poster kind="plan" tilt={1.6} hold="tape" label="The plans">
          <svg viewBox="0 0 270 132" role="img" aria-label="A floor plan: four rooms in a row, and the hall in front of them">
            <path d="M5 5h260v122H5zM5 72h16M39 72h47M104 72h47M169 72h47M234 72h31M70 5v67M135 5v67M200 5v67" />
            <path className="swing" d="M21 72a18 18 0 0 1 18-18v18M86 72a18 18 0 0 1 18-18v18M151 72a18 18 0 0 1 18-18v18M216 72a18 18 0 0 1 18-18v18" />
            {['About', 'Work', 'Library', 'Garden'].map((name, i) => <text key={name} x={37.5 + i * 65} y="34" textAnchor="middle">{name}</text>)}
            <text x="135" y="106" textAnchor="middle">Hall</text>
          </svg>
          <h2>The Plans</h2>
          <dl>
            <div><dt>Frame</dt><dd>{link('https://react.dev/', 'React')} &amp; {link('https://www.typescriptlang.org/', 'TypeScript')}</dd></div>
            <div><dt>Builder</dt><dd>{link('https://vite.dev/', 'Vite')}</dd></div>
            <div><dt>Ground</dt><dd>{link('https://pages.cloudflare.com/', 'Cloudflare Pages')}</dd></div>
            <div><dt>Inspectors</dt><dd>{link('https://playwright.dev/', 'Playwright')} &amp; {link('https://github.com/dequelabs/axe-core', 'axe')}, on every push</dd></div>
            <div><dt>Drawings</dt><dd>{link('https://github.com/HsHs-dev/personal-website', 'on GitHub')}</dd></div>
          </dl>
          <p className="poster-small">Every page is written out as plain HTML first, then comes alive.</p>
        </Poster>

        <Poster kind="about" tilt={2.5} label="The About room">
          <h2>About</h2>
          <p className="poster-hand">the person behind the door</p>
          <p>A walk through a life on notebook paper, drawn as you scroll with {link('https://gsap.com/', 'GSAP')}. The pen and the eraser are real recordings; the keepsakes are {link('https://openmoji.org/', 'OpenMoji')} drawings, redrawn in ink.</p>
          <span className="poster-glass" aria-hidden="true" />
        </Poster>

        <Poster kind="book" tilt={-1.8} hold="tape" label="The guest book">
          <h2>The Guest Book</h2>
          <p className="poster-sub">on the lectern in the hall</p>
          <ul>
            <li>Ink that feels the hand, with {link('https://github.com/steveruizok/perfect-freehand', 'perfect-freehand')}</li>
            <li>Shapes that wobble as if drawn, with {link('https://roughjs.com/', 'Rough.js')}</li>
            <li>Every page remembers its strokes, and draws itself again if you ask</li>
            <li>Kept in {link('https://developers.cloudflare.com/d1/', 'Cloudflare D1')}, with {link('https://www.cloudflare.com/products/turnstile/', 'Turnstile')} at the door</li>
          </ul>
          <a className="book-sign" href="/guestbook">Sign it</a>
        </Poster>

        <Poster kind="leaf" tilt={1.4} label="The stamps">
          <h2>The Stamps</h2>
          <p>{collection.length} real ones from {countries.length} countries, from the Penny Black of {Math.min(...collection.map((s) => s.year))} on. Free of copyright, most of them from {link('https://commons.wikimedia.org/', 'Wikimedia Commons')}, and cut out along their own perforations.</p>
          <div className="leaf-stamps">
            {leaf.map((s) => <img key={s.id} src={smallPicture(s.id)} alt={`${s.name}, ${s.year}`} loading="lazy" decoding="async" />)}
          </div>
          <p>A letter from you gets one from your country.</p>
        </Poster>

        </div>
        <div className="colophon-column">
        <Poster kind="text" tilt={1.2} hold="tape" label="The screen in the hall">
          <p className="text-top"><span>P108</span><span>HDS-TEXT</span></p>
          <h2>The Screen</h2>
          <p className="poster-sub">Eight channels, one button: the glass</p>
          <ol>
            <li>Have you signed the guest book?!</li>
            <li>Hassan, live, by the clock in Riyadh</li>
            <li>Conway’s Game of Life: {link('https://conwaylife.com/wiki/Gosper_glider_gun', 'Gosper’s glider gun')}</li>
            <li>DVD</li>
            <li>The Mandelbrot set, for ever closer</li>
            <li>The triangle from {link('/work/pytri', 'Pytri')}</li>
            <li>DOOM’s fire, as {link('https://fabiensanglard.net/doom_fire_psx/', 'Fabien Sanglard')} explains it</li>
            <li>Blue orbs, after the PlayStation 2 and {link('https://www.imsaud.me/', 'imsaud.me')}</li>
          </ol>
          <p>Each is painted on 128 by 128 dots, then put behind the glass by a shader: the bulge, the lines, the three beams that never quite meet.</p>
          <p className="text-keys"><a href="/">Go and watch</a></p>
        </Poster>

        <Poster kind="work" tilt={-1.2} hold="tape" label="The Work room">
          <h2>Work</h2>
          <p className="poster-sub">{workRoom.lead}</p>
          <div className="work-icons">{shown.map((p) => <AppIcon key={p.slug} project={p} size={56} />)}</div>
          <p>{made.length} projects, most of them brought in from my GitHub: an icon each, and a page of their own for {made.filter((p) => p.page).length} of them. Some can be used right there.</p>
          <p>The bar is glass that takes its colour from what is near it, after {link('https://www.joshwcomeau.com/css/backdrop-filter/', 'Josh W. Comeau')}. {link('/cv', 'My CV')} is a PDF, and the same sheet awake.</p>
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
            <li><strong>{link('https://github.com/wyzowl/sfx-kit', 'SFX Kit')}</strong> by Wyzowl: the letterbox, its paper and bells, the guest book’s pages, the newspaper, the doorbell</li>
            <li><strong>The birds</strong> of {link('https://www.inaturalist.org/', 'iNaturalist')}: radoslawpuchalka, kpmcfarland, lindanorbury</li>
            <li><strong>Dawn chorus</strong>, {link('https://www.nps.gov/subjects/sound/sounds-dawnchorus_bryce.htm', 'Bryce Canyon, NPS')}</li>
            <li><strong>The eraser</strong>, damsur on {link('https://freesound.org/s/443241/', 'Freesound')}</li>
            <li><strong>This house</strong>: the screen’s static, the countdown and the boom, shaped out of noise in Python</li>
          </ul>
          <p className="poster-small">Played through {link('https://howlerjs.com/', 'Howler')}. Free recordings (CC0, MIT, public domain), trimmed and mixed for this house.</p>
          <ul className="poster-tabs" aria-label="Take one">
            <li><a href="/accessibility">Accessibility</a></li>
            <li><a href="/brand/mark.svg" download>The mark (SVG)</a></li>
            <li><a href="/contact">Say hello</a></li>
          </ul>
        </Poster>

        <Poster kind="letter" tilt={1.6} hold="tape" label="The letterbox">
          <img className="letter-stamp" src={smallPicture(stampsOf('SD')[0].id)} alt="" loading="lazy" />
          <svg className="letter-mark" viewBox="0 0 150 84" aria-hidden="true"><circle cx="42" cy="42" r="38" /><circle cx="42" cy="42" r="27" /><text x="42" y="40" textAnchor="middle">HDS</text><text x="42" y="54" textAnchor="middle">2026</text>{[0, 1, 2, 3].map((i) => <path key={i} d={`M82 ${18 + i * 16} q 11 -9 22 0 t 22 0 t 22 0`} />)}</svg>
          <h2>The Letterbox</h2>
          <p className="poster-sub">Say hello<br />The blue front door<br />Hassan’s Digital Space</p>
          <p>Letters are sealed with wax, stamped, and dropped through a brass slot in CSS. {link('https://resend.com/', 'Resend')} carries them to my inbox, and I read every one.</p>
          <p><a href="/contact">Write me one</a></p>
        </Poster>

        </div>
        <div className="colophon-column">
        <Poster kind="nuke" tilt={-1.6} label="The red button">
          <img src={picture('nuke-day')} alt="A big red button with a radiation sign, on a box in hazard stripes" width={pictures.nuke.width} height={pictures.nuke.height} loading="lazy" />
          <h2>The Red Button</h2>
          <p className="poster-sub">In case of too much website, press</p>
          <p>Three seconds to change your mind, then it all goes. What is left is the same site at the same addresses, as plain text: no 3D, no sounds, no fonts. One click builds it back.</p>
          <p><a href="/">It is left of the doors</a></p>
        </Poster>

        <Poster kind="garden" tilt={2} hold="tape" label="The Garden">
          <p className="packet-brand"><span>Hassan’s Seed Co.</span><span>No. 04</span></p>
          <h2>The Garden</h2>
          <p className="poster-sub">notes, grown in public</p>
          <figure className="packet-art">
            <svg viewBox="0 0 270 118" role="img" aria-label="Three pots: a seedling, a budding plant and a small evergreen">
              <path d="M6 104h258" className="packet-ground" />
              <g className="packet-plant">
                <path d="M45 84V70" /><path className="leaf" d="M45 72c0-8-6-12-14-12 0 8 6 12 14 12z" /><path className="leaf" d="M45 68c0-6 5-10 12-10 0 6-5 10-12 10z" />
              </g>
              <g className="packet-plant">
                <path d="M135 84V44" /><path className="bud" d="M135 44c-5 0-8-4-8-9 0-5 8-7 8-7s8 2 8 7c0 5-3 9-8 9z" /><path className="leaf" d="M135 66c-4 0-12-3-15-10 7-1 13 2 15 10z" /><path className="leaf" d="M135 74c4 0 12-3 15-10-7-1-13 2-15 10z" />
              </g>
              <g className="packet-plant">
                <path d="M225 84v-8" /><path className="tree" d="M225 14 205 44h9l-13 20h11l-13 14h52l-13-14h11l-13-20h9z" />
              </g>
              <g className="packet-pot"><path d="M29 84h32l-4 20H33z" /><path d="M119 84h32l-4 20h-24z" /><path d="M209 84h32l-4 20h-24z" /></g>
            </svg>
            <figcaption><span>seedling</span><span>budding</span><span>evergreen</span></figcaption>
          </figure>
          <p className="packet-heading">Planting instructions</p>
          <dl className="packet-how">
            <div><dt>Sow</dt><dd>a Markdown file for each note, with a short header on top</dd></div>
            <div><dt>Feed</dt><dd>[[links]] between notes; the backlinks grow by themselves</dd></div>
            <div><dt>Grows</dt><dd>seedling to evergreen, each step dated</dd></div>
            <div><dt>Light</dt><dd>sage paper by day; moonlight and fireflies by night</dd></div>
            <div><dt>Harvest</dt><dd>{link('/garden/follow', 'the RSS feed')}</dd></div>
          </dl>
          <p className="packet-seeds">Grown from Maggie Appleton’s {link('https://maggieappleton.com/garden-history', 'history of digital gardens')}, swyx’s {link('https://swyx.io/learn-in-public', 'Learn in Public')} and {link('https://garden.bencuan.me/', 'Ben Cuan’s garden')}. Set in {link('https://fonts.google.com/specimen/Fraunces', 'Fraunces')}, with {link('https://fonts.google.com/specimen/Caveat', 'Caveat')} for the handwriting.</p>
          <p className="packet-net"><span>Contents: {garden.notes.length} {garden.notes.length === 1 ? 'note' : 'notes'}</span>{garden.notes[0] && <span>Last tended {longDate(garden.notes[0].tended)}</span>}</p>
        </Poster>

        <Poster kind="type" tilt={-1} label="Typefaces">
          <h2>Typefaces</h2>
          <ul>
            {typefaces.map(([name, where, style]) => (
              <li key={name}><span style={style} dir="auto">{name}</span><small>{where}</small></li>
            ))}
          </ul>
          <p className="poster-small">All free and open source, served from this site.</p>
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

        <Tin paint="garden-night" about="The colours of the code in my notes, for wherever you write yours." />

        <Poster kind="note" tilt={-4} hold="tape" label="Thanks">
          <h2>Thank you</h2>
          <p>{link('https://www.joshwcomeau.com/', 'Josh W. Comeau')}, for the care in every click · {link('https://momen.codes/', 'Momen Abdelwadoud')}, for the walk through a life · {link('https://a24.raviklaassens.com/', 'Ravi Klaassens')}, for one book at a time · {link('https://www.imsaud.me/', 'imsaud.me')}, for the dancing orbs · {link('https://teachyourselfcs.com/', 'Teach Yourself CS')}</p>
          <p className="poster-small">Also: {link('https://gsap.com/', 'GSAP')}, {link('https://simpleicons.org/', 'Simple Icons')} and {link('https://github.com/microsoft/fluentui-emoji', 'Fluent Emoji')}’s trophy.</p>
        </Poster>
        </div>
      </div>
    </div>
  );
}
