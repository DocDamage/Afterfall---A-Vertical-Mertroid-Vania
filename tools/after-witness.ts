/**
 * Finds or checks playable input recordings for the expansion.
 *   node tools/after-witness.ts [part...]   search in parallel and write tools/fixtures/after
 *   node tools/after-witness.ts --only id   search one job
 *   node tools/after-witness.ts --check     replay the stored recordings, compare the final state and prove their goal
 *   node tools/after-witness.ts --refresh   keep every recording that still proves its goal and store its new final state
 * A job starts from a legal save. The search only presses buttons and answers screens.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { D } from '../src/afterfall/kit/rules.ts'
import { newAttempt, newDrill } from '../src/afterfall/modes.ts'
import { decoy, mark, RESIDENT, STEPS } from '../src/afterfall/powers.ts'
import { enterSide, standAt } from '../src/afterfall/pocket.ts'
import { blossom, cocoon } from '../src/afterfall/floors.ts'
import { fullContent } from '../src/afterfall/registry.ts'
import { newKeep } from '../src/afterfall/state.ts'
import { BIT, frameFrom, idle } from '../src/input/frame.ts'
import { play, stateDigest, type Item, type Trace } from '../src/input/trace.ts'
import { applyCommand, type Command } from '../src/meta/commands.ts'
import { newProfile, startRun } from '../src/meta/profile.ts'
import { context, geoFor, HY } from '../src/sim/kit.ts'
import { enterRoom } from '../src/sim/rooms.ts'
import { step } from '../src/sim/step.ts'
import type { GameState } from '../src/sim/types.ts'
import { clone, field, pathOf, solve, type Goal, type Node, type Seg } from '../src/world/prover.ts'

const C = fullContent()
const DIR = fileURLToPath(new URL('./fixtures/after/', import.meta.url))
const ABILITY = 32768
const { left: L, right: R, up: U, down: DN, jump: J, strike: X, hook: K, interact: E, dash: H } = BIT
const ground = (m: number, a: number, N: number): Seg[] => [
  [m, 1],
  [m | a, N - 1],
]

/** What a player owns when the branch first opens: every guardian down to its key, starter weapon, no upgrades. */
function start(i: number): GameState {
  const G: GameState = { profile: newProfile(), run: null }
  const k = (G.af = newKeep(G.profile))
  k.letter = 1
  k.p.wins = D.branches.map((b) => b.source).filter((v, j, a) => a.indexOf(v) === j) as typeof k.p.wins
  k.found = D.branches.map((b) => b.from)
  startRun(C, G, { id: 'proof', seed: 20261222, mode: 'campaign', start: 1 + 5 * i })
  return G
}
const top = (G: GameState) => geoFor(C, G.run!, G.run!.ord)!.top
const pos = (G: GameState) => G.run!.p
const dist = (G: GameState, x: number, y: number) => Math.hypot(pos(G).x - x, pos(G).y - y)
const still = (G: GameState) => pos(G).sup !== null && !pos(G).atk
const at = (G: GameState, id: string, i: number) => mark({ geo: { top: top(G) } } as never, id, i)

/** The next step of a puzzle. Short goals keep each search small. */
function annexGoal(id: string, G0: GameState): Goal {
  const had = progress(G0)
  const q = (G: GameState) => G.run!.af!.puz!
  const count = (n: number) => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1)
  const near = (G: GameState) => {
    const p = q(G)
    if (id === 'ash' || id === 'lake') {
      const next = (id === 'ash' ? [1, 0, 2] : [0, 2, 1, 0])[p.n]!
      return at(G, id, next)
    }
    if (id === 'balcony') {
      const left = [0, 1, 2].filter((i) => !(p.bits & (1 << i)))
      return left.map((i) => at(G, id, i)).sort((a, b) => dist(G, a.x, a.y) - dist(G, b.x, b.y))[0]!
    }
    const i = [0, 1, 2].find((v) => !(p.bits & (1 << v))) ?? 2
    return at(G, id, i)
  }
  const more = (n: Node, N: number): Seg[][] => {
    const p = pos(n.G)
    const out: Seg[][] = []
    for (const d of [0, L, R]) {
      if (id === 'balcony') out.push([[d | ABILITY, N]])
      else if (['bellspring', 'lake', 'ash', 'kitchen', 'root'].includes(id)) out.push(ground(d, ABILITY, N))
      if (['lake', 'glass'].includes(id)) out.push(ground(d, X, N), ground(d | U, X, N))
      if (id === 'glass') out.push([[d | ABILITY, 2], [d | ABILITY | X, N - 2]])
      if (id === 'ferry') out.push([[d | K, N]], [[d | K | U, N]], ground(d, K, N), ground(d | DN, K, N), ground(d | U, K, N))
      if (['ash', 'mint'].includes(id)) out.push(ground(d, E, N))
    }
    if (id === 'mint' && q(n.G)?.sel) out.push([[L, 2], [0, 1], [E, 2], [0, N - 5]], [[R, 2], [0, 1], [E, 2], [0, N - 5]])
    void p
    return out
  } // prettier-ignore
  return {
    name: `${id} puzzle`, fight: false, limit: 70, more,
    done: (G) => progress(G) > had && !G.run!.af!.puz!.fails,
    score: (G) => {
      const p = q(G)
      const r = G.run!
      if (!p) return 1e6
      let s = p.fails * 900
      const m = near(G)
      const d = dist(G, m.x, m.y)
      switch (id) {
        case 'bellspring': case 'lake': case 'ash': {
          const need = id === 'lake' ? 4 : 3
          s += (need - p.n) * 60 + d
          if (p.t <= 0) s += 240 + Math.abs(pos(G).x) * 2
          else s += (600 - p.t) * 0.02
          return s
        }
        case 'mint': {
          // 1 and 2 on one side balance the 3.
          const ok = p.pan[0] && p.pan[1] && p.pan[2] && p.pan[0] === p.pan[1] && p.pan[2] === -p.pan[0]
          const set = p.pan.filter(Boolean).length
          const i = p.pan.findIndex((v) => !v)
          const t = i < 0 ? 0 : dist(G, at(G, id, i).x, at(G, id, i).y)
          return s + (3 - set) * 60 + t + (p.sel ? -20 : 0) + (set === 3 && !ok ? 500 : 0) + (p.pan[0] && p.pan[1] && p.pan[0] !== p.pan[1] ? 500 : 0)
        }
        case 'ferry':
          if (p.bits === 7) return s + (pos(G).y - top(G) + 48) * 1.2
          return s + (3 - count(p.bits)) * 60 + d + 80 - (r.p.hook ? 5 : 0)
        default:
          return s + (3 - count(p.bits)) * 60 + d
      }
    },
  } // prettier-ignore
}

/** Counts everything a puzzle has accepted so far. A reset loses it. */
function progress(G: GameState): number {
  const p = G.run!.af!.puz
  if (!p) return 0
  if (p.done) return 99
  if (p.id === 'mint') return p.pan.filter((v, i) => v && p.sel !== i + 1).length * 2 + (p.sel ? 1 : 0)
  return Math.max(p.n, [0, 1, 2].filter((i) => p.bits & (1 << i)).length) * 2 + (p.t > 0 ? 1 : 0)
}

/** `proof` is what the finished recording has to show, whatever else changed. */
interface Job { id: string; make: () => GameState; plan: (w: Walk) => void; proof: (G: GameState) => boolean } // prettier-ignore
/** One search in progress. Every method only adds inputs or answers. */
class Walk {
  node: Node
  begin: GameState
  legs: string[] = []
  constructor(G: GameState) {
    this.begin = clone(G)
    this.node = { G: clone(G), prior: 0, parent: null, segs: [], score: 0, hurt: 0, key: '' }
  }
  get G() {
    return this.node.G
  }
  press(...list: Item[]) {
    for (const it of list) {
      const G = clone(this.node.G)
      if (Array.isArray(it))
        for (let i = 0; i < it[1]; i++) step(G, frameFrom(G.run!.tick + 1, it[0], i ? it[0] : this.node.prior), C)
      else {
        const res = applyCommand(G, it as Command, C)
        if (!res.ok) throw new Error(`${it.type} refused: ${res.why}`)
      }
      this.node = { G, prior: Array.isArray(it) ? it[0] : this.node.prior, parent: this.node, segs: [it], score: 0, hurt: 0, key: '' }
    }
  } // prettier-ignore
  go(goal: Goal, width = 24) {
    const r = this.G.run!
    if (r.hold > 0) this.press([0, r.hold])
    const t = this.G.run!.tick
    const hp = this.G.run!.hp
    for (const [w, n] of [[1, 10], [3, 8], [6, 7]] as const) {
      const best = { score: 1e9, text: '' }
      const hit = solve(C, this.node, goal, width * w, n, (k) => {
        if (k.score >= best.score) return
        const p = k.G.run!.p
        best.score = k.score
        if (process.env.AFTER_WHY === '2') console.log(`${this.G.run!.tick} → ${k.G.run!.tick} ${k.score.toFixed(1)} hp ${k.G.run!.hp} boss ${k.G.run!.boss?.hp} ${k.G.run!.boss?.key} deaths ${k.G.run!.af!.tally.deaths}`)
        best.text = `closest ${k.score.toFixed(1)} at ${p.x.toFixed(1)}, ${(p.y - top(k.G)).toFixed(1)} on ${p.sup ?? 'air'} ${JSON.stringify(k.G.run!.af!.puz)}`
      })
      if (!hit && process.env.AFTER_WHY) console.log(best.text)
      if (!hit) continue
      this.node = hit
      this.legs.push(`${goal.name} ${((hit.G.run!.tick - t) / 120).toFixed(1)} s, lost ${hp - hit.G.run!.hp}`)
      return
    } // prettier-ignore
    throw new Error(`no way found: ${goal.name}`)
  }
  /** Walks or climbs to a point and settles there. */
  to(name: string, x: number, y: number, r = 1.4, more?: Goal['more']) {
    this.go({ name, fight: false, limit: 260, done: (G) => still(G) && Math.abs(pos(G).vx) < 1 && dist(G, x, y) < r, score: (G) => dist(G, x, y), ...(more ? { more } : {}) })
    this.press([0, 24])
  } // prettier-ignore
  use(kind: string) {
    this.press([E, 1], [0, 1])
    const k = this.G.run!.ask
    if (k !== kind) throw new Error(`expected ${kind}, got ${k || 'nothing'}`)
  }
}
const down = (w: Walk) => {
  const ord = w.G.run!.ord
  const far = field(C, w.G, ord)
  w.go({
    name: 'down', fight: false, limit: 260, done: (G) => G.run!.ord > ord || G.run!.ask !== '',
    score: (G) => far(pos(G).x, pos(G).y),
  }) // prettier-ignore
}

/** Guidance toward the discovery of one Quantum floor. The rules themselves decide when it is made. */
function noteGoal(id: string, n: number): Goal {
  const fx = (G: GameState) => G.run!.af!.fx!
  const loc = (G: GameState) => ({ x: pos(G).x, y: pos(G).y - top(G) })
  const shelf = (G: GameState, i: number) => {
    const p = geoFor(C, G.run!, G.run!.ord)!.plats[i + 1]!
    return { x: (p.x0 + p.x1) / 2, y: p.y - top(G) + HY }
  }
  const far = (G: GameState, p: { x: number; y: number }) => Math.hypot(loc(G).x - p.x, loc(G).y - p.y)
  const low = (G: GameState) => {
    const p = geoFor(C, G.run!, G.run!.ord)!.plats.at(-1)!
    return far(G, { x: Math.max(p.x0 + 1, Math.min(p.x1 - 1, loc(G).x)), y: p.y - top(G) + HY })
  }
  const bit = (v: number) => (v ? 0 : 1)
  const score = (G: GameState): number => {
    if (G.run!.ord !== n) return 1e6
    const x = fx(G)
    const q = x.q
    const y = loc(G).y
    const lost = x.clean || id !== 'mobius' || n !== 3 ? 0 : 0
    switch (id) {
      case 'mobius':
        if (q.wraps === 2) return low(G) + lost
        return (2 - q.wraps) * 70 + (y + 50) - (n === 1 && !(x.got & 2) && q.freeze > q.time ? 30 : 0) - (x.got & 2 ? 40 : 0)
      case 'garden': {
        if (x.season < 0) return 200 + far(G, shelf(G, n === 0 ? 0 : 1))
        const want = n === 3 ? [0, 1].find((s) => !((x.pollen >> (3 * s)) & 7)) ?? 0 : n === 2 ? 1 : x.season
        const got = n === 3 ? [0, 1].filter((s) => (x.pollen >> (3 * s)) & 7).length : 0
        const d = Math.min(...[0, 1, 2].map((i) => far(G, blossom({ geo: geoFor(C, G.run!, G.run!.ord)! } as never, i, want))))
        return 120 - got * 50 + (want === x.season ? 0 : 30) + d - (n === 1 && x.anchorUse ? 30 : 0)
      }
      case 'fractal':
        if (n === 1) return far(G, shelf(G, 0))
        if (q.nest < 2) return (2 - q.nest) * 40 + far(G, shelf(G, x.nest.includes(0) ? 1 : 0)) + 20
        return far(G, shelf(G, 1))
      case 'library': {
        const order = n === 3 ? [0, 1, 2] : [n]
        const left = order.filter((i) => !(q.bits & (1 << i)))
        return left.length * 40 + (left.length ? far(G, shelf(G, left[0]!)) : 0) + (n === 1 && q.bits & 1 && !(q.bits & 2) ? 500 : 0)
      }
      case 'negative':
        if (n === 1) return pos(G).g < 0 ? Math.abs(y + 2) * 0.5 : 40
        if (n === 3) return far(G, { x: loc(G).x < 0 ? -12.4 : 12.4, y: -53 })
        return low(G)
      case 'clock':
        if (n === 2) return bit(q.freeze) * 20
        if (n === 3) return (3 - ((x.cones & 1) + (x.cones >> 1))) * 40 + (x.cones & 1 ? 14 - loc(G).x : x.cones & 2 ? loc(G).x + 14 : 14 - Math.abs(loc(G).x))
        return low(G)
      case 'nursery': {
        if (n === 0) {
          const c = [0, 1, 2].map((i) => cocoon({ geo: geoFor(C, G.run!, G.run!.ord)! } as never, i))
          return Math.max(0, 1440 - q.time) * 0.05 + Math.min(...c.map((p) => far(G, { x: p.x, y: p.y + 2.2 })))
        }
        if (n === 1) {
          const plate = shelf(G, 1)
          const cast = q.freeze > q.time
          const met = (cast ? q.ghost : q.trail).some((p) => Math.abs(p.x - plate.x) < 0.8 && Math.abs(p.y - plate.y) < 0.5)
          if (cast && !met) return 900
          if (x.plate && x.gate > 0) return far(G, shelf(G, 2))
          return cast ? 60 + far(G, shelf(G, 2)) * 0.5 : met ? 100 : 120 + far(G, plate)
        }
        return low(G) + x.cocoon.filter((v) => v <= 0).length * 200
      }
      case 'color': {
        const order = n === 0 ? [0] : n === 1 ? [1, 2] : n === 2 ? [] : [0, 1, 2]
        const left = order.filter((i) => !(q.bits & (1 << i)))
        return left.length ? left.length * 40 + 60 + far(G, shelf(G, left[0]!)) : low(G)
      }
      case 'dream':
        if (n === 1) return far(G, { x: loc(G).x > 0 ? 1.5 : -1.5, y: shelf(G, 1).y })
        if (n === 3) {
          const f = G.run!.foes.find((v) => v.tag === 'loom' || v.ord === G.run!.ord)
          return (6 - x.keys.length) * 40 + (f ? Math.hypot(f.x - pos(G).x, f.y - pos(G).y) : far(G, shelf(G, 1)))
        }
        return 10
      case 'observer':
        if (n === 1) return Math.max(0, 480 - x.fired) * 0.1
        if (n === 0) return far(G, shelf(G, 1))
        return low(G)
    }
    return 0
  }
  return {
    name: `${id}.${n} discovery`, fight: id === 'dream' && n === 3, limit: id === 'nursery' && n === 0 ? 220 : 150, score, done: (G) => (fx(G)?.got & 1) === 1,
    more: (_n, N) => [0, L, R].map((d) => ground(d, ABILITY, N)),
  }
} // prettier-ignore

const here = (G: GameState) => G.run!.rooms[G.run!.ord]!.tid
export function jobs(): Job[] {
  const out: Job[] = []
  D.branches.forEach((b, i) => {
    out.push({
      id: `annex-${b.id}`,
      proof: (G) => G.af!.p.letters.includes(b.id) && G.af!.p.doors.includes(b.id) && here(G) === `${b.to}.lesson`,
      make: () => {
        const G = start(i)
        G.profile.tethers = [`${b.from}.vault`]
        const S = context(C, G, idle())
        enterRoom(S, 3 + 5 * i, true)
        standAt(S, 0, S.geo.plats[0]!.y)
        return G
      },
      plan: (w) => {
        const v = geoFor(C, w.G.run!, w.G.run!.ord)!.plats[0]!
        w.to('latch', v.x1 - 1.5, v.y + HY, 1.2)
        w.press([ABILITY, 2], [0, 12])
        w.use('af.lift')
        w.press({ type: 'af', do: 'lift', to: 'annex', branch: b.id })
        w.press([0, 20])
        for (let n = 0; !w.G.run!.af!.puz?.done; n++) {
          if (n > 12) throw new Error('puzzle takes too many steps')
          w.go(annexGoal(b.id, w.G))
        }
        w.press([0, 30])
        w.to('resident', RESIDENT.x, top(w.G) + RESIDENT.y + HY, 1.6)
        w.use('af.resident')
        w.press({ type: 'af', do: 'rescue', id: b.id, answer: (i % 2) as 0 | 1 }, [0, 30])
        w.to('lower lift', 9, top(w.G) - 42 + HY, 1.6)
        w.use('af.lift')
        const S = w.G.af!
        if (!S.p.letters.includes(b.id)) throw new Error('no letter')
        w.press({ type: 'af', do: 'lift', to: 'onward', branch: b.id, force: true }, [0, 30])
        const tid = w.G.run!.rooms[w.G.run!.ord]!.tid
        if (tid !== `${b.to}.lesson`) throw new Error(`arrived in ${tid}`)
      },
    })
    out.push({
      id: `climb-${b.id}`,
      proof: (G) => G.run!.ord > G.run!.route.indexOf(`return.${b.id}`),
      make: () => {
        const M = start(0)
        M.profile.clears = 1
        const G = newAttempt(C, M, { mode: 'ascent', id: 'proof', seed: 5 }) as GameState
        enterRoom(context(C, G, idle()), G.run!.route.indexOf(`return.${b.id}`), true)
        return G
      },
      plan: (w) => {
        const ord = w.G.run!.ord
        const y = top(w.G) - 4
        w.go({ name: 'climb', fight: false, limit: 320, done: (G) => G.run!.ord > ord, score: (G) => (y - pos(G).y) + Math.abs(pos(G).x) * 0.05 + (pos(G).sup ? -1 : 0) })
      },
    }) // prettier-ignore
  })
  D.quantum.forEach((w, i) => {
    for (const n of [0, 1, 2, 3])
      out.push({
        id: `floor-${w.id}-${n}`,
        proof: (G) => G.run!.ord === n + 1 && G.af!.notes.includes(`${w.id}.${n}`),
        make: () => {
          const M = start(0)
          M.profile.quantum = true
          const G = newDrill(C, M, { kind: 'world', id: w.id, run: 'proof', seed: 31 + i * 4 + n })
          if (n) enterRoom(context(C, G, idle()), n, true)
          return G
        },
        plan: (v) => {
          if ((v.G.run!.af!.fx!.got & 1) === 0) v.go(noteGoal(w.id, n))
          v.press([0, 12])
          if (v.G.run!.ord === n) {
            const far = field(C, v.G, n)
            v.go({
              name: 'way out',
              fight: false,
              limit: 260,
              done: (G) => G.run!.ord > n,
              score: (G) => far(pos(G).x, pos(G).y) + (2 - (w.id === 'mobius' ? G.run!.af!.fx!.q.wraps : 2)) * 70,
              more: (_k, N) => [ground(0, ABILITY, N)],
            })
          }
          if (v.G.run!.ord !== n + 1 || !v.G.af!.notes.includes(`${w.id}.${n}`))
            throw new Error('left without the discovery')
        },
      })
  })
  for (const b of D.bosses)
    out.push({
      id: `arena-${b.id}`,
      proof: (G) => G.run!.boss?.mode === 'dead' && G.run!.af!.tally.deaths === 0,
      make: () => {
        const M = start(0)
        return newDrill(C, M, { kind: 'boss', id: `hidden.${b.id}`, run: 'proof', seed: 77 })
      },
      plan: (v) => {
        const max = v.G.run!.boss!.max
        v.press([0, 30])
        v.go({
          name: `${b.name}`, fight: true, limit: 900, done: (G) => G.run!.boss?.mode === 'dead',
          score: (G) => {
            const r = G.run!
            const o = r.boss!
            return (o.hp / max) * 200 + Math.max(0, Math.abs(o.x - r.p.x) - 2.5) * 0.3 + Math.abs(o.y - r.p.y) * 0.1 + r.af!.tally.deaths * 1e5 - r.soul * 0.02
          },
        }, 16)
      },
    }) // prettier-ignore
  return out
}

if (process.argv[1]?.endsWith('after-witness.ts')) {
  const args = process.argv.slice(2)
  const all = jobs()
  mkdirSync(DIR, { recursive: true })
  if (args.includes('--check') || args.includes('--refresh')) {
    let bad = 0
    for (const j of all) {
      const f = `${DIR}${j.id}.json`
      if (!existsSync(f)) {
        bad++
        console.log(`missing ${j.id}`)
        continue
      }
      const t = JSON.parse(readFileSync(f, 'utf8')) as Trace
      let ok = false
      try {
        const G = play(C, t)
        ok = j.proof(G) && t.rev === C.revision && stateDigest(G) === t.digest
        if (!ok && args.includes('--refresh') && j.proof(G)) {
          writeFileSync(f, JSON.stringify({ ...t, rev: C.revision, digest: stateDigest(G) }) + '\n')
          ok = true
        }
      } catch (e) {
        console.log(String(e))
      }
      if (!ok) bad++
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${j.id.padEnd(24)} ${t.ticks} ticks`)
    }
    console.log(`${readdirSync(DIR).length} recordings, ${bad} problems`)
    process.exit(bad ? 1 : 0)
  } else if (args.includes('--only')) {
    const j = all.find((v) => v.id === args[args.indexOf('--only') + 1])
    if (!j) throw new Error('Unknown job')
    const w = new Walk(j.make())
    const t0 = performance.now()
    try {
      j.plan(w)
    } catch (e) {
      const r = w.G.run!
      const g = geoFor(C, r, r.ord)!
      console.log(`FAILED ${j.id}: ${(e as Error).message}\n  ${w.legs.join('\n  ')}\n  puzzle ${JSON.stringify(r.af!.puz)}\n  in ${g.room.id} at ${r.p.x.toFixed(1)}, ${(r.p.y - g.top).toFixed(1)}`)
      process.exit(1)
    }
    const t: Trace = {
      v: 1, rev: C.revision, seed: 0, mode: w.begin.run!.mode, start: 0, state: w.begin, items: pathOf(w.node), ticks: w.G.run!.tick - w.begin.run!.tick,
      digest: stateDigest(w.G),
    }
    if (stateDigest(play(C, JSON.parse(JSON.stringify(t)) as Trace)) !== t.digest) throw new Error('The recording does not repeat')
    writeFileSync(`${DIR}${j.id}.json`, JSON.stringify(t) + '\n')
    console.log(`ok ${j.id} ${t.ticks} ticks, searched ${((performance.now() - t0) / 1000).toFixed(1)} s\n  ${w.legs.join('\n  ')}`)
  } else {
    const queue = all.filter((j) => !args.length || args.some((a) => j.id.includes(a)))
    const n = queue.length
    let bad = 0
    const work = async () => {
      for (let j = queue.shift(); j; j = queue.shift()) {
        const id = j.id
        await new Promise<void>((done) => {
          let text = ''
          const c = spawn(process.execPath, [fileURLToPath(import.meta.url), '--only', id])
          c.stdout.on('data', (d) => (text += d))
          c.stderr.on('data', (d) => (text += d))
          const stop = setTimeout(() => c.kill(), 110000)
          c.on('close', (code) => {
            clearTimeout(stop)
            if (code !== 0) bad++
            console.log(text.trimEnd() || `FAILED ${id}: stopped after 110 seconds`)
            done()
          })
        })
      }
    }
    await Promise.all(Array.from({ length: Math.max(1, Math.min(6, availableParallelism() - 2)) }, work))
    console.log(`${n} jobs, ${bad} problems`)
    process.exit(bad ? 1 : 0)
  } // prettier-ignore
}
export { decoy, DN, H, J, newDrill, STEPS, enterSide, down }
