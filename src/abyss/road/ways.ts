import type { Content } from '../../content/load.ts'
import { beginHidden, hiddenId } from '../../afterfall/bosses.ts'
import { enterSide, leaveSide } from '../../afterfall/pocket.ts'
import { SIDE } from '../../afterfall/state.ts'
import { idle } from '../../input/frame.ts'
import { newBoss } from '../../sim/boss.ts'
import { addSoul, context, credit, emit, geoFor, HY, refresh, type S } from '../../sim/kit.ts'
import { enterRoom } from '../../sim/rooms.ts'
import type { GameEvent, GameState } from '../../sim/types.ts'
import { kit } from '../kit.ts'
import { chapelOf, circleAt, circleOrd, isShaft, LAST, ordAt, put, starts, tell } from '../state.ts'
import { annexes, LAIR, TRIALS } from './annex.ts'
import { baseOf } from './engine.ts'
import { isSchool, learned, lessonAt } from './lessons.ts'
import { isPassage, exits, refuges } from './passages.ts'
import { paths, wings } from './wings.ts'
import { stages } from './stages.ts'
import { galleries } from './galleries.ts'
import { NAMES } from './plan.ts'
import { attempt, busy, enterStage, leaveStage, solve, stageAtRow, stageHere, stageOf } from './road.ts'
import { CRAFTS, diaryOf, GIFTS, liveOf, roadOf, type Atlas, type Road } from './state.ts'
import { CRAFT_COST, HUNTS, questAt, quests, taleOf } from './tales.ts'

/**
 * Everything that a player decides on the four-hour road outside of a fight: gifts, crafts, stories, travel, hunts and
 * trials. The menus ask `can…` first, and the command asks it again.
 */
export const DEEDS = ['gift', 'craft', 'tale', 'travel', 'trial', 'hunt', 'leave', 'skip', 'learn', 'watch'] as const
export type Deed = (typeof DEEDS)[number]
export const FAR = 99

const stories = stages.filter((s) => s.folk.some((f) => f.id.endsWith('.pilgrim')))
const keepsakes = stages.filter((s) => s.loot.some((q) => q.k === 'page' || q.k === 'lift'))
const courts = [galleries[0]!, ...wings]
export interface Stop { n: number; c: number; kind: 'rest' | 'lift' | 'far' | 'court' | 'chapel' | 'passage' | 'relic' | 'story' | 'page'; row?: number; name?: string; id?: string } // prettier-ignore
/** How far this descent has come, as a circle. */
const reach = (r: Road, c: number) => r.beaten.includes(c)
// The nave lamp powers the old halls lift. New floors only appear once
// their own guardian has fallen.
const hasLift = (r: Road, k: Atlas, c: number) =>
  k.stops.includes(10 + c) || !!(r.spine && k.stops.includes(10) && reach(r, c))
// A chapel can have four entrances. Travel must never open a lower one
// before the player has walked through it on the way to the guardian.
const chapelReturn = (id: string, k: Atlas) => exits.get(id)?.findLast((e) => k.crossed?.includes(e.key))
/** Places that this descent can return to. */
export function stops(G: GameState): Stop[] {
  const S = { G, R: G.run! }
  const w = G.run && roadOf(S)
  if (!w) return []
  const { r, k } = w
  const out: Stop[] = []
  if (r.spine) {
    for (const s of refuges) {
      if (k.journey?.shrines.includes(s.id) && chapelReturn(s.id, k))
        out.push({ n: 80 + s.c, c: s.c, kind: 'chapel', name: s.name, id: s.id })
    }
    // One outstanding stop per cleared circle keeps the lift list readable.
    for (const c of r.beaten) {
      if (c < 0 || c >= 9) continue
      const row = loose(G, c).find((q) => q.kind === 'chapel')?.row
      if (row !== undefined)
        out.push({ n: 120 + c, c, kind: 'relic', row, name: 'Unclaimed chapel · ' + 5 * row + ' m' })
    }
    for (const s of stories) {
      const f = s.folk.find((f) => f.id.endsWith('.pilgrim'))!
      if (r.solved.includes(s.id) && !k.picks[f.id])
        out.push({ n: 130 + s.c, c: s.c, kind: 'story', name: taleOf(f.id)!.who, id: s.id })
    }
    for (const s of keepsakes) {
      const i = s.loot.findIndex((q) => q.k === 'page' || q.k === 'lift')
      if (
        r.solved.includes(s.id) &&
        (!k.loot.includes(s.id + '.' + i) ||
          s.folk.some((f) => f.id === 'treachery.courier' && !k.tales.includes(f.id)))
      )
        out.push({ n: 140 + s.c, c: s.c, kind: 'page', name: s.name, id: s.id })
    }
    for (const s of DENS)
      if (r.solved.includes(s.id)) out.push({ n: 110 + s.c, c: s.c, kind: 'passage', name: s.name, id: s.id })
  }
  for (let c = 0; c < 9; c++) {
    if (hasLift(r, k, c) && r.far.row >= chapelOf(c)) out.push({ n: 10 + c, c, kind: 'lift' })
    if (k.stops.includes(c) && reach(r, c)) out.push({ n: c, c, kind: 'rest' })
  }
  if (r.bounty !== undefined)
    courts.forEach((st, i) => {
      if (r.solved.includes(st.id)) out.push({ n: 20 + i, c: st.c, kind: 'court', name: st.name, id: st.id })
    })
  if (r.far.row > 0) out.push({ n: FAR, c: circleAt(r.far.row), kind: 'far' })
  return out
}
const resting = (C: Content, G: GameState) =>
  geoFor(C, G.run!, G.run!.ord)?.room.role === 'sanctuary' && G.run!.ord < 47
/** Reason that keeps the courier from travelling, or an empty string. */
export function noTravel(C: Content, G: GameState): string {
  const R = G.run
  const g = R?.af?.ab?.sin
  if (!R || !g?.road) return 'Begin a descent on the long road first.'
  if (R.over || busy(R) || g.course) return 'Finish this fight first.'
  if (g.road.spine && R.af?.side.startsWith('rd.rest.')) return ''
  if (R.ord >= SIDE) return 'Leave this room first.'
  if (resting(C, G) || R.ord === 0) return ''
  const here = stageHere({ R, P: R.p })
  if (here && R.p.sup && g.road.solved.includes(here.id)) {
    if (paths.has(here.id)) return ''
    if (g.road.spine && (DENS.includes(here) || stories.includes(here) || keepsakes.includes(here))) return ''
  }
  const n = R.af!.ab!.s.on
  if (isShaft(R.ord) && n !== null) {
    if (g.road.spine && G.af!.ab!.chapels.includes(n)) return ''
    const circle = circleOrd(R.ord)
    if (n === chapelOf(circle) && hasLift(g.road, G.af!.ab!.atlas!, circle)) return ''
  }
  return 'Rest at a sanctuary, a chapel lift or a cleared court.'
}

/** What is still open in a circle. The map shows it, and the bell keeper adds where it is. */
export interface Loose { kind: 'chapel' | 'hidden' | 'hunt' | 'quest' | 'trial' | 'tale'; text: string; row?: number } // prettier-ignore
export function loose(G: GameState, c: number): Loose[] {
  const w = G.run && roadOf({ G, R: G.run })
  if (!w) return []
  const { r, k } = w
  const chart = G.af!.ab!
  const out: Loose[] = []
  const known = !!chart.memory?.projects?.includes(c * 3 + 1)
  const end = Math.min(r.far.row, (starts[c + 1] ?? LAST) - 1)
  for (let n = starts[c]!; n <= end; n++)
    if (kit.Descent.rowAt(n).kind === 'chapel' && n !== chapelOf(c) && !chart.chapels.includes(n) && !stageAtRow(n, r))
      out.push({ kind: 'chapel', text: 'Unclaimed chapel', row: n })
  const den = DENS[c]!
  if (!k.hidden.includes(c) && end >= den.first) out.push({ kind: 'hidden', text: 'Hidden room', ...(known ? { row: den.last } : {}) })
  const { q, step } = questAt(c)
  if ((k.quests[q.id] ?? 0) === step && (step > 0 || end >= den.first)) out.push({ kind: 'quest', text: q.name })
  if (!r.spine && reach(r, c)) {
    if (!k.hunts.includes(c)) out.push({ kind: 'hunt', text: 'Hunt waits at the sanctuary' })
    if (!(TRIALS[c]! in k.trials)) out.push({ kind: 'trial', text: 'Trial waits at the sanctuary' })
  }
  if (!k.picks[`${NAMES[c]!}.pilgrim`] && end >= starts[c]! + 100) out.push({ kind: 'tale', text: 'A pilgrim is waiting' })
  return out
} // prettier-ignore
/** Stage with the door to the hidden room of a circle. */
export const DENS = [
  'limbo.procession', 'lust.ballroom', 'gluttony.throat', 'greed.haul', 'wrath.barge', 'heresy.library', 'violence.tide', 'fraud.mirror', 'treachery.lake',
].map((id) => stageOf(id)!) // prettier-ignore

type Done = { why: string } | { events: GameEvent[] }
const no = (why: string): Done => ({ why })
export function deed(C: Content, G: GameState, act: Deed, id: string, n: number): Done {
  const S = context(C, G, idle(G.run!.tick))
  refresh(S)
  const { R } = S
  const w = roadOf(S)
  if (act === 'watch') {
    // Story scenes stand still in the simulation. The diary counts them all the same.
    const d = diaryOf(G)
    if (d) d.scenes += Math.max(0, Math.min(36000, Math.round(n)))
    return { events: [] }
  }
  if (!w || R.over) return no('This belongs to the long road.')
  const { r, k } = w
  if (r.spine && ['hunt', 'trial', 'craft', 'gift'].includes(act)) return no('Unavailable in this campaign.')
  const rest = resting(C, G)
  switch (act) {
    case 'gift':
      if (!rest) return no('Choose at a sanctuary.')
      if (!GIFTS[n]) return no('There is no such gift.')
      k.gift = GIFTS[n]!
      break
    case 'craft': {
      const what = CRAFTS[n]
      if (!rest) return no('The workbench stands in a sanctuary.')
      if (!what) return no('There is no such work.')
      if (!k.crafts.includes(what)) {
        if (R.pouch < CRAFT_COST) return no(`Carry ${CRAFT_COST} shards.`)
        R.pouch -= CRAFT_COST
        k.crafts.push(what)
      }
      k.craft = k.craft === what ? '' : what
      break
    }
    case 'tale': {
      const t = taleOf(id)
      const st = stageHere(S)
      if (!t || !st?.folk.some((f) => f.id === id)) return no('Nobody here tells this story.')
      put(k.tales, id, 200)
      if (n && t.ask && !k.picks[id]) {
        if (n !== 1 && n !== 2) return no('There is no such answer.')
        k.picks[id] = n
        if (n === 1) {
          R.pouch = Math.max(0, R.pouch - 8)
          R.aegis++
          addSoul(S, 25)
        } else credit(S, 20, S.P.x, S.P.y + 1)
        tell(S, `road.pick:${id}`, S.P.x, S.P.y, n)
      }
      break
    }
    case 'travel': {
      const why = noTravel(C, G)
      if (why) return no(why)
      const to = stops(G).find((s) => s.n === n)
      if (!to) return no('This place is not open yet.')
      ride(S, to)
      break
    }
    case 'trial': {
      const st = annexes.find((s) => s.id === `trial.${TRIALS[n]}`)
      if (!rest || !st) return no('Trials begin at a sanctuary.')
      if (!reach(r, n)) return no('Its guardian still stands.')
      if (!enterStage(S, st.id)) return no('The door is stuck.')
      break
    }
    case 'hunt': {
      if (!rest || !HUNTS[n]) return no('Hunts begin at a sanctuary.')
      if (!reach(r, n)) return no('Its guardian still stands.')
      guardianDuel(S, r, n)
      break
    }
    case 'leave': {
      const st = stageHere(S)
      if (R.ord < SIDE) return no('There is nothing to leave.')
      if (st && st.kind !== 'hidden' && st.kind !== 'trial') return no('The way leads on.')
      if (st) leaveStage(S, st)
      else if (r.side) {
        r.side = ''
        leaveSide(S)
        R.check = 'due'
      } else return no('There is nothing to leave.')
      break
    }
    case 'learn': {
      // At school an exercise can be passed at once. Pages that opened are ticked off by name.
      const st = stageHere(S)
      const L = liveOf(S)
      if (!isSchool(st) || !L || L.id !== st!.id) return no('There is no exercise here.')
      const q = lessonAt(st!, L, S.P.x, S.P.y - HY - baseOf(st!))
      if (!q || (id && q.id !== id)) return no('There is no exercise here.')
      learned(S, L, q)
      break
    }
    case 'skip': {
      const st = stageHere(S)
      const L = liveOf(S)
      if (!st || st.id.startsWith('threshold.') || isPassage(st) || !L || L.done || L.id !== st.id)
        return no('There is nothing to pass here.')
      if ((attempt(S, st)?.back ?? 0) < 3) return no('Try it three times first.')
      solve(S, st, L)
      break
    }
  }
  return { events: S.ev }
}

/** Lift to a place that was reached before. Opened seals and beaten guardians stay as they are. */
export function ride(S: S, to: Stop) {
  const { R } = S
  const { r } = roadOf(S)!
  const a = R.af!.ab!
  const g = a.sin!
  if (r.spine && R.af?.side.startsWith('rd.rest.')) leaveSide(S)
  Object.assign(R, { foes: [], shots: [], posts: [], decoys: [], waves: [], check: null })
  delete r.live
  a.door = -1
  a.s.chute = 0
  g.flight = 0
  g.distance = 0
  if (to.kind === 'chapel') {
    const room = refuges[to.c]!
    const k = S.G.af!.ab!.atlas!
    const back = chapelReturn(room.id, k)!
    a.from = back.to.st.by === undefined ? back.to.st.first : starts[to.c]!
    enterRoom(S, ordAt(a.from), true)
    enterStage(S, room.id)
    k.journey!.entry = back.key
    r.landing = r.threshold = back.key
    r.saveRoom = room.name
    r.savePending = true
    R.hold = 12
  } else if (to.kind === 'passage' || to.kind === 'story' || to.kind === 'page') {
    const st = stageOf(to.id!)!
    // Only cleared rooms qualify. Use the pilgrim's landing or the
    // entrance platform so the branch to a missing page is still playable.
    const at =
      to.kind === 'passage'
        ? st.folk.find((f) => f.id.startsWith('door.hidden.'))!
        : to.kind === 'story'
          ? st.folk.find((q) => q.id.endsWith('.pilgrim'))!
          : st.id === 'treachery.footprint'
            ? st.pieces.findLast((q) => q.cp)!
            : st.pieces.find((q) => q.cp)!
    a.from = st.first
    enterRoom(S, ordAt(st.first), true)
    const x =
      to.kind === 'page' && !at.x ? Math.sign(st.loot.find((q) => q.k === 'lift' || q.k === 'page')!.x) * 3.8 : at.x
    const y = baseOf(st) + at.y + HY + 0.15
    Object.assign(S.P, { x, px: x, y, py: y, vy: 0, vx: 0, sup: null, ledge: null, hook: null })
    Object.assign(a.s, { x, y: -y, on: null })
    R.cam = R.pcam = y
    refresh(S)
  } else if (to.kind === 'court') {
    const st = courts[to.n - 20]!
    a.from = st.first
    enterRoom(S, ordAt(st.first), true)
    // Approach the unfinished wing on a return visit. Both landings are
    // on the same cleared balcony, before its first obstacle.
    const pair = paths.get(st.id)!
    const west =
      r.spine && S.G.af!.ab!.atlas!.marks?.includes(pair[1]!.id) && !S.G.af!.ab!.atlas!.marks?.includes(pair[0]!.id)
    const x = (st === galleries[0] ? 6 : 13) * (west ? -1 : 1)
    const y = baseOf(st) + (st === galleries[0] ? 2.2 : 22) + HY + 0.25
    Object.assign(S.P, { x, px: x, y, py: y, vy: 0, vx: 0, sup: null, ledge: null, hook: null })
    Object.assign(a.s, { x, y: -y, on: null })
    R.cam = R.pcam = y
    refresh(S)
  } else if (to.kind === 'rest') {
    g.met = to.c
    enterRoom(S, 5 + 5 * to.c, true)
  } else {
    // Nobody arrives inside of a machine. The last plain shelf above it is close enough.
    let n = to.kind === 'relic' ? to.row! : to.kind === 'lift' ? chapelOf(to.c) : r.far.row
    const st = stageAtRow(n, r)
    if (st) n = Math.max(starts[circleAt(n)]!, st.first - 1)
    a.from = n
    enterRoom(S, ordAt(n), true)
  }
  R.check = 'due'
  tell(S, `road.ride:${to.n}`)
}
export function guardianDuel(S: S, r: Road, n: number) {
  const { R, G } = S
  const id = HUNTS[n]!
  if (n < 8) {
    if (!enterSide(S, `hidden.${id}`)) return
    beginHidden(S, id)
  } else {
    if (!enterSide(S, LAIR)) return
    const y = S.geo.plats[0]!.y
    R.boss = newBoss(S, id, 5, y, R.ord)
    if (r.spine) R.boss.hp = R.boss.max = 12500
    S.P.face = 1
    emit(S, 'intro', id, 5, y, 0)
  }
  R.cam = R.pcam = S.geo.top - 10
  // The Quantum floors keep their own list of guardians. A hunt must not add to it.
  r.side = `hunt.${n}${G.profile.bossClears.includes(id) ? '' : '.new'}`
  if (r.spine) return
  R.check = 'due'
  tell(S, `road.hunt:${n}`)
}
/** Notes a won hunt, and leaves the arena of the last one. Runs at the end of a tick. */
export function hunting(S: S) {
  const w = roadOf(S)!
  const { r, k } = w
  if (!r.side.startsWith('hunt.')) return
  // The last part is `new` for a guardian that the Quantum floors have not seen, and `won` once it fell.
  const [, n, fresh] = r.side.split('.')
  const c = Number(n)
  const { R, G } = S
  if (R.ord < SIDE || (r.spine && R.af!.side.startsWith('rd.walk.'))) {
    r.side = ''
    return
  }
  if (R.boss?.mode === 'dead' && fresh !== 'won') {
    r.side = `hunt.${c}.won`
    if (fresh && !hiddenId(R.boss)) G.profile.bossClears = G.profile.bossClears.filter((b) => b !== HUNTS[c])
    const first = put(k.hunts, c)
    if (r.spine) tell(S, 'sin:Hidden guardian defeated')
    else {
      if (first) credit(S, 100, S.P.x, S.P.y + 1)
      tell(S, `road.hunted:${c}`, S.P.x, S.P.y, +first)
    }
  }
  if (R.boss && !hiddenId(R.boss) && R.boss.mode === 'dead' && R.boss.t >= 180) {
    leaveSide(S)
    r.side = ''
    R.check = 'due'
  }
}
/** One step of an errand that crosses three circles. */
export function errand(S: S, c: number) {
  const { k } = roadOf(S)!
  const { q, step } = questAt(c)
  const at = k.quests[q.id] ?? 0
  if (at === step) {
    k.quests[q.id] = step + 1
    if (step === 2) {
      credit(S, 150, S.P.x, S.P.y + 1)
      S.R.aegis += 2
    }
  }
  tell(S, `road.quest:${q.id}`, S.P.x, S.P.y, at === step ? step : at < step ? 10 + at : 20)
}

/** Blow with a crafted weapon. Runs on direct strikes only, so that echoes never start it again. */
export function crafted(S: S, x: number, dmg: number): { damage: number; landed?: () => void } | null {
  const w = roadOf(S)
  if (!w || !w.k.craft) return null
  const { P } = S
  if (w.k.craft === 'rend' && P.dashCd > 0) return { damage: Math.round(dmg * 1.25) }
  if (w.k.craft === 'recoil' && P.sup === null && !w.r.kick && Math.abs(P.x - x) > 3)
    return {
      damage: dmg,
      landed() {
        w.r.kick = 1
        P.vy = P.g * Math.max(P.vy * P.g, 10)
      },
    }
  return null
}
/** Small mercies between two fights: bread, the rope and the first steps on the bridge. */
export function comforts(S: S) {
  const w = roadOf(S)!
  const { r, k } = w
  const { R, P } = S
  const g = R.af!.ab!.sin!
  if (P.sup !== null) r.kick = 0
  if (P.hook) r.rope = 1
  else if (r.rope) {
    r.rope = 0
    if (k.craft === 'tether') {
      P.air = S.st.dashes
      P.dashCd = 0
    }
  }
  if (r.provisions && R.hp <= 2 && !R.over && P.sup !== null && !busy(R)) {
    r.provisions--
    R.hp = Math.min(S.st.maxHp, R.hp + 3)
    tell(S, 'road.bread', P.x, P.y, r.provisions)
  }
  if (r.bridge > 2) return
  const m = S.G.af!.ab!.memory!
  const done = r.bridge === 0 ? g.peek >= 30 : r.bridge === 1 ? m.vow > 0 || isShaft(R.ord) : g.impact > 0
  if (done) {
    r.bridge++
    if (r.bridge === 3) credit(S, 10, P.x, P.y + 1)
    tell(S, `road.bridge:${r.bridge}`)
  } else if (isShaft(R.ord) && R.af!.ab!.s.y > 200) r.bridge = 3
}
export const finished = (k: Atlas) => quests.filter((q) => (k.quests[q.id] ?? 0) >= 3).length
