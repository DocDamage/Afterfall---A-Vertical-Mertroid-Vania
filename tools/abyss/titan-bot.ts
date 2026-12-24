import type { Run } from '../../src/sim/types.ts'
import { BIT } from '../../src/input/frame.ts'
import { beatOf, coreX, recipe, strikes } from '../../src/abyss/titans.ts'
export function fightTitan(R: Run, style = 0) {
  const P = R.p,
    b = R.af!.ab!.sin!.titan!,
    t = beatOf(b),
    k = recipe(b)
  const x = coreX(b),
    dx = x - P.x
  const walk = (d: number) => (d > 0 ? BIT.right : BIT.left)
  if (b.rest) return 0
  if (k === 1 && t >= 71 && t < 150 && P.sup && strikes(b).some((q) => Math.abs((q.x0 + q.x1) / 2 - P.x) < 6.8))
    return BIT.jump
  if (k === 0 && t >= 56 && t <= 101) {
    const zones = strikes(b)
    const safe = (u: number) => zones.every((q) => u < q.x0 - 0.8 || u > q.x1 + 0.8)
    if (!safe(P.x)) {
      for (let i = 1; i < 130; i++) {
        for (const d of [1, -1]) {
          const target = P.x + 0.1 * i * d
          if (Math.abs(target) < 13 && safe(target)) return walk(d)
        }
      }
    }
    if (!safe(x)) return 0
  }
  const long = R.weapon === 'greatsword' || R.weapon === 'whip'
  let m = Math.abs(dx) > (long ? 2.4 : 1.18) || (long && dx * P.face < 0) ? walk(dx) : 0
  if (Math.abs(dx) < 4 && R.soul >= 100 && R.tick % 7 === 0) return m | BIT.super
  if (Math.abs(dx) < (long ? 3.3 : 2.6) && R.tick % (9 + style) === 0)
    m |= style === 2 && R.tick % 2 === 0 ? BIT.heavy : BIT.strike
  if (k === 2 && t === 78) m |= BIT.parry
  return m
}
