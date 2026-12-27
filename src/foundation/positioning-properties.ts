/** The custom properties `positionSurface` writes on a surface: its geometry, not a theme. */
export const POSITIONING_PROPERTIES: ReadonlySet<string> = new Set([
  '--tp-anchor-width',
  '--tp-anchor-height',
  '--tp-available-width',
  '--tp-available-height',
  '--tp-transform-origin',
]);

/** Frequently moving surfaces can supply a private rule for their geometry.
 * Resolve on demand because the owner's style policy can change while open. */
export const positioningStyles = new WeakMap<HTMLElement, () => CSSStyleDeclaration>();
