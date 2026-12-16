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
import type { DoorId } from '../../components/doors';
import { navigate } from '../useRoute';
import { play, preload, wantAmbience } from '../sound';
import { ChalkDoorLoader } from './ChalkDoorLoader';
import { ChalkLink } from './ChalkLink';
import { RugEgg } from './RugEgg';
import './home.css';

gsap.registerPlugin(useGSAP);

/** Floor kept in front of the doors, in pixels: door labels, the rug and the chalk invitation. */
const HALL = { floorSpace: 270 };

/**
 * The home room: a quiet hall on a late afternoon. Orange sun falls in through a window the
 * visitor never sees, onto a plaster wall and four doors standing on a wooden floor with a Sadu rug.
 */
export function HomeRoom({ active = true }: { active?: boolean }) {
  const room = useRef<HTMLDivElement>(null);
  // Where the window's light lands on the floor, traced by the scene from the same sun that lights the wall.
  const [floorLight, setFloorLight] = useState<[number, number][][]>([]);
  // The chalk door stays until the hall is ready, then plays its opening and removes itself.
  const [sceneReady, setSceneReady] = useState(false);
  const [loaderGone, setLoaderGone] = useState(false);
  const hideLoader = useCallback(() => setLoaderGone(true), []);
  // While a door is being entered, the page's own layers (floor, rug, chalk, plaque) get out of the camera's way.
  const [entering, setEntering] = useState(false);

  // Stable handlers: the door scene never needs to hear about a re-render of this page.
  const markReady = useCallback(() => setSceneReady(true), []);
  const followStatus = useCallback((status: string) => setEntering(status === 'entering' || status === 'arrived'), []);
  const hoverSound = useCallback((door: DoorId | null) => { if (door) play(`hover:${door}`); }, []);
  const followLayout = useCallback(({ floor, floorHeight, grid }: { floor: number; floorHeight: number; grid: boolean }) => {
    // The scene decides where the floor meets the wall; the page's floor, rug and chalk follow it.
    const node = room.current;
    if (!node) return;
    node.style.setProperty('--floor-line', `${floor}px`);
    node.style.setProperty('--floor-h', `${floorHeight}px`);
    node.dataset.layout = grid ? 'stacked' : 'row';
  }, []);

  // The afternoon outside belongs to this room only: it fades in here and out when the visitor leaves.
  useEffect(() => {
    if (!active) return;
    wantAmbience(true);
    preload('door:about', 'door:work', 'door:library', 'door:garden', 'hover:about', 'hover:work', 'hover:library', 'hover:garden');
    return () => wantAmbience(false);
  }, [active]);

  useGSAP(() => {
    if (!sceneReady) return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // clearProps: no transform may linger on these, or fixed overlays inside them get trapped.
      gsap.timeline({ defaults: { ease: 'power2.out', clearProps: 'transform,opacity' } })
        .from('.home-doors', { opacity: 0, duration: 0.6 }, 0.25)
        .from('.home-rug-egg', { opacity: 0, y: 12, duration: 0.9 }, 0.5)
        .from('.home-contact', { opacity: 0, duration: 0.8 }, 0.9)
        .from('.home-plaque', { opacity: 0, rotation: -6, duration: 0.8, ease: 'back.out(2)' }, 1.1);
    });
  }, { scope: room, dependencies: [sceneReady] });

  return (
    <div className="home-room" ref={room} data-entering={entering || undefined}>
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
          mood="afternoon"
          hall={HALL}
          resetKey={active ? 'here' : 'away'}
          maxPixelRatio={1.5}
          hrefForDoor={(door) => '/' + door}
          onEnterStart={(door) => play(`door:${door}`)}
          onEnter={(door) => navigate('/' + door)}
          onHoverChange={hoverSound}
          onFloorLight={setFloorLight}
          onHallLayout={followLayout}
          hideLoading
          onReady={markReady}
          onStatusChange={followStatus}
          style={{ background: 'transparent' }}
        />
      </div>

      <div className="home-front">
        <RugEgg />
        <p className="home-contact">
          <ChalkLink href="/contact">Have a question or an idea? Say hello</ChalkLink>
        </p>
      </div>

      {!loaderGone && <ChalkDoorLoader ready={sceneReady} onDone={hideLoader} />}

      <a className="home-plaque" href="/colophon">
        <span className="home-plaque-screw" aria-hidden="true" />
        <span className="home-plaque-text">About this site</span>
        <span className="home-plaque-screw" aria-hidden="true" />
      </a>
    </div>
  );
}
