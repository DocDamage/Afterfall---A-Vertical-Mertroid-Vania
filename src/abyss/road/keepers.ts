import { box, clamp, emit, hitBox, type S } from '../../sim/kit.ts'
import { threaten, type Contact } from '../../sim/combat.ts'
import type { Foe } from '../../sim/types.ts'
import { tell } from '../state.ts'
import { BIT } from '../../input/frame.ts'

export const names = [
  'The Blind Bellringer',
  'The Portrait Widow',
  'The Pallbearer',
  'The Postmaster',
  'The Other Courier',
  'The Redactor',
]
export const faceOf: Record<string, number> = {
  redpost: 3,
  'verse.0': 0,
  'verse.1': 1,
  'verse.4': 2,
  'verse.6': 4,
  'verse.8': 5,
}
export function keeper(S: S, f: Foe) {
  const live = S.R.af?.ab?.sin?.road?.live
  return f.tag === 'road' && f.seq === 0 && live ? faceOf[live.id] : undefined
}
export function keeperTick(S: S, f: Foe, list: Contact[]) {
  const n = keeper(S, f)
  if (n === undefined) return false
  const { P, R, fr } = S,
    road = R.af!.ab!.sin!.road!,
    L = road.live!
  const rage = f.hp <= f.max / 2
  const near = Math.abs(f.x - P.x) < 20
  if (!near) return true
  const duel = (road.duel ??= { tick: 0, aim: P.x, phase: false, repeat: 0, high: 0, low: 0 })
  const t = ++duel.tick
  if (t === 1)
    tell(
      S,
      'sin:' +
        names[n] +
        ' · ' +
        (n === 3 && S.G.af?.ab?.atlas?.ledger?.hero === 'ember'
          ? 'I remember every square of you.'
          : [
              'Sound draws the hammer. Ring a bell.',
              'Break the frames to trap her.',
              'Stay above the procession.',
              'Evade the stamp or lose your dash.',
              'Your own habits give you away.',
              'Parry the final stroke.',
            ][n]!),
    )
  if (rage && !duel.phase) {
    duel.phase = true
    emit(S, 'shatter', 'guard', f.x, f.y)
    R.freeze = 10
  }
  if (f.mode !== 'tell' && f.mode !== 'act' && fr.pressed & BIT.strike) {
    if (P.sup) duel.low++
    else duel.high++
  }
  const grounded = P.sup !== null
  if (n === 0 && f.mode !== 'tell' && f.mode !== 'act') {
    const bell = S.ev.find((e) => e.kind === 'af' && e.id.startsWith('abyss.road.hit'))
    if (bell) {
      duel.aim = bell.x
      duel.repeat = t + 185
    } else if (t > duel.repeat && (P.atk || P.dash || (grounded && Math.abs(P.vx) > 2))) duel.aim = P.x
  }
  if (f.mode === 'stagger') {
    f.t = Math.min(48, f.t) - 1
    f.x = clamp(f.x + f.vx / 120, f.x0, f.x1)
    f.vx *= 0.94
    if (f.t <= 0) {
      f.mode = 'recover'
      f.t = 22
    }
    return true
  }
  const target = n === 0 ? duel.aim : P.x
  const gap = Math.abs(f.x - target)
  if (f.mode === 'recover') {
    if (--f.t <= 0) {
      f.mode = 'idle'
      f.t = 0
    }
    return true
  }
  if (f.mode !== 'tell' && f.mode !== 'act') {
    f.face = target >= f.x ? 1 : -1
    const speed = n === 2 ? 5.8 : n === 4 ? 6.5 : 3.3
    if (gap > 2.5) f.x = clamp(f.x + (f.face * (speed + (rage ? 1.7 : 0))) / 120, f.x0, f.x1)
    if (gap < 3.3 || ++f.t >= 125) {
      f.mode = 'tell'
      f.t = rage ? 52 : 76
      if (n !== 0) duel.aim = P.x
      if (n === 1) {
        const side = P.x < 0 ? -1 : 1
        const frame = side < 0 ? 0 : 1
        if (!L.v[frame]) {
          f.px = f.x = side * 13
          f.face = P.x > f.x ? 1 : -1
          emit(S, 'spawn', 'portrait', f.x, f.y)
        }
      }
      if (n === 4) duel.aim = clamp(P.x + P.vx * 0.32, -19, 19)
      duel.aim = clamp(duel.aim, -20, 20)
      if (n === 2) duel.aim = 0
      emit(S, 'bell', 'road.bell', duel.aim, f.sy + 1)
    }
    return true
  }
  if (f.mode === 'tell') {
    if (--f.t > 0) return true
    f.mode = 'act'
    f.t = 22
    emit(S, 'shatter', 'stamp', duel.aim, f.sy + 1)
  }
  const { w, h, y } = dangerOf(n, duel.high > duel.low, rage)
  const positions = n === 5 && rage ? [duel.aim, -duel.aim] : [duel.aim]
  for (const x of positions) {
    const b = box(x, f.sy + y, w, h)
    threaten(S, list, (q) => hitBox(q, b), {
      id: 'imprint.' + n,
      dmg: 1,
      x,
      y: f.sy + y,
      parry: true,
      kind: 'strike',
      onHit: () => {
        if (n === 3) {
          P.dashCd = Math.max(P.dashCd, 175)
          tell(S, 'sin:Sealed · Dash suspended')
        }
      },
      onParry: () => {
        f.mode = 'stagger'
        f.t = 47
        if (n === 5) f.hp = Math.max(1, f.hp - 60)
      },
    })
  }
  if (--f.t <= 0) {
    f.mode = 'recover'
    f.t = rage ? 44 : 68
  }
  return true
}
export function dangerOf(n: number, high: boolean, rage: boolean) {
  if (n === 2) return { w: 37, h: 1.5, y: 0.75 }
  if (n === 4 && high) return { w: 7, h: 5, y: 4.7 }
  if (n === 0) return { w: rage ? 7 : 5, h: 2.5, y: 1.25 }
  return { w: rage ? 4.5 : 3.4, h: n === 4 ? 1.7 : 7, y: n === 4 ? 0.85 : 3.5 }
}
