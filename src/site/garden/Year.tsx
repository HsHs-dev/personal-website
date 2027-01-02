import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { longDate, type GardenNote, type Section } from '../../content/gardenModel';
import { dayAfter, FRAMES, LABEL, monthsOf, plantOf, WEEKS, type YearOfWork } from '../../content/year';
import { Drawing } from './Plants';
import './year.css';

const some = (count: number) => (count === 0 ? 'nothing' : count === 1 ? '1 contribution' : `${count} contributions`);
const isYear = (answer: unknown): answer is YearOfWork => Array.isArray((answer as YearOfWork | null)?.days) && typeof (answer as YearOfWork).from === 'string';

/**
 * The year's bed: a plot for every day of the last twelve months, and in it what came up. A quiet day stays bare. A day
 * on which a note was planted here has a label in the earth. Point at a day, or go through them with the arrow keys, and
 * it says which day it was. Without an answer from GitHub there is no bed.
 */
export function Year({ section, icon, notes }: { section: Section; icon: string; notes: GardenNote[] }) {
  const [year, setYear] = useState<YearOfWork | null | undefined>(undefined), [up, setUp] = useState(false), [at, setAt] = useState<number | null>(null);
  const box = useRef<HTMLElement>(null), bed = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ask = () => fetch('/api/guestbook/year').then(async (res) => { const answer: unknown = res.ok ? await res.json() : null; setYear(isYear(answer) ? answer : null); }).catch(() => setYear(null));
    const near = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { near.disconnect(); void ask(); } }, { rootMargin: '900px' });
    near.observe(box.current!);
    return () => near.disconnect();
  }, []);
  // On a narrow screen the bed is wider than the page, and the latest weeks are what is seen first. It comes up once it is looked at.
  useEffect(() => {
    if (!year) return;
    bed.current!.parentElement!.scrollLeft = 9999;
    const seen = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { seen.disconnect(); setUp(true); } }, { threshold: 0.4 });
    seen.observe(bed.current!.parentElement!);
    return () => seen.disconnect();
  }, [year]);

  if (year === null) return null;
  const days = year?.days ?? [], last = days.length - 1, planted = (day: number) => notes.filter((note) => note.planted === dayAfter(year!.from, day));
  const total = days.reduce((sum, count) => sum + count, 0), busy = days.filter(Boolean).length;
  const says = (day: number) => `${longDate(dayAfter(year!.from, day))}: ${some(days[day])}${planted(day).map(({ title }) => `. I planted “${title}”`).join('')}`;
  const point = (event: PointerEvent) => {
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    const week = Math.floor(((event.clientX - left) / width) * WEEKS), day = Math.floor(((event.clientY - top) / height) * 7), now = week * 7 + day;
    if (week >= 0 && week < WEEKS && day >= 0 && day < 7 && now <= last) setAt(now);
  };
  const keys = (event: KeyboardEvent) => {
    const by = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1, PageUp: -28, PageDown: 28, Home: -Infinity, End: Infinity }[event.key];
    if (by === undefined) return;
    event.preventDefault();
    const next = Math.min(last, Math.max(0, (at ?? last) + (at === null && Number.isFinite(by) ? 0 : by)));
    setAt(next);
    const view = bed.current!.parentElement!, x = ((Math.floor(next / 7) + 0.5) / WEEKS) * bed.current!.offsetWidth;
    if (x < view.scrollLeft + 24 || x > view.scrollLeft + view.clientWidth - 24) view.scrollLeft = x - view.clientWidth / 2;
  };
  return (
    <section ref={box} className="garden-section year" aria-label={section.quiet ? section.name : undefined} aria-labelledby={section.quiet ? undefined : 'garden-' + section.id}>
      {!section.quiet && <h2 id={'garden-' + section.id} dir="auto"><Drawing of={section.icon ?? icon} />{section.name}</h2>}
      {section.line && <p className="garden-section-line" dir="auto">{section.line}</p>}
      <div className="year-view">
        <div ref={bed} className={'year-bed' + (up ? ' is-up' : '')}>
          {year && (
            <div className="year-days" role="slider" tabIndex={0} aria-label="A day of the year" aria-orientation="horizontal" aria-valuemin={0} aria-valuemax={last} aria-valuenow={at ?? last} aria-valuetext={says(at ?? last)}
              onPointerMove={point} onPointerDown={point} onPointerLeave={(event) => { if (event.pointerType === 'mouse') setAt(null); }} onKeyDown={keys} onBlur={() => setAt(null)}>
              {days.map((count, day) => {
                const label = planted(day).length > 0, plant = plantOf(count, day);
                if (plant === undefined && !label && day !== at) return null;
                const place = { '--week': Math.floor(day / 7), '--day': day % 7 } as CSSProperties;
                return (
                  <span key={day} className={'year-day' + (day === at ? ' is-at' : '')} style={place}>
                    {plant !== undefined && <i style={{ '--frame': plant / (FRAMES - 1) } as CSSProperties} />}
                    {label && <i className="is-label" style={{ '--frame': LABEL / (FRAMES - 1) } as CSSProperties} />}
                  </span>
                );
              })}
            </div>
          )}
          {year && <p className="year-months" aria-hidden="true">{monthsOf(year).map(({ week, name }) => <span key={week} style={{ '--week': week } as CSSProperties}>{name}</span>)}</p>}
        </div>
      </div>
      <p className="year-says" dir="auto">{!year ? ' ' : at !== null ? says(at) : <><strong>{total.toLocaleString('en')}</strong> contributions in a year, on <strong>{busy}</strong> days</>}</p>
    </section>
  );
}
