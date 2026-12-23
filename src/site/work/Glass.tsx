/**
 * The glass behind the bar, after Josh W. Comeau (joshwcomeau.com/css/backdrop-filter): it reaches past the
 * bar on every side, so it takes colour from what is near it and not only from what is behind it, and
 * is then cut back to the bar's shape. A second, brighter ring of glass around it is its edge.
 */
export const Glass = () => <><i className="glass" aria-hidden="true" /><i className="glass-edge" aria-hidden="true" /></>;
