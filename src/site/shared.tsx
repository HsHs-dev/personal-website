import { useState, type CSSProperties, type ReactNode } from 'react';
import { Icon } from '../design-preview/Scenes';
import type { books } from '../content/catalog';

export function Eyebrow({ children }: {children:ReactNode}) { return <p className="dp-eyebrow">{children}</p>; }

export function CopyButton({ text, label = 'Copy link' }: {text:string | (() => string);label?:string}) {
  const [state,setState]=useState('');
  async function copy(){try{await navigator.clipboard.writeText(typeof text === 'function' ? text() : text);setState('Copied');}catch{setState('Select and copy the text above.');}}
  return <span className="dp-copy"><button className="dp-button" onClick={()=>void copy()}><Icon name={state==='Copied'?'check':'copy'} size={18}/>{state==='Copied'?'Copied':label}</button><span role="status" className="dp-meta">{state === 'Copied' ? <span className="sr-only">Copied</span> : state}</span></span>;
}

export function Hero({ eyebrow, title, children, art }: {eyebrow?:string;title:string;children?:ReactNode;art?:ReactNode}) {
  return <section className={`dp-hero ${art?'split':''}`}><div>{eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}<h1 tabIndex={-1}>{title}</h1>{children}</div>{art && <div className="dp-hero-art">{art}</div>}</section>;
}

export function BookCover({ book }: {book:typeof books[number]}) { return <div className="dp-book-cover" style={{'--book-color':book.color,'--book-ink':book.ink} as CSSProperties}><span className="book-border"/><span className="book-author">{book.author}</span><strong>{book.title}</strong><span className="book-ornament" aria-hidden="true">{book.ornament}</span><small>HASSAN’S SHELF</small></div>; }

export function ContactPage(){return <><Hero eyebrow="A NOTE BY THE HALLWAY TABLE" title="Leave a note."><p className="dp-lead">A question, an idea, or just a hello. There’s a place for it here.</p></Hero><div className="dp-contact-layout"><section className="dp-letter"><div className="dp-stamp"><Icon name="home" size={34}/><span>HDS</span></div><Eyebrow>TO HASSAN</Eyebrow><a className="dp-email" href="mailto:officialhassansmail@gmail.com">officialhassansmail@gmail.com</a><div className="dp-actions"><a className="dp-button primary" href="mailto:officialhassansmail@gmail.com">Open email app <Icon name="contact" size={18}/></a><CopyButton text="officialhassansmail@gmail.com" label="Copy email"/></div><p className="dp-meta">Email opens your own mail app. Nothing is sent from this page.</p></section><aside><Eyebrow>ELSEWHERE ON THE INTERNET</Eyebrow>{[['GitHub','https://github.com/Hshs-dev'],['LinkedIn','https://linkedin.com/in/hshsdev/'],['X','https://x.com/Hshs_dev'],['Instagram','https://www.instagram.com/hs.2k3/']].map(([name,url])=><a key={name} className="dp-social" href={url}>{name}<Icon name="arrow"/></a>)}</aside></div></>;}
