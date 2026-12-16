/** The rug's drawing size, in SVG units. */
export const RUG_W = 640;
export const RUG_H = 300;
const W = RUG_W, H = RUG_H;

/** The fold's largest size, in rug units: the front left corner turns back along a 45° crease. */
export const FOLD = 190;

/**
 * Points for a fold of size s (0 = flat): the rug outline with the corner cut away, the corner
 * triangle, and the flap transform that reflects the corner across the crease (a swap of x and y
 * about the crease's start, which is exact because the crease runs at 45°).
 */
export function foldGeometry(s: number) {
  const top = H - s;
  return {
    body: `0,0 ${W},0 ${W},${H} ${s},${H} 0,${top}`,
    corner: `0,${top} 0,${H} ${s},${H}`,
    flap: `translate(0 ${top}) matrix(0 1 1 0 0 0) translate(0 ${-top})`,
    shade: `0,${top} ${s},${top} ${s},${H}`,
    crease: { x1: 0, y1: top, x2: s, y2: H },
  };
}

