import { D } from '../../src/afterfall/kit/rules.ts'
import { newAttempt, newDrill, type Drill } from '../../src/afterfall/modes.ts'
import { enterSide } from '../../src/afterfall/pocket.ts'
import { fullContent } from '../../src/afterfall/registry.ts'
import { newKeep } from '../../src/afterfall/state.ts'
import { newProfile, startRun } from '../../src/meta/profile.ts'
import { context } from '../../src/sim/kit.ts'
import { enterRoom } from '../../src/sim/rooms.ts'
import { spawnFoe } from '../../src/sim/foes.ts'
import { step } from '../../src/sim/step.ts'
import type { Foe, GameState } from '../../src/sim/types.ts'
import { frameFrom, idle } from '../../src/input/frame.ts'
import { mask, Rig, type Keys } from '../util.ts'

export const F = fullContent()
export { D }
export const EXTRA = D.weapons.map((w) => w.id)
export const ALL = ['scythe', 'fangs', 'cleaver', 'whip', ...EXTRA]
export const MORE = { swap: 8192, form: 16384, ability: 32768, execute: 65536 }

/** A profile that has finished the story, all letters and all guardians. */
export function full(): GameState {
  const G: GameState = { profile: newProfile(), run: null }
  const p = G.profile
  Object.assign(p, { weapons: ['scythe', 'fangs', 'cleaver', 'whip'], quantum: true, clears: 1, secured: 9000, bestDepth: 1500 })
  p.bossClears = ['limbo', 'lust', 'gluttony', 'greed', 'wrath', 'heresy', 'violence', 'fraud', 'treachery', 'nadir']
  p.tethers = D.branches.map((b) => b.from)
  const k = (G.af = newKeep(p))
  k.letter = 1
  k.p.unlocked = [...ALL]
  k.p.letters = D.branches.map((b) => b.id)
  k.p.doors = [...k.p.letters]
  k.p.choices = Object.fromEntries(k.p.letters.map((id, i) => [id, (i % 2) as 0 | 1]))
  k.p.forms = D.forms.map((f) => f.id)
  k.p.seals = D.bosses.map((b) => b.id)
  k.p.modeClears = ['plus']
  k.found = D.branches.map((b) => b.from)
  k.hidden = D.bosses.map((b) => b.id)
  return G
} // prettier-ignore

/** The rig of the original tests on expansion states. Extra buttons are given as a mask. */
export class Lab extends Rig {
  /** Keeps the probe enemy still and calm at one place. */
  pin: [number, number] | null = null
  constructor(G: GameState | string) {
    super({ content: F })
    if (typeof G === 'string') throw Error(G)
    this.G = G
  }
  get a() {
    return this.G.run!.af!
  }
  get k() {
    return this.G.af!
  }
  /** Holds actions and extra bits for n ticks. */
  go(n: number, k: Keys = {}, more = 0, until?: (r: Lab) => boolean): this {
    const m = mask(k) | more
    for (let i = 0; i < n && this.G.run; i++) {
      const f = this.pin && this.R.foes.find((x) => x.id === 'probe')
      if (f)
        Object.assign(f, {
          x: this.pin![0],
          y: this.pin![1],
          px: this.pin![0],
          py: this.pin![1],
          vx: 0,
          vy: 0,
          mode: 'stagger',
          t: 60,
        })
      this.ev.push(...step(this.G, frameFrom(this.R.tick + 1, m, this.held), this.C))
      this.held = m
      if (until?.(this)) break
    }
    return this
  }
  said(id: string) {
    return this.has('af', id).length
  }
  room() {
    return this.R.rooms[this.R.ord]!.tid
  }
  override ctx() {
    return context(this.C, this.G, idle())
  }
  jump(ord: number) {
    const S = this.ctx()
    enterRoom(S, ord, true)
    this.ev.push(...S.ev)
    this.R.hold = 0
    return this
  }
  /** One ordinary enemy at the given distance. It stands still while `mode` is not advanced. */
  foe(dx = 1.4, o: Partial<Foe> = {}): Foe {
    const S = this.ctx()
    const sy = S.sups.find((s) => s.key === this.P.sup)?.y ?? this.P.y
    const f = spawnFoe(S, { kind: 'duelist', x: this.P.x + dx, sy, ord: this.R.ord, tag: '', seq: 60 })
    const half = f.y - sy
    const P = this.P
    const g = S.sups.find((s) => s.key === P.sup)
    Object.assign(f, { x: P.x + dx, y: P.y, px: P.x + dx, py: P.y, vx: 0, vy: 0, hp: 400, max: 400, tag: '', mode: 'patrol', t: 0, lofted: false, id: 'probe', summon: false, x0: g?.x0 ?? -13, x1: g?.x1 ?? 13 }, o)
    f.sy = f.y - half
    this.R.foes = [f]
    return f
  } // prettier-ignore
  /** The same enemy, held in place. */
  post(dx = 1.6, dy = 0) {
    const f = this.foe(dx, { y: this.P.y + dy, py: this.P.y + dy })
    this.pin = [f.x, f.y]
    return f
  }
}
export const drill = (kind: Drill['kind'], id: string, edit?: (G: GameState) => void, more: Partial<Drill> = {}) => {
  const M = full()
  edit?.(M)
  return new Lab(newDrill(F, M, { kind, id, run: `t.${id}`, seed: 7, ...more }))
}
/** Stands on the floor of the training room with two weapons. */
export const ring = (primary: string, reserve = 'scythe', form = '') => {
  const L = drill('training', 'training', (M) =>
    Object.assign(M.af!, { primary, reserve: reserve === primary ? '' : reserve, form }),
  )
  L.go(400, {}, 0, (r) => r.P.sup !== null)
  return L.go(4)
}
export const attempt = (
  mode: string,
  o: { seed?: number; marathon?: boolean; day?: string; weapon?: string; official?: boolean } = {},
  main = full(),
) => new Lab(newAttempt(F, main, { mode, id: `${mode}-1`, seed: 5, day: '2026-12-22', ...o }))
/** A story descent that begins at one room, optionally inside a side room. */
export const story = (start: number, side = '', edit?: (G: GameState) => void) => {
  const G = full()
  edit?.(G)
  startRun(F, G, { id: `s${start}`, seed: 70, mode: 'campaign', start })
  const L = new Lab(G)
  L.R.hold = 0
  if (side) enterSide(L.ctx(), side)
  return L
}
