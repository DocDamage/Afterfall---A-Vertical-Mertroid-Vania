import { say } from '../afterfall/state.ts'
import type { S } from '../sim/kit.ts'
import type { GameState, Run } from '../sim/types.ts'
import { kit, type World } from './kit.ts'
import type { Chart, Dive } from './types.ts'

/** Stretches of the shaft use their own ordinals between the campaign and the optional arena. */
export const SHAFT = 100_000
export const PER = 10
export const STEP = 5
/** A stretch begins this far above its first row, so the change happens in open air. */
export const LEAD = 2.5
export const SPAN = PER * STEP
/** Marks a route that takes the shaft. It stands behind the 47 rooms of the campaign. */
export const MARK = 'shaft'
export const LAST = 6000
export const { starts } = kit.Descent
export const circleAt = (n: number) => kit.Descent.circle(n)
export const ordAt = (n: number) => SHAFT + Math.floor(n / PER)
export const isShaft = (ord: number) => ord >= SHAFT && ord < SHAFT + LAST / PER
export const firstRow = (ord: number) => (ord - SHAFT) * PER
/** Circle of a stretch. */
export const circleOrd = (ord: number) => circleAt(firstRow(ord))
export const endOf = (c: number) => starts[c + 1]!
/** Chapel through which the old rooms of a circle are reached. */
export const chapelOf = (c: number) => starts[c]! + 12

/** The place that follows on the way down: bridge, shaft, guardian, Sanctuary, next circle. The old rooms lead back. */
export function after(ord: number): number {
  if (ord === 0) return SHAFT
  if (isShaft(ord)) {
    const c = circleOrd(ord)
    return ord + 1 < ordAt(endOf(c)) ? ord + 1 : 4 + 5 * c
  }
  if (ord >= 46) return ord + 1
  const c = Math.floor((ord - 1) / 5)
  const part = (ord - 1) % 5
  return part < 2 || part === 3 ? ord + 1 : part === 2 ? ordAt(chapelOf(c)) : c < 8 ? ordAt(endOf(c)) : 46
}

export const supKey = (n: number) => `ab:${n}`
export const rowOf = (key: string | null) => (key?.startsWith('ab:') ? Number(key.slice(3)) : null)

export const newChart = (on = true): Chart => ({
  v: 1, on, seals: new Array<number>(9).fill(-1), seen: [], kept: [], solved: [], omens: [], locks: [], chapels: [], ends: [], opened: 0, shown: [],
}) // prettier-ignore

/** Next seal at or below a row. */
export function gateFrom(n: number): number {
  while (n < LAST && kit.Descent.rowAt(n).kind !== 'trial') n++
  return n
}
export function newWorld(n: number, seed: number): World {
  const s = kit.Descent.create(n)
  return Object.assign(s, {
    seed: seed >>> 0, sites: {}, foes: [], fragments: [], plane: null, crossing: null, grab: 0, armor: 0, stain: null, chute: 0,
    chronicle: { seen: [], fragments: [], solved: [], events: [], deeds: {}, kills: 0 },
  } satisfies Partial<World>) // prettier-ignore
}
export const newDive = (n: number, seed: number): Dive => ({
  v: 1, s: newWorld(n, seed), live: false, fall: 0, away: [], wet: '', door: -1, drag: 1, from: n,
}) // prettier-ignore

export const shaftRun = (R: Run | null | undefined) =>
  !!R?.af?.ab && R.mode === 'campaign' && R.route[R.route.length - 1] === MARK
/** Durable and live part while this descent takes the shaft. */
export function on(S: Pick<S, 'G' | 'R'>): { k: Chart; a: Dive } | null {
  const k = S.G.af?.ab
  return k && shaftRun(S.R) ? { k, a: S.R.af!.ab! } : null
}
/** The same while the courier is inside the shaft itself. */
export function inShaft(S: Pick<S, 'G' | 'R'>): { k: Chart; a: Dive } | null {
  return isShaft(S.R.ord) ? on(S) : null
}
export const abyssRun = (G: GameState) => shaftRun(G.run) && !!G.af?.ab

/** Events of this layer share one prefix. */
export const tell = (S: S, id: string, x = S.P.x, y = S.P.y, n = 0) => say(S, `abyss.${id}`, x, y, n)
export function put<T>(xs: T[], x: T, cap = 512): boolean {
  if (xs.includes(x)) return false
  xs.push(x)
  if (xs.length > cap) xs.shift()
  return true
}
