import type { CSSProperties, ReactNode } from 'react';
import { Icon } from './Scenes';
import type { books } from '../content/catalog';
import { CopyButton } from '../site/shared';

export function Hero({ eyebrow, title, children, art }: { eyebrow?: string; title: string; children?: ReactNode; art?: ReactNode }) {
  return <header className={`dp-hero ${art ? 'split' : ''}`}><div>{eyebrow && <p className="dp-eyebrow">{eyebrow}</p>}<h1 tabIndex={-1}>{title}</h1>{children}</div>{art && <div className="dp-hero-art">{art}</div>}</header>;
}

export function BookCover({ book }: { book: typeof books[number] }) {
  return <div className="dp-book-cover" style={{ '--book-color': book.color, '--book-ink': book.ink } as CSSProperties}><span className="book-border"/><span className="book-author">{book.author}</span><strong>{book.title}</strong><span className="book-ornament" aria-hidden="true">{book.ornament}</span><small>HASSAN’S SHELF</small></div>;
}

export function ContactPage() {
  const email = 'officialhassansmail@gmail.com';
  return <><div className="dp-hero"><div><p className="dp-eyebrow">CONTACT</p><h1 tabIndex={-1}>Say hello.</h1><p className="dp-lead">A question, an idea, or just a hello.</p></div></div><section className="dp-contact-layout"><div className="dp-letter"><p className="dp-eyebrow">TO HASSAN</p><a className="dp-email" href={'mailto:' + email}>{email}</a><div className="dp-actions"><a className="dp-button primary" href={'mailto:' + email}>Open email app</a><CopyButton text={email} label="Copy email"/></div></div><aside>{[['GitHub','https://github.com/HsHs-dev'],['LinkedIn','https://linkedin.com/in/hshsdev/'],['X','https://x.com/HsHs_dev'],['Instagram','https://www.instagram.com/hs.2k3/']].map(([name,url])=><a key={name} className="dp-social" href={url}>{name} <Icon name="arrow"/></a>)}</aside></section></>;
}
