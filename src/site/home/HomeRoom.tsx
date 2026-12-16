import { useEffect, useRef, useState } from 'react';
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
import { ChalkLink } from './ChalkLink';
import { RugEgg } from './RugEgg';
import './home.css';

gsap.registerPlugin(useGSAP);

/** Where the floor meets the wall, as a share of the hall's height (row of four / stacked two by two). */
const HALL = { floor: 0.66, floorStacked: 0.78 };

/**
 * The home room: a quiet hall on a late afternoon. Orange sun falls in through a window the
 * visitor never sees, onto a plaster wall and four doors standing on a wooden floor with a Sadu rug.
 */
export function HomeRoom() {
  const room = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<DoorId | null>(null);

  // The afternoon outside belongs to this room only: it fades in here and out when the visitor leaves.
  useEffect(() => {
    wantAmbience(true);
    preload('door:about', 'door:work', 'door:library', 'door:garden');
    return () => wantAmbience(false);
  }, []);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.timeline({ defaults: { ease: 'power2.out' } })
        .from('.home-doors', { opacity: 0, duration: 1.1 }, 0.1)
        .from('.home-rug-egg', { opacity: 0, y: 12, duration: 0.9 }, 0.5)
        .from('.home-contact', { opacity: 0, duration: 0.8 }, 0.9)
        .from('.home-plaque', { opacity: 0, rotation: -6, duration: 0.8, ease: 'back.out(2)' }, 1.1);
    });
  }, { scope: room });

  return (
    <div className="home-room" ref={room} data-hovered={hovered ?? undefined}>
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
      <div className="home-floor" aria-hidden="true">
        <div className="home-floor-sun" />
      </div>

      {/* Door sounds come from the doors themselves, so the shared click tap stays out of it. */}
      <div data-sound="none">
        <DoorGallery
          className="home-doors"
          mood="afternoon"
          hall={HALL}
          hrefForDoor={(door) => '/' + door}
          onEnterStart={(door) => play(`door:${door}`)}
          onEnter={(door) => navigate('/' + door)}
          onHoverChange={setHovered}
          style={{ background: 'transparent' }}
        />
      </div>

      <div className="home-front">
        <RugEgg />
        <p className="home-contact">
          <ChalkLink href="/contact">Have a question or an idea? Say hello</ChalkLink>
        </p>
      </div>

      <a className="home-plaque" href="/colophon">
        <span className="home-plaque-screw" aria-hidden="true" />
        <span className="home-plaque-text">About this site</span>
        <span className="home-plaque-screw" aria-hidden="true" />
      </a>
    </div>
  );
}
