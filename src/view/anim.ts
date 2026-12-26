import type { Boss, Foe, Run } from '../sim/types.ts'
import type { Content } from '../content/load.ts'

/** World scale of the painted courier. Every layer shares one pivot at the feet. */
const statureBoost = 1.1
export const COURIER_SCALE = 1.75 * statureBoost
/** Character height before the shared 1.75× readability zoom. */
export const COURIER_HEIGHT_M = 1.66 * statureBoost

/** Clip name and progress. `k` runs 0–1 for one-shots, `t` counts ticks for loops and exposures. */
export interface Pose { clip: string; k?: number; t?: number } // prettier-ignore

export function courierPose(R: Run, C: Content, clock: number): Pose {
  const p = R.p
  const rise = p.vy * p.g
  if (R.over === 'dead') return { clip: 'death', k: Math.min(1, clock / 0.9) }
  if (p.sup2) {
    const len = ({ scythe: 60, fangs: 48, cleaver: 0, whip: 72 } as Record<string, number>)[p.sup2.w] ?? 0
    return {
      clip: `${p.sup2.w}.super`,
      k: len ? p.sup2.t / len : p.sup2.land < 0 ? Math.min(0.5, p.sup2.t / 40) : 0.5 + (p.sup2.t - p.sup2.land) / 48,
    }
  }
  if (p.stun > 0) return { clip: 'hurt', k: 1 - p.stun / 30 }
  if (p.atk) return { clip: p.atk.key, t: p.atk.t }
  if (p.parryPose > 0) return { clip: 'parry', k: 1 - p.parryPose / 24 }
  if (p.ringT > 0) return { clip: 'ring', k: 1 - p.ringT / 80 }
  if (p.ledge) return p.ledge.up ? { clip: 'mantle', k: p.ledge.t / 20 } : { clip: 'hang', k: 0 }
  if (p.climb > 0) return { clip: 'wallClimb', t: R.act }
  if (p.hook)
    return p.hook.swing
      ? { clip: 'swing', k: 0.5 + clampUnit((p.x - p.hook.x) / 8) / 2 }
      : { clip: 'hook', k: p.hook.t / 24 }
  if (p.slide)
    return p.slide.roll ? { clip: 'roll', k: p.slide.t / 24 } : { clip: 'slide', k: p.slide.t / (C.feel?.slide ?? 30) }
  if (p.dash?.back) return { clip: 'returnStep', k: p.dash.t / 18 }
  if (p.dash) return { clip: 'dash', k: p.dash.t / C.catalog.controller.dashDuration }
  if (R.af?.ub?.leapt && rise > 1.5) return { clip: 'roll', k: Math.max(0, Math.min(1, 1 - rise / 15.5)) }
  if (p.turnT > 0) return { clip: 'airTurn', k: 1 - p.turnT / 12 }
  if (p.kickT > 0) return { clip: 'kick', k: 1 - p.kickT / 24 }
  if (p.sup === null) {
    if (p.cur) return { clip: 'updraft', t: R.act }
    if (p.fast > 0) return { clip: 'dive', k: Math.min(1, p.fast / 10) }
    if (p.glide > 0) return p.glide < 10 ? { clip: 'glideOpen', k: p.glide / 10 } : { clip: 'glide', t: R.act }
    if (Math.abs(p.x) > 13.55 && rise < 0) return { clip: 'wallSlide', k: 0.6 }
    if (p.contact > 0 && rise > 0) return { clip: 'rebound', k: 1 - p.contact / 22 }
    if (rise > 8) return { clip: 'rise', k: 0.8 }
    if (rise > -5) return { clip: 'apex', k: clampUnit((8 - rise) / 13) }
    return { clip: 'fall', t: R.act }
  }
  if (p.landT > 0) return { clip: 'land', k: 1 - p.landT / 14 }
  if (Math.abs(p.vx) > 0.6) return { clip: 'run', t: R.act * Math.min(1.1, Math.abs(p.vx) / 9) }
  return { clip: 'idle', t: clock * 120 }
}
const clampUnit = (x: number) => Math.max(-1, Math.min(1, x))

export function foePose(f: Foe, C: Content, clock: number): Pose {
  const d = C.enemies[f.kind]!
  switch (f.mode) {
    case 'tell':
      return { clip: 'tell', k: f.t / Math.max(1, d.tell) }
    case 'act':
      return { clip: 'release', k: f.t / Math.max(6, d.active) }
    case 'recover':
      return { clip: 'recover', k: Math.min(1, f.t / 40) }
    case 'stagger':
      return { clip: 'hurt', k: 0.5 }
    case 'move':
      return { clip: 'move', t: clock * 120 + f.hx * 9 }
    default:
      return { clip: 'idle', t: clock * 120 + f.hx * 9 }
  }
}

export function bossPose(b: Boss, clock: number): Pose {
  const k = b.n ? b.t / b.n : 0
  switch (b.mode) {
    case 'intro':
      return { clip: 'intro', k: Math.min(1, b.t / 100) }
    case 'phase':
      return { clip: 'phase', k }
    case 'stagger':
      return { clip: 'stagger', t: clock * 120 }
    case 'dead':
      return { clip: 'defeat', k: Math.min(1, b.t / 132) }
    case 'tell':
      return { clip: `${b.key}.tell`, k }
    case 'act':
      return { clip: `${b.key}.release`, k: Math.min(1, b.t / Math.max(12, Math.min(b.n, 40))) }
    default:
      return k < 0.7 ? { clip: `${b.key}.recover`, k: k / 0.7 } : { clip: 'idle', t: clock * 120 }
  }
}
