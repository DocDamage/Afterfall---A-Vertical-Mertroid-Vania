import { zap } from '../afterfall/arms.ts'
import { BIT } from '../input/frame.ts'
import { foeSize } from '../sim/foes.ts'
import { clamp, DT, emit, hitBall, HX, HY, sign, type S } from '../sim/kit.ts'
import { detach, land, rise, sweep, touching, type Intent } from '../sim/player.ts'
import { ceiling } from '../sim/kit.ts'
import { area, nearest, stun, targets, unit } from './arts.ts'
import { formOf } from './arms.ts'
import { costs, forms, travel } from './kit/content.mjs'
import { crests, maxStrength, on, practice, tell } from './state.ts'
import type { Post } from './types.ts'

/** Length of every technique in ticks, in the order of the source table. */
export const SPAN = [100, 42, 66, 105, 30, 85, 80, 60, 32, 110, 55, 25, 130, 30, 25, 110] as const
export const PAUSE = 13
export const moveName = (i: number) => travel[i] ?? ''
/** What each technique needs and does, for lessons and the technique page. */
export const MOVE_HELP = [
  'Throws the scarf to a point ahead and swings on it. Up and Down change its length. Jump lets go.',
  'A level step through attacks. It holds the height in the air.',
  'Runs straight up a wall that you touch.',
  'Shoots up to the next ceiling and walks along its underside.',
  'Leaps onto the nearest enemy and off it again. Costs no strength.',
  'Rides the weapon forward. Shots bounce off it and lift you.',
  'Falls like a stone, bursts on the ground and springs up again.',
  'Turns a swing or a fall around with a fresh rope.',
  'Pressed just before or after a landing it gives strength and an air dash back.',
  'Skates level over floors, gaps and burning ground.',
  'Turns gravity over for half a second. Undersides become floors.',
  'Appears behind the nearest enemy. Pressed again it goes on to the next one.',
  'Slows a fall for a second. In a wind it lifts you instead. Attacks stay free.',
  'Jumps from one wall far toward the other one.',
  'Marks this place. The second press returns to it with the old speed.',
  'Opens the scarf and floats. Wind lifts it.',
] as const
/**
 * Strength for the next use. The first one costs its plain price, and every further use of the same technique without
 * ground below adds that price again. Chains of different techniques stay cheap, a ladder of one technique does not.
 */
export const costOf = (a: Post, i: number) => costs[i]! * (1 + a.worn.filter((x) => x === i).length)
/** Situation in which a technique starts at all. */
export function can(S: S, a: Post, i: number): string {
  const { P } = S
  const wall = touching(S)
  if (i < 0 || i > 15) return 'none'
  if (a.st < costOf(a, i) || a.cd > 0) return 'tired'
  if ((i === 4 || i === 11) && !targets(S, P.x, P.y, 9)[0]) return 'target'
  if ((i === 2 || i === 13) && !wall) return 'wall'
  if (i === 3 && roof(S) === null) return 'roof'
  if (i === 6 && P.sup !== null) return 'air'
  if (i === 8 && P.sup === null && !near(S, 1.1)) return 'ground'
  return ''
}
/** Underside of the next surface above the courier, within one screen. */
function roof(S: S): number | null {
  const { P } = S
  if (P.g < 0) return null
  const top = ceiling(S)
  let y = Number.isFinite(top) ? top : Infinity
  for (const p of S.sups) if (P.x > p.x0 && P.x < p.x1 && p.y > P.y + HY && p.y - 0.5 < y) y = p.y - 0.5
  return y - P.y < 9 ? y : null
}
const near = (S: S, d: number) => {
  const { P } = S
  const feet = P.g * P.y - HY
  return S.sups.some((p) => P.x + HX > p.x0 && P.x - HX < p.x1 && feet - P.g * p.y >= -0.05 && feet - P.g * p.y < d)
}
const airborne = (S: S) => {
  S.P.sup = null
  S.P.grace = 0
  S.P.cut = false
}
/** Point for a rope: ahead and above, never outside the room. */
function anchorFor(S: S, face: number) {
  const { P } = S
  const top = ceiling(S)
  const lim = S.half - 1
  return { x: clamp(P.x + face * 4.5, -lim, lim), y: P.g > 0 ? Math.min(P.y + 5.5, Number.isFinite(top) ? top - 0.2 : Infinity) : P.y - 5.5 }
} // prettier-ignore

export function stopTravel(S: S) {
  const { a } = on(S)!
  if (a.flip) {
    S.P.g = S.geo.g
    a.flip = 0
  }
  a.rope = null
  a.mt = 0
  a.move = -1
}

export function startTravel(S: S, i: number, free = false): boolean {
  const { a, k } = on(S)!
  const { P, R } = S
  const why = can(S, a, i)
  // A second press of the blink goes on along the marked line.
  const chain = i === 11 && a.move === 11 && a.mt > 0 && a.cd <= 6
  if (why && !(chain && why === 'tired' && a.st >= costOf(a, i))) {
    tell(S, `travel.no:${why}`, P.x, P.y, i)
    return false
  }
  const at = P.atk
  if (at) {
    const m = S.C.moves[at.key]!
    if (m.id === 'super' || at.t < m.windup + m.active) return false
    P.atk = null
  }
  const speed = { x: P.vx, y: P.vy }
  const hooked = P.hook ?? (a.rope ? { x: a.rope.x, y: a.rope.y } : null)
  if (P.hook) detach(S)
  stopTravel(S)
  Object.assign(P, { dash: null, slide: null, small: false, ledge: null, climb: 0, glide: 0, fast: 0, cur: false })
  if (!free) a.st -= costOf(a, i)
  if (!free && costs[i]! > 0 && a.worn.length < 24) a.worn.push(i)
  a.cd = PAUSE
  a.move = i
  a.mt = SPAN[i]!
  a.hits = []
  a.dir = P.face
  a.air = 40
  const u = rise(P)
  const s = P.g
  switch (i) {
    case 0:
    case 7: {
      const face = i === 7 ? -sign(speed.x || P.face) : P.face
      P.face = a.dir = face as 1 | -1
      const q = i === 0 && hooked ? hooked : anchorFor(S, face)
      a.rope = { x: q.x, y: q.y, len: Math.max(2, Math.hypot(q.x - P.x, q.y - P.y)) }
      P.vx = i === 7 ? -speed.x * 0.7 + face * 9 : speed.x + face * 8
      P.vy = s * Math.max(4, u + 4)
      airborne(S)
      break
    }
    case 1:
      P.vx = P.face * 12
      P.vy = 0
      P.inv = Math.max(P.inv, 22)
      break
    case 2:
      a.dir = touching(S) as 1 | -1
      P.face = a.dir
      P.vx = 0
      P.vy = s * 16
      airborne(S)
      break
    case 3:
      a.jump = roof(S)!
      P.vy = 22
      airborne(S)
      break
    case 4: {
      const t = targets(S, P.x, P.y, 9)[0]!
      const h = t.f ? foeSize(t.f.kind)[1] / 2 : (R.boss?.size ?? 2) / 2
      jumpTo(S, t.x, t.y + s * (h + HY + 0.1))
      P.vy = s * 16
      P.air = Math.max(P.air, 1)
      area(S, t.x, t.y, 0.6, unit(S) * 0.5, [], '', true)
      break
    }
    case 5:
    case 9:
      P.vx = P.face * 17
      P.vy = 0
      break
    case 6:
      P.vx *= 0.3
      P.vy = -s * 29
      break
    case 8: {
      const perfect = P.sup === null || P.landT > 0
      P.vx = P.face * 18
      P.vy = s * 3
      airborne(S)
      if (perfect) {
        a.st = Math.min(maxStrength(k), a.st + 24)
        P.air = Math.max(P.air, 1)
        P.inv = Math.max(P.inv, 14)
        tell(S, 'landed', P.x, P.y - s * HY)
      }
      break
    }
    case 10:
      a.flip = SPAN[10]
      P.g = (S.geo.g * -1) as 1 | -1
      P.vy = P.g * -13
      P.vx *= -1
      airborne(S)
      break
    case 11: {
      const list = targets(S, P.x, P.y, 9)
      const t = list.find((q) => (a.marks[q.id] ?? 0) < R.act) ?? list[0]!
      const h = t.f ? foeSize(t.f.kind)[0] / 2 : (R.boss?.size ?? 2) / 2
      const face = (t.f?.face ?? R.boss?.face ?? 1) as number
      jumpTo(S, t.x - face * (h + HX + 0.15), t.y)
      P.face = sign(t.x - P.x)
      P.vy = s * 3
      P.vx = 0
      P.inv = Math.max(P.inv, 23)
      a.marks[t.id] = R.act + 180
      area(S, t.x, t.y, 0.6, unit(S) * 0.6, [], '', true)
      if (t.f) stun(S, a, t.f, 20)
      a.link = Math.max(a.link, 30)
      break
    }
    case 13: {
      const w = touching(S)
      P.vx = -w * 19
      P.vy = s * 14
      P.face = a.dir = -w as 1 | -1
      airborne(S)
      break
    }
    case 14: {
      const m = a.anchor
      if (m && m.ord === R.ord) {
        jumpTo(S, m.x, m.y)
        Object.assign(P, { vx: m.vx, vy: m.vy })
        a.anchor = null
        P.inv = Math.max(P.inv, 12)
        tell(S, 'anchor.back', P.x, P.y)
      } else {
        a.anchor = { ord: R.ord, x: P.x, y: P.y, vx: speed.x, vy: speed.y, g: P.g }
        Object.assign(P, { vx: speed.x, vy: speed.y })
        tell(S, 'anchor.set', P.x, P.y)
      }
      // The mark itself takes no time, so the courier keeps falling or running.
      a.mt = 0
      a.move = -1
      break
    }
  }
  tell(S, `move:${i}`, P.x, P.y)
  if (!k.shown.includes(`move:${i}`) && !practice(S)) k.shown.push(`move:${i}`)
  return true
} // prettier-ignore

/** A step through space that ends inside the room and never past a closed gate. */
function jumpTo(S: S, x: number, y: number) {
  const { P } = S
  const lim = S.half - HX
  const top = ceiling(S)
  P.x = P.px = clamp(x, -lim, lim)
  P.y = Math.min(y, (Number.isFinite(top) ? top : S.geo.top + 20) - HY)
  // A shelf below the arrival point carries the feet.
  for (const p of S.sups) if (P.x + HX > p.x0 && P.x - HX < p.x1 && Math.abs(P.y - p.y) < HY) P.y = p.y + P.g * HY
  P.py = P.y
  airborne(S)
}

/** One free tick with walls, ceiling and floors. Returns true when the feet found ground. */
function drift(S: S): boolean {
  const { P } = S
  const lim = S.half - HX
  const x0 = P.x
  const y0 = P.y
  P.x = clamp(P.x + P.vx * DT, -lim, lim)
  if (Math.abs(P.x) >= lim && P.vx * P.x > 0) P.vx = 0
  P.y += P.vy * DT
  const top = ceiling(S)
  if (P.y + HY > top) {
    P.y = top - HY
    if (P.vy > 0) P.vy = 0
  }
  if (P.vy * P.g > 0) return false
  const hit = sweep(S, x0, y0, P.x, P.y)
  if (!hit) return false
  P.x = hit.x
  P.y = hit.sup.y + P.g * HY
  land(S, hit.sup, -rise(P))
  return true
}
/** Level travel along floors and over gaps. */
function level(S: S, speed: number) {
  const { P } = S
  const lim = S.half - HX
  P.vx = P.face * speed
  P.vy = 0
  P.x = clamp(P.x + P.vx * DT, -lim, lim)
  const feet = P.y - P.g * HY
  const s = S.sups.find((p) => Math.abs(p.y - feet) < 1e-3 && P.x + HX > p.x0 && P.x - HX < p.x1)
  if (s) {
    P.sup = s.key
    P.mat = s.mat
  } else if (P.sup !== null) airborne(S)
  return Math.abs(P.x) >= lim
}

/** Runs the technique in use. Returns true while it moves the courier itself. */
export function stepTravel(S: S, I: Intent): boolean {
  const { a, k } = on(S)!
  const { P, st } = S
  // Strength comes back on the ground, twice as fast after a short rest.
  if (P.sup !== null && a.mt === 0) a.worn = []
  if (P.sup !== null && a.mt === 0) a.st = Math.min(maxStrength(k), a.st + (a.cd > 0 ? 0.24 : 0.4) * (1 + 0.02 * crests(k)))
  if (a.air > 0) {
    a.air--
    if (Math.abs(P.vx) > 14) S.vmax = Math.max(S.vmax ?? 14, Math.min(19, Math.abs(P.vx)))
  }
  if (a.mt <= 0) return false
  const i = a.move
  const s = P.g
  a.mt--
  // Dash, hook and a guard take over at once.
  if (I.pressed & (BIT.dash | BIT.hook) || S.R.af!.guard) {
    stopTravel(S)
    return false
  }
  if (I.pressed & BIT.jump && i !== 4 && i !== 13) {
    const u = rise(P)
    const lift = a.rope ? Math.min(18, u + 7) : [2, 3, 10].includes(i) ? 8 : S.C.catalog.controller.jump
    const wall = i === 2 ? a.dir : 0
    const may = !!a.rope || P.sup !== null || [2, 3, 5, 9].includes(i)
    stopTravel(S)
    if (!may) return false
    P.vy = P.g * lift
    if (wall) {
      P.vx = -wall * 11
      P.face = -wall as 1 | -1
    }
    P.jb = 0
    airborne(S)
    emit(S, 'jump', 'travel')
    return true
  }
  const g = S.C.catalog.controller.gravity * S.pull
  const steer = (rate: number, max: number) => {
    if (Math.abs(I.ix) > 0.2) {
      P.vx = clamp(P.vx + I.ix * rate * DT, -max, max)
      if (!P.atk) P.face = sign(I.ix)
    }
  }
  let done = a.mt === 0
  switch (i) {
    case 0:
    case 7: {
      const r = a.rope!
      steer(24, 18)
      r.len = clamp(r.len - I.iy * P.g * 6 * DT, 1.5, 12)
      P.vy -= s * g * DT
      const lim = S.half - HX
      const x0 = P.x
      const y0 = P.y
      P.x += P.vx * DT
      P.y += P.vy * DT
      const dx = P.x - r.x
      const dy = P.y - r.y
      const l = Math.hypot(dx, dy) || 1
      if (l > r.len) {
        const out = Math.max(0, (dx * P.vx + dy * P.vy) / l)
        P.x = r.x + (r.len * dx) / l
        P.y = r.y + (r.len * dy) / l
        P.vx -= (out * dx) / l
        P.vy -= (out * dy) / l
      }
      if (Math.abs(P.x) > lim) {
        P.x = clamp(P.x, -lim, lim)
        P.vx *= -0.3
      }
      const top = ceiling(S)
      if (P.y + HY > top) {
        P.y = top - HY
        P.vy = Math.min(0, P.vy)
      }
      if (rise(P) <= 0) {
        const hit = sweep(S, x0, y0, P.x, P.y)
        if (hit) {
          P.x = hit.x
          P.y = hit.sup.y + P.g * HY
          land(S, hit.sup, -rise(P))
          done = true
        }
      }
      break
    }
    case 1:
    case 9:
    case 5:
      if (Math.abs(I.ix) > 0.4 && sign(I.ix) !== P.face && !P.atk) done = true
      if (level(S, i === 1 ? 12 : 17)) done = true
      if (i === 5) {
        zap(S, (b) => hitBall(b, P.x + P.face * 0.6, P.y - s * 0.4, 0.9), Math.max(1, Math.round(unit(S) * 0.4)), a.hits, { quiet: true })
        if (I.dn && P.sup === null) done = true
      }
      break
    case 2:
      P.vx = 0
      P.vy = s * 16
      drift(S)
      if (rise(P) <= 0 || touching(S) !== a.dir) {
        P.vx = a.dir * 4
        done = true
      } else if (I.ix * a.dir < -0.4) {
        P.vx = -a.dir * 9
        done = true
      }
      break
    case 3: {
      const y = a.jump - HY
      if (P.y < y - 0.02) {
        P.vy = 22
        steer(30, 5)
        P.x = clamp(P.x + P.vx * DT, -S.half + HX, S.half - HX)
        P.y = Math.min(y, P.y + P.vy * DT)
      } else {
        P.y = y
        P.vy = 0
        P.air = Math.max(P.air, 1)
        P.vx = I.ix * 8
        if (Math.abs(I.ix) > 0.2 && !P.atk) P.face = sign(I.ix)
        const x = clamp(P.x + P.vx * DT, -S.half + HX, S.half - HX)
        const top = ceiling(S)
        const under = (Number.isFinite(top) && Math.abs(top - a.jump) < 0.01) || S.sups.some((p) => Math.abs(p.y - 0.5 - a.jump) < 0.01 && x > p.x0 && x < p.x1)
        if (under) P.x = x
        else done = true
      }
      if (I.dn) done = true
      break
    }
    case 6:
      P.vy = -s * 29
      steer(12, 6)
      if (drift(S)) {
        area(S, P.x, P.y, 4, unit(S) * 1.2, [], '', false)
        tell(S, 'quake', P.x, P.y - P.g * HY, 2)
        S.R.freeze = Math.max(S.R.freeze, 4)
        P.vy = P.g * 17
        P.vx = P.face * 13
        P.air = Math.max(P.air, 1)
        airborne(S)
        done = true
      }
      break
    case 10:
      P.vy -= P.g * g * 0.8 * DT
      steer(50, 9)
      flipDrift(S)
      break
    case 12:
    case 15: {
      const wind = on(S)!.a.weather === 1
      P.vy -= s * g * DT
      const floor = i === 12 ? -3 : wind ? 5 : -1.4
      if (rise(P) < floor) P.vy = s * floor
      steer(44, 9.5)
      if (i === 15) P.vx += Math.sin(a.mt / 22) * 0.06
      if (I.dn) done = true
      if (P.sup !== null) airborne(S)
      if (drift(S)) done = true
      break
    }
    default:
      P.vy -= s * g * DT
      if (i !== 13 && i !== 8) steer(50, 12)
      if (P.sup !== null) airborne(S)
      if (drift(S)) done = true
  }
  if (Math.abs(P.vx) > 14) S.vmax = Math.max(S.vmax ?? 14, Math.abs(P.vx))
  if (done) {
    if (a.flip) P.vy = 0
    stopTravel(S)
  }
  void st
  return true
} // prettier-ignore

/** Movement under turned gravity. The room above and the underside of shelves hold the courier. */
function flipDrift(S: S) {
  const { P } = S
  const lim = S.half - HX
  const y0 = P.y
  P.x = clamp(P.x + P.vx * DT, -lim, lim)
  P.y += P.vy * DT
  if (P.g > 0) {
    const low = S.geo.bottom + HY
    if (P.y < low) {
      P.y = low
      P.vy = 0
    }
    return
  }
  const c = ceiling(S)
  let top = Math.min(Number.isFinite(c) ? c : S.geo.top + 6, y0 + 40)
  for (const p of S.sups)
    if (P.x > p.x0 && P.x < p.x1 && p.y - 0.5 >= y0 + HY - 0.01 && p.y - 0.5 < top) top = p.y - 0.5
  if (P.y + HY > top) {
    P.y = top - HY
    P.vy = 0
  }
}

/** Travel, form step and the choice of a technique. */
export function travelKeys(S: S, I: Intent) {
  const { a, k } = on(S)!
  const { P, R } = S
  if (P.stun > 0 || P.sup2 || a.judge || R.af!.exec || R.af!.reel || R.af!.guard) return
  const all = practice(S)
  if (I.pressed & BIT.cycle) {
    const list = all ? travel.map((_, i) => i) : k.moves
    if (list.length) {
      const at = list.indexOf(k.move)
      const step = I.ix < -0.4 ? -1 : 1
      k.move = list[(at + step + list.length) % list.length]!
      tell(S, `choice:${k.move}`)
    }
  }
  if (I.pressed & BIT.stride) {
    const f = formOf(S)
    if (f < 0) tell(S, 'stride.none')
    else {
      if (f === 0 || f === 7) a.st = Math.min(maxStrength(k), a.st + 20)
      startTravel(S, forms[f]!.travel, f === 0 || f === 7)
    }
  } else if (I.pressed & BIT.travel) {
    if (all || k.moves.includes(k.move)) startTravel(S, k.move)
    else tell(S, 'travel.none')
  }
}
export const nearTarget = (S: S) => nearest(S, S.P.x, S.P.y, 9)
