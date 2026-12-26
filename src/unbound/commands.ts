import type { AfCommand } from '../afterfall/commands.ts'
import { ordOf, rideTo, sideId } from '../afterfall/pocket.ts'
import type { Content } from '../content/load.ts'
import { idle } from '../input/frame.ts'
import { busy } from '../living/hooks.ts'
import type { Result } from '../meta/commands.ts'
import { context } from '../sim/kit.ts'
import type { GameState } from '../sim/types.ts'
import { arsenal, choose } from './modes.ts'
import { home, spots, visit } from './places.ts'
import { partOf } from './rooms.ts'
import { CHAPTERS, coats, isRelic, newVault, on, practice, put, scarves } from './state.ts'

export type Deed = 'on' | 'arms' | 'move' | 'cast' | 'coat' | 'scarf' | 'place' | 'seen' | 'den' | 'pass' | 'home' | 'foe' // prettier-ignore
export type UnboundCommand = Extract<AfCommand, { do: 'unbound' }>
const no = (why: string): Result => ({ ok: false, why })

/** Circles that an undercroft leads to: its own neighbours, once both were entered. */
export function passages(G: GameState, c: number): number[] {
  const k = G.af?.ub
  return k ? [c - 1, c + 1].filter((n) => n >= 0 && n < 9 && k.found.includes(n)) : []
}
/** Reason why the way up into a circle stays shut, or an empty string. */
export function climbLock(G: GameState, C: Content, c: number): string {
  const R = G.run
  const k = G.af
  if (!R || !k) return 'No descent is in progress.'
  const S = context(C, G, idle(R.tick))
  if (R.mode !== 'campaign' || ordOf(S, `${CHAPTERS[c]}.vault`) < 0) return 'This descent does not pass there.'
  // A shortcut never skips a guardian that still has something to say.
  const open = CHAPTERS.slice(0, c).every((w) => k.p.wins.includes(w))
  if (!open) return 'Guardians on the way have not been beaten yet.'
  return ''
}

export function applyUnbound(G: GameState, cmd: UnboundCommand, C: Content): Result {
  if (!G.af) return no('The expansion is switched off.')
  const n = cmd.n ?? 0
  const R = G.run
  const fine = (r: string, ev: Extract<Result, { ok: true }>['events'] = []): Result => ({ ok: true, receipt: `${R?.id ?? 'home'}/${R?.tick ?? 0}/unbound/${r}`, events: ev }) // prettier-ignore
  if (cmd.act === 'on') {
    G.af.ub ??= newVault(n === 1)
    G.af.ub.on = n === 1
    return fine(`on/${n}`)
  }
  const k = G.af.ub
  if (!k) return no('The Unbound update is not part of this save yet.')
  const free = !!R?.af?.ch?.practice
  switch (cmd.act) {
    case 'arms': {
      const [first = '', second = ''] = (cmd.id ?? '').split('+')
      return arms(G, first, second, C)
    }
    case 'move':
      if (!k.moves.includes(n) && !free) return no('This technique has not been learned yet.')
      k.move = n
      return fine(`move/${n}`)
    case 'cast':
      if (!k.power.includes(n) && !free) return no('Its guardian still keeps this power.')
      k.cast = n
      return fine(`cast/${n}`)
    case 'coat':
      if (n < 0 || n >= coats(k)) return no('This coat is still being sewn.')
      k.coat = n
      return fine(`coat/${n}`)
    case 'scarf':
      if (n < 0 || n >= scarves(k)) return no('This scarf is still on the loom.')
      k.scarf = n
      return fine(`scarf/${n}`)
    case 'seen':
      put(k.shown, String(cmd.id).slice(0, 60), 200)
      return fine(`seen/${cmd.id}`)
  }
  if (!R?.af?.ub) return no('This descent began without the Unbound rules.')
  const S = context(C, G, idle(R.tick))
  const { a } = on(S)!
  switch (cmd.act) {
    case 'place': {
      if (sideId(S) !== 'ub.home') return no('Only in your own room.')
      if (!k.loot.includes(n)) return no('This gift has not arrived yet.')
      const x = Math.max(-9, Math.min(11, Math.round((cmd.x ?? R.p.x) * 2) / 2))
      const old = k.home[n]
      if (old && Math.abs(old[0] - x) < 0.75) delete k.home[n]
      else if (Object.entries(k.home).some(([i, v]) => Number(i) !== n && Math.abs(v[0] - x) < 1)) return no('Something already stands here.')
      else k.home[n] = [x, n === 2 || n === 8 ? 3 : 0]
      return fine(`place/${n}`, S.ev)
    } // prettier-ignore
    case 'den': {
      if (R.ask !== 'ub.den' && R.ask !== 'ub.run') return no('No door is in reach.')
      const q = spots(S).find((x) => x.kind === R.ask && Math.hypot(x.x - R.p.x, x.fy + 0.8 - R.p.y) < 2.4)
      if (!q) return no('No door is in reach.')
      const c = Number(cmd.id)
      const part = R.ask === 'ub.run' ? 'run' : String(q.p)
      R.ask = ''
      if (!C.rooms[`ub.${c}.${part}`] || !visit(S, `ub.${c}.${part}`)) return no('One more door cannot open from here.')
      return fine(`den/${c}/${part}`, S.ev)
    } // prettier-ignore
    case 'pass': {
      const here = partOf(sideId(S))
      if (here?.part !== 'under') return no('The passage is not here.')
      if (cmd.id === 'climb') {
        const why = climbLock(G, C, here.c)
        if (why) return no(why)
        R.ask = ''
        a.door = ''
        rideTo(S, `${CHAPTERS[here.c]}.vault`, false)
        return fine('climb', S.ev)
      }
      if (!passages(G, here.c).includes(n)) return no('This passage is still walled up.')
      R.ask = ''
      const door = a.door
      visit(S, `ub.${n}.under`)
      // Walking from cellar to cellar is one way, so the door behind all of them stays the first one.
      a.door = door
      return fine(`pass/${n}`, S.ev)
    }
    case 'home': {
      const role = S.geo.room.role
      if (sideId(S) === 'ub.home') return no('You are at home.')
      if (practice(S) || (role !== 'sanctuary' && sideId(S) !== 'station') || busy(S)) return no('The way home opens at a Sanctuary.')
      R.ask = ''
      return home(S) ? fine('home', S.ev) : no('One more door cannot open from here.')
    } // prettier-ignore
  }
  return no('Unknown action.')
}

/** Puts two weapons into the slots, relics included. It follows the same rules as the older slots. */
function arms(G: GameState, first: string, second: string, C: Content): Result {
  const R = G.run
  const own = arsenal(G)
  const free = !!R?.af?.ch?.practice
  const at = R && C.rooms[R.rooms[R.ord]!.tid]!
  // A relic may be taken from its parcel at once.
  const gift = R?.ask === 'ub.parcel' && isRelic(second) && first === R.af!.s.primary
  if (at && !free && !gift && !R?.af?.ab?.sin?.road?.spine && at.role !== 'sanctuary')
    return no('Weapons change at a Sanctuary.')
  if (R?.af?.ch?.mode === 'forge' || R?.af?.ch?.mode === 'post') return no('This challenge chooses the weapon.')
  if ((!own.includes(first) && !free) || !C.weapons[first as never]) return no('That weapon is not yours yet.')
  if (second && ((!own.includes(second) && !free) || !C.weapons[second as never]))
    return no('That weapon is not yours yet.')
  if (first === second) return no('Choose two different weapons.')
  if ((isRelic(first) || isRelic(second)) && R && !R.af?.ub)
    return no('Relics need a descent that began with the Unbound rules.')
  choose(G, first, second)
  if (R?.af) {
    R.weapon = first as never
    R.p.atk = null
    Object.assign(R.af.s, { primary: first, reserve: second })
  }
  return { ok: true, receipt: `${R?.id ?? 'home'}/arms/${first}/${second}`, events: [] }
}

/** Commands of the older layers with the additions of this one. */
export const command =
  (inner: (G: GameState, cmd: AfCommand, C: Content) => Result) =>
  (G: GameState, cmd: AfCommand, C: Content): Result => {
    if (cmd.do === 'unbound') return applyUnbound(G, cmd, C)
    if (cmd.do === 'slots' && G.af?.ub) return arms(G, cmd.primary, cmd.reserve, C)
    return inner(G, cmd, C)
  }
