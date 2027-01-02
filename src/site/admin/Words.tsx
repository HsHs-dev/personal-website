import { useId, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent, type ReactNode } from 'react';
import { books, garden } from '../../content/house';
import { DEMOS } from '../demos';
import { PaintingPicker } from './PaintingPicker';
import { WritingHelp } from './WritingHelp';

/**
 * Words with some shape to them (Markdown), with buttons for what would otherwise have to be remembered. A whole
 * page of them (`page`) has headings, quotes and lists too, and what a room adds to them (`more`): a picture, a drawing. `rich` ones
 * have what only the Garden can show: highlights, slips of paper, code. Ctrl B, I and K do what they do everywhere,
 * and a picture that is pasted or dropped in is taken by `onPicture`, which says where it will be.
 */
export function Words({ label, hint, value, change, page = false, rich = false, notes = garden.notes, onPicture, more }: { label: string; hint: string; value: string; change: (words: string) => void; page?: boolean; rich?: boolean; /** The notes that can be linked to. */ notes?: { slug: string; title: string }[]; onPicture?: (picture: File) => Promise<string | null>; more?: (put: (line: string) => void) => ReactNode }) {
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  /** Puts marks around the chosen words (or around some to write over), and keeps them chosen. */
  const around = (before: string, after: string, words: string) => {
    const at = box.current!, { selectionStart: from, selectionEnd: to } = at, chosen = value.slice(from, to).trim() || words;
    change(value.slice(0, from) + before + chosen + after + value.slice(to));
    requestAnimationFrame(() => { at.focus(); at.setSelectionRange(from + before.length, from + before.length + chosen.length); });
  };
  /** A small card at the chosen words, or at a star where nothing is chosen; what stands on it is written next. */
  const tip = () => {
    const at = box.current!, { selectionStart: from, selectionEnd: to } = at, raw = value.slice(from, to), chosen = raw.trim(), says = 'What pops up';
    if (/[\n[\]{}]/.test(chosen)) return;
    const start = from + (raw.length - raw.trimStart().length), before = `[${chosen || '*'}]{`;
    change(value.slice(0, start) + before + says + '}' + value.slice(start + chosen.length));
    requestAnimationFrame(() => { at.focus(); at.setSelectionRange(start + before.length, start + before.length + says.length); });
  };
  /** Puts a small painting where the writing is: in the line, or, on an empty one, large on a line of its own. */
  const paint = (name: string) => {
    const at = box.current!, { selectionStart: from, selectionEnd: to } = at, before = value.slice(0, from), after = value.slice(to), mark = `:${name}:`;
    const text = (/[^\s(]$/.test(before) ? ' ' : '') + mark + (/^[\p{L}\p{N}:]/u.test(after) ? ' ' : '');
    change(before + text + after);
    requestAnimationFrame(() => { at.focus(); at.setSelectionRange(from + text.length, from + text.length); });
  };
  /** Puts a mark before every line that is chosen (or the one being written), or takes it away again. */
  const begin = (mark: string) => {
    const at = box.current!, from = value.lastIndexOf('\n', at.selectionStart - 1) + 1, next = value.indexOf('\n', at.selectionEnd), to = next < 0 ? value.length : next;
    const lines = value.slice(from, to).split('\n'), has = lines.every((line) => line.startsWith(mark)), before = from > 0 && !value.slice(0, from).endsWith('\n\n') ? '\n' : '';
    const text = (has ? '' : before) + lines.map((line) => (has ? line.slice(mark.length) : mark + line.replace(/^(#{1,6} |> |- |\d+\. )/, ''))).join('\n');
    change(value.slice(0, from) + text + value.slice(to));
    requestAnimationFrame(() => { at.focus(); at.setSelectionRange(from + text.length, from + text.length); });
  };
  /** Puts a line of its own after the paragraph that is being written, and goes on under it. */
  const put = (line: string) => {
    const at = box.current!, end = value.indexOf('\n\n', Math.max(0, at.selectionEnd - 1)), before = value.slice(0, end < 0 ? value.length : end).trimEnd(), text = (before && before + '\n\n') + line + '\n\n';
    change(text + value.slice(before.length).replace(/^\n+/, ''));
    requestAnimationFrame(() => { at.focus(); at.setSelectionRange(text.length, text.length); });
  };
  const pasted = async (files: FileList | null | undefined) => {
    const pictures = [...(files ?? [])].filter((file) => file.type.startsWith('image/'));
    const lines = (await Promise.all(pictures.map((file) => onPicture!(file)))).filter((src) => src !== null).map((src) => `![](${src})`);
    if (lines.length) put(lines.join('\n\n'));
  };
  const takes = (files: FileList | null | undefined) => !!onPicture && [...(files ?? [])].some((file) => file.type.startsWith('image/'));
  const keys = (event: KeyboardEvent) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    const does = { b: () => around('**', '**', 'bold words'), i: () => around('*', '*', 'words with a lean'), k: () => setLinking('https://') }[event.key.toLowerCase()];
    if (does) { event.preventDefault(); does(); }
  };
  const [painting, setPainting] = useState(false);
  const [helping, setHelping] = useState(false);
  const [linking, setLinking] = useState<string | null>(null);
  const link = () => {
    const url = (linking ?? '').trim();
    if (/^(https?:\/\/|\/(?!\/))[^\s()\\]+$/.test(url)) { around('[', `](${url})`, 'these words'); setLinking(null); }
  };
  return (
    <div className="room-story">
      <label htmlFor={id}>{label}</label>
      <div className="room-line" role="group" aria-label="For the words you select">
        <button type="button" className="desk-plain" onClick={() => around('**', '**', 'bold words')}><b>Bold</b></button>
        <button type="button" className="desk-plain" onClick={() => around('*', '*', 'words with a lean')}><i>Italic</i></button>
        {page && <>
          <button type="button" className="desk-plain" onClick={() => begin('## ')}>Heading</button>
          <button type="button" className="desk-plain" onClick={() => begin('> ')}>Quote</button>
          <button type="button" className="desk-plain" onClick={() => begin('- ')}>List</button>
        </>}
        {rich && <>
          <button type="button" className="desk-plain" onClick={() => around('==', '==', 'worth remembering')}>Highlight</button>
          <button type="button" className="desk-plain" title="A small card that opens at the words you select, or at a star if you select none" onClick={tip}>Tooltip</button>
          <button type="button" className="desk-plain" onClick={() => put('> [!By the way]\n> What stands on the slip.')}>Slip</button>
          <button type="button" className="desk-plain" onClick={() => { const { selectionStart, selectionEnd } = box.current!, chosen = value.slice(selectionStart, selectionEnd); if (chosen && !chosen.includes('\n')) around('`', '`', ''); else put('```c\nint main(void) { return 0; }\n```'); }}>Code</button>
          <button type="button" className="desk-plain" onClick={() => put('---')}>Break</button>
          <button type="button" className="desk-plain" onClick={() => setPainting(true)}>Icon</button>
          <select className="desk-plain" aria-label="Put in a demo" value="" onChange={(event) => { if (event.target.value) put(`![What to do with it](demo:${event.target.value})`); }}>
            <option value="">Demo…</option>
            {DEMOS.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </>}
        <button type="button" className="desk-plain" aria-expanded={linking !== null} onClick={() => setLinking(linking === null ? 'https://' : null)}>Link</button>
        <select className="desk-plain" aria-label="Link to a note or a book" value="" onChange={(event) => { if (event.target.value) around('[[', ']]', event.target.value); }}>
          <option value="">Note or book…</option>
          <optgroup label="Garden">{notes.map(({ slug, title }) => <option key={slug} value={title}>{title}</option>)}</optgroup>
          <optgroup label="Library">{books.map(({ slug, title }) => <option key={slug} value={title}>{title}</option>)}</optgroup>
        </select>
        {/* eslint-disable-next-line react-hooks/refs -- it is called when something is chosen, never while drawing. */}
        {more?.(put)}
        <button type="button" className="desk-link" aria-expanded={helping} aria-controls={helping ? id + 'help' : undefined} onClick={() => setHelping(!helping)}>How to write it</button>
      </div>
      {painting && <PaintingPicker onPick={paint} onClose={() => setPainting(false)} />}
      {helping && <WritingHelp id={id + 'help'} page={page} rich={rich} />}
      {linking !== null && (
        <div className="room-line">
          <input value={linking} type="url" dir="ltr" aria-label="Where the link goes" autoFocus onChange={(event) => setLinking(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); link(); } if (event.key === 'Escape') setLinking(null); }} />
          <button type="button" className="desk-plain" onClick={link}>Put it in</button>
        </div>
      )}
      <textarea ref={box} id={id} dir="auto" rows={Math.min(page ? 24 : 14, Math.max(page ? 8 : 5, Math.ceil(value.length / 60) + 1))} value={value} onChange={(event) => change(event.target.value)} placeholder={hint} onKeyDown={keys}
        onPaste={(event: ClipboardEvent) => { if (takes(event.clipboardData.files)) { event.preventDefault(); void pasted(event.clipboardData.files); } }} onDragOver={(event: DragEvent) => { if (onPicture && event.dataTransfer.types.includes('Files')) event.preventDefault(); }} onDrop={(event: DragEvent) => { if (takes(event.dataTransfer.files)) { event.preventDefault(); void pasted(event.dataTransfer.files); } }} />
    </div>
  );
}
