import type { Draft, GameState } from './types.ts'
import { shuffle } from './rng.ts'

export const EFFECTS = [
  ['Phase-Lock Pogo', 'Twenty-two ticks of contact protection after every bounce'],
  ['Gravity Brake', 'Fall speed limit reduced by a quarter'],
  ['Causality Bank', 'Each parry secures a tenth of the carried pouch'],
  ['Echo Overdrive', 'Resonance never falls below 1.50'],
  ['Silk Singularity', 'Two air dashes per landing, restored by a Pendulum bounce'],
] as const

/** One effect first, then the next two distinct items of the same seeded order. */
export function makeOffer(G: GameState, loop: number): Draft[] {
  const R = G.run!
  const held = new Set(R.equip.map((e) => e.id))
  const pool: Draft[] = [
    ...EFFECTS.map((_, id) => ({ kind: 'effect' as const, id })),
    ...G.profile.relics.filter((id) => !held.has(id)).map((id) => ({ kind: 'relic' as const, id })),
  ]
  const order = shuffle(pool, (R.seed ^ Math.imul(loop, 0xc2b2ae35)) >>> 0)
  const lead = order.find((d) => d.kind === 'effect')!
  return [lead, ...order.filter((d) => d !== lead).slice(0, 2)]
}

export function makeReaperOffer(G: GameState): Draft[] {
  const R = G.run!
  const pool: Draft[] = []
  for (const id of G.profile.relics) {
    pool.push({ kind: 'relic', id, taint: false })
    if (G.profile.tainted) pool.push({ kind: 'relic', id, taint: true })
  }
  return shuffle(pool, (R.seed ^ 0x27d4eb2d) >>> 0).slice(0, 3)
}
