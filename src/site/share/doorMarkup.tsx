import { renderToStaticMarkup } from 'react-dom/server';
import { doorArt, type Door } from '../doorArt';

/**
 * A room's door as SVG markup (60x96 units), for the link previews (scripts/share-cards.mjs): its frame
 * and crown, and its leaf swung a little open on the hinge, with the hall's warm light in the gap.
 */
export function doorMarkup(door: Door) {
  const { frame, crown, leaf } = doorArt[door];
  return renderToStaticMarkup(
    <g>
      {crown}
      <rect x="8" y="26" width="44" height="68" fill={frame} />
      <rect x="10" y="28" width="40" height="66" fill="#ffcf8a" />
      <rect x="10" y="28" width="40" height="66" fill="url(#door-light)" />
      {/* The leaf, open about a quarter: narrower, hinged on the left, a sliver of shadow on its edge. */}
      <g transform="translate(10 28) scale(0.74 1)">
        <g transform="translate(0 2)">{leaf}</g>
        <rect x="38" y="2" width="2" height="62" fill="#000" opacity="0.25" />
      </g>
      <rect x="4" y="93" width="52" height="3" rx="1" fill={frame} />
    </g>,
  );
}
