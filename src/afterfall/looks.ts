import type { Content } from '../content/load.ts'
import type { Run } from '../sim/types.ts'
import { loopOf, refAt } from '../world/route.ts'
import { worldOf } from './hooks.ts'
import { BRANCH, SIDE, WORLD } from './state.ts'

/** What a room looks and sounds like. A borrowed guardian room keeps the scenery of its own loop. */
export interface Place { world: string; annex: string; hidden: string } // prettier-ignore
export function placeOf(C: Content, R: Run, ord: number): Place | null {
  const tid = R.rooms[ord]?.tid ?? refAt(C, R.mode, R.seed, R.route, ord)?.tid
  const room = tid ? C.rooms[tid] : undefined
  if (!tid || !room) return null
  const [a, b = ''] = tid.split('.')
  if (a === 'annex') return { world: room.world, annex: b, hidden: '' }
  if (a === 'hidden') return { world: room.world, annex: '', hidden: b }
  if (R.mode === 'quantum' && R.route[0] === 'expanded' && ord < SIDE && ord >= 0) {
    const w = worldOf(R.seed, R.route, loopOf(ord) + 1)
    if (WORLD[w]) return { world: w, annex: '', hidden: '' }
  }
  return { world: room.world, annex: '', hidden: '' }
}
export const circleOfAnnex = (id: string) => BRANCH[id]!.from
