/**
 * Compares the shards of a first descent with what the camps ask for.
 *   node tools/road/purse.ts
 * It plays the recorded ways and giants, which take no detours, and counts what else lies in the rooms.
 */
import { frameFrom } from '../../src/input/frame.ts'
import { giants } from '../../src/abyss/road/giants.ts'
import { stages } from '../../src/abyss/road/stages.ts'
import { step } from '../../src/sim/step.ts'
import type { GameState } from '../../src/sim/types.ts'
import { beside } from './hunt.ts'
import { above, C, kept } from './pilot.ts'

/** Camp and its three projects, for each circle. */
export const ASKED = 10 + 3 * 20
function gain(G: GameState, name: string): number {
  const from = G.run!.pouch + G.profile.secured
  let prior = 0
  for (const [m, n] of (kept(name) ?? []) as [number, number][])
    for (let i = 0; i < n; i++) {
      step(G, frameFrom(G.run!.tick + 1, m, prior), C)
      prior = m
    }
  return G.run!.pouch + G.profile.secured - from
}
export interface Purse { c: number; way: number; giants: number; lies: number } // prettier-ignore
/** Shards on the straight way, for the giants, and in all purses of the rooms of a circle. */
export const purse = (c: number): Purse => ({
  c,
  way: stages.filter((s) => s.c === c && s.by === undefined).reduce((a, s) => a + gain(above(s), `${s.id}-0`), 0),
  giants: giants.filter((g) => g.c === c).reduce((a, g) => a + gain(beside(g.row), `giant-${g.row}-scythe`), 0),
  lies: stages.filter((s) => s.c === c && s.by === undefined).flatMap((s) => s.loot).filter((q) => q.k === 'shard').reduce((a, q) => a + 8 * (q.n ?? 1), 0),
}) // prettier-ignore

if (process.argv[1]?.endsWith('purse.ts')) {
  console.log('circle  way  giants  in the rooms  asked by the camp')
  for (let c = 0; c < 9; c++) {
    const p = purse(c)
    console.log(`${String(c + 1).padStart(6)} ${String(p.way).padStart(4)} ${String(p.giants).padStart(7)} ${String(p.lies).padStart(13)} ${String(ASKED).padStart(18)}`) // prettier-ignore
  }
}
