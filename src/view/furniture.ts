import type { Batch, Look, Tex } from './batch.ts'
import { PARTS } from './road-parts.ts'
const sizes = {
  table: [2.5, 1.05],
  market: [3, 1.05],
  desk: [2.5, 1.05],
  target: [1.7, 2.4],
  quadrant: [1.3, 0.8],
  arm: [0.42, 1.6],
  board: [2.6, 2.8],
  bed: [2.5, 1.35],
  plinth: [0.8, 1],
  shelf: [2.3, 2.9],
  organ: [2.5, 3.3],
  post: [0.6, 3.1],
  lift: [2.7, 3.4],
  grille: [2.2, 3],
  plaque: [2, 1.05],
  pot: [2.7, 1.35],
  weight: [0.8, 0.95],
  page: [1.2, 1.5],
  fulcrum: [1.1, 2.8],
} as const
export type PieceName = keyof typeof sizes
export class Furniture {
  private sheet: () => Tex | null
  constructor(sheet: () => Tex | null) {
    this.sheet = sheet
  }
  put(b: Batch, id: PieceName, x: number, fy: number, o: Look = {}, size = 1) {
    const [sx, sy, w, h] = PARTS[id === 'grille' ? 'grate' : id]
    const [wide, high] = sizes[id],
      tall = high * size,
      r = o.rot ?? 0
    b.quad(
      this.sheet(),
      sx,
      sy,
      w,
      h,
      x - (Math.sin(r) * tall) / 2,
      fy + (Math.cos(r) * tall) / 2,
      wide * size,
      tall,
      o,
    )
  }
}
