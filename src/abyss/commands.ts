import type { AfCommand } from '../afterfall/commands.ts'
import type { Content } from '../content/load.ts'
import type { Result } from '../meta/commands.ts'
import type { GameState } from '../sim/types.ts'
import { circleAt, circleOrd, isShaft, newChart, put } from './state.ts'
import { CIRCLES } from '../meta/profile.ts'

import { startCourse } from './course.ts'
import { idle } from '../input/frame.ts'
import { context, geoFor } from '../sim/kit.ts'
import { deed, DEEDS, type Deed } from './road/ways.ts'
export type Plunge = 'on' | 'seen' | 'vow' | 'pact' | 'camp' | 'project' | 'retry' | 'train' | Deed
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
/** Route preferences work at home. A pact, camp or blessing belongs to a live shaft descent. */
export function apply(G: GameState, cmd: Extract<AfCommand, { do: 'abyss' }>, C: Content): Result {
  if (!G.af) return { ok: false, why: 'The expansion is switched off.' }
  if (!G.af.ab && cmd.act !== 'on' && cmd.act !== 'seen') return { ok: false, why: 'Begin a shaft descent first.' }
  const k = (G.af.ab ??= newChart(false))
  if (cmd.act !== 'seen' && cmd.act !== 'on') {
    const r = G.run,
      g = r?.af?.ab?.sin,
      m = k.memory
    const no = { ok: false as const, why: 'This choice is unavailable here.' }
    if (!r || !g || !m || r.over || (g.course && cmd.act !== 'retry')) return no
    if ((DEEDS as readonly string[]).includes(cmd.act)) {
      const out = deed(C, G, cmd.act as Deed, String(cmd.id ?? ''), cmd.n ?? 0)
      if ('why' in out) return { ok: false, why: out.why }
      return { ok: true, receipt: `${r.id}/${r.tick}/abyss/${cmd.act}/${cmd.id ?? cmd.n ?? 0}`, events: out.events }
    }
    const rest = geoFor(C, r, r.ord)?.room.role === 'sanctuary'
    const c = g.met,
      n = cmd.n ?? -1
    switch (cmd.act) {
      case 'vow':
        if (
          !(rest || r.ord === 0 || (isShaft(r.ord) && !g.combat && r.p.sup && !r.boss)) ||
          !Number.isInteger(n) ||
          n < 0 ||
          n > 6
        )
          return no
        m.vow = n
        g.heal = g.half = g.miss = 0
        g.hp = r.hp
        break
      case 'retry':
        if (n !== 0 && n !== 1) return no
        m.auto = n === 1
        break
      case 'train':
        if (!rest) return no
        startCourse(g, true)
        break
      case 'camp':
        if (!rest || c > 8 || m.camps.includes(c) || r.pouch < 10) return no
        r.pouch -= 10
        put(m.camps, c, 9)
        r.aegis++
        break
      case 'project': {
        const key = c * 3 + n
        if (
          !rest ||
          !m.camps.includes(c) ||
          c > 8 ||
          !Number.isInteger(n) ||
          n < 0 ||
          n > 2 ||
          r.pouch < 20 ||
          m.projects?.includes(key)
        )
          return no
        put((m.projects ??= []), key, 27)
        r.pouch -= 20
        if (g.road && k.atlas) {
          // The mason opens the lift of the chapel, and the baker packs for the next stretch.
          if (!n) put(k.atlas.stops, 10 + c, 40)
          if (n === 2) g.road.provisions = Math.min(9, g.road.provisions + 2)
        }
        if (!n) {
          m.ruins = m.ruins.filter((row) => circleAt(row) !== c)
          r.aegis++
        }
        if (n === 1) r.soul = 100
        if (n === 2) r.hp = Math.min(r.hp + 2, context(C, G, idle()).st.maxHp)
        break
      }
      case 'pact':
        if (m.duel || !isShaft(r.ord) || c > 8 || g.rival !== 1 || m.choices.includes(c) || Math.abs(n) !== 1) return no
        put(m.choices, c, 9)
        if (n > 0) put((m.signed ??= []), c, 9)
        m.allegiance = n
        g.stolen = 0
        if (n === -1) r.pouch += 12
        break
      default:
        return no
    }
  } else if (cmd.act === 'on') {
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
