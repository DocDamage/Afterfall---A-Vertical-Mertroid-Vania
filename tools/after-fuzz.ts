/**
 * Seeded random play through every expansion room, weapon, form and mode.
 *   node tools/after-fuzz.ts [ticks]
 * Checks each tick for broken numbers and lost bounds, and replays every descent from a saved copy half way through.
 */
import { fullContent } from '../src/afterfall/registry.ts'
import { livingContent } from '../src/living/registry.ts'
import { unboundContent } from '../src/unbound/registry.ts'
import { abyssContent } from '../src/abyss/registry.ts'
import { D } from '../src/afterfall/kit/rules.ts'
import { newAttempt, newDrill } from '../src/afterfall/modes.ts'
import { newKeep } from '../src/afterfall/state.ts'
import { baseContent } from '../src/content/base.ts'
import { BIT, frameFrom, idle } from '../src/input/frame.ts'
import { applyCommand } from '../src/meta/commands.ts'
import { newProfile, startRun } from '../src/meta/profile.ts'
import { context, geoFor } from '../src/sim/kit.ts'
import { enterRoom } from '../src/sim/rooms.ts'
import { enterSide } from '../src/afterfall/pocket.ts'
import { step } from '../src/sim/step.ts'
import type { GameState } from '../src/sim/types.ts'

const C = fullContent()
const TICKS = Number(process.argv[2] ?? 2400)
const X = { swap: 8192, form: 16384, ability: 32768, execute: 65536 }

/** A save with everything unlocked. */
export function rich(): GameState {
  const G: GameState = { profile: newProfile(), run: null }
  const p = G.profile
  p.weapons = ['scythe', 'fangs', 'cleaver', 'whip']
  p.quantum = true
  p.clears = 1
  p.secured = 5000
  const k = (G.af = newKeep(p))
  k.letter = 1
  k.p.unlocked = [...p.weapons, ...D.weapons.map((w) => w.id)] as typeof k.p.unlocked
  k.p.wins = [...new Set(['nadir', 'limbo', ...D.branches.map((b) => b.source)])] as typeof k.p.wins
  k.p.letters = D.branches.map((b) => b.id)
  k.p.doors = [...k.p.letters]
  k.p.choices = Object.fromEntries(k.p.letters.map((id, i) => [id, (i % 2) as 0 | 1]))
  k.p.forms = D.forms.map((f) => f.id)
  k.p.seals = D.bosses.map((b) => b.id)
  k.p.modeClears = ['plus']
  k.found = D.branches.map((b) => b.from)
  k.hidden = D.bosses.map((b) => b.id)
  k.lever = true
  return G
}
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
function finite(v: unknown, at: string): string {
  if (typeof v === 'number') return Number.isFinite(v) ? '' : at
  if (v && typeof v === 'object') for (const k in v) {
    const r = finite((v as Record<string, unknown>)[k], `${at}.${k}`)
    if (r) return r
  }
  return ''
} // prettier-ignore

let bad = 0
let total = 0
const seen = new Set<string>()
function fuzz(name: string, G: GameState, seed: number) {
  const r = rng(seed)
  let prior = 0
  let held = 0
  const inputs: number[] = []
  const tops = new Set<number>()
  let fed = 0
  let half = ''
  let from = 0
  const cmds: [number, unknown][] = []
  const fail = (why: string) => {
    bad++
    console.log(`FAIL ${name}: ${why}`)
  }
  try {
    for (let i = 0; i < TICKS; i++) {
      const R = G.run
      if (!R || R.over) break
      if (i === TICKS >> 1) {
        half = JSON.stringify({ G, prior })
        from = i
        fed = inputs.length
      }
      if (R.ask) {
        const cmd = R.ask === 'draft' ? { type: 'draft', i: 0 } : R.ask === 'af.next' ? { type: 'af', do: 'next' } : R.ask === 'af.drill' ? { type: 'af', do: 'again' } : R.ask === 'af.arena' ? { type: 'af', do: 'round', i: 1 } : { type: 'close' }
        cmds.push([i, cmd])
        const x = applyCommand(G, cmd as never, C)
        if (!x.ok) R.ask = ''
      } // prettier-ignore
      if (r() < 0.12) {
        held = 0
        const d = r()
        if (d < 0.4) held |= BIT.left
        else if (d < 0.8) held |= BIT.right
        if (r() < 0.25) held |= BIT.up
        else if (r() < 0.35) held |= BIT.down
        if (r() < 0.35) held |= BIT.strike
        if (r() < 0.25) held |= BIT.jump
        if (r() < 0.12) held |= BIT.dash
        if (r() < 0.12) held |= BIT.hook
        if (r() < 0.05) held |= BIT.super
        if (r() < 0.1) held |= X.swap
        if (r() < 0.05) held |= X.form
        if (r() < 0.15) held |= X.ability
        if (r() < 0.08) held |= X.execute
        if (r() < 0.08) held |= BIT.interact
      }
      R.hp = Math.max(R.hp, 6)
      if (r() < 0.01) {
        tops.add(i)
        R.soul = 100
        if (R.af) R.af.s.charge = 100
      }
      step(G, frameFrom(R.tick + 1, held, prior), C)
      prior = held
      inputs.push(held)
      total++
      const n = G.run
      if (!n) break
      seen.add(n.rooms[n.ord]!.tid)
      if (i % 16 === 0) {
        const w = finite(n, 'run') || finite(G.af, 'af')
        if (w) return fail(`broken number at ${w} on tick ${i}`)
        if (Math.abs(n.p.x) > 24.1) return fail(`left the shaft at x ${n.p.x} on tick ${i} in ${n.rooms[n.ord]!.tid}`)
        const g = geoFor(C, n, n.ord)!
        if (n.p.y > g.top + 16 || n.p.y < g.bottom - 4) return fail(`left the room at ${(n.p.y - g.top).toFixed(1)} on tick ${i} in ${g.room.id}`)
      }
    } // prettier-ignore
  } catch (e) {
    return fail((e as Error).stack!.split('\n').slice(0, 5).join('\n   '))
  }
  if (half) texts.push([name, half])
  // The same inputs from the saved half must lead to the same state.
  if (half && G.run) {
    const s = JSON.parse(half) as { G: GameState; prior: number }
    const end = JSON.stringify(G)
    let p = s.prior
    for (let i = from; i < from + inputs.length - fed; i++) {
      for (const [t, c] of cmds) if (t === i) {
        const x = applyCommand(s.G, c as never, C)
        if (!x.ok) s.G.run!.ask = ''
      } // prettier-ignore
      if (!s.G.run || s.G.run.over) break
      const [h, soul] = [inputs[i - from + fed]!, tops.has(i)]
      s.G.run.hp = Math.max(s.G.run.hp, 6)
      if (soul) {
        s.G.run.soul = 100
        if (s.G.run.af) s.G.run.af.s.charge = 100
      }
      step(s.G, frameFrom(s.G.run.tick + 1, h, p), C)
      p = h
    }
    if (JSON.stringify(s.G) !== end) {
      const a = JSON.parse(end) as Record<string, unknown>
      fail(`a restored copy went another way at ${where(a, s.G, '').slice(0, 3).join(', ')}`)
    }
  }
}
function where(a: unknown, b: unknown, at: string): string[] {
  if (JSON.stringify(a) === JSON.stringify(b)) return []
  if (a && b && typeof a === 'object' && typeof b === 'object')
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => where((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${at}.${k}`))
  return [`${at} ${JSON.stringify(a)?.slice(0, 40)} / ${JSON.stringify(b)?.slice(0, 40)}`]
} // prettier-ignore
/** Half-way states, each of which must survive the save file. */
const texts: [string, string][] = []
async function files() {
  const { open, seal } = await import('../src/save/envelope.ts')
  const { defaults } = await import('../src/app/settings.ts')
  const plain = baseContent()
  let n = 0
  let worst = 0
  for (const [name, t] of texts) {
    const { G } = JSON.parse(t) as { G: GameState }
    const R = G.run!
    const mode = R.af?.ch?.mode
    if (R.over || (R.af?.ch?.practice ?? '')) continue
    n++
    const base = { schema: 3 as const, gameVersion: 'fuzz', contentRevision: C.revision, slot: 1 as const, slotGeneration: 1, commitNumber: 1, savedAtUtc: '', lineage: { profile: 'p', id: 'i', ancestors: [] } } // prettier-ignore
    const side = !!mode
    const payload = side
      ? { profile: rich().profile, settings: defaults(), run: null, after: { keep: rich().af!, slots: { [mode]: G } } }
      : { profile: G.profile, settings: defaults(), run: R, after: { keep: G.af!, slots: {} } }
    const text = await seal({ ...base, payload })
    const t0 = performance.now()
    const r = await open(
      text,
      { plain, full: C, living: livingContent(), unbound: unboundContent(), abyss: abyssContent() },
      1,
    )
    worst = Math.max(worst, performance.now() - t0)
    const got = r.ok ? (side ? r.env.payload.after!.slots[mode] : { profile: r.env.payload.profile, run: r.env.payload.run, af: r.env.payload.after!.keep }) : null // prettier-ignore
    const lost = got ? where(JSON.parse(JSON.stringify(G)), JSON.parse(JSON.stringify(got)), '') : ['']
    if (!r.ok || lost.length) {
      bad++
      console.log(
        `FAIL ${name}: the save file ${r.ok ? `lost ${lost.slice(0, 3).join(', ')} ${r.notes.join(' ')}` : `was refused: ${r.why}`}`,
      )
    }
  }
  console.log(`${n} saves written and read, slowest read ${worst.toFixed(1)} ms`)
}

const jobs: [string, () => GameState | string][] = []
const all = [...D.weapons.map((w) => w.id), 'scythe', 'fangs', 'cleaver', 'whip']
let id = 0
const drill = (kind: 'training' | 'boss' | 'room' | 'world', tid: string, set?: (G: GameState) => void) => () => {
  const M = rich()
  const i = id++
  M.af!.primary = all[i % all.length] as never
  M.af!.reserve = all[(i * 5 + 1) % all.length] as never
  if (M.af!.reserve === M.af!.primary) M.af!.reserve = ''
  M.af!.form = D.forms[i % 7]!.id
  M.af!.tech = D.bosses[i % 8]!.id
  set?.(M)
  return newDrill(C, M, { kind, id: tid, run: `f${i}`, seed: 100 + i })
}
/** A campaign descent that walked into a side room. */
export function into(ord: number, tid: string, i: number, solved = true): GameState {
  const G = rich()
  if (!solved) G.af!.p.letters = []
  G.af!.form = D.forms[i % 7]!.id
  startRun(C, G, { id: `s${ord}`, seed: 70 + ord, mode: 'campaign', start: ord })
  G.run!.hold = 0
  enterSide(context(C, G, idle()), tid)
  return G
}
export function climb(id: string): GameState {
  const G = newAttempt(C, rich(), { mode: 'ascent', id: `u${id}`, seed: 5 }) as GameState
  enterRoom(context(C, G, idle()), G.run!.route.indexOf(`return.${id}`), true)
  return G
}
for (const w of all) for (const f of D.forms) jobs.push([`training ${w} ${f.id}`, drill('training', 'training', (M) => Object.assign(M.af!, { primary: w, form: f.id }))]) // prettier-ignore
for (const b of D.bosses) for (const p of [0, 1, 2]) jobs.push([`hidden ${b.id} ${p}`, () => { const G = drill('boss', `hidden.${b.id}`)(); return G }]) // prettier-ignore
for (const [i, b] of D.branches.entries()) jobs.push([`annex ${b.id}`, () => into(3 + 5 * i, `annex.${b.id}`, i)], [`station ${i}`, () => into(3 + 5 * i, 'station', i)], [`climb ${b.id}`, () => climb(b.id)]) // prettier-ignore
for (const q of D.quantum) for (const s of [1, 2, 3, 4]) jobs.push([`world ${q.id} ${s}`, drill('world', q.id)])
for (const m of D.modes) for (const s of [1, 2]) jobs.push([`mode ${m.id} ${s}`, () => newAttempt(C, rich(), { mode: m.id, id: `m${s}`, seed: 40 + s, day: '2026-12-22', marathon: s === 2 })]) // prettier-ignore
for (const s of [0, 1, 6, 11, 16, 21, 26, 31, 36, 41, 45, 46]) jobs.push([`campaign ${s}`, () => {
  const G = rich()
  G.profile.tethers = D.branches.map((b) => b.from)
  startRun(C, G, { id: `c${s}`, seed: 9 + s, mode: 'campaign', start: s })
  return G
}]) // prettier-ignore
if (process.argv[1]?.endsWith('after-fuzz.ts')) {
  const only = process.argv[3]
  const t0 = performance.now()
  jobs.forEach(([n, make], i) => {
    if (only && !n.includes(only)) return
    const G = make()
    if (typeof G === 'string') {
      bad++
      return console.log(`FAIL ${n}: ${G}`)
    }
    fuzz(n, G, 1000 + i)
  })
  console.log(`${jobs.length} descents, ${total} ticks in ${((performance.now() - t0) / 1000).toFixed(1)} s, ${seen.size} different rooms, ${bad} problems`)
  await files()
  process.exit(bad ? 1 : 0)
} // prettier-ignore
