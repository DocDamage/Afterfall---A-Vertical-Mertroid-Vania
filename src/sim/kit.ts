import type { Content } from '../content/load.ts'
import type { InputFrame } from '../input/frame.ts'
import type { EventKind, GameEvent, GameState, Player, RoomState, Run } from './types.ts'
import { derive, type Stats } from './stats.ts'
import { geoOf, type Geo } from '../world/geo.ts'
import { refAt } from '../world/route.ts'

/** Resolve per-campaign weapon power before move, relic and character multipliers. */
export function weaponPower(C: Content, R: Run, weapon = R.weapon) {
  const base = C.weapons[weapon].damage
  return C.x?.weaponDamage?.(R, weapon, base) ?? base
}

export const DT = 1 / 120
export const EPS = 1e-5
export const WALL = 14
export const HX = 0.4
export const HY = 0.8

export interface Sup {
  key: string
  y: number
  x0: number
  x1: number
  mat: string
  ord: number
  i: number
}
export interface Near { g: Geo; s: RoomState } // prettier-ignore
/** Per-tick working set. Nothing here is persisted. */
export interface S {
  C: Content
  G: GameState
  R: Run
  P: Player
  st: Stats
  fr: InputFrame
  ev: GameEvent[]
  geo: Geo
  room: RoomState
  near: Near[]
  sups: Sup[]
  half: number
  pull: number
  /** Sideways speed limit of this tick when an expansion raised it. */
  vmax?: number
}

export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)
export const toward = (x: number, to: number, d: number) => (x < to ? Math.min(to, x + d) : Math.max(to, x - d))
export const sign = (x: number): 1 | -1 => (x < 0 ? -1 : 1)

export function emit(S: S, kind: EventKind, id = '', x = S.P.x, y = S.P.y, n = 0, fallen?: S['ev'][number]['fallen']) {
  const e: S['ev'][number] = { runId: S.R.id, tick: S.R.tick, seq: S.R.seq++, kind, id, x, y, n }
  if (fallen) e.fallen = fallen
  S.ev.push(e)
}
export const uid = (R: Run, p: string) => `${p}${++R.serial}`

export function geoFor(C: Content, R: Run, ord: number): Geo | null {
  const have = R.rooms[ord]
  if (have) return geoOf(C, have.tid, have.top, have.mir, ord)
  const ref = refAt(C, R.mode, R.seed, R.route, ord)
  return ref ? geoOf(C, ref.tid, ref.top + R.base, ref.mir, ord) : null
}
export function ensureRoom(C: Content, R: Run, ord: number): RoomState | null {
  const have = R.rooms[ord]
  if (have) return have
  const ref = refAt(C, R.mode, R.seed, R.route, ord)
  if (!ref) return null
  const d = C.rooms[ref.tid]!
  const zero = (n: number) => new Array<number>(n).fill(0)
  return (R.rooms[ord] = {
    ord, tid: ref.tid, top: ref.top + R.base, mir: ref.mir, t: 0, visited: false, lock: 0, lockT: 0,
    plat: zero(d.platforms.length), prop: zero(d.props.length), propT: zero(d.props.length), loz: 0,
    spawn: zero(d.spawns.length), spawnX: zero(d.spawns.length), rec: [],
  }) // prettier-ignore
}

export function open(S: S, fr: InputFrame): void {
  S.fr = fr
  refresh(S)
}
export function context(C: Content, G: GameState, fr: InputFrame): S {
  const R = G.run!
  const s = { C, G, R, P: R.p, fr, ev: [] as GameEvent[], near: [], sups: [], half: WALL, pull: 1 } as unknown as S
  refresh(s)
  return s
}
export function refresh(S: S) {
  const { C, R } = S
  S.st = derive(C, S.G)
  S.room = ensureRoom(C, R, R.ord)!
  S.geo = geoOf(C, S.room.tid, S.room.top, S.room.mir, R.ord)
  S.near = []
  for (const o of [R.ord - 1, R.ord, R.ord + 1]) {
    const s = R.rooms[o]
    if (s) S.near.push({ g: geoOf(C, s.tid, s.top, s.mir, o), s })
  }
  S.half = R.boss && R.boss.ord === R.ord ? R.boss.half : WALL
  S.pull = S.geo.pull * (R.boss && R.boss.mass > 0 ? 2 : 1)
  C.x?.refresh(S)
  S.sups = supports(S)
  C.x?.supports(S, S.sups)
}

export const isGate = (m: string) => m === 'gate' || m === 'iceGate'
/** Surfaces the courier cannot drop through. */
export const isFirm = (m: string) => isGate(m) || m === 'rest' || m === 'cap' || m === 'net' || m === 'rock'
export const isIce = (m: string) => m === 'ice' || m === 'iceGate'
export const gateOpen = (s: RoomState) => s.lock === 2

/** Arch phase from its repeating 360-tick clock. */
export function archPhase(s: RoomState, i: number): { t: number; state: 'far' | 'near' | 'solid' | 'out' } {
  const t = (s.t + i * 60) % 360
  return { t, state: t < 120 ? 'far' : t < 180 ? 'near' : t < 324 ? 'solid' : 'out' }
}

function supports(S: S): Sup[] {
  const out: Sup[] = []
  for (const { g, s } of S.near) {
    for (const p of g.plats) {
      const st = s.plat[p.i]!
      if (st < 0) continue
      if (isGate(p.mat) && gateOpen(s)) {
        if (p.x0 < -3)
          out.push({ key: p.key, y: p.y, x0: p.x0, x1: Math.min(-3, p.x1), mat: p.mat, ord: s.ord, i: p.i })
        if (p.x1 > 3) out.push({ key: p.key, y: p.y, x0: Math.max(3, p.x0), x1: p.x1, mat: p.mat, ord: s.ord, i: p.i })
      } else {
        // Nadir grates open beyond six units on every fourth beat.
        const cut = S.R.boss?.grate === 1 && S.R.boss.ord === s.ord ? 6 : Math.max(WALL, S.half)
        out.push({
          key: p.key,
          y: p.y,
          x0: Math.max(p.x0, -cut),
          x1: Math.min(p.x1, cut),
          mat: p.mat,
          ord: s.ord,
          i: p.i,
        })
      }
    }
    for (const q of g.props)
      if (q.kind === 'arch' && s.prop[q.i] === 1) {
        const w = Number(q.p ?? 5)
        out.push({
          key: `${s.ord}:a${q.i}`,
          y: q.y,
          x0: q.x - w / 2,
          x1: q.x + w / 2,
          mat: 'arch',
          ord: s.ord,
          i: 100 + q.i,
        })
      }
    if (g.g < 0) out.push({ key: `${s.ord}:cap`, y: g.top, x0: -WALL, x1: WALL, mat: 'cap', ord: s.ord, i: 200 })
  }
  if (S.R.net === S.R.ord)
    out.push({ key: `${S.R.ord}:net`, y: S.geo.bottom + 1.5, x0: -WALL, x1: WALL, mat: 'net', ord: S.R.ord, i: 201 })
  return out
}

/** Upper limit of travel in the current room, or Infinity when climbing back is allowed. */
export function ceiling(S: S): number {
  const { R, geo, room } = S
  const x = S.C.x?.ceiling(S)
  if (x !== undefined) return x
  const role = geo.room.role
  if (role === 'boss') return geo.top - 1
  if (geo.room.id === 'bridge') return Infinity
  if (role === 'sanctuary' || R.mode === 'quantum' || R.ord === R.startOrd) return geo.top
  if (role === 'combat') return room.lock === 1 ? geo.top : Infinity
  return /\.lesson$/.test(geo.room.id) ? geo.top : Infinity
}

export interface Box { x0: number; x1: number; y0: number; y1: number; axis?: { x: number; y: number; length: number; width: number } } // prettier-ignore
export const box = (x: number, y: number, w: number, h: number): Box => ({
  x0: x - w / 2,
  x1: x + w / 2,
  y0: y - h / 2,
  y1: y + h / 2,
})
// Directional lashes also need separation tests along the two axes of the
// rotated rectangle. The surrounding square alone would hit both empty corners.
function overlapsAxis(a: Box, b: Box) {
  const { x, y, length, width } = a.axis!
  const dx = b.x0 + b.x1 - a.x0 - a.x1
  const dy = b.y0 + b.y1 - a.y0 - a.y1
  const w = b.x1 - b.x0,
    h = b.y1 - b.y0
  return (
    Math.abs(dx * x + dy * y) < length + w * Math.abs(x) + h * Math.abs(y) &&
    Math.abs(dy * x - dx * y) < width + w * Math.abs(y) + h * Math.abs(x)
  )
}
export const hitBox = (a: Box, b: Box) =>
  a.x0 < b.x1 &&
  b.x0 < a.x1 &&
  a.y0 < b.y1 &&
  b.y0 < a.y1 &&
  (!a.axis || overlapsAxis(a, b)) &&
  (!b.axis || overlapsAxis(b, a))
export const grow = (b: Box, d: number): Box => ({ x0: b.x0 - d, x1: b.x1 + d, y0: b.y0 - d, y1: b.y1 + d })
export function hitBall(b: Box, x: number, y: number, r: number): boolean {
  if (b.axis) {
    const q = b.axis
    const u = x - (b.x0 + b.x1) / 2,
      v = y - (b.y0 + b.y1) / 2
    const along = Math.max(0, Math.abs(u * q.x + v * q.y) - q.length / 2)
    const across = Math.max(0, Math.abs(v * q.x - u * q.y) - q.width / 2)
    return along * along + across * across < r * r
  }
  const dx = x - clamp(x, b.x0, b.x1)
  const dy = y - clamp(y, b.y0, b.y1)
  return dx * dx + dy * dy < r * r
}
/** Ball swept along a segment against a box, conservative at high speed. */
export function hitSweep(b: Box, ax: number, ay: number, bx: number, by: number, r: number): boolean {
  if (hitBall(b, bx, by, r)) return true
  const g = grow(b, r)
  let t0 = 0
  let t1 = 1
  const dx = bx - ax
  const dy = by - ay
  for (const [p, d, lo, hi] of [
    [ax, dx, g.x0, g.x1],
    [ay, dy, g.y0, g.y1],
  ] as const) {
    if (Math.abs(d) < EPS) {
      if (p <= lo || p >= hi) return false
    } else {
      const a = (lo - p) / d
      const c = (hi - p) / d
      t0 = Math.max(t0, Math.min(a, c))
      t1 = Math.min(t1, Math.max(a, c))
    }
  }
  return t0 < t1
}
/** Thick segment against a box by distance sampling of the closest approach. */
export function hitLine(b: Box, ax: number, ay: number, bx: number, by: number, thick: number): boolean {
  return hitSweep(b, ax, ay, bx, by, thick / 2)
}

export function body(P: Player): Box {
  if (!P.small) return { x0: P.x - HX, x1: P.x + HX, y0: P.y - HY, y1: P.y + HY }
  const feet = P.y - P.g * HY
  const head = feet + P.g
  return { x0: P.x - HX, x1: P.x + HX, y0: Math.min(feet, head), y1: Math.max(feet, head) }
}

export function addReso(S: S, n: number) {
  const { R } = S
  if (R.af?.ab?.sin?.road?.spine) return
  R.reso = clamp(R.reso + n * S.st.reso, S.st.resoMin, 3.5)
  R.grace = 540
  R.stats.peak = Math.max(R.stats.peak, R.reso)
}
export function addSoul(S: S, n: number) {
  const { R } = S
  const was = R.soul
  if (S.C.x) n = S.C.x.soul(S, n)
  R.soul = Math.min(100, R.soul + n)
  if (was < 100 && R.soul >= 100) emit(S, 'full')
}
export function credit(S: S, n: number, x = S.P.x, y = S.P.y) {
  if (n <= 0) return
  S.R.pouch += n
  emit(S, 'shard', '', x, y, n)
}
export const airborne = (P: Player) => P.sup === null

/** Clear line of sight means no solid shelf between two points. */
export function sees(S: S, ax: number, ay: number, bx: number, by: number): boolean {
  for (const p of S.sups) {
    if ((ay - p.y) * (by - p.y) >= 0) continue
    const x = ax + ((bx - ax) * (p.y - ay)) / (by - ay)
    if (x > p.x0 && x < p.x1) return false
  }
  return true
}
