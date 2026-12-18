import { garden } from '../../content/house';
import { origin } from '../../content/metadata';
import { CopyButton } from '../shared';
import './garden.css';

const feed = origin + '/garden/feed.xml';
const readers = [
  ['NetNewsWire', 'https://netnewswire.com/', 'free, for Mac and iPhone'],
  ['Feedly', 'https://feedly.com/', 'in the browser and on phones'],
  ['Inoreader', 'https://www.inoreader.com/', 'in the browser and on phones'],
  ['Feeder', 'https://f-droid.org/packages/com.nononsenseapps.feeder/', 'free, for Android'],
] as const;

/**
 * How to follow the Garden: its feed's address to copy into a reader (feeds are for readers, not for
 * reading in a browser), a few readers to start with, and what the feed brings.
 */
export function GardenFollow() {
  return (
    <div className="garden garden-follow">
      <p className="garden-back"><a href="/garden">← The Garden</a></p>
      <header className="garden-follow-head">
        <p className="garden-eyebrow">Follow by RSS</p>
        <h1 tabIndex={-1}>Follow the Garden</h1>
        <p className="garden-lead">Every note comes to your feed reader in full, as it’s planted, and again whenever it grows. No account, no email, no algorithm: just the notes.</p>
      </header>
      <section className="garden-follow-copy" aria-labelledby="garden-follow-address">
        <h2 id="garden-follow-address" className="garden-hand">Paste this into your reader</h2>
        <p><code>{feed}</code></p>
        <CopyButton text={feed} label="Copy the address" />
      </section>
      <section className="garden-follow-readers" aria-labelledby="garden-follow-readers">
        <h2 id="garden-follow-readers">No reader yet?</h2>
        <ul>
          {readers.map(([name, href, what]) => <li key={name}><a href={href} target="_blank" rel="noopener noreferrer">{name}</a> <span>{what}</span></li>)}
        </ul>
        <p className="garden-follow-small">The feed itself is at <a href="/garden/feed.xml">/garden/feed.xml</a> (Atom), with {garden.notes.length} {garden.notes.length === 1 ? 'note' : 'notes'} in it now.</p>
      </section>
    </div>
  );
}
