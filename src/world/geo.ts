import type { Content, Room } from '../content/load.ts'

export interface GeoPlat { key: string; i: number; x0: number; x1: number; y: number; mat: string } // prettier-ignore
export interface GeoProp { i: number; kind: string; x: number; y: number; fy: number; p?: string | number } // prettier-ignore
export interface GeoHazard { i: number; kind: string; x: number; y: number; w: number; h: number; dir: number } // prettier-ignore
export interface Geo {
  key: string
  room: Room
  top: number
  bottom: number
  /** Traversal gravity direction and strength for this room. */
  g: 1 | -1
  pull: number
  plats: GeoPlat[]
  props: GeoProp[]
  spawns: { i: number; kind: string; x: number; y: number; tag: string }[]
  hazards: GeoHazard[]
  loz: [number, number][]
  gate: GeoPlat | null
}
/** Foot-anchored props move their interaction centre 0.9 against gravity. */
export const FOOT = new Set(['start', 'entry', 'bell', 'broker', 'forge', 'exit', 'crack', 'memory', 'cache', 'altar', 'shrine', 'reaperGate', 'phase', 'seal', 'bellShell', 'ribbon', 'inverter']) // prettier-ignore

const cache = new WeakMap<Content, Map<string, Geo>>()
export function geoOf(C: Content, tid: string, top: number, mir: boolean, ord: number): Geo {
  let m = cache.get(C)
  if (!m) cache.set(C, (m = new Map()))
  const key = `${ord}|${tid}|${top}|${mir ? 1 : 0}`
  const hit = m.get(key)
  if (hit) return hit
  const room = C.rooms[tid]
  if (!room) throw new Error(`Missing room ${tid}`)
  const s = mir ? -1 : 1
  const world = C.worlds[room.world]!
  const flip = room.world === 'echo' && room.role === 'quantum'
  const g: 1 | -1 = flip ? -1 : 1
  const pull = room.role === 'sanctuary' || (room.world === 'echo' && !flip) ? 1 : Math.abs(world.gravity)
  const plats = room.platforms.map((p, i) => ({
    key: `${ord}:${p.y}`, i, x0: s * p.x - p.w / 2, x1: s * p.x + p.w / 2, y: top + p.y, mat: p.mat,
  })) // prettier-ignore
  const geo: Geo = {
    key,
    room,
    top,
    bottom: top - room.height,
    g,
    pull,
    plats,
    props: room.props.map((p, i) => ({
      i, kind: p.kind, x: s * p.x + 0, fy: top + p.y, y: top + p.y + (FOOT.has(p.kind) ? 0.9 * g : 0),
      ...(p.p === undefined ? {} : { p: p.p }),
    })), // prettier-ignore
    spawns: room.spawns.map((e, i) => ({ i, kind: e.kind, x: s * e.x, y: top + e.y, tag: e.tag })),
    hazards: room.hazards.map((h, i) => ({
      i,
      kind: h.kind,
      x: s * h.x + 0,
      y: top + h.y,
      w: h.w,
      h: h.h,
      dir: s * h.dir,
    })),
    loz: room.loz.map(([x, y]) => [s * x, top + y]),
    gate: plats.find((p) => p.mat === 'gate' || p.mat === 'iceGate') ?? null,
  }
  if (m.size > 160) m.delete(m.keys().next().value!)
  m.set(key, geo)
  return geo
}
