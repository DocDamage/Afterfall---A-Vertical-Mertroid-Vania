import { makeTex, type Batch, type Tex } from '../batch.ts'

/** A drawing inside a loaded page. Coordinates count in the pixels of the original sheet. */
export interface Pic { tex: () => Tex | null; x: number; y: number; w: number; h: number; swap?: Map<string, number[]> } // prettier-ignore
export interface Ramp { x0: number; y0: number; x1: number; y1: number; round: boolean; stops: [number, string][]; addColorStop(p: number, c: string): void } // prettier-ignore

const known = new Map<string, number>()
/** `#rgb`, `#rrggbb` or `#rrggbbaa` as alpha, red, green, blue. */
export function colour(s: string): number {
  let v = known.get(s)
  if (v !== undefined) return v
  const h = s.length === 4 ? [...s.slice(1)].map((c) => c + c).join('') : s.slice(1)
  const n = parseInt(h.slice(0, 6), 16)
  const a = h.length > 6 ? parseInt(h.slice(6, 8), 16) : 255
  v = Number.isNaN(n) ? 0 : ((a << 24) | n) >>> 0
  known.set(s, v)
  return v
}

const SIZE = 512
const GLOW = [0, 128, 128, 128] as const
const DISC = [128, 128, 128, 128] as const
const COL = 4
/** One small page for everything without a painting: flat colour, soft light, a disc and the colour ramps of the liquids. */
class Ink {
  private readonly canvas = document.createElement('canvas')
  private readonly g: CanvasRenderingContext2D
  private tex: Tex | null = null
  private dirty = true
  private readonly columns = new Map<string, number>()
  constructor() {
    this.canvas.width = this.canvas.height = SIZE
    const g = (this.g = this.canvas.getContext('2d', { willReadFrequently: true })!)
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 32, 32)
    const soft = g.createRadialGradient(64, 192, 0, 64, 192, 63)
    soft.addColorStop(0, '#fff')
    soft.addColorStop(1, '#fff0')
    g.fillStyle = soft
    g.fillRect(0, 128, 128, 128)
    g.fillStyle = '#fff'
    g.beginPath()
    g.arc(192, 192, 62, 0, 7)
    g.fill()
  }
  /** Column of a ramp, painted once. */
  column(r: Ramp): number {
    const key = r.stops.map(([p, c]) => `${p}${c}`).join()
    let i = this.columns.get(key)
    if (i === undefined) {
      i = this.columns.size % ((SIZE - 256) / COL)
      this.columns.set(key, i)
      const fill = this.g.createLinearGradient(0, 1, 0, SIZE - 1)
      for (const [p, c] of r.stops) fill.addColorStop(p, c)
      this.g.clearRect(256 + i * COL, 0, COL, SIZE)
      this.g.fillStyle = fill
      this.g.fillRect(256 + i * COL, 0, COL, SIZE)
      this.dirty = true
    }
    return 256 + (i + 0.5) * COL
  }
  get(): Tex {
    if (this.tex && !this.dirty) return this.tex
    const im = this.g.getImageData(0, 0, SIZE, SIZE)
    const d = im.data
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3]! / 255
      d[i] = d[i]! * a
      d[i + 1] = d[i + 1]! * a
      d[i + 2] = d[i + 2]! * a
    }
    if (this.tex) {
      this.tex.map.image = im
      this.tex.map.needsUpdate = true
    } else this.tex = makeTex(im, false)
    this.dirty = false
    return this.tex
  }
  drop() {
    this.tex?.map.dispose()
    this.tex?.mat.dispose()
    this.tex = null
  }
}

interface State { m: Float64Array; alpha: number; add: number; fill: string | Ramp; stroke: string | Ramp; width: number } // prettier-ignore
type Point = [number, number]

/**
 * The part of a drawing context that the painters of the Abyss kit use, written as quads into the batch of the game. The
 * kit therefore stays as delivered, and its pictures share one renderer, one camera and one order with everything else.
 */
export class Pen {
  b!: Batch
  private readonly ink = new Ink()
  private m: Float64Array = new Float64Array([1, 0, 0, 1, 0, 0])
  private alpha = 1
  /** Strength of a whole layer. The kit sets its own transparency freely below it. */
  dim = 1
  private add = 0
  private readonly stack: State[] = []
  fillStyle: string | Ramp = '#fff'
  strokeStyle: string | Ramp = '#fff'
  lineWidth = 1
  /** Accepted and ignored: the batch has no such effects, and the kit uses them only as polish. */
  lineCap = 'butt'
  filter = ''
  shadowColor = ''
  shadowBlur = 0
  font = ''
  textAlign = ''
  /** Visible part of the world. Everything outside is skipped before it costs anything. */
  view = [-1e9, -1e9, 1e9, 1e9]
  private path: Point[][] = []
  private oval: [number, number, number, number, number] | null = null
  private readonly q = new Float64Array(16)

  begin(b: Batch, view: [number, number, number, number]) {
    this.b = b
    this.view = view
    this.stack.length = 0
    this.alpha = 1
    this.add = 0
  }
  drop() {
    this.ink.drop()
  }
  /** World position of a pixel, then the size of a pixel. The picture counts downward, the world upward. */
  aim(px: number, py: number, wx: number, wy: number, k: number) {
    this.m.set([k, 0, 0, -k, wx - px * k, wy + py * k])
  }
  /** Maps metres around the feet of a figure, counted upward, onto the present place. */
  get stand(): number[] {
    const m = this.m
    return [m[0]! * 42, m[1]! * 42, -m[2]! * 42, -m[3]! * 42, m[4]!, m[5]!]
  }
  set globalAlpha(v: number) {
    this.alpha = v < 0 ? 0 : v > 1 ? 1 : v
  }
  get globalAlpha() {
    return this.alpha
  }
  set globalCompositeOperation(v: string) {
    this.add = v === 'lighter' ? 1 : v === 'screen' ? 0.85 : 0
  }
  save() {
    this.stack.push({
      m: this.m.slice(),
      alpha: this.alpha,
      add: this.add,
      fill: this.fillStyle,
      stroke: this.strokeStyle,
      width: this.lineWidth,
    })
  }
  restore() {
    const s = this.stack.pop()
    if (!s) return
    this.m = s.m
    this.alpha = s.alpha
    this.add = s.add
    this.fillStyle = s.fill
    this.strokeStyle = s.stroke
    this.lineWidth = s.width
  }
  transform(a: number, b: number, c: number, d: number, e: number, f: number) {
    const m = this.m
    const [m0, m1, m2, m3] = [m[0]!, m[1]!, m[2]!, m[3]!]
    m[4] = m0 * e + m2 * f + m[4]!
    m[5] = m1 * e + m3 * f + m[5]!
    m[0] = m0 * a + m2 * b
    m[1] = m1 * a + m3 * b
    m[2] = m0 * c + m2 * d
    m[3] = m1 * c + m3 * d
  }
  translate(x: number, y: number) {
    const m = this.m
    m[4] = m[4]! + m[0]! * x + m[2]! * y
    m[5] = m[5]! + m[1]! * x + m[3]! * y
  }
  scale(x: number, y: number) {
    const m = this.m
    m[0] = m[0]! * x
    m[1] = m[1]! * x
    m[2] = m[2]! * y
    m[3] = m[3]! * y
  }
  rotate(a: number) {
    const c = Math.cos(a)
    const s = Math.sin(a)
    this.transform(c, s, -s, c, 0, 0)
  }

  /** Packs a colour with the present transparency. */
  private tone(c: number): number {
    return ((Math.round((c >>> 24) * this.alpha * this.dim) << 24) | (c & 0xffffff)) >>> 0
  }
  /** Four corners in local units with their place in the page. */
  private put(t: Tex | null, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, u0: number, v0: number, u1: number, v1: number, u2: number, v2: number, u3: number, v3: number, c: number) {
    const m = this.m
    const q = this.q
    q[0] = m[0]! * x0 + m[2]! * y0 + m[4]!
    q[1] = m[1]! * x0 + m[3]! * y0 + m[5]!
    q[4] = m[0]! * x1 + m[2]! * y1 + m[4]!
    q[5] = m[1]! * x1 + m[3]! * y1 + m[5]!
    q[8] = m[0]! * x2 + m[2]! * y2 + m[4]!
    q[9] = m[1]! * x2 + m[3]! * y2 + m[5]!
    q[12] = m[0]! * x3 + m[2]! * y3 + m[4]!
    q[13] = m[1]! * x3 + m[3]! * y3 + m[5]!
    const v = this.view
    if (Math.max(q[0], q[4], q[8], q[12]) < v[0]! || Math.min(q[0], q[4], q[8], q[12]) > v[2]! || Math.max(q[1], q[5], q[9], q[13]) < v[1]! || Math.min(q[1], q[5], q[9], q[13]) > v[3]!) return
    q[2] = u0
    q[3] = v0
    q[6] = u1
    q[7] = v1
    q[10] = u2
    q[11] = v2
    q[14] = u3
    q[15] = v3
    this.b.free(t, q, c, this.add)
  } // prettier-ignore
  private flat(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, c: number) {
    this.put(this.ink.get(), x0, y0, x1, y1, x2, y2, x3, y3, 8, 8, 24, 8, 8, 24, 24, 24, c)
  } // prettier-ignore
  private stamp(r: readonly [number, number, number, number], x: number, y: number, rx: number, ry: number, c: number) {
    const [u, v, w, h] = r
    this.put(this.ink.get(), x - rx, y - ry, x + rx, y - ry, x - rx, y + ry, x + rx, y + ry, u + 1, v + 1, u + w - 1, v + 1, u + 1, v + h - 1, u + w - 1, v + h - 1, c)
  } // prettier-ignore

  drawImage(p: Pic | undefined, ...n: number[]) {
    if (!p) return
    const whole = n.length < 8
    const [sx, sy, sw, sh] = whole ? [0, 0, p.w, p.h] : [n[0]!, n[1]!, n[2]!, n[3]!]
    const [x, y, w, h] = whole ? [n[0]!, n[1]!, n[2] ?? p.w, n[3] ?? p.h] : [n[4]!, n[5]!, n[6]!, n[7]!]
    const cell = p.swap?.get(`${sx},${sy}`)
    if (cell) return this.image(p.tex(), cell[0]!, cell[1]!, cell[2]!, cell[3]!, x, y, w, h)
    this.image(p.tex(), p.x + sx, p.y + sy, sw, sh, x, y, w, h)
  }
  image(t: Tex | null, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number) {
    const e = 0.5
    const u0 = sx + e
    const v0 = sy + e
    const u1 = sx + sw - e
    const v1 = sy + sh - e
    this.put(t, x, y, x + w, y, x, y + h, x + w, y + h, u0, v0, u1, v0, u0, v1, u1, v1, this.tone(0xffffffff))
  }

  // Straight shapes

  /** Soft light. The kit builds a gradient for each of its thousand sparks, here it is one drawing. */
  glow(x: number, y: number, r: number, c: string) {
    if (r > 0) this.stamp(GLOW, x, y, r * 1.02, r * 1.02, this.tone(colour(c)))
  }
  line(x: number, y: number, u: number, v: number, c: string, width = 3) {
    this.segment(x, y, u, v, width, this.tone(colour(c)))
  }
  private segment(x: number, y: number, u: number, v: number, width: number, c: number) {
    const l = Math.hypot(u - x, v - y)
    if (l < 1e-6 || !(width > 0)) return
    const nx = (-(v - y) / l) * (width / 2)
    const ny = ((u - x) / l) * (width / 2)
    this.flat(x + nx, y + ny, u + nx, v + ny, x - nx, y - ny, u - nx, v - ny, c)
  }
  fillRect(x: number, y: number, w: number, h: number) {
    const f = this.fillStyle
    if (typeof f === 'string') return this.flat(x, y, x + w, y, x, y + h, x + w, y + h, this.tone(colour(f)))
    if (f.round) return this.glow(x + w / 2, y + h / 2, Math.min(w, h) / 2, f.stops[0]![1])
    this.shade(f, x, y, x + w, y, x, y + h, x + w, y + h)
  }
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): Ramp {
    return ramp(x0, y0, x1, y1, false)
  }
  createRadialGradient(x0: number, y0: number, _r0: number, _x1: number, _y1: number, r1: number): Ramp {
    return ramp(x0, y0, r1, 0, true)
  }
  /** One quad under a linear ramp. The place in the ramp is found per corner and the card fills in the rest. */
  private shade(f: Ramp, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) {
    const dx = f.x1 - f.x0
    const dy = f.y1 - f.y0
    const l = dx * dx + dy * dy || 1
    const at = (x: number, y: number) => 1 + (SIZE - 2) * Math.max(0, Math.min(1, ((x - f.x0) * dx + (y - f.y0) * dy) / l))
    const u = this.ink.column(f)
    this.put(this.ink.get(), x0, y0, x1, y1, x2, y2, x3, y3, u, at(x0, y0), u, at(x1, y1), u, at(x2, y2), u, at(x3, y3), this.tone(0xffffffff))
  } // prettier-ignore

  // Paths

  beginPath() {
    this.path = []
    this.oval = null
  }
  closePath() {
    const p = this.path.at(-1)
    if (p?.length) p.push([p[0]![0], p[0]![1]])
  }
  moveTo(x: number, y: number) {
    this.path.push([[x, y]])
  }
  lineTo(x: number, y: number) {
    if (!this.path.length) this.path.push([])
    this.path.at(-1)!.push([x, y])
  }
  private last(): Point {
    return this.path.at(-1)?.at(-1) ?? [0, 0]
  }
  bezierCurveTo(ax: number, ay: number, bx: number, by: number, x: number, y: number) {
    const [x0, y0] = this.last()
    for (let i = 1; i <= 8; i++) {
      const t = i / 8
      const k = 1 - t
      this.lineTo(
        k * k * k * x0 + 3 * k * k * t * ax + 3 * k * t * t * bx + t * t * t * x,
        k * k * k * y0 + 3 * k * k * t * ay + 3 * k * t * t * by + t * t * t * y,
      )
    }
  }
  quadraticCurveTo(ax: number, ay: number, x: number, y: number) {
    const [x0, y0] = this.last()
    for (let i = 1; i <= 6; i++) {
      const t = i / 6
      const k = 1 - t
      this.lineTo(k * k * x0 + 2 * k * t * ax + t * t * x, k * k * y0 + 2 * k * t * ay + t * t * y)
    }
  }
  arc(x: number, y: number, r: number, a0: number, a1: number) {
    if (Math.abs(a1 - a0) > 6.2) return this.ellipse(x, y, r, r)
    for (let i = 0; i <= 12; i++) {
      const a = a0 + ((a1 - a0) * i) / 12
      if (i) this.lineTo(x + r * Math.cos(a), y + r * Math.sin(a))
      else this.moveTo(x + r * Math.cos(a), y + r * Math.sin(a))
    }
  }
  /** The kit draws whole ellipses only. */
  ellipse(x: number, y: number, rx: number, ry: number, ..._rest: number[]) {
    this.oval = [x, y, rx, ry, 0]
  }
  /** Shapes that the kit cuts stay inside their outline within a few pixels, so nothing has to be cut here. */
  clip() {}

  stroke() {
    const c = this.tone(typeof this.strokeStyle === 'string' ? colour(this.strokeStyle) : 0xffffffff)
    const w = this.lineWidth
    if (this.oval) {
      const [x, y, rx, ry] = this.oval
      const size = Math.max(rx, ry) * Math.hypot(this.m[0]!, this.m[1]!)
      const n = Math.max(8, Math.min(48, Math.round(8 + size * 6)))
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2
        const b = ((i + 1.06) / n) * Math.PI * 2
        this.segment(x + rx * Math.cos(a), y + ry * Math.sin(a), x + rx * Math.cos(b), y + ry * Math.sin(b), w, c)
      }
    }
    for (const p of this.path)
      for (let i = 1; i < p.length; i++) this.segment(p[i - 1]![0], p[i - 1]![1], p[i]![0], p[i]![1], w, c)
  }
  fill() {
    const f = this.fillStyle
    if (this.oval) {
      const [x, y, rx, ry] = this.oval
      if (typeof f === 'string') this.stamp(DISC, x, y, rx * 1.02, ry * 1.02, this.tone(colour(f)))
      else {
        // An eyeball: the rim, then its light towards the middle.
        const at = f.stops.map((s) => s[1])
        this.stamp(DISC, x, y, rx * 1.02, ry * 1.02, this.tone(colour(at.at(-1)!)))
        this.stamp(DISC, x, y, rx * 0.86, ry * 0.94, this.tone(colour(at[Math.floor(at.length / 2)]!)))
        this.stamp(GLOW, x, y, rx * 0.8, ry * 1.1, this.tone(colour(at[0]!)))
      }
    }
    for (const p of this.path) if (p.length > 2) this.area(p, f)
  }
  /** Fills a band between two edges, or anything that is seen whole from its middle. */
  private area(p: Point[], f: string | Ramp) {
    const quad = (a: Point, b: Point, c: Point, d: Point) => {
      if (typeof f === 'string') this.flat(a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1], this.tone(colour(f)))
      else this.shade(f, a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1])
    }
    let far = 0
    for (let i = 1; i < p.length; i++) if (p[i]![0] > p[far]![0]) far = i
    const top = p.slice(0, far + 1)
    let low = p.slice(far).reverse()
    if (low[0]![0] > top[0]![0]) low = [top[0]!, ...low]
    const flow = (q: Point[]) => q.every((v, i) => !i || v[0] >= q[i - 1]![0] - 1e-6)
    if (p.length > 24 && flow(top) && flow(low)) {
      const x0 = top[0]![0]
      const x1 = top.at(-1)![0]
      const n = Math.min(48, Math.ceil(top.length / 2.4))
      const at = (q: Point[], x: number, from: { i: number }): Point => {
        while (from.i < q.length - 2 && q[from.i + 1]![0] < x) from.i++
        const a = q[from.i]!
        const b = q[from.i + 1] ?? a
        const k = b[0] > a[0] ? Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))) : 1
        return [x, a[1] + (b[1] - a[1]) * k]
      }
      const i = { i: 0 }
      const j = { i: 0 }
      let a = at(top, x0, i)
      let c = at(low, x0, j)
      for (let k = 1; k <= n; k++) {
        const x = x0 + ((x1 - x0) * k) / n
        const b = at(top, x, i)
        const d = at(low, x, j)
        quad(a, b, c, d)
        a = b
        c = d
      }
      return
    }
    let mx = 0
    let my = 0
    for (const v of p) {
      mx += v[0] / p.length
      my += v[1] / p.length
    }
    const mid: Point = [mx, my]
    for (let i = 0; i < p.length; i += 2) quad(p[i]!, p[(i + 1) % p.length]!, mid, p[(i + 2) % p.length]!)
  }
  /** Words belong to the interface, which knows the language, the size and the bound keys. */
  fillText() {}
}
const ramp = (x0: number, y0: number, x1: number, y1: number, round: boolean): Ramp => ({
  x0,
  y0,
  x1,
  y1,
  round,
  stops: [],
  addColorStop(p, c) {
    this.stops.push([p, c])
  },
})
