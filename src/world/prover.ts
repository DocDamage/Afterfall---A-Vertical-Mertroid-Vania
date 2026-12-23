/* eslint no-restricted-properties: off -- the clock only times the search for its report */
/**
 * Route prover. A beam search over short input macros drives the real simulation from a legal start with starter
 * equipment. It never moves the courier directly, so every trace it writes is a playable input recording.
 */
import type { Content } from '../content/load.ts'
import { BIT, frameFrom } from '../input/frame.ts'
import { openTrace, stateDigest, type Item, type Trace } from '../input/trace.ts'
import { applyCommand, type Command } from '../meta/commands.ts'
import { geoFor, isFirm, isGate } from '../sim/kit.ts'
import { step } from '../sim/step.ts'
import type { GameState } from '../sim/types.ts'
import { REAPER_ORD } from './route.ts'

const { left: L, right: R, up: U, down: D, jump: J, strike: X, dash: H, hook: K, super: Z, interact: E } = BIT
export type Seg = [number, number]
export interface Node { G: GameState; prior: number; parent: Node | null; segs: Item[]; score: number; hurt: number; key: string } // prettier-ignore

export const clone = <T>(v: T): T => cp(v) as T
function cp(v: unknown): unknown {
  if (typeof v !== 'object' || v === null) return v
  if (Array.isArray(v)) {
    if (!v.length || typeof v[0] !== 'object') return v.slice()
    return v.map(cp)
  }
  const o: Record<string, unknown> = {}
  for (const k in v) o[k] = cp((v as Record<string, unknown>)[k])
  return o
}

/** Input macros legal for a node. The first tick releases a button when a fresh press needs an edge. */
function macros(n: Node, fight: boolean, N: number): Seg[][] {
  const out: Seg[][] = []
  const p = n.G.run!.p
  const fresh = (m: number, act: number): Seg[] => (n.prior & act ? [[m, 1], [m | act, N - 1]] : [[m | act, N]]) // prettier-ignore
  for (const d of [0, L, R]) {
    out.push([[d, N]])
    if (p.air > 0 || p.sup !== null || p.grace > 0) out.push(fresh(d, J))
    else if (Math.abs(p.x) > 13 || p.hook) out.push(fresh(d, J))
    if (n.prior & J && p.sup === null) out.push([[d | J, N]])
    if (d && p.air > 0 && p.dashCd <= 2) out.push(fresh(d, H))
    out.push(fresh(d | D, X))
    if (p.sup === null) out.push([[d | D, N]])
    if (fight) {
      out.push(fresh(d, X))
      if (p.sup === null) out.push(fresh(d | (p.g > 0 ? U : D), X))
    }
  }
  if (p.sup !== null) out.push([[D, 1], [D | J, 3], [0, N - 4]]) // prettier-ignore
  if (p.g < 0) out.push([[U, N]], fresh(U, X), [[U, 1], [U | J, 3], [U, N - 4]]) // prettier-ignore
  if (p.sup === null && p.hookCd <= 2) out.push(fresh(U, K), fresh(R | U, K), fresh(L | U, K))
  if (p.hook) out.push(fresh(L, J), fresh(R, J), [[U | K, N]], [[D | K, N]])
  if (fight && n.G.run!.soul >= 100) out.push([[0, 1], [Z, N - 1]]) // prettier-ignore
  return out
}

export interface Goal { name: string; done: (G: GameState) => boolean; score: (G: GameState) => number; fight: boolean; limit: number; more?: (n: Node, N: number) => Seg[][] } // prettier-ignore

/** Runs one goal from a node to its first success. */
export function solve(
  C: Content,
  root: Node,
  goal: Goal,
  width: number,
  N = 10,
  near?: (n: Node) => void,
): Node | null {
  let beam = [root]
  const hp0 = root.G.run!.hp
  for (let depth = 0; depth < goal.limit; depth++) {
    const next: Node[] = []
    for (const n of beam) {
      const list = macros(n, goal.fight, N)
      if (goal.more) list.push(...goal.more(n, N))
      for (const segs of list) {
        const G = clone(n.G)
        let prior = n.prior
        let win = false
        const used: Seg[] = []
        outer: for (const [m, t] of segs) {
          for (let i = 0; i < t; i++) {
            step(G, frameFrom(G.run!.tick + 1, m, prior), C)
            prior = m
            if (goal.done(G)) {
              win = true
              used.push([m, i + 1])
              break outer
            }
            if (G.run!.over || G.run!.ask) {
              used.push([m, i + 1])
              break outer
            }
          }
          used.push([m, t])
        }
        const r = G.run!
        const kid: Node = { G, prior, parent: n, segs: used, score: 0, hurt: hp0 - r.hp, key: '' }
        if (win) return kid
        if (r.over || r.ask) continue
        kid.score = goal.score(G) + kid.hurt * 9 + depth * 0.02
        const p = r.p
        kid.key = `${Math.round(p.x * 1.5)},${Math.round(p.y * 1.5)},${Math.round(p.vy / 5)},${Math.round(p.vx / 6)},${p.sup ?? ''},${p.air},${p.atk?.key ?? ''},${r.hp},${goal.fight ? Math.round(goal.score(G) / 4) : ''}`
        next.push(kid)
      }
    }
    if (!next.length) return null
    next.sort((a, b) => a.score - b.score)
    const seen = new Set<string>()
    beam = []
    for (const n of next) {
      if (seen.has(n.key)) continue
      seen.add(n.key)
      beam.push(n)
      if (beam.length >= width) break
    }
    near?.(beam[0]!)
  }
  return null
}

/** Travel distance to the room's lower edge around surfaces that cannot be dropped through. */
export function field(C: Content, G: GameState, ord: number): (x: number, y: number) => number {
  const r = G.run!
  const g = geoFor(C, r, ord)!
  const open = r.rooms[ord]?.lock === 2
  const c = 0.5
  const W = 56
  const y0 = g.bottom - 1
  const H = Math.ceil((g.top + 14 - y0) / c)
  const firm: [number, number, number][] = []
  for (const p of g.plats) {
    if (!isFirm(p.mat)) continue
    if (isGate(p.mat) && open) firm.push([p.y, p.x0, -3], [p.y, 3, p.x1])
    else firm.push([p.y, p.x0, p.x1])
  }
  const wall = (x: number, a: number, b: number) =>
    firm.some(([y, x0, x1]) => Math.min(a, b) < y && Math.max(a, b) >= y && x > x0 - 0.4 && x < x1 + 0.4)
  const dist = new Float64Array(W * H).fill(1e9)
  const q: number[] = []
  for (let i = 0; i < W; i++) {
    dist[i] = 0
    q.push(i)
  }
  for (let h = 0; h < q.length; h++) {
    const k = q[h]!
    const i = k % W
    const j = (k - i) / W
    const x = -14 + (i + 0.5) * c
    const y = y0 + (j + 0.5) * c
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const a = i + di
      const b = j + dj
      if (a < 0 || a >= W || b < 0 || b >= H || dist[b * W + a]! < 1e9) continue
      if (dj && wall(x, y, y + dj * c)) continue
      dist[b * W + a] = dist[k]! + c
      q.push(b * W + a)
    } // prettier-ignore
  }
  return (x, y) => {
    const i = Math.max(0, Math.min(W - 1, Math.floor((x + 14) / c)))
    const j = Math.max(0, Math.min(H - 1, Math.floor((y - 0.7 - y0) / c)))
    return dist[j * W + i]! + (y - 0.7 - y0) * 0.01
  }
}
export function goalFor(C: Content, G: GameState): Goal {
  const r = G.run!
  const ord = r.ord
  const g = geoFor(C, r, ord)!
  const role = g.room.role
  const far = field(C, G, ord)
  if (role === 'boss') {
    const max = r.boss!.max
    return {
      name: `${g.room.id} guardian`,
      fight: true,
      limit: 1500,
      done: (s) => s.run!.over === 'won' || (s.run!.boss?.mode === 'dead' && s.run!.boss.id !== 'nadir'),
      score: (s) => {
        const b = s.run!.boss!
        const p = s.run!.p
        const d = Math.max(0, Math.abs(b.x - p.x) - 2.5)
        return (b.hp / max) * 200 - b.phase * 3 + d * 0.25 - s.run!.soul * 0.02
      },
    }
  }
  if (role === 'combat' && r.rooms[ord]!.lock !== 2) {
    const gate = g.gate!.y
    return {
      name: `${g.room.id} trial`,
      fight: true,
      limit: 500,
      done: (s) => s.run!.rooms[ord]!.lock === 2,
      score: (s) => {
        const q = s.run!
        const m = q.rooms[ord]!
        if (m.lock === 0) return 400 + q.p.y - gate
        const foes = q.foes.filter((f) => f.ord === ord && f.tag === 'required')
        const left = g.spawns.filter((e) => e.tag === 'required' && m.spawn[e.i] === 0).length * 80
        const d = foes.length ? Math.min(...foes.map((f) => Math.hypot(f.x - q.p.x, (f.y - q.p.y) * 0.7))) : 0
        return left + foes.reduce((a, f) => a + 20 + f.hp, 0) + d * 0.6 - q.soul * 0.01
      },
    }
  }
  if (role === 'sanctuary') {
    const q = g.props.find((p) => p.kind === 'exit')!
    return {
      name: `${g.room.id} exit`,
      fight: false,
      limit: 100,
      done: (s) => s.run!.p.sup !== null && !s.run!.p.atk && Math.abs(s.run!.p.x - q.x) < 0.8,
      score: (s) => Math.abs(s.run!.p.x - q.x),
    }
  }
  return {
    name: `${g.room.id} descent`,
    fight: false,
    limit: 260,
    done: (s) => s.run!.ord > ord,
    score: (s) => far(s.run!.p.x, s.run!.p.y),
  }
}

export function pathOf(n: Node): Item[] {
  const chain: Node[] = []
  for (let k: Node | null = n; k; k = k.parent) chain.unshift(k)
  const out: Item[] = []
  for (const k of chain)
    for (const s of k.segs) {
      const last = out[out.length - 1]
      if (Array.isArray(s) && Array.isArray(last) && last[0] === s[0]) out[out.length - 1] = [last[0], last[1] + s[1]]
      else out.push(Array.isArray(s) ? ([...s] as Item) : s)
    }
  return out
}

export interface Leg { name: string; ticks: number; lost: number; ms: number } // prettier-ignore
const shrineOf = (C: Content, G: GameState) => geoFor(C, G.run!, G.run!.ord)!.props.find((p) => p.kind === 'shrine')
export interface Proof {
  trace: Trace
  legs: Leg[]
  fail: string
}
/** Proves a run from `start` through every room below `stop`. */
export function prove(
  C: Content,
  o: {
    seed: number
    mode: 'campaign' | 'quantum'
    start: number
    stop: number
    width?: number
    duel?: boolean
    state?: GameState
  },
): Proof {
  let node: Node = { G: openTrace(C, o), prior: 0, parent: null, segs: [], score: 0, hurt: 0, key: '' }
  const legs: Leg[] = []
  const push = (it: Item) => {
    const G = clone(node.G)
    if (Array.isArray(it))
      for (let i = 0; i < it[1]; i++) step(G, frameFrom(G.run!.tick + 1, it[0], i ? it[0] : node.prior), C)
    else {
      const res = applyCommand(G, it as Command, C)
      if (!res.ok) throw new Error(res.why)
    }
    node = { G, prior: Array.isArray(it) ? it[0] : node.prior, parent: node, segs: [it], score: 0, hurt: 0, key: '' }
  }
  let fail = ''
  const won = () => String(node.G.run!.over) === 'won'
  while (!fail && (node.G.run!.ord < o.stop || node.G.run!.ord === REAPER_ORD) && !won()) {
    const r = node.G.run!
    if (r.ask === 'draft') {
      push({ type: 'draft', i: 0 })
      continue
    }
    if (r.ask === 'reaper') {
      push({ type: 'boon', i: 0, equip: [] })
      continue
    }
    if (r.hold > 0) push([0, r.hold])
    const shrine = o.duel && !r.reaper ? shrineOf(C, node.G) : undefined
    if (shrine) {
      const ord = r.ord
      const at = solve(C, node, {
        name: 'shrine', fight: true, limit: 120, done: (s) => s.run!.rooms[ord]!.prop[shrine.i] === 2 && s.run!.p.sup !== null,
        score: (s) => Math.abs(s.run!.p.x - shrine.x) - s.run!.rooms[ord]!.prop[shrine.i]! * 20,
      }, 12) // prettier-ignore
      if (!at) {
        fail = 'shrine'
        break
      }
      node = at
      push([0, 40])
      push([E, 1])
      push([0, 1])
      if (node.G.run!.ask !== 'reaperGate') fail = 'shrine: no prompt'
      else push({ type: 'reaper' })
      continue
    }
    const goal = goalFor(C, node.G)
    if (goal.score(node.G) > 1e8) {
      // The flood fill found no opening to the lower edge, so no search can succeed.
      fail = `${goal.name} (sealed: nothing leads to the lower edge)`
      break
    }
    const t0 = Date.now()
    let hit: Node | null = null
    for (const [w, n] of [[1, 10], [3, 10], [3, 7], [8, 8]] as const) {
      hit = solve(C, node, goal, (o.width ?? 24) * w, n)
      if (hit) break
    } // prettier-ignore
    if (!hit) {
      fail = goal.name
      break
    }
    legs.push({ name: goal.name, ticks: hit.G.run!.tick - r.tick, lost: r.hp - hit.G.run!.hp, ms: Date.now() - t0 })
    node = hit
    const role = geoFor(C, hit.G.run!, r.ord)!.room.role
    if (role === 'sanctuary') {
      push([0, 30])
      push([E, 1])
      push([0, 1])
      if (node.G.run!.ask !== 'exit') fail = `${goal.name}: no prompt`
      else push({ type: 'exit' })
    } else if (role === 'boss' && !won()) {
      // Leave through the opened floor, or wait for the endless route to move on.
      const ord = r.ord
      // The optional arena returns by itself once the reward card is chosen.
      if (ord === REAPER_ORD) {
        for (let i = 0; i < 40 && node.G.run!.ask !== 'reaper'; i++) push([0, 10])
        continue
      }
      const out = solve(C, node, {
        name: 'leave', fight: false, limit: 80, done: (s) => s.run!.ord !== ord || !!s.run!.ask, score: (s) => Math.abs(s.run!.p.x) * 0.2 + s.run!.p.y,
      }, 24) // prettier-ignore
      if (!out) fail = `${goal.name}: no exit`
      else node = out
    }
  }
  const items = pathOf(node)
  const trace: Trace = {
    v: 1, rev: C.revision, seed: o.seed, mode: o.mode, start: o.start, items, ticks: node.G.run!.tick, digest: stateDigest(node.G), ...(o.state ? { state: o.state } : {}),
  } // prettier-ignore
  return { trace, legs, fail }
}
