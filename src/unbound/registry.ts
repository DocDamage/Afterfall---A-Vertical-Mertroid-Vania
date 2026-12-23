import { digest } from '../content/hash.ts'
import type { Content, WeaponDef } from '../content/load.ts'
import type { Pack, WeaponId } from '../content/schema.ts'
import { livingContent } from '../living/registry.ts'
import { enemyDefs } from './foes.ts'
import { choose as older } from '../living/hooks.ts'
import { peek } from '../afterfall/hooks.ts'
import { unbound, useNear } from './hooks.ts'
import { addRooms, all } from './rooms.ts'
import { HABIT_REV, SPECIES } from './species.ts'
import { RELIC_BASE, SLOTS, techniques } from './tech.ts'

/** Raised whenever a rule change makes older recordings of this layer differ. */
export const UNBOUND_RULES = 1
useNear((S, base) => older(S, peek(S, base)))

/** Adds the Unbound layer on top of the living world. The libraries below keep their own rules and revisions. */
export function unbind(base: Content): Content {
  const t = techniques(base.weapons as unknown as Record<string, WeaponDef>)
  const enemies = { ...base.enemies }
  for (const e of enemyDefs()) enemies[e.id] = e
  return {
    ...base,
    rooms: addRooms(base.rooms),
    weapons: { ...base.weapons, ...(t.weapons as Record<WeaponId, WeaponDef>) },
    moves: { ...base.moves, ...t.moves },
    enemies,
    x: unbound,
    revision: digest({
      living: base.revision,
      rules: UNBOUND_RULES,
      SLOTS,
      RELIC_BASE,
      SPECIES,
      HABIT_REV,
      rooms: all,
    }),
  }
}
export const unboundContent = (packs: Pack[] = []): Content => unbind(livingContent(packs))
