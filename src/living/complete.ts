import { D as AF } from '../afterfall/kit/rules.ts'
import type { Content } from '../content/load.ts'
import { CIRCLES } from '../meta/profile.ts'
import type { GameState } from '../sim/types.ts'
import { D, RARE } from './state.ts'
import { LADDER } from './terrain.ts'
import { CLUES, CLUE, GOALS, ODD_NOTE, RARE_NOTE, SPACE, TELL_NOTE } from './words.ts'
import type { Life } from './types.ts'

export interface Share { name: string; found: number; total: number } // prettier-ignore
export interface Circle { id: string; parts: Share[]; found: number; total: number; percent: number } // prettier-ignore

/** What was found in one circle. Every id counts once, and nothing that is still hidden is named. */
export function circle(C: Content, G: GameState, w: string): Circle {
  const p = G.profile
  const k = G.af?.lw
  const got = (ids: string[], has: (id: string) => boolean) => {
    const all = [...new Set(ids)]
    return { found: all.filter(has).length, total: all.length }
  }
  const caches = Object.values(C.rooms).filter((r) => r.world === w && r.props.some((q) => q.kind === 'cache' && typeof q.p === 'string')).map((r) => r.id) // prettier-ignore
  const branches = AF.branches.filter((b) => b.from === w).map((b) => b.id)
  const flags = [
    ...(D.circles.some((c) => c[0] === w && w !== 'nadir' && w !== 'quantum') ? [`living.${w}.tell`] : []),
    ...(w in RARE_NOTE ? [`living.${w}.rare`] : []),
    ...Object.entries(RARE).filter(([, r]) => r.world === w).map(([id]) => `living.${w}.${id}`),
    ...(LADDER.includes(w) ? [`tone.${LADDER.indexOf(w) + 1}`] : []),
  ] // prettier-ignore
  const parts: Share[] = [
    { name: 'Story', ...got(['memory', 'guardian', 'tether'], (id) => (id === 'memory' ? p.memories : id === 'guardian' ? p.bossClears : p.tethers).includes(w)) },
    { name: 'Optional rooms', ...got([...caches, ...branches.flatMap((b) => [`letter.${b}`, `lift.${b}`])], (id) => {
      const [kind, b = ''] = id.split('.')
      return kind === 'letter' ? !!G.af?.p.letters.includes(b) : kind === 'lift' ? !!G.af?.p.doors.includes(b) : p.solved.includes(id)
    }) },
    { name: 'Living World', ...got(flags, (id) => !!k?.flags.includes(id)) },
  ] // prettier-ignore
  const found = parts.reduce((s, q) => s + q.found, 0)
  const total = parts.reduce((s, q) => s + q.total, 0)
  return { id: w, parts, found, total, percent: total ? Math.floor((100 * found) / total) : 0 }
}
export const circlesOf = (C: Content, G: GameState) => [...CIRCLES, 'nadir'].filter((w) => C.worlds[w]).map((w) => circle(C, G, w)) // prettier-ignore

/** Name of a recorded find. */
export function nameOf(C: Content, id: string): string {
  const [a = '', b = '', c = ''] = id.split('.')
  if (id === 'chamber') return SPACE.chamber?.name ?? 'The bell chamber'
  if (a === 'tone') return `The bell of ${C.worlds[LADDER[Number(b) - 1] ?? '']?.name ?? b}`
  if (a === 'bell') return 'A bell'
  if (a === 'cache') return 'A cache'
  if (a === 'living') {
    if (c === 'tell') return D.circles.find((v) => v[0] === b)?.[1] ?? b
    if (c === 'rare') return D.circles.find((v) => v[0] === b)?.[3] ?? b
    return RARE[c]?.name ?? SPACE[c]?.name ?? c
  }
  return id
}
/** Place of a room in words. */
export const placeOfRoom = (C: Content, tid: string) => C.worlds[C.rooms[tid]?.world ?? tid.split('.')[0]!]?.name ?? 'The Station' // prettier-ignore

/** Written observations, newest last. */
export function notes(k: Life): { id: string; name: string; text: string }[] {
  const out: { id: string; name: string; text: string }[] = []
  for (const f of k.flags) {
    const [a, w = '', what = ''] = f.split('.')
    if (a !== 'living') continue
    if (what === 'tell' && TELL_NOTE[w]) out.push({ id: f, name: D.circles.find((v) => v[0] === w)?.[1] ?? w, text: TELL_NOTE[w] })
    if (what === 'rare' && RARE_NOTE[w]) out.push({ id: f, name: D.circles.find((v) => v[0] === w)?.[3] ?? w, text: RARE_NOTE[w] })
  }
  for (const id of k.cards) {
    const [a, b = ''] = id.split('.')
    if (CLUES[id]) out.push({ id, ...CLUES[id] })
    else if (a === 'anomaly' && ODD_NOTE[b]) out.push({ id, name: D.anomalies.find((v) => v[0] === b)?.[1] ?? b, text: ODD_NOTE[b] })
    else if (a === 'enc' && SPACE[b]) out.push({ id, name: SPACE[b].name, text: SPACE[b].line })
  }
  return out
} // prettier-ignore

/** A circle whose encounter was passed twice is marked on the map with its general clue. */
export function pinned(k: Life, w: string): string {
  const id = Object.keys(RARE).find((r) => RARE[r]!.world === w)
  return id && !k.p.seen.includes(id) && (k.q.eligibleVisits[id] ?? 0) >= 2 ? (CLUE[w]?.[0] ?? '') : ''
}

/** Deaths of one room in cells of two by two units. */
export interface Falls { tid: string; n: number; cells: [number, number, number][] } // prettier-ignore
export function falls(C: Content, k: Life): Falls[] {
  const by = new Map<string, Falls>()
  for (const [key, n] of Object.entries(k.p.heat)) {
    const [tid = '', x = '', y = ''] = key.split('/')
    const r = C.rooms[tid]
    const cx = Number(x)
    const cy = Number(y)
    // Only cells inside the walls of a room that the player has seen are drawn.
    if (!r || !Number.isFinite(cx + cy) || cx < -7 || cx > 6 || cy > 1 || cy * 2 < -r.height - 2) continue
    const f = by.get(tid) ?? { tid, n: 0, cells: [] }
    f.n += n
    f.cells.push([cx, cy, n])
    by.set(tid, f)
  }
  return [...by.values()].sort((a, b) => b.n - a.n)
}
export { GOALS }
