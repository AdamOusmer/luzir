export const openingMs = 2100;

// Horizontal position of the opening light, in viewport widths.
// `firstLight` in light.frag follows the same curve.
export function firstLightAt(ms: number) {
  const t = Math.min(1, Math.max(0, ms / openingMs / .7));
  return -.03 + 1.15 * (.2 * t + .8 * t * t * (3 - 2 * t));
}

export function firstLightReaches(x: number) {
  let ms = 0;
  while (ms < openingMs && firstLightAt(ms) < x) ms += 8;
  return ms;
}
