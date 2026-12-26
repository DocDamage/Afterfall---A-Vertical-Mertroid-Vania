import type { Ask } from '../sim/hooks.ts'
import { HY, type S, type Sup } from '../sim/kit.ts'
import { station as growth } from './kit/rules.ts'
import { sideId } from './pocket.ts'
import { push, say, story } from './state.ts'

export const FLOOR = -18
export const LOFT = -11
export const HALF = 24
export const LIFT_X = [-20, 20] as const
export const LIFT_TICKS = 120
export interface Stall { id: string; x: number; y: number; branch: string } // prettier-ignore
/** Every place in the concourse. Facilities name the branch that restores them. */
export const STALLS: readonly Stall[] = [
  { id: 'bell', x: 0, y: FLOOR, branch: '' },
  { id: 'lever', x: 4, y: FLOOR, branch: '' },
  { id: 'desk', x: -4, y: FLOOR, branch: '' },
  { id: 'workshop', x: -16, y: FLOOR, branch: 'mint' },
  { id: 'training', x: -8, y: FLOOR, branch: 'glass' },
  { id: 'portal', x: 8, y: FLOOR, branch: 'ferry' },
  { id: 'map', x: 16, y: FLOOR, branch: 'bellspring' },
  { id: 'garden', x: -16, y: LOFT, branch: 'kitchen' },
  { id: 'clock', x: -12, y: LOFT, branch: '' },
  { id: 'residence', x: -8, y: LOFT, branch: 'balcony' },
  { id: 'museum', x: 0, y: LOFT, branch: 'ash' },
  { id: 'research', x: 8, y: LOFT, branch: 'root' },
  { id: 'music', x: 16, y: LOFT, branch: 'lake' },
]
/** Whether a facility answers yet. The bell list uses the same test. */
export function openStall(S: Pick<S, 'G'>, id: string): boolean {
  const k = S.G.af!
  const s = STALLS.find((v) => v.id === id)
  if (!s) return false
  if (id === 'bell') return true
  if (id === 'lever') return k.p.letters.length > 0
  if (id === 'desk') return S.G.profile.clears > 0 || k.p.wins.includes('nadir')
  if (id === 'clock') return k.p.letters.length === 9
  return k.p.letters.includes(s.branch)
}

/** Lift platforms answer from either landing and carry the courier exactly. */
export function stepLifts(S: S): boolean {
  if (sideId(S) !== 'station') return false
  const { P, R } = S
  const a = R.af!
  let moved = false
  for (const i of [0, 1] as const) {
    const key = `${R.ord}:lift${i}`
    const plate = S.geo.top + liftY(a.lift[i])
    // The plate rests a finger above the floor, so walking onto it is one small step.
    if (
      a.lifting[i] === 0 &&
      P.sup !== null &&
      P.sup !== key &&
      Math.abs(P.x - LIFT_X[i]) < 1.9 &&
      Math.abs(P.y - HY - plate) < 0.1
    ) {
      P.sup = key
      P.y = plate + HY
    }
    const on = P.sup === key
    const by = Math.abs(P.x - LIFT_X[i]) < 2.2
    const low = P.y - HY < S.geo.top + LOFT - 1
    if (a.lifting[i] === 0) {
      const t = a.lift[i]
      // Standing still on the plate starts it. Waiting beside the shaft calls it.
      const go = on && P.landT === 0 && Math.abs(P.vx) < 0.5
      if (go && a.lift[i as 0 | 1] === (t ? LIFT_TICKS : 0) && a.feint[key] !== 1) a.lifting[i] = t ? -1 : 1
      else if (!on && by && P.sup !== null && (low ? t : t === 0)) a.lifting[i] = low ? -1 : 1
      if (!on) a.feint[key] = 0
      if (a.lifting[i]) say(S, 'lift', LIFT_X[i], P.y)
    }
    if (!a.lifting[i]) continue
    const y0 = liftY(a.lift[i])
    a.lift[i] += a.lifting[i]
    const y1 = liftY(a.lift[i])
    if (on) P.y += y1 - y0
    if (a.lift[i] <= 0 || a.lift[i] >= LIFT_TICKS) {
      a.lifting[i] = 0
      // One ride per boarding, so arriving does not send the plate straight back.
      a.feint[key] = 1
      say(S, 'lift.end', LIFT_X[i], P.y)
    }
    moved = true
  }
  return moved
}
const liftY = (t: number) => {
  const k = t / LIFT_TICKS
  return FLOOR + 0.02 + (LOFT - FLOOR) * (k * k * (3 - 2 * k))
}
export function stationSups(S: S, out: Sup[]) {
  if (sideId(S) !== 'station') return
  const a = S.R.af!
  for (const i of [0, 1] as const)
    out.push({
      key: `${S.R.ord}:lift${i}`, x0: LIFT_X[i] - 2, x1: LIFT_X[i] + 2, y: S.geo.top + liftY(a.lift[i]), mat: 'rest', ord: S.R.ord, i: 320 + i,
    }) // prettier-ignore
}

export function stationPrompt(S: S): Ask | null {
  const { P } = S
  let best: Ask | null = null
  let bd = 2.2
  STALLS.forEach((s, i) => {
    const y = S.geo.top + s.y
    const d = Math.hypot(P.x - s.x, P.y - y - HY)
    if (d >= bd) return
    bd = d
    best = { i: 700 + i, kind: `af.${s.id}`, x: s.x, y: y + 0.9, p: openStall(S, s.id) ? 'open' : 'shut' }
  })
  return best
}

/** The sealed letter waits beside the first Sanctuary bell. Afterwards the same spot is the way to the Station. */
export const DOOR_X = -9.2
export function doorAt(S: S): { x: number; fy: number; letter: boolean } | null {
  const { R, G } = S
  const k = G.af!
  if (R.af?.ab?.sin?.road?.spine || S.geo.room.role !== 'sanctuary' || sideId(S) || !story(S) || R.ask) return null
  const fy = S.geo.plats[0]!.y
  if (k.letter === 1) return { x: DOOR_X, fy, letter: false }
  return S.geo.room.id.endsWith('limbo.rest') || G.profile.clears > 0 ? { x: DOOR_X, fy, letter: true } : null
}
export function doorPrompt(S: S): Ask | null {
  const d = doorAt(S)
  if (!d || Math.hypot(S.P.x - d.x, S.P.y - d.fy - HY) > 1.7) return null
  return { i: 905, kind: d.letter ? 'af.letter' : 'af.door', x: d.x, y: d.fy + 0.9 }
}

/** One plant per restored branch opens after the next completed room. */
export function grow(S: S) {
  const k = S.G.af!
  for (const id of k.pend) if (push(k.garden, id)) say(S, `garden.${id}`)
  k.pend = []
}
export { growth }
