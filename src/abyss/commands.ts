import type { AfCommand } from '../afterfall/commands.ts'
import type { Content } from '../content/load.ts'
import type { Result } from '../meta/commands.ts'
import type { GameState } from '../sim/types.ts'
import { circleOrd, isShaft, newChart, put } from './state.ts'
import { CIRCLES } from '../meta/profile.ts'

export type Plunge = 'on' | 'seen'
type Next = (G: GameState, cmd: AfCommand, C: Content) => Result

export const command =
  (next: Next): Next =>
  (G, cmd, C) =>
    cmd.do === 'abyss' ? apply(G, cmd, C) : next(G, cmd, C)

/** An Echo in the shaft moves to the first room of its circle, which the older route passes and the shaft can reach. */
function hoist(G: GameState, C: Content) {
  const e = G.profile.echo
  if (!e || e.mode !== 'campaign' || !isShaft(e.ord)) return
  const c = circleOrd(e.ord)
  const tid = `${CIRCLES[c]!}.lesson`
  const door = C.rooms[tid]!.props.find((q) => q.kind === 'entry')!
  Object.assign(e, { ord: 1 + 5 * c, tid, mir: false, x: door.x, y: door.y, g: 1 })
}
/** Choices of this layer. They touch the durable part only, so they work with and without a descent. */
export function apply(G: GameState, cmd: Extract<AfCommand, { do: 'abyss' }>, C: Content): Result {
  if (!G.af) return { ok: false, why: 'The expansion is switched off.' }
  const k = (G.af.ab ??= newChart(false))
  if (cmd.act === 'on') {
    k.on = cmd.n === 1
    if (!k.on) hoist(G, C)
  } else put(k.shown, String(cmd.id).slice(0, 60), 200)
  const R = G.run
  return {
    ok: true,
    receipt: `${R?.id ?? 'home'}/${R?.tick ?? 0}/abyss/${cmd.act}/${cmd.id ?? cmd.n ?? 0}`,
    events: [],
  }
}
