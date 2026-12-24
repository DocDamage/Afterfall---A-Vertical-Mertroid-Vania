/**
 * Seeded random play on the long road.
 *   node tools/road/fuzz.ts [seed] [ticks for every place]
 * Every stretch, side room and giant is entered somewhere along its recorded way, with the first equipment and with
 * everything in hand. All buttons are pressed at random, and in the middle the save goes through its file form. Exits
 * with 1 on a crash, a broken number, a courier outside the walls or below a closed floor, a descent that a reload
 * changes, or a save that does not read back.
 */
import { annexes } from '../../src/abyss/road/annex.ts'
import { baseOf } from '../../src/abyss/road/engine.ts'
import { giants } from '../../src/abyss/road/giants.ts'
import { stageHere } from '../../src/abyss/road/road.ts'
import { stages } from '../../src/abyss/road/stages.ts'
import type { Stage } from '../../src/abyss/road/types.ts'
import { checkSess, readKeep } from '../../src/afterfall/save.ts'
import { BIT, frameFrom, idle } from '../../src/input/frame.ts'
import { stateDigest, type Item } from '../../src/input/trace.ts'
import { applyCommand, type Command } from '../../src/meta/commands.ts'
import { context } from '../../src/sim/kit.ts'
import { step } from '../../src/sim/step.ts'
import type { GameState } from '../../src/sim/types.ts'
import { FAMILY, newVault } from '../../src/unbound/state.ts'
import { beside } from './hunt.ts'
import { above, C, kept } from './pilot.ts'

const [first = '1', length = '3000'] = process.argv.slice(2)
let seed = Number(first)
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const menus = new Set(['pause', 'map', 'loadout', 'photo'])
const bits = Object.entries(BIT).flatMap(([k, v]) => (menus.has(k) ? [] : [v]))
const file = (G: GameState) => JSON.parse(JSON.stringify(G)) as GameState
const heard: Record<string, number> = {}
let bad = 0
let ticks = 0
let slow = 0
const fail = (...x: unknown[]) => {
  bad++
  console.log('FAIL', ...x)
}
/** Everything in hand, the way a long save has it. */
function rich(G: GameState) {
  const k = G.af!
  k.ub = Object.assign(newVault(true), { keys: range(12).map((i) => 12 + i), moves: range(16), power: range(22), cast: 3 }) // prettier-ignore
  k.p.unlocked = FAMILY.slice(0, 12) as typeof k.p.unlocked
  k.p.forms = ['pride', 'greed', 'wrath', 'sloth', 'lust', 'envy', 'gluttony'] as typeof k.p.forms
  G.profile.weapons = ['scythe', 'fangs', 'cleaver', 'whip']
}
/** Presses a share of a recorded way. */
function along(G: GameState, items: Item[] | null, share: number) {
  const all = (items ?? []).flatMap((it) => (Array.isArray(it) ? Array<number>(it[1]).fill(it[0]) : []))
  let prior = 0
  for (const m of all.slice(0, Math.floor(all.length * share))) {
    step(G, frameFrom(G.run!.tick + 1, m, prior), C)
    prior = m
  }
  return G
}
function sound(name: string, G: GameState) {
  const { keep, why } = readKeep(file(G).af) as { keep: unknown; why?: string }
  if (!keep) fail(name, 'the chronicle does not read back:', why)
  const s = G.run?.af ? checkSess(file(G).run!.af!) : []
  if (s.length) fail(name, 'the descent does not read back:', s)
}
function play(name: string, G: GameState, n: number) {
  let prior = 0
  let held = 0
  let twin: GameState | null = null
  for (let i = 0; i < n && G.run && !G.run.over; i++) {
    const R = G.run
    if (i % 9 === 0) {
      held = 0
      for (const b of bits) if (rnd() < 0.08) held |= b
      if (rnd() < 0.1) held |= BIT.down
      if (rnd() < 0.7) held = (held & ~(BIT.left | BIT.right)) | (rnd() < 0.5 ? BIT.left : BIT.right)
      if (rnd() < 0.3) held |= BIT.jump
    }
    if (R.ask) {
      applyCommand(G, { type: R.ask === 'exit' ? 'exit' : 'close' } as Command, C)
      R.ask = ''
      twin = null
    }
    for (const g of twin ? [G, twin] : [G]) Object.assign(g.run!, { hp: 6, soul: 100 })
    if (i === n >> 1) {
      sound(name, G)
      twin = file(G)
    }
    try {
      const t = performance.now()
      const ev = step(G, frameFrom(R.tick + 1, held, prior), C)
      if (i > 60) slow = Math.max(slow, performance.now() - t)
      ticks++
      if (twin) step(twin, frameFrom(R.tick + 1, held, prior), C)
      for (const e of ev)
        if (e.kind === 'af' && e.id.startsWith('abyss.road.')) {
          const k = e.id.slice(11).replace(/:.*/, '')
          heard[k] = (heard[k] ?? 0) + 1
        }
    } catch (e) {
      return fail(name, i, (e as Error).stack)
    }
    prior = held
    const g = R.af!.ab!.sin!
    const L = g.titan?.live ?? g.road!.live
    const nums = [R.p.x, R.p.y, R.p.vx, R.p.vy, R.hp, ...R.foes.flatMap((q) => [q.x, q.y, q.hp]), ...(L ? [...L.u, ...L.v, ...L.w] : [])] // prettier-ignore
    if (!nums.every(Number.isFinite)) return fail(name, i, 'broken number', nums.slice(0, 6))
    const st: Stage | null = stageHere(context(C, G, idle(R.tick)))
    const half = R.boss?.ord === R.ord ? R.boss.half : (st?.half ?? 14)
    if (Math.abs(R.p.x) > half + 0.5) return fail(name, i, 'outside the walls', st?.id, R.p.x)
    if (st && !g.titan && st.by === undefined && !g.road!.solved.includes(st.id) && R.p.y < baseOf(st) - 0.5)
      return fail(name, i, 'below a closed floor', st.id, R.p.y - baseOf(st))
    if (R.foes.length > 40) return fail(name, i, 'a crowd', R.foes.length)
    if (twin && (twin.run?.p.x !== R.p.x || twin.run.p.y !== R.p.y)) return fail(name, i, 'a reload changes the descent', st?.id) // prettier-ignore
  }
  if (twin && stateDigest(twin) !== stateDigest(G)) fail(name, 'a reload changes the descent in the end')
  sound(name, G)
}
for (const st of [...stages, ...annexes]) {
  st.way.forEach((_, i) => play(`${st.id}#${i}`, along(above(st), kept(`${st.id}-${i}`), rnd() * 0.95), Number(length)))
  play(`${st.id} rich`, above(st, 1 + Math.floor(rnd() * 1e6), rich), Number(length))
}
for (const g of giants) {
  play(g.st.name, along(beside(g.row), kept(`giant-${g.row}-scythe`), 0.1 + rnd() * 0.85), Number(length))
  const w = FAMILY[Math.floor(rnd() * FAMILY.length)]!
  play(`${g.st.name} ${w}`, beside(g.row, w, 1 + Math.floor(rnd() * 1e6)), Number(length))
}
console.log(`${ticks} ticks, the slowest ${slow.toFixed(1)} ms`)
console.log(Object.entries(heard).map((x) => x.join(' ')).join(', ')) // prettier-ignore
console.log(`Random play on the long road, ${bad} problems`)
process.exit(bad ? 1 : 0)
