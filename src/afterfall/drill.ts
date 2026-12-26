import { threaten, type Contact } from '../sim/combat.ts'
import { spawnFoe } from '../sim/foes.ts'
import { clamp, DT, emit, hitBall, type S } from '../sim/kit.ts'
import type { Foe } from '../sim/types.ts'
import { say } from './state.ts'

/** Stationary, striking and airborne partners of the training ring. */
export const DUMMIES = [{ x: -7, lift: 0 }, { x: 4, lift: 0 }, { x: 9, lift: 4 }] as const // prettier-ignore
export function setRing(S: S) {
  const y = S.geo.plats[0]!.y
  S.R.foes = []
  DUMMIES.forEach((d, i) => {
    const f = spawnFoe(S, { kind: d.lift ? 'wisp' : 'duelist', x: d.x, sy: y, ord: S.R.ord, tag: 'dummy', seq: 60 + i, summon: true, lift: d.lift })
    f.max = f.hp = 9999
  })
} // prettier-ignore
export function stepDummy(S: S, f: Foe, list: Contact[]) {
  const i = f.seq - 60
  f.px = f.x
  f.py = f.y
  if (f.hurtT > 0) f.hurtT--
  if (f.hp < f.max * 0.5) f.hp = f.max
  f.calm = 60
  if (f.mode === 'stagger' && --f.t <= 0) f.mode = 'idle'
  const rest = f.sy + (DUMMIES[i]!.lift || 0.7)
  f.x = clamp(f.x + f.vx * DT, 1 - S.half, S.half - 1)
  f.vx *= 0.94
  if (f.mode !== 'stagger') f.x += (f.hx - f.x) * 1.5 * DT
  if (DUMMIES[i]!.lift) f.y += (rest - f.y) * 4 * DT
  else if (f.vy || f.y > rest) {
    f.vy -= 38 * DT
    f.y += f.vy * DT
    if (f.y <= rest) {
      f.y = rest
      f.vy = 0
      f.lofted = false
    }
  }
  if (i !== 1) return
  // Every 180 ticks the second partner offers one strike to answer.
  const t = S.R.act % 180
  if (t === 90) emit(S, 'telegraph', 'dummy', f.x, f.y, 60)
  f.sx = t
  if (t >= 150 && t < 162 && f.mode !== 'stagger')
    threaten(S, list, (b) => hitBall(b, f.x, f.y, 2.6), {
      id: 'dummy', dmg: 1, x: f.x, y: f.y, parry: true, kind: 'strike',
      onParry: () => {
        f.mode = 'stagger'
        f.t = 60
        say(S, 'dummy.parry', f.x, f.y)
      },
    }) // prettier-ignore
}
