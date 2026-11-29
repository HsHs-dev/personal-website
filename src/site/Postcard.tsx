import { CopyButton } from './shared';
const email = 'officialhassansmail@gmail.com';
export function Postcard() {
  return (
    <section className="post-office">
      <h1 tabIndex={-1}>Say hello.</h1>
      <article className="postcard">
        <div className="postmark" aria-hidden="true">
          <b>HDS</b>
          <span>POST</span>
        </div>
        <img className="postage" src="/favicon.svg" width="64" height="64" alt="" />
        <p className="address-to">To Hassan</p>
        <a className="post-address" href={'mailto:' + email}>
          {email}
        </a>
        <div className="post-actions">
          <a className="house-button" href={'mailto:' + email}>
            Open email app ↗
          </a>
          <CopyButton text={email} label="Copy email" />
        </div>
      </article>
      <nav className="social-roll" aria-label="Social profiles">
        {[
          ['GitHub', 'HsHs-dev', 'https://github.com/HsHs-dev'],
          ['LinkedIn', 'hshsdev', 'https://linkedin.com/in/hshsdev/'],
          ['X', 'Hshs_dev', 'https://x.com/Hshs_dev'],
          ['Instagram', 'hs.2k3', 'https://www.instagram.com/hs.2k3/'],
        ].map(([name, handle, url]) => (
          <a href={url} key={name}>
            <strong>{name}</strong>
            <small>{handle}</small>
            <span aria-hidden="true">↗</span>
          </a>
        ))}
      </nav>
    </section>
  );
}
