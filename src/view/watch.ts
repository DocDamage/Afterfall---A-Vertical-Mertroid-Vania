import type { View } from './scene.ts'
import type { S } from '../sim/kit.ts'
import { inkEdges } from './stamp.ts'

import { clips } from '../content/watch.ts'
type Clip = keyof typeof clips
export const watchFiles = [...Object.keys(clips), 'furniture', 'home'].map((k) => 'road/watch/' + k + '.png')
const locals: Clip[] = ['camp', 'music', 'cook', 'thief', 'sentry', 'bishop', 'kit', 'keeper', 'ferry']
const visitors: Clip[] = ['bard', 'music', 'butcher', 'keeper', 'heavy', 'camp', 'imp', 'eye', 'sentry']

export function figure(v: View, S: S, key: Clip, x: number, ground: number, size: number, mirror = false, row = 0) {
  if (Math.abs(x - v.x) > v.vw / 2 + size || !v.onView(ground, size + 1)) return
  const tex = v.assets.get('road/watch/' + key + '.png')
  if (!tex) return
  const [w, h, , count, delay] = clips[key]
  const tick = S.R.act,
    t = v.o.calm ? 0 : Math.floor(tick / delay + Math.abs(x))
  const sx = (t % (row === 2 && (key === 'twisted' || key === 'damned') ? 6 : count)) * w,
    sy = row * h
  const scale = size / h,
    y = ground + size / 2
  if (!v.o.calm && !['blue', 'flame', 'stall'].includes(key))
    inkEdges(v.b, tex, tick, sx, sy, w, h, x, y, scale, mirror ? -1 : 1, 1, 0.85)
  v.b.quad(tex, sx, sy, w, h, x, y, w * scale, size, { flipX: mirror, a: 0.96 })
}

export function watch(v: View, S: S, id: string, c: number, by: number) {
  if (c < 0 || c > 8) return
  const night = id.startsWith('rest.')
  if (night) {
    const kit = locals[c]!
    const furniture = v.assets.get('road/watch/furniture.png')
    if (c === 3 || c === 7) {
      v.b.quad(v.assets.get('road/watch/home.png'), 192, 0, 96, 96, -8, by + 3, 6, 6, { a: 0.61 })
      v.b.quad(furniture, 132, 228, 33, 36, -9, by + 1.1, 2, 2.2)
    }
    if (c === 7) v.b.quad(furniture, 223, 232, 37, 94, -6, by + 2, 1.58, 4)
    if (c === 6 || c === 4) v.b.quad(furniture, 320, 390, 64, 27, -9.1, by + 0.58, 2.7, 1.16)
    if (c === 3) figure(v, S, 'stall', 6.3, by, 4.7)
    figure(v, S, kit, -5, by + 0.04, kit === 'ferry' ? 3.7 : 3.25, false, kit === 'music' ? 2 : 0)
    const fire = c === 0 || c === 8 ? 'blue' : c === 5 ? 'skull' : 'flame'
    v.kit('glow', -2.5, by + 1, 4.8, 4.5, { tint: fire === 'blue' ? 0x51d8fa : 0xff9940, add: 1, a: 0.41 })
    figure(v, S, fire, -2.5, by, fire === 'skull' ? 1.9 : 1.62)
  } else if (id.startsWith('walk.')) {
    const n = Number(id.slice(-1))
    const x = (n % 2 === 0 ? -1 : 1) * 38
    if (n === 0 || n === 4) figure(v, S, visitors[c]!, x, by + 10, 3.1, x > 0, c === 1 ? 1 : 0)
    if (n === 1 || n === 5) figure(v, S, locals[c]!, x, by + 10, 3.15, x > 0, c === 0 ? 2 : 0)
    if (n === 2 && c === 4) figure(v, S, 'devil', -33, by + 11, 2.8)
    if (n === 3)
      figure(
        v,
        S,
        (['statue', 'tree', 'bones', 'statue2', 'mine', 'statue', 'bones', 'statue2', 'krampus'] as const)[c]!,
        x + 4,
        by + 10,
        c === 4 ? 2.2 : 5.2,
      )
    if (n === 3) figure(v, S, c === 5 ? 'skull' : c % 2 === 0 ? 'blue' : 'flame', x, by + 10, 1.7)
  }
}
