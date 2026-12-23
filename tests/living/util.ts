import { newAttempt } from '../../src/afterfall/modes.ts'
import { enterSide } from '../../src/afterfall/pocket.ts'
import { livingContent } from '../../src/living/registry.ts'
import { newLife } from '../../src/living/state.ts'
import type { Act } from '../../src/living/commands.ts'
import { startRun } from '../../src/meta/profile.ts'
import type { GameState } from '../../src/sim/types.ts'
import { Clock } from '../../src/app/clock.ts'
import { frameFrom, idle } from '../../src/input/frame.ts'
import { stateDigest } from '../../src/input/trace.ts'
import { context } from '../../src/sim/kit.ts'
import { step } from '../../src/sim/step.ts'
import { mask, type Keys } from '../util.ts'
import { D } from '../../src/living/kit/world.ts'
import { LEISURE } from '../../src/living/motion.ts'
import { full, Lab } from '../after/util.ts'

export { D, LEISURE }
export const L = livingContent()

/** The rig of the expansion tests with the living rules. */
export class Life extends Lab {
  constructor(G: GameState | string) {
    super(G)
    this.C = L
  }
  get lw() {
    return this.G.run!.af!.lw!
  }
  get life() {
    return this.G.af!.lw!
  }
  told(id: string) {
    return this.ev.filter((e) => e.kind === 'af' && e.id === `living.${id}`).length
  }
  act(act: Act, id?: string, n?: number, more: { x?: number; y?: number; text?: string } = {}) {
    return this.cmd({
      type: 'af',
      do: 'living',
      act,
      ...(id === undefined ? {} : { id }),
      ...(n === undefined ? {} : { n }),
      ...more,
    })
  }
  /** Display rates at which every stretch of play is repeated and compared. Empty outside frames.test.ts. */
  static rates: number[] = []
  static repeats = 0
  /** Repeats a stretch through the real scheduler from a stored copy, and reads the state after each picture like drawing does. */
  private again(from: string, held: number, m: number, n: number, x?: number) {
    // Both sides are read from stored copies: an invented enemy number may leave holes in a list that a file cannot hold.
    const read = (G: GameState) => stateDigest(JSON.parse(JSON.stringify(G)) as GameState)
    const want = read(this.G)
    for (const hz of Life.rates) {
      const G = JSON.parse(from) as GameState
      const clock = new Clock()
      clock.advance(0)
      let prior = held
      let left = n
      for (let now = 0; left > 0;) {
        now += 1000 / hz
        for (let k = clock.advance(now); k > 0 && left > 0 && G.run; k--, left--) {
          step(G, frameFrom(G.run.tick + 1, m, prior, x), this.C)
          prior = m
        }
        if (!G.run) break
        context(this.C, G, idle())
      }
      if (read(G) !== want) throw new Error(`Another result at ${hz} pictures a second`)
      Life.repeats++
    }
  }
  override go(n: number, k: Keys = {}, more = 0, until?: (r: Lab) => boolean): this {
    if (!Life.rates.length || this.pin || !this.G.run) return super.go(n, k, more, until)
    const from = JSON.stringify(this.G)
    const at = this.R.tick
    const held = this.held
    super.go(n, k, more, until)
    if (this.G.run && this.R.tick > at) this.again(from, held, mask(k) | more, this.R.tick - at)
    return this
  }
  /** Ticks at one constant signed stick value. */
  stick(n: number, x: number, k: Keys = {}, more = 0) {
    const m = mask(k) | more
    const from = Life.rates.length && this.G.run ? JSON.stringify(this.G) : ''
    const at = this.G.run?.tick ?? 0
    const held = this.held
    for (let i = 0; i < n && this.G.run; i++) {
      this.ev.push(...step(this.G, frameFrom(this.R.tick + 1, m, this.held, Math.round(x * 127)), this.C))
      this.held = m
    }
    if (from && this.G.run && this.R.tick > at) this.again(from, held, m, this.R.tick - at, Math.round(x * 127))
    return this
  }
  /** Puts the courier on a shelf without a trace of the way there. */
  stand(x: number, plat = 0) {
    const p = this.ctx().geo.plats[plat]!
    this.put(x, p.y + 0.8)
    Object.assign(this.P, { sup: p.key, mat: p.mat, air: 1 })
    this.R.hold = 0
    return this.go(4)
  }
  geo() {
    return this.ctx().geo
  }
}
/** A story descent under the living rules that begins in one room. */
export function living(start = 1, edit?: (G: GameState) => void, o: { seed?: number; side?: string; mode?: 'campaign' | 'quantum' } = {}) {
  const G = full()
  G.af!.lw = newLife()
  edit?.(G)
  startRun(L, G, { id: `l${start}`, seed: o.seed ?? 70, mode: o.mode ?? 'campaign', start, ...(o.mode === 'quantum' ? { af: { expanded: true } } : {}) })
  const R = new Life(G)
  R.R.hold = 0
  if (o.side) enterSide(R.ctx(), o.side)
  return R
} // prettier-ignore
/** Campaign ordinal of a room. */
export const ord = (tid: string) => L.campaign.indexOf(tid)
export const contest = (mode: string, edit?: (G: GameState) => void) => {
  const M = full()
  M.af!.lw = newLife()
  edit?.(M)
  return new Life(newAttempt(L, M, { mode, id: `${mode}-1`, seed: 5, day: '2026-12-22' }))
}
