import { moon } from './hollow-moon.ts'
import type { View } from './scene.ts'
import type { GameEvent, Run } from '../sim/types.ts'
import { MOON, heightOf, wardens } from '../abyss/road/returns.ts'
import { fallFile, nativeFall, sprite } from './returns.ts'

type Remnant = { e: GameEvent; age: number; life: number; ord: number; side?: string }
const sat = (x: number) => Math.max(0, Math.min(1, x))

// The layer is independent of particle budgets and never participates in targeting.
export class Falls {
  private bodies: Remnant[] = []
  add(e: GameEvent, r: Run) {
    const who = e.fallen?.guest
    const clip = who === undefined ? undefined : nativeFall(who)
    const life = clip ? clip.delays.reduce((a, b) => a + b, 0) / 1000 : who !== undefined && wardens[who] ? 1.45 : 0.72
    if (this.bodies.length >= 24) this.bodies.shift()
    this.bodies.push({ e, age: 0, life, ord: r.ord, side: r.af?.side })
  }
  draw(v: View, r: Run, dt: number) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const body = this.bodies[i]!,
        { e, life } = body
      if (body.ord !== r.ord || body.side !== r.af?.side || e.runId !== r.id || r.tick < e.tick || body.age >= life) {
        this.bodies.splice(i, 1)
        continue
      }
      const p = body.age / life
      body.age += dt
      const f = e.fallen,
        n = f?.guest
      const h = n !== undefined ? heightOf(n) : 2.45
      const floor =
        f && n !== undefined && wardens[n] ? f.floor : e.y - (n === 29 ? h / 2 : e.id === 'sentinel' ? 1.1 : 0.7)
      const x = e.x,
        y = floor + h * 0.49
      const fade = sat((1 - p) * 3)
      const drift = v.o.calm ? 0 : p
      if (f?.guard) {
        const flying = f.guard === 'head',
          frame = Math.floor(p * (flying ? 6 : 8)),
          size = 1.38 * h
        v.b.quad(
          v.assets.get('road/watch/' + f.guard + '.png'),
          frame * 64,
          flying ? 64 : 192,
          64,
          64,
          x,
          floor + size / 2,
          size,
          size,
          { flipX: f.face < 0, a: fade },
        )
      } else if (n !== undefined && f) {
        const clip = nativeFall(n),
          file = fallFile(n),
          tex = file && v.assets.get(file)
        if (n === MOON) {
          moon(v, r.act, x, floor, h, f.face, 0, 0, true, 0, p)
        } else if (clip && tex && !v.o.calm) {
          let frame = 0,
            ms = p * life * 1000
          while (frame < clip.delays.length - 1 && ms >= clip.delays[frame]!) ms -= clip.delays[frame++]!
          // Each death sheet has its own padding. Register the feet and centre
          // against the live sprite, retaining airborne debris outside the body.
          const height = h / clip.height,
            w = (height * clip.w) / clip.h
          v.b.quad(
            tex,
            (frame % 8) * clip.w,
            Math.floor(frame / 8) * clip.h,
            clip.w,
            clip.h,
            x + (0.5 - clip.pivot) * w * f.face,
            floor + (clip.floor - 0.5) * height,
            w,
            height,
            { flipX: f.face < 0, a: sat((1 - p) * 10) },
          )
        } else {
          sprite(
            v,
            r.act,
            n,
            x - f.face * drift * 0.72,
            floor,
            f.face,
            h * (1 - drift ** 2 * 0.69),
            2,
            p,
            0,
            fade * (1 - p),
          )
        }
      }
      const t = clipTime(p, life)
      if (t < 1) fragments(v, x, y, h, t, e.seq)
    }
  }
}
function clipTime(p: number, life: number) {
  return life > 2 ? sat((p - 0.43) * 1.76) : p
}

export function fragments(v: View, x: number, y: number, h: number, t: number, seed: number) {
  const a = 1 - t
  v.kit('glow', x, y, h * 1.5, h * 1.5, { tint: 0xffb44c, add: 0.72, a: 0.47 * a })
  if (v.o.calm) return
  v.kit('ring', x, y, h * (0.22 + t * 1.38), h * (0.22 + t * 1.38), { tint: 0xffde92, add: 0.7, a: a * a * 0.78 })
  for (let j = 0; j < (h > 5 ? 30 : 12); j++) {
    const theta = j * 2.4 + seed,
      r = h * (0.05 + t * (0.36 + (j % 7) * 0.12))
    const px = x + Math.cos(theta) * r,
      py = y + Math.sin(theta) * r + h * t * (0.76 - t)
    const size = h * (0.019 + (j % 4) * 0.013) * a
    v.kit('dot', px, py, size, size * 2.7, { rot: theta + t * 4, tint: j % 4 ? 0xffd78b : 0x83f6ff, a, add: 0.69 })
  }
}
