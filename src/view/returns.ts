import { moon, MOON_ART } from './hollow-moon.ts'
import { figure } from './watch.ts'
import { art } from './illustrations.ts'
import atlas from './falls.json'
import frames from './returns.json'
import { MOON, gateGuard, heightOf, pattern, wardens, returned } from '../abyss/road/returns.ts'
import type { View } from './scene.ts'
import type { Foe } from '../sim/types.ts'
import type { S } from '../sim/kit.ts'
import { CORAL, IVORY } from './road-works.ts'
import { inkEdges } from './stamp.ts'

type Frame = [number, number, number, number, number, number, number, number]
const cast = frames as [number, number, number, Frame[][]][]
export const returnFiles = Array.from({ length: 6 }, (_, i) => 'road/returns-' + i + '.webp')
// Only retain the packed pages needed for this chamber, including every
// phase and damage pose. Visitors share the last sheet with small sentries.
const pages = new Map<string, string[]>()
export function returnFilesFor(side: string) {
  const cached = pages.get(side)
  if (cached) return cached
  const id = side.startsWith('rd.') ? side.slice(3) : ''
  const needed = new Set<string>()
  for (const slot of [0, 2]) {
    const n = returned(id, slot)
    if (n === undefined) continue
    if (n === MOON) needed.add(MOON_ART)
    const death = fallFile(n)
    if (death) needed.add(death)
    for (const clip of cast[n]![3]) for (const frame of clip) needed.add(returnFiles[frame[0]]!)
  }
  if (id.startsWith('walk.')) needed.add(returnFiles[id.endsWith('.3') ? 5 : 4]!)
  const files = [...needed]
  pages.set(side, files)
  return files
}
export function nativeFall(n: number) {
  return (atlas as Partial<Record<number, (typeof atlas)['0']>>)[n]
}
export function fallFile(n: number) {
  return nativeFall(n) ? 'road/fall-' + n + '.webp' : undefined
}
const left = new Set([
  6, 25, 28, 29, 30, 31, 34, 36, 38, 39, 40, 41, 42, 43, 44, 45, 47, 48, 49, 50, 51, 52, 54, 55, 56, 57, 63, 64, 65,
])
export function sprite(
  v: View,
  tick: number,
  n: number,
  x: number,
  y: number,
  face: number,
  h: number,
  clip = 0,
  phase = -1,
  flash = 0,
  a = 1,
) {
  const [ox, oy, high, clips] = cast[n]!
  const frames = clips[clip]?.length ? clips[clip]! : clips[0]!
  let p = frames[0]!
  if (phase < 0) {
    const ms = frames.reduce((s, f) => s + f[7], 0)
    let t = ((tick * 1000) / 120 + n * 71) % ms
    for (const f of frames) {
      p = f
      if ((t -= f[7]) < 0) break
    }
  } else p = frames[Math.min(frames.length - 1, Math.floor(phase * frames.length))]!
  const [page, sx, sy, w, t, l, b] = p
  const flipX = (face === 1) === left.has(n)
  const unit = h / high
  // All poses use the same floor and pivot, including asymmetrical strikes.
  const tx = x + (l + w / 2 - ox) * unit * (flipX ? -1 : 1),
    ty = y + (oy - b - t / 2) * unit
  const tex = v.assets.get(returnFiles[page]!)
  if (!tex) return false
  // These pages contain both native facings. Mirror the ink with the actual cel.
  if (!v.o.calm) inkEdges(v.b, tex, tick, sx, sy, w, t, tx, ty, unit, flipX ? -1 : 1, 1, a)
  v.b.quad(tex, sx, sy, w, t, tx, ty, w * unit, t * unit, { flipX, flash, a })
  return true
}

export function warden(v: View, tick: number, f: Foe, n: number, x: number) {
  const h = heightOf(n),
    { style, special, boxes, warn, live } = pattern(n, f)
  const telling = f.mode === 'tell',
    active = f.mode === 'act'
  const phase = telling ? (0.46 * f.t) / warn : active ? 0.46 + (0.54 * f.t) / live : -1
  const hurt = f.mode === 'stagger' || f.hurtT > 0
  const clip = telling || active ? (special ? 3 : 1) : hurt ? 2 : 0
  const flash = f.hurtT > 6 && !v.o.calm ? 0.42 : 0
  const shown =
    (n === MOON &&
      moon(v, tick, x, f.sy, h, f.face, telling ? f.t / warn : 0, active ? f.t / live : 0, f.hp <= f.max / 2, flash)) ||
    sprite(v, tick, n, x, f.sy, f.face, h, clip, phase, flash)
  if (telling || active)
    for (const b of boxes) {
      const cx = (b.x1 + b.x0) / 2,
        cy = (b.y1 + b.y0) / 2,
        w = b.x1 - b.x0,
        t = b.y1 - b.y0
      if (telling) v.warn(b, f.t / warn, CORAL)
      if (active) {
        const image =
          style === 'sweep' || style === 'claw'
            ? 'sweep'
            : style === 'quake'
              ? 'quake'
              : style === 'pillar'
                ? 'pillar'
                : style === 'crown'
                  ? 'bolt'
                  : 'seal'
        art(v, image, cx, cy, w, t, {
          flipX: f.face > 0,
          tint: n === 8 || n === 14 ? 0xaff4ff : IVORY,
          a: 0.94,
          add: 0.6,
        })
      }
    }
  return shown
}
export function sentry(v: View, S: S, f: Foe, n: number, x: number, y: number, wait: number) {
  const h = heightOf(n),
    floor = n === 29 ? y - h / 2 : y - (f.kind === 'sentinel' ? 1.1 : 0.7)
  // The gaoler at the west cells uses the same hit boxes and tells as its patrol.
  const road = S.R.af?.ab?.sin?.road
  const room = road?.live?.id
  const key = road?.spine ? gateGuard(room, f.seq, n) : undefined
  if (key) {
    if (v.assets.get('road/watch/' + key + '.png')) {
      figure(
        v,
        S,
        key,
        x,
        floor,
        h * 1.38,
        f.face < 0,
        key === 'head' ? 0 : f.mode === 'tell' || f.mode === 'act' ? 2 : f.mode === 'move' ? 1 : 0,
      )
      return true
    }
  }
  const phase =
    f.mode === 'tell'
      ? (0.5 * f.t) / wait
      : f.mode === 'act'
        ? 0.5 + (0.5 * f.t) / Math.max(1, S.C.enemies[f.kind]!.active)
        : -1
  return sprite(
    v,
    S.R.act,
    n,
    x,
    floor,
    f.face,
    h,
    phase >= 0 ? 1 : f.hurtT || f.mode === 'stagger' ? 2 : 0,
    phase,
    !v.o.calm && f.hurtT > 6 ? 0.4 : 0,
  )
}
export function witness(v: View, tick: number, n: number, x: number, floor: number, face: number, met: boolean) {
  const h = [31, 36, 41, 45, 54, 55, 56].includes(n) ? 1.98 : 2.64
  sprite(v, tick, n, x, floor, face, h)
  if (!met) v.object('memory', x, floor + h + 0.7, 0.78)
}
export { wardens }
