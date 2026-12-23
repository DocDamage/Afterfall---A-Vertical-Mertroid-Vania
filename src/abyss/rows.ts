import { HX, HY, refresh, type S, type Sup } from '../sim/kit.ts'
import { kit, type Row, type World } from './kit.ts'
import { circleAt, endOf, inShaft, isShaft, LAST, ordAt, starts, supKey } from './state.ts'

const { Descent, Journey, Flow, Matter } = kit
/** Rows around the courier that carry someone. A little more than the screen shows. */
const REACH = 7

export const rowNear = (y: number) => Math.max(0, Math.min(LAST - 1, Math.round(y / 5)))
/** Feet of a body in the measure of the kit. */
export const depthOf = (y: number) => -(y - HY)
export const heightOf = (y: number) => -y + HY

/**
 * Whole micrometres. `Math.sin`, `Math.cos` and `Math.exp` differ in the last digit between browsers and Node. What the
 * kit works out with them is rounded before the rules use it, so a recording ends in the same state on every computer.
 */
export const micro = (v: number) => Math.round(v * 1e6) / 1e6
export function pose(s: World, n: number, t = s.tick): Row {
  const row = Descent.rowAt(n)
  const r = Journey.support(s, row, t)
  if (r !== row) {
    r.x = micro(r.x)
    r.y = micro(r.y)
    r.w = micro(r.w)
  }
  return r
}
/** Whether a row carries the courier at all. A closed seal always does. */
export const holds = (s: World, n: number) => n === s.gate || (n >= (s.chute ?? 0) && (s.back || !s.broken.includes(n)))

/** Shelves that never move can be grabbed by their edge. */
function still(s: World, r: Row): boolean {
  const a = pose(s, r.n, s.tick)
  const b = pose(s, r.n, s.tick + 7)
  return a.x === b.x && a.y === b.y && a.w === b.w
}
function matOf(s: World, r: Row): string {
  if (r.n === s.gate) return r.i === 8 ? 'iceGate' : 'gate'
  const p = s.back ? null : Matter.profile(r.n)
  const wet = s.back ? null : Flow.wet(s, r)
  if (r.i === 8 || Flow.frozen(s, r) || wet?.pool === 'blood' || p?.m === 10 || p?.m === 13) return 'ice'
  return still(s, r) ? 'stone' : 'arch'
}

/** The rows of the shaft as supports of the game. */
export function supports(S: S, out: Sup[]) {
  for (let i = out.length - 1; i >= 0; i--) if (isShaft(out[i]!.ord) && out[i]!.i < 300) out.splice(i, 1)
  const near = S.near.find((n) => isShaft(n.s.ord))
  if (!near) return
  const s = S.R.af!.ab!.s
  const c = isShaft(S.R.ord) ? circleAt((S.R.ord - 100_000) * 10) : 0
  const at = rowNear(depthOf(S.P.y))
  for (let n = Math.max(starts[c]!, at - REACH); n <= Math.min(endOf(c) - 1, at + REACH); n++) {
    if (!holds(s, n)) continue
    const p = pose(s, n)
    const x0 = Math.max(-S.half, p.x - p.w / 2)
    const x1 = Math.min(S.half, p.x + p.w / 2)
    if (x1 - x0 < 0.2) continue
    out.push({ key: supKey(n), y: 0 - p.y, x0, x1, mat: matOf(s, Descent.rowAt(n)), ord: ordAt(n), i: 400 + (n % 10) })
  }
}
export const supAt = (S: S, n: number) => S.sups.find((p) => p.key === supKey(n)) ?? null

/** Rests the courier on a row. */
export function standOn(S: S, n: number, x?: number) {
  const w = inShaft(S)
  if (!w) return
  const { P } = S
  const s = w.a.s
  const r = pose(s, n)
  P.y = heightOf(r.y)
  const lim = Math.max(0, r.w / 2 - HX)
  P.x = Math.max(r.x - lim, Math.min(r.x + lim, x ?? r.x))
  P.px = P.x
  P.py = P.y
  P.vx = P.vy = 0
  P.sup = supKey(n)
  P.drop = null
  s.on = n
  s.x = P.x
  s.y = r.y
  s.v = 0
  refresh(S)
  P.mat = supAt(S, n)?.mat ?? 'stone'
}
