import { COURIER_SCALE } from './anim.ts'
import type { Trim } from './atlas-pack.ts'
import type { Pack } from './atlas.ts'
import type { Batch } from './batch.ts'
import { grip, lashLine, lashReach } from '../sim/whip.ts'
import { clamp, type S } from '../sim/kit.ts'
import type { Atk, Player } from '../sim/types.ts'

/** Sample a rectangle from a 256px painted cell regardless of atlas packing,
 * trim or quality setting. Draw the hand separately from the articulated links. */
function piece(f: Trim, left: number, top: number, right: number, bottom: number): Trim {
  const [x, y, w, h] = f.off,
    [u, v, r, s] = f.at
  const x0 = Math.max(left / 256, x),
    y0 = Math.max(top / 256, y)
  const x1 = Math.min(right / 256, x + w),
    y1 = Math.min(bottom / 256, y + h)
  return {
    ...f,
    rim: 0,
    off: [x0, y0, x1 - x0, y1 - y0],
    at: [u + ((x0 - x) * r) / w, v + ((y0 - y) * s) / h, ((x1 - x0) * r) / w, ((y1 - y0) * s) / h],
  }
}

export function handFrame(p: Pack, frame: string) {
  const f = p.clips[frame]?.frames[0]
  if (!f || p.key !== 'ub.old3') return
  if (frame === '5') return piece(f, 0, 32, 175, 256)
  if (frame === '7') return piece(f, 0, 0, 171, 256)
  if (frame === '9') return piece(f, 0, 0, 200, 256)
  return piece(f, 0, 0, 202, 256)
}

export function extended(S: S, a: Atk) {
  if (a.lash?.links) return true
  const m = S.C.moves[a.key]!
  const t = a.t - m.windup
  return t >= -4 && t < m.active + Math.min(12, m.recovery)
}

/** Rotate the raised arm and coat around the player's centre as the chain swings. */
export function hanging(p: Player) {
  const q = p.hook!
  const face = q.x === p.x ? p.face : Math.sign(q.x - p.x)
  const turn = clamp(Math.atan2(Math.abs(q.x - p.x), (q.y - p.y) * p.g) - 0.23, 0, 1.35)
  const s = Math.sin(turn),
    c = Math.cos(turn)
  return {
    pose: { face, rot: -turn, dx: (-0.8 * s) / COURIER_SCALE, dy: (0.8 * (1 - c)) / COURIER_SCALE, grip: true },
    hand: { x: p.x + face * (0.74 * c + 3.1 * s), y: p.y + p.g * (3.1 * c - 0.74 * s) },
  }
}

type Point = { x: number; y: number }
/** Advance the travelling bend into a taut crack, then fold the tip back into
 * the hand. Keep the active endpoint on the same line used by the simulation. */
function curve(S: S, a: Atk, h: Point, kick: number, calm: boolean) {
  const m = S.C.moves[a.key]!
  const end = lashLine(S.P, a, lashReach(S, m))
  const t = a.t - m.windup
  const recover = clamp((t - m.active) / Math.min(12, m.recovery), 0, 1)
  const out = clamp((t + 5) / 5, 0, 1)
  const u = (1 - (1 - out) ** 2) * (1 - recover * recover)
  const dx = end.bx - h.x,
    dy = end.by - h.y
  const d = Math.hypot(dx, dy) || 1
  const n = S.P.g * a.face
  const points: Point[] = []
  for (let i = 0; i <= 18; i++) {
    const f = i / 18
    const fold = Math.sin(Math.PI * f) * ((1 - out) * 1.75 - recover * 1.4)
    const snap = Math.sin(f * Math.PI * 2.3 - t * 0.36) * Math.max(0, 1 - t / 14) * 0.24
    const bow = (calm ? 0.25 : 1) * n * (fold + (snap + kick * 0.52) * Math.sin(f * Math.PI))
    const length = f * (d * u - kick * 0.42)
    points.push({ x: h.x + (dx * length - dy * bow) / d, y: h.y + (dy * length + dx * bow) / d })
  }
  return points
}

/** The same bronze chain follows the simulated loose links and the swing anchor. */
export function drawWhip(
  b: Batch,
  p: Pack | null,
  S: S,
  x: number,
  y: number,
  kick: number,
  calm: boolean,
  hand?: Point,
) {
  const { P } = S
  const a = P.atk,
    hook = P.hook?.whip ? P.hook : null
  const f = p?.clips['2']?.frames[0]
  if (!p?.tex || !f || (!hook && (!a?.lash || !extended(S, a)))) return
  const dx = x - P.x,
    dy = y - P.y
  const loose = a?.lash?.links
  const h = hand ?? (hook ? hanging(P).hand : grip(P, a!))
  let points: Point[]
  if (hook) points = [h, { x: hook.x - dx, y: hook.y - dy }]
  else if (loose) points = hand ? [hand, ...loose.slice(1)] : loose
  else points = curve(S, a!, h, kick, calm)
  const shaft = piece(f, 202, 104, 225, 121).at
  const tip = piece(f, 222, 101, 253, 118).at
  const glow = loose || hook ? 0.08 : 0.16
  for (let i = 1; i < points.length; i++) {
    const u = points[i - 1]!,
      v = points[i]!
    const vx = v.x - u.x,
      vy = v.y - u.y
    const l = Math.hypot(vx, vy)
    if (l < 0.02) continue
    const angle = Math.atan2(vy, vx)
    const count = Math.ceil(l / 0.44)
    for (let j = 0; j < count; j++) {
      const k = (j + 0.5) / count
      b.quad(p.tex, ...shaft, u.x + dx + vx * k, u.y + dy + vy * k, l / count + 0.09, 0.31, {
        rot: angle - 0.25,
        flash: glow,
      })
    }
    if (i === points.length - 1) {
      b.quad(p.tex, ...tip, v.x + dx - (0.2 * vx) / l, v.y + dy - (0.2 * vy) / l, 0.68, 0.39, {
        rot: angle,
        flash: glow + 0.09,
      })
    }
  }
}
