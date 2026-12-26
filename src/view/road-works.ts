import { pool } from './illustrations.ts'
import { cellOf, CELL_H, CELL_W } from '../abyss/cells.ts'
import { kit } from '../abyss/kit.ts'
import type { Look } from './batch.ts'
import { PARTS, type PartName } from './road-parts.ts'
import type { View } from './scene.ts'

/** Painted parts of the long road. Everything on this page was made by tools/road/works.mjs. */
export const WORKS = 'road/works.webp'
export { PARTS, type PartName }
/** Places of the nine circles, from the first to the last. */
export const CIRCLES: readonly string[] = kit.Descent.worlds.map((w) => w[0]!)

export const GOLD = 0xffd37b
export const CORAL = 0xff6558
export const CYAN = 0x89fff1
export const IVORY = 0xfff1cf
export const INK = 0x0b0814
/** Light of each circle on its machines. The last one belongs to the Nadir. */
export const TINT = [0x9fdcff, 0xf2a7d0, 0xc7d17c, 0xffcd72, 0xff8d64, 0xca9af5, 0xf0606c, 0x8be7cb, 0xb7e6ff, 0xffd9a0]
/** Metal of the frames. */
const METAL = [0x8fc4b4, 0xf0c288, 0xd9e0c0, 0xffcf62, 0xc98a6a, 0xc4a2ee, 0xd98a6c, 0xd6ecf2, 0xa9d4ee, 0xf0c478]
/** Deep and bright colour of what fills the basins. */
export const LIQUID: [number, number][] = [
  [0x0f4a63, 0x8fe6f2], [0x6b2857, 0xffb7dc], [0x35501c, 0xd3ec7a], [0x7a4a12, 0xffe08a], [0x6a1420, 0xff8a72],
  [0x45206e, 0xd9b2ff], [0x5e0d1c, 0xff7a78], [0x1d4f63, 0xb4f4ea], [0x1c4d74, 0xd6f4ff], [0x5a3a1c, 0xffdf9e],
] // prettier-ignore

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}
const wrap = (v: number, n: number) => ((v % n) + n) % n
const sheet = (v: View) => v.assets.get(WORKS)

/** One painted part around its middle. */
export function part(v: View, n: PartName, x: number, y: number, w: number, h: number, o: Look = {}) {
  const [a, b, c, d] = PARTS[n]
  v.b.quad(sheet(v), a, b, c, d, x, y, w, h, o)
}
/** The same with the height that belongs to its width, standing on its lower edge. */
export function stand(v: View, n: PartName, x: number, foot: number, w: number, o: Look = {}) {
  const [, , c, d] = PARTS[n]
  part(v, n, x, foot + (w * d) / c / 2, w, (w * d) / c, o)
}
/** Repeats a part along a line. `scale` is its size in metres per pixel, `run` moves it along the way. */
export function strip(v: View, n: PartName, ax: number, ay: number, bx: number, by: number, scale: number, o: Look & { run?: number; upright?: boolean; thick?: number } = {}) {
  const [px, py, pw, ph] = PARTS[n]
  const { upright = false, run = 0, thick = 1, ...look } = o
  const tex = sheet(v)
  const l = Math.hypot(bx - ax, by - ay)
  if (l < 0.02 || !tex) return
  const [ux, uy] = [(bx - ax) / l, (by - ay) / l]
  const rot = Math.atan2(uy, ux) + (upright ? Math.PI / 2 : 0)
  const [len, across] = upright ? [ph, pw] : [pw, ph]
  const each = len * scale
  const wide = across * scale * thick
  let at = -wrap(run, each)
  while (at < l - 1e-3) {
    const from = Math.max(0, -at)
    const to = Math.min(each, l - at)
    const mid = at + (from + to) / 2
    const s = [from / scale, (to - from) / scale] as const
    if (upright) {
      // The upper end of the picture lies at the end of the line.
      v.b.quad(tex, px, py + ph - s[0] - s[1], pw, s[1], ax + ux * mid, ay + uy * mid, wide, to - from, { ...look, rot: rot - Math.PI })
    } else v.b.quad(tex, px + s[0], py, s[1], ph, ax + ux * mid, ay + uy * mid, to - from, wide, { ...look, rot })
    at += each
  }
} // prettier-ignore
/** A painted cell of the common sheets. */
export function cell(v: View, key: string, i: number, x: number, y: number, w: number, h = (w * CELL_H) / CELL_W, o: Look = {}) {
  const q = cellOf(key, i)
  v.b.quad(v.assets.get(q.page), q.x * CELL_W + 2, q.y * CELL_H + 2, 508, 337, x, y, w, h, o)
} // prettier-ignore
/** Prop of the place itself: its pillar, lamp, arch or tower. */
export function prop(v: View, world: string, k: 'local' | 'hanging' | 'arch' | 'landmark', x: number, foot: number, h: number, o: Look = {}) {
  const sc = v.assets.scene(world)
  const f = sc?.props.frames[k]
  if (!sc || !f) return
  v.b.quad(v.assets.get(`art/${sc.world}/${sc.props.file}`), f[0], f[1], f[2], f[3], x, foot + h / 2, (h * f[2]) / f[3], h, o)
} // prettier-ignore

/** A distant ruin whose foot dissolves in the haze, so that nothing seems to hang in the air. */
export function ruin(v: View, world: string, k: 'arch' | 'landmark', x: number, foot: number, h: number, o: Look = {}) {
  const sc = v.assets.scene(world)
  const f = sc?.props.frames[k]
  if (!sc || !f) return
  const tex = v.assets.get(`art/${sc.world}/${sc.props.file}`)
  const w = (h * f[2]) / f[3]
  const band = (from: number, to: number, a: number) =>
    v.b.quad(tex, f[0], f[1] + f[3] * from, f[2], f[3] * (to - from), x, foot + h * (1 - (from + to) / 2), w, h * (to - from), { ...o, a: (o.a ?? 1) * a }) // prettier-ignore
  const solid = 0.52
  const n = 12
  band(0, solid, 1)
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    band(solid + ((1 - solid) * i) / n, solid + ((1 - solid) * (i + 1)) / n, 1 - t * t * (3 - 2 * t))
  }
}

/** Pixels from the upper edge of a cell to the line on which one stands. */
const FLOOR: Record<string, number[]> = {
  ledges: [127, 128, 127, 120, 121, 124, 119, 116, 113],
  relics: [110, 151, 110, 119, 136, 101, 100, 94, 95],
  organic: [152, 151, 137, 120, 117, 122, 121, 114, 113],
  flesh: [124, 122, 123, 115, 115, 116, 111, 111, 111],
}
/** A shelf out of one painted ledge, or several side by side when it is long. */
export function ledge(v: View, key: string, i: number, x: number, y: number, w: number, o: Look = {}, sway = 0) {
  const n = Math.max(1, Math.round(w / 5.4))
  const each = w / n
  const k = each / 484
  const top = FLOOR[key]![i]!
  // Small ledges keep some body, large ones do not hang into the way below.
  const up = Math.max(0.0074, Math.min(0.0112, k))
  for (let j = 0; j < n; j++) {
    const at = x - w / 2 + each * (j + 0.5)
    cell(v, key, i, at + sway * 0.02 * (j + 1), y + (top - 170.5) * up, 512 * k, 341 * up, { ...o, flipX: j % 2 === 1 })
  }
}

/** Chain from one point to another. */
export const chain = (v: View, ax: number, ay: number, bx: number, by: number, o: Look = {}) =>
  strip(v, 'chain', ax, ay, bx, by, 0.0094, { ...o, upright: true })

/** Painted door: a panel of the circle in a riveted frame, with its medallion. */
export function door(v: View, c: number, x0: number, y0: number, x1: number, y1: number, k = 1) {
  const w = x1 - x0
  const h = y1 - y0
  const tall = h > w
  const mx = (x0 + x1) / 2
  const my = (y0 + y1) / 2
  const metal = METAL[c]!
  v.fill(x0, y0, x1, y1, 0x120a14, k)
  if (tall) strip(v, `doorV${c}` as PartName, mx, y0, mx, y1, w / PARTS.doorV0[2], { upright: true, a: k })
  else strip(v, `doorH${c}` as PartName, x0, my, x1, my, h / PARTS.doorH0[3], { a: k })
  const s = 0.0088
  const t = { tint: metal, a: k }
  // The frame: long sides first, then the ends over them.
  if (tall) {
    for (const x of [x0, x1]) strip(v, 'beam', x, y0, x, y1, s, t)
    for (const y of [y0 + 0.08, y1 - 0.08]) strip(v, 'beam', x0 - 0.16, y, x1 + 0.16, y, s, { ...t, thick: 1.25 })
  } else {
    for (const y of [y0 + 0.1, y1 - 0.1]) strip(v, 'beam', x0, y, x1, y, s, t)
    for (const x of [x0 + 0.08, x1 - 0.08]) strip(v, 'beam', x, y0 - 0.06, x, y1 + 0.06, s, { ...t, thick: 1.25 })
  }
  const long = Math.max(w, h)
  const size = Math.min(1.7, Math.min(w, h) + 0.55)
  const n = Math.max(1, Math.round(long / 9))
  for (let i = 0; i < n; i++) {
    const at = ((i + 0.5) / n - 0.5) * long
    const [x, y] = tall ? [mx, my + at] : [mx + at, my]
    v.kit('glow', x, y, size * 2.6, size * 2.6, { tint: TINT[c]!, a: 0.34 * k, add: 1 })
    part(v, `boss${c}` as PartName, x, y, size, size, { a: k })
  }
}

/** Thorns, teeth, glass or ice along a floor. `g` is −1 where they grow from above. */
export function spikes(v: View, c: number, x0: number, x1: number, y0: number, h: number, g = 1) {
  const s = Math.max(0.0088, h / 104)
  const [px, py, pw, ph] = PARTS[`spike${c}` as PartName]
  const tex = sheet(v)
  const each = pw * s
  const tall = ph * s
  const y = g > 0 ? y0 - 0.08 + tall / 2 : y0 + h + 0.08 - tall / 2
  v.fill(x0, g > 0 ? y0 : y0 + h * 0.6, x1, g > 0 ? y0 + h * 0.4 : y0 + h, 0x16060e, 0.55)
  const start = Math.floor(x0 / each)
  for (let k = start; k * each < x1; k++) {
    const a = Math.max(x0, k * each)
    const b = Math.min(x1, (k + 1) * each)
    if (b - a > 0.02 && a < v.x + v.vw && b > v.x - v.vw)
      v.b.quad(tex, px + (a - k * each) / s, py, (b - a) / s, ph, (a + b) / 2, y, b - a, tall, { flipY: g < 0 })
  }
  // One red gleam says the same in every circle.
  const tip = g > 0 ? y0 + h : y0
  for (let x = x0 + 1; x < x1; x += 3.2) v.kit('glow', Math.min(x, x1 - 0.8), tip, 4, 1.3, { tint: CORAL, a: 0.3, add: 1 }) // prettier-ignore
  if (v.o.contrast)
    for (let x = x0; x < x1 - 0.1; x += 0.7) {
      const m = y0 + (g > 0 ? 0 : h)
      v.line(x, m, x + 0.35, m + g * h, 0.09, CORAL, 1)
      v.line(x + 0.35, m + g * h, Math.min(x1, x + 0.7), m, 0.09, CORAL, 1)
    }
}

/** Direction in which a danger grows. */
export type Edge = 'up' | 'down' | 'left' | 'right'
/** Water, fire or darkness that fills a whole room. */
export function flood(v: View, look: string, c: number, b: { x0: number; y0: number; x1: number; y1: number }, edges: Edge[], t: number) {
  const { x0, y0, x1, y1 } = b
  const [deep, light] = LIQUID[c]!
  const fire = look === 'fire'
  const dark = look === 'dark'
  // Fire and smoke end in tongues, so their body stays a little behind the limit.
  const back = fire ? 1.1 : dark ? 1.5 : 0
  const at = (e: Edge) => (edges.includes(e) ? back : 0)
  if(dark)part(v,'shade',(x0+x1)/2,(y0+y1)/2,x1-x0,y1-y0,{tint:0x180e31,a:.96})
  else {
    pool(v,fire,x0+at('left'),y0+at('down'),x1-at('right'),y1-at('up'),.76,edges.includes('down'))
    v.fill(x0,y0,x1,y1,fire?0x7a1d10:deep,.16)
  }
  if (!dark) caustics(v, x0, Math.max(y0, v.y - v.vh), x1, Math.min(y1, v.y + v.vh), t * (fire ? 3 : 1.4), fire ? 0xff9a3c : light, fire ? 0.22 : 0.2)
  else
    for (let i = 0; i < 14; i++) {
      // Whatever lives in it looks back.
      const x = x0 + hash(i * 3 + 1) * (x1 - x0)
      const y = y0 + hash(i * 5 + 2) * (y1 - y0)
      const lid = v.o.calm ? 1 : Math.max(0.08, Math.min(1, 6 * Math.abs(Math.sin(t * 0.4 + i * 1.9)) - 0.4))
      for (const d of [-0.24, 0.24]) {
        v.kit('glow', x + d, y, 0.7, 0.5, { tint: 0xc9a0ff, a: 0.5 * lid, add: 1 })
        part(v,'eye', x + d, y, 0.36, 0.22 * lid, { tint: 0xf4e6ff, a: 0.9 })
      }
    }
  const n: PartName = fire ? 'flames' : dark ? 'shade' : 'surface'
  const s = fire ? 0.017 : dark ? 0.019 : 0.0135
  const thick = PARTS[n][3] * s
  const o = { tint: fire || dark ? 0xffffff : light, a: 1 }
  const lift = fire || dark ? 0.5 - thick / 2 : -0.28 * thick
  for (const e of edges)
    for (const k of fire || dark ? [0, 1] : [0]) {
      const run = t * (fire ? 1.6 : 0.8) * (k ? -1.3 : 1) + k * 3.1
      const q = { ...o, a: k ? 0.6 : 1, run, add: fire && k ? 0.6 : 0 }
      const l = lift + (k ? 0.35 : 0)
      if (e === 'up') strip(v, n, x0, y1 + l, x1, y1 + l, s, q)
      else if (e === 'down') strip(v, n, x1, y0 - l, x0, y0 - l, s, q)
      else if (e === 'right') strip(v, n, x1 + l, y1, x1 + l, y0, s, q)
      else strip(v, n, x0 - l, y0, x0 - l, y1, s, q)
    }
  const glow = fire ? 0xff8a3a : dark ? 0x7a4ac0 : light
  for (const e of edges) {
    const side = e === 'left' || e === 'right'
    const len = side ? y1 - y0 : x1 - x0
    for (let k = 1.5; k < len; k += 5) {
      const [x, y] = side ? [e === 'left' ? x0 : x1, y0 + k] : [x0 + k, e === 'up' ? y1 : y0]
      v.kit('glow', x, y, side ? 4 : 8, side ? 8 : 4, { tint: glow, a: 0.34, add: 1 })
    }
  }
  // The exact limit is always one clear line.
  for (const e of edges) {
    const w = v.o.contrast ? 0.16 : 0.07
    if (e === 'up' || e === 'down') v.line(x0, e === 'up' ? y1 : y0, x1, e === 'up' ? y1 : y0, w, fire ? 0xffe9a8 : dark ? 0xcaa4ff : IVORY, 0.85)
    else v.line(e === 'left' ? x0 : x1, y0, e === 'left' ? x0 : x1, y1, w, fire ? 0xffe9a8 : dark ? 0xcaa4ff : IVORY, 0.85)
  }
} // prettier-ignore

/** Web of light, in two layers that drift apart. */
function caustics(v: View, x0: number, y0: number, x1: number, y1: number, t: number, tint: number, a: number) {
  const [px, py, pw, ph] = PARTS.caustic
  const tex = sheet(v)
  if (x1 <= x0 || y1 <= y0) return
  for (const [size, dx, dy, k] of [[6.4, 0.16, 0.07, 1], [4.1, -0.11, 0.1, 0.7]] as const) {
    const ox = wrap(t * dx, size)
    const oy = wrap(t * dy, size)
    for (let gx = Math.floor((x0 - ox) / size); gx * size + ox < x1; gx++)
      for (let gy = Math.floor((y0 - oy) / size); gy * size + oy < y1; gy++) {
        const u0 = Math.max(x0, gx * size + ox)
        const u1 = Math.min(x1, (gx + 1) * size + ox)
        const w0 = Math.max(y0, gy * size + oy)
        const w1 = Math.min(y1, (gy + 1) * size + oy)
        if (u1 - u0 < 0.02 || w1 - w0 < 0.02) continue
        const s = pw / size
        v.b.quad(tex, px + (u0 - gx * size - ox) * s, py + ph - (w1 - gy * size - oy) * s, (u1 - u0) * s, (w1 - w0) * s, (u0 + u1) / 2, (w0 + w1) / 2, u1 - u0, w1 - w0, { tint, a: a * k, add: 1 })
      }
  }
} // prettier-ignore

/** A basin. The front layer lies over the figures and stays thin. */
export function basin(
  v: View,
  c: number,
  x0: number,
  x1: number,
  low: number,
  top: number,
  t: number,
  front: boolean,
  open = false,
) {
  const [deep, light] = LIQUID[c]!
  const g = top >= low ? 1 : -1
  const y0 = Math.max(Math.min(low, top), v.y - v.vh / 2 - 3)
  const y1 = Math.min(Math.max(low, top), v.y + v.vh / 2 + 3)
  if (Math.abs(top - low) <= 0.05) return
  const s = 0.0118
  const lift = (PARTS.surface[3] * s) / 2 - PARTS.surface[3] * s * 0.22
  const surface = (a: number, run: number) =>
    v.onView(top, 2) &&
    (g > 0
      ? strip(v, 'surface', x0, top - lift, x1, top - lift, s, { tint: light, a, run })
      : strip(v, 'surface', x1, top + lift, x0, top + lift, s, { tint: light, a, run }))
  if (y1 > y0) {
    if (front) v.fill(x0, y0, x1, y1, deep, 0.2)
    else pool(v, c === 4 || c === 6, x0, y0, x1, y1, 0.73, g < 0)
    if (!front) {
      // Brighter below its surface, darker with every metre.
      const [fx, fy, fw, fh] = PARTS.fade
      const h = Math.min(9, Math.abs(top - low))
      v.b.quad(sheet(v), fx, fy, fw, fh, (x0 + x1) / 2, top - (g * h) / 2, x1 - x0, h, { tint: light, a: 0.42, flipY: g < 0 }) // prettier-ignore
      // The web of light is strong below the surface and dies away in the deep.
      const near = Math.min(7, Math.abs(top - low))
      for (let i = 0; i < 8; i++) {
        const p = top - (g * near * i) / 8
        const q = top - (g * near * (i + 1)) / 8
        const k = 0.2 * (1 - i / 8) ** 1.4 + 0.015
        caustics(v, x0, Math.max(y0, Math.min(p, q)), x1, Math.min(y1, Math.max(p, q)), t, light, k)
      }
      const n = Math.max(1, Math.round((x1 - x0) / 4.5))
      for (let i = 0; i < n; i++) {
        const x = x0 + ((i + 0.5) * (x1 - x0)) / n + 0.8 * Math.sin(t * 0.3 + i * 2)
        const l = Math.min(12, Math.abs(top - low))
        part(v, 'ray', x, top - (g * l) / 2, 3.4, l, { tint: light, a: 0.2 + 0.08 * Math.sin(t * 0.7 + i), add: 1, flipY: g < 0 }) // prettier-ignore
      }
      const many = v.o.calm ? 0 : Math.min(26, Math.ceil(((x1 - x0) * Math.abs(top - low)) / 14))
      for (let i = 0; i < many; i++) {
        const k = wrap(hash(i * 3.3) + t * (0.05 + 0.05 * hash(i)), 1)
        const y = low + (top - low) * k
        const r = 0.1 + 0.2 * hash(i * 9.1)
        if (v.onView(y, 1)) part(v, 'bubble', x0 + 0.4 + hash(i * 5.7) * (x1 - x0 - 0.8) + 0.2 * Math.sin(t * 2 + i), y, r, r, { tint: light, a: 0.7 }) // prettier-ignore
      }
    }
  }
  if (x1 - x0 < 6 && Math.abs(top - low) > 0.8 && !front) {
    // A narrow basin is a fountain: its water climbs between two veils of foam.
    const w = 0.85
    const k = w / PARTS.fall[2]
    for (const [x, d] of [
      [x0 + 0.3, 1],
      [x1 - 0.3, 1.3],
      [(x0 + x1) / 2, 0.8],
    ] as const)
      strip(v, 'fall', x, low, x, top, k * (d === 0.8 ? 2.4 : 1), {
        upright: true,
        tint: light,
        a: d === 0.8 ? 0.4 : 0.85,
        run: -t * 6 * d,
      })
    part(v, 'mist', (x0 + x1) / 2, top + g * 0.15, x1 - x0 + 1.6, 1.5, { tint: light, a: 0.6 })
    part(v, 'mist', (x0 + x1) / 2, low + g * 0.35, x1 - x0 + 1.2, 1.2, { tint: light, a: 0.6 })
  }
  if (open && v.onView(low, 6) && !front) {
    if (g > 0) strip(v, 'surface', x1, low + lift, x0, low + lift, s, { tint: light, a: 0.8, run: t * 0.5 })
    else strip(v, 'surface', x0, low - lift, x1, low - lift, s, { tint: light, a: 0.8, run: t * 0.5 })
    const [px, py, pw, ph] = PARTS.fall
    for (let x = x0 + 0.9, i = 0; x < x1 - 0.5; x += 1.9 + hash(i) * 1.6, i++) {
      // Thin threads of water, each with its own speed.
      const w = 0.35 + 0.5 * hash(i * 7)
      const l = 2.6 + 3 * hash(i * 3)
      const run = wrap(-t * (1.2 + hash(i)) * 0.35, 1) * ph * 0.5
      v.b.quad(sheet(v), px, py + run, pw, ph * 0.5, x, low - (g * l) / 2, w, l, { tint: light, a: 0.42, flipY: g < 0 })
      part(v, 'mist', x, low - g * l, 1.8, 0.9, { tint: light, a: 0.3 })
    }
  }
  surface(front ? 0.55 : 0.95, t * (front ? 0.7 : -0.45) + (front ? 2.3 : 0))
}

/** Wind: torn lines and whatever it carries in this circle. */
const CARRIED = ['wind', 'petal', 'soul', 'ash', 'ash', 'ash', 'petal', 'petal', 'snow', 'petal']
export function wind(v: View, c: number, b: { x0: number; x1: number; y0: number; y1: number }, vx: number, vy: number, t: number) {
  const w = b.x1 - b.x0
  const h = b.y1 - b.y0
  const along = Math.abs(vy) >= Math.abs(vx)
  const k = Math.min(1, Math.hypot(vx, vy) / 6)
  const rot = Math.atan2(vy, vx)
  const n = Math.min(34, Math.ceil((w * h) / 18))
  const sign = Math.sign(along ? vy : vx)
  for (let j = 0; j < n; j++) {
    const px = hash(j * 3.1)
    const py = hash(j * 7.7 + 1)
    const run = wrap((along ? py : px) + t * (0.2 + 0.12 * hash(j)) * sign, 1)
    const x = b.x0 + (along ? px : run) * w
    const y = b.y0 + (along ? run : py) * h
    if (!v.onView(y, 3)) continue
    const fade = Math.min(1, run * 6, (1 - run) * 6) * k
    if (j % 3) {
      const l = 2.6 + 2 * hash(j * 2.3)
      part(v, 'wisp', x, y, l, 0.42, { rot, tint: TINT[c]!, a: 0.75 * fade })
    } else {
      const s = 0.55 + 0.35 * hash(j * 4.1)
      v.clip(CARRIED[c]!, t * 9 + j, x, y + 0.2 * Math.sin(t * 3 + j), s, { rot: t * 2 + j, a: 0.85 * fade })
    }
  }
} // prettier-ignore
