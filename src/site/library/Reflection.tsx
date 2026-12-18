import type { ReactNode } from 'react';
import './reflection.css';

/**
 * A book's reflections, written in Markdown in content/books/<book>.md, as an essay on its page.
 * Understood: ## and ### headings, paragraphs, > quotes (a last line starting with — names who said
 * it), - and 1. lists, --- for a break, **bold**, *italic* and [links](https://…). Each block finds its
 * own direction, so Arabic paragraphs read right to left beside English ones.
 */
export function Reflection({ text }: { text: string }) {
  const blocks = text.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n').trim().split(/\n\s*\n/);
  return (
    <div className="reflection">
      {blocks.map((block, index) => (
        <Block key={index} block={block.trim()} />
      ))}
    </div>
  );
}

function Block({ block }: { block: string }) {
  const lines = block.split('\n');
  if (/^---+$/.test(block)) return <hr />;
  const heading = /^(#{2,3}) (.+)$/.exec(block);
  if (heading && lines.length === 1) {
    const Tag = heading[1].length === 2 ? 'h2' : 'h3';
    return <Tag dir="auto"><Inline text={heading[2]} /></Tag>;
  }
  if (lines.every((line) => line.startsWith('>'))) {
    const said = lines.map((line) => line.replace(/^>\s?/, ''));
    const by = said.length > 1 && /^[—–-]\s*/.test(said[said.length - 1]) ? said.pop()!.replace(/^[—–-]\s*/, '') : undefined;
    return (
      <figure className="reflection-quote">
        <blockquote dir="auto">{said.map((line, i) => <p key={i}><Inline text={line} /></p>)}</blockquote>
        {by && <figcaption dir="auto">— <Inline text={by} /></figcaption>}
      </figure>
    );
  }
  if (lines.every((line) => /^[-*] /.test(line))) {
    return <ul dir="auto">{lines.map((line, i) => <li key={i}><Inline text={line.slice(2)} /></li>)}</ul>;
  }
  if (lines.every((line) => /^\d+[.)] /.test(line))) {
    return <ol dir="auto">{lines.map((line, i) => <li key={i}><Inline text={line.replace(/^\d+[.)] /, '')} /></li>)}</ol>;
  }
  return <p dir="auto">{lines.map((line, i) => <span key={i}>{i > 0 && <br />}<Inline text={line} /></span>)}</p>;
}

/** Bold, italic and links inside a line; everything else is plain text (no HTML is ever let through). */
function Inline({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  const pattern = /\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|_([^_\s][^_]*)_|\[([^\]\n]+)\]\(((?:https?:\/\/|\/(?!\/))[^()\s\\]+)\)/g;
  let start = 0;
  for (const match of text.matchAll(pattern)) {
    parts.push(text.slice(start, match.index));
    const key = match.index;
    if (match[1]) parts.push(<strong key={key}>{match[1]}</strong>);
    else if (match[2] || match[3]) parts.push(<em key={key}>{match[2] || match[3]}</em>);
    else parts.push(<a key={key} href={match[5]}>{match[4]}</a>);
    start = match.index + match[0].length;
  }
  parts.push(text.slice(start));
  return <>{parts}</>;
}
