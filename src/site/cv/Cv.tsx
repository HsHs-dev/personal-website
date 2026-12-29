import { useCallback, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import '../../fonts/inter-opsz.css';
import { cvFile } from '../../content/house';
import { preloadThings, touch } from '../sound';
import { useTheme } from '../theme';
import { colour } from '../work/figures/colours';
import { Back } from '../work/Back';
import { Glass } from '../work/Glass';
import { GlassStrip } from '../work/GlassStrip';
import '../work/work.css';
import { CvContext, type Block, type Cv as Model, type Lens, type Piece } from './model';
import { proofOf } from './proofs';
import './cv.css';

const lensNames = new Set<string>(['type', 'width', 'order', 'tags', 'layers', 'motion'] satisfies Lens[]);
const tags: Record<Block['kind'], string> = { name: 'h1', title: 'p', heading: 'h2', entry: 'h3', item: 'li', text: 'p' };
/** Claims are marked in colour. Skills are many, so theirs is a quiet line. */
const claimsOf = ({ order, evidence }: Model) => order.filter((id) => !(id in evidence) && !lensNames.has(id));
const vars = (v: Record<string, string | number>) => v as CSSProperties;

const luminance = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
/** The sheet's own colours (the same as in cv.css), for the numbers it gives about itself. */
const paper = { light: ['#ffffff', '#000000', '#1f4e79'], dark: ['#1b1b1e', '#ececf0', '#8fc1ea'] } as const;

function Text({ pieces, open, onOpen, entry }: { pieces: Piece[]; open: string | null; onOpen: (id: string, mark: HTMLElement, keyboard: boolean) => void; entry: number | null }) {
  const cv = useContext(CvContext), { order, projectOf } = cv, claims = claimsOf(cv), isClaim = (id: string) => claims.includes(id);
  return pieces.map((piece, i): ReactNode => {
    const style = piece.size ? vars({ '--s': piece.size }) : undefined;
    const inner = piece.bold ? <strong>{piece.text}</strong> : piece.text;
    // A link in the middle of a sentence has only its colour to show it, so it gets a line too.
    if (piece.href) return <a key={i} className={/[^|\s]\s*$/.test(pieces[i - 1]?.text ?? '') ? 'cv-inline' : undefined} href={piece.href} style={style}>{inner}</a>;
    if (piece.mark) {
      const id = piece.mark;
      // A mark that runs over two lines is one control: its second half answers a tap, and says nothing.
      const first = pieces[i - 1]?.mark !== id;
      return (
        <span
          key={i} className={'cv-mark' + (isClaim(id) ? ' cv-mark--claim' : '')} data-mark={id} role="button" tabIndex={first ? 0 : -1} aria-expanded={open === id} aria-controls={open === id ? 'cv-proof' : undefined}
          style={vars({ '--m': order.indexOf(id), ...(isClaim(id) && { '--c': colour(claims.indexOf(id)) }) })}
          onClick={(event) => onOpen(id, event.currentTarget, event.detail === 0)}
          onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen(id, event.currentTarget, true); } }}
        >{inner}</span>
      );
    }
    const project = i === 0 && piece.bold && projectOf(entry);
    if (project && project.page) return <a key={i} className="cv-title" href={'/work/' + project.slug}>{inner}</a>;
    return piece.bold || style ? <span key={i} style={style}>{inner}</span> : piece.text;
  });
}

function Page({ still = false, open = null, lens = null, lit = null, onOpen = () => {} }: { still?: boolean; open?: string | null; lens?: string | null; lit?: number[] | null; onOpen?: (id: string, mark: HTMLElement, keyboard: boolean) => void }) {
  const { blocks, page, pageCount } = useContext(CvContext);
  const line = (block: Block, first: boolean) => block.lines.map((l, n) => (
    <span key={n} className={'cv-line' + (l.right ? ' cv-line--right' : '')} data-order={first && n === 0 ? block.key + 1 : undefined} data-tag={first && n === 0 ? tags[block.kind] : undefined} data-size={first && n === 0 ? Math.round(l.size) : undefined} style={vars({ '--x': l.x, '--y': l.y, '--s': l.size, '--i': block.key, ...(l.space && { wordSpacing: l.space + 'em' }) })}>
      <Text pieces={still ? l.pieces.map((p) => ({ ...p, mark: undefined })) : l.pieces} open={open} onOpen={onOpen} entry={block.entry} />{' '}
    </span>
  ));
  const out: ReactNode[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const props = { 'data-kind': block.kind, 'data-dim': (lit && !(block.entry !== null && lit.includes(block.entry)) && !/^skills/i.test(block.section)) || undefined };
    if (block.kind === 'item') {
      const list = [];
      for (; blocks[i]?.kind === 'item'; i++) list.push(blocks[i]);
      i--;
      out.push(<ul key={block.key} {...props}>{list.map((b) => <li key={b.key} data-kind="item"><i className="cv-bullet" aria-hidden="true" style={vars({ '--y': b.lines[0].y, '--s': b.lines[0].size })} />{line(b, true)}</li>)}</ul>);
      continue;
    }
    const Tag = (still && block.kind === 'name' ? 'p' : tags[block.kind]) as 'h1' | 'h2' | 'h3' | 'p';
    out.push(<Tag key={block.key} tabIndex={block.kind === 'name' ? -1 : undefined} {...props}>{line(block, true)}{block.kind === 'heading' && <i className="cv-rule" aria-hidden="true" style={vars({ '--y': block.lines[0].y })} />}</Tag>);
  }
  return <div className="cv-page" data-lens={lens ?? undefined} style={vars({ '--pages': pageCount, '--page-w': page.width, '--page-h': page.height })}>{out}</div>;
}

type View = 'interactive' | 'pdf';
function Bar({ view, setView }: { view: View; setView: (view: View) => void }) {
  return (
    <div className="work-bar work-bar--glass cv-bar">
      <Glass />
      <a className="pill pill--quiet cv-back" data-press="hi75-soft" href="/work"><Back />All work</a>
      <GlassStrip marked={view} role="group" aria-label="Show the CV as">
        <button type="button" data-press="hi75-soft" aria-pressed={view === 'interactive'} onClick={() => setView('interactive')}>Interactive</button>
        <button type="button" data-press="hi75-soft" aria-pressed={view === 'pdf'} onClick={() => setView('pdf')}>PDF</button>
      </GlassStrip>
      <a className="pill cv-download" data-press="hi75-soft" href="/cv.pdf" download={cvFile}>Download</a>
    </div>
  );
}

/** The file itself, in the browser's own reader. Phones have none, so there it is the plain sheet, and a button to the file. */
function Pdf() {
  const [reader] = useState(() => typeof navigator !== 'undefined' && navigator.pdfViewerEnabled && !matchMedia('(pointer: coarse)').matches);
  if (reader) return <><h1 className="visually-hidden" tabIndex={-1}>CV</h1><iframe className="cv-reader" src="/cv.pdf#view=FitH" title="My CV, as a PDF" /></>;
  return <><h1 className="visually-hidden" tabIndex={-1}>CV</h1><p className="cv-open"><a className="pill" data-press="hi75-soft" href="/cv.pdf">Open</a><a className="pill pill--quiet" data-press="hi75-soft" href="/cv.pdf" download={cvFile}>Download</a></p><div className="cv-sheet cv-sheet--still"><Page still /></div></>;
}

/** (`trial`: at the desk, a CV that is not online yet; there is no PDF to show or to take.) */
export function Cv({ trial = false }: { trial?: boolean }) {
  const cv = useContext(CvContext), { evidence } = cv;
  const [view, show] = useState<View>(() => (typeof location !== 'undefined' && new URLSearchParams(location.search).get('view') === 'pdf' ? 'pdf' : 'interactive'));
  const [open, setOpen] = useState<string | null>(null);
  const [ink, setInk] = useState<string | null>(null);
  const [width, setWidth] = useState(820);
  const [run, setRun] = useState(0);
  const theme = useTheme() === 'dark' ? 'dark' : 'light';
  const [turn, setTurn] = useState<string>();
  const from = useRef<HTMLElement | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);

  // The address says which one, so a link can lead straight to the PDF.
  function setView(next: View) {
    show(next);
    setOpen(null);
    history.replaceState(history.state, '', location.pathname + (next === 'pdf' ? '?view=pdf' : ''));
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  useEffect(preloadThings, []);
  const close = useCallback((back: boolean) => {
    touch('in');
    setOpen(null);
    setInk(null);
    setWidth(820);
    // Found again by name: "Again" draws a new sheet.
    if (back) sheet.current?.querySelector<HTMLElement>(`[data-mark="${from.current?.dataset.mark}"]`)?.focus({ preventScroll: true });
  }, []);
  const onOpen = (id: string, mark: HTMLElement, keyboard: boolean) => {
    if (id === open) { close(false); return; }
    touch('out');
    from.current = mark;
    setInk(null);
    setWidth(820);
    setOpen(id);
    // The line that was asked stays where it is, whatever the sheet does.
    setTurn(mark.getBoundingClientRect().top - (sheet.current?.getBoundingClientRect().top ?? 0) + 'px');
    if (keyboard) requestAnimationFrame(() => panel.current?.focus({ preventScroll: true }));
  };
  // Coming up from below, the card must not cover the line it answers.
  useEffect(() => {
    if (!open || matchMedia('(min-width: 1200px)').matches || !panel.current || !from.current) return;
    const card = panel.current, mark = from.current;
    // A moment later, when the page has grown the room to scroll into.
    const wait = window.setTimeout(() => {
      const gap = mark.getBoundingClientRect().bottom + 24 - (innerHeight - card.offsetHeight - 8);
      if (gap > 0) window.scrollBy({ top: gap, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }, 80);
    return () => window.clearTimeout(wait);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') close(!!panel.current?.contains(document.activeElement)); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [open, close]);

  const lens = open && lensNames.has(open) ? open : null;
  const [back, text, accent] = paper[theme];
  const proof = open ? proofOf(cv, open, { ink, setInk, width, setWidth, replay: () => setRun(run + 1), contrast: [contrast(text, back), contrast(accent, back)] }) : null;
  return (
    <div className="work cv" data-open={open ? '' : undefined}>
      {!trial && <Bar view={view} setView={setView} />}
      {view === 'pdf' ? <Pdf /> : (
        <>
          <p className="cv-hint">The same CV, awake. <span>Tap anything with a line under it.</span><a className="pill cv-take" data-press="hi75-soft" href="/cv.pdf" download={cvFile}>Download the PDF</a></p>
          <div className="cv-desk">
            <div className="cv-sheet" ref={sheet} style={vars({ ...(turn && { '--from': turn }), ...(width < 820 && { maxWidth: width + 'px' }), ...(ink && { '--cv-accent': ink }) })}>
              <Page key={run} open={open} lens={lens} lit={open && evidence[open]?.entries.length ? evidence[open].entries : null} onOpen={onOpen} />
            </div>
            {proof && (
              <aside key={open} id="cv-proof" className="cv-proof" ref={panel} tabIndex={-1} aria-label={proof.title}>
                <header><h2>{proof.title}</h2><button type="button" className="cv-close" aria-label="Close" onClick={() => close(true)}><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button></header>
                {proof.text && <p>{proof.text}</p>}
                {proof.show}
              </aside>
            )}
          </div>
        </>
      )}
    </div>
  );
}
