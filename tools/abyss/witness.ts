/**
 * Finds or checks one continuous descent from the surface to the thirty-thousandth metre, played with input frames.
 *   node tools/abyss/witness.ts           search and write tools/fixtures/abyss
 *   node tools/abyss/witness.ts --from 3  go on with leg 3
 *   node tools/abyss/witness.ts --renew   play the stored presses again under changed rules and store where they lead
 *   node tools/abyss/witness.ts --check   replay every leg in parallel and compare the final states
 *   node tools/abyss/witness.ts --gravity --check   verify the expanded campaign with Gravity of Sin enabled
 * Each leg starts with the exact state in which the one before it ended, so the legs together are one run of a new save.
 */
import { fightTitan } from './titan-bot.ts'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gunzipSync, gzipSync } from 'node:zlib'
import { abyssContent } from '../../src/abyss/registry.ts'
import { kit } from '../../src/abyss/kit.ts'
import { circleOrd, endOf, isShaft, newChart, rowOf } from '../../src/abyss/state.ts'
import { newKeep } from '../../src/afterfall/state.ts'
import { fragile } from '../../src/abyss/gravity.ts'
import { BIT, frameFrom } from '../../src/input/frame.ts'
import { play, stateDigest, type Item, type Trace } from '../../src/input/trace.ts'
import { newLife } from '../../src/living/state.ts'
import { applyCommand } from '../../src/meta/commands.ts'
import { newProfile, startRun } from '../../src/meta/profile.ts'
import { step } from '../../src/sim/step.ts'
import type { GameState } from '../../src/sim/types.ts'
import { FAMILY, newVault } from '../../src/unbound/state.ts'
import { clone, goalFor, pathOf, solve, type Node } from '../../src/world/prover.ts'
import { Bot, mood } from './bot.ts'

const C = abyssContent()
const gravity = process.argv.includes('--gravity')
const HOME = fileURLToPath(new URL(gravity ? '../fixtures/gravity/' : '../fixtures/abyss/', import.meta.url))
/** The bridge and circle one, circles two to nine, and the last fall. */
export const LEGS = 10
const file = (k: number) => `${HOME}leg-${k}.json.gz`
const load = (k: number) =>
  existsSync(file(k)) ? (JSON.parse(gunzipSync(readFileSync(file(k))).toString()) as Trace) : null

export function first(weapon?: string, tuning?: 1 | 2 | 3): GameState {
  const G: GameState = { profile: newProfile(), run: null, af: newKeep() }
  G.af!.lw = newLife()
  G.af!.ub = newVault(true)
  G.af!.ab = newChart(true)
  if (weapon) {
    G.profile.weapons = ['scythe', 'fangs', 'cleaver', 'whip']
    const progress = G.af!.p
    progress.unlocked = FAMILY.slice(4, 12) as typeof progress.unlocked
    G.af!.ub.keys = Array.from({ length: 12 }, (_, i) => 12 + i)
    const r = applyCommand(G, { type: 'af', do: 'slots', primary: weapon as never, reserve: '' }, C)
    if (!r.ok) throw Error(r.why)
  }
  startRun(C, G, {
    id: 'thread',
    seed: 20261223,
    mode: 'campaign',
    start: 0,
    ...(gravity
      ? {
          af: {
            gravity: true,
            ...(process.argv.includes('--giants') ? { giants: true } : {}),
            ...(tuning ? { tuning } : {}),
          },
        }
      : {}),
  })
  return G
}
/** A leg ends where the next circle begins, the last one with the end of the story. */
const over = (G: GameState, k: number) =>
  k === LEGS - 1
    ? String(G.run!.over) === 'won'
    : k === 8
      ? G.run!.ord === 46
      : isShaft(G.run!.ord) && circleOrd(G.run!.ord) === k + 1

type Step = { items: Item[]; G: GameState; prior: number }
const add = (list: Item[], m: number) => {
  const last = list.at(-1)
  if (Array.isArray(last) && last[0] === m && last.length === 2) last[1]++
  else list.push([m, 1])
}
const join = (a: Item[], b: Item[]) => {
  for (const it of b) {
    const last = a.at(-1)
    if (Array.isArray(it) && Array.isArray(last) && last[0] === it[0] && last.length === 2 && it.length === 2)
      last[1] += it[1]
    else a.push(Array.isArray(it) ? ([...it] as Item) : it)
  }
}
/** Plays on until a few shelves lower or a seal further. */
function roll(from: Step, k: number, far: number, bench: boolean): (Step & { lost: number; ticks: number }) | null {
  const G = clone(from.G)
  const bot = new Bot(mood(k), from.prior)
  const items: Item[] = []
  const s0 = G.run!.af!.ab!.s
  const gate = s0.gate
  const row = s0.on ?? Math.floor(s0.y / 5)
  const hp = G.run!.hp
  let limit = G.run!.tick + (bench && k < 10 ? 1750 : k ? 5400 : 7200)
  let prior = from.prior
  while (G.run!.tick < limit) {
    let m = bot.next(G)
    if (gravity) {
      const r = G.run!,
        a = r.af!.ab!,
        n = rowOf(r.p.sup)
      if (a.sin!.flight) m = BIT.down | (r.tick % 16 === 0 ? BIT.strike : 0)
      else if (
        n !== null &&
        !a.s.back &&
        !a.s.crossing &&
        a.s.gate - n >= 12 &&
        fragile(n) &&
        !(prior & BIT.flood) &&
        k < 5
      )
        m = BIT.down | BIT.flood
      if (bench && a.sin!.storm && Math.abs(r.p.x - a.sin!.target) < 2) {
        if (a.sin!.flight) m |= a.sin!.target > 0 ? BIT.left : BIT.right
        else if (a.sin!.storm === 9) m |= BIT.parry
      }
    }
    const titan = G.run!.af!.ab!.sin?.titan
    if (titan) {
      if (titan.tick === 1 && titan.phase === 0 && !G.run!.freeze) limit = Math.max(limit, G.run!.tick + 4500)
      m = fightTitan(G.run!, Math.floor(k) % 4)
    }
    step(G, frameFrom(G.run!.tick + 1, m, prior), C)
    add(items, m)
    prior = m
    const R = G.run!
    if (R.over || R.ask) return null
    const s = R.af!.ab!.s
    const n = rowOf(R.p.sup)
    if (!isShaft(R.ord) || s.gate !== gate || (n !== null && !s.back && !s.crossing && n - row >= far && R.p.inv === 0))
      return { items, G, prior, lost: hp - R.hp, ticks: R.tick - from.G.run!.tick }
  }
  return null
}
export function shaft(from: Step, bench = false): Step {
  const path: Step[] = [from]
  let tries = 0
  const visits = new Map<number, number>()
  let deep = 0
  const start = from.G.run!.tick
  while (isShaft(path.at(-1)!.G.run!.ord)) {
    const at = path.at(-1)!
    if (++tries > (bench ? 360 : 6000))
      throw new Error(`No way on at ${kit.Descent.rowAt(at.G.run!.af!.ab!.s.gate).y} m`)
    let best: ReturnType<typeof roll> = null
    // Diversify repeated searches even when backtracking returns to the same depth.
    const tick = at.G.run!.tick
    const repeats = visits.get(tick) ?? 0
    visits.set(tick, repeats + 1)
    for (let k = 0; k < 14; k++) {
      const variant = k ? k + deep * 14 : deep ? 9999 + deep : 0
      const r = roll(at, variant + (bench ? repeats * 17 : 0), 5, bench)
      if (r && (!best || r.lost < best.lost)) best = r
      if (best && (best.lost <= 0 || (bench && best.G.run!.hp >= 3))) break
    }
    if (bench && tries % 10 === 0)
      console.log(
        at.G.run!.weapon,
        'search',
        tries,
        at.G.run!.af!.ab!.s.gate,
        Math.round(at.G.run!.af!.ab!.s.y / 5),
        deep,
        at.G.run!.hp,
      )
    if (best && best.G.run!.hp >= (deep > 6 || (bench && repeats > 0) ? 1 : 2)) {
      path.push(best)
      if (!bench && path.length % 10 === 0) {
        const s = best.G.run!.af!.ab!.s
        console.log(
          `  row ${s.on} of ${endOf(circleOrd(best.G.run!.ord) || 0)}, health ${best.G.run!.hp}, ${((best.G.run!.tick - start) / 120).toFixed(0)} s played, ${tries} tries`,
        )
      }
      if (deep) deep = Math.max(0, deep - 0.34)
    } else {
      // Back to calmer times, a little further with each failure.
      deep = Math.floor(deep) + 1
      for (let i = 0; i < 1 + deep && path.length > 1; i++) path.pop()
    }
  }
  const items: Item[] = []
  for (const p of path.slice(1)) join(items, p.items)
  const last = path.at(-1)!
  return { items, G: last.G, prior: last.prior }
}
/** Everything outside the shaft: the bridge, guardians, Sanctuaries and the last fall. */
function room(from: Step): Step {
  let node: Node = { G: from.G, prior: from.prior, parent: null, segs: [], score: 0, hurt: 0, key: '' }
  const push = (it: Item) => {
    const G = clone(node.G)
    if (Array.isArray(it))
      for (let i = 0; i < it[1]; i++) step(G, frameFrom(G.run!.tick + 1, it[0], i ? it[0] : node.prior), C)
    else {
      const r = applyCommand(G, it, C)
      if (!r.ok) throw new Error(r.why)
    }
    node = { G, prior: Array.isArray(it) ? it[0] : node.prior, parent: node, segs: [it], score: 0, hurt: 0, key: '' }
  }
  if (node.G.run!.hold > 0) push([0, node.G.run!.hold])
  const ord = node.G.run!.ord
  const goal = goalFor(C, node.G)
  let hit: Node | null = null
  for (const [w, n] of [[24, 10], [72, 10], [72, 7], [192, 8]] as const) if ((hit = solve(C, node, goal, w, n))) break // prettier-ignore
  if (!hit) throw new Error(`Nobody passes ${goal.name}`)
  const lost = node.G.run!.hp - hit.G.run!.hp
  node = hit
  console.log(`  ${goal.name}, health lost ${lost}`)
  if (goal.name.endsWith('exit')) {
    push([0, 30])
    push([512, 1])
    push([0, 1])
    if (node.G.run!.ask !== 'exit') throw new Error('The door of the Sanctuary does not answer')
    push({ type: 'exit' })
  } else if (goal.name.endsWith('guardian') && String(node.G.run!.over) !== 'won') {
    const out = solve(C, node, { name: 'leave', fight: false, limit: 80, done: (s) => s.run!.ord !== ord, score: (s) => Math.abs(s.run!.p.x) * 0.2 + s.run!.p.y }, 24) // prettier-ignore
    if (!out) throw new Error('The arena has no exit')
    node = out
  }
  return { items: pathOf(node), G: node.G, prior: node.prior }
}

function find(k: number) {
  const before = k ? load(k - 1) : null
  if (k && !before) throw new Error(`Leg ${k - 1} is missing`)
  // Each leg begins with nothing held, like a resumed save.
  let at: Step = { items: [], G: before ? play(C, before) : first(), prior: 0 }
  const state = clone(at.G)
  const items: Item[] = []
  if (gravity && !k) {
    const vow = { type: 'af', do: 'abyss', act: 'vow', n: 2 } as const
    if (!applyCommand(at.G, vow, C).ok) throw Error('vow')
    items.push(vow)
  }
  const t0 = at.G.run!.tick
  console.log(`leg ${k}, from room ${at.G.run!.ord}`)
  while (!over(at.G, k)) {
    if (gravity) console.log(at.G.run!.ord, at.G.run!.hp, at.G.run!.tick)
    const next = isShaft(at.G.run!.ord) ? shaft(at) : room(at)
    join(items, next.items)
    at = next
  }
  const t: Trace = { v: 2, rules: 1, rev: C.revision, seed: state.run!.seed, mode: 'campaign', start: 0, state, items, ticks: at.G.run!.tick - t0, digest: '' } // prettier-ignore
  // Proof of the proof: the stored frames alone lead there.
  t.digest = stateDigest(play(C, JSON.parse(JSON.stringify(t)) as Trace))
  if (!over(play(C, t), k)) throw new Error('The recording does not repeat')
  mkdirSync(HOME, { recursive: true })
  writeFileSync(file(k), gzipSync(JSON.stringify(t), { level: 9 }))
  console.log(
    `ok   leg ${k}: ${(t.ticks / 120 / 60).toFixed(1)} minutes, ${at.G.run!.af!.ab!.s.cleared.length} seals, health ${at.G.run!.hp}`,
  )
}

function check(k: number): string {
  const t = load(k)
  if (!t) return 'is missing'
  if (t.rev !== C.revision) return 'belongs to other rules'
  const start = first()
  // The recorded descent began before the first four weapons had their extra strokes, and goes on without them.
  if (!t.state!.run!.af!.ub!.kit) delete start.run!.af!.ub!.kit
  const own = k ? load(k - 1)?.digest : stateDigest(start)
  if (stateDigest(t.state!) !== own) return 'does not begin where the one before it ended'
  let low = 99
  let live = 0,
    freefall = 0,
    ascent = 0
  const G = play(C, t, (x) => {
    const r = x.run!,
      g = r.af?.ab?.sin
    low = Math.min(low, r.hp)
    if (g?.arena?.c === k) {
      live++
      ascent = Math.max(ascent, g.arena.ascent)
    }
    if (g?.flight) freefall++
  })
  if (gravity) {
    if (!live) return 'never entered the guardian arena'
    if (k === 9 && (ascent < 1188 || G.run!.af!.ab!.s.cleared.length !== 76))
      return 'incomplete ascent or missing seals'
    console.log('circle', k, 'minimum health', low, 'guardian ticks', live, 'dive ticks', freefall)
  }
  if (stateDigest(G) !== t.digest) return 'ends in another state'
  if (low <= 0) return 'dies on the way'
  return over(G, k) ? '' : 'does not arrive'
}

/** The same presses from the end of the leg before. They count only when they still arrive alive. */
function renew(k: number): string {
  const t = load(k)
  const before = k ? load(k - 1) : null
  if (!t || (k && !before)) return 'is missing'
  t.state = before ? play(C, before) : first()
  t.rev = C.revision
  let low = 99
  const G = play(C, t, (x) => void (low = Math.min(low, x.run!.hp)))
  if (low <= 0) return 'dies on the way'
  if (!over(G, k)) return `does not arrive, it ends in room ${G.run!.ord}`
  t.digest = stateDigest(G)
  mkdirSync(HOME, { recursive: true })
  console.log('renewed', k, t.ticks, G.run!.hp)
  writeFileSync(file(k), gzipSync(JSON.stringify(t), { level: 9 }))
  return ''
}

const args = process.argv.slice(2)
if (process.argv[1]?.endsWith('witness.ts')) {
  const one = args.indexOf('--one')
  if (one >= 0) {
    const k = Number(args[one + 1])
    const why = check(k)
    const t = load(k)
    console.log(`${why ? 'FAIL' : 'ok  '} leg ${k} ${why || `${t!.ticks} ticks`}`)
    process.exit(why ? 1 : 0)
  } else if (args.includes('--renew')) {
    for (let k = args.includes('--from') ? Number(args[args.indexOf('--from') + 1]) : 0; k < LEGS; k++) {
      const why = renew(k)
      console.log(`${why ? 'FAIL' : 'ok  '} leg ${k} ${why}`)
      if (why) process.exit(1)
    }
  } else if (args.includes('--check')) {
    const all = await Promise.all(
      Array.from({ length: LEGS }, (_, k) => new Promise<number>((done) => spawn(process.execPath, [fileURLToPath(import.meta.url), '--one', String(k),...(gravity?['--gravity']:[])], { stdio: 'inherit' }).on('close', (c) => done(c ? 1 : 0)))),
    ) // prettier-ignore
    const bad = all.reduce((a, b) => a + b, 0)
    console.log(`${LEGS} legs of one descent, ${bad} problems`)
    process.exit(bad ? 1 : 0)
  } else {
    const from = args.includes('--from') ? Number(args[args.indexOf('--from') + 1]) : 0
    const to = args.includes('--to') ? Number(args[args.indexOf('--to') + 1]) : LEGS - 1
    for (let k = from; k <= to; k++) find(k)
  }
}
