import type { Content } from '../content/load.ts'
import { next, seedOf, shuffle } from '../sim/rng.ts'

export interface RoomRef {
  id: string
  ord: number
  tid: string
  top: number
  mir: boolean
  /** Quantum traversal/guardian index, or −1 for campaign, draft and optional rooms. */
  floor: number
  seed: number
  rev: string
}
export type Mode = 'campaign' | 'quantum'
/** The optional arena lives far above both routes so nothing can reach it by travelling. */
export const REAPER_ORD = 1_000_000
export const REAPER_TOP = 5000
const LOOP_TOPS = [0, 56, 112, 168, 224, 244]
export const LOOP_HEIGHT = 264

export function group(seed: number, g: number): number[] {
  const raw = (n: number) => shuffle([0, 1, 2], (seed ^ Math.imul(n + 1, 0x9e3779b9)) >>> 0)
  const a = raw(g)
  if (g > 0 && raw(g - 1)[2] === a[0]) [a[0], a[1]] = [a[1]!, a[0]!]
  return a
}
/** World index within content.quantum for a zero-based loop. */
export const loopWorld = (seed: number, loop: number) => group(seed, Math.floor(loop / 3))[loop % 3]!
export const mirrored = (seed: number, floor: number) =>
  (next(seedOf(seed ^ Math.imul(floor + 1, 0x85ebca6b))) & 1) === 1

export const loopOf = (ord: number) => Math.floor(ord / 6)
export const slotOf = (ord: number) => ord % 6
/** Floor counter excludes draft rooms. */
export const floorOf = (ord: number) => (slotOf(ord) === 5 ? -1 : loopOf(ord) * 5 + slotOf(ord))
export const ordOfFloor = (f: number) => Math.floor(f / 5) * 6 + (f % 5)
export const floorLabel = (f: number) => `Loop +${1 + Math.floor(f / 5)} · Floor ${(f % 5) + 1}/5`

/** Resolves opt-in pack rooms once, when a run is created. */
export function resolveCampaign(C: Content, seed: number): string[] {
  return C.campaign.map((id, i) => {
    const alt = C.packs[id]
    if (!alt?.length) return id
    return alt[Math.floor((next(seedOf(seed ^ i)) / 4294967296) * alt.length)]!
  })
}

const tops = new WeakMap<string[], number[]>()
function campaignTops(C: Content, route: string[]): number[] {
  let t = tops.get(route)
  if (!t) {
    let y = 0
    t = route.map((id) => {
      const top = y
      y -= C.rooms[id]!.height
      return top
    })
    tops.set(route, t)
  }
  return t
}

export function refAt(C: Content, mode: Mode, seed: number, route: string[], ord: number): RoomRef | null {
  if (ord < 0) return null
  const mk = (tid: string, top: number, mir: boolean, floor: number): RoomRef => ({
    id: `${mode}:${seed}:${ord}:${tid}`, ord, tid, top, mir, floor, seed, rev: C.revision,
  }) // prettier-ignore
  if (ord === REAPER_ORD) return mk(C.optional, REAPER_TOP, false, -1)
  const own = C.x?.ref(seed, route, ord)
  if (own !== undefined) return own && { ...own, rev: C.revision }
  if (mode === 'campaign') {
    const tid = route[ord]
    return tid ? mk(tid, campaignTops(C, route)[ord]!, false, -1) : null
  }
  const loop = loopOf(ord)
  const slot = slotOf(ord)
  const tid = C.quantum[loopWorld(seed, loop)]![slot]!
  const f = floorOf(ord)
  return mk(tid, -LOOP_HEIGHT * loop - LOOP_TOPS[slot]!, slot < 4 && mirrored(seed, f), f)
}

/** Ordered prefix of a route, for tools and tests. */
export function planRoute(C: Content, seed: number, mode: Mode, start: number, count = 47): RoomRef[] {
  const route = mode === 'campaign' ? resolveCampaign(C, seed) : []
  const out: RoomRef[] = []
  for (let o = start; o < start + count; o++) {
    const r = refAt(C, mode, seed, route, o)
    if (!r) break
    out.push(r)
  }
  return out
}
