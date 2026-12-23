import type { GameState } from '../sim/types.ts'
import { armory } from '../afterfall/state.ts'
import { forms, pairing, type KitPair } from './kit/content.mjs'
import { FAMILY, rankOf, RANKS } from './state.ts'
import { SLOTS } from './tech.ts'
import type { Vault } from './types.ts'

export const FORM_NAMES = forms.map((f) => f.name)
export const own = (G: GameState): string[] => [...armory(G), ...(G.af?.ub?.keys ?? []).map((i) => FAMILY[i]!)]
/** Techniques of a weapon that landed at least once. */
export const landedOf = (k: Vault, w: string) =>
  SLOTS.filter((_, i) => Math.floor((k.used[w] ?? 0) / 2 ** i) % 2).length
/** Next rank and the hits that it still needs, or null at the top. */
export function nextRank(k: Vault, w: string): { rank: number; left: number } | null {
  const r = rankOf(k, w)
  return r >= RANKS.length - 1 ? null : { rank: r + 1, left: RANKS[r + 1]! - (k.hits[w] ?? 0) }
}
/** Named technique of two weapons, in either order. */
export function pairOf(a: string, b: string): KitPair | null {
  return pairing(FAMILY.indexOf(a), FAMILY.indexOf(b))
}
