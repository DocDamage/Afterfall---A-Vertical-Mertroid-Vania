import { pool } from './illustrations.ts'
import { giants } from '../abyss/road/giants.ts'
import { bare, beatOf, coreX, coreY, liveStrike, recipe, strikes, type Titan } from '../abyss/titans.ts'
import {
  cell, chain, CORAL, GOLD, INK, part, PARTS, spikes, strip, TINT, WORKS, type PartName,
} from './road-works.ts' // prettier-ignore
import type { View } from './scene.ts'

const wrap = (n: number, m: number) => ((n % m) + m) % m
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}
/** What bursts out of the ground or falls from above in each circle, and the light in it. */
const FURY = [0x9fe8ff, 0xffa3d6, 0xe3f08a, 0xffd977, 0xff9a52, 0xd3a0ff, 0xff6f70, 0xc4fff0, 0xe0f7ff]
const DUST = ['soul', 'petal', 'soul', 'fire', 'fire', 'fire', 'petal', 'danger', 'snow']

/** Places where hearts will beat: no statue may stand there. */
export const heartsOf = (id: string) => {
  const g = giants.find((q) => q.st.id === id)
  return g ? g.hearts.map((h) => ({ x: g.st.pieces[h.on]!.x + h.x, y: g.st.pieces[h.on]!.y })) : []
}

/** Light behind the giant, so that it stands out from the hall. */
export function halo(v: View, b: Titan, y: number, k: number) {
  v.kit('glow', 0, y, 30, 22, { tint: TINT[b.c]!, a: 0.3 * k, add: 1 })
  v.kit('glow', 0, y - 1, 17, 14, { tint: INK, a: 0.42 * k })
}

/** Everything of a giant that takes part in the fight. */
export function paintFight(v: View, b: Titan, hurt: number, hp: number, t: number) {
  const x = coreX(b)
  const y = coreY(b)
  const open = bare(b)
  if (b.out && !b.rest) return
  if (open && !b.rest) blows(v, b, y, t)
  if (!b.rest) for (const d of [-1, 1]) tether(v, b.c, x, y, x * 0.3 + d * 2.9, d, t, open)
  if (b.rest) shatter(v, b, x, y, t)
  else heart(v, b.c, x, y, open, hurt, t)
  if (open || b.rest) bars(v, b, x, y, hp)
}

/** Chains hold the heart to the body above it. */
function tether(v: View, c: number, x: number, y: number, ax: number, d: number, t: number, open: boolean) {
  const n = 7
  const at = (u: number): [number, number] => [
    x + 0.5 * d + (ax - x - 0.5 * d) * u,
    y + 1.4 + 5 * u - u * (1 - u) * (3 + 0.45 * Math.sin(1.6 * t + d)),
  ]
  for (let i = 0; i < n; i++) {
    const [px, py] = at(i / n)
    const [qx, qy] = at((i + 1) / n)
    chain(v, px, py, qx, qy, { tint: open ? 0xffe6b0 : 0xa79f9a })
  }
  const [ex, ey] = at(1)
  v.kit('glow', ex, ey, 2.2, 2.2, { tint: open ? GOLD : TINT[c]!, a: 0.6, add: 1 })
  part(v, `boss${c}` as PartName, ex, ey, 1, 1)
}

function heart(v: View, c: number, x: number, y: number, open: boolean, hurt: number, t: number) {
  // Two short beats, then a rest.
  const u = wrap(t * 1.15, 1)
  const beat = open
    ? 0.13 * (Math.max(0, 1 - Math.abs(u - 0.1) * 11) + 0.7 * Math.max(0, 1 - Math.abs(u - 0.32) * 11))
    : 0
  const s = 1 + beat + hurt * 0.012
  const cy = y + 1.35
  v.kit('glow', x, y + 0.1, 5, 1.2, { tint: open ? GOLD : INK, a: open ? 0.5 : 0.6, add: open ? 1 : 0 })
  if (open) {
    v.kit('glow', x, cy, 6.4 * s, 6.4 * s, { tint: 0xffb648, a: 0.62, add: 1 })
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + t * 0.22
      part(v, 'ray', x + Math.cos(a) * 1.9, cy + Math.sin(a) * 1.9, 0.8, 2.7 * s, { rot: a - Math.PI / 2, tint: GOLD, a: 0.42, add: 1 }) // prettier-ignore
    }
  }
  const o = { tint: hurt ? 0xffffff : open ? 0xffe2a4 : 0x77707c }
  cell(v, 'viscera', 3, x, cy, 4.3 * s, undefined, o)
  if (open) {
    cell(v, 'viscera', 3, x, cy, 4.3 * s, undefined, { tint: 0xffa838, a: 0.3 + beat * 2 + (hurt ? 0.4 : 0), add: 1 })
    v.kit('ring', x, cy, 3.3 + beat * 2, 3.3 + beat * 2, { tint: GOLD, a: 0.85 })
    if (!v.o.calm)
      for (let i = 0; i < 7; i++) {
        const k = wrap(hash(i) + t * (0.3 + 0.2 * hash(i * 3)), 1)
        v.kit('glow', x + (hash(i * 7) - 0.5) * 2.6 + 0.2 * Math.sin(t * 3 + i), cy - 0.8 + k * 3.4, 0.3, 0.3, { tint: 0xffe9a6, a: 1 - k, add: 1 }) // prettier-ignore
      }
  } else {
    // Still behind its armour: bound crosswise and locked.
    for (const d of [-1, 1]) chain(v, x - 1.35 * d, cy - 1.1, x + 1.35 * d, cy + 1.1, { tint: 0xd8cbb4 })
    part(v, `boss${c}` as PartName, x, cy, 1.05, 1.05)
  }
}

/** A broken heart flies apart, and its light goes up into the giant. */
function shatter(v: View, b: Titan, x: number, y: number, t: number) {
  const k = 1 - b.rest / 55
  const cy = y + 1.35
  v.kit('glow', x, cy, 5 + 9 * k, 5 + 9 * k, { tint: GOLD, a: 0.9 * (1 - k), add: 1 })
  v.kit('ring', x, cy, 2 + 8 * k, 2 + 8 * k, { tint: GOLD, a: 1 - k })
  if (k < 0.35) cell(v, 'viscera', 3, x, cy, 4.3 * (1 + k), undefined, { tint: 0xffffff, a: 1 - k / 0.35, add: 0.8 })
  if (v.o.calm) return
  for (let j = 0; j < 18; j++) {
    const a = j * 2.4
    const r = 0.8 + k * (2 + (j % 5))
    const s = 0.5 + 0.3 * hash(j)
    const [px, py] = [x + Math.cos(a) * r, cy + Math.sin(a) * r + k * (3 - 4 * k)]
    v.clip(j % 3 ? 'petal' : 'fire', t * 12 + j, px, py, s, { rot: a + k * 6, tint: j % 3 ? 0xffc873 : undefined, a: 1 - k * k }) // prettier-ignore
  }
}

/** The life of all three hearts in a chased frame. */
function bars(v: View, b: Titan, x: number, y: number, hp: number) {
  const w = 3.8
  const low = y - 1.12
  const high = y - 0.66
  const left = x - 6.1
  v.fill(left - 0.2, low - 0.1, left + 3 * (w + 0.2), high + 0.1, 0x0d0810, 0.94)
  for (let j = 0; j < 3; j++) {
    const l = left + j * (w + 0.2)
    const p = b.rest && j === b.phase ? 0 : j < b.phase ? 0 : j > b.phase ? 1 : hp
    v.fill(l, low, l + w, high, 0x2a1418, 1)
    if (p > 0) {
      const now = j === b.phase
      v.fill(l, low, l + w * p, high, now ? 0xe0922c : 0x8c4a34, 1)
      v.fill(l, (low + high) / 2, l + w * p, high - 0.05, now ? 0xffe08c : 0xbd7450, 0.85)
      if (now) v.kit('glow', l + w * p, (low + high) / 2, 0.9, 1.1, { tint: 0xfff0bd, a: 0.8, add: 1 })
    }
  }
  const m = { tint: 0xf2cd86 }
  for (const h of [low - 0.03, high + 0.03]) strip(v, 'beam', left - 0.2, h, left + 3 * w + 0.6, h, 0.0052, m)
  for (let j = 0; j < 4; j++) {
    const s = j === 0 || j === 3 ? 0.92 : 0.6
    part(v, `boss${b.c}` as PartName, left - 0.1 + j * (w + 0.2), (low + high) / 2, s, s)
  }
}

/** Marks where a blow will land, then the blow itself. Both keep to the exact limits of the danger. */
function blows(v: View, b: Titan, y: number, t: number) {
  const now = beatOf(b)
  const live = liveStrike(b)
  if (now >= 88 && !live) return
  const wind = Math.min(1, now / 88)
  const kind = recipe(b)
  for (const q of strikes(b)) {
    if (kind === 1) sweep(v, b, q, y, wind, live, t)
    else if (live) column(v, b.c, q, y, now, t)
    else omen(v, b.c, q, y, wind, t)
  }
}
type Box = { x0: number; y0: number; x1: number; y1: number }

function limits(v: View, q: Box, live: boolean) {
  const w = (live ? 0.16 : 0.07) * (v.o.contrast ? 1.6 : 1)
  for (const x of [q.x0, q.x1]) v.line(x, q.y0, x, q.y1, w, live ? 0xffefd1 : CORAL, 0.95)
}
function omen(v: View, c: number, q: Box, y: number, wind: number, t: number) {
  const w = q.x1 - q.x0
  const x = (q.x0 + q.x1) / 2
  const h = q.y1 - y
  const [fx, fy, fw, fh] = PARTS.fade
  v.fill(q.x0, q.y0, q.x1, q.y1, CORAL, 0.07 + 0.1 * wind)
  v.b.quad(v.assets.get(WORKS), fx, fy, fw, fh, x, y + h / 2, w, h, { tint: CORAL, a: 0.18 + 0.3 * wind, flipY: true })
  limits(v, q, false)
  // The ground cracks open while the blow comes down.
  v.kit('glow', x, y + 0.1, w * 1.1, 1.5, { tint: CORAL, a: 0.4 + 0.5 * wind, add: 1 })
  v.line(q.x0, y + 0.08, q.x1, y + 0.08, 0.15, 0xff8a6a, 1)
  spikes(v, c, q.x0, q.x1, y - 0.75 * (1 - wind), 0.8)
  if (h < 3) return
  const at = y + h * (1 - wind)
  v.line(q.x0, at, q.x1, at, 0.12, 0xffc79a, 0.97)
  v.kit('glow', x, at, w * 1.1, 1.6, { tint: 0xffae82, a: 0.75, add: 1 })
  // Whatever will strike is already on its way in the light above the line.
  if (q.y1 - at > 0.1)
    strip(v, 'fall', x, at, x, q.y1, w / PARTS.fall[2], { upright: true, tint: FURY[c]!, a: 0.4, run: t * 9 })
  for (let k = q.x0 + 0.8; k < q.x1 - 0.3; k += 2.2)
    v.kit('arrow', k, at - 0.55, 0.75, 0.75, { tint: 0xffd9b8, a: 0.85 })
}
function column(v: View, c: number, q: Box, y: number, now: number, t: number) {
  const w = q.x1 - q.x0
  const x = (q.x0 + q.x1) / 2
  const h = q.y1 - y
  const light = FURY[c]!
  const u = Math.min(1, (now - 88) / 14)
  pool(v, true, q.x0, q.y0, q.x1, q.y1, 0.73)
  v.fill(q.x0, q.y0, q.x1, q.y1, CORAL, 0.2)
  v.kit('glow', x, y + h / 2, w * 1.25, h * 1.15, { tint: light, a: 0.8, add: 1 })
  // Torn sheets of light race down in columns of their own.
  if (h > 3) {
    const n = Math.max(1, Math.round(w / 2.6))
    for (let i = 0; i < n; i++) {
      const cx = q.x0 + ((i + 0.5) * w) / n
      strip(v, 'fall', cx, y, cx, q.y1, w / n / PARTS.fall[2], { upright: true, tint: 0xffffff, a: 0.9, run: t * 26 + i * 1.7, add: 0.5 }) // prettier-ignore
    }
  }
  const tall = Math.min(h, 1.6 + 2.2 * Math.sin(Math.PI * Math.min(1, u + 0.25)))
  spikes(v, c, q.x0, q.x1, y, tall)
  if (c >= 3 && c <= 5) strip(v, 'flames', q.x0, y + 1.3, q.x1, y + 1.3, 0.017, { run: t * 5, a: 0.95, tint: c === 5 ? 0xd7a6ff : 0xffffff }) // prettier-ignore
  part(v, 'mist', x, y + 0.7, w * 1.15, 2.4, { tint: light, a: 0.75 })
  const many = v.o.calm ? 0 : Math.min(16, Math.ceil(w * 1.2))
  for (let j = 0; j < many; j++) {
    const k = wrap(hash(j * 3) + t * 2.1, 1)
    v.clip(DUST[c]!, t * 14 + j, q.x0 + hash(j * 7) * w, y + (1 - k) * h, 0.7 + 0.5 * hash(j), { rot: t * 5 + j, a: 0.95 }) // prettier-ignore
  }
  limits(v, q, true)
  v.line(q.x0, y + 0.08, q.x1, y + 0.08, 0.18, 0xffefd1, 1)
}
/** A wave of thorns, coins, glass or ice runs along the ground. */
function sweep(v: View, b: Titan, q: Box, y: number, wind: number, live: boolean, t: number) {
  const { c } = b
  const x = (q.x0 + q.x1) / 2
  const w = q.x1 - q.x0
  const h = q.y1 - q.y0
  const to = -Math.sign(x || b.side)
  if (!live) {
    const [fx, fy, fw, fh] = PARTS.fade
    v.b.quad(v.assets.get(WORKS), fx, fy, fw, fh, 0, y + h / 2, 28, h, {
      tint: CORAL,
      a: 0.25 + 0.3 * wind,
      flipY: true,
    })
    v.line(-14, y + h, 14, y + h, v.o.contrast ? 0.1 : 0.055, CORAL, 0.9)
    v.line(-14, y + 0.06, 14, y + 0.06, 0.12, 0xff8a6a, 0.9)
    for (let j = 0; j < 7; j++) {
      const k = wrap(j / 7 + (v.o.calm ? 0 : t * 0.35), 1)
      const at = -to * 13 + to * 26 * k
      v.kit('arrow', at, y + h / 2, 0.75, 0.75, {
        tint: 0xffb59a,
        a: Math.min(1, k * 5, (1 - k) * 5),
        rot: (to * Math.PI) / 2,
      })
    }
    v.kit('glow', x, y + 0.6, 5, 3, { tint: CORAL, a: 0.4 + 0.5 * wind, add: 1 })
    spikes(v, c, q.x0, q.x1, y - 0.6 * (1 - wind), h)
    limits(v, q, false)
    return
  }
  const dir = c === 4 ? to : -b.side
  v.kit('glow', x - dir, y + 0.7, 7, 3.4, { tint: FURY[c]!, a: 0.85, add: 1 })
  for (let j = 1; j < 6; j++)
    part(v, 'wisp', x - dir * (1 + j * 0.9), y + 0.25 + 0.16 * (j % 3), 2.6, 0.5, { tint: FURY[c]!, a: 0.85 - j * 0.13, flipX: dir < 0 }) // prettier-ignore
  part(v, 'mist', x - dir * 1.8, y + 0.5, 5, 1.6, { tint: FURY[c]!, a: 0.7 })
  pool(v, c === 4 || c === 6, q.x0, q.y0, q.x1, q.y1, 0.8)
  spikes(v, c, q.x0, q.x1, y, h)
  if (c >= 3 && c <= 5) strip(v, 'flames', q.x0, y + 0.75, q.x1, y + 0.75, 0.011, { run: t * 5, a: 0.9, tint: c === 5 ? 0xd7a6ff : 0xffffff }) // prettier-ignore
  if (!v.o.calm)
    for (let j = 0; j < 6; j++) {
      const k = wrap(hash(j) + t * 2.4, 1)
      v.clip(DUST[c]!, t * 14 + j, x - dir * (w / 2 + k * 3), y + 0.3 + 1.6 * k * (1.4 - k), 0.6, {
        rot: t * 6 + j,
        a: 1 - k,
      })
    }
  for (const u of [q.x0, q.x1]) v.line(u, q.y0, u, q.y1, 0.1, 0xffefd1, 0.95)
  v.line(q.x0, q.y1, q.x1, q.y1, 0.1, 0xffefd1, 0.95)
}
