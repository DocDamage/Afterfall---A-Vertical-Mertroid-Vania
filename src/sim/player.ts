import { BIT } from '../input/frame.ts'
import type { Player } from './types.ts'
import {
  ceiling, clamp, DT, emit, EPS, HX, HY, isFirm, isIce, sign, toward, WALL, type S, type Sup,
} from './kit.ts' // prettier-ignore
import { trySuper, tryStrike } from './combat.ts'

/** Moves that count toward the two connected ground swings before the ender. */
export const GROUND = new Set(['open', 'return', 'finish', 'sweep', 'rush', 'counter', 'charge'])

export function newPlayer(x: number, y: number): Player {
  return {
    x, y, px: x, py: y, vx: 0, vy: 0, face: 1, g: 1, sup: null, mat: 'stone', grace: 0, jb: 0, db: 0, ab: 0, abx: 0, aby: 0,
    cut: false, dash: null, dashCd: 0, air: 1, hook: null, hookCd: 0, hookT: 0, wallLock: 0, kickT: 0, kickDir: 0, climb: 0,
    climbed: false, ledge: null, regrab: 0, turned: false, turnT: 0, oppT: 0, slide: null, small: false, rollWant: 0,
    glide: 0, glideCd: 0, fast: 0, fastOut: 0, drop: null, dropT: 0, inv: 0, stun: 0, contact: 0, dodge: 0, atk: null,
    chain: null, parryT: 0, parryAt: 0, counterT: 0, charge: 0, charged: 0, holds: 0, hover: 0, pend: 0, parryX: 0,
    sup2: null, suture: false, needle: 0, needleHit: null, spur: false, draft: 0, cur: false, ice: false, landV: 0,
    landT: 0, parryPose: 0, ringT: 0,
  } // prettier-ignore
}

/** Clears motion, holds and actions at a scripted placement. Cooldowns persist. */
export function place(P: Player, x: number, y: number, g: 1 | -1) {
  Object.assign(P, {
    x, y, px: x, py: y, vx: 0, vy: 0, g, sup: null, grace: 0, jb: 0, db: 0, ab: 0, cut: false, dash: null, hook: null, wallLock: 0,
    kickT: 0, climb: 0, climbed: false, ledge: null, slide: null, small: false, rollWant: 0, glide: 0, fast: 0, drop: null, dropT: 0,
    atk: null, chain: null, parryT: 0, charge: 0, charged: 0, hover: 0, sup2: null, cur: false, stun: 0, pend: 0, dodge: 0,
  }) // prettier-ignore
}

export interface Intent {
  ix: number
  iy: number
  /** Aim toward gravity. */
  dn: boolean
  /** Aim against gravity. */
  up: boolean
  held: number
  pressed: number
}
export function intent(S: S): Intent {
  const { P, fr } = S
  const ix = clamp(fr.x / 127, -1, 1)
  const iy = clamp(fr.y / 127, -1, 1)
  const pressed = fr.pressed | P.pend
  return { ix, iy, dn: iy * P.g < -0.45, up: iy * P.g > 0.45, held: fr.held, pressed }
}

const DEC = [
  'dashCd', 'hookCd', 'hookT', 'kickT', 'regrab', 'inv', 'stun', 'contact', 'counterT', 'parryT', 'turnT', 'glideCd', 'wallLock',
  'oppT', 'hover', 'needle', 'draft', 'landT', 'parryPose', 'ringT', 'dodge', 'charged', 'grace', 'jb', 'db', 'ab',
] as const // prettier-ignore

/** Runs at the end of a tick, so a value set to n is usable on n ticks including the entry tick. */
export function decay(P: Player) {
  for (const k of DEC) if (P[k] > 0) P[k]--
  if (P.dropT > 0 && --P.dropT === 0) P.drop = null
  if (P.chain && --P.chain.until <= 0) P.chain = null
}

export function touching(S: S): number {
  const lim = S.half - HX
  return S.P.x <= -lim + EPS ? -1 : S.P.x >= lim - EPS ? 1 : 0
}

function supportAt(S: S): Sup | null {
  const { P } = S
  const feet = P.y - P.g * HY
  let best: Sup | null = null
  let ov = 0
  for (const p of S.sups) {
    if (Math.abs(p.y - feet) > 1e-3 || p.key === P.drop) continue
    const o = Math.min(p.x1, P.x + HX) - Math.max(p.x0, P.x - HX)
    if (o > EPS && o > ov + EPS) {
      ov = o
      best = p
    }
  }
  return best
}

export function control(S: S) {
  const { P, C, st } = S
  const c = C.catalog.controller
  const I = intent(S)
  P.pend = 0
  if (
    P.atk?.lash?.links &&
    I.pressed & (BIT.strike | BIT.dash | BIT.hook | BIT.parry | BIT.swap | BIT.heavy | BIT.art | BIT.super | BIT.travel)
  ) {
    endAtk(P)
    P.parryAt = S.R.act + 12
  }
  if (I.pressed & BIT.jump) P.jb = c.jumpBuffer
  if (I.pressed & BIT.dash) P.db = c.dashBuffer
  if (I.pressed & BIT.strike) {
    P.ab = C.feel?.impact ? 20 : 12
    P.abx = I.ix
    P.aby = I.iy
    P.charge = C.feel?.impact && S.R.weapon === 'whip' ? 0 : 1
  } else if (I.held & BIT.strike && P.charge > 0) {
    if (P.charge < 54 && ++P.charge === 54) emit(S, 'soul', 'charge')
  } else if (P.charge > 0) {
    if (P.charge >= 54) P.charged = 180
    P.charge = 0
  }
  // A fresh opposite-direction edge arms the air turn.
  const dirPress = (I.pressed & BIT.right ? 1 : 0) - (I.pressed & BIT.left ? 1 : 0)
  if (dirPress && dirPress === -P.face) P.oppT = 10

  const s = P.g
  P.px = P.x
  P.py = P.y

  if (P.sup !== null) {
    const now = supportAt(S)
    if (now) {
      P.mat = now.mat
      P.sup = now.key
    } else leave(S, st.graceTicks)
  }

  if (C.feel?.impact && !P.slide) {
    P.small = !!P.sup && I.dn && !P.dash && !P.stun && !P.ledge && !P.jb
    if (
      I.pressed & BIT.stride &&
      !S.R.af?.s.active &&
      !P.stun &&
      !P.ledge &&
      !P.hook &&
      !P.dash &&
      !P.slide &&
      !P.sup2 &&
      P.dashCd <= 0 &&
      canCancel(S) &&
      (P.sup !== null || P.air > 0)
    ) {
      I.pressed &= ~BIT.stride
      const face = P.face
      startDash(S, { ...I, ix: -face }, P.sup === null)
      P.dash!.back = true
      P.face = face
      P.small = false
      P.dashCd = Math.min(P.dashCd, 35)
    }
  }
  if (P.stun > 0) {
    physics(S, { ...I, ix: 0, dn: false, up: false, held: 0 }, true)
    return
  }
  if (P.sup2) return
  if (C.x?.control(S, I)) return
  if (I.pressed & BIT.super && trySuper(S)) return

  if (P.ledge) {
    ledge(S, I)
    return
  }
  tryDash(S, I)
  if (I.pressed & BIT.hook) tryHook(S, I)
  if (P.jb > 0) tryJump(S, I)
  if (P.ab > 0 || P.charged > 0) tryStrike(S, I)

  if (P.hook) return rope(S, I)
  if (P.dash) return dashing(S)
  if (P.slide) return sliding(S, I)
  if (P.cur || enterCurrent(S, I)) return current(S, I)
  if (!P.atk || P.sup === null) {
    if (Math.abs(I.ix) > 0.2 && P.wallLock === 0 && !P.atk) P.face = sign(I.ix)
  }
  const held = P.atk?.lash?.links && !!(I.held & BIT.strike)
  physics(S, held ? { ...I, ix: P.sup !== null ? 0 : I.ix * 0.4, dn: false, up: false } : I, false)
  void s
}

export function leave(S: S, grace: number) {
  const { P } = S
  P.sup = null
  P.grace = grace
}

/** Upward speed relative to gravity. */
export const rise = (P: Player) => P.g * P.vy

function tryJump(S: S, I: Intent) {
  const { P, C } = S
  const c = C.catalog.controller
  const launch = (u: number) => {
    P.vy = P.g * u
    P.sup = null
    P.grace = 0
    P.jb = 0
    P.cut = true
    P.glide = 0
    P.fast = 0
  }
  if (P.sup2) return
  if (P.hook) {
    const h = P.hook
    const swing = h.swing
    const vx = P.vx
    const u = rise(P)
    detach(S)
    if (swing) {
      launch(C.feel?.impact && !h.whip ? clamp(u + 9, 10, 18) : Math.min(18, u + 7))
      P.vx = vx
    } else {
      launch(c.jump)
      P.vx = clamp(vx * 0.6, -12, 12)
    }
    emit(S, 'jump', 'hook')
    return
  }
  if (P.slide) {
    const t = P.slide.t
    if (P.slide.roll ? t < 12 : t < 8) return
    if (P.sup !== null) {
      const d = P.slide.dir
      const roll = P.slide.roll
      endSlide(P)
      launch(roll ? c.jump : 14)
      P.vx = d * (roll ? 9 : 12)
      emit(S, 'jump', roll ? '' : 'vault')
      return
    }
  }
  if (P.sup !== null) {
    if (I.dn && !isFirm(P.mat)) {
      P.drop = P.sup
      P.dropT = c.dropThroughTicks
      P.y -= P.g * 0.08
      P.sup = null
      P.grace = 0
      P.jb = 0
      P.cut = false
      emit(S, 'jump', 'drop')
      return
    }
    if (P.dash) endDash(S)
    launch(I.up && S.G.af?.ab?.atlas?.ledger?.feats.includes('cloister.0') ? c.jump * 1.32 : c.jump)
    emit(S, 'jump')
    return
  }
  if (P.grace > 0) {
    if (P.dash) endDash(S)
    launch(c.jump)
    emit(S, 'jump', 'late')
    return
  }
  const wall = touching(S)
  if (wall && (I.ix * wall > 0.2 || P.climb > 0) && !P.dash) {
    launch(c.jump)
    P.vx = -wall * c.wallKickX
    P.face = -wall as 1 | -1
    P.wallLock = c.wallLock
    P.kickT = 24
    P.kickDir = -wall
    P.climb = 0
    if (S.st.rel(4)) P.spur = true
    emit(S, 'jump', 'wall')
    return
  }
  if (P.oppT > 0 && !P.turned && !P.dash && P.wallLock <= 6 && Math.abs(I.ix) > 0.2) {
    P.face = sign(I.ix)
    P.vx = P.face * 9
    P.turned = true
    P.turnT = 12
    P.jb = 0
    P.oppT = 0
    emit(S, 'move', 'airTurn')
    return
  }
  // A second jump in the air. Close above a floor the press waits for the landing instead, and whoever holds down means to
  // fall: many thin shelves in a row are left with one press after the other.
  const more = C.feel?.leap
  if (!more || I.dn || P.wallLock > 0 || (rise(P) < 0 && lands(S, P.jb)) || !C.x?.leap?.(S)) return
  if (P.dash) endDash(S)
  launch(more)
  P.climb = 0
  P.climbed = false
  if (Math.abs(I.ix) > 0.2) {
    P.face = sign(I.ix)
    P.vx = P.face * Math.max(P.vx * P.face, 6)
  }
  emit(S, 'jump', 'double')
}

const canCancel = (S: S) => {
  const a = S.P.atk
  if (!a) return true
  const m = S.C.moves[a.key]!
  return a.t >= m.windup + m.active || (!!a.impact && a.t >= a.impact.at + 5)
}

function tryDash(S: S, I: Intent) {
  const { P, C, st } = S
  const c = C.catalog.controller
  if (P.rollWant > 0 && --P.rollWant === 0 && P.sup === null) {
    // The predicted landing never came: spend the ordinary dash once.
    if (P.dashCd === 0 && P.air > 0) startDash(S, I, true)
    return
  }
  if (P.db <= 0 || P.dashCd > 0 || P.dash || P.slide || P.sup2 || P.rollWant > 0) return
  if (!canCancel(S)) return
  if (P.sup !== null) {
    if (I.dn) {
      P.slide = { t: 0, dir: Math.abs(I.ix) > 0.2 ? sign(I.ix) : P.face, roll: false }
      P.face = P.slide.dir as 1 | -1
      P.small = true
      P.db = 0
      P.dashCd = st.dashCd
      endAtk(P)
      emit(S, 'move', 'rail')
      return
    }
    startDash(S, I, false)
    return
  }
  if (P.air <= 0) return
  if (rise(P) < -14 && lands(S, 12) && I.held & BIT.dash) {
    P.rollWant = 13
    P.db = 0
    return
  }
  void c
  startDash(S, I, true)
}

function lands(S: S, ticks: number): boolean {
  const { P } = S
  const feet = P.g * P.y - HY
  const drop = -rise(P) * ticks * DT + 0.5 * 38 * S.pull * (ticks * DT) ** 2
  return S.sups.some((p) => {
    const y = P.g * p.y
    return y <= feet + EPS && y >= feet - drop && p.key !== P.drop && P.x + HX > p.x0 && P.x - HX < p.x1
  })
}

function startDash(S: S, I: Intent, air: boolean) {
  const { P, st } = S
  if (P.hook) detach(S)
  endAtk(P)
  const dir = Math.abs(I.ix) > 0.2 ? sign(I.ix) : P.face
  P.face = dir
  P.dash = { t: 0, dir, air }
  P.db = 0
  P.rollWant = 0
  P.dashCd = st.dashCd
  P.dodge = 12
  P.charge = 0
  if (air) {
    P.air--
    if (S.C.feel?.impact && Math.abs(I.iy) > 0.48) {
      P.dash.dy = I.iy / Math.hypot(I.ix, I.iy)
      P.dash.dir = I.ix / Math.hypot(I.ix, I.iy)
    }
  }
  P.climb = 0
  P.glide = 0
  P.cut = false
  emit(S, 'dash', air ? 'air' : 'ground')
}
export function endDash(S: S) {
  const { P } = S
  if (!P.dash) return
  P.vx = P.dash.dir * (P.dash.back ? 2 : 9)
  P.dash = null
}
/** Ends a swing early. A dash, grapple or slide out of a confirmed hit carries the chain into its own strike. */
function endAtk(P: Player) {
  if (!P.atk) return
  const id = P.atk.key.split('.')[1]!
  P.chain = P.atk.landed ? { id, ground: (P.chain?.ground ?? 0) + (GROUND.has(id) ? 1 : 0), until: 18 } : null
  P.atk = null
}
function endSlide(P: Player) {
  P.slide = null
  P.small = false
}

function dashing(S: S) {
  const { P, C } = S
  const c = C.catalog.controller
  const d = P.dash!
  const duration = d.back ? 18 : c.dashDuration
  P.vx = d.dir * c.dashSpeed * (d.back ? 1.45 - (1.1 * d.t) / duration : 1)
  P.vy = (d.dy ?? 0) * c.dashSpeed
  if (d.dy) {
    const y = Math.min(ceiling(S) - HY, P.y + P.vy * DT)
    const floor = P.vy * P.g < 0 ? sweep(S, P.x, P.y, P.x + P.vx * DT, y) : null
    if (floor) {
      P.y = floor.sup.y + P.g * HY
      endDash(S)
      land(S, floor.sup, Math.abs(P.vy))
      return
    }
    P.y = y
  }
  const from = P.x
  P.x += P.vx * DT
  const lim = S.half - HX
  const wall = Math.abs(P.x) > lim
  P.x = clamp(P.x, -lim, lim)
  phaseMarkers(S, from, P.x)
  if (P.sup !== null && !supportAt(S)) {
    P.sup = null
    P.grace = 0
  }
  if (++d.t >= duration || wall) endDash(S)
}
/** Phase Spool opens a marked chest when a dash crosses its marker. */
function phaseMarkers(S: S, a: number, b: number) {
  // The campaign keeps the movement technique without the old relic slots.
  if (!S.R.af?.ab?.sin?.road?.spine && !S.st.rel(2)) return
  for (const q of S.geo.props)
    if (q.kind === 'phase' && S.room.prop[q.i] === 0 && Math.abs(S.P.y - q.y) < 1.6)
      if (Math.min(a, b) - HX <= q.x && Math.max(a, b) + HX >= q.x) {
        S.room.prop[q.i] = 1
        emit(S, 'break', 'phase', q.x, q.y)
      }
}

function sliding(S: S, I: Intent) {
  const { P } = S
  const l = P.slide!
  const lim = S.half - HX
  P.vx = l.dir * (l.roll ? 12 : 15)
  P.vy = 0
  P.x += P.vx * DT
  const wall = Math.abs(P.x) > lim
  P.x = clamp(P.x, -lim, lim)
  if (!supportAt(S)) {
    endSlide(P)
    P.vx = l.dir * 9
    leave(S, S.st.graceTicks)
    return
  }
  if (++l.t >= (l.roll ? 24 : (S.C.feel?.slide ?? 30)) || wall) {
    endSlide(P)
    P.vx = l.dir * (Math.abs(I.ix) > 0.2 ? 9 : 5)
  }
}

export function detach(S: S) {
  const { P, C } = S
  if (!P.hook) return
  P.hook = null
  P.hookCd = C.catalog.controller.grappleCooldown
  P.hookT = 18
}
export function findHook(S: S, ix: number, iy: number, lash = 0) {
  const { P, R } = S
  const c = S.C.catalog.controller
  const aimed = Math.hypot(ix, iy) > 0.3
  if (!aimed && R.noAim) return null
  const al = Math.hypot(ix, iy) || 1
  let best = null as null | { id: string; x: number; y: number }
  const range = (lash || c.grappleRadius) + EPS
  let score = Infinity
  const consider = (id: string, x: number, y: number) => {
    const dx = x - P.x
    const dy = y - P.y
    const d = Math.hypot(dx, dy)
    if (d >= range || d < 0.7 || !aligned(dx, dy, d)) return
    // A ring directly under the stick wins over a slightly closer, off-axis ring.
    const penalty = S.C.feel?.impact && aimed && !lash ? 9 * (1 - (dx * ix + dy * iy) / (d * al)) : 0
    if (d + penalty >= score) return
    score = d + penalty
    best = { id, x, y }
  }
  const aligned = (dx: number, dy: number, d: number) =>
    lash
      ? dy * P.g > 1.5 && d >= 3.6 && dx * ix + dy * iy > 0 && Math.abs(dx * iy - dy * ix) / al < 1.03
      : !aimed || (dx * ix + dy * iy) / (d * al) >= 0.5
  for (const { g, s } of S.near)
    for (const q of g.props) {
      if (q.kind !== 'hook' || Math.abs(q.y - R.cam) > 9) continue
      if (S.C.x && !S.C.x.hookable(S, s.ord, q.i)) continue
      consider(`${s.ord}:${q.i}`, q.x, q.y)
    }
  for (const q of S.C.x?.extraHooks(S) ?? []) consider(q.id, q.x, q.y)
  return best
}
function tryHook(S: S, I: Intent) {
  const { P } = S
  if (P.hook) {
    release(S)
    return
  }
  if (P.hookCd > 0 || P.sup2 || !canCancel(S)) return
  const h = findHook(S, I.ix, I.iy)
  if (!h) return
  if (P.dash) endDash(S)
  if (P.slide) endSlide(P)
  endAtk(P)
  P.hook = { ...h, t: 0, swing: false, r: 0 }
  P.sup = null
  P.grace = 0
  P.cur = false
  P.climb = 0
  P.charge = 0
  emit(S, 'hook', h.id, h.x, h.y)
}
/** Releases the rope, preserving swing momentum or applying the straight-pull pop. */
export function release(S: S) {
  const { P } = S
  const swing = P.hook?.swing
  detach(S)
  if (!swing) {
    P.vx = clamp(P.vx * 0.6, -12, 12)
    P.vy = P.g * 12
  }
  P.cut = false
  if (S.st.rel(3)) P.needle = 1e6
  emit(S, 'hook', 'release')
}
function rope(S: S, I: Intent) {
  const { P, C } = S
  const c = C.catalog.controller
  const h = P.hook!
  const lim = S.half - HX
  const dx = h.x - P.x
  const dy = h.y - P.y
  const d = Math.hypot(dx, dy)
  h.t++
  if (!h.swing && h.t > 12 && I.held & BIT.hook) {
    h.swing = true
    h.r = clamp(d, 2, 10)
    emit(S, 'move', 'swing')
  }
  if (!h.swing) {
    if (d <= 0.7 || h.t > c.grappleMaxTicks) return release(S)
    P.vx = (dx / d) * c.grappleSpeed
    P.vy = (dy / d) * c.grappleSpeed
    P.x += P.vx * DT
    P.y += P.vy * DT
    P.face = Math.abs(P.vx) > 1 ? sign(P.vx) : P.face
    if (Math.abs(P.x) > lim) {
      P.x = clamp(P.x, -lim, lim)
      return release(S)
    }
    const top = ceiling(S)
    if (P.y + HY > top) {
      P.y = top - HY
      release(S)
      P.vy = Math.min(0, P.vy)
    }
    return
  }
  if (!(I.held & (h.whip ? BIT.strike : BIT.hook))) return release(S)
  if (h.whip) h.r = clamp(h.r - I.iy * P.g * 4.8 * DT, 3.6, h.whip)
  else if (C.feel?.impact) h.r = clamp(h.r - I.iy * P.g * 6 * DT, 2, c.grappleRadius)
  // Constrained pendulum: gravity and steering act along the tangent.
  const nx = (P.x - h.x) / (d || 1)
  const ny = (P.y - h.y) / (d || 1)
  const tx = -ny
  const ty = nx
  let v = P.vx * tx + P.vy * ty
  const steer = I.ix * tx > 0 ? 1 : I.ix * tx < 0 ? -1 : 0
  const pump = C.feel?.impact && !h.whip ? 26 : 19
  v += (-P.g * c.gravity * S.pull * ty + pump * steer * Math.abs(I.ix)) * DT
  v = clamp(v, -20, 20)
  const a = Math.atan2(ny, nx) + (v * DT) / h.r
  P.x = h.x + Math.cos(a) * h.r
  P.y = h.y + Math.sin(a) * h.r
  P.vx = -Math.sin(a) * v
  P.vy = Math.cos(a) * v
  if (Math.abs(P.vx) > 2) P.face = sign(P.vx)
  if ((h.whip || C.feel?.impact) && (P.py - P.y) * P.g > EPS) {
    const hit = sweep(S, P.px, P.py, P.x, P.y)
    if (hit) {
      P.y = hit.sup.y + P.g * HY
      P.vy = 0
      P.mat = hit.sup.mat
      P.sup = hit.sup.key
      return release(S)
    }
  }
  if (Math.abs(P.x) > lim || P.y + HY > ceiling(S)) {
    P.x = clamp(P.x, -lim, lim)
    P.y = Math.min(P.y, ceiling(S) - HY)
    release(S)
  }
}

function ledge(S: S, I: Intent) {
  const { P, C } = S
  const l = P.ledge!
  const s = P.g
  P.vx = 0
  P.vy = 0
  // The shelf may have crumbled or opened while hanging.
  if (!S.sups.some((p) => Math.abs(p.y - l.y) < EPS && Math.abs((l.dir > 0 ? p.x0 : p.x1) - l.x) < EPS)) {
    P.ledge = null
    P.regrab = 24
    return
  }
  if (l.up) {
    const k = ++l.t / 30
    const rise = Math.min(1, k * 1.6)
    const over = clamp((k - 0.5) * 2, 0, 1)
    P.x = l.x - l.dir * HX + l.dir * 0.95 * over
    P.y = l.y - s * HY + s * 2 * HY * rise
    if (l.t >= 30) {
      P.ledge = null
      P.x = l.x + l.dir * 0.55
      P.y = l.y + s * HY
      land(S, S.sups.find((p) => Math.abs(p.y - l.y) < EPS && P.x > p.x0 && P.x < p.x1) ?? null, 0)
    }
    return
  }
  const away = I.ix * l.dir < -0.2
  if (P.jb > 0 && away) {
    P.ledge = null
    P.regrab = 24
    P.jb = 0
    P.vy = s * C.catalog.controller.jump
    P.vx = -l.dir * C.catalog.controller.wallKickX
    P.face = -l.dir as 1 | -1
    P.wallLock = 12
    P.kickT = 24
    P.kickDir = -l.dir
    P.cut = true
    if (S.st.rel(4)) P.spur = true
    emit(S, 'jump', 'wall')
  } else if (P.jb > 0 || I.up) {
    l.up = true
    l.t = 0
    P.jb = 0
    emit(S, 'move', 'mantle')
  } else if (I.dn || away) {
    P.ledge = null
    P.regrab = 24
  }
}
function grabLedge(S: S, I: Intent): boolean {
  const { P } = S
  if (P.regrab > 0 || P.atk || P.wallLock > 0 || I.dn || Math.abs(I.ix) < 0.3 || rise(P) >= 0) return false
  const dir = sign(I.ix)
  const head = P.g * P.y + HY
  for (const p of S.sups) {
    if ((p.mat !== 'stone' && p.mat !== 'rock') || p.x1 - p.x0 <= 2) continue
    const edge = dir > 0 ? p.x0 : p.x1
    if (Math.abs(edge) > WALL - 0.05) continue
    if (Math.abs(head - P.g * p.y) > 0.7 || Math.abs(P.x + dir * HX - edge) > 0.55) continue
    P.ledge = { x: edge, y: p.y, dir, t: 0, up: false }
    P.x = edge - dir * HX
    P.y = p.y - P.g * HY
    P.vx = P.vy = 0
    P.face = dir
    P.glide = 0
    P.fast = 0
    P.jb = 0
    emit(S, 'move', 'grab')
    return true
  }
  return false
}

const inCurrent = (S: S) => S.geo.hazards.find((h) => h.kind === 'current' && Math.abs(S.P.x - h.x) < h.w / 2)
function enterCurrent(S: S, I: Intent): boolean {
  const { P } = S
  if (!inCurrent(S)) return false
  const entry = S.geo.plats[0]!
  // The entry shelf holds the courier until a deliberate Down or Jump.
  if (P.sup === entry.key && !(I.iy < -0.45 || I.pressed & BIT.jump || I.dn)) return false
  P.cur = true
  P.sup = null
  P.grace = 0
  P.jb = 0
  P.glide = 0
  emit(S, 'move', 'current')
  return true
}
function current(S: S, I: Intent) {
  const { P } = S
  P.vy = toward(P.vy, -8, 90 * DT)
  P.vx = toward(P.vx, I.ix * 9, 58 * DT)
  P.x = clamp(P.x + P.vx * DT, -S.half + HX, S.half - HX)
  P.y += P.vy * DT
  if (Math.abs(I.ix) > 0.2 && !P.atk) P.face = sign(I.ix)
  if (!inCurrent(S)) P.cur = false
}

/** Wind and lift volumes acting on the courier this tick. */
export function windAt(S: S): number {
  let a = 0
  for (const { g, s } of S.near)
    for (const h of g.hazards)
      if (h.kind === 'wind' && s.t % 486 >= 294)
        if (Math.abs(S.P.x - h.x) < h.w / 2 && Math.abs(S.P.y - h.y) < h.h / 2) a += 22 * h.dir
  return a
}

function physics(S: S, I: Intent, stunned: boolean) {
  const { P, C, st, R } = S
  const c = C.catalog.controller
  const s = P.g
  const lim = S.half - HX
  const ground = P.sup !== null
  const ice = ground && isIce(P.mat)
  P.ice = ice
  const sin = R.af?.ab?.sin
  const vow = sin ? S.G.af?.ab?.memory?.vow : 0
  const handling = vow === 3 ? 0.8 : !ground && vow === 1 ? 1.35 : !ground && vow === 5 && P.fast >= 12 ? 0.5 : 1
  const steer = stunned || P.wallLock > 0 ? 0 : I.ix * (P.small && ground ? 0.25 : P.fast >= 12 ? 0.7 : 1)
  if (!(stunned || P.wallLock > 0)) {
    const was = P.vx
    if (Math.abs(steer) > 0.01) {
      const want = steer * c.runSpeed * handling
      const over = Math.abs(P.vx) > Math.abs(want) && P.vx * want > 0
      const acc = over ? (ground ? c.groundBrake : c.airBrake) : ground ? c.groundAcceleration : c.airAcceleration
      P.vx = toward(P.vx, want, acc * (ice ? (over ? 0.16 : 0.42) : 1) * DT)
    } else
      P.vx = toward(
        P.vx,
        0,
        (ground ? c.groundBrake * (ice ? 0.16 : 1) : C.feel?.impact && P.atk ? c.airBrake * 0.18 : c.airBrake) * DT,
      )
    if (ground && Math.abs(was) > 7 && Math.abs(P.vx) <= 7 && was * steer <= 0) emit(S, 'move', 'brake')
  }
  const vm = S.vmax ?? 14
  P.vx = clamp(P.vx + windAt(S) * DT, -vm, vm)

  let u = rise(P)
  const wall = touching(S)
  const into = wall !== 0 && I.ix * wall > 0.2
  if (!ground) {
    if (P.cut && u > 0 && !(I.held & BIT.jump) && !stunned) {
      u *= 0.5
      P.cut = false
    }
    // A single short climb per airborne sequence.
    if (
      wall &&
      I.up &&
      !stunned &&
      (!P.climbed || S.G.af?.ab?.atlas?.ledger?.feats.includes('cloister.3')) &&
      P.wallLock === 0
    ) {
      P.climbed = true
      P.climb = 60
      emit(S, 'move', 'wallClimb')
    }
    if (P.climb > 0) {
      P.climb--
      if (!wall || !I.up) P.climb = 0
      else u = 6 + c.gravity * S.pull * DT
    }
    u -= c.gravity * S.pull * DT
    if (P.draft > 0) u += 40 * DT + (u < 0 ? c.gravity * S.pull * DT : 0)
    if (P.hover > 0) u = Math.max(u, 0)
    // Gravity direction held for twelve ticks opens the fast fall; six neutral ticks close it.
    if (I.dn && !stunned) {
      P.fast = Math.min(60, P.fast + 1)
      P.fastOut = 6
      if (P.fast === 12 && u < 0) emit(S, 'move', 'fall')
    } else if (P.fastOut > 0) P.fastOut--
    else P.fast = 0
    const glideHeld = (I.held & BIT.jump) !== 0 && u <= 0 && !stunned && !P.atk && !into && P.fast < 12
    if (glideHeld && P.glideCd === 0) {
      if (++P.glide === 1) emit(S, 'glide')
    } else {
      if (P.glide > 0) P.glideCd = 12
      P.glide = 0
    }
    let cap = (P.fast >= 12 ? 34 : c.fallMax) * st.fall
    if (sin && P.fast >= 12 && sin.distance >= 10) cap = Math.max(cap, Math.min(54, 34 + (sin.distance - 10) * 1.2))
    if (P.glide >= 8) cap = Math.min(cap, c.glideMax)
    if (into && u < 0) cap = Math.min(cap, c.wallMax)
    if (u < -cap) u = cap < 10 ? Math.min(-cap, u + 420 * DT) : -cap
    P.vy = s * u
  } else {
    P.vy = 0
    P.glide = 0
    P.fast = 0
    if (P.atk) {
      const m = C.moves[P.atk.key]!
      if (
        !P.atk.impact &&
        m.effect === 'step' &&
        P.atk.t >= m.windup &&
        P.atk.t < m.windup + m.active &&
        Math.abs(P.vx) < 3
      )
        P.vx = 3 * P.atk.face
    }
  }

  const x0 = P.x
  const y0 = P.y
  P.x += P.vx * DT
  if (Math.abs(P.x) > lim) {
    P.x = clamp(P.x, -lim, lim)
    if (P.vx * P.x > 0) P.vx = 0
  }
  if (ground) return
  P.y += P.vy * DT
  const top = ceiling(S)
  if (s > 0 && P.y + HY > top) {
    P.y = top - HY
    if (P.vy > 0) P.vy = 0
    P.cut = false
  }
  if (P.vy * s <= 0) {
    const hit = sweep(S, x0, y0, P.x, P.y)
    if (hit) {
      P.x = hit.x
      P.y = hit.sup.y + s * HY
      land(S, hit.sup, -rise(P))
      return
    }
    if (grabLedge(S, I)) return
  }
  void R
}

/** First support crossed by the feet moving with gravity, by time of impact then overlap then order. */
export function sweep(S: S, x0: number, y0: number, x1: number, y1: number): { sup: Sup; x: number } | null {
  const { P } = S
  const s = P.g
  const a = s * y0 - HY
  const b = s * y1 - HY
  let best: Sup | null = null
  let bt = 2
  let bo = 0
  let bx = x1
  for (const p of S.sups) {
    const y = s * p.y
    if (p.key === P.drop || a < y - EPS || b > y + EPS) continue
    const t = a - b > EPS ? clamp((a - y) / (a - b), 0, 1) : 1
    const x = x0 + (x1 - x0) * t
    const o = Math.min(p.x1, x + HX) - Math.max(p.x0, x - HX)
    if (o <= EPS) continue
    if (t < bt - EPS || (Math.abs(t - bt) <= EPS && o > bo + EPS)) {
      best = p
      bt = t
      bo = o
      bx = x
    }
  }
  return best ? { sup: best, x: bx } : null
}

export function land(S: S, sup: Sup | null, speed: number) {
  const { P, st } = S
  P.sup = sup?.key ?? null
  P.mat = sup?.mat ?? 'stone'
  P.vy = 0
  P.air = st.dashes
  P.wallLock = 0
  P.climb = 0
  P.climbed = false
  P.turned = false
  P.glide = 0
  P.fast = 0
  P.holds = 0
  P.hover = 0
  P.kickT = 0
  P.hookT = 0
  P.spur = false
  P.needle = 0
  P.drop = null
  P.dropT = 0
  P.cut = false
  const m = P.atk && S.C.moves[P.atk.key]
  if (
    S.C.feel?.impact &&
    m &&
    P.atk &&
    !P.atk.lash?.links &&
    ['air', 'turn', 'drop', 'pogo', 'wall', 'hook', 'u14', 'u23'].includes(m.id) &&
    P.atk.t >= m.windup + m.active
  )
    endAtk(P)
  P.landV = speed
  P.landT = 14
  if (P.rollWant > 0) {
    P.rollWant = 0
    if (speed > 14) {
      P.slide = { t: 0, dir: P.face, roll: true }
      P.small = true
      emit(S, 'move', 'land')
      return
    }
  }
  emit(S, 'land', P.mat, P.x, P.y - P.g * HY, speed)
}
