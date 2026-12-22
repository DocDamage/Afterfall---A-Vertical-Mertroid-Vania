import type { Batch, Tex } from './batch.ts'
import type { Sheet } from './assets.ts'

export interface Fx {
  clip: string
  x: number
  y: number
  vx: number
  vy: number
  size: number
  rot: number
  flip: boolean
  tint: number
  add: number
  a: number
  t: number
  life: number
  /** Cosmetic effects are dropped first when the pool is full. */
  minor: boolean
}

/** Short presentation-only sprites. Pausing the game pauses them. */
export class Effects {
  list: Fx[] = []
  cap = 160
  spawn(clip: string, x: number, y: number, o: Partial<Fx> = {}) {
    if (this.list.length >= this.cap) {
      const i = this.list.findIndex((f) => f.minor)
      if (i >= 0) this.list.splice(i, 1)
      else if (o.minor) return
      else this.list.shift()
    }
    this.list.push({
      clip, x, y, vx: 0, vy: 0, size: 2.4, rot: 0, flip: false, tint: 0xffffff, add: 0, a: 1, t: 0, life: 0.42, minor: false, ...o,
    }) // prettier-ignore
  }
  step(dt: number) {
    for (const f of this.list) {
      f.t += dt
      f.x += f.vx * dt
      f.y += f.vy * dt
    }
    this.list = this.list.filter((f) => f.t < f.life)
  }
  shift(dy: number) {
    for (const f of this.list) f.y += dy
  }
  draw(b: Batch, sheet: Sheet | undefined, page: (i: number) => Tex | null) {
    if (!sheet) return
    for (const f of this.list) {
      const c = sheet.clips[f.clip]
      if (!c) continue
      const i = Math.min(c.frames.length - 1, Math.floor((f.t / f.life) * c.frames.length))
      const fr = sheet.frames[c.frames[i]!]!
      const [x, y, w, h] = fr.rect
      b.quad(page(fr.page), x, y, w, h, f.x, f.y, f.size, f.size, {
        rot: f.rot,
        flipX: f.flip,
        tint: f.tint,
        add: f.add,
        a: f.a,
      })
    }
  }
  clear() {
    this.list = []
  }
}
