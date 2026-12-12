import { CopyButton } from './shared';

const email = 'officialhassansmail@gmail.com';
const profiles = [
  ['GitHub', 'HsHs-dev', 'https://github.com/HsHs-dev'],
  ['LinkedIn', 'hshsdev', 'https://linkedin.com/in/hshsdev/'],
  ['X', 'Hshs_dev', 'https://x.com/Hshs_dev'],
  ['Instagram', 'hs.2k3', 'https://www.instagram.com/hs.2k3/'],
];

export function Contact() {
  return (
    <article className="reading-column prose">
      <p className="eyebrow">Contact</p>
      <h1 tabIndex={-1}>Say hello.</h1>
      <p className="lead">A question, an idea, or just a hello. You can reach me here:</p>
      <p className="contact-email"><a href={'mailto:' + email}>{email}</a></p>
      <div className="inline-actions">
        <a className="button-link" href={'mailto:' + email}>Open email app</a>
        <CopyButton text={email} label="Copy email" />
      </div>
      <h2>Elsewhere</h2>
      <ul className="social-list">
        {profiles.map(([name, handle, url]) => <li key={name}><a href={url}>{name} <span>@{handle}</span></a></li>)}
      </ul>
    </article>
  );
}
