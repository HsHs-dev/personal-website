import { useEffect, useState } from 'react';
import { isOccasion, worn, type Dress, type Occasion } from '../../content/dress';

type Dressed = { occasion: Occasion; Wears: typeof import('./HallDress').HallDress };
/**
 * What the hall wears today, with the drawing of it, which is only loaded on such a day. Asked in the browser: the
 * page is written when the site is built, and that can be weeks earlier. `/?dress=ramadan` (fitr, adha) shows one on
 * any day.
 */
export function useDress(dress: Dress, active: boolean) {
  const [dressed, setDressed] = useState<Dressed | null>(null);
  useEffect(() => {
    if (!active) return;
    let here = true;
    const asked = new URLSearchParams(location.search).get('dress'), occasion = isOccasion(asked) ? asked : worn(dress, new Date());
    const wear = occasion ? import('./HallDress').then(({ HallDress }): Dressed => ({ occasion, Wears: HallDress }), () => null) : Promise.resolve(null);
    void wear.then((next) => { if (here) setDressed((had) => (had?.occasion === next?.occasion ? had : next)); });
    return () => { here = false; };
  }, [dress, active]);
  return dressed;
}
