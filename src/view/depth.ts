/** Travel is evaluated from the actual camera position, so a reversal retraces
 * the same pixels even at variable frame rates. Below 70% of the available
 * bleed this tracks Aseprite's even-scroll reference with subpixel precision.
 * Ease out over the remaining margin of a painting that cannot tile. */
export function travel(camera: number, speed: number, bleed: number, strength: number) {
  const distance = camera * speed * strength
  const available = Math.max(0, bleed - 0.25)
  if (!available || !distance) return 0
  const coast = available * 0.3
  const excess = Math.abs(distance) - available + coast
  return excess <= 0 ? distance : Math.sign(distance) * (available - coast / (1 + excess / coast))
}
export const depthOf = (settings: { calm: boolean; parallax: number }) => (settings.calm ? 0 : settings.parallax / 100)
