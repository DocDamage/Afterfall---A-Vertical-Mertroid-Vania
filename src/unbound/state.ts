import { say } from '../afterfall/state.ts'
import { RELICS, type RelicWeapon } from '../content/schema.ts'
import type { S } from '../sim/kit.ts'
import type { GameState } from '../sim/types.ts'
import { bosses } from './kit/content.mjs'
import { enemies, weapons } from './company.ts'
import type { Post, Vault } from './types.ts'

/** Weapon families in the order of the source tables. The place in this list is the family number. */
export const FAMILY: readonly string[] = [
  'scythe', 'fangs', 'cleaver', 'whip', 'greatsword', 'spear', 'bells', 'grimoire', 'gauntlets', 'thread', 'hourglass', 'razor', ...RELICS,
] // prettier-ignore
export const familyOf = (w: string) => FAMILY.indexOf(w)
export const isRelic = (w: string): w is RelicWeapon => (RELICS as readonly string[]).includes(w)
export const kitOf = (w: string) => weapons[familyOf(w)]!

export const CHAPTERS = [
  'limbo', 'lust', 'gluttony', 'greed', 'wrath', 'heresy', 'violence', 'fraud', 'treachery', 'quantum', 'afterfall',
] as const // prettier-ignore
export const CHAPTER_NAMES = [
  'Limbo',
  'Lust',
  'Gluttony',
  'Greed',
  'Wrath',
  'Heresy',
  'Violence',
  'Fraud',
  'Treachery',
  'Quantum',
  'Afterfall',
]
/** Signs of the eleven inscriptions. */
export const SIGNS = ['○', '△', '◇', '✦', '☽', '⊕', '✧', 'Ω', '∞', 'Ψ', '♢']
/** Techniques taught by the mural of each chapter. */
export const TEACHES: readonly number[][] = [
  [0, 8],
  [12, 15],
  [6, 4],
  [13, 11],
  [9, 5],
  [1, 7],
  [2],
  [10, 3],
  [14],
  [],
  [],
]
/** Modes whose rules may include this layer. Seeded competition keeps the earlier rules. */
export const OPEN = [
  'plus',
  'hardcore',
  'expedition',
  'nightmare',
  'letters',
  'survival',
  'flight',
  'forge',
  'flawless',
  'eclipse',
  'post',
  'practice',
]

export const kindOf = (id: number) => `ub${id}`
export const speciesOf = (kind: string) => (kind.startsWith('ub') ? Number(kind.slice(2)) : -1)
export const isOwn = (kind: string) => kind.startsWith('ub')
export const enemyOf = (kind: string) => enemies[speciesOf(kind)]
/** Guardian number behind a host id. Hidden guardians carry another prefix there. */
export const bossIndex = (id: string) =>
  bosses.findIndex((b) => b.id === id || b.id === `boss_${id.replace('hidden.', '')}`)

export const newVault = (on = true): Vault => ({
  v: 1, on, keys: [], moves: [], move: 0, power: [], cast: -1, first: '', second: '', decoded: [], walls: [], found: [], solved: [], routes: [],
  master: [0, 0, 0, 0, 0, 0, 0], used: {}, hits: {}, pairs: [], slain: {}, met: [], falls: {}, parts: {}, kills: 0, loot: [5, 11],
  home: { 5: [-6, 0], 11: [4, 0] }, coat: 0, scarf: 0, visits: 0, visitors: 0, pet: 0, records: {}, clears: 0, stage: 0, hunt: null, shown: [],
  tx: [], finds: [],
}) // prettier-ignore

export const newPost = (): Post => ({
  v: 1, serial: 0, q: null, slot: -1, light: 0, heavy: 0, link: 0, n: 0, hold: 0, charge: 0, counter: 0, kind: 0, boost: 0, judge: null,
  pair: null, parry: 0, st: 100, cd: 0, move: -1, mt: 0, dir: 1, rope: null, anchor: null, flip: 0, jump: 0, hits: [], air: 0, fx: [],
  worn: [], marks: {}, binds: {}, stuns: {}, splat: {}, drops: {}, stored: 0, slow: 0, healed: -9999, powerAt: 0, copy: '', last: -1, minds: {},
  parts: null, guard: '', step: 0, bt: 0, runes: [], at: '', weather: 0, trial: null, row: 0, door: '', calm: 0, kit: 2,
}) // prettier-ignore

/** Durable and live part of this layer, or null when the descent began without it. */
export function on(S: Pick<S, 'G' | 'R'>): { k: Vault; a: Post } | null {
  const k = S.G.af?.ub
  const a = S.R.af?.ub
  return k && a ? { k, a } : null
}
export const practice = (S: Pick<S, 'R'>) => !!S.R.af?.ch?.practice
export const unboundRun = (G: GameState) => !!G.run?.af?.ub && !!G.af?.ub

/** Presentation and rule events of this layer share one prefix. */
export const tell = (S: S, id: string, x = S.P.x, y = S.P.y, n = 0) => say(S, `ub.${id}`, x, y, n)

export function put<T>(xs: T[], x: T, cap = 512): boolean {
  if (xs.includes(x)) return false
  xs.push(x)
  if (xs.length > cap) xs.shift()
  return true
}
export function bump(m: Record<string, number>, key: string, cap = 256): number {
  if (!(key in m) && Object.keys(m).length >= cap) delete m[Object.keys(m)[0]!]
  return (m[key] = (m[key] ?? 0) + 1)
}
export const once = (k: Vault, id: string) => put(k.tx, id, 128)
export function discover(S: S, k: Vault, id: string) {
  k.finds = [id, ...k.finds.filter((f) => f !== id)].slice(0, 24)
  tell(S, `new:${id}`)
}

/** Rank of a weapon from zero to five. It grows with landed techniques. */
export const RANKS = [0, 40, 120, 260, 480, 800]
export const rankOf = (k: Vault, w: string) => RANKS.filter((n) => (k.hits[w] ?? 0) >= n).length - 1

/** Chapter whose species live in a room. Undefined where none may appear. */
export function chapterOf(world: string, tid: string): number {
  if (/^(annex|station|hidden|living|approach|training)/.test(tid)) return 10
  const i = (CHAPTERS as readonly string[]).indexOf(world)
  if (i >= 0) return i
  return ['refraction', 'tidal', 'echo', 'mobius', 'garden', 'fractal', 'library', 'negative', 'clock', 'nursery', 'color', 'dream', 'observer'].includes(world) ? 9 : -1
} // prettier-ignore

/** The Red Scarf asks for every power and three marks in each of the seven forms. */
export const scarfReady = (k: Vault) => k.power.length >= 22 && k.master.every((n) => n >= 3)
/** The eighth form opens with the same seven masteries. */
export const formReady = (k: Vault) => k.master.every((n) => n >= 3)
export const coats = (k: Vault) => Math.min(6, 1 + Math.floor(k.kills / 60))
export const scarves = (k: Vault) => Math.min(6, 1 + Math.floor(k.power.length / 3))

/** Small, permanent help from finds. Nothing here changes the older weapons. */
export const maxStrength = (k: Vault) => 100 + 5 * k.routes.length
export const crests = (k: Vault) => count(k, 78, 95)
export const legends = (k: Vault) => count(k, 105, 113)
export const hunters = (k: Vault) => count(k, 96, 104)
const count = (k: Vault, a: number, b: number) =>
  Object.keys(k.slain).filter((id) => Number(id) >= a && Number(id) <= b).length
/** Every ninth part of the great hunts makes powers and finishers a little cheaper. */
export const powerCost = (k: Vault) => 18 - legends(k)
export const finishCost = (k: Vault) => 75 - 3 * hunters(k)
