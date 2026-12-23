/* eslint no-restricted-properties: off -- the clock only times the search for its report */
/**
 * Proves the advanced routes: a beam search presses real buttons, with the techniques that a player owns at that
 * chapter, until it stands at the goal. Every solution is an input recording that the tests play again.
 * node tools/unbound-routes.ts <chapter …|all> [width]
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { can, costOf } from '../src/unbound/travel.ts'
import { TRACKS } from '../src/unbound/rooms.ts'
import { context } from '../src/sim/kit.ts'
import { idle } from '../src/input/frame.ts'
import { clone, pathOf, solve, type Node, type Seg } from '../src/world/prover.ts'
import type { GameState } from '../src/sim/types.ts'
import { B, routeStart, U } from '../tests/unbound/util.ts'

const [L, R, UP, E, J] = [1, 2, 4, 512, 16]
void J
/** Shelves on the way for the search. The straight line between two gates may lead through a gap. A gate is `g`. */
type Hint = readonly [number, number] | 'g'
const WAY: Record<number, readonly Hint[]> = {
  1: [[-6, 3.2], [-11.5, 6.4], [-6.5, 9.6], [-12, 12.8], 'g', [12, 9.2], [8, 12.4], [12, 15.6], 'g', [-12, 12.2], [-8, 15.6], [-12, 18.8], [-8, 22], [-12, 25.2], 'g'],
  3: [[-12.4, 3.2], [12.4, 6.4], 'g', [-12.4, 9.6], 'g', [12.4, 12.8], [-12.4, 16], 'g', [12.4, 19.2], [-12.2, 23.6], 'g'],
} // prettier-ignore
const args = process.argv.slice(2)
const list = args[0] === 'all' || !args[0] ? TRACKS.map((_, c) => c) : args[0].split(',').map(Number)
const width = Number(args[1] ?? 40)
mkdirSync('tests/unbound/routes', { recursive: true })

for (const c of list) {
  const track = TRACKS[c]!
  const t0 = Date.now()
  const G = routeStart(c)
  const S0 = context(U, G, idle())
  const floor = S0.geo.plats[0]!.y
  const bell = track.bell
  const goalY = track.goal[1]
  // The way still ahead: open gates in their order, then the goal.
  const left = (s: GameState) => {
    const p = s.run!.p
    const a = s.run!.af!.ub!
    const y = p.y - floor - 0.8
    const t = a.trial!
    const lid = !!track.lid && !a.runes.includes(8)
    if (bell && !a.runes.includes(9)) return 1000 + Math.hypot(p.x - bell[0], (y - bell[1]) * 1.5)
    const pts: (readonly [number, number])[] = track.gates.slice(t.gates).map(([x, up]) => [x, up - 0.8])
    const way = WAY[c]
    if (way) {
      // Progress along the hints travels with the copied state. The rules never read it.
      const m = s as GameState & { hint?: number }
      m.hint ??= 0
      const passed = way.slice(0, m.hint).filter((h) => h === 'g').length
      const h = way[m.hint]
      if (h === 'g' ? t.gates > passed : h && p.sup !== null && Math.abs(y - h[1]) < 0.3 && Math.abs(p.x - h[0]) < 3.4)
        m.hint++
      let g = way.slice(0, m.hint).filter((q) => q === 'g').length
      pts.length = 0
      for (const q of way.slice(m.hint)) {
        const at = q === 'g' ? track.gates[g++] : q
        if (at) pts.push(q === 'g' ? [at[0], at[1] - 0.8] : at)
      }
    }
    pts.push([track.goal[0], goalY])
    let sum = 0
    let [x, h] = [p.x, y]
    for (const q of pts) {
      sum += Math.hypot(q[0] - x, (q[1] - h) * 1.4)
      ;[x, h] = q
    }
    // Strength and ground below the feet are worth a little detour.
    return (
      sum +
      (track.gates.length - t.gates) * (WAY[c] ? 0 : 14) +
      (WAY[c] ? pts.length * 6 : 0) +
      (lid ? 40 : 0) -
      a.st * 0.12 -
      (p.sup === null ? 0 : 2)
    )
  }
  const more = (n: Node, N: number): Seg[][] => {
    const out: Seg[][] = []
    const S = context(U, n.G, idle())
    const a = n.G.run!.af!.ub!
    const k = n.G.af!.ub!
    const p = n.G.run!.p
    const y = p.y - floor - 0.8
    if (a.rope) out.push([[UP | L, N]], [[UP | R, N]], [[UP, N]])
    if (bell && !a.runes.includes(9) && Math.abs(p.x - bell[0]) < 1.6 && y < 1) out.push([[0, 1], [E, 1], [0, N - 2]])
    if (p.sup !== null && Math.abs(y - goalY) < 0.3 && Math.abs(p.x - track.goal[0]) < 1.6 && (!track.lid || a.runes.includes(8))) out.push([[0, 1], [E, 1], [0, N - 2]])
    const at = k.moves.indexOf(k.move)
    for (let j = 0; j < k.moves.length; j++) {
      const i = k.moves[j]!
      if (a.st < costOf(a, i) || can(S, a, i)) continue
      // The choice moves on by one with every press.
      const steps = (j - at + k.moves.length) % k.moves.length
      const pre: Seg[] = Array.from({ length: steps }, () => [[0, 1], [B.cycle, 1]] as Seg[]).flat()
      for (const d of i === 2 || i === 13 || i === 14 ? [0] : [L, R]) out.push([...pre, [d, 1], [d | B.travel, 1], [d, Math.max(2, N - 2 - 2 * steps)]])
    }
    return out
  } // prettier-ignore
  let best = 1e9
  let hit: Node | null = null
  const root = (): Node => ({ G: clone(G), prior: 0, parent: null, segs: [], score: 0, hurt: 0, key: '' })
  for (const [w, n] of [
    [1, 10],
    [2, 8],
    [4, 10],
  ] as const) {
    hit = solve(U, root(), {
      name: track.name, fight: false, limit: Math.ceil((track.par * 120 * 1.25) / n), more,
      done: (s) => s.af!.ub!.routes.includes(c), score: left,
    }, width * w, n, (x) => {
      best = Math.min(best, x.score)
    }) // prettier-ignore
    if (hit) break
  }
  const sec = ((Date.now() - t0) / 1000).toFixed(0)
  if (!hit) {
    console.log(`${c} ${track.name}: NOT FOUND, nearest ${best.toFixed(1)}, ${sec} s`)
    continue
  }
  const rec = hit.G.af!.ub!.records[`run.${c}`]!
  const items = pathOf(hit)
  writeFileSync(
    `tests/unbound/routes/${c}.json`,
    JSON.stringify({ c, ticks: rec.ticks, score: rec.score, items }) + '\n',
  )
  console.log(`${c} ${track.name}: ${(rec.ticks / 120).toFixed(1)} s of ${track.par} s, ${rec.score === 2 ? 'all gates within par' : 'reached'}, ${sec} s of search`) // prettier-ignore
}
