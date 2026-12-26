import type { Content } from '../content/load.ts'
import type { WeaponId } from '../content/schema.ts'
import { idle } from '../input/frame.ts'
import { checkEquip, type Result } from '../meta/commands.ts'
import { context, credit, emit, type S } from '../sim/kit.ts'
import { enterRoom } from '../sim/rooms.ts'
import { derive } from '../sim/stats.ts'
import type { GameState } from '../sim/types.ts'
import { loopOf } from '../world/route.ts'
import { beginHidden } from './bosses.ts'
import { shed } from './arms.ts'
import { circleOf, offer, forecast, skipNext } from './events.ts'
import { resetFloor } from './floors.ts'
import { canFight } from './kit/fields.ts'
import { buyNode, D, rescue, station } from './kit/rules.ts'
import { arenaStart, chal, restartRoom } from './modes.ts'
import { annexOf, enterSide, leaveSide, openLatch, ordOf, rideTo, sideId } from './pocket.ts'
import { failPuzzle } from './powers.ts'
import { openStall } from './station.ts'
import type { Act } from '../living/commands.ts'
import type { Deed } from '../unbound/commands.ts'
import type { Plunge } from '../abyss/commands.ts'
import { armory, award, BRANCH, FORMS, inSide, isExtra, note, once, push, say, story } from './state.ts'

export type AfCommand = { type: 'af' } & (
  | { do: 'letter'; accept: boolean }
  | { do: 'station' | 'leave' | 'unlatch' | 'stall' | 'next' | 'reset' | 'skipEvent' | 'again' }
  | { do: 'lift'; to: 'annex' | 'onward' | 'return'; branch: string; force?: boolean }
  | { do: 'rescue'; id: string; answer: 0 | 1 }
  | { do: 'slots'; primary: string; reserve: string }
  | { do: 'form'; id: string }
  | { do: 'tech'; id: string }
  | { do: 'node'; weapon: string; node: string }
  | { do: 'respec'; weapon: string }
  | { do: 'saveSet'; i: number; name: string }
  | { do: 'loadSet'; i: number }
  | { do: 'decor'; wall: string }
  | { do: 'show'; id: string; on: boolean }
  | { do: 'lever'; on: boolean }
  | { do: 'ending'; id: string }
  | { do: 'arena'; id: string }
  | { do: 'round'; i: number }
  | { do: 'rules'; dmg: number; guard: number; ledge: number }
  | { do: 'note'; id: string }
  | { do: 'ack'; id: string }
  | { do: 'soul'; on: boolean }
  | { do: 'living'; act: Act; id?: string; n?: number; x?: number; y?: number; text?: string }
  | { do: 'unbound'; act: Deed; id?: string; n?: number; x?: number }
  | { do: 'abyss'; act: Plunge; id?: string; n?: number }
)

const no = (why: string): Result => ({ ok: false, why })

/** Reason why a hidden entrance stays shut, or an empty string. */
export function arenaWhy(S: S, id: string): string {
  const k = S.G.af!
  // A door that was found once keeps opening, whatever its first condition was.
  const known = k.hidden.includes(id)
  const clock = id === 'courier' && canFight('courier', k.p, { loop: 0, clean: false, books: 0, voidExit: false, cocoons: 0, variety: 0 })
  if (sideId(S) !== 'station' && S.R.ask !== 'af.hidden') return 'The entrance is not here.'
  if (!known && !clock) return 'Its door has not been found.'
  if (id === 'god' && k.p.seals.length < 7) return 'Seven seals open this lens.'
  return ''
} // prettier-ignore

/** Copies the chosen slots into the durable profile and, when given, the running descent. */
function setSlots(G: GameState, primary: string, reserve: string) {
  const k = G.af!
  k.primary = primary as WeaponId
  k.reserve = reserve as WeaponId | ''
  // The original profile always names one of its own weapons.
  if (!isExtra(primary)) G.profile.weapon = primary as typeof G.profile.weapon
  const R = G.run
  if (!R?.af) return
  R.weapon = primary as WeaponId
  Object.assign(R.af.s, { primary, reserve })
}

/** A weapon chosen at the forge becomes the first one. When it was the second one, both trade places. */
export function setFirst(G: GameState, id: string) {
  const s = G.run?.af?.s
  const first = s?.primary ?? G.af!.primary
  const second = s?.reserve ?? G.af!.reserve
  setSlots(G, id, second === id ? (first === id ? '' : first) : second)
}

/** Applies one expansion command. A refusal never changes state. */
export function applyAf(G: GameState, cmd: AfCommand, C: Content): Result {
  const k = G.af
  if (!k) return no('The expansion is switched off.')
  const R = G.run
  const p = k.p
  const safe = !R || C.rooms[R.rooms[R.ord]!.tid]!.role === 'sanctuary'
  const ok = (r: string, S?: S): Result => ({ ok: true, receipt: `${R?.id ?? 'home'}/${r}`, events: S?.ev ?? [] })
  // Choices that also work from the title screen.
  switch (cmd.do) {
    case 'ack':
      k.queue = k.queue.filter((x) => x !== cmd.id)
      return ok(`ack/${cmd.id}`)
    case 'note':
      push(k.notes, cmd.id)
      return ok(`note/${cmd.id}`)
    case 'letter':
      if (cmd.accept) {
        k.letter = 1
        push(k.notes, 'letter.intro')
      }
      if (R) R.ask = ''
      return ok('letter')
    case 'slots': {
      if (!safe) return no('Weapons change at a Sanctuary.')
      const own = armory(G)
      if (!own.includes(cmd.primary)) return no('That weapon is not yours yet.')
      if (cmd.reserve && !own.includes(cmd.reserve)) return no('That weapon is not yours yet.')
      if (cmd.reserve === cmd.primary) return no('Choose two different weapons.')
      setSlots(G, cmd.primary, cmd.reserve)
      return ok(`slots/${cmd.primary}/${cmd.reserve}`)
    }
    case 'form':
      if (!safe && !R?.af?.ab?.sin?.road?.spine) return no('Forms change at a bell.')
      if (cmd.id && !(FORMS.includes(cmd.id) && p.forms.includes(cmd.id))) return no('That form is still sealed.')
      k.form = cmd.id
      return ok(`form/${cmd.id}`)
    case 'tech':
      if (!safe && !R?.af?.ab?.sin?.road?.spine) return no('Techniques change at a bell.')
      if (cmd.id && !p.seals.includes(cmd.id)) return no('Win its seal first.')
      k.tech = cmd.id
      return ok(`tech/${cmd.id}`)
    case 'node':
    case 'respec': {
      if (!safe) return no('Mastery is taught at a Sanctuary.')
      if (!openStall({ G }, 'workshop')) return no('Venn has to reopen the Workshop first.')
      if (cmd.do === 'node') {
        if (!buyNode(p, cmd.weapon, cmd.node)) return no('This step is not ready. It needs more practice or an earlier step.')
        return ok(`node/${cmd.weapon}/${cmd.node}`)
      }
      if (!p.skills[cmd.weapon]?.length) return no('Nothing has been learned here yet.')
      p.skills[cmd.weapon] = p.skills[cmd.weapon]!.filter((n) => n === 'edge')
      return ok(`respec/${cmd.weapon}`)
    } // prettier-ignore
    case 'saveSet':
      if (cmd.i < 0 || cmd.i > 2) return no('Three sets fit on the bench.')
      k.loadouts[cmd.i] = { name: cmd.name.slice(0, 24) || `Set ${cmd.i + 1}`, equip: (R?.equip ?? G.profile.equip).map((e) => ({ ...e })) }
      return ok(`set/${cmd.i}`) // prettier-ignore
    case 'loadSet': {
      const s = k.loadouts[cmd.i]
      if (!s) return no('This place on the bench is empty.')
      if (!safe) return no('Edit at a Sanctuary.')
      const why = checkEquip(C, G, s.equip, R?.boon ?? null)
      if (why) return no(why)
      G.profile.equip = s.equip.filter((e) => !e.taint || G.profile.tainted).map((e) => ({ ...e }))
      if (R) {
        R.equip = s.equip.map((e) => ({ ...e }))
        R.hp = Math.min(R.hp, derive(C, G).maxHp)
      }
      return ok(`use/${cmd.i}`)
    }
    case 'decor':
      if (!['linen', 'moss', 'midnight'].includes(cmd.wall)) return no('That wall color is not on the shelf.')
      p.decor = cmd.wall
      return ok(`decor/${cmd.wall}`)
    case 'show':
      if (!p.cosmetics.includes(cmd.id)) return no('This keepsake has not been earned.')
      if (cmd.on) push(k.shown, cmd.id)
      else k.shown = k.shown.filter((x) => x !== cmd.id)
      return ok(`show/${cmd.id}`)
    case 'lever':
      if (!p.letters.length) return no('The lever wakes with the first letter.')
      k.lever = cmd.on
      return ok(`lever/${cmd.on ? 1 : 0}`)
    case 'skipEvent':
      if (!R || !forecast(context(C, G, idle(R.tick)))) return no('No event is on its way.')
      skipNext(k)
      return ok(`skip/${k.leg + 1}`)
    case 'ending': {
      if (!openStall({ G }, 'desk')) return no('The desk waits for Nadir.')
      const n = p.letters.length
      const may = cmd.id === 'letter' || (cmd.id === 'chorus' && n >= 6) || (cmd.id === 'rest' && n === 9 && p.seals.length === 8)
      if (!may) return no('This ending is not ready.')
      // The choice is stored before the first credit appears.
      push(p.endings, cmd.id)
      if (R) award(context(C, G, idle(R.tick)))
      return ok(`ending/${cmd.id}`)
    } // prettier-ignore
  }
  if (!R?.af) return no('No descent is in progress.')
  const S = context(C, G, idle(R.tick))
  const a = R.af
  const done = (r: string): Result => ok(`${R.tick}/${r}`, S)
  switch (cmd.do) {
    case 'station':
      if (R.ask !== 'af.door' && !a.visit) return no('The way to the Station is not here.')
      if (k.letter !== 1) return no('Open the letter first.')
      R.ask = ''
      if (!enterSide(S, 'station')) return no('One more door cannot open from here.')
      return done('station')
    case 'leave':
      if (!inSide(S) || !a.stack.length) return no('There is nowhere to return to.')
      if (R.boss && R.boss.mode !== 'dead' && a.hb && a.hb.mode === 'dead') return no('Wait a moment.')
      R.ask = ''
      if (a.visit && a.stack.length === 1) {
        G.run = null
        return ok('home')
      }
      leaveSide(S)
      return done('leave')
    case 'unlatch':
      if (R.ask !== 'af.latch') return no('No latch is in reach.')
      {
        const b = D.branches.find((v) => v.from === circleOf(S))
        if (!b || !openLatch(S, b.id)) return no('The latch needs an ability that is still sealed.')
      }
      R.ask = ''
      return done('unlatch')
    case 'lift': {
      const b = BRANCH[cmd.branch]
      if (R.ask !== 'af.lift' || !b) return no('No lift is in reach.')
      const here = annexOf(S)
      const free = p.doors.includes(b.id)
      if (cmd.to === 'annex') {
        if (!k.open.includes(b.id)) return no('The latch is still closed.')
        R.ask = ''
        if (!enterSide(S, `annex.${b.id}`, -7.5, -4)) return no('One more door cannot open from here.')
        return done(`lift/${b.id}`)
      }
      if (cmd.to === 'return' && here) {
        R.ask = ''
        leaveSide(S)
        return done('lift/return')
      }
      if (!free) return no('This lift only goes back until the letter is answered.')
      const to = cmd.to === 'onward' ? `${b.to}.lesson` : `${b.from}.vault`
      const circle = cmd.to === 'onward' ? b.to : b.from
      if (R.mode !== 'campaign' || ordOf(S, to) < 0) return no('This descent does not pass there.')
      if (!k.found.includes(circle)) return no('Its light is on, but you have to find the way there once on foot.')
      if (a.ev?.state === 'on' && a.ev.circle !== circle && !cmd.force) return no('event')
      R.ask = ''
      rideTo(S, to, cmd.to === 'return')
      return done(`lift/${to}`)
    }
    case 'rescue': {
      if (annexOf(S) !== cmd.id || R.ask !== 'af.resident') return no('Nobody is waiting here.')
      if (!a.puz?.done) return no('Finish what they asked for first.')
      if (!once(k, `rescue/${cmd.id}`) || !rescue(p, cmd.id, cmd.answer)) return no('This letter was already answered.')
      a.tally.rescues++
      push(k.pend, cmd.id)
      const i = D.branches.findIndex((b) => b.id === cmd.id)
      if (p.forms.length === 1 && !k.form) k.form = p.forms[0]!
      note(S, `memory.${cmd.id}`)
      say(S, `rescue.${cmd.id}`, R.p.x, R.p.y, cmd.answer)
      if (D.weapons[i]) emit(S, 'unlock', `weapon.${D.weapons[i].id}`)
      award(S)
      R.ask = ''
      if (chal(S)?.mode === 'expedition' && p.letters.length === 9) {
        a.ch!.over = 'won'
        say(S, 'mode.expedition')
      }
      return done(`rescue/${cmd.id}/${cmd.answer}`)
    }
    case 'stall': {
      const o = offer({ C, R })
      if (R.ask !== 'af.stall') return no('No stall is in reach.')
      if (!o) return no('Everything is already yours.')
      if (!once(k, `stall/${R.id}/${a.ev?.leg ?? 0}`)) return no('The stall sells one blessing per visit.')
      if (R.pouch < o.cost) {
        k.tx = k.tx.filter((t) => t !== `stall/${R.id}/${a.ev?.leg ?? 0}`)
        return no(`Needs ${o.cost - R.pouch} more carried shards.`)
      }
      R.pouch -= o.cost
      R.blessings.push(o.name)
      if (o.name === 'Aegis Ward') R.aegis = 2
      R.hp = Math.min(R.hp, derive(C, G).maxHp)
      emit(S, 'purchase', o.name, R.p.x, R.p.y, o.cost)
      R.ask = ''
      return done(`stall/${o.name}`)
    }
    case 'arena': {
      const why = arenaWhy(S, cmd.id)
      if (why) return no(why)
      R.ask = ''
      push(k.hidden, cmd.id)
      if (!enterSide(S, `hidden.${cmd.id}`)) return no('One more door cannot open from here.')
      beginHidden(S, cmd.id)
      return done(`arena/${cmd.id}`)
    } // prettier-ignore
    case 'next':
      if (R.ask !== 'af.next') return no('The next guardian is not ready.')
      R.ask = ''
      enterRoom(S, R.ord + 1, true)
      return done('next')
    case 'round': {
      const ch = chal(S)
      if (ch?.mode !== 'style' || cmd.i < 0 || cmd.i > 2) return no('Three arenas are open.')
      R.ask = ''
      shed(S, true)
      if (R.ord === cmd.i) arenaStart(S)
      else {
        const s = R.rooms[cmd.i]
        if (s) s.visited = false
        enterRoom(S, cmd.i, true)
      }
      return done(`round/${cmd.i}`)
    }
    case 'again':
      if (!a.ch?.practice) return no('Only practice can start again here.')
      R.ask = ''
      if (R.boss) R.boss.mode = 'intro'
      restartRoom(S)
      return done('again')
    case 'reset':
      if (annexOf(S) && a.puz && !a.puz.done) failPuzzle(S)
      else if (!resetFloor(S)) return no('There is no puzzle to start again here.')
      return done('reset')
    case 'rules':
      a.rules = {
        dmg: cmd.dmg, guard: cmd.guard, ledge: cmd.ledge,
        assisted: a.rules.assisted || cmd.dmg < 100 || cmd.guard > 1 || cmd.ledge > 0,
      } // prettier-ignore
      return done('rules')
    case 'soul':
      if (!a.ch?.practice) return no('Only practice refills Soul.')
      a.ch.endless = cmd.on
      return done('soul')
  }
  void [loopOf, station, story, credit]
  return no('Unknown request.')
}
