import { useEffect, useRef, type HTMLAttributes } from 'react';

/** The buttons of a glass bar. A drop of clearer glass lies under the marked one (aria-current or aria-pressed) and flows to the next; `marked` says when that may have changed. */
export function GlassStrip({ marked, children, ...rest }: { marked: string | null } & HTMLAttributes<HTMLDivElement>) {
  const strip = useRef<HTMLDivElement>(null);
  const drop = useRef<HTMLElement>(null);
  useEffect(() => {
    const view = strip.current!, glass = drop.current!, row = glass.parentElement!;
    const link = row.querySelector<HTMLElement>('[aria-current], [aria-pressed="true"]');
    const place = (moving: boolean) => {
      if (!link) { glass.removeAttribute('data-on'); return; }
      const left = link.offsetLeft, right = row.clientWidth - left - link.offsetWidth;
      const from = parseFloat(glass.style.left);
      // It appears in place, and moves only from somewhere to somewhere else.
      if (moving && glass.dataset.on !== undefined && from !== left) glass.dataset.going = left > from ? 'right' : 'left';
      else glass.removeAttribute('data-going');
      glass.style.left = left + 'px';
      glass.style.right = right + 'px';
      glass.dataset.on = '';
    };
    place(true);
    // On a narrow screen the strip slides, and keeps the marked one in sight.
    view.scrollTo({ left: link ? link.offsetLeft - view.clientWidth / 2 + link.offsetWidth / 2 : 0, behavior: 'smooth' });
    // The type arriving changes every width.
    const width = row.clientWidth;
    const resized = new ResizeObserver(() => { if (row.clientWidth !== width) place(false); });
    resized.observe(row);
    return () => resized.disconnect();
  }, [marked]);
  return (
    <div className="work-bar-strip" ref={strip} {...rest}>
      <div className="work-bar-row">
        <i className="work-bar-drop" ref={drop} aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}
