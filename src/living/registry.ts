import { peek } from '../afterfall/hooks.ts'
import { fullContent } from '../afterfall/registry.ts'
import { digest } from '../content/hash.ts'
import type { Content } from '../content/load.ts'
import type { Pack } from '../content/schema.ts'
import { living, usePeek } from './hooks.ts'
import { D } from './kit/world.ts'
import { addRooms, rooms } from './rooms.ts'

/** Raised whenever a rule change makes older recordings of this layer differ. */
export const LIVING_RULES = 1
usePeek(peek)

/** Adds the living world on top of the expansion. The library below keeps its own rules and revision. */
export function enliven(full: Content): Content {
  return {
    ...full,
    rooms: addRooms(full),
    x: living,
    revision: digest({ full: full.revision, rules: LIVING_RULES, design: D, rooms }),
  }
}
export const livingContent = (packs: Pack[] = []): Content => enliven(fullContent(packs))
