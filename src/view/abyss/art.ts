import { kit } from '../../abyss/kit.ts'
import type { Assets } from '../assets.ts'
import type { Tex } from '../batch.ts'
import { CELL_H, CELL_W, cellOf, COMMON, SWARM } from '../../abyss/cells.ts'
import type { Pen, Pic } from './pen.ts'

export const { worlds } = kit.Descent
export const filesOf = (c: number) => [`abyss/circle-${c}.webp`, ...COMMON, SWARM]

/** Finds the painted cells of the kit on their new pages. */
export class Sheets {
  private readonly get: (path: string) => Tex | null
  /** What the kit calls by the name of a whole sheet. */
  readonly images: Record<string, Pic> = {}
  constructor(assets: Assets) {
    this.get = (path) => assets.get(path)
    for (const [w] of worlds)
      for (const l of ['trim', 'middle'])
        this.images[`${w}-${l}`] = { tex: () => this.get(`art/${w}/${l}.webp`), x: 0, y: 0, w: 2048, h: l === 'trim' ? 1024 : 2048 } // prettier-ignore
    // The migrations draw two standing poses of every creature at the size of a hand.
    for (const c of kit.Cast)
      for (const f of [0, 1]) {
        const [x, y] = c.frames[f]!.rect
        const own = (this.images[c.sheet] ??= { tex: () => this.get(SWARM), x: 0, y: 0, w: 1024, h: 448, swap: new Map() }) // prettier-ignore
        own.swap!.set(`${x},${y}`, [((c.id * 2 + f) % 16) * 64, Math.floor((c.id * 2 + f) / 16) * 64, 64, 64])
      }
  }
  /** Part of a cell, in pixels of that cell. */
  cut(c: Pen, key: string, i: number, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number) {
    const q = cellOf(key, i)
    c.image(this.get(q.page), q.x * CELL_W + sx, q.y * CELL_H + sy, sw, sh, x, y, w, h)
  } // prettier-ignore
  tile = (c: Pen, key: string, i: number, x: number, y: number, w: number, h: number) =>
    this.cut(c, key, i, 2, 2, 508, 337, x, y, w, h)
}
