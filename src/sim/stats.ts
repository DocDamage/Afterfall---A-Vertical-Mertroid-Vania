import type { Content } from '../content/load.ts'
import type { GameState } from './types.ts'
import { loopOf, REAPER_ORD } from '../world/route.ts'

export interface Stats {
  maxHp: number
  dmg: number
  pogo: number
  moth: number
  shards: number
  dashCd: number
  inv: number
  graceTicks: number
  knock: number
  parry: number
  guardBonus?: number
  reso: number
  resoMin: number
  pickup: number
  bank: number
  thumb: boolean
  pogoV: number
  soul: number
  fall: number
  dashes: number
  contact: number
  rel: (id: number) => boolean
  q: Quant
}
export interface Quant { n: number; hp: number; dmg: number; drop: number; lunge: number; tell: number; loop: number } // prettier-ignore

/** Escalation is capped at the fifth loop. Loop zero means the campaign. */
export function quantFor(loop: number): Quant {
  const n = Math.min(loop, 5)
  return {
    n,
    loop,
    hp: 1.45 ** n,
    dmg: 1 + 0.35 * n,
    drop: 1.5 ** n,
    lunge: Math.min(1.35, 1 + 0.08 * n),
    tell: Math.max(0.72, 1 - 0.06 * n),
  }
}
export const round = (x: number) => Math.floor(x + 0.5)
export const capacity = (clears: string[]) =>
  3 + (clears.includes('greed') ? 1 : 0) + (clears.includes('treachery') ? 1 : 0)
export const price = (base: number, growth: number, owned: number) => round(base * growth ** owned)

export function derive(C: Content, G: GameState): Stats {
  const c = C.catalog.controller
  const R = G.run
  const [vit, edge, greed, quick] = G.profile.ranks
  const eq = R ? R.equip : G.profile.equip
  const held = new Map<number, boolean>()
  for (const e of eq) held.set(e.id, e.taint)
  const gift = R?.gift
  if (gift?.kind === 'relic' && !held.has(gift.id)) held.set(gift.id, gift.taint ?? false)
  const rel = (id: number) => held.has(id)
  const bl = (n: string) => R?.blessings.includes(n) ?? false
  const al = (n: string) => R?.altars.includes(n) ?? false
  const fx = (n: number) => gift?.kind === 'effect' && gift.id === n
  let tainted = 0
  for (const [id, t] of held) if (t && id !== 1) tainted++
  const pendTaint = held.get(1) === true
  const chalice = bl('Glass Chalice')
  const st: Stats = {
    maxHp: c.hp + vit - (chalice ? 1 : 0),
    dmg: 1 + 0.12 * edge + (al('Edge') ? 0.2 : 0) + (al('Tithe') ? 0.1 : 0) + (chalice ? 0.35 : 0) + 0.1 * tainted,
    pogo: 1 + (rel(1) ? (pendTaint ? 0.35 : 0.1) : 0) + (bl('Iron Pogo Spur') ? 0.35 : 0),
    moth: rel(11) ? 0.5 : 1,
    shards: 1 + 0.15 * greed + (chalice ? 0.25 : 0) + (bl('Soul Tithe') ? 0.4 : 0),
    dashCd: round(c.dashCooldown * (1 - 0.08 * quick)),
    inv: Math.max(24, c.invulnerable - (pendTaint ? 24 : 0) - 12 * tainted),
    graceTicks: round(c.jumpGrace * (rel(6) ? 1.65 : 1)),
    knock: rel(6) ? 1.25 : 1,
    parry: c.parry + (rel(7) ? 6 : 0),
    reso: 1 + (rel(6) ? 0.25 : 0) + (rel(12) && G.profile.echo ? 0.15 : 0),
    resoMin: fx(3) ? 1.5 : 1,
    pickup: rel(9) ? 4 : 0.85,
    bank: rel(10) ? 0.8 : 0.65,
    thumb: rel(10),
    pogoV: c.pogo * (rel(1) ? (pendTaint ? 1.3 : 1.15) : 1),
    soul: al('Chorus') ? 1.35 : 1,
    fall: fx(1) ? 0.75 : 1,
    dashes: fx(4) ? 2 : 1,
    contact: fx(0) ? 22 : 12,
    rel,
    q: quantFor(R && R.mode === 'quantum' ? 1 + loopOf(R.ord === REAPER_ORD ? (R.reaperGate?.ord ?? 0) : R.ord) : 0),
  }
  C.x?.stats(st, G)
  return st
}
export const giftIs = (G: GameState, n: number) => G.run?.gift?.kind === 'effect' && G.run.gift.id === n
