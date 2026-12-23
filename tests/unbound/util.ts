import { open } from '../../src/afterfall/arms.ts'
import { newDrill, type Drill } from '../../src/afterfall/modes.ts'
import { startRun } from '../../src/meta/profile.ts'
import { newLife } from '../../src/living/state.ts'
import { spawnFoe } from '../../src/sim/foes.ts'
import type { GameState } from '../../src/sim/types.ts'
import type { UnboundCommand } from '../../src/unbound/commands.ts'
import { arenaOf, newUnbound, type Order } from '../../src/unbound/modes.ts'
import { home, visit } from '../../src/unbound/places.ts'
import { unboundContent } from '../../src/unbound/registry.ts'
import { FAMILY, kindOf, newVault, TEACHES } from '../../src/unbound/state.ts'
import { keyOf } from '../../src/unbound/tech.ts'
import type { Vault } from '../../src/unbound/types.ts'
import { full } from '../after/util.ts'
import { Life } from '../living/util.ts'

export const U = unboundContent()
export const range = (n: number, from = 0) => Array.from({ length: n }, (_, i) => from + i)
/** Buttons of this layer as masks. */
export const B = { heavy: 524288, art: 1048576, travel: 2097152, cycle: 4194304, overdrive: 8388608, finish: 16777216, power: 33554432, stride: 67108864, parry: 134217728 } // prettier-ignore

/** The rig of the Living World tests with the Unbound rules. */
export class Free extends Life {
  constructor(G: GameState | string) {
    super(G)
    this.C = U
  }
  get ub() {
    return this.G.run!.af!.ub!
  }
  get vault(): Vault {
    return this.G.af!.ub!
  }
  heard(id: string) {
    return this.ev.filter((e) => e.kind === 'af' && e.id.replace(/:.*/, '') === `ub.${id}`).length
  }
  order(o: Omit<UnboundCommand, 'type' | 'do'>) {
    return this.cmd({ type: 'af', do: 'unbound', ...o } as never)
  }
  visit(tid: string) {
    const S = this.ctx()
    const ok = tid === 'ub.home' ? home(S) : visit(S, tid)
    if (!ok) throw new Error(`${tid} cannot be entered`)
    this.ev.push(...S.ev)
    this.R.hold = 0
    return this
  }
  /** Starts one technique of the held weapon and plays it to a share of its active time. */
  swing(slot: number, at = 0.5, aim: [number, number] = [0, 0]) {
    const S = this.ctx()
    const key = keyOf(this.R.weapon, slot)
    const m = this.C.moves[key]!
    open(S, key, { ix: aim[0], iy: aim[1] } as never, false)
    this.P.parryT = 0
    this.P.atk!.t = Math.max(0, Math.floor(at < 0 ? m.windup * (1 + at) : m.windup + m.active * at))
    return this
  }
  creature(id: number, dx: number, mode: 'move' | 'tell' | 'act' = 'move', up = 0) {
    const S = this.ctx()
    const sy = S.geo.plats[0]!.y
    const f = spawnFoe(S, { kind: kindOf(id), x: this.P.x + dx, sy: sy + up, ord: this.R.ord, tag: 'wave', seq: 60 + this.R.foes.length }) // prettier-ignore
    Object.assign(f, { mode, t: mode === 'move' ? 0 : 8, lx: this.P.x, ly: this.P.y, face: dx > 0 ? -1 : 1 })
    return f
  }
}

/** Everything of the layer in hand. */
export function rich(edit?: (G: GameState) => void): GameState {
  const G = full()
  const k = G.af!
  k.lw = newLife()
  k.ub = Object.assign(newVault(true), {
    keys: range(12, 12), moves: range(16), power: range(22), cast: 3, decoded: range(11), found: range(11), walls: range(11), loot: range(12),
    routes: [], master: [3, 3, 3, 3, 3, 3, 3], hits: Object.fromEntries(FAMILY.map((w) => [w, 900])), kills: 400,
  }) // prettier-ignore
  edit?.(G)
  return G
}
/** A first descent under these rules, with nothing of the layer found yet. */
export function plainStart(edit?: (G: GameState) => void): GameState {
  const G = full()
  G.af!.lw = newLife()
  G.af!.ub = newVault(true)
  edit?.(G)
  return G
}
export function free(start = 1, o: { seed?: number; mode?: 'campaign' | 'quantum'; weapon?: string; reserve?: string; form?: string; G?: GameState } = {}) {
  const G = o.G ?? rich()
  startRun(U, G, { id: `u${start}`, seed: o.seed ?? 70, mode: o.mode ?? 'campaign', start, ...(o.mode === 'quantum' ? { af: { expanded: true } } : {}) })
  const L = new Free(G)
  L.R.hold = 0
  if (o.weapon) {
    L.R.weapon = o.weapon as never
    L.a.s.primary = o.weapon as never
  }
  if (o.reserve !== undefined) L.a.s.reserve = o.reserve as never
  if (o.form) Object.assign(L.a.s, { active: o.form, until: 1e9 })
  return L
} // prettier-ignore
export const ord = (tid: string) => U.campaign.indexOf(tid)
export const arena = (i: number, phase = 0, edit?: (G: GameState) => void) =>
  new Free(newDrill(U, rich(edit), { kind: 'boss', id: arenaOf(i), run: `b${i}`, seed: 5, phase }))
export const ring = (edit?: (G: GameState) => void, more: Partial<Drill> = {}) => {
  const L = new Free(newDrill(U, rich(edit), { kind: 'training', id: '', run: 'ring', seed: 5, ...more }))
  L.go(300, {}, 0, (r) => r.P.sup !== null)
  return L.go(4)
}
export const contest = (mode: string, o: Partial<Order> = {}, main = rich()) =>
  new Free(newUnbound(U, main, { mode, id: `${mode}-1`, seed: 77, ...o }))
/** At the foot of an advanced route, with the techniques that the chapters up to there have taught. */
export function routeStart(c: number): GameState {
  const G = rich((g) => {
    const moves = TEACHES.slice(0, c + 1).flat()
    Object.assign(g.af!.ub!, { moves, move: moves[0]!, routes: [], records: {}, power: [], cast: -1 })
  })
  const L = free(1, { G })
  L.visit(`ub.${c}.run`)
  L.go(60)
  return L.G
}
