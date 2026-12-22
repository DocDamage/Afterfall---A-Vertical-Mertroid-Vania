import { baseContent } from '../src/content/base.ts'
import type { Content } from '../src/content/load.ts'
import { ACTIONS, BIT, frameFrom, type Action } from '../src/input/frame.ts'
import { applyCommand, type Command, type Result } from '../src/meta/commands.ts'
import { newProfile, startRun } from '../src/meta/profile.ts'
import { context } from '../src/sim/kit.ts'
import { step } from '../src/sim/step.ts'
import type { GameEvent, GameState } from '../src/sim/types.ts'
import { idle } from '../src/input/frame.ts'

export const C = baseContent()
export const SEED = 20261222
export type Keys = Partial<Record<Action, boolean>>
export const mask = (k: Keys) => ACTIONS.reduce((m, a) => (k[a] ? m | BIT[a] : m), 0)

export class Rig {
  G: GameState
  C: Content
  held = 0
  ev: GameEvent[] = []
  constructor(
    o: { start?: number; mode?: 'campaign' | 'quantum'; seed?: number; content?: Content; fresh?: boolean } = {},
  ) {
    this.C = o.content ?? C
    this.G = { profile: newProfile(), run: null }
    startRun(this.C, this.G, { id: 'test', seed: o.seed ?? SEED, mode: o.mode ?? 'campaign', start: o.start ?? 0 })
  }
  get R() {
    return this.G.run!
  }
  get P() {
    return this.G.run!.p
  }
  /** Holds a set of actions for n ticks. */
  run(n: number, k: Keys = {}, until?: (r: Rig) => boolean): this {
    const m = mask(k)
    for (let i = 0; i < n; i++) {
      this.ev.push(...step(this.G, frameFrom(this.R.tick + 1, m, this.held), this.C))
      this.held = m
      if (until?.(this)) break
    }
    return this
  }
  cmd(c: Command): Result {
    const r = applyCommand(this.G, c, this.C)
    if (r.ok) this.ev.push(...r.events)
    return r
  }
  /** Test-only placement for isolating one rule. Never used by route witnesses. */
  put(x: number, y: number) {
    Object.assign(this.P, { x, y, px: x, py: y, vx: 0, vy: 0, sup: null, grace: 0 })
    this.R.cam = this.R.pcam = y
    return this
  }
  clearFoes() {
    this.R.foes = []
    return this
  }
  settle() {
    return this.run(240, {}, (r) => r.P.sup !== null)
  }
  has(kind: string, id?: string) {
    return this.ev.filter((e) => e.kind === kind && (id === undefined || e.id === id))
  }
  ctx() {
    return context(this.C, this.G, idle())
  }
}
