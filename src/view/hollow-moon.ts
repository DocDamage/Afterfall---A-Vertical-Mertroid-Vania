import type { View } from './scene.ts'
import { inkEdges } from './stamp.ts'

export const MOON_ART = 'road/moon.png'
/** The pieces in Skull.zip use a shared 96x94 pivot, except for the two hands.
 * The jaw tracks the tell, the fingers close on release, and the second phase
 * sheds the crown. All motions stop at the same game tick as the damage cue. */
export function moon(
  v: View,
  tick: number,
  x: number,
  floor: number,
  h: number,
  face: number,
  tell: number,
  attack: number,
  rage: boolean,
  flash: number,
  death = 0,
) {
  const tex = v.assets.get(MOON_ART)
  if (!tex) return false
  const calm = v.o.calm
  const t = calm ? 0 : tick / 120
  const k = h / 74,
    sway = calm ? 0 : Math.sin(t * 2.45) * 0.26
  const a = Math.min(1, 4 * (1 - death)),
    fall = calm ? 0 : death ** 2
  const cy = floor + 46 * k + sway - fall * h * 0.63
  const snap = calm ? 0 : Math.sin(Math.PI * attack)
  const jaw = calm ? 0 : Math.sin(t * 4) * 0.084 + tell * 0.83 + snap * 0.46
  function part(row: number, dx = 0, dy = 0, rot = 0, frame = 0) {
    v.b.quad(tex!, 96 * frame, row * 96, 96, 94, x + dx, cy + dy, 96 * k, 94 * k, { a, flash, rot })
  }
  const raised = calm ? 0 : attack > 0 ? (1 - attack) ** 3 : tell ** 2
  const spread = h * (0.86 + raised * 0.08 - snap * 0.44 + fall * 0.33)
  v.kit('glow', x, cy, h * 1.83, h * 1.65, { tint: rage ? 0xee2f65 : 0x955aff, a: 0.43 * a, add: 1 })
  for (const d of [-1, 1]) {
    const px = x + spread * d
    const py = floor + h * (0.3 + raised * 0.42 + 0.055 * Math.sin(t * 3 + d) - fall * 0.67)
    const rot = calm ? 0 : d * (0.3 + raised * 0.35 - snap * 0.89 + death * 2)
    const options = { rot, flipX: d === 1, a, flash }
    v.b.quad(tex, 0, 13 * 96, 57, 64, px, py, 57 * k * 0.84, 64 * k * 0.84, options)
    if (attack > 0) v.b.quad(tex, 0, 14 * 96, 35, 27, px, py + 0.45, 35 * k * 0.84, 27 * k * 0.84, options)
    v.kit('glow', px, py, 3.9, 3.9, { tint: 0xff5341, a: a * (0.15 + 0.62 * tell), add: 1 })
  }
  part(1, 0, -(jaw * 1.38 + fall * h * 0.45), calm ? 0 : death * 0.67)
  if (!calm) inkEdges(v.b, tex, tick, 0, 0, 96, 94, x, cy, k, 1, 1, a)
  part(0)
  part(9)
  part(10)
  if (!rage && !death) {
    part(2)
    part(16)
  } else {
    part(3)
    part(4)
    part(5)
  }
  const pupil = calm ? 0 : Math.min(8, Math.floor((t * 10) % 9))
  if (!death) {
    part(6, face * k, 0, 0, pupil)
    part(7, face * k, 0, 0, pupil)
    if (!calm && t % 4 < 0.5 && !tell && !attack) {
      const blink = Math.min(7, Math.floor((t % 4) * 16))
      part(17, 0, 0, 0, blink)
      part(18, 0, 0, 0, blink)
    }
    for (const d of [-1, 1])
      v.kit('glow', x + d * 21 * k, cy - 0.25, 3, 2.6, {
        tint: rage ? 0xff233b : 0xff802b,
        a: 0.37 + tell * 0.45,
        add: 1,
      })
  } else {
    const drop = calm ? 0 : death
    part(2, drop * 2, drop * 3, drop * 1.05)
    part(15, 0, drop * 1.3, 0)
  }
  return true
}
