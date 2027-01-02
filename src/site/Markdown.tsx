import { Fragment } from 'react';
import type { FocusEvent, PointerEvent, ReactNode } from 'react';
import type { Block, Inline } from '../content/markdown';
import type { LinkTarget } from '../content/gardenModel';
import { Demo } from './Demo';
import { demoOf } from './demos';
import { Code } from './Code';
import { CopyCode } from './CopyCode';
import { Moving } from './Moving';
import { usePicture } from './pictures';
import { paintedAt, paintingOf } from '../content/paintbox';
import { Painting } from './garden/Painting';
import { Tip } from './Tip';

/** How [[links]] are shown: where they lead (or nothing, for one not planted yet), and an optional peek. */
export type Links = {
  resolve: (target: string) => LinkTarget | undefined;
  peek?: (note: NonNullable<LinkTarget['note']> | undefined, anchor: HTMLElement | null) => void;
  /** Where nothing can pop up (the feed), a card's words stand in the text, in brackets. */
  plain?: boolean;
};

/** A picture named in a note: a file in public/garden/images, or a full address. */
const pictureSrc = (src: string) => (/^(https?:)?\/|^\//.test(src) ? src : '/garden/images/' + src);

const arabic = /(\p{Script=Arabic}(?:[\p{Script=Arabic}\p{M}\d\s،؛.,:!-]*[\p{Script=Arabic}؟])?)/u;
/** Arabic words inside a Latin sentence, marked as such: they read right to left, and are read aloud in Arabic. */
const withArabic = (text: string): ReactNode => (/\p{Script=Latin}/u.exec(text)?.index ?? Infinity) < text.search(arabic)
  ? text.split(arabic).map((part, i) => (i % 2 ? <span key={i} lang="ar" dir="rtl">{part}</span> : part)) : text;

export function Pieces({ pieces, links }: { pieces: Inline[]; links?: Links }) {
  return (
    <>
      {pieces.map((piece, i) => {
        switch (piece.kind) {
          case 'text': return <Fragment key={i}>{withArabic(piece.text)}</Fragment>;
          case 'strong': return <strong key={i}>{piece.text}</strong>;
          case 'em': return <em key={i}>{piece.text}</em>;
          case 'code': return <code key={i}>{piece.text}</code>;
          case 'mark': return <mark key={i}>{withArabic(piece.text)}</mark>;
          case 'link': return <a key={i} href={piece.href} {...(/^https?:/.test(piece.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{piece.text}</a>;
          case 'painting':
            // (Words that only look like one stay as they were written.)
            if (!paintingOf(piece.name)) return <Fragment key={i}>:{piece.name}:</Fragment>;
            return links?.plain ? <img key={i} src={paintedAt(piece.name)} alt="" width={40} height={40} /> : <Painting key={i} of={piece.name} />;
          case 'tip': {
            const card = <Pieces pieces={piece.note} links={links && { resolve: links.resolve }} />;
            return links?.plain ? <Fragment key={i}>{piece.text} ({card})</Fragment> : <Tip key={i} words={piece.text}>{card}</Tip>;
          }
          case 'wiki': {
            const found = links?.resolve(piece.target);
            if (!found) return <span key={i} className="wiki-link is-missing" title="Not planted yet">{piece.text}</span>;
            const show = links?.peek && found.note
              ? {
                  onPointerEnter: (event: PointerEvent<HTMLAnchorElement>) => { if (event.pointerType === 'mouse') links.peek!(found.note, event.currentTarget); },
                  onPointerLeave: () => links.peek!(undefined, null),
                  onFocus: (event: FocusEvent<HTMLAnchorElement>) => links.peek!(found.note, event.currentTarget),
                  onBlur: () => links.peek!(undefined, null),
                }
              : {};
            return <a key={i} className={'wiki-link' + (found.book ? ' is-book' : '')} href={found.href} {...show}>{piece.text}</a>;
          }
        }
      })}
    </>
  );
}

/** A line of nothing but paintings: they are the picture there, and stand large. */
const onlyPaintings = (rows: Inline[][]) => { const pieces = rows.flat().filter((piece) => piece.kind !== 'text' || piece.text.trim()); return pieces.length > 0 && pieces.every((piece) => piece.kind === 'painting' && paintingOf(piece.name)); };

const lines = (rows: Inline[][], links?: Links) => rows.map((row, i) => <span key={i}>{i > 0 && <br />}<Pieces pieces={row} links={links} /></span>);

/** A page may show its pictures its own way (the Work room's figures); returning undefined leaves it to the usual one. */
export type Picture = (block: Extract<Block, { kind: 'image' }>) => ReactNode | undefined;

function BlockView({ block, links, picture }: { block: Block; links?: Links; picture?: Picture }): ReactNode {
  switch (block.kind) {
    case 'rule': return <hr />;
    case 'heading': {
      const Tag = block.level === 2 ? 'h2' : 'h3';
      return <Tag id={block.id} dir="auto"><Pieces pieces={block.content} links={links} /></Tag>;
    }
    case 'paragraph': return <p dir="auto" className={onlyPaintings(block.lines) ? 'md-paintings' : undefined}>{onlyPaintings(block.lines) ? <Pieces pieces={block.lines.flat().filter(({ kind }) => kind === 'painting')} links={links} /> : lines(block.lines, links)}</p>;
    case 'quote':
      return (
        <figure className="md-quote">
          <blockquote dir="auto">{block.lines.map((line, i) => <p key={i}><Pieces pieces={line} links={links} /></p>)}</blockquote>
          {block.by && <figcaption dir="auto">— <Pieces pieces={block.by} links={links} /></figcaption>}
        </figure>
      );
    case 'aside': return <aside className="md-aside"><p className="md-aside-title" dir="auto">{block.title}</p>{block.lines.map((line, i) => <p key={i} dir="auto"><Pieces pieces={line} links={links} /></p>)}</aside>;
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return <Tag dir="auto">{block.items.map((item, i) => <li key={i}><Pieces pieces={item} links={links} /></li>)}</Tag>;
    }
    case 'code':
      return <div className="md-code-box"><pre className="md-code" data-lang={block.lang || undefined} dir="ltr" tabIndex={0}><Code text={block.text} lang={block.lang} /></pre><CopyCode text={block.text} /></div>;
    case 'image':
      return picture?.(block) ?? (demoOf(block.src) ? <Demo name={demoOf(block.src)!} says={block.alt} /> : <PictureView block={block} />);
  }
}
function PictureView({ block }: { block: Extract<Block, { kind: 'image' }> }) {
  const { src, width, height, moving } = usePicture()(pictureSrc(block.src));
  return (
    <figure className="md-picture">
      {moving ? <Moving src={src} moving={moving} alt={block.alt} width={width} height={height} /> : <img src={src} alt={block.alt} width={width} height={height} loading="lazy" decoding="async" />}
      {block.caption && <figcaption dir="auto">{block.caption}</figcaption>}
    </figure>
  );
}

/** Markdown blocks, as the page shows them. */
export function Markdown({ blocks, links, className, picture }: { blocks: Block[]; links?: Links; className?: string; picture?: Picture }) {
  return <div className={'md' + (className ? ' ' + className : '')}>{blocks.map((block, i) => <BlockView key={i} block={block} links={links} picture={picture} />)}</div>;
}
