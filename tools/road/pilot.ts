/**
 * Proves that every stage of the road can be finished with the starting equipment. It searches over real presses and never
 * moves the courier itself, so whatever it finds can be played again.
 *   node tools/road/pilot.ts                 every stage, in parallel
 *   node tools/road/pilot.ts limbo.bell -v   one stage, with its steps
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { abyssContent } from '../../src/abyss/registry.ts'
import { heavier, tempered } from '../../src/content/feel.ts'
import { baseOf, HELD, met, pieceKey, pieceOf, poseAt, switchAt } from '../../src/abyss/road/engine.ts'
import { enterStage, stageOf } from '../../src/abyss/road/road.ts'
import { annexes } from '../../src/abyss/road/annex.ts'
import { stages } from '../../src/abyss/road/stages.ts'
import type { Live, Stage } from '../../src/abyss/road/types.ts'
import { gateFrom, newChart, ordAt } from '../../src/abyss/state.ts'
import { standOn } from '../../src/abyss/rows.ts'
import { newKeep } from '../../src/afterfall/state.ts'
import { BIT, frameFrom, idle } from '../../src/input/frame.ts'
import type { Item } from '../../src/input/trace.ts'
import { newLife } from '../../src/living/state.ts'
import { newProfile, startRun } from '../../src/meta/profile.ts'
import { context } from '../../src/sim/kit.ts'
import { enterRoom } from '../../src/sim/rooms.ts'
import { step as tick } from '../../src/sim/step.ts'
import { applyCommand } from '../../src/meta/commands.ts'
import type { GameState } from '../../src/sim/types.ts'
import { newVault } from '../../src/unbound/state.ts'
import { clone } from '../../src/world/prover.ts'
import { DEMOS, FIGHTS } from './demos.ts'

/** The game as it is played now, and as it was when the first ways were recorded. */
export let C = heavier(abyssContent())
export function useCampaignHandling() {
  C = tempered(abyssContent())
}
export const EARLIER = abyssContent()
/** One tick. The page of quiet actions is closed again at once, as a player would, so that presses alone tell a way. */
export const step: typeof tick = (G, frame, rules) => {
  if (G.run?.af?.ab?.sin?.road?.spine && (frame.held | frame.released) & BIT.interact) {
    const dpad = (m: number) => (m & BIT.interact ? m | BIT.up | BIT.execute : m)
    frame = frameFrom(frame.tick, dpad(frame.held), dpad((frame.held & ~frame.pressed) | frame.released))
  }
  const ev = tick(G, frame, rules)
  if (G.run?.ask === 'living.leisure') applyCommand(G, { type: 'close' }, rules)
  return ev
}
const { left: L, right: R, up: U, down: D, jump: J, strike: X, dash: H, hook: K, interact: E } = BIT
type Seg = [number, number]
export interface Knot { G: GameState; prior: number; from: Knot | null; segs: Seg[]; score: number } // prettier-ignore

/** A new save on the road, placed on a quiet shelf above a stage. */
export function above(st: Stage, seed = 7, edit?: (G: GameState) => void, rules = C): GameState {
  const G: GameState = { profile: newProfile(), run: null, af: newKeep() }
  G.af!.lw = newLife()
  G.af!.ub = newVault(true)
  G.af!.ab = newChart(true)
  edit?.(G)
  startRun(rules, G, {
    id: 'pilot',
    seed,
    mode: 'campaign',
    start: 0,
    af: { gravity: true, tuning: 3, giants: true, road: true },
  })
  if (st.by !== undefined) {
    enterStage(context(rules, G, idle()), st.id)
    G.run!.hold = 0
    return G
  }
  const a = G.run!.af!.ab!
  const n = st.first - 1
  a.from = n
  a.s.gate = gateFrom(n)
  enterRoom(context(rules, G, idle()), ordAt(n), true)
  a.s.gate = gateFrom(n)
  standOn(context(rules, G, idle()), n)
  G.run!.foes = []
  G.run!.hold = 0
  return G
}
export const live = (G: GameState): Live | undefined => {
  const g = G.run!.af!.ab!.sin!
  return g.titan?.live ?? g.road!.live
}

interface Target { done: (G: GameState) => boolean; at: (G: GameState) => [number, number]; act: string; id?: string } // prettier-ignore
export function target(st: Stage, stepName: string): Target {
  const by = baseOf(st)
  const mine = (G: GameState) => (live(G)?.id === st.id ? live(G)! : null)
  const n = Number(stepName.slice(1))
  if (stepName[0] === 'p')
    return {
      act: 'stand', done: (G) => G.run!.p.sup === pieceKey(n) && !!mine(G),
      at: (G) => { const q = mine(G); const p = q ? poseAt(st, q, n) : { ...st.pieces[n]!, on: true }; const half = Math.max(0, p.w / 2 - 0.5); return [Math.max(p.x - half, Math.min(p.x + half, G.run!.p.x)), by + p.y + 0.8 * (st.g ?? 1)] },
    } // prettier-ignore
  if (stepName[0] === 's')
    return {
      act: 'hit', done: (G) => (mine(G)?.sw[n] ?? 0) > (st.switches[n]!.act === 'next' && st.channels[st.switches[n]!.ch]!.k === 'lever' ? HELD - 6 : 20),
      at: (G) => { const q = mine(G); if (!q) return [st.switches[n]!.x, by + st.switches[n]!.y]; const p = switchAt(st, q, n, by); return [p.x, p.y] },
    } // prettier-ignore
  if (stepName[0] === 'c') {
    const [, ch, sign, v] = /^c(\d+)([<>])(-?[\d.]+)$/.exec(stepName)!
    return { act: 'wait', done: (G) => { const q = mine(G); return !!q && (sign === '>' ? met(q, [Number(ch), Number(v)]) : q.v[Number(ch)]! <= Number(v)) }, at: (G) => [G.run!.p.x, G.run!.p.y] } // prettier-ignore
  }
  if (stepName[0] === 'l') return { act: 'take', done: (G) => !!mine(G)?.got.includes(n), at: (G) => { const q = st.loot[n]!; const p = q.on === undefined || !mine(G) ? { x: 0, y: 0 } : poseAt(st, mine(G)!, q.on); return [p.x + q.x, by + p.y + q.y] } } // prettier-ignore
  if (stepName[0] === 'r') {
    // Rides on a piece until its machine has come far enough.
    const [, i, ch, v] = /^r(\d+):(\d+)>([\d.]+)$/.exec(stepName)!
    return { act: 'go', done: (G) => { const q = mine(G); return !!q && G.run!.p.sup === pieceKey(Number(i)) && q.v[Number(ch)]! >= Number(v) }, at: (G) => { const p = poseAt(st, mine(G)!, Number(i)); return [p.x, by + p.y + 0.8] } } // prettier-ignore
  }
  if (stepName[0] === '@') {
    const [x, y] = stepName.slice(1).split(',').map(Number) as [number, number]
    return { act: 'go', done: (G) => Math.hypot(G.run!.p.x - x, G.run!.p.y - by - y) < 1.2, at: () => [x, by + y] }
  }
  if (stepName[0] === '!') {
    // An exercise of the school is shown the way a teacher would show it.
    const q = st.lessons!.find((l) => l.id === stepName.slice(1))!
    const x = (q.zone.x0 + q.zone.x1) / 2
    return { act: 'lesson', id: q.id, done: (G) => (mine(G)?.v[q.ch] ?? 0) >= 0.99, at: (G) => [Math.max(q.zone.x0, Math.min(q.zone.x1, G.run!.p.x)) || x, G.run!.p.y] }
  } // prettier-ignore
  if (stepName === 'win') return { act: 'win', done: (G) => G.run!.af!.ab!.sin!.road!.solved.includes(st.id), at: (G) => { const z = st.win.in; return z ? [(z.x0 + z.x1) / 2, by + (z.y0 + z.y1) / 2] : [G.run!.p.x, G.run!.p.y] } } // prettier-ignore
  throw new Error(`Unknown step ${stepName}`)
}

function moves(k: Knot, N: number, t: Target): Seg[][] {
  const p = k.G.run!.p
  const out: Seg[][] = []
  const press = (m: number, act: number): Seg[] => (k.prior & act ? [[m, 1], [m | act, N - 1]] : [[m | act, N]]) // prettier-ignore
  const [tx, ty] = t.at(k.G)
  const g = p.g
  for (const d of [0, L, R]) {
    out.push([[d, N]])
    if (p.sup !== null || p.grace > 0 || p.hook || p.ledge) out.push(press(d, J))
    if (p.sup === null && k.prior & J) out.push([[d | J, N]])
    if (d && p.air > 0 && p.dashCd <= 2) out.push(press(d, H))
    if (p.sup === null) out.push([[d | D, N]])
    if (p.sup === null && g < 0) out.push([[d | U, N]])
    if (p.sup === null && p.vy * g < 4) out.push(press(d, J))
  }
  if (p.ledge) out.push([[U, N]])
  if (p.sup !== null && g * (ty - p.y) < -1) out.push([[D, 1], [D | J, 3], [0, N - 4]], [[U, 1], [U | J, 3], [0, N - 4]]) // prettier-ignore
  if (p.hookCd <= 2)
    for (const d of [0, L, R]) if (k.G.run!.p.sup === null || g * (ty - p.y) > 0) out.push(press(U | d, K))
  if (p.hook) out.push([[U | K, N]], press(L, J), press(R, J))
  if (Math.hypot(tx - p.x, ty - p.y) < 3.4 && t.act === 'hit') out.push([[0, 1], [E, 2], [0, N - 3]], press(tx < p.x ? L : R, X)) // prettier-ignore
  if (k.G.run!.foes.some((f) => Math.hypot(f.x - p.x, f.y - p.y) < 4)) out.push(press(L, X), press(R, X))
  return out
}

export interface Report { id: string; ok: boolean; why: string; ticks: number; lost: number; ms: number; items: Item[]; end: Knot } // prettier-ignore
/** Searches from one knot to a target. */
export function reach(root: Knot, t: Target, o: { width: number; limit: number; N: number }): Knot | null {
  let beam = [root]
  const hp = root.G.run!.hp
  const tries = live(root.G)?.tries ?? 0
  for (let depth = 0; depth < o.limit; depth++) {
    const next: Knot[] = []
    for (const k of beam)
      for (const segs of moves(k, o.N, t)) {
        const G = clone(k.G)
        let prior = k.prior
        const used: Seg[] = []
        let end = false
        for (const [m, n] of segs) {
          let i = 0
          for (; i < n && !end; i++) {
            step(G, frameFrom(G.run!.tick + 1, m, prior), C)
            prior = m
            if (t.done(G)) end = true
            if (G.run!.over || G.run!.ask) {
              i++
              break
            }
          }
          used.push([m, Math.min(n, i + (end ? 0 : 0) || 1)])
          if (end) return { G, prior, from: k, segs: used, score: 0 }
        }
        const r = G.run!
        if (r.over || r.ask || r.hp < hp - 2 || (live(G)?.tries ?? 0) > tries) continue
        const [x, y] = t.at(G)
        const dx = Math.abs(x - r.p.x)
        const dy = (y - r.p.y) * r.p.g
        const score = dx + (dy > 0 ? dy * 1.7 : -dy * 0.8) + (hp - r.hp) * 6
        next.push({ G, prior, from: k, segs: used, score })
      }
    if (!next.length) return null
    next.sort((a, b) => a.score - b.score)
    const seen = new Set<string>()
    const cells = new Map<string, number>()
    beam = []
    let ground = 0
    for (const k of next) {
      const p = k.G.run!.p
      const q = live(k.G)
      const phase = q ? q.v.map((v) => Math.round(v * 5)).join() : ''
      const key = `${Math.round(p.x * 1.4)},${Math.round(p.y * 1.4)},${Math.round(p.vy / 6)},${Math.round(p.vx / 7)},${p.sup ?? ''},${p.air},${p.hook ? 1 : 0},${k.prior & J}`
      if (seen.has(p.sup === null ? key : key + phase)) continue
      const cell = p.sup === null ? `${Math.round(p.x / 2)},${Math.round(p.y / 2)}` : `g${p.sup}`
      const many = cells.get(cell) ?? 0
      if (many >= (p.sup === null ? 5 : 9)) continue
      if (p.sup === null && beam.length - ground >= o.width) continue
      if (p.sup !== null && ground >= o.width * 0.6) continue
      if (p.sup !== null) ground++
      seen.add(p.sup === null ? key : key + phase)
      cells.set(cell, many + 1)
      beam.push(k)
      if (beam.length >= o.width * 1.6) break
    }
  }
  return null
}
/** Shows one exercise: the moves of its demonstration again and again, sooner or later, until the school is content. */
function show(k: Knot, t: Target): Knot | null {
  const fight = FIGHTS[t.id!]
  for (let late = 0; fight && late < 40; late++) {
    const G = clone(k.G)
    let prior = k.prior
    const segs: Seg[] = []
    for (let i = 0; i < 4800; i++) {
      const m = i < late * 5 ? 0 : fight(G, i)
      step(G, frameFrom(G.run!.tick + 1, m, prior), C)
      prior = m
      const last = segs.at(-1)
      if (last?.[0] === m) last[1]++
      else segs.push([m, 1])
      // The bells are only behind you once there is a floor again.
      if (t.done(G) && (t.id !== 'bounce' || (G.run!.p.sup !== null && G.run!.p.x < -8)))
        return settle({ G, prior, from: k, segs, score: 0 })
    }
  }
  if (fight) return null
  const list = DEMOS[t.id!]
  if (!list) throw new Error(`Nobody can show ${t.id}`)
  for (const demo of list(k.G))
    for (let wait = 0; wait < 180; wait += 4) {
      const G = clone(k.G)
      let prior = k.prior
      const used: Seg[] = []
      const segs: Seg[] = [[0, 30 + wait], ...Array.from({ length: 10 }, () => demo).flat()]
      for (const [m, n] of segs) {
        for (let i = 0; i < n; i++) {
          step(G, frameFrom(G.run!.tick + 1, m, prior), C)
          prior = m
          if (t.done(G)) {
            used.push([m, i + 1])
            // Whatever is still swinging comes to rest first.
            const end: Knot = { G, prior, from: k, segs: used, score: 0 }
            // Whoever hangs on a rope or rides the wind goes on from there.
            return ['hook', 'swing', 'wind', 'bounce', 'fall'].includes(t.id!) ? end : settle(end)
          }
        }
        used.push([m, n])
      }
    }
  return null
}
function settle(k: Knot): Knot {
  let n = 0
  while (n < 240 && (k.G.run!.p.sup === null || k.G.run!.p.atk || k.G.run!.af!.ub!.judge || n < 6)) {
    step(k.G, frameFrom(k.G.run!.tick + 1, 0, k.prior), C)
    k.prior = 0
    n++
  }
  k.segs.push([0, n])
  return k
}
/** Widens the search until something arrives. The effort is fixed, so a busy machine finds the same as an idle one. */
export function seek(k: Knot, t: Target, brief = false): Knot | null {
  if (t.id) return show(k, t)
  if (k.G.run!.af?.ab?.sin?.road?.spine) {
    if (t.act === 'wait' || t.act === 'win') {
      const G = clone(k.G)
      for (let i = 1; i <= 1800; i++) {
        step(G, frameFrom(G.run!.tick + 1, 0, i === 1 ? k.prior : 0), C)
        if (G.run!.over || G.run!.ask || (live(G)?.tries ?? 0) > (live(k.G)?.tries ?? 0)) break
        if (t.done(G)) return { G, prior: 0, segs: [[0, i]], from: k, score: 0 }
      }
    }
    // The middle of a hidden room is open. Step off a solid landing
    // before steering back to a lower mark.
    if (t.act === 'stand' && live(k.G)?.id.startsWith('hidden.') && k.G.run!.p.y - t.at(k.G)[1] > 4) {
      for (const lead of [5, 7, 3, 9]) {
        const G = clone(k.G),
          segs: Seg[] = []
        let prior = k.prior
        for (let j = 0; j < 420; j++) {
          const P = G.run!.p,
            [x, y] = t.at(G)
          const dx = (P.y - y > lead ? 0 : x) - P.x
          let m = Math.abs(dx) < 0.3 ? 0 : dx < 0 ? L : R
          if (P.ledge) m = BIT.down
          step(G, frameFrom(G.run!.tick + 1, m, prior), C)
          prior = m
          const last = segs.at(-1)
          if (last && last[0] === m) last[1]++
          else segs.push([m, 1])
          if (t.done(G)) return { G, prior, segs, from: k, score: 0 }
          if (G.run!.over || G.run!.ask || P.y < y - 1) break
        }
      }
    }
    const fast = reach(k, t, { width: 1, N: 13, limit: 22 })
    if (fast) return fast
  }
  const plans = t.act === 'wait'
    ? ([[10, 10, 160], [30, 8, 200]] as const)
    : ([[5, 10, 36], [14, 10, 60], [36, 8, 70], [80, 7, 70], [110, 9, 60]] as const) // prettier-ignore
  for (const [width, N, limit] of brief ? plans.slice(0, 3) : plans) {
    const hit = reach(k, t, { width, N, limit })
    if (hit) return hit
  }
  return null
}
export function itemsOf(k: Knot): Item[] {
  const chain: Knot[] = []
  for (let q: Knot | null = k; q; q = q.from) chain.unshift(q)
  const out: Item[] = []
  for (const q of chain)
    for (const [m, n] of q.segs) {
      const last = out.at(-1)
      if (Array.isArray(last) && last[0] === m) last[1] += n
      else out.push([m, n])
    }
  return out
}
/** Proven ways are kept, so that the unit tests can play them again at once. */
export const KEPT = fileURLToPath(new URL('../fixtures/road/', import.meta.url))
export function keep(name: string, items: Item[]) {
  mkdirSync(KEPT, { recursive: true })
  const out: Item[] = []
  for (const it of items) {
    const last = out.at(-1)
    if (Array.isArray(last) && Array.isArray(it) && last[0] === it[0]) last[1] += it[1]
    else out.push(Array.isArray(it) ? [it[0], it[1]] : it)
  }
  writeFileSync(`${KEPT}${name}.json`, JSON.stringify(out) + '\n')
}
export const kept = (name: string): Item[] | null =>
  existsSync(`${KEPT}${name}.json`) ? (JSON.parse(readFileSync(`${KEPT}${name}.json`, 'utf8')) as Item[]) : null
export interface Hint { keys: number[]; sup: string | null; x: number } // prettier-ignore
export const footing = (st: Stage, G: GameState) => {
  const { sup, x } = G.run!.p
  const i = pieceOf(sup)
  const q = live(G)
  return i !== null && i >= 0 && q ? x - poseAt(st, q, i).x : x
}
const stepsOf = (st: Stage, way: string[]) => [`p${st.pieces.findIndex((p) => p.cp)}`, ...way, 'win']
const known = new Map<string, Hint[]>()
const flat = (items: Item[]) => items.flatMap((it) => (Array.isArray(it) ? Array<number>(it[1]).fill(it[0]) : []))
/** Cuts recorded presses into the steps of a way. Whether they lead through all of it is the second result. */
function cut(st: Stage, way: string[], G: GameState, prior: number, items: Item[], rules = C): [Hint[], boolean] {
  const out: Hint[] = []
  const keys = flat(items)
  let n = 0
  let whole = keys.length > 0
  if (whole)
    for (const name of stepsOf(st, way)) {
      const t = target(st, name)
      const hint: Hint = { keys: [], sup: G.run!.p.sup, x: footing(st, G) }
      while (n < keys.length && !t.done(G)) {
        step(G, frameFrom(G.run!.tick + 1, keys[n]!, prior), rules)
        prior = keys[n]!
        hint.keys.push(prior)
        n++
      }
      whole &&= t.done(G)
      out.push(hint)
    }
  return [out, whole]
}
const idOf = (st: Stage, way: string[]) => `${st.id} ${way.join(' ')}`
/** The recorded way through a stage, cut into its steps. */
function hintsOf(st: Stage, way: string[]): Hint[] {
  const id = idOf(st, way)
  if (!known.has(id)) {
    const items = kept(`${st.id}-${st.way.indexOf(way)}`) ?? []
    const [now, whole] = cut(st, way, above(st), 0, items)
    // Ways from before the blows had weight are read with the rules they were made with.
    known.set(id, whole ? now : cut(st, way, above(st), 0, items, EARLIER)[0])
  }
  return known.get(id)!
}
/** Known ways can be written down for other descents. */
export const notes = () => JSON.stringify([...known])
export const recite = (text: string) => {
  for (const [id, hints] of JSON.parse(text) as [string, Hint[]][]) known.set(id, hints)
}
/** Takes the presses of a longer descent as the known way, because they begin where the next descent does. */
export function learn(st: Stage, G: GameState, prior: number, items: Item[], ways = st.way): boolean {
  for (const way of ways) {
    const [hints, whole] = cut(st, way, clone(G), prior, items)
    if (!whole) continue
    known.set(idOf(st, way), hints)
    return true
  }
  return false
}
/** Plays a known step again from the same footing, sooner or later, until the machines stand as they did. */
export function recall(st: Stage, k: Knot, t: Target, h: Hint): Knot | null {
  if (!h.keys.length) return null
  const hp = k.G.run!.hp
  const tries = live(k.G)?.tries ?? 0
  const G = clone(k.G)
  let prior = k.prior
  const segs: Seg[] = []
  const press = (to: GameState, m: number, before: number, list: Seg[]) => {
    step(to, frameFrom(to.run!.tick + 1, m, before), C)
    const last = list.at(-1)
    if (last?.[0] === m) last[1]++
    else list.push([m, 1])
    return t.done(to)
  }
  const lost = (q: GameState) =>
    q.run!.over || q.run!.ask || q.run!.hp < hp - (hp > 3 ? 1 : 0) || (live(q)?.tries ?? 0) > tries
  for (let wait = 0; wait < 420; wait++) {
    const ready = G.run!.p.sup === h.sup ? Math.abs(footing(st, G) - h.x) : 9
    if (wait % 9 === 0 && (ready < 0.3 || G.run!.p.sup === null)) {
      const H = clone(G)
      const used: Seg[] = segs.map(([m, n]) => [m, n])
      let before = prior
      for (let i = 0; i < h.keys.length + 30; i++) {
        const m = h.keys[Math.min(i, h.keys.length - 1)]!
        if (press(H, m, before, used)) return { G: H, prior: m, from: k, segs: used, score: 0 }
        before = m
        if (lost(H)) break
      }
    }
    const gap = G.run!.p.sup === h.sup ? h.x - footing(st, G) : 0
    // A short tap for a small gap, so that nobody runs past the place.
    const m = Math.abs(gap) > 0.2 && (Math.abs(gap) > 0.9 || wait % 6 === 0) ? (gap > 0 ? R : L) : 0
    if (press(G, m, prior, segs)) return { G, prior: m, from: k, segs, score: 0 }
    prior = m
    if (lost(G)) return null
  }
  return null
}
export function prove(st: Stage, way: string[], talk = false, G = above(st), prior = 0, recalls = false): Report {
  let k: Knot = { G, prior, from: null, segs: [], score: 0 }
  const t0 = performance.now()
  const start = G.run!.tick
  const steps = stepsOf(st, way)
  const hints = recalls ? hintsOf(st, way) : []
  const fail = (why: string): Report => ({ id: st.id, ok: false, why, ticks: k.G.run!.tick - start, lost: 0, ms: performance.now() - t0, items: [], end: k })
  for (const [i, name] of steps.entries()) {
    const t = target(st, name)
    if (t.done(k.G)) continue
    const t1 = performance.now()
    const old = hints[i] ? recall(st, k, t, hints[i]) : null
    const hit = old ?? seek(k, t)
    if (!hit) {
      const p = k.G.run!.p
      return fail(`step ${i} ${name} from ${p.sup ?? 'air'} (${p.x.toFixed(1)}, ${(p.y - baseOf(st) - 0.8).toFixed(1)})`)
    }
    k = hit
    // One heart is not enough to look far ahead with.
    if (recalls && k.G.run!.hp < 2) return fail(`too weak after step ${i} ${name}`)
    if (talk) console.log(`  ${name.padEnd(7)} ${((k.G.run!.tick - start) / 120).toFixed(1)} s  hp ${k.G.run!.hp}  on ${pieceOf(k.G.run!.p.sup)}  ${old ? 'known' : 'searched'} ${((performance.now() - t1) / 1000).toFixed(1)} s`)
  }
  return { id: st.id, ok: true, why: '', ticks: k.G.run!.tick - start, lost: 6 - k.G.run!.hp, ms: performance.now() - t0, items: itemsOf(k), end: k }
} // prettier-ignore

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const names = process.argv.slice(2).filter((a) => !a.startsWith('-'))
  const talk = process.argv.includes('-v')
  if (names.length === 1 && stageOf(names[0]!)) {
    const st = stageOf(names[0]!)!
    let bad = 0
    for (const [i, way] of st.way.entries()) {
      const r = prove(st, way, talk, undefined, undefined, process.argv.includes('--again'))
      if (!r.ok) bad++
      if (r.ok && process.argv.includes('--save')) keep(`${st.id}-${i}`, r.items)
      console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${st.id}#${i}  ${(r.ticks / 120).toFixed(1)} s played, ${r.lost} lost, ${(r.ms / 1000).toFixed(0)} s searched  ${r.why}`)
    }
    if (!st.way.length) { console.log(`FAIL ${st.id} has no way`); bad++ } // prettier-ignore
    process.exit(bad ? 1 : 0)
  }
  // Trials repeat a stretch of the road and have no way of their own.
  const list = [...stages, ...annexes].filter((s) => !s.id.startsWith('trial.') && (!names.length || names.some((n) => s.id.startsWith(n)))).map((s) => s.id) // prettier-ignore
  let bad = 0
  const one = async () => {
    for (let id = list.shift(); id; id = list.shift())
      await new Promise<void>((done) => spawn(process.execPath, [fileURLToPath(import.meta.url), id!, ...process.argv.slice(2).filter((a) => a.startsWith('-'))], { stdio: 'inherit' }).on('close', (c) => { if (c) bad++; done() }))
  }
  await Promise.all(Array.from({ length: 7 }, one))
  console.log(bad ? `${bad} stages cannot be finished` : 'Every stage can be finished')
  process.exit(bad ? 1 : 0)
} // prettier-ignore
