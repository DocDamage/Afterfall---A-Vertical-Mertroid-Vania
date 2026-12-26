/** The painter of the Abyss kit (paint.js) for the batch of the game: beasts, ledges, relics, bridges and nests. */
import type { Row } from '../../abyss/kit.ts'
import { worlds, type Sheets } from './art.ts'
import type { Pen } from './pen.ts'

const { sin, cos, PI, floor, min, max } = Math
export const colorOf = (i: number) => worlds[i]![3]
export const glow = (c: Pen, x: number, y: number, r: number, color: string) => c.glow(x, y, r, color)
export const line = (c: Pen, x: number, y: number, u: number, v: number, color: string, width = 3) =>
  c.line(x, y, u, v, color, width)

/** Wing hinges, eyes and standing lines in the pixels of an atlas cell. */
const HINGE = [126, 150, 104, 146, 98, 117, 115, 104, 112]
const EYES = [
  [[-28, 35], [44, 35]], [[-32, -35], [32, -35]], [[0, 0]], [[-49, -68], [50, -68]], [[-44, -52], [44, -52]], [[0, -28]],
  [[-31, -49], [33, -49]], [[38, -70]], [[0, -68]],
] // prettier-ignore
const LEDGE = [125, 127, 125, 120, 120, 124, 116, 114, 110]
const RELIC = [110, 151, 113, 121, 136, 101, 100, 97, 99]
const GAIT = [1, 1.5, 0.45, 1.7, 0.75, 0.6, 0.35, 0.45, 0.85]

export class Painter {
  private readonly s: Sheets
  constructor(s: Sheets) {
    this.s = s
  }
  beast = (c: Pen, i: number, a: number, close = false) => {
    const color = colorOf(i)
    c.save()
    c.translate(0, 8 * sin(a))
    for (let j = -3; j <= 3; j++) {
      c.save()
      c.translate(22 * j, 27)
      c.rotate(PI / 2 - j * 0.095 + 0.22 * sin(2 * a + j))
      c.prop('briar', 61, 0, 133, 31)
      c.restore()
    }
    const hinge = HINGE[i]!
    const part = (l: number, r: number) => this.s.cut(c, 'beasts', i, l, 2, r - l, 336, l - 256, -168, r - l, 336)
    for (const sign of [-1, 1]) {
      c.save()
      const x = sign * (256 - hinge)
      c.translate(x, 0)
      c.scale(0.78 + 0.22 * cos(2 * a), 1)
      c.rotate(sign * 0.12 * sin(2 * a))
      c.translate(-x, 0)
      if (sign < 0) part(1, hinge + 10)
      else part(502 - hinge, 511)
      c.restore()
    }
    // Overlap the moving wings at arena scale so the background cannot show through the shoulders.
    const overlap = close ? 22 : 0
    part(hinge - overlap, 512 - hinge + overlap)
    c.globalCompositeOperation = 'screen'
    for (const [x, y] of EYES[i]!) c.glow(x!, y!, 17 + 12 * sin(a), color)
    c.restore()
  }
  ledge = (c: Pen, i: number, a: number, w: number, open = 0.5 + 0.5 * sin(a)) => {
    const top = LEDGE[i]!
    c.save()
    c.scale(w / 488, min(w / 488, 1))
    const split = top + 47
    this.s.cut(c, 'ledges', i, 4, 2, 504, split - 2, -252, 2 - top, 504, split - 2)
    c.save()
    if (i === 2) c.translate(0, -24 * (1 - open))
    if (i === 1 || i === 4) c.transform(1, 0, 0.065 * sin(a), 1, -3 * sin(a), 0)
    this.s.cut(c, 'ledges', i, 4, split, 504, 338 - split, -252, 47, 504, 338 - split)
    c.restore()
    const color = colorOf(i)
    if (i === 5 || i === 6)
      for (const sign of [-1, 1])
        for (let j = 0; j < 7; j++)
          c.glow(sign * (130 + j * 9), -(17 + 13 * sin(a * 2 + j)), 18, i === 5 ? '#ff9c41' : '#c61c24')
    for (let j = 0; j < 6; j++) {
      const f = (((a / PI + j * 0.37) % 1) + 1) % 1
      const x = 180 * sin(72 * j)
      const up = i === 1 || i === 5 || i === 6
      c.save()
      c.globalAlpha *= 1 - f
      c.glow(x + 14 * sin(a + j), up ? -f * 80 : 50 + f * 130, 9, color)
      if (i === 8 || i === 7) c.prop('drop', x + f * 42, 4 + 60 * f, 6, 11, color)
      c.restore()
    }
    c.restore()
  }
  wild = (c: Pen, i: number, a: number) => {
    c.save()
    c.translate(0, 10 * sin(a))
    for (let j = 0; j < 32; j++) {
      const f = j / 32
      const wave = sin(a * 2 + f * 6) * (1 - f) * GAIT[i]! * 21
      const lift = i === 5 ? sin(a * 2) * f * 8 : 0
      this.s.cut(c, 'wild', i, j * 16, 2, 17, 337, j * 16 - 256, -169 + wave + lift, 17, 337)
    }
    c.restore()
  }
  summon(c: Pen, i: number, a: number) {
    const color = colorOf(i)
    c.save()
    c.scale(0.76, 0.76)
    c.save()
    c.rotate(a)
    c.prop('runes', 0, 0, 414, 414, color)
    c.restore()
    this.beast(c, i, a)
    c.glow(0, 45, 55 + 46 * sin(2 * a), color)
    c.restore()
  }
  relic(c: Pen, i: number, a: number, w: number) {
    c.save()
    c.scale(w / 492, w / 492)
    this.s.tile(c, 'relics', i, -254, -RELIC[i]!, 508, 337)
    const color = colorOf(i)
    if (i === 3) {
      c.save()
      c.translate(0, 55)
      c.rotate(a)
      c.prop('wheel', 0, 0, 126, 126)
      c.restore()
    }
    if (i === 6 || i === 5) c.glow(0, 74, 47 + 33 * sin(2 * a), color)
    for (let j = 0; j < 10; j++) {
      const f = (((a / (PI * 2) + j * 0.21) % 1) + 1) % 1
      const x = (j % 2 ? 1 : -1) * (124 + j * 8) + sin(j + a) * 9
      c.save()
      c.globalAlpha *= 1 - f
      if (i === 0 || i === 2 || i === 8) c.prop('drop', x, 78 + 130 * f, 10, 24, color)
      else c.glow(x, 120 - 170 * f, 13, color)
      c.restore()
    }
    c.restore()
  }
  bridge(c: Pen, i: number, a: number, w: number) {
    c.save()
    c.scale(w / 480, w / 480)
    for (const sign of [-1, 1]) {
      c.save()
      c.translate(sign * 172, 0)
      this.ledge(c, i, a, 148)
      c.restore()
    }
    const trim = this.s.images[`${worlds[i]![0]}-trim`]
    for (let j = -4; j <= 4; j++) {
      c.drawImage(trim, 512, 74, 180, 220, j * 24 - 13, 0, 26, 40)
      c.prop('tassel', j * 24 + 3 * sin(a + j), 48, 13, 46 + 20 * cos(j * 0.42 + a))
    }
    c.restore()
  }
  nest(c: Pen, i: number, a: number, w: number) {
    c.save()
    c.scale(w / 480, w / 480)
    c.save()
    c.translate(0, 77)
    c.scale(0.58, 0.58)
    this.beast(c, i, a)
    c.restore()
    c.drawImage(this.s.images[`${worlds[i]![0]}-trim`], 512, 74, 512, 300, -240, 0, 480, 62)
    c.restore()
  }
  /** One shelf. The plain ones use the stone of the circle, which the game joins without a seam. */
  row(c: Pen, r: Row, t: number, w: number, open: number | undefined, plain: (x0: number, x1: number) => void) {
    const count = max(1, Math.ceil(w / 435))
    const stone = r.kind === 'shelf' || r.kind === 'wind' || r.kind === 'ruin'
    const own = !stone && r.kind !== 'bridge' && r.kind !== 'echo' && r.kind !== 'nest' && !['lift', 'relic', 'pendulum'].includes(r.kind)
    if (stone || (own && count > 1)) plain(-w / 2, w / 2)
    if (stone) return
    for (let j = 0; j < count; j++) {
      if (own && count > 1 && j !== floor(count / 2)) continue
      c.save()
      c.translate(-w / 2 + (w / count) * (j + 0.5), 0)
      if (r.kind === 'bridge' || r.kind === 'echo') this.bridge(c, r.i, t * 2, w / count)
      else if (r.kind === 'nest') this.nest(c, r.i, t * 3, w / count)
      else if (!own) this.relic(c, r.i, t * 2, w / count)
      else this.ledge(c, r.i, t * 2 + r.n, w / count, open)
      c.restore()
    }
  } // prettier-ignore

  /** What a seal asks for, drawn where it is asked. Shapes differ for every circle, so colour never decides alone. */
  mark(c: Pen, i: number, x: number, y: number, size: number, color: string) {
    const glyphs = ['wreath', 'heart', 'arrow', 'scales', 'hourglass', 'spark', 'blade', 'eye', 'diamond'] as const
    c.prop(glyphs[i] ?? 'bell', x, y, size * 2, size * 2, color)
  }
}
