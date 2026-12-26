import type { S } from '../sim/kit.ts'
import { emit } from '../sim/kit.ts'
import type { GameState, Profile, Run } from '../sim/types.ts'
import { achievements } from './kit/records.ts'
import { MODES } from '../unbound/list.ts'
import { D, imported, run as session, skills, weapons } from './kit/rules.ts'
import type { Challenge, Keep, Sess, Tally } from './types.ts'

/** Side rooms use their own ordinals and height, far from both routes and the original hidden arena. */
export const SIDE = 2_000_000
export const SIDE_TOP = 9000
export const BRANCH = Object.fromEntries(D.branches.map((b) => [b.id, b])) as Record<
  string,
  (typeof D.branches)[number]
>
export const BOSS = Object.fromEntries(
  D.bosses.map((b) => [
    b.id,
    b.id === 'courier'
      ? { ...b, name: 'The First Conscript', phases: ['Mirror Guard', 'Reverse Tread', 'Broken Oath'] }
      : b,
  ]),
) as Record<string, (typeof D.bosses)[number]>
/** Every challenge of the game. The page of the expansion lists its own ten. */
export const MODE = Object.fromEntries([...D.modes, ...MODES].map((b) => [b.id, b])) as Record<
  string,
  (typeof D.modes)[number]
>
export const WORLD = Object.fromEntries(D.quantum.map((b) => [b.id, b])) as Record<string, (typeof D.quantum)[number]>
export const FORMS = D.forms.map((f) => f.id)
export const EXTRA = new Set(D.weapons.map((w) => w.id))
export const isExtra = (w: string) => EXTRA.has(w)

export const tally = (): Tally => ({
  runs: 0, ticks: 0, deaths: 0, falls: 0, parries: 0, dodges: 0, given: 0, taken: 0, kills: 0, rescues: 0, combo: 0, style: 0, loop: 0, by: {},
}) // prettier-ignore

/** Pure migration from a validated original profile. Rescues are never inferred. */
export function newKeep(p?: Pick<Profile, 'bossClears' | 'weapons'>): Keep {
  return {
    v: 1, p: imported(p ?? { bossClears: [], weapons: ['scythe'] }), letter: 0, open: [], found: [], hidden: [], tech: '', form: '', primary: '',
    reserve: '', garden: [], pend: [], shown: [], loadouts: [null, null, null], lever: false, leg: -1, legs: [], cycle: 0, skip: -1, stamps: {},
    notes: [], sight: [], daily: [], days: 0, best: {}, stats: {}, queue: [], tx: [], splits: {},
  } // prettier-ignore
}

/** Guardians and weapons won under the original rules count here as soon as a new descent starts. Letters are never inferred. */
export function syncKeep(G: GameState) {
  const p = G.af!.p
  const q = imported(G.profile)
  for (const id of q.wins) push(p.wins, id)
  for (const id of q.unlocked) push(p.unlocked, id)
}

export function newSess(R: Pick<Run, 'id'>, primary: string, reserve: string): Sess {
  return {
    s: session(R.id, primary, reserve), at: -1, side: '', stack: [], puz: null, bolts: [], tack: null, swapQ: 0, hookQ: 0, supQ: 0, guard: null,
    whiff: 0, cast: false, visit: false, exec: null, reel: null, reeled: false, pull: null, shove: {}, charm: null, marked: false, ammo: null, pile: null, soul: 0,
    rate: 0, shotRate: 0, tech: { at: 0, use: '', t: 0, n: 0 }, last: '', lastDmg: 0, keys: [], free: false, safe: [],
    use: { t: 0, id: '', until: 0 }, frozen: 0, fx: null, ev: null, ch: null, hb: null, lift: [0, 0], lifting: [0, 0], visits: [], uniq: [],
    rules: { dmg: 100, guard: 1, ledge: 0, assisted: false }, rail: {}, feint: {}, tally: tally(), paid: [], drafted: 0, stat: { x: 0, y: 0 },
  } // prettier-ignore
}

export function newChallenge(mode: string, id: string, seed: number): Challenge {
  return {
    mode, id, seed, picked: seed, day: '', rules: [], bosses: [], official: false, marathon: false, start: 0, split: [], hits: 0, over: '', why: '',
    score: [], arena: 0, clock: 0, spare: 0, suspends: 0, back: '', assisted: false, practice: '', endless: false,
  } // prettier-ignore
}

/** Weapons that this save may equip, originals first. */
export const armory = (G: GameState): string[] => {
  const p = G.af?.p.unlocked ?? []
  return weapons.filter((w) => (isExtra(w) ? p.includes(w) : (G.profile.weapons as string[]).includes(w)))
}
export const able = (G: GameState, need: string) => !!G.af && skills(G.af.p).includes(need as never)
/** Original room id behind an optional pack variant. */
export const plain = (tid: string) => tid.slice(tid.indexOf('/') + 1)

export const push = <T>(xs: T[], x: T): boolean => {
  if (xs.includes(x)) return false
  xs.push(x)
  return true
}
export const note = (S: S, id: string) => {
  const k = S.G.af!
  if (push(k.notes, id)) say(S, `note.${id}`)
}
/** Expansion event. Presentation and audio read the id, `n` carries one number. */
export const say = (S: S, id: string, x = S.P.x, y = S.P.y, n = 0) => emit(S, 'af', id, x, y, n)

/** Marks a transaction. A second call with the same id reports false and must change nothing. */
export function once(k: Keep, id: string): boolean {
  if (k.tx.includes(id)) return false
  k.tx.push(id)
  if (k.tx.length > 96) k.tx.shift()
  return true
}
/** Grants finished goals and queues them for a platform. Practice never reaches this. */
export function award(S: S) {
  const k = S.G.af!
  if (S.R.af?.ch?.practice) return
  for (const id of achievements(k.p)) {
    push(k.queue, id)
    say(S, `trophy.${id}`)
  }
}
export const cycleOf = (k: Keep) => Math.floor(Math.max(0, k.leg) / 14)
/** Story side effects apply to the campaign, New Game+ and Expedition. */
export const story = (S: S) => !S.R.af?.ch?.practice && (!S.R.af?.ch || ['plus', 'expedition'].includes(S.R.af.ch.mode))
export const inSide = (S: S) => S.R.ord >= SIDE
