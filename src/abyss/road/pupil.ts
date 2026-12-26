import type { Content } from '../../content/load.ts'
import { newKeep } from '../../afterfall/state.ts'
import { idle } from '../../input/frame.ts'
import { newLife } from '../../living/state.ts'
import { newProfile, startRun } from '../../meta/profile.ts'
import { context, HY } from '../../sim/kit.ts'
import type { GameState } from '../../sim/types.ts'
import { newVault } from '../../unbound/state.ts'
import { newChart } from '../state.ts'
import { baseOf } from './engine.ts'
import { isSchool, lessonAt, TASKS } from './lessons.ts'
import { enterStage, liveOf, stageHere } from './road.ts'
import { school } from './school.ts'
import type { Lesson } from './types.ts'

/** The halls of the couriers' school in the order in which they lead on. */
export const HALLS = school.map((st) => ({ id: st.id, name: st.name, goal: st.goal, n: st.lessons!.length }))

/** A pupil in one of the halls. The copy knows nothing of the save, and nothing in it is ever written. */
export function newPupil(C: Content, hall: string, id: string, seed: number, rate = 100): GameState {
  const G: GameState = { profile: newProfile(), run: null, af: newKeep() }
  Object.assign(G.af!, { lw: newLife(), ub: newVault(true), ab: newChart(true) })
  startRun(C, G, { id, seed, mode: 'campaign', start: 0, rate, af: { gravity: true, tuning: 3, giants: true, road: true } }) // prettier-ignore
  enterStage(context(C, G, idle()), hall)
  G.run!.hold = 0
  return G
}

export interface Card { hall: string; name: string; title: string; text: string; id: string; n: number; of: number; done: number; all: number; over: boolean } // prettier-ignore
/** Which way an exercise lies from the courier. */
function toward(q: Lesson, x: number, y: number): string {
  const { x0, x1, y0, y1 } = q.zone
  const up = y < y0 ? 'above you' : y > y1 ? 'below you' : ''
  const side = x < x0 ? 'to the right' : x > x1 ? 'to the left' : ''
  return [side, up].filter(Boolean).join(', ') || 'right here'
}
/** What the school asks for at this moment, or null outside of it. */
export function cardOf(C: Content, G: GameState): Card | null {
  const R = G.run
  if (!R?.af?.ab?.sin?.road) return null
  const S = context(C, G, idle(R.tick))
  const st = stageHere(S)
  const L = liveOf(S)
  if (!st || !isSchool(st)) return null
  // The machines of a hall start on its first tick.
  if (!L || L.id !== st.id) return { hall: st.id, name: st.name, done: 0, all: st.lessons!.length, over: false, id: '', title: st.name, text: st.goal, n: 0, of: 0 } // prettier-ignore
  const x = R.p.x
  const y = R.p.y - HY - baseOf(st)
  const all = st.lessons!
  const done = all.filter((q) => L.v[q.ch]! >= 0.99).length
  const base = { hall: st.id, name: st.name, done, all: all.length, over: L.done }
  if (L.done) {
    const to = HALLS.find((h) => h.id === st.next)?.name
    return { ...base, id: '', title: 'The floor is open', text: to ? `Drop down. ${to} is next.` : 'Drop down. You are ready.', n: 0, of: 0 } // prettier-ignore
  }
  const q = lessonAt(st, L, x, y)
  if (q) {
    const t = TASKS[q.id]!
    // Only what is counted in repetitions is shown as a count.
    const of = t.see && (t.n ?? 1) > 1 ? t.n! : 0
    return { ...base, id: q.id, title: t.name, text: t.text, n: of ? Math.min(of, L.u[q.ch]!) : 0, of }
  }
  const next = all.find((k) => L.v[k.ch]! < 0.99)
  return { ...base, id: '', title: next ? 'Go on' : 'The last step', text: next ? `The next exercise waits ${toward(next, x, y)}: ${TASKS[next.id]!.name}.` : st.goal, n: 0, of: 0 } // prettier-ignore
}
