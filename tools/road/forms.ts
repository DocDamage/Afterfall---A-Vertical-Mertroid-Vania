/**
 * The rooms of the Nadir change with what a descent has built and with its pact. Proves every form of them.
 *   node tools/road/forms.ts [--save]
 */
import { fileURLToPath } from 'node:url'
import { stageOf } from '../../src/abyss/road/road.ts'
import type { Stage } from '../../src/abyss/road/types.ts'
import { memory } from '../../src/abyss/sin.ts'
import type { GameState } from '../../src/sim/types.ts'
import { above, keep, prove } from './pilot.ts'

/** Projects are 0 for the mason, 1 for the bell keeper and 2 for the baker of the first camp. */
export interface Form { name: string; id: string; projects: number[]; pact: -1 | 0 | 1; way: string } // prettier-ignore
const bare = 'p4 p5 p7 p8 s1 p9 s2'
const bell = 'p4 p5 s0 p6 p8 s1 p9 s2'
const round = 'p2 p3 p4 @22,41 p7 p8 p9 p10 p11 p12 p13 @-21.8,21 p14 p15 s0'
export const forms: Form[] = [
  { name: 'nadir.camps-stair', id: 'nadir.camps', projects: [0], pact: 0, way: bare },
  { name: 'nadir.camps-bell', id: 'nadir.camps', projects: [1], pact: 0, way: bell },
  { name: 'nadir.camps-bread', id: 'nadir.camps', projects: [2], pact: 0, way: bare },
  { name: 'nadir.camps-all', id: 'nadir.camps', projects: [0, 1, 2], pact: 0, way: bell },
  { name: 'nadir.crossing-ally', id: 'nadir.crossing', projects: [], pact: 1, way: 'p10 p11 p12 p13 @-21.8,21 p14 p15 s0' }, // prettier-ignore
  { name: 'nadir.crossing-rival', id: 'nadir.crossing', projects: [], pact: -1, way: round },
]
export const formed = (f: Form, seed = 7): GameState =>
  above(stageOf(f.id)!, seed, (G) => {
    G.af!.ab!.memory = { ...memory(), projects: [...f.projects], allegiance: f.pact }
  })
/** The way through a room in the form that this descent gives it. */
export function wayHere(G: GameState, st: Stage, k: number): string[] {
  const m = G.af!.ab!.memory
  const has = (n: number) => (m?.projects ?? []).some((p) => p % 3 === n)
  const f = forms.find((q) => q.id === st.id && q.projects.includes(1) === has(1) && q.pact === Math.sign(m?.allegiance ?? 0)) // prettier-ignore
  return f ? f.way.split(' ') : st.way[k % st.way.length]!
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0
  for (const f of forms) {
    const r = prove(
      stageOf(f.id)!,
      f.way.split(' '),
      process.argv.includes('-v'),
      formed(f),
      0,
      process.argv.includes('--again'),
    )
    if (!r.ok) bad++
    if (r.ok && process.argv.includes('--save')) keep(f.name, r.items)
    console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${f.name}  ${(r.ticks / 120).toFixed(1)} s played, ${r.lost} lost  ${r.why}`)
  }
  process.exit(bad ? 1 : 0)
}
