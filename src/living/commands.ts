import type { Content } from '../content/load.ts'
import { arenaWhy, applyAf, type AfCommand } from '../afterfall/commands.ts'
import { inSide, push } from '../afterfall/state.ts'
import { sideId } from '../afterfall/pocket.ts'
import { idle } from '../input/frame.ts'
import type { Result } from '../meta/commands.ts'
import { context, type S } from '../sim/kit.ts'
import type { GameState } from '../sim/types.ts'
import { onward, openArena } from './bosses.ts'
import { busy } from './hooks.ts'
import { announce, counts, toll } from './hear.ts'
import { converse, PLACES, relax } from './hub.ts'
import { interact, stage } from './kit/scenes.ts'
import { best, victory } from './kit/support.ts'
import { resolve, ring } from './kit/world.ts'
import { isScene, begin, leave } from './scene.ts'
import { SPACE_IDS } from './rooms.ts'
import { active, flag, newLife, put, RARE, tell } from './state.ts'
import { LADDER, lessonBell } from './terrain.ts'
import { spaceId } from './rooms.ts'
import { translate } from './hear.ts'
import type { Life } from './types.ts'

export type Act =
  | 'on' | 'moves' | 'slow' | 'ack' | 'card' | 'mark' | 'unmark' | 'heat' | 'best' | 'shot' | 'enter' | 'skip' | 'replay' | 'onward' | 'note' | 'relax'
  | 'talk' | 'use' | 'follow' | 'prize' | 'pass' | 'seen' | 'rest' // prettier-ignore
export interface LivingCommand { type: 'af'; do: 'living'; act: Act; id?: string; n?: number; x?: number; y?: number; text?: string } // prettier-ignore

const no = (why: string): Result => ({ ok: false, why })
/** Plain text for a map note: no control characters, one line, at most 120 characters. */
export const plainNote = (v: string) =>
  v
    .replace(/[\p{C}\s]+/gu, ' ')
    .trim()
    .slice(0, 120)

/** Everything that may be replayed in the Museum without changing a ledger. */
export function replays(k: Life): { id: string; rehearsal: boolean }[] {
  const out: { id: string; rehearsal: boolean }[] = []
  for (const id of SPACE_IDS) {
    if (id === 'recursive' && !k.scenes.includes(id)) continue
    if (id in RARE) {
      if (k.p.seen.includes(id) || k.scenes.includes(id)) out.push({ id, rehearsal: false })
      // A chance that cannot come again may be rehearsed after the first miss.
      else if ((k.q.eligibleVisits[id] ?? 0) >= 1) out.push({ id, rehearsal: true })
    } else if (k.scenes.includes(id)) out.push({ id, rehearsal: false })
  }
  return out
}

export function applyLiving(G: GameState, cmd: LivingCommand, C: Content): Result {
  const k = G.af?.lw
  const id = cmd.id ?? ''
  const n = cmd.n ?? 0
  if (!G.af) return no('The expansion is switched off.')
  if (cmd.act === 'on') {
    G.af.lw ??= newLife(n === 1)
    G.af.lw.on = n === 1
    return { ok: true, receipt: `living/on/${n}`, events: [] }
  }
  if (!k) return no('The living world is not part of this save yet.')
  const quiet = (r: string): Result => ({ ok: true, receipt: `living/${r}`, events: [] })
  switch (cmd.act) {
    case 'moves':
      k.moves = n === 1
      return quiet(`moves/${n}`)
    case 'slow':
      k.slow = n === 1
      return quiet(`slow/${n}`)
    case 'seen':
      if (!/^cinema\.[\w.]{1,40}$/.test(id)) return no('Unknown scene.')
      put(k.scenes, id, 64)
      return quiet(`seen/${id}`)
    case 'ack':
      k.queue = k.queue.filter((v) => v !== id)
      return quiet(`ack/${id}`)
    case 'mark': {
      const { x = 0, y = 0 } = cmd
      const note = plainNote(cmd.text ?? '')
      const had = k.marks[n]
      if (cmd.n !== undefined && had) {
        had.note = note
        return quiet(`mark/${n}`)
      }
      if (!Number.isFinite(x + y) || !C.rooms[id]) return no('This place cannot be marked.')
      if (k.marks.length >= 128) return no('The map holds 128 notes.')
      k.marks.push({ id, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, note })
      return quiet(`mark/${k.marks.length - 1}`)
    }
    case 'unmark':
      if (!k.marks[n]) return no('This note is already gone.')
      k.marks.splice(n, 1)
      return quiet(`unmark/${n}`)
    case 'heat':
      k.p.heat = {}
      k.cold = {}
      return quiet('heat')
    case 'best':
      // The text holds revision, mode and assist class, the id names the stored trace.
      {
        const [rev = '', mode = '', assist = ''] = (cmd.text ?? '').split('|')
        if (!best(k.q, rev, mode, assist, n, id)) return no('An earlier descent was faster.')
      }
      return quiet(`best/${n}`)
    case 'shot':
      if (!victory(k.q, id, true, false)) return no('This victory already has its picture.')
      return quiet(`shot/${id}`)
  }
  const R = G.run
  const a = R?.af?.lw
  if (!R || !a) return no('No descent is in progress.')
  const S = context(C, G, idle(R.tick))
  const was = counts(k)
  /** Facts that a command produced are weighed at once, so nothing is lost when the descent ends here. */
  const done = (r: string): Result => {
    resolve(k.p, a.run, translate(S, a) as never, R.hp)
    announce(S, k, was)
    return { ok: true, receipt: `${R.id}/${R.tick}/living/${r}`, events: S.ev }
  }
  switch (cmd.act) {
    case 'card':
      put(k.cards, id, 128)
      return done(`card/${id}`)
    case 'enter': {
      if (R.ask !== 'living.scene') return no('No door is in reach.')
      if (!SPACE_IDS.includes(id) && id !== 'chamber') return no('Nobody knows this place.')
      R.ask = ''
      if (!begin(S, k, a, id, false)) return no('One more door cannot open from here.')
      return done(`enter/${id}`)
    }
    case 'skip':
      if (!spaceId(sideId(S)) && !sideId(S).startsWith('approach.')) return no('There is nothing to leave.')
      R.ask = ''
      leave(S, k, a)
      return done('skip')
    case 'replay': {
      if (sideId(S) !== 'station') return no('The Museum shows these.')
      if (!replays(k).some((v) => v.id === id)) return no('The Museum has no picture of this yet.')
      R.ask = ''
      if (!begin(S, k, a, id, true)) return no('One more door cannot open from here.')
      return done(`replay/${id}`)
    }
    case 'onward':
      R.ask = ''
      return onward(S, k, a) ? done('onward') : no('There is no door here.')
    case 'note': {
      const here = sideId(S)
      if (here !== 'station' && here !== 'living.chamber') return no('No keyboard is in reach.')
      const world = LADDER[n - 1]
      if (!world) return no('The keyboard has nine keys.')
      if (!k.p.bells.includes(lessonBell(world))) return no(`missing:${world}`)
      tell(S, 'key', R.p.x, R.p.y, n)
      if (id === 'puzzle') {
        if (k.slow) a.run.lastBell = a.run.last
        interact(k.h, 'instrument', n - 1)
        if (ring(k.p, a.run, lessonBell(world), n, [])) {
          flag(S, k, 'chamber')
          tell(S, 'solved', R.p.x, R.p.y)
        }
      }
      return done(`note/${n}`)
    }
    case 'rest':
      // The quiet menu from the map. It follows the same rule as its own control.
      if (!a || R.over || R.ask || S.P.sup === null || S.P.atk || busy(S))
        return no('Only on firm ground, away from every danger.')
      R.ask = 'living.leisure'
      R.askAt = `${R.ord}:939`
      return done('rest')
    case 'relax': {
      const why = relax(S, k, a, id, n)
      if (why) return no(why)
      if (['sit', 'tea', 'look', 'adjust', 'inspect', 'draw', 'sheathe', 'journal'].includes(id)) R.ask = ''
      return done(`relax/${id}/${n}`)
    }
    case 'talk': {
      const why = converse(S, k, a, id)
      return why ? no(why) : done(`talk/${id}`)
    }
    case 'use':
      if (sideId(S) !== 'station' || !PLACES.some((p) => p.id === id)) return no('This is not possible here.')
      interact(k.h, id === 'window' ? 'train' : id)
      return done(`use/${id}`)
    case 'follow':
      // The illusion starts again. It proves nothing a second time.
      if (a.scene?.id !== 'recursive') return no('There is no lens here.')
      R.ask = ''
      a.scene = { ...a.scene, st: stage('recursive'), rehearse: true, on: false }
      return done('follow')
    case 'prize':
      if (sideId(S) !== 'living.chamber') return no('This is not possible here.')
      R.ask = ''
      put(k.scenes, 'chamber', 64)
      put(k.cards, 'chamber.record', 128)
      tell(S, 'record', R.p.x, R.p.y)
      return done('prize')
    case 'pass':
      R.ask = ''
      return done('pass')
  }
  return no('Unknown action.')
}

/** The Afterfall commands with the additions of this layer. */
export function command(G: GameState, cmd: AfCommand, C: Content): Result {
  if (cmd.do === 'living') return applyLiving(G, cmd, C)
  const w = G.run?.af?.lw && G.af?.lw ? { k: G.af.lw, a: G.run.af.lw } : null
  if (cmd.do === 'arena' && w && G.run) {
    const S = context(C, G, idle(G.run.tick))
    if (!active(S)) return applyAf(G, cmd, C)
    const why = arenaWhy(S, cmd.id)
    if (why) return no(why)
    G.run.ask = ''
    push(G.af!.hidden, cmd.id)
    if (!openArena(S, w.k, w.a, cmd.id)) return no('One more door cannot open from here.')
    return { ok: true, receipt: `${G.run.id}/${G.run.tick}/approach/${cmd.id}`, events: S.ev }
  }
  return applyAf(G, cmd, C)
}
export { inSide, isScene, toll }
export type { S }
