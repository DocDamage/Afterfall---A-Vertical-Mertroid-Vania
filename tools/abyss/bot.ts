/** Plays the open shaft with ordinary input frames. It reads the state like a player reads the screen and never edits it. */
import { BIT } from '../../src/input/frame.ts'
import { kit } from '../../src/abyss/kit.ts'
import { circleAt, endOf, isShaft, rowOf } from '../../src/abyss/state.ts'
import { depthOf, holds, pose } from '../../src/abyss/rows.ts'
import type { GameState } from '../../src/sim/types.ts'

const { Descent } = kit
const L = BIT.left
const R = BIT.right
const DN = BIT.down
const J = BIT.jump
const X = BIT.strike
const E = BIT.interact

/** How a hand plays. The witness tries several and keeps the best. */
export interface Mood { range: number; wait: number; flip: boolean; fight: boolean; dash: number; hop: number; seed: number } // prettier-ignore
export const CALM: Mood = { range: 2.6, wait: 90, flip: false, fight: true, dash: 0, hop: 0, seed: 1 }
export function mood(k: number): Mood {
  if (k === 0) return CALM
  const r = (j: number) => ((Math.imul(k * 31 + j * 7 + 11, 2654435761) >>> 8) % 1000) / 1000
  return {
    range: 1.8 + 2 * r(1), wait: r(2) < 0.4 ? 3 + Math.floor(20 * r(3)) : 40 + Math.floor(100 * r(3)), flip: r(4) < 0.5, fight: r(5) < 0.7,
    dash: r(6) < 0.5 ? 0 : 0.02 * r(7), hop: r(8) < 0.6 ? 0 : 0.015 * r(9), seed: k * 7919 + 1,
  } // prettier-ignore
}

export class Bot {
  prior = 0
  private readonly how: Mood
  private dice: number
  constructor(how: Mood = CALM, prior = 0) {
    this.how = how
    this.dice = how.seed >>> 0 || 1
    this.prior = prior
  }
  private roll(): number {
    this.dice = (Math.imul(this.dice, 1664525) + 1013904223) >>> 0
    return this.dice / 2 ** 32
  }
  private wait = 0
  private row = -1
  private since = 0
  /** Presses a key that is up, and lets go of one that is down, so every press is an edge. */
  private tap(k: number, gap = 6): number {
    if (this.wait > 0) return 0
    this.wait = gap
    return this.prior & k ? 0 : k
  }
  private to(x: number, at: number, slack = 0.25): number {
    return at < x - slack ? R : at > x + slack ? L : 0
  }
  next(G: GameState): number {
    if (this.wait > 0) this.wait--
    let m = this.think(G)
    const { dash, hop } = this.how
    if (dash && this.roll() < dash && !(this.prior & BIT.dash)) m |= BIT.dash
    if (hop && this.roll() < hop && !(this.prior & J) && !(m & DN)) m |= J
    this.prior = m
    return m
  }
  private think(G: GameState): number {
    const g = G.run!
    const P = g.p
    if (!isShaft(g.ord)) return 0
    const s = g.af!.ab!.s
    if (s.crossing) return 0
    if (P.ledge) return this.tap(DN, 3)
    const n = rowOf(P.sup)
    const y = depthOf(P.y)
    if (n !== this.row) {
      this.row = n ?? this.row
      if (n !== null) this.since = g.act
    }
    const gate = Descent.rowAt(s.gate)
    if (s.ride || (n === s.gate && gate.kind === 'trial')) return this.seal(G)
    const foe = this.foe(G)
    if (n === null) {
      // In the air: steer over the next gap, away from the centre of the shelf that comes.
      const next = this.below(G, y)
      return next === null ? 0 : this.edge(G, next, y)
    }
    if (foe) return foe
    const r = pose(s, n)
    const age = g.act - this.since
    if ((s.grab ?? 0) > 0) return this.tap(J)
    if (r.w >= 24 || age > this.how.wait)
      return n === s.gate ? this.seal(G) : this.prior & J ? DN : DN | this.tap(J, 10)
    return this.edge(G, n, y)
  }
  private below(G: GameState, y: number): number | null {
    const s = G.run!.af!.ab!.s
    for (let n = Math.max(0, Math.ceil(y / 5 - 0.02)); n < Math.min(endOf(circleAt(s.gate)), y / 5 + 4); n++)
      if (holds(s, n)) return n
    return null
  }
  /** Towards the nearer open side of a shelf. */
  private edge(G: GameState, n: number, _y: number): number {
    const s = G.run!.af!.ab!.s
    const x = G.run!.p.x
    const r = pose(s, n)
    if (n === s.gate || r.w >= 24) return this.to(0, x, 2)
    const lo = r.x - r.w / 2 + 13.6
    const hi = 13.6 - r.x - r.w / 2
    const right = hi > 1.4 && (lo < 1.4 || r.x + r.w / 2 - x < x - (r.x - r.w / 2))
    if (this.how.flip && lo > 1.4 && hi > 1.4) return this.to(right ? r.x - r.w / 2 - 0.9 : r.x + r.w / 2 + 0.9, x)
    const goal = right ? Math.min(13, r.x + r.w / 2 + 0.9) : Math.max(-13, r.x - r.w / 2 - 0.9)
    return this.to(goal, x)
  }
  private foe(G: GameState): number {
    const g = G.run!
    const P = g.p
    if (!this.how.fight) return 0
    let best = null as null | (typeof g.foes)[number]
    for (const f of g.foes)
      if (
        Math.abs(f.y - P.y) < 1.8 &&
        Math.abs(f.x - P.x) < this.how.range &&
        (!best || Math.abs(f.x - P.x) < Math.abs(best.x - P.x))
      )
        best = f
    if (!best) return 0
    const dir = best.x > P.x ? 1 : -1
    if (P.face !== dir) return dir > 0 ? R : L
    return this.tap(X, 5)
  }
  private seal(G: GameState): number {
    const g = G.run!
    const P = g.p
    const s = g.af!.ab!.s
    const n = s.gate
    const x = P.x
    const at = Descent.targets(circleAt(n), n)
    const p = Descent.phase(s)
    const go = (t: number, slack = 1.2) => this.to(t, x, slack)
    const foe = this.foe(G)
    if (foe && !s.ride) return foe
    switch (circleAt(n)) {
      case 0: {
        const t = s.progress & 1 ? at[1]! : at[0]!
        return go(t) || this.tap(X)
      }
      case 1:
        if (s.ride) return x > at[0]! + 0.4 ? 0 : E
        return P.sup === null ? 0 : E
      case 2:
        return go(0) || (p > 8 && p < 120 ? this.tap(X) : 0)
      case 3:
        return go(at[0]!, 1)
      case 4: {
        const w = Descent.wave(s)
        const away = x - w
        const v = (28 / 360) * (1 + Descent.rowAt(n).region.zone * 0.1)
        if (P.sup === null) return this.prior & J && P.vy > 0 ? J : 0
        return go(0, 3) || (away > 0 && away / v < 26 && away / v > 14 ? this.tap(J) : 0)
      }
      case 5:
        return go(at[s.progress]!) || this.tap(X)
      case 6:
        if (p >= 285 || p < 170) return go(4, 0.6)
        return go(0, 0.8) || (p > 224 && p < 288 ? this.tap(X, 12) : 0)
      case 7:
        if (!s.back) return go(0) || this.tap(E)
        return go(at[0]!) || this.tap(X)
      default:
        if (s.progress === 0 || (x < -6 && P.vx <= 0)) return x < -7.5 ? R : L
        return R | (x > 4.4 && P.vx > 6.2 ? this.tap(J) : 0)
    }
  }
}
