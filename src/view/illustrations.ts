import type { Look } from './batch.ts'
import type { View } from './scene.ts'
export const illustrations = ['road/relics.png', 'road/witness.png', 'road/omens.png'] as const
// Native cells measured separately to keep the gutters out of the picture.
export const bounds = {
  seal: [2, 12, 6, 503, 515],
  bolt: [2, 535, 3, 475, 532],
  pillar: [2, 1044, 6, 486, 513],
  sweep: [2, 3, 558, 506, 411],
  quake: [2, 518, 541, 464, 421],
  edge: [2, 998, 620, 535, 275],
  vine: [0, 91, 0, 174, 323],
  briar: [0, 389, 0, 189, 323],
  husk: [0, 682, 0, 205, 323],
  pull: [0, 1033, 0, 117, 323],
  red: [0, 32, 330, 272, 274],
  blue: [0, 337, 330, 275, 274],
  yellow: [0, 637, 330, 275, 274],
  ice: [0, 965, 326, 257, 278],
  hart: [0, 15, 607, 305, 301],
  span: [0, 322, 668, 300, 181],
  warp: [0, 647, 620, 287, 288],
  feather: [0, 986, 607, 216, 302],
  silk: [0, 116, 916, 116, 334],
  rope: [0, 431, 917, 75, 331],
  falls: [0, 647, 915, 236, 334],
  bloodfall: [0, 970, 915, 229, 334],
  stars: [1, 6, 3, 349, 375],
  cocoon: [1, 473, 0, 166, 374],
  parcel: [1, 755, 71, 293, 267],
  claws: [1, 1116, 26, 315, 338],
  rail: [1, 12, 484, 347, 137],
  post: [1, 445, 379, 199, 352],
  shield: [1, 786, 375, 242, 346],
  alarm: [1, 1133, 400, 273, 277],
  water: [1, 30, 751, 301, 298],
  blood: [1, 394, 751, 296, 298],
  stone: [1, 756, 751, 298, 298],
  curtain: [1, 1109, 743, 317, 331],
} as const
export type Illustration = keyof typeof bounds
export function art(v: View, key: Illustration, x: number, y: number, w: number, h: number, o: Look = {}) {
  const [i, l, t, width, height] = bounds[key]
  v.b.quad(v.assets.get(illustrations[i]), l, t, width, height, x, y, w, h, o)
}
export function pool(v: View, hot: boolean, x0: number, y0: number, x1: number, y1: number, a: number, up = false) {
  if (y1 <= y0 || x1 <= x0) return
  art(v, hot ? 'blood' : 'water', (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, { a, flipY: up })
}
