/** Three places where a controller has to do everything: a story, a lever, and the book of the road. */
import { baseOf } from '../../src/abyss/road/engine.ts'
import { stageOf } from '../../src/abyss/road/road.ts'
import { stages } from '../../src/abyss/road/stages.ts'
import { idle } from '../../src/input/frame.ts'
import { context } from '../../src/sim/kit.ts'
import { enterRoom } from '../../src/sim/rooms.ts'
import { step } from '../../src/sim/step.ts'
import type { GameState } from '../../src/sim/types.ts'
import { above, C } from './pilot.ts'

export const rest = (G: GameState, n = 1) => {
  for (let i = 0; i < n; i++) step(G, idle(G.run!.tick + 1), C)
  return G
}
/** Beside the pilgrim of Limbo, who asks a question. */
export function talkScene(): GameState {
  const st = stages.find((s) => s.folk.some((f) => f.id === 'limbo.pilgrim'))!
  const G = above(st)
  const f = st.folk.find((q) => q.id === 'limbo.pilgrim')!
  const y = baseOf(st) + f.y + 1
  Object.assign(G.run!.p, { x: f.x - 0.6, px: f.x - 0.6, y, py: y, vx: 0, vy: 0 })
  return rest(G, 40)
}
/** Before the first lever of the first bell. It answers to a blow and to the interact button. */
export function leverScene(save?: () => GameState): GameState {
  const st = stageOf('limbo.bell')!
  const G = above(st, 7, save && ((g) => Object.assign(g, save())))
  const s = st.switches[0]!
  const y = baseOf(st) + st.pieces.reduce((best, p) => (Math.abs(p.x - s.x) < p.w / 2 && p.y <= s.y && p.y > best ? p.y : best), 0) + 0.8 // prettier-ignore
  Object.assign(G.run!.p, { x: s.x - 1, px: s.x - 1, y, py: y, vx: 0, vy: 0, face: 1 })
  return rest(G, 30)
}
/** In a sanctuary with the giants of Limbo beaten, so that journeys and trials are open. */
export function bookScene(): GameState {
  const G = above(stages[0]!)
  G.run!.af!.ab!.sin!.road!.beaten = [0, 1, 2]
  G.af!.ab!.atlas!.stops = [0, 1, 2]
  enterRoom(context(C, G, idle(G.run!.tick)), 15, true)
  return rest(G, 30)
}
