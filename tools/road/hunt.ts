/**
 * Fights the giants of the road from the first step to the last heart with real presses.
 *   node tools/road/hunt.ts                       every giant with the scythe
 *   node tools/road/hunt.ts 111 --weapon=bells -v
 *   node tools/road/hunt.ts --photos
 *   node tools/road/hunt.ts --weapon=bells --seed=11
 */
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { giantAt, giants } from '../../src/abyss/road/giants.ts'
import { standOn } from '../../src/abyss/rows.ts'
import { gateFrom, ordAt } from '../../src/abyss/state.ts'
import { bare, beatOf, coreX, coreY, recipe, strikes, titanName } from '../../src/abyss/titans.ts'
import { newKeep } from '../../src/afterfall/state.ts'
import { BIT, frameFrom, idle } from '../../src/input/frame.ts'
import { newChart } from '../../src/abyss/state.ts'
import { newLife } from '../../src/living/state.ts'
import { newProfile, startRun } from '../../src/meta/profile.ts'
import { context, HY } from '../../src/sim/kit.ts'
import { enterRoom } from '../../src/sim/rooms.ts'
import { step } from '../../src/sim/step.ts'
import type { GameState, Run } from '../../src/sim/types.ts'
import { newVault } from '../../src/unbound/state.ts'
import { clone } from '../../src/world/prover.ts'
import { fightTitan } from '../abyss/titan-bot.ts'
import { photograph, type Shot } from '../photo.ts'
import { C, footing, itemsOf, keep, kept, recall, seek, target, type Hint, type Knot } from './pilot.ts'
import type { Item } from '../../src/input/trace.ts'

export function beside(row: number, weapon = 'scythe', seed = 7): GameState {
  const G: GameState = { profile: newProfile(), run: null, af: newKeep() }
  G.af!.lw = newLife()
  G.af!.ub = newVault(true)
  G.af!.ab = newChart(true)
  startRun(C, G, {
    id: 'hunt',
    seed,
    mode: 'campaign',
    start: 0,
    af: { gravity: true, tuning: 3, giants: true, road: true },
  })
  const R = G.run!
  R.weapon = weapon as typeof R.weapon
  const a = R.af!.ab!
  a.from = row - 1
  a.s.gate = gateFrom(row - 1)
  enterRoom(context(C, G, idle()), ordAt(row - 1), true)
  a.s.gate = gateFrom(row - 1)
  standOn(context(C, G, idle()), row - 1)
  R.foes = []
  R.p.sup = null
  R.p.y -= 0.4
  R.p.vy = -16
  return G
}
/**
 * What a person does who has seen the warning: leaves the marked ground while there is time, and jumps when the sweep is
 * close, not when it has arrived. `null` leaves the hand to the fight.
 */
function dodge(R: Run, mid: number, edge: number): number | null {
  const b = R.af!.ab!.sin!.titan!
  const P = R.p
  const t = beatOf(b)
  const k = recipe(b)
  if (k === 1 && t >= 58 && t < 159) {
    for (let i = 0; i < 34; i++) {
      const at = strikes({ ...b, tick: b.tick - t + Math.max(88, t + i) })
      if (t + i < 88 || t + i >= 159 || !at.some((q) => P.x > q.x0 - 1 && P.x < q.x1 + 1)) continue
      if (P.sup === null) return BIT.jump
      // The last blow ends before the jump.
      return i <= 20 ? BIT.jump : 0
    }
    return null
  }
  if (k === 0 && t >= 30 && t < 102) {
    const zones = strikes(b)
    const safe = (u: number) => Math.abs(u - mid) < edge && zones.every((q) => u < q.x0 - 0.75 || u > q.x1 + 0.75)
    if (safe(P.x)) return null
    for (let i = 1; i < 130; i++)
      for (const d of [1, -1]) if (safe(P.x + 0.1 * i * d)) return d > 0 ? BIT.right : BIT.left
    // No free ground on this ledge: low blows can be jumped.
    if (zones[0]!.y1 - zones[0]!.y0 < 3 && t >= 72) return BIT.jump
  }
  return null
}
const courses = new Map<number, Map<string, Hint>>()
/** The recorded course through a hall, step by step. A campaign tries it before it searches. */
function course(row: number): Map<string, Hint> {
  const old = courses.get(row)
  if (old) return old
  const out = new Map<string, Hint>()
  courses.set(row, out)
  const q = giantAt(row)!
  const keys = (kept(`giant-${row}-scythe`) ?? []).flatMap((it) => (Array.isArray(it) ? Array<number>(it[1]).fill(it[0]) : [])) // prettier-ignore
  const G = beside(row)
  let prior = 0
  let n = 0
  const on = () => G.run!.af!.ab!.sin!.titan
  const go = () => {
    step(G, frameFrom(G.run!.tick + 1, keys[n]!, prior), C)
    prior = keys[n++]!
    return prior
  }
  while (n < keys.length && !on()) go()
  for (let phase = 0; phase < 4; phase++) {
    while (n < keys.length && on() && (phase < 3 ? on()!.phase !== phase || on()!.rest : !on()!.out)) go()
    for (const s of q.ways[phase] ?? []) {
      if (!on()) break
      const t = target(q.st, s)
      const hint: Hint = { keys: [], sup: G.run!.p.sup, x: footing(q.st, G) }
      while (n < keys.length && on() && !t.done(G)) hint.keys.push(go())
      out.set(`${phase}.${s}`, hint)
    }
  }
  return out
}
export interface Hunt { row: number; name: string; ok: boolean; why: string; ticks: number; low: number; falls: number; shots: Shot[]; items: Item[]; G: GameState; prior: number } // prettier-ignore
/** Fights one giant from the shelf above it, or from any state in which it is already awake. */
export function hunt(
  row: number,
  weapon = 'scythe',
  talk = false,
  shoot = false,
  from?: { G: GameState; prior: number },
  quick = false,
): Hunt {
  // prettier-ignore
  const q = giantAt(row)!
  let G = from ? clone(from.G) : beside(row, weapon)
  let prior = from?.prior ?? 0
  const shots: Shot[] = []
  const items: Item[] = []
  const play = (m: number) => {
    items.push([m, 1])
    step(G, frameFrom(G.run!.tick + 1, m, prior), C)
    prior = m
  }
  const sin = () => G.run!.af!.ab!.sin!
  const start = G.run!.tick
  const name = q.st.name
  let low = G.run!.hp
  let falls = 0
  const end = (ok: boolean, why = ''): Hunt => ({
    row,
    name,
    ok,
    why,
    ticks: G.run!.tick - start,
    low,
    falls,
    shots,
    items,
    G,
    prior,
  })
  for (let i = 0; i < 160 && !sin().titan; i++) play(BIT.down)
  if (!sin().titan) return end(false, 'never met')
  if (titanName(sin().titan!) !== name) return end(false, 'wrong name')
  const shot = (n: string) => shoot && shots.push({ G: clone(G), name: `giant-${row}-${n}` })
  const known = quick ? course(row) : null
  const walk = (steps: string[], phase: number, round = 0): string => {
    for (const [i, s] of steps.entries()) {
      const t = target(q.st, s)
      if (t.done(G)) continue
      // A stray blow may have thrown the lever already.
      if (s[0] === 's' && steps[i + 1]?.[0] === 'c' && target(q.st, steps[i + 1]!).done(G)) continue
      // A long-stroke lever can still be travelling when a heart breaks.
      // Hitting it again would send it back to the locked position.
      const trigger = s[0] === 's' ? q.st.switches[Number(s.slice(1))] : undefined
      if (trigger && steps[i + 1] === 'c' + trigger.ch + '>0.95' && sin().titan?.live?.u[trigger.ch] === 1) continue
      // Where the recorded course keeps missing the heart, the hunter looks for another one.
      const old = round < 2 ? known?.get(`${phase}.${s}`) : undefined
      let hit = old ? recall(q.st, { G, prior, from: null, segs: [], score: 0 }, t, old) : null
      // A swing that was missed comes back. Like a person, the hunter lets it pass and tries again.
      for (const pause of hit ? [] : quick ? [0, 90] : [0, 40, 90, 150]) {
        const q: Knot = { G: clone(G), prior, from: null, segs: [], score: 0 }
        for (let j = 0; j < pause; j++) {
          step(q.G, frameFrom(q.G.run!.tick + 1, 0, q.prior), C)
          q.prior = 0
        }
        if (q.G.run!.over || q.G.run!.hp < G.run!.hp) break
        hit = seek(q, t, quick)
        if (!hit) continue
        if (pause) items.push([0, pause])
        break
      }
      if (!hit) return `${s} from ${G.run!.p.sup} (${G.run!.p.x.toFixed(1)}, ${(G.run!.p.y - HY + 5 * row).toFixed(1)})`
      items.push(...itemsOf(hit))
      G = hit.G
      prior = hit.prior
      if (talk) console.log(`   ${s} at ${((G.run!.tick - start) / 120).toFixed(1)} s, hp ${G.run!.hp}`)
    }
    return ''
  }
  for (let phase = 0; phase < 3; phase++) {
    for (let i = 0; i < 200 && sin().titan!.phase < phase; i++) play(0)
    if (sin().titan!.phase !== phase) return end(false, `phase ${phase} never came`)
    shot(`${phase}a`)
    for (let round = 0; ; round++) {
      if (round > 9) return end(false, `heart ${phase} held out`)
      const on = `rd:${q.hearts[phase]!.on}`
      const why = walk(
        round ? q.ways[phase]!.filter((s) => s[0] !== 's' || !bare(sin().titan!)) : q.ways[phase]!,
        phase,
        round,
      )
      if (why) return end(false, `phase ${phase}: ${why}`)
      let out = 0
      let done = false
      for (let i = 0; i < 3600; i++) {
        const b = sin().titan
        if (!b || b.rest || b.out || b.phase !== phase) {
          done = true
          break
        }
        if (b.tick === 60 && !round) shot(`${phase}b`)
        const P = G.run!.p
        const support = q.st.pieces[q.hearts[phase]!.on]!
        const mid = support.w > 20 ? 0 : coreX(b) - q.hearts[phase]!.x
        let m = b.tick > 0 ? (dodge(G.run!, mid, support.w < 20 ? 5.1 : 13) ?? fightTitan(G.run!)) : 0
        // Short weapons only reach forward: turn to a heart that beats behind the back.
        const dx = coreX(b) - P.x
        if (!m && dx * P.face < -0.3 && Math.abs(dx) < 2) m = dx > 0 ? BIT.right : BIT.left
        // Nobody walks off the ledge while a heart beats on it.
        if (support.w < 20) {
          if (P.x > mid + 4.9 && m & BIT.right) m &= ~BIT.right
          if (P.x < mid - 4.9 && m & BIT.left) m &= ~BIT.left
        }
        play(m)
        low = Math.min(low, G.run!.hp)
        if (G.run!.over) return end(false, `died in phase ${phase}`)
        // Somebody on a neighbouring piece may still reach the heart.
        const near = Math.hypot(P.x - coreX(b), P.y - HY - coreY(b)) < 2.6
        out = P.sup === null || P.sup === on || near ? (P.y - HY < coreY(b) - 2 ? out + 1 : 0) : out + 1
        if (out > 30) break
      }
      if (done) break
      falls++
    }
    if (talk)
      console.log(`  heart ${phase + 1} broken at ${((G.run!.tick - start) / 120).toFixed(1)} s, hp ${G.run!.hp}`)
  }
  for (let i = 0; i < 90 && sin().titan && !sin().titan!.out; i++) play(0)
  if (sin().titan?.out) {
    shot('out')
    const steps = q.ways[3]!
    for (const s of steps) {
      if (!sin().titan) break
      const why = walk([s], 3)
      if (why) return end(false, `escape: ${why}`)
    }
    for (let i = 0; i < 10 && sin().titan; i++) play(0)
  }
  if (sin().titan) return end(false, 'never fell')
  return end(sin().giants!.includes(row))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  const rows = args.filter((a) => /^\d+$/.test(a)).map(Number)
  const weapon = args.find((a) => a.startsWith('--weapon='))?.slice(9) ?? 'scythe'
  const seed = Number(args.find((a) => a.startsWith('--seed='))?.slice(7) ?? 7)
  const talk = args.includes('-v')
  const photos = args.includes('--photos')
  if (rows.length === 1) {
    const row = rows[0]!
    // Whoever falls tries again, a little later each time.
    let start = beside(row, weapon, seed)
    let r = hunt(row, weapon, talk, photos, { G: start, prior: 0 })
    let tries = 1
    for (; !r.ok && tries < 5; tries++) {
      console.log(`try  ${row} ${r.name}, ${weapon}: ${r.why}`)
      start = beside(row, weapon, seed)
      let prior = 0
      for (let i = 0; i < 160 + 37 * tries; i++) {
        const m = start.run!.af!.ab!.sin!.titan ? 0 : BIT.down
        step(start, frameFrom(start.run!.tick + 1, m, prior), C)
        prior = m
      }
      r = hunt(row, weapon, talk, photos, { G: start, prior })
    }
    // Hearts lost along the way, healed or not.
    const again = clone(start)
    let prior = 0
    let lost = 0
    for (const it of r.items)
      if (Array.isArray(it))
        for (let i = 0; i < it[1]; i++) {
          const hp = again.run!.hp
          step(again, frameFrom(again.run!.tick + 1, it[0], prior), C)
          prior = it[0]
          lost += Math.max(0, hp - again.run!.hp)
        }
    console.log(
      `${r.ok ? 'ok  ' : 'FAIL'} ${r.row} ${r.name} (${giantAt(r.row)!.role}${giantAt(r.row)!.long ? ', long' : ''}) ${(r.ticks / 120).toFixed(1)} s, low ${r.low}, lost ${lost}, ${r.falls} falls, try ${tries}  ${r.why}`,
    )
    if (r.ok && tries === 1 && args.includes('--save')) keep(`giant-${r.row}-${weapon}`, r.items)
    if (photos) {
      mkdirSync('reports/road/giants', { recursive: true })
      console.log(
        await photograph(r.shots, { out: 'reports/road/giants', size: [1280, 720], sheet: `giant-${r.row}`, lanes: 2 }),
      )
    }
    process.exit(r.ok ? 0 : 1)
  }
  const list = (rows.length ? rows : giants.map((g) => g.row)).slice()
  let bad = 0
  await Promise.all(
    Array.from({ length: photos ? 2 : 7 }, async () => {
      for (let row = list.shift(); row !== undefined; row = list.shift())
        await new Promise<void>((done) =>
          spawn(
            process.execPath,
            [
              fileURLToPath(import.meta.url),
              String(row),
              `--weapon=${weapon}`,
              `--seed=${seed}`,
              ...(talk ? ['-v'] : []),
              ...(photos ? ['--photos'] : []),
              ...(args.includes('--save') ? ['--save'] : []),
            ],
            { stdio: 'inherit' },
          ).on('close', (c) => {
            if (c) bad++
            done()
          }),
        )
    }),
  )
  console.log(bad ? `${bad} giants failed` : 'Every giant fell')
  process.exit(bad ? 1 : 0)
}
