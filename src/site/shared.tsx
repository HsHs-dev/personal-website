import { useState, type ReactNode } from 'react';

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
  return <span className="copy-control"><button type="button" onClick={() => void copy()}>{message === 'Copied' ? 'Copied' : label}</button><span role="status">{message === 'Copied' ? '' : message}</span></span>;
}

export function Hero({ title, children }: { title: string; children?: ReactNode }) {
  return <header className="page-column page-heading"><h1 tabIndex={-1}>{title}</h1>{children}</header>;
}
