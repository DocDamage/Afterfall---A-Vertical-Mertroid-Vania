import type { Content } from './load.ts'
import type { Move } from './schema.ts'

/**
 * How the courier's body feels: longer blows with more weight behind them, a longer dash, a second jump in the air, and
 * enemies that take more than two hits. It is laid over finished content, so revisions stay the same, older saves go on
 * with the new feel, and recordings from before keep their own rules.
 */
export interface Feel {
  impact?: true
  /** Upward speed of the second jump. */
  leap: number
  /** Ticks of a slide on the ground. */
  slide: number
  /** Factor for everything that is not in the enemy list: hearts of giants, hunted beasts. */
  tough: number
  /** Factors for reach and time of arts, powers and echoes. */
  wide: number
  long: number
}
export const FEEL: Feel = { leap: 15.5, slide: 38, tough: 1.8, wide: 1.25, long: 1.25 }

/** Blows that keep a courier aloft or answer an attack stay quicker, or they would come too late. */
const QUICK = new Set(['pogo', 'counter', 'u13', 'u17', 'u18'])
const up = Math.ceil
export function weigh(m: Move): Move {
  const quick = QUICK.has(m.id)
  const great = m.id === 'super'
  // Heavy weapons are slow already, so nothing gains more than a fixed number of ticks.
  const windup = Math.min(m.windup + 8, up(m.windup * (great ? 1.2 : quick ? 1.25 : 1.8)))
  const active = Math.min(m.active + 8, up(m.active * (great ? 1.2 : 1.5)))
  const recovery = Math.min(m.recovery + 12, up(m.recovery * (quick ? 1.15 : 1.4)))
  const was = m.windup + m.active
  const now = windup + active
  const far = (n: number, k: number) => Math.round(n * k * 100) / 100
  return {
    ...m,
    windup,
    active,
    recovery,
    pulseOffsets: m.pulseOffsets.map((n) => Math.floor((n * active) / Math.max(1, m.active))),
    cancelFrom: Math.max(1, now + Math.round((m.cancelFrom - was) * 1.4)),
    cancelThrough: now + Math.round((m.cancelThrough - was) * 1.4),
    staggerTicks: up(m.staggerTicks * 1.5),
    reach: far(m.reach, great ? 1.2 : 1.45),
    width: far(m.width, great ? 1.2 : 1.3),
  }
}

const done = new WeakMap<Content, Content>()
/** The same content with the present feel. Asking twice gives the same object. */
export function heavier(C: Content): Content {
  if (C.feel) return C
  const old = done.get(C)
  if (old) return old
  const map = <T>(o: Record<string, T>, f: (v: T) => T) =>
    Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]))
  const c = C.catalog.controller
  const out: Content = {
    ...C,
    feel: FEEL,
    catalog: { ...C.catalog, controller: { ...c, dashSpeed: 22.5, dashDuration: 23 } },
    moves: map(C.moves, weigh),
    weapons: map(C.weapons, (w) => ({ ...w, freeze: up(w.freeze * 1.75) })) as Content['weapons'],
    enemies: map(C.enemies, (e) => (e.hp > 1 ? { ...e, hp: Math.round(e.hp * 2.2) } : e)),
    bosses: map(C.bosses, (b) => ({ ...b, hp: Math.round(b.hp * 1.5) })),
  }
  done.set(C, out)
  return out
}
/** The live handling pass tunes reach and contact without rewriting legacy move tables.
 * Older input recordings continue to use the first set of timings above. */
const revised = new WeakMap<Content, Content>()
export function tempered(base: Content): Content {
  if (base.feel?.impact) return base
  const C = heavier(base)
  const previous = revised.get(C)
  if (previous) return previous
  const moves: Content['moves'] = {}
  for (const [key, m] of Object.entries(C.moves)) {
    const reach = m.reach * (m.weapon === 'whip' ? 1.1 : 1.05)
    if (m.id === 'super' || m.id === 'skill') {
      moves[key] = { ...m, reach }
      continue
    }
    const heavy = forceful(m)
    const windup = Math.max(2, Math.round(m.windup * (heavy ? 0.82 : 0.62)))
    const recovery = Math.max(4, Math.round(m.recovery * (heavy ? 0.84 : 0.68)))
    const end = windup + m.active
    const shift = m.windup - windup
    moves[key] = {
      ...m,
      reach,
      windup,
      recovery,
      cancelFrom: Math.min(end, m.cancelFrom - shift),
      cancelThrough: Math.min(end + recovery - 1, m.cancelThrough - shift),
    }
  }
  const enemies = { ...C.enemies }
  for (const [id, e] of Object.entries(enemies)) {
    if (e.hp > 1 && e.hp < 180) enemies[id] = { ...e, hp: Math.round(e.hp * 0.76) }
  }
  // Menus quote the opening stroke, including the live handling multipliers.
  const weapons = { ...C.weapons }
  for (const id of Object.keys(weapons) as (keyof typeof weapons)[]) {
    const open = moves[id + '.open']
    if (open) weapons[id] = { ...weapons[id], reach: Number(open.reach.toFixed(2)) }
  }
  const controller = { ...C.catalog.controller, grappleRadius: 11.5, grappleCooldown: 30 }
  const out: Content = {
    ...C,
    catalog: { ...C.catalog, controller },
    moves,
    enemies,
    weapons,
    feel: { ...FEEL, impact: true },
  }
  revised.set(C, out)
  return out
}

export const forceful = (m: Move) =>
  m.damageFactor >= 1.35 || m.effect === 'break' || m.effect === 'knock' || m.effect === 'spike'

/** Health of an enemy whose strength is written down in its own place. */
export const tough = (C: Content, hp: number) => (C.feel ? Math.round(hp * C.feel.tough) : hp)
