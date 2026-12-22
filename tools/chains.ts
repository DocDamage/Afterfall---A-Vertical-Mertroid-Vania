/**
 * Performs every example weapon chain with real inputs, inside a room with ordinary enemies that have extra health.
 *   node tools/chains.ts               search all 48 in parallel and store the inputs
 *   node tools/chains.ts --weapon ID   search one weapon, or one of its chains with --chain "NAME" (nothing is stored)
 * tests/chains.test.ts replays the stored inputs.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { baseContent } from '../src/content/base.ts'
import type { Content } from '../src/content/load.ts'
import type { BaseWeapon } from '../src/content/schema.ts'
import { BIT, frameFrom, idle } from '../src/input/frame.ts'
import { newProfile, startRun } from '../src/meta/profile.ts'
import { spawnFoe } from '../src/sim/foes.ts'
import { context, geoFor } from '../src/sim/kit.ts'
import { next } from '../src/sim/rng.ts'
import { step } from '../src/sim/step.ts'
import type { GameState } from '../src/sim/types.ts'
import { clone } from '../src/world/prover.ts'

export const FILE = fileURLToPath(new URL('./fixtures/chains/', import.meta.url))
export type Seg = [number, number]
export interface Stored { weapon: BaseWeapon; name: string; layout: number; items: Seg[] } // prettier-ignore
const { left: L, right: R, up: U, down: D, jump: J, strike: X, dash: H, hook: K } = BIT

type Spot = [kind: string, x: number, lift: number]
/** Wide shelves beside a wall with an anchor above them, and the enemies a chain is tried against. */
interface Lab { ord: number; y: number; spots: Spot[] } // prettier-ignore
const TRIAL = { ord: 17, y: -20 }
const VAULT = { ord: 3, y: -11 }
const LAYOUTS: Lab[] = [
  { ...TRIAL, spots: [['gargoyle', -5, 0], ['acolyte', -1.4, 4], ['acolyte', -8.8, 4.2]] },
  { ...TRIAL, spots: [['gargoyle', -5, 0], ['gargoyle', -9.5, 0], ['acolyte', -1.2, 2.2], ['acolyte', -4.6, 3.4], ['acolyte', -8.4, 3.2], ['acolyte', -11.2, 3]] },
  { ...TRIAL, spots: [['gargoyle', -3, 0], ['gargoyle', -10, 0], ['acolyte', -6, 4.2], ['acolyte', 1.5, 5.6]] },
  { ...TRIAL, spots: [['gargoyle', -4, 0], ['acolyte', -1, 5], ['acolyte', 2.5, 4], ['acolyte', -5, 5]] },
  { ...TRIAL, spots: [['gargoyle', -6.5, 0], ['acolyte', -3.5, 3], ['acolyte', 0.5, 5.4]] },
  { ...TRIAL, spots: [['acolyte', 0.4, 4.6], ['acolyte', -2.2, 3.6], ['gargoyle', -4.5, 0], ['acolyte', -9.9, 3], ['gargoyle', -10.8, 0]] },
  { ...VAULT, spots: [['gargoyle', -4, 0], ['acolyte', -10.5, 2.6], ['acolyte', -7, 3]] },
] // prettier-ignore

export function lab(C: Content, weapon: BaseWeapon, first: string, layout: number): GameState {
  const { ord, y, spots } = LAYOUTS[layout]!
  const G: GameState = { profile: newProfile(), run: null }
  G.profile.weapons = ['scythe', 'fangs', 'cleaver', 'whip']
  G.profile.weapon = weapon
  startRun(C, G, { id: 'lab', seed: 7, mode: 'campaign', start: ord })
  const r = G.run!
  r.weapon = weapon
  r.foes = []
  r.shots = []
  const FLOOR = geoFor(C, r, ord)!.top + y
  const at = { wall: -12.8, hook: -2, pogo: -7.5, counter: -6.5, sweep: -11 }[first] ?? -7.5
  Object.assign(r.p, { x: at, px: at, y: FLOOR + 0.8, py: FLOOR + 0.8, vx: 0, vy: 0, sup: null, face: 1 })
  r.cam = r.pcam = FLOOR + 0.8
  const S = context(C, G, idle())
  // Bodies on the shelf and in the air around the anchor. They stand still until struck.
  spots.forEach(([kind, x, lift], i) => {
    const f = spawnFoe(S, { kind, x, sy: FLOOR, ord, tag: 'optional', seq: 40 + i, lift })
    f.hp = f.max = 1e6
    if (first === 'counter' && i === 0) return
    f.mode = 'recover'
    f.t = -10000
  })
  return G
}

export interface Watch { i: number; done: boolean; lost: boolean } // prettier-ignore
/** Follows a chain: each strike must be the next technique and must continue the one before it. */
export function follow(steps: string[]) {
  const w: Watch = { i: 0, done: false, lost: false }
  return {
    w,
    see(G: GameState, struck: string[]) {
      const p = G.run!.p
      for (const k of struck) {
        if (w.i === 0 && k !== steps[0]) continue
        if (k !== steps[w.i] || (w.i > 0 && !p.atk?.chained)) w.lost = true
        else w.i++
      }
      if (w.i === steps.length && p.atk && p.atk.key === steps.at(-1) && p.atk.landed) w.done = true
      else if (w.i > 0 && !p.atk && !p.chain && p.hookT === 0) w.lost = true
    },
  }
}

interface Node { G: GameState; prior: number; items: Seg[]; i: number } // prettier-ignore
function openings(first: string): Seg[][] {
  const out: Seg[][] = []
  for (const d of [R, L])
    for (const w of [1, 6, 12, 20, 30, 42]) {
      if (first === 'open') out.push([[d, w], [d | X, 4]])
      if (first === 'rush') for (const g of [2, 6, 10]) for (const v of [L, R]) out.push([[d, w], [v | H, g], [v | X, 4]])
      if (first === 'sweep') for (const g of [3, 8, 14]) for (const v of [L, R]) out.push([[d, w], [v | D | H, g], [v | D | X, 4]])
      if (first === 'pogo') for (const g of [10, 20, 30, 40]) out.push([[d, w], [d | J, g], [d | J | D | X, 4]], [[d, w], [J, g], [J | D | X, 4]])
      if (first === 'wall')
        for (const g of [6, 12, 18, 26]) for (const h of [2, 8, 14]) out.push([[L, w], [L | J, g], [L, 1], [L | J, h], [J | X, 4]])
      if (first === 'hook') for (const g of [2, 6, 10, 16, 22]) for (const a of [U, U | R]) out.push([[d, w], [a | K, g], [a | X, 4]])
      if (first === 'charge') for (const g of [56, 66, 80]) for (const h of [0, L, R]) for (const o of [0, L, R]) out.push([[d, w], [d | X, 1], [h | X, g], [o, 4]])
      if (first === 'counter') if (w < 7) for (let k = 0; k < 260; k += 4) for (const g of [4, 14]) out.push([[0, w + k], [d | X, 2], [0, g], [d | X, 3]])
    } // prettier-ignore
  return out
}
function followUps(id: string, fine: boolean): Seg[][] {
  const out: Seg[][] = []
  for (let w = 1; w <= (id === 'open' ? 58 : 34); w += fine ? 1 : id === 'open' ? 2 : 3)
    for (const d of [0, L, R]) {
      const air = ['air', 'turn', 'drop', 'pogo', 'hook'].includes(id)
      for (const j of air ? [J, 0] : id === 'launch' ? [0, J] : [0]) {
        const press = (m: number): Seg[] => [[d | j, w], [m | j | X, 4]] // prettier-ignore
        if (id === 'pogo') out.push(press(D))
        else if (id === 'end') out.push(press(D))
        else if (id === 'launch') out.push(press(U))
        else if (id === 'rush') for (const g of [2, 6, 10, 14, 17]) out.push([[d | j, w], [(d || R) | H, g], [(d || R) | X, 4]], [[d | j, w], [(d || L) | H, g], [(d || L) | X, 4]])
        else if (id === 'sweep') for (const g of [3, 8, 14]) out.push([[d, w], [(d || R) | D | H, g], [(d || R) | D | X, 4]])
        else if (id === 'hook') for (const g of [2, 7, 13]) for (const a of [U, U | R, U | L, R, D | R]) out.push([[d | j, w], [a | K, g], [a | X, 4]])
        else out.push(press(d))
        // Falling fast after an aerial strike reaches the ground inside the window.
        if (id === 'open') out.push([[d | D, w], [d, 1], [d | X, 4]])
      }
    } // prettier-ignore
  return out
}

/** Furthest step reached by the last search, for its report. */
export let reached = 0

export function perform(C: Content, weapon: BaseWeapon, steps: string[], layout: number, fine = false): Seg[] | null {
  const first = steps[0]!.split('.')[1]!
  let seed = 99
  let budget = fine ? 60000 : 12000
  const mix = <T>(xs: T[]) => {
    const k = xs.map((x) => [(seed = next(seed)), x] as const)
    return k.sort((a, b) => a[0] - b[0]).map((x) => x[1])
  }
  const tryAll = (n: Node, options: Seg[][]): Node[] | Seg[] => {
    const kids: Node[] = []
    const seen = new Set<string>()
    for (const segs of options) {
      if (--budget < 0) break
      const G = clone(n.G)
      const f = follow(steps)
      f.w.i = n.i
      let prior = n.prior
      const items: Seg[] = []
      let stop = false
      const tail: Seg = [segs.at(-1)![0] & ~(X | H | K), n.i === steps.length - 1 || !n.i ? 70 : 24]
      for (const [m, t] of [...segs, tail]) {
        let c = 0
        while (c < t && !stop) {
          const ev = step(G, frameFrom(G.run!.tick + 1, m, prior), C)
          prior = m
          c++
          f.see(G, ev.filter((e) => e.kind === 'strike').map((e) => e.id)) // prettier-ignore
          stop = f.w.done || f.w.lost || (f.w.i > n.i && !!G.run!.p.atk?.landed) || !!G.run!.over
        }
        items.push([m, c])
        if (stop) break
      }
      const all = [...n.items, ...items]
      if (f.w.done) return all
      if (f.w.lost || f.w.i !== n.i + 1 || G.run!.over || !G.run!.p.atk?.landed) continue
      const p = G.run!.p
      const key = `${Math.round(p.x)},${Math.round(p.y * (fine ? 6 : 2))},${Math.round(p.vy / (fine ? 2 : 4))}`
      if (seen.has(key)) continue
      seen.add(key)
      kids.push({ G, prior, items: all, i: f.w.i })
    }
    return kids
  }
  reached = 0
  const dive = (n: Node): Seg[] | null => {
    reached = Math.max(reached, n.i)
    const r = tryAll(n, n.i ? mix(followUps(steps[n.i]!.split('.')[1]!, fine)) : openings(first))
    if (r.length && Array.isArray(r[0])) return r as Seg[]
    const kids = mix(r as Node[])
    // A ground technique next: start from the positions closest to landing.
    if (/\.(open|return|finish|end|sweep)$/.test(steps[n.i + 1] ?? '')) kids.sort((a, b) => a.G.run!.p.y - b.G.run!.p.y)
    for (const k of kids.slice(0, 30)) {
      if (budget < 0) return null
      const hit = dive(k)
      if (hit) return hit
    }
    return null
  }
  return dive({ G: lab(C, weapon, first, layout), prior: 0, items: [], i: 0 })
}

if (process.argv[1]?.endsWith('chains.ts')) {
  const C = baseContent()
  const at = process.argv.indexOf('--weapon')
  if (at < 0) {
    const codes = await Promise.all(
      Object.keys(C.weapons).map(
        (w) =>
          new Promise((ok) =>
            spawn(process.execPath, [fileURLToPath(import.meta.url), '--weapon', w], { stdio: 'inherit' }).on(
              'close',
              ok,
            ),
          ),
      ),
    )
    process.exit(codes.some(Boolean) ? 1 : 0)
  }
  const weapon = process.argv[at + 1] as BaseWeapon
  const only = process.argv.includes('--chain') ? process.argv[process.argv.indexOf('--chain') + 1] : ''
  const out: Stored[] = []
  let bad = 0
  for (const r of C.routes.filter((x) => x.weapon === weapon && (!only || x.name === only))) {
    const t = performance.now()
    let items: Seg[] | null = null
    let far = 0
    for (const fine of [false, true])
      for (let layout = 0; layout < LAYOUTS.length && !items; layout++) {
        items = perform(C, weapon, r.steps, layout, fine)
        far = Math.max(far, reached)
        if (items) out.push({ weapon, name: r.name, layout, items })
      }
    if (!items) bad++
    console.log(
      `${items ? 'ok  ' : 'FAIL'} ${weapon} ${r.name}: ${r.steps.map((s) => s.split('.')[1]).join(' ')} ${((performance.now() - t) / 1000).toFixed(1)} s${items ? '' : `, stopped before ${r.steps[far]?.split('.')[1]}`}`,
    )
  }
  mkdirSync(FILE, { recursive: true })
  if (!bad && !only) writeFileSync(`${FILE}${weapon}.json`, JSON.stringify(out) + '\n')
  process.exit(bad ? 1 : 0)
}
