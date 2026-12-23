import type { Content } from '../content/load.ts'
import { plain } from '../afterfall/state.ts'
import type { S } from '../sim/kit.ts'
import type { Geo } from '../world/geo.ts'

export const LADDER = ['limbo', 'lust', 'gluttony', 'greed', 'wrath', 'heresy', 'violence', 'fraud', 'treachery']
/** Tone of a circle's bells, one to nine from the top of the shaft. */
export const toneOf = (world: string) => LADDER.indexOf(world) + 1
export const lessonBell = (world: string) => `${world}.lesson`

export interface Slope { x0: number; y0: number; x1: number; y1: number } // prettier-ignore
interface Shelf { x0: number; x1: number; y: number } // prettier-ignore
/** Shelves from top to bottom. Parts of one row that touch, such as stone beside ice, count as one. */
function shelvesOf(g: Geo): Shelf[] {
  const out: Shelf[] = []
  for (const p of [...g.plats].sort((a, b) => b.y - a.y || a.x0 - b.x0)) {
    const o = out.at(-1)
    if (o && o.y === p.y && p.x0 - o.x1 < 1.4) o.x1 = Math.max(o.x1, p.x1)
    else out.push({ x0: p.x0, x1: p.x1, y: p.y })
  }
  return out
}
const STEEP = Math.tan((50 * Math.PI) / 180)
const slopes = new WeakMap<Geo, Slope | null>()
/**
 * One marked slope per lesson. It starts just outside the open edge of a shelf and leads down toward the next one, so
 * it is met by running off that edge. Nothing stands on it without the matching move.
 */
export function slopeOf(g: Geo): Slope | null {
  const had = slopes.get(g)
  if (had !== undefined) return had
  let out: Slope | null = null
  const rows = shelvesOf(g)
  if (plain(g.room.id).endsWith('.lesson') && g.g > 0)
    for (let i = 0; i + 1 < rows.length && !out; i++) {
      const a = rows[i]!
      const b = rows[i + 1]!
      const gap = a.y - b.y
      if (gap < 7) continue
      const dir = (b.x0 + b.x1) / 2 >= (a.x0 + a.x1) / 2 ? 1 : -1
      const edge = dir > 0 ? a.x1 : a.x0
      const drop = Math.min(gap - 1.9, 7)
      const run = drop / STEEP
      const x0 = edge + dir * 0.7
      if (Math.abs(x0 + dir * run) > 12.8) continue
      out = { x0, y0: a.y - 1.2, x1: x0 + dir * run, y1: a.y - 1.2 - drop }
    }
  slopes.set(g, out)
  return out
}

export interface Water { x0: number; x1: number; y: number } // prettier-ignore
const WATERS = new Set(['wrath', 'tidal', 'negative', 'limbo'])
const pools = new WeakMap<Geo, Water | null>()
/** Thin water between two shelves. Everybody falls through it, except a courier who is fast enough. */
export function waterOf(g: Geo): Water | null {
  const had = pools.get(g)
  if (had !== undefined) return had
  let out: Water | null = null
  const part = plain(g.room.id).split('.')[1] ?? ''
  if (WATERS.has(g.room.world) && ['lesson', 'vault', '0', '1', '2', '3'].includes(part) && g.g > 0) {
    let best = 5
    const rows = shelvesOf(g)
    // Water never crosses a marked slope.
    const s = slopeOf(g)
    for (let i = 0; i + 1 < rows.length; i++) {
      const a = rows[i]!
      const b = rows[i + 1]!
      const y = (a.y + b.y) / 2 + 0.6
      if (a.y - b.y < 6 || (s && s.y0 > y && s.y1 < y)) continue
      // The open side of the upper shelf.
      for (const [x0, x1] of [[a.x1 + 0.4, 13.8], [-13.8, a.x0 - 0.4]] as const)
        if (x1 - x0 > best) {
          best = x1 - x0
          out = { x0, x1, y }
        } // prettier-ignore
    }
  }
  pools.set(g, out)
  return out
}

export type Matter = 'metal' | 'ice' | 'stone' | 'wood' | 'water' | 'spirit' | 'flesh' | 'armor'
const GROUND: Record<string, Matter> = {
  greed: 'metal', wrath: 'stone', gluttony: 'flesh', treachery: 'ice', fraud: 'ice', clock: 'metal', heresy: 'wood', library: 'wood', station: 'wood',
  violence: 'wood', dream: 'spirit', observer: 'spirit',
} // prettier-ignore
export const groundOf = (world: string, mat: string): Matter =>
  mat === 'ice' || mat === 'iceGate' ? 'ice' : mat === 'gate' ? 'metal' : (GROUND[world] ?? 'stone')
const BODY: Record<string, Matter> = {
  gargoyle: 'stone', wisp: 'spirit', sentinel: 'armor', leech: 'flesh', imp: 'flesh', acolyte: 'wood', duelist: 'metal', valkyrie: 'metal',
} // prettier-ignore
export const bodyOf = (kind: string): Matter =>
  BODY[kind] ?? (kind === 'boss' ? 'metal' : kind === 'guard' ? 'armor' : 'flesh')

const lists = new WeakMap<Content, string[]>()
/** Every bell of the authored campaign. A lesson bell is named by its room, any other one by room and place. */
export function bellList(C: Content): string[] {
  const had = lists.get(C)
  if (had) return had
  const out: string[] = []
  for (const tid of C.campaign)
    C.rooms[tid]!.props.forEach((p, i) => {
      if (p.kind === 'bell') out.push(bellKey(tid, i))
    })
  lists.set(C, out)
  return out
}
export const bellKey = (tid: string, i: number) => (plain(tid).endsWith('.lesson') ? plain(tid) : `${plain(tid)}/${i}`)
export const isBellShelf = (S: S) => S.geo.props.some((p) => p.kind === 'bell')
