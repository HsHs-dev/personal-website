/**
 * The house's Markdown: a small, deliberate subset, parsed into blocks and inline pieces (never into an
 * HTML string, so nothing written in a note can inject markup into the page).
 *
 * Blocks, separated by an empty line:
 *   ## Heading / ### Smaller heading
 *   > A quote            (a last line "> — Who said it" names who said it)
 *   > [!A heading]     a first line like this makes it an aside: a slip of paper with that heading
 *   - a list / 1. a numbered list
 *   ```lang … ```        code, kept exactly as written (empty lines too)
 *   ![What it shows](drawing.png "A caption")   a picture on its own line
 *   ![What to do with it](demo:latency)           a demo that works, one of those in src/demos
 *   ---                  a break
 *   anything else        a paragraph (single line breaks are kept)
 * Inline: **bold**, *italic* or _italic_, ==highlighted==, `code`, [a link](https://…), and [[Another note]] or
 * [[another-note|shown words]] for a link inside the house. [Some words]{what they mean} opens a small card at those words,
 * and [*]{an aside} does it at a star. What is on the card may have marks and links of its own. :carrot: is a small
 * painting from the Paintbox (paintbox.ts); a line of nothing else shows them large.
 *
 * Plain TypeScript with no imports, so the site and the Node scripts (the content check) share it.
 */

export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'strong' | 'em' | 'code' | 'mark'; text: string }
  | { kind: 'link'; text: string; href: string }
  | { kind: 'wiki'; target: string; text: string }
  | { kind: 'painting'; name: string; /** It says nothing. */ text: '' }
  | { kind: 'tip'; /** Nothing, for a star. */ text: string; note: Inline[] };

export type Block =
  | { kind: 'heading'; level: 2 | 3; content: Inline[]; plain: string; id: string }
  | { kind: 'paragraph'; lines: Inline[][] }
  | { kind: 'quote'; lines: Inline[][]; by?: Inline[] }
  | { kind: 'aside'; title: string; lines: Inline[][] }
  | { kind: 'list'; ordered: boolean; items: Inline[][] }
  | { kind: 'code'; lang: string; text: string }
  | { kind: 'image'; src: string; alt: string; caption?: string }
  | { kind: 'rule' };

const inlinePattern =
  /`([^`\n]+)`|\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]|\[([^\]\n]+)\]\(((?:https?:\/\/|\/(?!\/)|mailto:)[^()\s\\]+)\)|\[([^[\]\n]+)\]\{([^{}\n]*[^{}\s][^{}\n]*)\}|\*\*([^*\n]+)\*\*|(?<![\p{L}\p{N}*])\*([^*\s][^*\n]*?)\*(?![\p{L}\p{N}*])|(?<![\p{L}\p{N}])_([^_\s][^_\n]*)_(?![\p{L}\p{N}])|==([^=\s](?:[^=\n]*[^=\s])?)==|(?<![\p{L}\p{N}:]):([a-z][a-z-]*[a-z]):(?![\p{L}\p{N}:])/gu;

/** One line of text, as its inline pieces. */
export function inline(text: string): Inline[] {
  const out: Inline[] = [];
  let start = 0;
  for (const m of text.matchAll(inlinePattern)) {
    if (m.index > start) out.push({ kind: 'text', text: text.slice(start, m.index) });
    if (m[1] !== undefined) out.push({ kind: 'code', text: m[1] });
    else if (m[2] !== undefined) out.push({ kind: 'wiki', target: m[2].trim(), text: (m[3] ?? m[2]).trim() });
    else if (m[4] !== undefined) out.push({ kind: 'link', text: m[4], href: m[5] });
    else if (m[6] !== undefined) out.push({ kind: 'tip', text: m[6].trim() === '*' ? '' : m[6].trim(), note: inline(m[7].trim()) });
    else if (m[8] !== undefined) out.push({ kind: 'strong', text: m[8] });
    else if (m[12] !== undefined) out.push({ kind: 'painting', name: m[12], text: '' });
    else if (m[11] !== undefined) out.push({ kind: 'mark', text: m[11] });
    else out.push({ kind: 'em', text: m[9] ?? m[10] });
    start = m.index + m[0].length;
  }
  if (start < text.length) out.push({ kind: 'text', text: text.slice(start) });
  return out;
}

/** The words of some inline pieces, without their marks. */
export const plain = (pieces: Inline[]) => pieces.map((piece) => piece.text).join('');

/** A heading's address in its page: its words in lower case, joined by hyphens (Arabic kept as is). */
export const anchor = (text: string) =>
  text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section';

function block(chunk: string[], ids: Map<string, number>): Block {
  const text = chunk.join('\n');
  if (/^-{3,}$/.test(text.trim())) return { kind: 'rule' };
  const heading = /^(#{2,3})\s+(.+)$/.exec(text);
  if (heading && chunk.length === 1) {
    const content = inline(heading[2].trim());
    const words = plain(content);
    let id = anchor(words);
    const seen = ids.get(id) ?? 0;
    ids.set(id, seen + 1);
    if (seen) id += '-' + (seen + 1);
    return { kind: 'heading', level: heading[1].length as 2 | 3, content, plain: words, id };
  }
  const image = /^!\[([^\]\n]*)\]\(([^()\s]+)(?:\s+"([^"\n]*)")?\)$/.exec(text.trim());
  if (image && chunk.length === 1) return { kind: 'image', alt: image[1], src: image[2], caption: image[3] };
  if (chunk.every((line) => line.startsWith('>'))) {
    const said = chunk.map((line) => line.replace(/^>\s?/, ''));
    const aside = /^\[!([^\]\n]+)\]\s*(.*)$/.exec(said[0]);
    if (aside) return { kind: 'aside', title: aside[1].trim(), lines: [...(aside[2] ? [aside[2]] : []), ...said.slice(1)].filter((line) => line.trim()).map(inline) };
    const last = said[said.length - 1];
    const by = said.length > 1 && /^[—–-]\s*\S/.test(last) ? inline(said.pop()!.replace(/^[—–-]\s*/, '')) : undefined;
    return { kind: 'quote', lines: said.map(inline), by };
  }
  if (chunk.every((line) => /^[-*] /.test(line))) return { kind: 'list', ordered: false, items: chunk.map((line) => inline(line.slice(2))) };
  if (chunk.every((line) => /^\d+[.)] /.test(line))) return { kind: 'list', ordered: true, items: chunk.map((line) => inline(line.replace(/^\d+[.)] /, ''))) };
  return { kind: 'paragraph', lines: chunk.map(inline) };
}

/** A Markdown text, as blocks. */
export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n').split('\n');
  const blocks: Block[] = [];
  const ids = new Map<string, number>();
  let chunk: string[] = [];
  const flush = () => {
    if (chunk.length) blocks.push(block(chunk, ids));
    chunk = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = /^```\s*([\w+-]*)\s*$/.exec(line);
    if (fence) {
      flush();
      const code: string[] = [];
      for (i++; i < lines.length && !/^```\s*$/.test(lines[i]); i++) code.push(lines[i]);
      blocks.push({ kind: 'code', lang: fence[1], text: code.join('\n') });
      continue;
    }
    if (!line.trim()) flush();
    else chunk.push(line.replace(/\s+$/, ''));
  }
  flush();
  return blocks;
}

/** Every [[link]] in some blocks, with the words around it (the paragraph or list item it is in). */
export function wikiLinks(blocks: Block[]) {
  const found: { target: string; context: Inline[] }[] = [];
  const scan = (pieces: Inline[]) => {
    for (const piece of pieces) {
      if (piece.kind === 'wiki') found.push({ target: piece.target, context: pieces });
      if (piece.kind === 'tip') scan(piece.note);
    }
  };
  for (const b of blocks) {
    if (b.kind === 'paragraph' || b.kind === 'quote' || b.kind === 'aside') b.lines.forEach(scan);
    else if (b.kind === 'list') b.items.forEach(scan);
    else if (b.kind === 'heading') scan(b.content);
  }
  return found;
}

/** All the words of some blocks, as plain text (for reading time, summaries and search). */
export function plainText(blocks: Block[]) {
  return blocks
    .map((b) => {
      if (b.kind === 'paragraph' || b.kind === 'quote') return b.lines.map(plain).join(' ');
      if (b.kind === 'aside') return [b.title, ...b.lines.map(plain)].join(' ');
      if (b.kind === 'list') return b.items.map(plain).join(' ');
      if (b.kind === 'heading') return b.plain;
      if (b.kind === 'code') return b.text;
      return '';
    })
    .filter(Boolean)
    .join('\n');
}

/**
 * A note's header: the lines between two "---" at the very top, as `key: value`. A value in [brackets]
 * is a list ([Medicine, Systems]); a key with nothing after its colon takes the "- " lines under it as
 * a list; true and false are yes and no; quotes around a value are taken off.
 */
export function frontMatter(source: string): { fields: Record<string, string | string[] | boolean>; body: string } {
  const text = source.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n');
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  if (!match) return { fields: {}, body: text };
  const fields: Record<string, string | string[] | boolean> = {};
  let list: string[] | undefined;
  for (const raw of match[1].split('\n')) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const item = /^\s+-\s+(.*)$/.exec(raw);
    if (item && list) { list.push(unquote(item[1])); continue; }
    const pair = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(raw);
    if (!pair) throw new Error('Expected "key: value" in the header, not: ' + raw.trim());
    const [, key, value] = pair;
    list = undefined;
    if (!value) fields[key] = list = [];
    else if (/^\[.*\]$/.test(value)) fields[key] = value.slice(1, -1).split(',').map((v) => unquote(v)).filter(Boolean);
    else if (value === 'true' || value === 'false') fields[key] = value === 'true';
    else fields[key] = unquote(value);
  }
  return { fields, body: text.slice(match[0].length) };
}
const unquote = (value: string) => value.trim().replace(/^(["'])(.*)\1$/, '$2');
