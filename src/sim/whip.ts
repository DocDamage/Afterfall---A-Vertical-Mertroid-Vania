import type { Move } from '../content/schema.ts'
import { BIT } from '../input/frame.ts'
import { box, clamp, DT, hitSweep, HX, HY, sign, type Box, type S } from './kit.ts'
import type { Atk, ChainLink, Player } from './types.ts'

/** Keep a queued direction through hit stop. The eight sectors have equal angular width. */
export function aimLash(S: S, light: boolean) {
  const { P, R, C } = S
  const a = P.atk!
  if (!light || R.weapon !== 'whip' || !C.feel?.impact) return
  const id = C.moves[a.key]!.id
  if (['counter', 'u18', 'rush', 'wall', 'hook', 'end'].includes(id)) return
  a.lash = {}
  if (id === 'sweep') return
  const x = P.abx,
    y = P.aby
  if (Math.hypot(x, y) < 0.32) return
  const sector = Math.round((Math.atan2(y, x) * 4) / Math.PI)
  a.ax = Math.round(Math.cos((sector * Math.PI) / 4))
  a.ay = Math.round(Math.sin((sector * Math.PI) / 4))
  if (a.ax) P.face = a.face = sign(a.ax)
  if (!a.ax && a.ay * P.g < 0 && P.sup !== null) {
    a.ax = P.face
    a.ay = 0
  }
}

export const lashReach = (S: S, m: Move) => m.reach + (S.C.x?.reach(S, m) ?? 0)
export function lashLine(p: Player, a: Atk, reach: number) {
  const l = Math.hypot(a.ax, a.ay) || 1
  const x = a.ax / l,
    y = a.ay / l
  const inset = a.ax ? HX : HY
  const low = a.key === 'whip.sweep'
  const ox = p.x + (a.ax ? 0 : a.face * 0.32)
  const oy = p.y + p.g * (low ? -0.16 : a.ay ? 0 : 0.94)
  const bx = ox + x * (reach + inset),
    by = oy + y * (reach + inset)
  // The diagonal endpoints are on the aim ray. In between, follow the actual
  // chain from the raised or lowered wrist, including the last part of the arm.
  if (x && y) {
    const h = grip(p, a)
    const d = Math.hypot(bx - h.x, by - h.y)
    const ux = (bx - h.x) / d,
      uy = (by - h.y) / d
    const len = Math.min(d + 0.65, reach)
    return { x: ux, y: uy, ax: bx - ux * len, ay: by - uy * len, bx, by }
  }
  return { x, y, ax: ox + x * inset, ay: oy + y * inset, bx, by }
}

export function lashBox(p: Player, a: Atk, m: Move): Box {
  const { x, y, ax, ay, bx, by } = lashLine(p, a, m.reach)
  const b = box(
    (ax + bx) / 2,
    (ay + by) / 2,
    Math.abs(bx - ax) + Math.abs(y) * m.width,
    Math.abs(by - ay) + Math.abs(x) * m.width,
  )
  if (x && y) b.axis = { x, y, length: Math.hypot(bx - ax, by - ay), width: m.width }
  return b
}

// Grip positions on the courier's painted extension frames, in world metres.
export function grip(p: Player, a: Atk) {
  if (a.lash?.links) return { x: p.x + 1.54 * a.face, y: p.y + 1.26 * p.g }
  if (a.ay * p.g > 0) return { x: p.x + 0.74 * a.face, y: p.y + 3.1 * p.g }
  if (a.ay * p.g < 0) return { x: p.x + 1.61 * a.face, y: p.y + 0.46 * p.g }
  return { x: p.x + 1.54 * a.face, y: p.y + (a.key === 'whip.sweep' ? -0.01 : 1.26) * p.g }
}

const count = 14
const link = (x: number, y: number): ChainLink => ({ x, y, px: x, py: y })
export function loosen(S: S, m: Move) {
  const { P } = S,
    a = P.atk!
  const end = lashLine(P, a, lashReach(S, m))
  const h = grip(P, a)
  a.lash!.links = Array.from({ length: count + 1 }, (_, i) =>
    link(h.x + ((end.bx - h.x) * i) / count, h.y + ((end.by - h.y) * i) / count),
  )
  a.lash!.next = {}
  // Do not pay a second hit on a target still in the crack's hit stop.
  for (const key of a.hits) if (/^\d+:/.test(key)) a.lash!.next[key.slice(key.indexOf(':') + 1)] = a.t + 22
  const root = grip(P, a)
  a.lash!.links[0] = link(root.x, root.y)
  delete a.impact
  P.parryT = 0
}

/** A free chain is a string of fixed-length links. A change of direction moves
 * the inner links first. In neutral the remaining momentum drains into gravity. */
export function swingLinks(S: S, m: Move) {
  const { P, fr } = S,
    a = P.atk!,
    links = a.lash!.links!
  const x = fr.x / 127,
    y = fr.y / 127
  const d = Math.hypot(x, y)
  const aim = d > 0.27
  const ux = aim ? x / d : 0,
    uy = aim ? y / d : 0
  if (Math.abs(ux) > 0.32) a.face = P.face = sign(ux)
  a.ax = a.face
  a.ay = 0
  const h = grip(P, a)
  const len = (lashReach(S, m) * 0.73) / count
  const floor = P.sup !== null ? S.sups.find((s) => s.key === P.sup) : null
  const root = links[0]!
  Object.assign(root, link(h.x, h.y))
  for (let i = 1; i <= count; i++) {
    const q = links[i]!
    const vx = (q.x - q.px) * 0.969,
      vy = (q.y - q.py) * 0.969
    q.px = q.x
    q.py = q.y
    const drive = aim ? 0.078 * (1 - (0.83 * i) / count) : 0
    q.x += vx + drive * (h.x + ux * len * i - q.x)
    q.y += vy + drive * (h.y + uy * len * i - q.y) - P.g * 52 * DT * DT
  }
  for (let pass = 0; pass < 8; pass++) {
    for (let j = 1; j <= count; j++) {
      const i = pass % 2 ? j : count + 1 - j
      const u = links[i - 1]!,
        v = links[i]!
      const dx = v.x - u.x,
        dy = v.y - u.y
      const k = (1 - len / (Math.hypot(dx, dy) || 1)) * (i === 1 ? 1 : 0.5)
      if (i !== 1) {
        u.x += dx * k
        u.y += dy * k
      }
      v.x -= dx * k
      v.y -= dy * k
      v.x = clamp(v.x, -S.half, S.half)
      if (floor && v.x >= floor.x0 && v.x <= floor.x1 && (v.y - floor.y) * P.g < 0.08) {
        v.y = floor.y + 0.08 * P.g
        v.px += (v.x - v.px) * 0.25
      }
    }
  }
  return links
}

/** Wind the chain back from the tip over six display frames. The retracting
 * chain is harmless, and another input can interrupt it from the first tick. */
export function reelIn(S: S) {
  const a = S.P.atk!,
    lash = a.lash!,
    links = lash.links!,
    h = grip(S.P, a)
  const t = (lash.retract = (lash.retract ?? 0) + 1)
  if (t >= 12) return true
  const k = (12 - t) / (13 - t)
  const dx = h.x - links[0]!.x,
    dy = h.y - links[0]!.y
  for (const v of links) {
    v.x = h.x + (v.x + dx - h.x) * k * k
    v.y = h.y + (v.y + dy - h.y) * k * k
  }
  return false
}

export function linkHit(links: ChainLink[], b: Box) {
  for (let i = 1; i < links.length; i++) {
    const u = links[i - 1]!,
      v = links[i]!
    if (hitSweep(b, u.x, u.y, v.x, v.y, i === count ? 0.23 : 0.12)) return v
  }
  return null
}

export const holdingLash = (S: S) => (S.fr.held & BIT.strike) !== 0 && !S.R.af?.ub?.q
