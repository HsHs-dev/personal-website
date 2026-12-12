import { useState, type ReactNode } from 'react';

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="eyebrow">{children}</p>;
}

export function CopyButton({ text, label = 'Copy link' }: { text: string | (() => string); label?: string }) {
  const [message, setMessage] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(typeof text === 'function' ? text() : text);
      setMessage('Copied');
    } catch {
      setMessage('Copy is unavailable in this browser.');
    }
  }
  return <span className="copy-control dp-copy"><button className="dp-button" type="button" onClick={() => void copy()}>{message === 'Copied' ? 'Copied' : label}</button><span role="status">{message}</span></span>;
}

export function Hero({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return <header className="page-heading">{eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}<h1 tabIndex={-1}>{title}</h1>{children}</header>;
}
