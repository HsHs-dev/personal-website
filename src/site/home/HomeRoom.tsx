import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import '@fontsource/sriracha/400.css';
import '@fontsource-variable/bricolage-grotesque';
import { DoorGallery } from '../../components/doors';
import { navigate } from '../useRoute';
import { play, wantBreeze } from '../sound';
import { Rug } from './Rug';
import './home.css';

gsap.registerPlugin(useGSAP);

/**
 * The home room: a quiet hall on a cozy afternoon. Low orange sun falls in through a window
 * the visitor never sees, chalk lettering on a warm plaster wall, four doors, a Sadu rug.
 */
export function HomeRoom() {
  const room = useRef<HTMLDivElement>(null);

  // The breeze belongs to this room only: it fades in here and out when the visitor leaves.
  useEffect(() => {
    wantBreeze(true);
    return () => wantBreeze(false);
  }, []);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.timeline({ defaults: { ease: 'power2.out' } })
        .from('.home-sun', { opacity: 0, duration: 1.6 }, 0)
        .from('.home-chalk-line', { clipPath: 'inset(0 100% 0 0)', duration: 1.1, stagger: 0.35, ease: 'power1.inOut' }, 0.2)
        .from('.home-doors', { opacity: 0, y: 14, duration: 0.9 }, 0.5)
        .from('.home-rug', { opacity: 0, scaleX: 0.92, duration: 0.9 }, 0.8)
        .from('.home-contact', { opacity: 0, duration: 0.8 }, 1.2);
      // The afternoon light drifts a little, as if thin clouds pass the sun.
      gsap.to('.home-sun', { x: 14, opacity: 0.82, duration: 9, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    });
  }, { scope: room });

  return (
    <div className="home-room" ref={room}>
      <svg className="home-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <filter id="chalk" x="-5%" y="-20%" width="110%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 1.75" result="holes" />
          <feComposite in="SourceGraphic" in2="holes" operator="in" result="dusty" />
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="1" seed="3" result="wobble" />
          <feDisplacementMap in="dusty" in2="wobble" scale="2.2" />
        </filter>
      </svg>

      <div className="home-wall" aria-hidden="true">
        <div className="home-sun"><span /><span /><span /><span /></div>
      </div>

      <section className="home-greeting" aria-labelledby="home-title">
        <h1 id="home-title" tabIndex={-1} className="home-chalk home-chalk-line">Hassan’s Digital Space</h1>
        <p className="home-chalk home-chalk-line home-intro">A little about me, the things I make, the things I read, and the ideas I’m still thinking through.</p>
      </section>

      {/* Door sounds come from the scene itself, so the shared click tick stays out of it. */}
      <div data-sound="none">
        <DoorGallery
          className="home-doors"
          mood="afternoon"
          hrefForDoor={(door) => '/' + door}
          onEnterStart={(door) => play(`door:${door}`)}
          onEnter={(door) => navigate('/' + door)}
          style={{ background: 'transparent' }}
        />
      </div>

      <div className="home-floor">
        <Rug className="home-rug" />
        <p className="home-contact">
          <a className="home-chalk-link" href="/contact">Have a question or an idea? Say hello</a>
          <a className="home-small-link" href="/colophon">About this site</a>
        </p>
      </div>
    </div>
  );
}
