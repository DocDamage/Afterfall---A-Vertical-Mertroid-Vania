import { BIT } from '../input/frame.ts'
import { addSoul, clamp, emit, type S } from '../sim/kit.ts'
import { tell } from './state.ts'
import type { Sin } from './sin.ts'

export const courses = [
  'The vertebrae',
  'The collapsing stair',
  'The open maw',
  'The gilded colossus',
  'The inverted storm',
  'The false floor',
  'The red spine',
  'The double',
  'The breaking floe',
  'The ninefold ascent',
]
export const route = (ord: number) => (ord === 46 ? 9 : Math.min(8, Math.max(0, Math.floor((ord - 4) / 5))))
export function startCourse(g: Sin, training = false) {
  g.course = 1
  g.marks = 0
  g.ready = 0
  g.flight = 0
  g.target = 0
  g.training = +training
}
export function obstacle(g: Sin, ord: number) {
  const c = g.training ? 0 : route(ord)
  const i = Math.floor((g.course - 1) / 105)
  const t = (g.course - 1) % 105
  const direction = c === 9 || (c === 4 && i % 2 === 1) ? -1 : 1
  const side = (i + c + g.stage) % 2 ? 1 : -1
  const theme = c === 9 ? 8 - i : c
  const base = side * (i % 3 === 1 ? 2.5 : 5)
  const sway = (Math.abs(52 - t) - 26) / 13
  const lanes = [
    base + sway,
    base + side * (t / 26 - 2),
    side * 3,
    [-6, 0, 6, 0, -6][i % 5]!,
    base,
    base * (t < 26 ? -1 : 1),
    sway * 2.4,
    -base,
    base,
  ]
  const x = lanes[theme]!
  const y = direction * (t - 76) * 0.19
  const cut = g.training ? i % 2 === 1 : theme === 2 || theme === 6 || theme === 7 || i % 3 === 2
  return { c, i, t, x, y, cut, direction, theme, count: c === 9 ? 9 : g.training ? 4 : 5 }
}
// Coordinates are local to the falling encounter. The arena remains intact for the next phase.
export function course(S: S, g: Sin) {
  const { R, fr } = S
  const o = obstacle(g, R.ord)
  if (g.course === 1) tell(S, 'course:' + o.c)
  const steer = fr.x / 127
  if (o.theme === 8) g.wind = clamp(Math.round(g.wind * 0.9 + steer * 19), -180, 180)
  else g.wind = 0
  g.target = clamp(g.target + (o.theme === 8 ? g.wind / 1000 : steer * 0.158), -12, 12)
  if (g.ready) g.ready--
  if (fr.pressed & (BIT.strike | BIT.heavy) && !g.ready) {
    g.ready = 24
    emit(S, 'strike', R.weapon + '.open', g.target, R.cam)
  }
  if (o.t === 76) {
    const on = Math.abs(g.target - o.x) < (o.cut ? 3.5 : 2.5)
    if (on && (!o.cut || g.ready > 0)) {
      g.marks++
      emit(S, 'parry', 'course', o.x, R.cam)
    } else {
      emit(S, 'break', 'crack', o.x, R.cam)
      if (!g.training) R.hp = Math.max(1, R.hp - 1)
    }
  }
  if (++g.course <= 105 * o.count) return
  if (!g.training) {
    addSoul(S, g.marks * 8)
    if (g.marks === o.count) R.aegis++
  }
  tell(
    S,
    'sin:' +
      g.marks +
      ' / ' +
      o.count +
      (g.training
        ? ' · Practice complete'
        : g.marks === o.count
          ? ' · Perfect passage · Barrier earned'
          : ' · Passage complete'),
  )
  g.course = g.ready = g.training = g.wind = 0
}
