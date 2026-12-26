/**
 * The way out of every hall of the school, from where its recorded way ends into the hall that follows.
 *   node tools/road/exits.ts [--save]
 */
import { fileURLToPath } from 'node:url'
import { annexes } from '../../src/abyss/road/annex.ts'
import type { Stage } from '../../src/abyss/road/types.ts'
import { frameFrom } from '../../src/input/frame.ts'
import type { Item } from '../../src/input/trace.ts'
import type { GameState } from '../../src/sim/types.ts'
import { drop, leave } from './campaign.ts'
import { above, C, keep, kept, step } from './pilot.ts'

export const halls = annexes.filter((s) => s.kind === 'school')
/** Plays presses and returns what was held last. */
export function press(G: GameState, items: Item[], prior = 0): number {
  for (const it of items as [number, number][])
    for (let i = 0; i < it[1]; i++) {
      step(G, frameFrom(G.run!.tick + 1, it[0], prior), C)
      prior = it[0]
    }
  return prior
}
export const exitOf = (st: Stage) => [...kept(`${st.id}-0`)!, ...(kept(`${st.id}-exit`) ?? [])]

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0
  for (const st of halls) {
    const G = above(st)
    const prior = press(G, kept(`${st.id}-0`)!)
    const from = { G, prior, items: [] }
    const out = G.run!.af!.side === `rd.${st.id}` ? (drop(from, st) ?? leave(from, st)) : from
    if (!out) bad++
    else if (process.argv.includes('--save')) keep(`${st.id}-exit`, out.items)
    console.log(out ? 'ok  ' : 'FAIL', st.id, out ? `to ${out.G.run!.af!.side || 'the bridge'}` : 'cannot be left')
  }
  process.exit(bad ? 1 : 0)
}
