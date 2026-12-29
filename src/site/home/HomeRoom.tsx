import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { createPortal } from 'react-dom';
import type { CSSProperties } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import '../../fonts/sriracha-400.css';
import '../../fonts/bricolage-grotesque.css';
import '../../fonts/lilita-one-400.css';
import '../../fonts/barlow-condensed-600.css';
import '../../fonts/cormorant-garamond-500-italic.css';
import '../../fonts/cormorant-garamond-600.css';
import '../../fonts/cormorant-garamond-600-italic.css';
import '../../fonts/clock.css';
import '../../fonts/aref-ruqaa-400.css';
import '../../fonts/aref-ruqaa-700.css';
import '../../fonts/fraunces.css';
import { HallPaper } from '../paper/Newspaper';
import { asksRings, theBell, theDress, thePaper, type Guests } from '../paper/facts';
import { DoorGallery } from '../../components/doors';
import type { DoorGalleryHandle, DoorId, HallReport } from '../../components/doors/types';
import { navigate } from '../useRoute';
import { play, preload, preloadThings, touch, wantAmbience } from '../sound';
import { Doorbell } from './Doorbell';
import { useDress } from './useDress';
import { askRings, useDoorbell } from './useDoorbell';
import { ChalkDoorLoader } from './ChalkDoorLoader';
import { FloorScreen, WallScreen } from './HallScreen';
import { NukeButton } from './NukeButton';
import { theTelevision } from '../tv/television';
import { ChalkLink } from './ChalkLink';
import { pageTurn, preloadPageTurn } from '../guestbook/pageSound';
import { RugEgg } from './RugEgg';
import { HallSign } from './HallSign';
import { toggleTheme, useTheme } from '../theme';
import { usePullChain } from '../pullChain';
import type { ClockRect } from './ClockView';
import './home.css';
import './home-first-paint.css';
import { preloadRoute } from '../pages';
import pictures from './hall-pictures.json';
import { HALL, picture, placeHall, SIGN_ON_FLOOR, WITH_PAPER } from './placeHall';

// The clock, taken down to look at: its own little 3D view, loaded only when someone clicks the clock.
// (Loaded by hand rather than with React.lazy: Suspense holds new content back for up to 300 ms,
// which the clock would spend sitting on the wall after the click.)
type ClockViewProps = { from: ClockRect; night: boolean; onClosed: () => void };
let ClockView: ComponentType<ClockViewProps> | null = null;
const loadClockView = () => import('./ClockView').then((module) => { ClockView = module.default; });

gsap.registerPlugin(useGSAP);

/**
 * The home room: a quiet hall on a late afternoon. Orange sun falls in through a window the
 * visitor never sees, onto a plaster wall and four doors standing on a wooden floor with a Sadu rug.
 */
/** Whether the newspaper lies on the phones' floor too, which is then that much longer. */
const onPhones = thePaper.shown && thePaper.phones;

export function HomeRoom({ active = true, exitFrom = null }: { active?: boolean; exitFrom?: DoorId | null }) {
  const room = useRef<HTMLDivElement>(null);
  const gallery = useRef<DoorGalleryHandle>(null);
  const theme = useTheme();
  const [report, setReport] = useState<HallReport | null>(null);
  const [tv] = useState(() => (typeof document === 'undefined' ? undefined : theTelevision()));
  const [clockLook, setClockLook] = useState<ClockRect | null>(null);
  const here = useRef(active);
  useEffect(() => { here.current = active; }, [active]);
  const lookAtClock = useCallback((rect: ClockRect) => {
    // (The visitor may have left the hall while it loaded: then it stays on its wall.)
    void loadClockView().then(() => { if (here.current) { setClockLook(rect); gallery.current?.setClockAway(true); } });
  }, []);
  const clockBack = useCallback(() => {
    gallery.current?.setClockAway(false);
    setClockLook(null);
    // Back to where the visitor was: the clock on the wall.
    room.current?.querySelector<HTMLElement>('.hall-clock')?.focus({ preventScroll: true });
  }, []);
  // Leaving the hall (the back button, say) while looking at the clock: it goes straight back up.
  if (!active && clockLook) setClockLook(null);
  useEffect(() => { if (!active) gallery.current?.setClockAway(false); }, [active]);
  // Where the window's light lands on the floor, traced by the scene from the same sun that lights the wall.
  const [floorLight, setFloorLight] = useState<[number, number][][]>([]);
  // The chalk door stays until the hall is ready, then plays its opening and removes itself.
  const [sceneReady, setSceneReady] = useState(false);
  // No WebGL (old graphics drivers, iPhone Lockdown Mode): the hall becomes a plain page of door links.
  const [noScene, setNoScene] = useState(false);
  const [loaderGone, setLoaderGone] = useState(false);
  const hideLoader = useCallback(() => setLoaderGone(true), []);
  // The guest book's lectern: in a row the scene draws it right of the Garden door; stacked, a picture
  // of it stands on the floor under the doors.
  // Coming near the lectern rustles its pages (not again until the pointer has been away a moment).
  // Only on arriving: the focus a click brings (pointer already there) is not a second arrival.
  const rustled = useRef(0);
  const near = useRef(false);
  const nearLectern = (on: boolean) => {
    gallery.current?.hoverLectern(on);
    if (on) preloadThings(); // it will be heard if it is taken
    if (on && !near.current && performance.now() - rustled.current > 700) pageTurn(0.5);
    if (!on && near.current) rustled.current = performance.now();
    near.current = on;
  };
  // The newest guests' names, written on the open book's right-hand page; and the newspaper has the last of them.
  const [guests, setGuests] = useState<Guests | null>(null);
  useEffect(() => {
    if (!sceneReady && !noScene) return;
    const controller = new AbortController();
    fetch('/api/guestbook/pages?limit=7', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { pages?: { name: string }[]; total?: number } | null) => { if (!data?.pages) return; const names = data.pages.map((p) => p.name); gallery.current?.setGuests(names); setGuests((had) => ({ ...had, names, total: data.total ?? names.length })); })
      .catch(() => undefined);
    if (asksRings(thePaper)) void askRings(controller.signal).then((rings) => { if (rings) setGuests((had) => ({ names: [], total: 0, ...had, rings })); });
    return () => controller.abort();
  }, [sceneReady, noScene]);
  const dressed = useDress(theDress, active);
  const doorbell = useDoorbell(theBell, sceneReady || noScene);

  // Everything in its place before the 3D exists, under the hall's own picture (placeHall). Kept up with
  // the window and the day until the scene takes over.
  useLayoutEffect(() => {
    const node = room.current;
    if (!node || sceneReady) return;
    placeHall(node);
    const watch = new ResizeObserver(() => placeHall(node));
    watch.observe(node);
    return () => watch.disconnect();
  }, [sceneReady, theme]);

  // Stable handlers: the door scene never needs to hear about a re-render of this page.
  const markReady = useCallback(() => setSceneReady(true), []);
  const followLayout = useCallback((next: HallReport) => {
    // The scene decides where the floor meets the wall; the page's floor, rug and chalk follow it.
    const node = room.current;
    if (!node) return;
    node.style.setProperty('--floor-line', `${next.floor}px`);
    node.style.setProperty('--floor-h', `${next.floorHeight}px`);
    node.style.setProperty('--side', `${next.side}px`);
    node.dataset.layout = next.grid ? 'stacked' : 'row';
    node.dataset.sign = !next.grid && node.clientWidth >= SIGN_ON_FLOOR ? 'floor' : 'top';
    setReport(next);
  }, []);
  /**
   * Going into a door and coming back out, the page's own layers move with the camera, frame by frame:
   * the floor slides away under it (and back), and what lies on the floor fades as the doorway nears.
   */
  const followTravel = useCallback((travel: number) => {
    const node = room.current;
    if (!node) return;
    const floor = node.querySelector<HTMLElement>('.home-floor');
    if (floor) floor.style.transform = travel ? `translateY(${(travel * 70).toFixed(2)}%) scaleX(${(1 + travel * 0.6).toFixed(3)})` : '';
    const fade = travel ? String(Math.max(0, 1 - travel * 3.2).toFixed(3)) : '';
    node.querySelectorAll<HTMLElement>('.hall-dress, .home-front, .home-floor-light, .hall-sign, .home-plaque-floor, .hall-paper-beside, .hall-controls').forEach((layer) => { layer.style.opacity = fade; });
    if (travel) node.dataset.entering = ''; else delete node.dataset.entering;
  }, []);

  // The lamp's chain, the house's day and night switch: grab it and draw it down, or just click it.
  const lampChain = usePullChain({
    onToggle: toggleTheme,
    onMove: (amount, side) => gallery.current?.holdChain(amount, side),
    onRelease: () => gallery.current?.releaseChain(),
    onTug: () => gallery.current?.pullChain(),
  });

  // The afternoon outside belongs to this room only: it fades in here and out when the visitor leaves.
  useEffect(() => {
    if (!active) return;
    wantAmbience(theme === 'dark' ? 'hall-night' : 'hall');
    preload('door:about', 'door:work', 'door:library', 'door:garden');
    preloadPageTurn();
    return () => wantAmbience(null);
  }, [active, theme]);

  // On a computer (a mouse or trackpad), get the clock's closer look ready in idle time once the hall is
  // up, so the first click on the clock opens at once. On touch screens it waits for the clock to be touched.
  useEffect(() => {
    if (!sceneReady || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 1500));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = idle(prepare, { timeout: 6000 });
    return () => cancel(id);
  }, [sceneReady]);

  // The door you come back out of is heard closing.
  useEffect(() => {
    if (active && exitFrom) play(`door:${exitFrom}`);
  }, [active, exitFrom]);

  useGSAP(() => {
    // Under the hall's picture everything has been there from the start: nothing to bring in.
    if (!sceneReady || room.current?.dataset.picture !== undefined) return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // clearProps: no transform may linger on these, or fixed overlays inside them get trapped.
      gsap.timeline({ defaults: { ease: 'power2.out', clearProps: 'transform,opacity' } })
        .from('.home-doors', { opacity: 0, duration: 0.6 }, 0.25)
        .from('.home-rug-egg', { opacity: 0, y: 12, duration: 0.9 }, 0.5)
        .from('.home-contact', { opacity: 0, duration: 0.8 }, 0.9)
        .from('.hall-sign', { opacity: 0, y: 10, duration: 0.8 }, 0.35);
    });
  }, { scope: room, dependencies: [sceneReady] });

  const plaque = (
    <>
      <a className="home-plaque" href="/colophon">
        <span className="home-plaque-screw" aria-hidden="true" />
        <span className="home-plaque-text">About this site</span>
        <span className="home-plaque-screw" aria-hidden="true" />
      </a>
      <Doorbell of={doorbell} />
    </>
  );

  return (
    <div className="home-room" ref={room} data-paper={onPhones || undefined} data-scene={noScene ? 'none' : undefined} data-live={sceneReady || undefined}>
      <svg className="home-defs" width="0" height="0" aria-hidden="true" focusable="false">
        {/* Chalk: the stroke is eaten by fine grain and wobbles slightly, like dusty chalk on wood. */}
        <filter id="chalk" x="-5%" y="-20%" width="110%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="7" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.55" result="holes" />
          <feComposite in="SourceGraphic" in2="holes" operator="in" result="dusty" />
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="1" seed="3" result="wobble" />
          <feDisplacementMap in="dusty" in2="wobble" scale="2" />
        </filter>
      </svg>

      <HallSign plaque={plaque} />

      {/* The floor sits behind the doors; the scene draws the wall, the doors and their shadows over it. */}
      <div className="home-floor" aria-hidden="true" />
      <svg className="home-floor-light" aria-hidden="true" focusable="false">
        <defs><filter id="floor-light-soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5" /></filter></defs>
        <g filter="url(#floor-light-soft)">
          {floorLight.map((pane, i) => <polygon key={i} points={pane.map((p) => p.join(',')).join(' ')} />)}
        </g>
      </svg>

      {/* The hall as it will look, there at once; the 3D scene fades in over it when it is ready. */}
      <div className="hall-picture" aria-hidden="true"><div className="hall-picture-back" /><div className="hall-picture-book" /><div className="hall-picture-side" /></div>

      {/* Door sounds come from the doors themselves, so the shared click tap stays out of it. */}
      <div data-sound="none">
        <DoorGallery
          ref={gallery}
          className="home-doors"
          mood={theme === 'dark' ? 'night' : 'afternoon'}
          hall={onPhones ? WITH_PAPER : HALL}
          television={tv}
          resetKey={active ? 'here' : 'away'}
          exitFrom={exitFrom}
          maxPixelRatio={1.5}
          hrefForDoor={(door) => '/' + door}
          // The room's code loads during the walk through its door, so it is there when the doorway fills.
          onEnterStart={(door) => { play(`door:${door}`); void preloadRoute('/' + door).catch(() => undefined); }}
          onEnter={(door) => navigate('/' + door)}
          onFloorLight={setFloorLight}
          onHallLayout={followLayout}
          hideLoading
          onReady={markReady}
          onFallback={setNoScene}
          onTravel={followTravel}
          style={{ background: 'transparent' }}
        />
      </div>

      {/* Lanterns in Ramadan, flags at the Eids; most of the year nothing, and then none of its code is loaded. */}
      {dressed && !noScene && <dressed.Wears occasion={dressed.occasion} hall={onPhones ? WITH_PAPER : HALL} />}

      {/* The side wall's clock and lamp are drawn by the scene; these are the page's controls over them. */}
      {report && sceneReady && (
        <div className="hall-controls">
          {report.clock && <HallClock rect={report.clock.rect} away={!!clockLook} onLook={lookAtClock} />}
          {report.lamp && (
            <button
              className="hall-lamp-chain"
              type="button"
              aria-pressed={theme === 'dark'}
              aria-label={theme === 'dark' ? 'Pull the lamp chain: switch to daytime' : 'Pull the lamp chain: switch to night'}
              title={theme === 'dark' ? 'Daytime' : 'Night'}
              style={{ left: report.lamp.x, top: report.lamp.y, width: report.lamp.width, height: report.lamp.height }}
              {...lampChain}
            />
          )}
          {report.nuke && (
            <NukeButton
              active={active} className="hall-nuke" style={{ left: report.nuke.left, top: report.nuke.top, width: report.nuke.width, height: report.nuke.height }}
              onHover={(on) => gallery.current?.hoverNuke(on)} onArm={(on) => gallery.current?.armNuke(on)}
            />
          )}
          {report.television && <WallScreen rect={report.television} />}
          {report.lectern && (
            <a
              className="hall-guestbook"
              href="/guestbook"
              onClick={() => touch('take')}
              aria-label="Guest book: sign it, draw in it, read who came before you"
              style={{ left: report.lectern.left, top: report.lectern.top, width: report.lectern.width, height: report.lectern.height }}
              onPointerEnter={() => nearLectern(true)}
              onPointerLeave={() => nearLectern(false)}
              onFocus={() => nearLectern(true)}
              onBlur={() => nearLectern(false)}
            >
              <span className="hall-guestbook-label" aria-hidden="true">Guest book</span>
            </a>
          )}
        </div>
      )}
      {/* Narrow screens: the plaque lies bottom left on the floor (the sign has the top). */}
      <div className="home-plaque-floor"><div>{plaque}</div></div>

      <HallPaper paper={thePaper} guests={guests} active={active} place="beside" />

      <div className="home-front">
        {/* (Shown when the doors are stacked, or there is no scene: home.css.) */}
        <div className="hall-floor-things">
        <a className="hall-guestbook-floor" href="/guestbook" onClick={() => touch('take')} onPointerEnter={(e) => { if (e.pointerType === 'mouse') nearLectern(true); }} onPointerLeave={() => nearLectern(false)}>
          <span className="hall-guestbook-picture"><img src={picture(theme === 'dark' ? 'lectern-night' : 'lectern-day')} alt="" width={pictures.lectern.width} height={pictures.lectern.height} loading="lazy" /></span>
          <span className="hall-guestbook-sign">Sign the guest book</span>
        </a>
        <FloorScreen active={active && (!!report?.grid || noScene)} />
        </div>
        <HallPaper paper={thePaper} guests={guests} active={active} place="stacked" />
        <RugEgg active={active} />
        <p className="home-contact">
          <ChalkLink href="/contact">Have a question or an idea? Say hello</ChalkLink>
        </p>
        {/* The red button, where there is no wall for it. (Shown like the floor's other things: home.css.) */}
        <div className="hall-nuke-floor">
          <NukeButton active={active} className="hall-nuke">
            <img src={picture(theme === 'dark' ? 'nuke-night' : 'nuke-day')} alt="" width={pictures.nuke.width} height={pictures.nuke.height} loading="lazy" />
          </NukeButton>
        </div>
      </div>

      {active && clockLook && ClockView && createPortal(
        <ClockView from={clockLook} night={theme === 'dark'} onClosed={clockBack} />,
        document.body,
      )}

      {!loaderGone && <ChalkDoorLoader ready={sceneReady} onDone={hideLoader} />}


    </div>
  );
}

const spokenTime = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Riyadh', hour: 'numeric', minute: '2-digit' });

/** The clock's time, for anyone who cannot see it: a label laid over the clock the scene draws. */
// Get the closer look ready while the pointer is on its way to the clock, so it opens at once.
const prepare = () => {
  void loadClockView();
  void import('./clockEngine').then((module) => module.prepareClock());
};

function HallClock({ rect, away, onLook }: { rect: { left: number; top: number; width: number; height: number }; away: boolean; onLook: (rect: ClockRect) => void }) {
  const [time, setTime] = useState(() => spokenTime.format(new Date()));
  useEffect(() => {
    const timer = window.setInterval(() => setTime(spokenTime.format(new Date())), 15000);
    return () => clearInterval(timer);
  }, []);
  return (
    <button
      className="hall-clock"
      type="button"
      aria-label={`The wall clock, showing my time in Riyadh: ${time}. Take it down for a closer look`}
      title="My time in Riyadh"
      aria-haspopup="dialog"
      aria-expanded={away}
      style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height } as CSSProperties}
      onPointerEnter={prepare}
      onFocus={prepare}
      onClick={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        onLook({ left: box.left, top: box.top, width: box.width, height: box.height });
      }}
    />
  );
}
