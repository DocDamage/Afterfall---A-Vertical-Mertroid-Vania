import { PARTS } from './road-parts.ts'
const [x, y] = PARTS.glow
// Flat UI coverage samples the opaque centre of the light instead of allocating another texture.
export const KIT = {
  trim: PARTS.trim,
  shock: PARTS.shock,
  white: [x + 64, y + 64, 1, 1],
  hatch: PARTS.net,
  glow: PARTS.glow,
  ring: PARTS.runes,
  dash: PARTS.links,
  arrow: PARTS.arrow,
  hex: PARTS.wreath,
  fade: PARTS.shade,
  dot: PARTS.diamond,
} as const
export type KitName = keyof typeof KIT
