import { hostile, node, open, zap } from '../afterfall/arms.ts'
import { bits, modifiers, swap } from '../afterfall/kit/rules.ts'
import { isExtra, push, say } from '../afterfall/state.ts'
import type { Move, WeaponId } from '../content/schema.ts'
import { BIT } from '../input/frame.ts'
import { moveDamage, hitFoe } from '../sim/combat.ts'
import { aimLash } from '../sim/whip.ts'
import { foeSize } from '../sim/foes.ts'
import { addSoul, sign, type S } from '../sim/kit.ts'
import { detach, type Intent } from '../sim/player.ts'
import type { Atk, Foe } from '../sim/types.ts'
import { art, beginJudge, effect, FORM_IDS, nearest, POWER_ARTS, sharePain, stun, unit } from './arts.ts'
import { bosses, forms, pairing } from './kit/content.mjs'
import {
  enemyOf,
  familyOf,
  finishCost,
  powerCost,
  formReady,
  isRelic,
  kitOf,
  on,
  practice,
  put,
  rankOf,
  speciesOf,
  tell,
} from './state.ts'
import { keyOf, SLOTS, slotOfKey } from './tech.ts'
import type { Post, Vault } from './types.ts'

/** Ticks in which a string goes on after its last hit, and the pause after which the delayed branch answers. */
export const LINK = 88
const LATE = 42
export const CHARGES = [30, 70, 115] as const
const ART_SOUL = 14
export const BOOST = 480
const BOOST_SOUL = 35

export const formOf = (S: S) => FORM_IDS.indexOf((S.R.af!.s.active || '-') as 'pride')
const wearing = (S: S, i: number) => {
  const f = formOf(S)
  return f === i || f === 7
}

/** Situation of a fresh press, most specific first. */
export function choose(S: S, a: Post, k: Vault): number {
  const { P } = S
  const q = a.q!
  const rank = rankOf(k, S.R.weapon)
  const has = (n: number) => rank >= SLOTS[n]!.rank || practice(S)
  if (q.k === 3) return 24
  const air = P.sup === null
  const dn = q.y * P.g < -0.45
  const up = q.y * P.g > 0.45
  const diagonal = S.C.feel?.impact && S.R.weapon === 'whip' && q.k === 1
  const flat = diagonal
    ? Math.abs(q.x) > Math.abs(q.y) * (Math.SQRT2 - 1)
    : Math.abs(q.x) >= Math.abs(q.y) && Math.abs(q.x) > 0.45
  const hv = q.k === 2
  if (a.counter > 0 || P.counterT > 0) return a.kind === 2 && P.counterT <= 0 ? 18 : 17
  if ((P.hook || P.hookT > 0 || a.rope || (a.move === 11 && a.mt > 0)) && air) return 20
  if (a.mt > 0) {
    // A running technique leads into its own cut.
    if ([1, 5, 8, 9].includes(a.move)) return 15
    if (a.move === 6) return 13
    if (a.move === 0 || a.move === 7) return 20
  }
  if (P.slide) return 16
  if (P.dash || Math.abs(P.vx) > 11.5) return 15
  if (air) {
    if (dn && !flat && !hv) return 13
    if (up && !flat) return 12
    return hv && has(23) ? 23 : 14
  }
  if (up && !flat) return 12
  if (dn && !flat) return 16
  if (hv) {
    const t = nearest(S, P.x, P.y, 4)
    const ahead = t && (t.x - P.x) * P.face > 0
    if (ahead && t.f) {
      const wall = S.half - Math.abs(t.x)
      if (has(22) && t.x * P.face > 0 && wall < 3.2) return 22
      if (has(19) && t.f.face === P.face && t.f.mode !== 'stagger') return 19
    }
    return 5 + (a.link > 0 ? a.heavy % 3 : 0)
  }
  if (has(8) && a.link > 0 && a.light > 0 && a.link < LINK - LATE) return 8
  return a.link > 0 ? a.light % 5 : 0
}

/** Moves of the first four weapons that go on in the air, close a ground string or answer a wall kick. */
function classic(S: S, a: Post, slot: number): string {
  const { P } = S
  if (!a.kit || a.q!.k !== 1 || familyOf(S.R.weapon) > 3) return ''
  if (P.sup !== null) return slot === 16 && !P.slide && a.link > 0 && a.light > 1 ? 'end' : ''
  if (P.kickT > 0 && !P.dash && a.mt === 0 && (slot === 14 || slot === 15)) return 'wall'
  if (slot !== 14 || a.link <= 0) return ''
  const last = P.atk?.landed ? S.C.moves[P.atk.key]!.id : P.chain?.id
  return last === 'air' ? 'turn' : last === 'turn' ? 'drop' : ''
}

/** Moves a swing on once its blow has landed. A buffered press never waits for more than its own window. */
function ready(S: S): boolean {
  const { P, C } = S
  const at = P.atk
  if (!at) return true
  const m = C.moves[at.key]!
  if (m.id === 'super') return false
  const a = S.R.af!.ub!
  if (at.t >= 2 && (a.counter > 0 || P.counterT > 0) && !['counter', 'u17', 'u18'].includes(m.id)) return true
  if (at.impact && at.landed && m.pulses === 1 && at.t >= at.impact.at + 9) return true
  return at.landed && at.t >= m.windup + m.active
}

function swing(S: S, I: Intent, a: Post, k: Vault, slot: number, verb = '') {
  const { P } = S
  const w: string = S.R.weapon
  const key = verb ? `${w}.${verb}` : keyOf(w, slot)
  if (verb) slot = slotOfKey(key)
  const chained = a.link > 0 || !!P.atk?.landed
  if (slot === 20 && P.hook) detach(S)
  const toward = slot === 17 && P.parryX ? sign(P.parryX - P.x) : 0
  // The base picker reads these two, so a press of any kind aims the same way.
  P.ab = Math.max(1, P.ab)
  P.abx = a.q?.x ?? I.ix
  P.aby = a.q?.y ?? I.iy
  open(S, key, I, chained)
  const at = P.atk!
  aimLash(S, a.q?.k === 1)
  if (verb === 'wall' && P.kickDir) at.ax = at.face = P.face = P.kickDir as 1 | -1
  if (toward && at.ax) at.ax = at.face = P.face = toward
  if (P.dash && slot === 15 && at.ax) at.ax = at.face = P.face = P.dash.dir as 1 | -1
  const m = S.C.moves[key]!
  if (a.boost > 0 || wearing(S, 7)) at.t = Math.min(m.windup - 1, at.t + Math.floor(m.windup * 0.3))
  a.slot = slot
  a.q = null
  a.hold = Math.min(a.hold, 1)
  if (slot < 5) a.light = slot + 1
  else if (slot < 8) a.heavy = slot - 4
  else if (slot === 8) a.light = 0
  if (slot === 17 || slot === 18) {
    a.counter = P.counterT = 0
    a.kind = 0
  }
  if (slot === 15 && !P.dash) P.vx = P.face * Math.max(Math.abs(P.vx), 12)
  if (slot === 16 && !P.slide && !at.lash && !S.C.feel?.impact) P.vx = P.face * Math.max(Math.abs(P.vx), 10)
  if (slot === 13 || slot === 12) P.climb = 0
  tell(S, `slot:${slot}`, P.x, P.y, familyOf(w))
}

/** Trades both weapons. In the middle of a string the trade itself becomes a technique of the pair. */
function trade(S: S, I: Intent, a: Post, k: Vault): boolean {
  const { P, R } = S
  const s = R.af!.s
  if (!s.reserve || !S.C.weapons[s.reserve as WeaponId]) return false
  const at = P.atk
  const linked = a.link > 0 || !!at?.landed
  if (at) {
    const m = S.C.moves[at.key]!
    if (!at.landed || m.id === 'super' || at.t < m.windup + m.active) return false
  }
  const from = familyOf(R.weapon)
  if (!swap(s, true)) return false
  R.weapon = s.primary as WeaponId
  Object.assign(P, { atk: null, chain: null, counterT: 0, charge: 0, charged: 0 })
  say(S, `swap.${R.weapon}`, P.x, P.y, linked ? 1 : 0)
  if (!linked) return true
  const to = familyOf(R.weapon)
  a.pair = [from, to]
  a.q = { k: 1, until: R.act + 2, x: I.ix, y: 0 }
  swing(S, I, a, k, P.sup === null ? 14 : 15)
  tell(S, `pair:${Math.min(from, to)}-${Math.max(from, to)}`, P.x, P.y)
  return true
}

/** Reads presses and starts swings. Runs before every older picker and leaves nothing for them to pick. */
export function pick(S: S, I: Intent): void {
  const { P, R } = S
  const { k, a } = on(S)!
  const f = R.af!
  const press = (b: number) => (I.pressed & b) !== 0
  const chord = press(BIT.strike) && (press(BIT.dash) || (!!P.dash && P.dash.t <= 3))
  if (press(BIT.strike) && !chord) a.q = { k: 1, until: R.act + 18, x: I.ix, y: I.iy }
  if (press(BIT.heavy)) {
    a.q = { k: 2, until: R.act + 18, x: I.ix, y: I.iy }
    a.hold = 1
  } else if (I.held & BIT.heavy && a.hold > 0) {
    a.hold = Math.min(180, a.hold + 1)
    if ((CHARGES as readonly number[]).includes(a.hold)) tell(S, 'charge', P.x, P.y, CHARGES.indexOf(a.hold as 30) + 1)
  } else if (a.hold > 0) {
    const top = rankOf(k, R.weapon) >= 2 || practice(S) ? 2 : rankOf(k, R.weapon) >= 1 ? 1 : 0
    const lv = CHARGES.filter((n) => a.hold >= n).length - 1
    if (lv >= 0) a.charge = 1 + Math.min(lv, top)
    a.hold = 0
  }
  if (press(BIT.art)) a.q = { k: 3, until: R.act + 18, x: I.ix, y: I.iy }
  if (a.q && a.q.until < R.act) a.q = null
  // Grapple and attack together are the skill of the later eight, whichever of the two came a moment earlier.
  if (a.kit && isExtra(R.weapon) && I.held & BIT.hook && I.held & BIT.strike && !P.hook && !a.rope && !f.ammo) {
    const late = press(BIT.hook) && !!P.atk && P.atk.t <= 4 && !P.atk.landed && a.slot >= 0 && a.slot < 24
    if (late) P.atk = null
    if (late || press(BIT.strike)) {
      a.q = { k: 3, until: R.act + 18, x: I.ix, y: I.iy }
      f.hookQ = 0
      I.pressed &= ~BIT.hook
    }
  }
  // Holding the ordinary attack still readies the classic charge.
  if (P.charged > 0 && !a.q && P.sup !== null) {
    a.charge = Math.max(a.charge, 1)
    P.charged = 0
  }
  if (f.guard || f.whiff > 0 || f.exec || f.reel || P.sup2 || P.ledge || P.stun > 0 || a.judge) return
  if (S.geo.room.role === 'sanctuary' && a.q?.k === 3) a.q = null
  if (press(bits.swap) || f.swapQ > 0) {
    f.swapQ = press(bits.swap) ? 10 : f.swapQ - 1
    I.pressed &= ~bits.swap
    if (trade(S, I, a, k)) {
      f.swapQ = 0
      return
    }
  }
  if (a.charge > 0 && !a.q && ready(S) && P.sup !== null) {
    a.q = { k: 2, until: R.act + 2, x: I.ix, y: 0 }
    swing(S, I, a, k, 8 + a.charge)
    a.charge = 0
    return
  }
  if (!a.q || !ready(S)) return
  const slot = choose(S, a, k)
  if (slot === 24) {
    const extra = isExtra(R.weapon)
    const cost = extra ? 25 : ART_SOUL
    if (R.soul < cost && !(extra && f.free) && a.boost <= 0) {
      a.q = null
      tell(S, 'dry')
      return
    }
    if (a.boost > 0 && !extra) void 0
    else if (extra && f.free) f.free = false
    else R.soul = Math.max(0, R.soul - cost)
  }
  swing(S, I, a, k, slot, classic(S, a, slot))
}

/** Relic Supers, form finishers, powers and Overdrive. Returns true when an ultimate has begun. */
export function great(S: S, I: Intent): boolean {
  const { P, R } = S
  const { k, a } = on(S)!
  const press = (b: number) => (I.pressed & b) !== 0
  if (a.judge || P.stun > 0 || P.sup2 || P.ledge || S.geo.room.role === 'sanctuary') return false
  if (R.boss && ['intro', 'phase', 'dead'].includes(R.boss.mode)) return false
  if (press(BIT.super) && isRelic(R.weapon)) {
    I.pressed &= ~BIT.super
    if (R.soul < 100) tell(S, 'dry')
    else {
      R.soul -= 100
      beginJudge(S, kitOf(R.weapon).ultimate, unit(S) * 3.6)
      return true
    }
  }
  if (press(BIT.finish)) {
    const f = formOf(S)
    if (f < 0) tell(S, 'finish.none')
    else if (R.soul < finishCost(k)) tell(S, 'dry')
    else {
      R.soul -= finishCost(k)
      beginJudge(S, forms[f]!.finish, 60 * S.st.dmg, f)
      return true
    }
  }
  if (press(BIT.overdrive)) {
    if (a.boost > 0) void 0
    else if (R.soul < BOOST_SOUL) tell(S, 'dry')
    else {
      R.soul -= BOOST_SOUL
      a.boost = BOOST
      tell(S, 'overdrive')
    }
  }
  if (press(BIT.power)) {
    const i = k.cast
    if (i < 0 || !k.power.includes(i)) tell(S, 'power.none')
    else if (R.soul < powerCost(k) || R.act < a.powerAt) tell(S, 'dry')
    else {
      R.soul -= powerCost(k)
      a.powerAt = R.act + 90
      art(S, POWER_ARTS[i]!, 20 * S.st.dmg)
      tell(S, `power:${i}`)
    }
  }
  return false
}

/** Special parts of a swing. Damage volumes stay with the ordinary stepper. */
export function during(S: S, at: Atk, m: Move) {
  const { a } = on(S)!
  const { P, R } = S
  if (at.t !== m.windup || at.hits.includes('kit')) return
  at.hits.push('kit')
  const w = m.weapon as string
  const slot = a.slot
  const dmg = moveDamage(S, m, false)
  if (!at.lash)
    effect(S, 'arc', P.x, P.y, 16, S.C.feel ? m.reach / S.C.feel.wide : m.reach, { a: w, vx: at.ax, vy: at.ay, dmg: 0 })
  if (a.pair) {
    const q = pairing(...a.pair)
    a.pair = null
    if (q) {
      art(S, q.first, dmg * 0.6)
      effect(S, 'pair', P.x, P.y, q.delay, 1, { a: q.last, dmg: dmg * 0.75 })
      at.hits.push(`pair:${q.id}`)
    }
  } else if (slot === 24 && !isExtra(w)) art(S, kitOf(w).kit, dmg * 0.75)
  else if ([4, 7, 11].includes(slot) && !(isExtra(w) && slot === 4 && m.id === 'open')) art(S, kitOf(w).kit, dmg * 0.4)
  // Three families throw a part of every blow.
  if (['midas', 'grimoire', 'razor'].includes(w) && slot >= 0 && slot < 13 && m.id !== 'skill')
    effect(S, 'bolt', P.x + P.face * 0.8, P.y, 90, 0.4, { a: w === 'midas' ? 'coin' : w === 'razor' ? 'razor' : 'spell', vx: P.face * 18, dmg: dmg * 0.35 }) // prettier-ignore
  // The third cut of the scythe turns shots around it, the fourth leaves an echo.
  if (w === 'scythe' && slot === 2) {
    const back = R.shots.filter((q) => q.wait <= 0 && q.soft && Math.hypot(q.x - P.x, q.y - P.y) < 3.4)
    if (back.length) {
      R.shots = R.shots.filter((q) => !back.includes(q))
      for (const q of back) effect(S, 'bolt', q.x, q.y, 120, 0.4, { a: 'spell', vx: -q.vx, vy: -q.vy, dmg: 14 })
      tell(S, 'turned', P.x, P.y, back.length)
    }
  }
  if (w === 'scythe' && slot === 3) effect(S, 'echo', P.x + 1.6 * P.face, P.y, 24, 1.8, { dmg: dmg * 0.5 })
  if (wearing(S, 3) && a.copy) art(S, a.copy, dmg * 0.3)
  for (const q of a.fx)
    if (q.k === 'double')
      effect(S, 'echo', q.x + P.face * 1.4, q.y, q.a === 'mirror' ? 22 : 6, 1.8, { dmg: dmg * 0.45 })
}

/** Consequences of a landed blow that belong to its slot. */
export function landed(S: S, f: Foe | 'boss', m: Move, first: boolean) {
  const { k, a } = on(S)!
  const { P, R } = S
  if (!first) return
  const w = m.weapon as string
  const at = P.atk!
  const slot = a.slot
  a.link = LINK
  a.n++
  const count = !practice(S)
  if (slot >= 0 && !at.hits.includes('used')) {
    at.hits.push('used')
    if (count) {
      const was = rankOf(k, w)
      const bit = 2 ** slot
      if (!(Math.floor((k.used[w] ?? 0) / bit) % 2)) k.used[w] = (k.used[w] ?? 0) + bit
      k.hits[w] = (k.hits[w] ?? 0) + 1
      if (rankOf(k, w) > was) tell(S, `rank:${w}`, P.x, P.y, rankOf(k, w))
      const id = at.hits.find((h) => h.startsWith('pair:'))?.slice(5)
      if (id && put(k.pairs, id, 300)) tell(S, `pair.new:${id}`)
    }
    if (formOf(S) >= 0 && formOf(S) < 7 && ++a.row % 3 === 0 && count) {
      const i = formOf(S)
      if (k.master[i]! < 99 && ++k.master[i]! === 3) tell(S, `mastered:${i}`)
    }
  }
  if (SLOTS[slot] && slot >= 5 && slot !== 13) R.freeze = Math.max(R.freeze, S.C.weapons[R.weapon].freeze + (slot === 7 || slot === 11 ? 4 : 2))
  if (f === 'boss') return
  if (put(k.met, speciesOf(f.kind) >= 0 ? speciesOf(f.kind) : 999, 120) && speciesOf(f.kind) < 0) k.met = k.met.filter((n) => n !== 999)
  if (f.hp <= 0) return
  const dmg = moveDamage(S, m, false)
  const e = enemyOf(f.kind)
  if (e && e.weak === familyOf(w)) {
    hitFoe(S, f, Math.max(1, Math.round(dmg * 0.35)), { soul: 0, reso: false })
    tell(S, 'weak', f.x, f.y)
  }
  sharePain(S, a, f, dmg)
  const light = foeSize(f.kind)[0] < 2.2 && f.kind !== 'sentinel'
  if (f.hp <= 0) return
  if (slot === 12 && light) {
    f.vy = S.geo.g * 13
    f.lofted = true
  }
  if (slot === 14 && light && f.lofted) f.vy = S.geo.g * 6.5
  if (slot === 23 && light) a.drops[f.id] = R.act + 90
  if (slot === 22 && light) {
    f.vx = P.face * 19
    a.splat[f.id] = R.act + 70
    f.mode = 'stagger'
    f.t = Math.max(f.t, 40)
  }
  if ([7, 11].includes(slot)) stun(S, a, f, 44)
  if (wearing(S, 5) && a.n % 12 === 0 && R.hp < S.st.maxHp) R.hp++
} // prettier-ignore

/** Blows that end at a wall or on the floor. */
export function aftermath(S: S) {
  const { a } = on(S)!
  const { R } = S
  const dmg = unit(S)
  for (const id of Object.keys(a.splat)) {
    const f = R.foes.find((x) => x.id === id)
    if (!f || R.act > a.splat[id]!) {
      delete a.splat[id]
      continue
    }
    const [w] = foeSize(f.kind)
    if (f.x - w / 2 > f.x0 + 0.06 && f.x + w / 2 < f.x1 - 0.06) continue
    delete a.splat[id]
    tell(S, 'slammed', f.x, f.y)
    zap(S, () => true, Math.max(1, Math.round(dmg * 0.7)), [], { quiet: true, only: id })
    stun(S, a, f, 60)
  }
  for (const id of Object.keys(a.drops)) {
    const f = R.foes.find((x) => x.id === id)
    if (!f || R.act > a.drops[id]!) {
      delete a.drops[id]
      continue
    }
    if (f.vy !== 0 || Math.abs(f.y - f.sy) > foeSize(f.kind)[1] / 2 + 0.05) continue
    delete a.drops[id]
    f.vy = S.geo.g * 11
    f.lofted = true
    f.mode = 'stagger'
    f.t = Math.max(f.t, 40)
    tell(S, 'bounced', f.x, f.y)
  }
}

/** Counters that run down, and the end of a string. */
export function clockwork(S: S) {
  const { a, k } = on(S)!
  const { R } = S
  for (const n of ['link', 'counter', 'boost', 'parry', 'slow', 'cd', 'calm'] as const) if (a[n] > 0) a[n]--
  if (a.link === 0 && !S.P.atk) {
    a.light = a.heavy = a.n = 0
    if (!R.af!.s.active) a.row = 0
  }
  if (!S.P.atk) a.slot = -1
  if (R.act % 600 === 0)
    for (const m of [a.stuns, a.marks, a.binds]) for (const id of Object.keys(m)) if (m[id]! < R.act) delete m[id]
  for (const e of S.ev) {
    if (e.kind === 'parry') {
      a.counter = 66
      a.kind = 1
    } else if (e.kind === 'af' && e.id === 'perfect') {
      a.counter = 66
      a.kind = 2
    } else if (e.kind === 'hurt') {
      a.link = a.n = a.row = 0
      a.hold = a.charge = 0
      a.pair = null
    }
  }
  void k
}

/** The eighth form carries a softened part of all seven others. */
export function unboundForm(S: S, I: Intent): boolean {
  const { R, G } = S
  const { k } = on(S)!
  const s = R.af!.s
  if (G.af!.form !== 'unbound' || !(I.pressed & bits.transform) || S.geo.room.role === 'sanctuary') return false
  I.pressed &= ~bits.transform
  if (!formReady(k) || s.active || s.charge < 100 || s.clock < s.readyAt) {
    say(S, 'form.fail', S.P.x, S.P.y, s.charge)
    return true
  }
  Object.assign(s, {
    charge: 0,
    stance: '',
    active: 'unbound',
    until: s.clock + 720,
    readyAt: s.clock + 1920,
    kills: 0,
  })
  say(S, 'form.unbound')
  return true
}
export const pairKits = (i: number, j: number) => pairing(i, j)
export const powerName = (i: number) => bosses[i]?.spell ?? ''
export { hostile, modifiers, node, push, addSoul }
