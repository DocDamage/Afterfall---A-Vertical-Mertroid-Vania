/**
 * Seeded random play through the Unbound layer.
 *   node tools/unbound-fuzz.ts [arms|boss|foes|rooms|modes|all] [seed] [ticks]
 * Every part checks for crashes, broken numbers, lost bounds and saves that do not read back. Exits with 1 on a finding.
 */
import { newDrill } from '../src/afterfall/modes.ts'
import { checkSess, readKeep } from '../src/afterfall/save.ts'
import { newKeep } from '../src/afterfall/state.ts'
import { BIT, frameFrom, idle } from '../src/input/frame.ts'
import { stateDigest } from '../src/input/trace.ts'
import { newLife } from '../src/living/state.ts'
import { applyCommand, type Command } from '../src/meta/commands.ts'
import { newProfile } from '../src/meta/profile.ts'
import { spawnFoe } from '../src/sim/foes.ts'
import { context } from '../src/sim/kit.ts'
import { step } from '../src/sim/step.ts'
import type { GameState } from '../src/sim/types.ts'
import { arenaOf, letterOfTheDay, newUnbound, reportUnbound, storyDrill } from '../src/unbound/modes.ts'
import { home, visit } from '../src/unbound/places.ts'
import { unboundContent } from '../src/unbound/registry.ts'
import { DEN_IDS } from '../src/unbound/rooms.ts'
import { vaultSchema } from '../src/unbound/save.ts'
import { SPECIES } from '../src/unbound/species.ts'
import { FAMILY, isRelic, newVault } from '../src/unbound/state.ts'

const C = unboundContent()
const [part = 'all', first = '1', length = ''] = process.argv.slice(2)
const T = (n: number) => Number(length) || n
let seed = Number(first)
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const calm = new Set(['pause', 'map', 'loadout', 'photo', 'interact'])
const bits = Object.entries(BIT).flatMap(([k, v]) => (calm.has(k) ? [] : [v]))
const tells: Record<string, number> = {}
let bad = 0
const fail = (...x: unknown[]) => {
  bad++
  console.log('FAIL', ...x)
}

/** A save with everything of the layer in hand. */
function rich(): GameState {
  const G: GameState = { profile: newProfile(), run: null }
  const k = (G.af = newKeep(G.profile))
  k.lw = newLife(true)
  k.ub = Object.assign(newVault(true), {
    keys: range(12).map((i) => 12 + i), moves: range(16), power: range(22), cast: 3, decoded: range(11), found: [0, 1, 2, 3], walls: range(11),
  }) // prettier-ignore
  k.p.unlocked = FAMILY.slice(0, 12) as typeof k.p.unlocked
  k.p.forms = ['pride', 'greed', 'wrath', 'sloth', 'lust', 'envy', 'gluttony'] as typeof k.p.forms
  k.p.wins = ['limbo'] as typeof k.p.wins
  k.letter = 1
  G.profile.quantum = true
  G.profile.weapons = ['scythe', 'fangs', 'cleaver', 'whip']
  return G
}
function sound(name: string, G: GameState) {
  const { keep, why } = readKeep(JSON.parse(JSON.stringify(G.af))) as { keep: unknown; why?: string }
  if (!keep) fail(name, 'keep', why)
  const s = G.run?.af ? checkSess(JSON.parse(JSON.stringify(G.run.af))) : []
  if (s.length) fail(name, 'session', s)
}
function play(name: string, G: GameState, n: number, o: { mortal?: boolean; frail?: boolean } = {}) {
  let prior = 0
  let held = 0
  let kills = 0
  for (let i = 0; i < n && G.run && !G.run.over; i++) {
    const R = G.run
    if (i % 7 === 0) {
      held = 0
      for (const b of bits) if (rnd() < 0.11) held |= b
      if (rnd() < 0.42) held |= BIT.strike
      const t = R.boss ?? R.foes.find((f) => f.hp > 0 && f.tag !== 'perch')
      if (t && rnd() < 0.6) held = (held & ~(BIT.left | BIT.right)) | (t.x > R.p.x ? BIT.right : BIT.left)
    }
    if (!o.mortal) Object.assign(R, { hp: 6, soul: 100 })
    if (o.frail) for (const f of R.foes) if (f.tag !== 'perch') f.hp = Math.min(f.hp, 40)
    R.ask = ''
    let ev
    try {
      ev = step(G, frameFrom(R.tick + 1, held, prior), C)
    } catch (e) {
      fail(name, i, (e as Error).stack)
      return kills
    }
    prior = held
    for (const e of ev) {
      if (e.kind === 'kill') kills++
      if (e.kind !== 'af' || !e.id.startsWith('ub.')) continue
      const k = e.id.replace(/:.*/, '')
      tells[k] = (tells[k] ?? 0) + 1
    }
    if (![R.p.x, R.p.y, R.p.vx, R.p.vy, ...R.foes.flatMap((f) => [f.x, f.y])].every(Number.isFinite)) {
      fail(name, i, 'broken number')
      return kills
    }
  }
  sound(name, G)
  stateDigest(G)
  return kills
}
const parts: Record<string, () => void> = {
  arms() {
    FAMILY.forEach((id, w) => {
      const G = rich()
      const k = G.af!
      if (isRelic(id)) k.ub!.first = id
      else k.primary = id as 'scythe'
      if (w < 4) G.profile.weapon = id as 'scythe'
      k.ub!.cast = w % 22
      const q = w % 3 === 2
      const r = applyCommand(G, { type: 'begin', id: `f${w}`, seed: 7 + w, mode: q ? 'quantum' : 'campaign', start: 0 } as Command, C) // prettier-ignore
      if (!r.ok) return fail(id, r.why)
      if ((G.run!.weapon as string) !== id) fail(id, 'the descent holds another weapon')
      play(id, G, T(4000))
    })
  },
  boss() {
    for (const i of range(22)) {
      const G = newDrill(C, rich(), { kind: 'boss', id: arenaOf(i), run: `b${i}`, seed: 5, phase: i % 3 })
      play(`guardian ${i}`, G, T(3500))
      if (!G.run?.af?.ub?.parts) fail('guardian', i, 'has no parts')
    }
  },
  foes() {
    for (const s of SPECIES) {
      const G = newDrill(C, rich(), { kind: 'training', id: '', run: `s${s.id}`, seed: 5 })
      const R = G.run!
      R.af!.ch!.endless = true
      const S = context(C, G, idle(R.tick))
      spawnFoe(S, { kind: `ub${s.id}`, x: 5, sy: S.geo.plats[0]!.y, ord: R.ord, tag: 'wave', seq: 60 }).mode = 'move'
      R.p.x = -5
      let prior = 0
      let blows = 0
      let hurt = 0
      for (let i = 0; i < T(1500); i++) {
        R.hp = 6
        const held = i % 400 < 200 ? 0 : BIT.jump
        for (const e of step(G, frameFrom(R.tick + 1, held, prior), C)) {
          if (e.kind === 'release') blows++
          if (e.kind === 'hurt') hurt++
        }
        prior = held
        const f = R.foes[0]
        if (f && Math.abs(f.x) > 14.2) return fail(s.name, 'left the room', f.x)
      }
      if (!blows || !hurt) console.log(`mild: ${s.name} (${s.ways.join(', ')}), ${blows} attacks, ${hurt} hits`)
      play(s.name, G, T(800))
    }
  },
  rooms() {
    for (const id of [
      ...DEN_IDS,
      ...range(11).map((c) => `ub.${c}.run`),
      ...range(11).map((c) => `ub.${c}.under`),
      'ub.home',
    ]) {
      // prettier-ignore
      const G = rich()
      applyCommand(G, { type: 'begin', id: 'r', seed: 3, mode: 'campaign', start: 0 } as Command, C)
      const S = context(C, G, idle(G.run!.tick))
      if (!(id === 'ub.home' ? home(S) : visit(S, id))) fail(id, 'cannot be entered')
      play(id, G, T(3000), { frail: true })
    }
  },
  modes() {
    for (const mode of ['letters', 'survival', 'flight', 'forge', 'flawless', 'eclipse']) {
      const m = rich()
      const k = m.af!.ub!
      k.clears = 1
      const G = newUnbound(C, m, { mode, id: mode, seed: 77, weapon: 'unwritten' })
      if (typeof G === 'string') {
        fail(mode, G)
        continue
      }
      play(mode, G, T(20000), { mortal: mode === 'flawless', frail: mode !== 'letters' })
      const c = G.run!.af!.ch!
      reportUnbound(m, G)
      if (!vaultSchema.safeParse(m.af!.ub).success) fail(mode, 'wrote a broken vault')
      console.log(`${mode}: room ${G.run!.ord}, ${c.over || 'still open'}, score ${JSON.stringify(c.score)}`)
    }
    play('post', letterOfTheDay(C, { mode: 'post', id: 'p', seed: 1, day: '2026-12-22' }), T(9000))
    play('story', storyDrill(C, rich(), 3, 'st'), T(9000))
  },
}
for (const [name, run] of Object.entries(parts)) if (part === 'all' || part === name) run()
console.log(JSON.stringify(tells))
console.log(bad ? `${bad} findings` : `${part}: no findings`)
process.exitCode = bad ? 1 : 0
