import { bossBox } from '../sim/boss.ts'
import { BIT } from '../input/frame.ts'
import { reachAt } from '../afterfall/bosses.ts'
import { FLYING, foeBox } from '../sim/foes.ts'
import { body, box, clamp, DT, emit, grow, hitBall, hitBox, HX, HY, sign, type S, type Sup } from '../sim/kit.ts'
import { detach, rise, type Intent } from '../sim/player.ts'
import { bilePhase, flamePhase, replayAt, replayPhase } from '../sim/rooms.ts'
import type { MoveInput } from './kit/world.ts'
import { active, HEAVY, tell } from './state.ts'
import { slopeOf, waterOf } from './terrain.ts'
import type { Live } from './types.ts'

export const LEISURE = BIT.leisure
/** Notes that a swing keeps about itself. Everything else in its list was struck. */
const NOTES = new Set(['seen', 'far', 'deep', 'toll'])
const skimKey = (S: S) => `${S.R.ord}:skim`
export const onSkim = (S: S) => S.P.sup === skimKey(S)
const heavy = (S: S, id: string) => HEAVY.has(S.R.weapon) || ['finish', 'end', 'charge'].includes(id)

/** A live danger that the body overlaps right now. */
export function inDanger(S: S): boolean {
  const { R, P } = S
  const b = body(P)
  for (const { g, s } of S.near)
    for (const h of g.hazards) {
      if (h.kind === 'bile' && bilePhase(s.t) === 'live') {
        if (hitBox(b, { x0: h.x - h.w / 2, x1: h.x + h.w / 2, y0: h.y, y1: h.y + 0.6 })) return true
      } else if (h.kind === 'flame' && flamePhase(s.t) === 'live') {
        if (hitBox(b, box(h.x, h.y, h.w, h.h))) return true
      } else if (h.kind === 'replay' && s.ord === R.ord && replayPhase(s.t) === 'live') {
        const at = replayAt(s, s.t)
        if (at && hitBox(b, box(at[0], at[1], 1.06, 1.06))) return true
      }
    }
  if (R.shots.some((q) => q.wait <= 0 && q.dmg > 0 && hitBall(b, q.x, q.y, Math.max(q.w, q.h) / 2))) return true
  for (const f of R.foes) if (f.mode === 'act' && hitBox(b, foeBox(S, f))) return true
  const h = R.af?.hb
  if (h && R.boss && h.mode === 'act') return reachAt(R.boss, h, h.t).some((q) => hitBox(b, q))
  return !!R.boss && R.boss.mode === 'act' && hitBox(b, bossBox(R.boss))
}

/** Ticks since the rope passed its lowest point. Negative while it is still on its way there. */
function fromBottom(S: S): number | undefined {
  const { P } = S
  const h = P.hook
  if (!h?.swing) return undefined
  const dx = P.x - h.x
  const down = (h.y - P.y) * P.g
  const a = Math.atan2(dx, down)
  const r = Math.max(0.5, h.r)
  // Speed along the arc, positive toward growing angle.
  const v = P.vx * Math.cos(a) + P.vy * P.g * Math.sin(a)
  if (Math.abs(v) < 0.5) return undefined
  return Math.round((a * r) / (v * DT))
}

/** What the kit's rules read this tick. Asking twice gives the same answer and changes nothing. */
export function motion(S: S, I: Intent): MoveInput {
  const w = active(S)
  const { P, R } = S
  if (!w) return {}
  const { a, k } = w
  const q: MoveInput = { ground: P.sup !== null && !onSkim(S) && a.gt > 2 && !P.slide }
  if (!k.moves || P.ledge || P.cur || P.sup2 || R.af!.exec || R.af!.reel) return q
  const c = S.C.catalog.controller
  const dash = P.db === c.dashBuffer
  const jump = P.jb === c.jumpBuffer
  const u = rise(P)
  const air = P.sup === null
  if (a.skipAt >= R.act - 2) q.bell = true
  if (air && !P.hook && dash && I.dn && u <= -12) q.fall = -u
  if (P.hook?.swing && (!(I.held & BIT.hook) || I.pressed & BIT.hook || jump)) {
    const n = fromBottom(S)
    if (n !== undefined) q.release = n
  }
  if (air && P.dash && P.dash.t <= 5 && inDanger(S)) q.hazard = true
  if (air && P.atk) {
    const m = S.C.moves[P.atk.key]!
    const lim = S.half - HX
    const on = P.atk.t >= m.windup + Math.min(2, m.active) && P.atk.t < m.windup + m.active
    // The blade has to be out for two ticks and to have found nobody. One swing launches once.
    if (on && P.atk.ax && P.atk.hits.every((id) => NOTES.has(id)) && heavy(S, m.id))
      if (lim - P.x * P.atk.ax <= m.reach) q.wall = true
  }
  if (jump && I.ix * P.face > 0.2) {
    const feet = P.y - P.g * HY
    for (const f of R.foes) {
      const b = foeBox(S, f)
      const top = P.g > 0 ? b.y1 : b.y0
      const over = (feet - top) * P.g
      if (f.hp > 0 && over > -0.4 && over < 0.25 && P.x + HX > b.x0 && P.x - HX < b.x1) q.vault = true
    }
  }
  if (meets(S, I)) q.slope = true
  const y = waterOf(S.geo)
  if (y && P.g > 0 && u <= 0.01 && P.x > y.x0 && P.x < y.x1 && !P.dash && !P.hook) {
    const deep = y.y - (P.y - HY)
    if (Math.abs(deep) <= 0.2 || (deep > 0 && y.y - (P.py - HY) <= 0)) q.water = true
  }
  if (dash && R.act - a.flipAt <= 6) q.flip = true
  if (a.due) q.chain = true
  return q
}

function meets(S: S, I: Intent): boolean {
  const { P } = S
  const s = slopeOf(S.geo)
  if (!s || P.sup !== null || P.hook || P.dash || P.g < 0 || P.vy > -5) return false
  const plunge = I.dn || P.atk?.key.endsWith('.pogo')
  const dir = sign(s.x1 - s.x0)
  if (!plunge || P.vx * dir < 1) return false
  const k = (P.x - s.x0) / (s.x1 - s.x0)
  if (k < -0.02 || k > 0.9) return false
  const y = s.y0 + (s.y1 - s.y0) * k
  const feet = P.y - HY
  const next = feet + P.vy * DT
  if (feet < y - 0.4 || next > y + 0.35) return false
  const angle = (x: number, v: number) => Math.atan2(-v, x * dir)
  return Math.abs(angle(P.vx, P.vy) - angle(s.x1 - s.x0, s.y1 - s.y0)) <= Math.PI / 6
}

/** Holds a banked fall until the courier may really use it. */
export function holdBank(S: S, I: Intent, a: Live, q: MoveInput) {
  if (!a.travel.bank || S.R.act < a.travel.ready) return
  const { P } = S
  const busy = q.fall !== undefined || q.release !== undefined || q.bell || q.slope || q.hazard || q.wall || q.vault
  const free = Math.abs(I.ix) > 0.2 && !P.dash && !P.hook && !P.slide && !P.atk && P.wallLock === 0
  if (busy || q.flip || q.chain || (q.water && Math.abs(P.vx) >= 12)) return
  if (!free) a.travel.ready = S.R.act + 1
  else P.face = sign(I.ix)
}

/** Consequences of a confirmed move that the host owns: support, buffers and protected speed. */
export function follow(S: S, a: Live, key: string) {
  const { P, R } = S
  const lift = () => {
    P.sup = null
    P.grace = 0
    P.cut = false
    P.glide = 0
    P.fast = 0
    P.climb = 0
    P.slide = null
    P.small = false
  }
  switch (key) {
    case 'bank':
      P.db = 0
      return
    case 'skip':
      a.skipAt = -99
      lift()
      break
    case 'recoil':
      P.atk?.hits.push('wall')
      lift()
      P.wallLock = 10
      break
    case 'vault':
      lift()
      P.jb = 0
      P.contact = Math.max(P.contact, 14)
      P.wallLock = 6
      break
    case 'sling':
      lift()
      P.db = 0
      P.wallLock = 6
      if (P.dash) P.dash = null
      break
    case 'surf': {
      const s = slopeOf(S.geo)!
      a.surf = { ...s }
      P.face = sign(s.x1 - s.x0)
      P.atk = null
      lift()
      break
    }
    case 'skim': {
      const y = waterOf(S.geo)!
      if (!a.skim) emit(S, 'af', 'living.skim', P.x, y.y)
      a.skim = { y: y.y, air: P.air }
      P.y = y.y + HY
      P.vy = 0
      P.sup = skimKey(S)
      P.mat = 'ice'
      P.grace = 0
      if (!S.sups.some((q) => q.key === P.sup)) S.sups.push(skimSup(S, y.y))
      return
    }
    case 'chain':
      // A link only counts. It must not hold up the move that follows.
      a.travel.ready = R.act
      a.due = false
      return
  }
  if (Math.abs(P.vx) > 14) a.carry = Math.abs(P.vx)
  S.vmax = Math.max(14, a.carry)
}
const skimSup = (S: S, y: number): Sup => ({
  key: skimKey(S), y, x0: S.P.x - 1.2, x1: S.P.x + 1.2, mat: 'ice', ord: S.R.ord, i: 330,
}) // prettier-ignore
export function skimSups(S: S, out: Sup[]) {
  const a = S.R.af?.lw
  if (a?.skim) out.push(skimSup(S, a.skim.y))
}
/** The surface lets go of a courier who brakes, turns away or used it up. */
export function endSkim(S: S, a: Live) {
  if (!a.skim) return
  if (onSkim(S)) {
    S.P.sup = null
    S.P.grace = Math.max(S.P.grace, 8)
    S.P.air = a.skim.air
  }
  a.skim = null
}

/** Slides down a marked slope. Returns true while it owns the courier. */
export function surf(S: S, I: Intent, a: Live): boolean {
  const s = a.surf
  if (!s) return false
  const { P } = S
  const dir = sign(s.x1 - s.x0)
  const l = Math.hypot(s.x1 - s.x0, s.y1 - s.y0)
  if (P.stun > 0 || P.hook || P.sup2) {
    a.surf = null
    return false
  }
  const jump = P.jb > 0
  P.x += ((s.x1 - s.x0) / l) * 16 * DT
  const k = (P.x - s.x0) / (s.x1 - s.x0)
  P.y = s.y0 + (s.y1 - s.y0) * k + HY
  P.vx = dir * 16
  P.vy = 0
  P.face = dir
  P.sup = null
  a.carry = 16
  if (jump || k >= 1 || I.pressed & BIT.dash) {
    a.surf = null
    P.vy = jump ? S.C.catalog.controller.jump : 0
    P.jb = 0
    P.grace = jump ? 0 : 6
    P.cut = jump
    tell(S, 'surf.end')
    // A dash out of the slope belongs to the ordinary rules.
    return !(I.pressed & BIT.dash)
  }
  return true
}

/** Wall kicks keep outward speed and turn a part of a fast fall into height. */
export function wallJump(S: S, before: { vx: number; u: number }) {
  if (!S.ev.some((e) => e.kind === 'jump' && e.id === 'wall')) return
  const { P } = S
  const c = S.C.catalog.controller
  const dir = sign(P.vx)
  P.vx = dir * Math.max(c.wallKickX, Math.min(16, before.vx * dir))
  P.vy += P.g * Math.min(3, 0.2 * Math.max(0, -before.u - c.wallMax))
  if (Math.abs(P.vx) > 14) S.R.af!.lw!.carry = Math.abs(P.vx)
}

/** Counters and links that later ticks read. Runs once at the end of a tick. */
export function settleMotion(S: S, a: Live) {
  const { P, R } = S
  const dry = P.sup !== null && !onSkim(S)
  a.gt = dry && !P.slide ? a.gt + 1 : 0
  if (a.skim && !onSkim(S)) a.skim = null
  a.carry = dry || P.stun > 0 ? 0 : Math.min(a.carry, Math.abs(P.vx))
  if (a.carry <= 14) a.carry = 0
  if (dry) a.dropY = P.y * P.g
  a.dropY = Math.max(a.dropY, P.y * P.g)
  let kind = ''
  for (const e of S.ev) {
    if (e.kind === 'hook' && e.id !== 'release') kind = 'hook'
    else if (e.kind === 'af' && e.id === 'reel') kind = 'hook'
    else if (e.kind === 'hit' && e.n > 0) kind = 'hit'
    else if ((e.kind === 'move' && e.id === 'rail') || (e.kind === 'af' && e.id === 'living.surf')) kind = 'slide'
  }
  if (!kind && P.sup === null && !P.hook && rise(P) < -6) kind = 'fall'
  if (a.gt > 2) {
    a.link = ''
    a.due = false
  } else if (kind && kind !== a.link) {
    a.link = kind
    a.due = true
  }
  void R
}
/** A hit, a warp or another room empties everything that was saved up. */
export function resetMotion(a: Live) {
  a.travel.bank = 0
  a.travel.links = 0
  a.carry = 0
  a.skim = null
  a.surf = null
  a.link = ''
  a.due = false
  a.skipAt = -99
  a.flipAt = -99
}
export { clamp, detach, FLYING, grow }
