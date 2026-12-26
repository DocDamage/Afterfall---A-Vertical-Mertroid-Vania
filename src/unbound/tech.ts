import type { Move } from '../content/schema.ts'
import { RELICS } from '../content/schema.ts'
import type { WeaponDef } from '../content/load.ts'
import { FAMILY, isRelic } from './state.ts'
import { weapons } from './kit/content.mjs'

/** Twenty-five situations in which a weapon answers differently. */
export interface Slot {
  id: string
  /** How the technique is reached, with control names in braces. */
  how: string
  dmg: number
  wind: number
  act: number
  rec: number
  reach: number
  width: number
  effect: string
  stagger: number
  /** Weapon rank that opens it. */
  rank: number
}
const s = (id: string, how: string, dmg: number, wind: number, act: number, rec: number, reach: number, width: number, effect: string, stagger: number, rank = 0): Slot => ({ id, how, dmg, wind, act, rec, reach, width, effect, stagger, rank }) // prettier-ignore
export const SLOTS: readonly Slot[] = [
  s('cut', '{strike}', 1, 1, 1, 1, 1, 1, 'step', 18),
  s('cross', '{strike} again', 0.98, 0.9, 1, 0.95, 1.04, 1, 'step', 18),
  s('wheel', 'third {strike}', 1.06, 1, 1.15, 1, 0.86, 1.15, 'burst', 20),
  s('turn', 'fourth {strike}', 1.12, 1.05, 1, 1, 1.15, 0.9, 'step', 20),
  s('crescent', 'fifth {strike}', 1.55, 1.4, 1.2, 1.15, 1.25, 1.3, 'knock', 28),
  s('chop', '{heavy}', 1.4, 1.45, 1, 1.1, 1.05, 1.15, 'step', 24),
  s('hammer', '{heavy} again', 1.65, 1.55, 1, 1.15, 1, 1.3, 'knock', 28),
  s('breaker', 'third {heavy}', 2.15, 1.9, 1.2, 1.25, 1.2, 1.4, 'break', 34),
  s('pause', '{strike}, short wait, {strike}', 1.75, 1.2, 1.1, 1.1, 1.15, 1.2, 'knock', 30, 1),
  s('charge1', 'hold {heavy} briefly', 1.65, 0.8, 1.1, 1.1, 1.15, 1.2, 'break', 26),
  s('charge2', 'hold {heavy} longer', 2.2, 0.8, 1.2, 1.2, 1.35, 1.35, 'break', 32, 1),
  s('charge3', 'hold {heavy} to the last flash', 3, 0.9, 1.4, 1.35, 1.6, 1.6, 'burst', 40, 2),
  s('rise', '{up} + {strike}', 1.1, 1.15, 1, 0.9, 1, 1, 'lift', 36),
  s('plunge', '{down} + {strike} in the air', 1, 1, 1, 1, 1, 1, 'bounce', 18),
  s('juggle', '{strike} in the air', 0.94, 0.9, 1, 0.95, 1, 1.1, 'hover', 22),
  s('sprint', '{dash}, then {strike}', 1.16, 0.7, 1.1, 1, 1.2, 1, 'dash', 20),
  s('slide', '{down} + {strike} on the ground', 0.95, 0.85, 1.25, 1, 1.05, 0.7, 'trip', 20),
  s('riposte', '{strike} after a parry', 1.8, 0.5, 1, 1, 1.15, 1.1, 'riposte', 34),
  s('reversal', '{strike} after a perfect dodge', 1.7, 0.45, 1.1, 1, 1.25, 1.2, 'riposte', 34),
  s('backstab', '{heavy} from behind', 2, 0.5, 1, 1.05, 1, 1, 'step', 30, 1),
  s('grapple', '{strike} on the hook or rope', 1.28, 0.8, 1, 1, 1.15, 1.1, 'hook', 22),
  s('execution', '{execute} beside a reeling enemy', 5, 1, 1, 1, 1, 1, 'execute', 40),
  s('wall', '{heavy} toward a wall', 1.9, 1.3, 1.1, 1.15, 1.05, 1.2, 'knock', 30, 2),
  s('ground', '{heavy} in the air', 1.45, 1.05, 1.1, 1.05, 1.05, 1.2, 'spike', 30, 1),
  s('art', '{art}', 1.3, 1.25, 1.2, 1.15, 1.3, 1.25, 'step', 26),
]

const ORIGINAL: Record<number, string> = { 0: 'open', 1: 'return', 4: 'finish', 9: 'charge', 12: 'launch', 13: 'pogo', 14: 'air', 15: 'rush', 16: 'sweep', 17: 'counter', 20: 'hook' } // prettier-ignore
const AFTERFALL: Record<number, string> = { 0: 'open', 12: 'launch', 13: 'pogo', 24: 'skill' }
/** Verb of a slot for a weapon. Techniques that the game already has keep their own records and drawings. */
export function verbOf(w: string, k: number): string {
  const i = FAMILY.indexOf(w)
  if (k === 21) return 'execute'
  return (i < 4 ? ORIGINAL[k] : AFTERFALL[k]) ?? `u${k}`
}
export const keyOf = (w: string, k: number) => `${w}.${verbOf(w, k)}`
const back = new Map<string, number>()
for (const w of FAMILY) for (let k = 0; k < 25; k++) back.set(keyOf(w, k), k)
/** The rest of the original four strings, so their classic moves still count as a slot. */
const LOOSE: Record<string, number> = { end: 4, turn: 14, drop: 23, wall: 14 }
/** How the first four weapons reach them. */
export const CLASSIC: readonly { verb: string; how: string }[] = [
  { verb: 'turn', how: '{strike} again in the air' },
  { verb: 'drop', how: 'third {strike} in the air' },
  { verb: 'end', how: '{down} + {strike} after two hits on the ground' },
  { verb: 'wall', how: '{strike} right after a wall kick' },
]
/** Slot behind a move key, or −1 for Supers and foreign moves. */
export const slotOfKey = (key: string) => back.get(key) ?? LOOSE[key.split('.')[1] ?? ''] ?? -1
export const techName = (w: string, k: number) => weapons[FAMILY.indexOf(w)]?.moves[k]?.name ?? ''

interface Base { damage: number; w: number; a: number; r: number; reach: number; width: number; cost: number; freeze: number } // prettier-ignore
const b = (damage: number, w: number, a: number, r: number, reach: number, width: number, cost: number, freeze: number): Base => ({ damage, w, a, r, reach, width, cost, freeze }) // prettier-ignore
/** The twelve relics on the scale of the existing weapons. Each trades speed, reach and weight like its older neighbours. */
export const RELIC_BASE: Record<string, Base> = {
  unwritten: b(19, 8, 9, 22, 3.1, 1.6, 0, 4),
  serpent: b(14, 5, 9, 16, 3.4, 1.4, 0, 3),
  devourer: b(32, 12, 11, 30, 2.1, 2.4, 0, 7),
  midas: b(16, 7, 8, 20, 2.3, 1.5, 0, 3),
  leviathan: b(37, 15, 13, 34, 3.6, 2.3, 0, 8),
  prophet: b(24, 12, 10, 25, 3, 1.8, 0, 4),
  labyrinth: b(39, 16, 13, 35, 2.6, 2.6, 0, 8),
  double: b(18, 7, 9, 19, 2.6, 1.7, 0, 3),
  zero: b(22, 9, 10, 22, 3.4, 1.5, 0, 4),
  paradox: b(23, 9, 10, 23, 2.9, 1.8, 0, 4),
  letter: b(20, 7, 9, 19, 2.7, 1.8, 0, 4),
  scarf: b(18, 6, 11, 18, 3.8, 1.6, 0, 3),
}
export const JUDGE = 108

/** Weapon records of the relics and every technique that the game did not have. */
export function techniques(old: Record<string, WeaponDef>): {
  weapons: Record<string, WeaponDef>
  moves: Record<string, Move>
} {
  const out: Record<string, WeaponDef> = {}
  const moves: Record<string, Move> = {}
  for (const w of FAMILY) {
    const kit = weapons[FAMILY.indexOf(w)]!
    const q = RELIC_BASE[w]
    if (q)
      out[w] = {
        id: w, name: kit.name, cost: 0, damage: q.damage, windActiveRecovery: [q.w, q.a, q.r], reach: q.reach, width: q.width, pogoDamage: 1,
        freeze: q.freeze, super: kit.ultimate,
      } as unknown as WeaponDef // prettier-ignore
    const d = out[w] ?? old[w]!
    const [wi, ac, re] = d.windActiveRecovery
    SLOTS.forEach((t, k) => {
      const verb = verbOf(w, k)
      if (verb === 'execute' || (!/^u\d/.test(verb) && !isRelic(w))) return
      const n = (x: number) => Math.max(2, Math.round(x))
      const windup = n(wi * t.wind)
      const active = n(ac * t.act)
      moves[`${w}.${verb}`] = {
        key: `${w}.${verb}`, label: kit.moves[k]!.name, weapon: w, id: verb, input: t.id, damageFactor: t.dmg, applyPogoModifier: verb === 'pogo',
        pulses: k === 11 ? 2 : 1, pulseOffsets: k === 11 ? [0, Math.floor(active / 2)] : [0], windup, active, recovery: n(re * t.rec),
        reach: Math.round(d.reach * t.reach * 100) / 100, width: Math.round(d.width * t.width * 100) / 100, effect: t.effect, staggerTicks: t.stagger,
        chainOnHit: [], cancelFrom: windup + active, cancelThrough: windup + active + 16,
      } as unknown as Move // prettier-ignore
    })
    if (q)
      moves[`${w}.super`] = {
        key: `${w}.super`, label: kit.ultimate, weapon: w, id: 'super', input: 'super', damageFactor: 3.5, applyPogoModifier: false, pulses: 3,
        pulseOffsets: [0, 12, 24], windup: 27, active: 54, recovery: 27, reach: 4, width: 4, effect: 'super', staggerTicks: 40, chainOnHit: [],
        cancelFrom: 200, cancelThrough: 200,
      } as unknown as Move // prettier-ignore
  }
  return { weapons: out, moves }
}
export const RELIC_COUNT = RELICS.length
