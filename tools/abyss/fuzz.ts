/**
 * Seeded random play through the shaft.
 *   node tools/abyss/fuzz.ts [seed] [ticks for every place]
 * Every circle is entered at eight depths with everything in hand and with nothing. All buttons are pressed at random,
 * and in the middle the save goes through its file form. Exits with 1 on a crash, a broken number, a courier outside
 * the walls or below a closed seal, a descent that a reload changes, or a save that does not read back.
 */
import { kit } from '../../src/abyss/kit.ts'
import { newChart, starts } from '../../src/abyss/state.ts'
import { checkSess, readKeep } from '../../src/afterfall/save.ts'
import { newKeep } from '../../src/afterfall/state.ts'
import { BIT, frameFrom } from '../../src/input/frame.ts'
import { stateDigest } from '../../src/input/trace.ts'
import { newLife } from '../../src/living/state.ts'
import { applyCommand, type Command } from '../../src/meta/commands.ts'
import { WALL } from '../../src/sim/kit.ts'
import { step } from '../../src/sim/step.ts'
import type { GameState } from '../../src/sim/types.ts'
import { FAMILY, newVault } from '../../src/unbound/state.ts'
import { A as C, deep } from '../../tests/abyss/util.ts'

const [first = '1', length = '2400'] = process.argv.slice(2)
let seed = Number(first)
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const menus = new Set(['pause', 'map', 'loadout', 'photo'])
const bits = Object.entries(BIT).flatMap(([k, v]) => (menus.has(k) ? [] : [v]))
const seen = new Set<number>()
const heard: Record<string, number> = {}
let bad = 0
const fail = (...x: unknown[]) => {
  bad++
  console.log('FAIL', ...x)
}
/** A save with everything of the expansion in hand. */
function rich(G: GameState) {
  const k = (G.af = newKeep(G.profile))
  k.lw = newLife(true)
  k.ub = Object.assign(newVault(true), {
    keys: range(12).map((i) => 12 + i),
    moves: range(16),
    power: range(22),
    cast: 3,
  })
  k.ab = newChart(true)
  k.p.unlocked = FAMILY.slice(0, 12) as typeof k.p.unlocked
  k.p.forms = ['pride', 'greed', 'wrath', 'sloth', 'lust', 'envy', 'gluttony'] as typeof k.p.forms
  k.letter = 1
  G.profile.weapons = ['scythe', 'fangs', 'cleaver', 'whip']
}
const file = (G: GameState) => JSON.parse(JSON.stringify(G)) as GameState
function sound(name: string, G: GameState) {
  const { keep, why } = readKeep(file(G).af) as { keep: unknown; why?: string }
  if (!keep) fail(name, 'the chronicle does not read back:', why)
  const s = G.run?.af ? checkSess(file(G).run!.af!) : []
  if (s.length) fail(name, 'the descent does not read back:', s)
}
let slow = 0
let all = 0
let ticks = 0
function play(name: string, G: GameState, n: number) {
  let prior = 0
  let held = 0
  let twin: GameState | null = null
  for (let i = 0; i < n && G.run && !G.run.over; i++) {
    const R = G.run
    if (i % 9 === 0) {
      held = 0
      for (const b of bits) if (rnd() < 0.09) held |= b
      if (rnd() < 0.35) held |= BIT.down
      if (rnd() < 0.6) held = (held & ~(BIT.left | BIT.right)) | (rnd() < 0.5 ? BIT.left : BIT.right)
    }
    if (R.ask) {
      const cmd = { type: R.ask === 'exit' ? 'exit' : 'close' } as Command
      applyCommand(G, cmd, C)
      R.ask = ''
      twin = null
    }
    for (const g of twin ? [G, twin] : [G]) Object.assign(g.run!, { hp: 6, soul: 100 })
    if (i === n >> 1) {
      sound(name, G)
      twin = file(G)
    }
    const f = () => frameFrom(R.tick + 1, held, prior)
    try {
      const t = performance.now()
      const ev = step(G, f(), C)
      const ms = performance.now() - t
      slow = Math.max(slow, i > 60 ? ms : 0)
      all += ms
      ticks++
      if (twin) step(twin, f(), C)
      for (const e of ev) {
        if (e.kind !== 'af' || !e.id.startsWith('abyss.')) continue
        const k = e.id.replace(/:.*/, '')
        heard[k] = (heard[k] ?? 0) + 1
      }
    } catch (e) {
      return fail(name, i, (e as Error).stack)
    }
    prior = held
    const s = R.af?.ab?.s
    const nums = [R.p.x, R.p.y, R.p.vx, R.p.vy, R.hp, ...R.foes.flatMap((q) => [q.x, q.y, q.hp]), s?.x ?? 0, s?.y ?? 0, s?.v ?? 0, s?.vx ?? 0] // prettier-ignore
    if (!nums.every(Number.isFinite)) return fail(name, i, 'broken number', nums.slice(0, 5))
    const half = R.boss?.ord === R.ord ? R.boss.half : WALL
    if (Math.abs(R.p.x) > half + 0.5) return fail(name, i, 'outside the walls', R.ord, R.p.x)
    if (s && R.ord >= 100_000 && R.ord < 200_000) {
      seen.add(Math.floor(R.p.y / -5))
      if (-R.p.y > s.gate * 5 + 1) return fail(name, i, 'below a closed seal', R.p.y, s.gate)
      if (R.foes.length > 40) return fail(name, i, 'a crowd', R.foes.length)
    }
    if (twin && (twin.run?.p.x !== R.p.x || twin.run.p.y !== R.p.y)) return fail(name, i, 'a reload changes the descent', R.ord) // prettier-ignore
  }
  if (twin && stateDigest(twin) !== stateDigest(G)) fail(name, 'a reload changes the descent in the end')
  sound(name, G)
}
for (const c of range(9))
  for (const d of range(8)) {
    const n = Math.floor(starts[c]! + ((starts[c + 1]! - starts[c]! - 4) * (d + rnd())) / 8)
    const r = deep(1 + 5 * c, d % 2 ? rich : undefined, 1 + Math.floor(rnd() * 1e6)).put(n)
    play(`circle ${c + 1}, row ${n} (${kit.Descent.rowAt(n).kind})`, r.G, Number(length))
  }
console.log(
  `${ticks} ticks in ${seen.size} rows, ${(all / ticks).toFixed(3)} ms each, the slowest ${slow.toFixed(1)} ms`,
)
console.log(Object.entries(heard).map((x) => x.join(' ')).join(', ')) // prettier-ignore
console.log(`Random play through the shaft, ${bad} problems`)
process.exit(bad ? 1 : 0)
