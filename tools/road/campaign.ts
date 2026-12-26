/**
 * Plays the whole four-hour road in one descent with input frames: bridge, 45 stretches, 27 giants, ten guardians, the
 * Nadir and the last letter. It searches ahead, then stores the presses and plays them again from a new save.
 *   node tools/road/campaign.ts [weapon] [--seed=7] [--again]
 *   node tools/road/campaign.ts --check [--reload]  replay everything that was stored, and load the save again and again
 *   node tools/road/campaign.ts --learn          keep the ways of the stored scythe descent as hints for the others
 * --again starts over instead of going on from the last stored place.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gunzipSync, gzipSync } from 'node:zlib'
import { beat, flying } from '../../src/abyss/arena.ts'
import { all, baseOf } from '../../src/abyss/road/engine.ts'
import { stageAtRow, stageHere } from '../../src/abyss/road/road.ts'
import type { Stage } from '../../src/abyss/road/types.ts'
import { isShaft, newChart, rowOf } from '../../src/abyss/state.ts'
import { newKeep } from '../../src/afterfall/state.ts'
import { BIT, frameFrom, idle } from '../../src/input/frame.ts'
import { stateDigest, type Item } from '../../src/input/trace.ts'
import { newLife } from '../../src/living/state.ts'
import { applyCommand, type Command } from '../../src/meta/commands.ts'
import { newProfile, startRun } from '../../src/meta/profile.ts'
import { context, geoFor } from '../../src/sim/kit.ts'
import { step } from '../../src/sim/step.ts'
import type { GameState } from '../../src/sim/types.ts'
import { FAMILY, newVault } from '../../src/unbound/state.ts'
import { clone } from '../../src/world/prover.ts'
import { Bot, mood } from '../abyss/bot.ts'
import { wayHere } from './forms.ts'
import { hunt } from './hunt.ts'
import { C, EARLIER, itemsOf, learn, notes, prove, reach, recite, type Knot } from './pilot.ts'
import { report } from './times.ts'

const HOME = fileURLToPath(new URL('../fixtures/road-campaign/', import.meta.url))
const HINTS = `${HOME}ways.hints.gz`
interface Place { G: GameState; prior: number; items: Item[] } // prettier-ignore

/** A new save on the road with one weapon and nothing else. */
export function begin(weapon = 'scythe', seed = 7): GameState {
  const G: GameState = { profile: newProfile(), run: null, af: newKeep() }
  G.af!.lw = newLife()
  G.af!.ub = newVault(true)
  G.af!.ab = newChart(true)
  if (weapon !== 'scythe') {
    G.profile.weapons = ['scythe', 'fangs', 'cleaver', 'whip']
    const p = G.af!.p
    p.unlocked = FAMILY.slice(4, 12) as typeof p.unlocked
    G.af!.ub.keys = Array.from({ length: 12 }, (_, i) => 12 + i)
    const r = applyCommand(G, { type: 'af', do: 'slots', primary: weapon as never, reserve: '' }, C)
    if (!r.ok) throw Error(r.why)
  }
  startRun(C, G, { id: 'road', seed, mode: 'campaign', start: 0, af: { gravity: true, tuning: 3, giants: true, road: true } }) // prettier-ignore
  if (G.run!.weapon !== weapon) throw Error(`${G.run!.weapon} instead of ${weapon}`)
  return G
}
const sin = (G: GameState) => G.run!.af!.ab!.sin!
const here = (G: GameState): Stage | null => stageHere(context(C, G, idle(G.run!.tick)))
const solved = (G: GameState, st: Stage) => sin(G).road!.solved.includes(st.id)
const at = (p: Place): Place => ({ G: clone(p.G), prior: p.prior, items: [] })
function press(p: Place, m: number) {
  const last = p.items.at(-1)
  if (Array.isArray(last) && last[0] === m && last.length === 2) last[1]++
  else p.items.push([m, 1])
  step(p.G, frameFrom(p.G.run!.tick + 1, m, p.prior), C)
  p.prior = m
}
function order(p: Place, cmd: Command): boolean {
  if (!applyCommand(p.G, cmd, C).ok) return false
  p.items.push(cmd)
  return true
}

/** Down the open shaft, until a stretch, a giant or another room begins or some shelves have passed. */
export function fall(top: Place, k: number): Place | null {
  const p = at(top)
  const bot = new Bot(mood(k), p.prior)
  const { tick, hp } = p.G.run!
  const { gate } = p.G.run!.af!.ab!.s
  const from = -p.G.run!.p.y / 5
  while (p.G.run!.tick < tick + 4200) {
    press(p, bot.next(p.G))
    const R = p.G.run!
    if (R.over || R.ask || R.hp < hp - 3) return null
    // The shaft is stored in parts, and a hop may lead back over the line between two of them.
    if (sin(p.G).titan || !isShaft(R.ord)) return p
    const st = here(p.G)
    if (st && !solved(p.G, st)) return p
    const n = rowOf(R.p.sup)
    const s = R.af!.ab!.s
    if (n !== null && n > from + 0.5 && !s.back && !s.crossing) {
      // Rest on the last shelf above a stretch. From there its porch is in sight.
      const road = sin(p.G).road
      const next = stageAtRow(n + 2, road) ?? stageAtRow(n + 1, road)
      if (next && !solved(p.G, next)) return p
      if (s.gate !== gate || n - from >= 6) return p
    }
  }
  return null
}
/** One stretch from its porch to its open floor, and on through it. */
export function stretch(from: Place, st: Stage, k: number): Place | null {
  const way = wayHere(from.G, st, k)
  if (!way) return null
  const p = at(from)
  // Another try begins a little later, when the machines stand differently.
  for (let i = 0; i < 40 * Math.floor(k / st.way.length); i++) press(p, 0)
  const r = prove(st, way, process.argv.includes('-v'), p.G, p.prior, true)
  if (!r.ok) {
    if (process.argv.includes('-v')) console.log(`    ${st.id}: ${r.why}`)
    return null
  }
  return { G: r.end.G, prior: r.end.prior, items: [...p.items, ...r.items] }
}
/** Walks over the open middle of a finished stretch and lets go. */
export function drop(from: Place, st: Stage, fall: number = BIT.down): Place | null {
  const p = at(from)
  const g = st.g ?? 1
  const floor = baseOf(st) + (g > 0 ? 0 : st.top)
  const { hp } = p.G.run!
  for (let i = 0; i < 1500; i++) {
    const P = p.G.run!.p
    const to = P.x > 0.5 ? BIT.left : P.x < -0.5 ? BIT.right : 0
    // Shelves on the way are left through their floor.
    const thin = P.sup !== null && g * (P.y - floor) > 2
    press(p, (to && !(thin && i % 90 > 60) ? to : fall) | (thin && i % 90 === 70 ? BIT.jump : 0))
    if (p.G.run!.hp < hp - 2 || p.G.run!.over) return null
    if (here(p.G)?.id !== st.id) return p
  }
  return null
}
/** Out of a finished stretch or a room of the Nadir, through the floor that has opened. */
export function leave(from: Place, st: Stage): Place | null {
  // The last press may already have carried the courier through.
  if (here(from.G)?.id !== st.id) return from
  const g = st.g ?? 1
  const root: Knot = { G: clone(from.G), prior: from.prior, from: null, segs: [], score: 0 }
  const by = baseOf(st)
  // A stretch of the shaft opens in the middle. A room opens where its closed block gives way.
  const open = (st.by === undefined ? [] : st.blocks).filter((b) => b.when && !all(sin(root.G).road!.live!, b.when))
  const gap = open.length ? (open[0]!.x0 + open[0]!.x1) / 2 : 0
  const goal = {
    act: 'go',
    done: (G: GameState) => !!G.run!.over || here(G)?.id !== st.id,
    at: (G: GameState): [number, number] =>
      Math.abs(G.run!.p.x - gap) > 3 ? [gap, G.run!.p.y] : [gap, g > 0 ? by - 8 : by + st.top + 8],
  }
  for (const [width, N, limit] of [
    [8, 10, 60],
    [24, 10, 90],
    [60, 8, 120],
  ] as const) {
    // prettier-ignore
    const hit = reach(root, goal, { width, N, limit })
    if (hit) return { G: hit.G, prior: hit.prior, items: itemsOf(hit) }
  }
  return null
}
function giant(from: Place): Place | null {
  const b = sin(from.G).titan!
  const r = hunt(b.row, from.G.run!.weapon, false, false, from, true)
  if (process.argv.includes('-v') && !r.ok) console.log(`    ${r.name}: ${r.why}`)
  return r.ok ? { G: r.G, prior: r.prior, items: r.items } : null
}
/** The guardian of a circle. The hand is the one of the older campaign tests. */
function guardian(from: Place, k: number): Place | null {
  const p = at(from)
  const { ord } = p.G.run!
  for (let t = 0; t < 7000; t++) {
    const R = p.G.run!
    if (R.over === 'dead') return null
    if (R.over || R.ord !== ord || R.ask) return p
    const b = R.boss
    const P = R.p
    if (!b || b.mode === 'dead') {
      press(p, Math.abs(P.x) > 1 ? (P.x < 0 ? BIT.right : BIT.left) : BIT.down)
      continue
    }
    const a = sin(p.G).arena
    const dx = b.x - P.x
    const dy = b.y - P.y
    const to = dx > 0 ? BIT.right : BIT.left
    let m = Math.abs(dx) > 0.85 || P.face * dx < 0 ? to : 0
    if (a && flying(a)) {
      if (Math.abs(dy) > 0.65) m |= dy > 0 ? BIT.up : BIT.down
    } else if (dy * P.g > 1.6 && P.sup && R.act % 6 === 0) m |= BIT.jump
    if (dy > 1.6) m |= BIT.up
    if (dy < -1.6 && !P.sup) m |= BIT.down
    if (k >= 6 && a && beat(a) >= 42 && beat(a) < 91 && Math.hypot(P.x - a.aim, P.y - a.ay) < 2.7)
      m = (a.aim < 0 ? BIT.right : BIT.left) | (beat(a) === 62 ? BIT.dash : 0)
    else if (k >= 12 && R.act % 94 === k && Math.abs(dx) < 3) m |= BIT.dash
    else if (a && beat(a) === 74 && Math.abs(a.aim - P.x) < 2.5) m |= BIT.parry
    else if (k >= 2 && R.act % 20 === 1 && R.soul >= 100 && Math.abs(dx) < 5) m |= BIT.super
    else if (R.act % (k >= 6 ? k + 1 : k % 2 ? 13 : 9) === 0)
      m |= k % 3 === 1 && R.act % 2 === 0 ? BIT.heavy : BIT.strike
    press(p, m)
  }
  return null
}
/** A sanctuary: pay for the camp and what it builds, then go. */
export function rest(from: Place): Place | null {
  const p = at(from)
  const R = p.G.run!
  const x = geoFor(C, R, R.ord)!.props.find((q) => q.kind === 'exit')!.x
  for (let i = 0; i < 40; i++) press(p, 0)
  const ask = (act: 'camp' | 'project', n: number) => order(p, { type: 'af', do: 'abyss', act, n } as Command)
  if (!sin(p.G).road!.spine && ask('camp', 0)) for (const n of [2, 0, 1]) ask('project', n)
  for (let i = 0; i < 900 && !R.ask; i++) {
    const dx = x - R.p.x
    press(p, Math.abs(dx) > 0.45 ? (dx > 0 ? BIT.right : BIT.left) : i % 5 === 0 ? BIT.interact : 0)
  }
  return R.ask === 'exit' && order(p, { type: 'exit' }) ? p : null
}
function bridge(from: Place): Place | null {
  const p = at(from)
  order(p, { type: 'af', do: 'abyss', act: 'vow', n: 2 } as Command)
  for (let i = 0; i < 700 && !isShaft(p.G.run!.ord); i++) press(p, BIT.down | (i % 12 === 1 ? BIT.jump : 0))
  return isShaft(p.G.run!.ord) ? p : null
}

/** What comes next, tried in one of many ways. */
function next(from: Place, k: number): Place | null {
  const { G } = from
  const R = G.run!
  if (sin(G).titan) return giant(from)
  const st = here(G)
  if (st) {
    if (!solved(G, st)) return stretch(from, st, k)
    if (st.by !== undefined) return drop(from, st) ?? drop(from, st, BIT.up) ?? leave(from, st)
    return k === 0 ? drop(from, st) : k < 8 ? fall(from, k) : leave(from, st)
  }
  if (isShaft(R.ord)) {
    const n = rowOf(R.p.sup)
    const down = n === null ? null : (stageAtRow(n + 2) ?? stageAtRow(n + 1))
    if (down && !solved(G, down) && k < 4) return stretch(from, down, k)
    return fall(from, k)
  }
  if (R.ord === 0) return bridge(from)
  return R.ord % 5 === 0 ? rest(from) : guardian(from, k)
}
const name = (G: GameState) => {
  const R = G.run!
  const b = sin(G).titan
  return b
    ? `giant ${b.row}`
    : (here(G)?.id ?? (isShaft(R.ord) ? `row ${Math.floor(R.af!.ab!.s.y / 5)}` : `room ${R.ord}`))
}
const file = (weapon: string, seed: number) => `${HOME}${weapon}-${seed}.json.gz`

/** Learns the ways of a stored descent, from the last shelf above every stretch to its open floor. */
function study(path: string) {
  const t = JSON.parse(gunzipSync(readFileSync(path)).toString()) as { weapon: string; seed: number; rev: string; items: Item[] } // prettier-ignore
  if (t.rev !== C.revision) return
  const p: Place = { G: begin(t.weapon, t.seed), prior: 0, items: [] }
  let from: Place | null = null
  let shelf: string | null = null
  let good = 0
  let all = 0
  for (const it of t.items) {
    if (!Array.isArray(it)) {
      order(p, it)
      continue
    }
    for (let i = 0; i < it[1]; i++) {
      const st = here(p.G)
      const { sup } = p.G.run!.p
      const rest = !st && sup?.startsWith('ab:') && sup !== shelf
      const open = !!st && !solved(p.G, st)
      // The last rest before a stretch is where its way begins.
      if (rest || (open && !from)) {
        from = at(p)
        p.items = []
        shelf = sup
      }
      press(p, it[0])
      if (!open || !solved(p.G, st)) continue
      all++
      if (learn(st, from!.G, from!.prior, p.items, [wayHere(from!.G, st, 0), ...st.way])) good++
      from = null
    }
  }
  console.log(`${good} of ${all} ways learned from ${t.weapon}, seed ${t.seed}`)
}

function play(weapon: string, seed: number) {
  mkdirSync(HOME, { recursive: true })
  if (existsSync(HINTS)) recite(gunzipSync(readFileSync(HINTS)).toString())
  const part = file(weapon, seed).replace('.json.gz', '.part.gz')
  const kept = existsSync(part) && !process.argv.includes('--again') ? (JSON.parse(gunzipSync(readFileSync(part)).toString()) as Place) : null // prettier-ignore
  const path: Place[] = [kept ?? { G: begin(weapon, seed), prior: 0, items: [] }]
  const tried = new Map<number, number>()
  let shown = ''
  let stuck = 0
  while (!path.at(-1)!.G.run!.over) {
    const p = path.at(-1)!
    const R = p.G.run!
    const from = tried.get(R.tick) ?? 0
    let best: Place | null = null
    const many =
      isShaft(R.ord) && !sin(p.G).titan && !here(p.G)
        ? 10
        : sin(p.G).titan
          ? 1
          : here(p.G)
            ? solved(p.G, here(p.G)!)
              ? 9
              : 4
            : 24
    for (let k = from; k < from + many; k++) {
      const t0 = performance.now()
      const q = next(p, k)
      if (process.argv.includes('-v'))
        console.log(`    ${name(p.G)} way ${k}: ${q ? `row ${(-q.G.run!.p.y / 5).toFixed(1)}, health ${q.G.run!.hp}` : 'no'}, ${((performance.now() - t0) / 1000).toFixed(1)} s`) // prettier-ignore
      if (q && (!best || q.G.run!.hp > best.G.run!.hp)) best = q
      if (best && best.G.run!.hp >= Math.min(R.hp, 4)) break
      // A slow search is not worth one heart.
      if (best && best.G.run!.hp >= 3 && k - from >= 3) break
    }
    tried.set(R.tick, from + many)
    const what = name(p.G)
    if (best && best.G.run!.hp >= (stuck > 5 ? 1 : 2)) {
      same(p, best, what)
      path.push(best)
      if (what !== shown && !what.startsWith('row'))
        console.log(`${weapon} ${what}: ${((best.G.run!.tick - R.tick) / 120).toFixed(0)} s, health ${best.G.run!.hp}, ${(best.G.run!.tick / 7200).toFixed(1)} min played`) // prettier-ignore
      shown = what
      stuck = Math.max(0, stuck - 0.5)
      if (path.length % 4 === 0) save(part, path)
    } else {
      stuck++
      if (stuck > 60) throw Error(`No way on at ${what}`)
      const back = Math.min(path.length - 1, 1 + Math.floor(stuck / 2))
      console.log(`${weapon} ${what} with health ${R.hp}: back by ${back}`)
      for (let i = 0; i < back; i++) path.pop()
    }
  }
  const end = path.at(-1)!
  const items = path.flatMap((q) => q.items)
  writeFileSync(file(weapon, seed), gzipSync(JSON.stringify({ weapon, seed, rev: C.revision, feel: 1, items, digest: stateDigest(end.G) }), { level: 9 })) // prettier-ignore
  rmSync(part, { force: true })
  console.log(verify(file(weapon, seed)).join('\n'))
}
/** The presses alone must lead to the state that the search has found. */
function same(from: Place, to: Place, what: string) {
  const q: Place = { G: JSON.parse(JSON.stringify(from.G)) as GameState, prior: from.prior, items: [] }
  for (const it of to.items)
    if (!Array.isArray(it)) order(q, it)
    else for (let i = 0; i < it[1]; i++) press(q, it[0])
  if (stateDigest(q.G) === stateDigest(to.G)) return
  const [a, b] = [q.G, to.G].map((G) => JSON.stringify(G))
  let i = 0
  while (a![i] === b![i]) i++
  throw Error(`${what}: presses and search part at …${a!.slice(i - 90, i + 60)}… and …${b!.slice(i - 90, i + 60)}…`)
}
/** Only the end of the way is stored with its state. */
function save(part: string, path: Place[]) {
  const end = path.at(-1)!
  writeFileSync(part, gzipSync(JSON.stringify({ G: end.G, prior: end.prior, items: path.flatMap((q) => q.items) })))
}
/** Plays a stored descent from a new save and counts what it met. */
export function verify(path: string): string[] {
  const t = JSON.parse(gunzipSync(readFileSync(path)).toString()) as { weapon: string; seed: number; rev: string; feel?: 1; items: Item[]; digest: string } // prettier-ignore
  if (t.rev !== C.revision) throw Error('Recorded with other content')
  // A descent from before the blows had weight keeps the rules of its time.
  const own = t.feel ? C : EARLIER
  let G = begin(t.weapon, t.seed)
  if (!t.feel) delete G.run!.af!.ub!.kit
  const reload = process.argv.includes('--reload') ? 97 : 0
  const met = { giants: new Set<string>(), low: 99, lost: 0 }
  // Ticks and hearts: against giants, against guardians.
  const spent = { giants: [0, 0], guardians: [0, 0] }
  let prior = 0
  let hp = G.run!.hp
  for (const it of t.items) {
    if (!Array.isArray(it)) {
      const r = applyCommand(G, it, own)
      if (!r.ok) throw Error(r.why)
      continue
    }
    for (let i = 0; i < it[1]; i++) {
      if (reload && G.run!.tick % reload === 0) G = JSON.parse(JSON.stringify(G)) as GameState
      step(G, frameFrom(G.run!.tick + 1, it[0], prior), own)
      prior = it[0]
      const R = G.run!
      const b = sin(G).titan
      if (b) met.giants.add(`${b.row}.${b.phase}`)
      if (R.weapon !== t.weapon) throw Error('Weapon changed')
      met.lost += Math.max(0, hp - R.hp)
      const fight = b ? spent.giants : R.boss && R.boss.mode !== 'dead' ? spent.guardians : null
      if (fight) {
        fight[0]!++
        fight[1]! += Math.max(0, hp - R.hp)
      }
      met.low = Math.min(met.low, R.hp)
      hp = R.hp
    }
  }
  const R = G.run!
  const g = sin(G)
  const m = G.af!.ab!.memory!
  const wrong: string[] = []
  if (R.over !== 'won') wrong.push(`ends as ${R.over || 'unfinished'}`)
  if (stateDigest(G) !== t.digest) wrong.push('another final state')
  if (new Set(g.giants).size !== 27 || met.giants.size !== 81) wrong.push(`${g.giants!.length} giants, ${met.giants.size} hearts`) // prettier-ignore
  if (m.won.length !== 10) wrong.push(`${m.won.length} guardians`)
  if (new Set(R.af!.ab!.s.cleared).size !== 76) wrong.push(`${R.af!.ab!.s.cleared.length} seals`)
  const d = G.af!.ab!.atlas!.diaries.find((q) => q.run === R.id)!
  return [
    `${wrong.length ? 'FAIL' : 'ok  '} ${t.weapon}, seed ${t.seed}: ${(R.tick / 7200).toFixed(1)} minutes, ${met.lost} hearts lost, least health ${met.low}, ending ${G.af!.ab!.atlas!.endings.at(-1) ?? 'none'} ${wrong.join('; ')}`,
    ...(process.argv.includes('--times')
      ? [
          ...Object.entries(spent).map(
            ([k, [n, h]]) => `  ${t.weapon} against ${k}: ${(n! / 7200).toFixed(1)} minutes, ${h} hearts lost`,
          ),
          ...report({ file: 'automatic', d }),
        ]
      : []),
  ]
}

if (process.argv[1]?.endsWith('campaign.ts')) {
  const args = process.argv.slice(2)
  const one = args.find((a) => a.startsWith('--file='))?.slice(7)
  if (one) {
    const out = verify(HOME + one)
    console.log(out.join('\n'))
    process.exit(out[0]!.startsWith('ok') ? 0 : 1)
  }
  if (args.includes('--check')) {
    const list = readdirSync(HOME).filter((q) => q.endsWith('.json.gz'))
    let bad = list.length ? 0 : 1
    await Promise.all(
      Array.from({ length: 6 }, async () => {
        for (let f = list.shift(); f; f = list.shift()) {
          const more = args.filter((a) => a === '--reload' || a === '--times')
          const code = await new Promise((done) =>
            spawn(process.execPath, [fileURLToPath(import.meta.url), `--file=${f}`, ...more], { stdio: 'inherit' }).on(
              'close',
              done,
            ),
          )
          if (code) bad++
        }
      }),
    )
    console.log(bad ? `${bad} descents failed` : 'Every descent ends in its stored state')
    process.exit(bad ? 1 : 0)
  }
  if (args.includes('--learn')) {
    study(file('scythe', 7))
    writeFileSync(HINTS, gzipSync(notes(), { level: 9 }))
    process.exit(0)
  }
  const weapon = args.find((a) => !a.startsWith('-')) ?? 'scythe'
  play(weapon, Number(args.find((a) => a.startsWith('--seed='))?.slice(7) ?? 7))
}
