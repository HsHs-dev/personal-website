import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import '@fontsource/sriracha/400.css';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource/lilita-one/400.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource-variable/fraunces';
import { DoorGallery } from '../../components/doors';
import type { DoorId } from '../../components/doors/types';
import { navigate } from '../useRoute';
import { play, preload, wantAmbience } from '../sound';
import { ChalkDoorLoader } from './ChalkDoorLoader';
import { ChalkLink } from './ChalkLink';
import { RugEgg } from './RugEgg';
import { SideWall } from './SideWall';
import type { HallLayout } from './SideWall';
import { useTheme } from '../theme';
import './home.css';

gsap.registerPlugin(useGSAP);

/**
 * Floor kept in front of the doors, in pixels (door labels, the rug and the chalk invitation), and the
 * strip of the stage the right-hand wall takes.
 */
const HALL = {
  floorSpace: 330,
  side: (width: number, grid: boolean) => Math.round(grid ? Math.max(58, width * 0.15) : Math.min(260, Math.max(150, width * 0.14))),
};

/**
 * The home room: a quiet hall on a late afternoon. Orange sun falls in through a window the
 * visitor never sees, onto a plaster wall and four doors standing on a wooden floor with a Sadu rug.
 */
export function HomeRoom({ active = true, exitFrom = null }: { active?: boolean; exitFrom?: DoorId | null }) {
  const room = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const [layout, setLayout] = useState<HallLayout | null>(null);
  // Where the window's light lands on the floor, traced by the scene from the same sun that lights the wall.
  const [floorLight, setFloorLight] = useState<[number, number][][]>([]);
  // The chalk door stays until the hall is ready, then plays its opening and removes itself.
  const [sceneReady, setSceneReady] = useState(false);
  const [loaderGone, setLoaderGone] = useState(false);
  const hideLoader = useCallback(() => setLoaderGone(true), []);
  // While a door is being entered, the page's own layers (floor, rug, chalk, plaque) get out of the camera's way.
  const [entering, setEntering] = useState(false);
  // Coming back out of a room the page's layers start where an entry left them and glide back.
  const [snap, setSnap] = useState(false);

  // Stable handlers: the door scene never needs to hear about a re-render of this page.
  const markReady = useCallback(() => setSceneReady(true), []);
  const followStatus = useCallback((status: string) => {
    if (status === 'exiting') {
      // Start where an entry left them (no transition), then glide back as the camera clears the doorway.
      setSnap(true); setEntering(true);
      requestAnimationFrame(() => requestAnimationFrame(() => setSnap(false)));
      window.setTimeout(() => setEntering(false), 320);
      return;
    }
    setEntering(status === 'entering' || status === 'arrived');
  }, []);
  const followLayout = useCallback(({ floor, floorHeight, grid, side }: { floor: number; floorHeight: number; grid: boolean; side: number }) => {
    // The scene decides where the floor meets the wall; the page's floor, rug and chalk follow it.
    const node = room.current;
    if (!node) return;
    node.style.setProperty('--floor-line', `${floor}px`);
    node.style.setProperty('--floor-h', `${floorHeight}px`);
    node.style.setProperty('--side', `${side}px`);
    node.dataset.layout = grid ? 'stacked' : 'row';
    setLayout({ width: node.clientWidth, height: node.clientHeight, floor, side, grid });
  }, []);

  // The afternoon outside belongs to this room only: it fades in here and out when the visitor leaves.
  useEffect(() => {
    if (!active) return;
    wantAmbience(theme === 'dark' ? 'hall-night' : 'hall');
    preload('door:about', 'door:work', 'door:library', 'door:garden');
    return () => wantAmbience(null);
  }, [active, theme]);

  // The door you come back out of is heard closing.
  useEffect(() => {
    if (active && exitFrom) play(`door:${exitFrom}`);
  }, [active, exitFrom]);

  useGSAP(() => {
    if (!sceneReady) return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // clearProps: no transform may linger on these, or fixed overlays inside them get trapped.
      gsap.timeline({ defaults: { ease: 'power2.out', clearProps: 'transform,opacity' } })
        .from('.home-doors', { opacity: 0, duration: 0.6 }, 0.25)
        .from('.home-rug-egg', { opacity: 0, y: 12, duration: 0.9 }, 0.5)
        .from('.home-contact', { opacity: 0, duration: 0.8 }, 0.9)
        .from('.side-wall', { opacity: 0, duration: 0.8 }, 0.3);
    });
  }, { scope: room, dependencies: [sceneReady] });

  const plaque = (
    <a className="home-plaque" href="/colophon">
      <span className="home-plaque-screw" aria-hidden="true" />
      <span className="home-plaque-text">About this site</span>
      <span className="home-plaque-screw" aria-hidden="true" />
    </a>
  );

  return (
    <div className="home-room" ref={room} data-entering={entering || undefined} data-snap={snap || undefined}>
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

      <h1 id="home-title" tabIndex={-1} className="home-visually-hidden">Hassan’s Digital Space</h1>

      {/* The floor sits behind the doors; the scene draws the wall, the doors and their shadows over it. */}
      <div className="home-floor" aria-hidden="true" />
      <svg className="home-floor-light" aria-hidden="true" focusable="false">
        <defs><filter id="floor-light-soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5" /></filter></defs>
        <g filter="url(#floor-light-soft)">
          {floorLight.map((pane, i) => <polygon key={i} points={pane.map((p) => p.join(',')).join(' ')} />)}
        </g>
      </svg>

      {/* Door sounds come from the doors themselves, so the shared click tap stays out of it. */}
      <div data-sound="none">
        <DoorGallery
          className="home-doors"
          mood={theme === 'dark' ? 'night' : 'afternoon'}
          hall={HALL}
          resetKey={active ? 'here' : 'away'}
          exitFrom={exitFrom}
          maxPixelRatio={1.5}
          hrefForDoor={(door) => '/' + door}
          onEnterStart={(door) => play(`door:${door}`)}
          onEnter={(door) => navigate('/' + door)}
          onFloorLight={setFloorLight}
          onHallLayout={followLayout}
          hideLoading
          onReady={markReady}
          onStatusChange={followStatus}
          style={{ background: 'transparent' }}
        />
      </div>

      {/* The brass plaque: on the side wall when there is room, else top left of the back wall. */}
      {layout && <SideWall layout={layout} theme={theme}>{plaque}</SideWall>}
      {layout?.grid && <div className="home-plaque-corner">{plaque}</div>}

      <div className="home-front">
        <RugEgg />
        <p className="home-contact">
          <ChalkLink href="/contact">Have a question or an idea? Say hello</ChalkLink>
        </p>
      </div>

      {!loaderGone && <ChalkDoorLoader ready={sceneReady} onDone={hideLoader} />}


    </div>
  );
}
