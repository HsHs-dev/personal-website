import { useEffect, useRef, useState } from 'react';
import { siGithub, siInstagram, siX } from 'simple-icons';
import { foley, type Foley } from '../sound';

const email = 'officialhassansmail@gmail.com';
const linkedIn = 'M4.6 8.7h3.6V20H4.6zM6.4 3.2a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2zM10.4 8.7h3.4v1.6c.6-1 1.9-1.9 3.7-1.9 3.4 0 4.2 2.1 4.2 5.1V20h-3.6v-5.8c0-1.5-.2-3-2-3-1.9 0-2.1 1.4-2.1 2.9V20h-3.6z';
const bells: { name: string; handle: string; url: string; icon: string; note: Foley }[] = [
  { name: 'GitHub', handle: 'HsHs-dev', url: 'https://github.com/HsHs-dev', icon: siGithub.path, note: 'bell1' },
  { name: 'LinkedIn', handle: 'hshsdev', url: 'https://linkedin.com/in/hshsdev/', icon: linkedIn, note: 'bell2' },
  { name: 'X', handle: 'Hshs_dev', url: 'https://x.com/Hshs_dev', icon: siX.path, note: 'bell3' },
  { name: 'Instagram', handle: 'hs.2k3', url: 'https://www.instagram.com/hs.2k3/', icon: siInstagram.path, note: 'bell4' },
];

/** Beside the letterbox: a calling card with the address on it, and the bells of the other houses he lives in. */
export function Elsewhere() {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(email); setCopied('yes'); foley('postmark', { after: 60, volume: 0.6 }); } catch { setCopied('failed'); }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied('no'), 2600);
  };
  return (
    <section className="contact-else" aria-labelledby="elsewhere">
      <h2 id="elsewhere">Or ring a bell.</h2>
      <div className="calling-card" data-copied={copied === 'yes' || undefined}>
        <p>Hassan Siddig</p>
        <a href={'mailto:' + email} onClick={() => foley('puff')}>{email}</a>
        <button type="button" onClick={() => void copy()}>{copied === 'failed' ? 'Copying isn’t allowed here' : 'Copy the address'}</button>
        <span className="calling-card-mark" aria-hidden="true">Copied</span>
        <span className="visually-hidden" role="status">{copied === 'yes' ? 'Copied' : ''}</span>
      </div>
      <ul className="bells">
        {bells.map(({ name, handle, url, icon, note }) => (
          <li key={name}>
            <a href={url} target="_blank" rel="me noopener" onClick={() => foley(note)}>
              <span className="bell-slip"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg><strong>{name}</strong><span>{handle}</span></span>
              <span className="bell-push" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
