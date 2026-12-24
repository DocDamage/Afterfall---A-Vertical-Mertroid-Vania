import { register } from '../afterfall/pocket.ts'
import { SIDE } from '../afterfall/state.ts'
import { shells } from './road/annex.ts'
import type { Room } from '../content/load.ts'
import { CIRCLES } from '../meta/profile.ts'
import type { RoomRef } from '../world/route.ts'
import { circleOrd, endOf, firstRow, isShaft, LAST, LEAD, MARK, SPAN, STEP } from './state.ts'

/**
 * A stretch of ten rows. Its shelves move and break, so the layer supplies them itself. The one shelf here only names a
 * place for tools that expect every room to have one.
 */
const stretch = (world: string): Room =>
  ({
    id: `${world}.${MARK}`, world, role: 'shaft', height: SPAN, platforms: [{ x: 0, y: -LEAD, w: 28, mat: 'stone' }],
    props: [{ kind: 'entry', x: 0, y: -LEAD }], spawns: [], hazards: [], loz: [],
  }) as unknown as Room // prettier-ignore
/** A hidden chapel. The relic waits at the far end. */
const chapel = (world: string, c: number): Room =>
  ({
    id: `ab.chapel.${c}`, world, role: 'sanctuary', height: 20, platforms: [{ x: 0, y: -13, w: 28, mat: 'rest' }],
    props: [{ kind: 'entry', x: -11, y: -13 }], spawns: [], hazards: [], loz: [],
  }) as unknown as Room // prettier-ignore

export const all: Room[] = [...CIRCLES.map(stretch), ...CIRCLES.map(chapel)]
CIRCLES.forEach((_, c) => register(`ab.chapel.${c}`, SIDE + 8000 + 10 * c))
export const RELIC_X = 8

/** The older rooms of a circle lie far above the shaft. Nothing falls from there into it. */
const HALL = 20_000
const heights = new Map<string, number>()
export function addRooms(base: Record<string, Room>): Record<string, Room> {
  for (const r of Object.values(base)) heights.set(r.id, r.height)
  return { ...base, ...Object.fromEntries([...all, ...shells].map((r) => [r.id, r])) }
}

/** Places every room of a shaft descent. The kit counts downward from row zero, which lies at height zero. */
export function shaftRef(seed: number, route: string[], ord: number): RoomRef | null {
  const mk = (tid: string, top: number): RoomRef => ({
    id: `shaft:${seed}:${ord}:${tid}`, ord, tid, top, mir: false, floor: -1, seed, rev: '',
  }) // prettier-ignore
  if (isShaft(ord)) return mk(`${CIRCLES[circleOrd(ord)]!}.${MARK}`, LEAD - STEP * firstRow(ord))
  const tid = route[ord]
  if (!tid || tid === MARK) return null
  const h = (i: number) => heights.get(route[i]!) ?? 48
  if (ord === 0) return mk(tid, LEAD + h(0))
  // The last fall of the route ends on the thirty-thousandth metre.
  if (ord === 46) return mk(tid, -STEP * LAST - 1 + 17)
  const c = Math.floor((ord - 1) / 5)
  const part = (ord - 1) % 5
  const base = 5 * c + 1
  if (part < 3) {
    let top = HALL + 200 * c
    for (let i = 0; i < part; i++) top -= h(base + i)
    return mk(tid, top)
  }
  // The arena stands on the level of the last ledge, the Sanctuary on that of the next circle.
  return part === 3 ? mk(tid, -STEP * (endOf(c) - 1) + 17) : mk(tid, -STEP * endOf(c) + 13)
}
