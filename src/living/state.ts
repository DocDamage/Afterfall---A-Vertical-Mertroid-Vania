import type { S } from '../sim/kit.ts'
import type { GameState, Run } from '../sim/types.ts'
import { say } from '../afterfall/state.ts'
import { house } from './kit/scenes.ts'
import { support } from './kit/support.ts'
import { D, profile, session, travel } from './kit/world.ts'
import type { Life, Live } from './types.ts'

export { D }
export const RARE = Object.fromEntries(D.rare.map((r) => [r[0]!, { id: r[0]!, name: r[1]!, world: r[2]!, part: r[3]!, how: r[4]!, line: r[5]! }])) as Record<
  string,
  { id: string; name: string; world: string; part: string; how: string; line: string }
> // prettier-ignore
export const CIRCLE = Object.fromEntries(D.circles.map((c) => [c[0]!, { id: c[0]!, tell: c[1]!, how: c[2]!, rare: c[3]!, art: c[4]! }])) as Record<
  string,
  { id: string; tell: string; how: string; rare: string; art: string }
> // prettier-ignore
export const ANOMALY = Object.fromEntries(D.anomalies.map((a) => [a[0]!, { id: a[0]!, name: a[1]!, how: a[2]! }])) as Record<
  string,
  { id: string; name: string; how: string }
> // prettier-ignore
export const HEAVY = new Set(['cleaver', 'greatsword'])

/** Modes whose rules may include the living world. Seeded competition keeps the earlier rules. */
export const OPEN_MODES = ['plus', 'ascent', 'hardcore', 'expedition', 'nightmare']

export const newLife = (on = true): Life => ({
  v: 1, on, moves: true, slow: false, p: profile(), h: house(), q: support(), flags: [], seen: {}, rare: {}, scenes: [], cards: [], marks: [],
  last: null, losses: {}, victor: '', felled: [], habits: {}, greet: 0, heard: '', res: {}, mementos: [], tx: [], path: [], prior: [], fresh: true,
  queue: [], finds: [], cold: {}, cycle: null, bows: [],
}) // prettier-ignore

export const newLive = (R: Pick<Run, 'id'>): Live => ({
  v: 1, run: session(R.id), travel: travel(), pose: 'rest', carry: 0, gt: 0, drop: 0, dropY: 0, rings: {}, skip: '', skipAt: -99, skim: null,
  surf: null, link: '', due: false, g: 1, flipAt: -99, at: -1, tid: '', t: 0, still: 0, away: 0, bare: 0, back: 0, wait: 0, shelf: 0, quiet: 0,
  tell: '', rare: '', show: null, tried: [], offer: '', scene: null, minds: {}, above: {}, opener: { key: '', n: 0 }, noise: null, dueled: [],
  hpWas: 6, wonHp: 0, killer: '', owns: {}, circleAt: 0, circle: '', loops: 0, seat: null, hub: 0, talk: '', train: 0, targets: [0, 0, 0],
  weight: null, replay: [], hush: 0, pulled: false, fed: false, leis: 0, door: '',
}) // prettier-ignore

/** Durable progress of the running game, or null when the rules are not active in this descent. */
export const lifeOf = (S: Pick<S, 'G'>): Life | null => S.G.af?.lw ?? null
export function active(S: Pick<S, 'G' | 'R'>): { k: Life; a: Live } | null {
  const k = S.G.af?.lw
  const a = S.R.af?.lw
  // A descent keeps the rules it began with, whatever the switch says now.
  return k && a && !S.R.af!.ch?.practice ? { k, a } : null
}
/** The same test for a state outside a tick. */
export const livingRun = (G: GameState) => !!G.run?.af?.lw && !!G.af?.lw

/** Presentation and rule events of this layer share one prefix. The part after the colon names the object. */
export const tell = (S: S, id: string, x = S.P.x, y = S.P.y, n = 0) => say(S, `living.${id}`, x, y, n)

export function put<T>(xs: T[], x: T, cap = 512): boolean {
  if (xs.includes(x)) return false
  xs.push(x)
  if (xs.length > cap) xs.shift()
  return true
}
export function bump(m: Record<string, number>, key: string, cap = 512): number {
  if (!(key in m) && Object.keys(m).length >= cap) delete m[Object.keys(m)[0]!]
  return (m[key] = (m[key] ?? 0) + 1)
}
export function find(k: Life, id: string, at: string) {
  k.finds = [{ id, at, n: (k.finds[0]?.n ?? 0) + 1 }, ...k.finds.filter((f) => f.id !== id)].slice(0, 20)
}
/** Marks something as seen, once, and leaves a dot in the journal. */
export function flag(S: S, k: Life, key: string): boolean {
  if (!put(k.flags, key)) return false
  find(k, key, S.geo.room.id)
  tell(S, `new:${key}`)
  return true
}
/** Keeps the death map inside its limit. The oldest bins become one total per circle. */
export function trim(k: Life) {
  for (const m of [k.p.heat, k.p.scars]) {
    const keys = Object.keys(m)
    for (const key of keys.slice(0, Math.max(0, keys.length - 2048))) {
      if (m === k.p.heat) {
        const w = key.split('.')[0]!
        k.cold[w] = (k.cold[w] ?? 0) + m[key]!
      }
      delete m[key]
    }
  }
}
