import { chapelOf, endOf, LAST } from '../state.ts'
import type { Stage } from './types.ts'
import type { Atlas } from './state.ts'
import { paths } from './wings.ts'

/** Each bit records eight metres of passage. Snap to the walkable floors so that
 * jumping in the undercroft doesn't paint the gallery above it. */
export const column = (x: number) => Math.sign(x) * Math.min(15, Math.round(Math.abs(x) / 8))
export const bit = (x: number) => 1 << (15 + x)
export const known = (k: Atlas, x: number, n: number) => x >= -15 && x <= 15 && !!((k.survey?.[n] ?? 0) & bit(x))
export function locate(st: Stage | null, x: number, y: number): [number, number] {
  const n = Math.min(5999, Math.max(0, Math.round(-y / 5)))
  if (!st) return [0, n]
  const col = column(x)
  const wings = paths.get(st.id)
  const h = y + st.last * 5
  const a = Math.abs(x)
  const d = x < 0 ? -1 : 1
  if (!wings) {
    if (st.id.endsWith('.gallery')) {
      if (a > st.half - 9 && h > 4 && h < 20) return [column(d * (st.half - 4)), n]
      return [col, st.last - (h >= 18 ? 4 : 0)]
    }
    return [col, Math.max(st.first, Math.min(st.last, n))]
  }
  const w = wings[Number(x >= 0)]!
  if (w.id < 2) {
    if (a < 40) return [col, st.last]
    if (a >= 82 && h > 2 && h < 8) return [d * 11, st.last - 1]
    return [col, st.last - (h >= 8 ? 2 : 0)]
  }
  const lift = a > st.half - 11 ? column(d * (st.half - 6)) : a < 9 ? d : null
  if ((Math.abs(a - w.drop) < 5 || lift !== null) && h > 13 && h < 21) return [lift ?? column(w.drop * d), st.last - 3]
  if ((Math.abs(a - w.turn) < 5 || lift !== null) && h > 2 && h < 10) return [lift ?? column(w.turn * d), st.last - 1]
  return [col, st.last - (h >= 19 ? 4 : h >= 9 ? 2 : 0)]
}
/** The first three old halls branch from each chapel. The arena and sanctuary
 * belong to the foot of the same circle. Each is one room on the chart. */
export function branch(ord: number, door: number): [number, number] | null {
  if (ord === 46) return [3, LAST - 1]
  if (ord >= 1 && ord < 46) {
    const c = Math.floor((ord - 1) / 5),
      room = (ord - 1) % 5
    return room < 3 ? [-1 - room, chapelOf(c)] : [room - 2, endOf(c) - 1]
  }
  if (ord > 46 && door >= 0 && door < LAST) return [1, door]
  return null
}

export function explore(k: Atlas, st: Stage | null, x: number, y: number) {
  const [col, n] = locate(st, x, y)
  const chart = (k.survey ??= {})
  function reveal(c: number, r: number) {
    chart[r] = (chart[r] ?? 0) | bit(c)
  }
  if (st && (paths.has(st.id) || st.id.endsWith('.gallery'))) {
    const entry = st.last - (st.id === 'limbo.transept' ? 0 : 4)
    if (!known(k, 0, entry)) {
      for (let row = st.first; row <= entry; row++) reveal(0, row)
      reveal(-1, entry)
      reveal(1, entry)
    }
    // A stair has a landing on each floor, including when the player hugs one wall.
    if (
      (n > entry && n < st.last && (n - entry) % 2 && paths.has(st.id)) ||
      (st.id === 'limbo.transept' && n === st.last - 1)
    ) {
      reveal(col, n - 1)
      reveal(col, n + 1)
    }
  }
  reveal(col, n)
}
