import { digest } from '../content/hash.ts'
import type { Content } from '../content/load.ts'
import type { Pack } from '../content/schema.ts'
import { unboundContent } from '../unbound/registry.ts'
import { abyss } from './hooks.ts'
import { kit } from './kit.ts'
import { addRooms, all } from './rooms.ts'

/** Raised whenever a rule change makes older recordings of this layer differ. */
export const ABYSS_RULES = 1

/** Adds the continuous shaft on top of the Unbound layer. The libraries below keep their own rules and revisions. */
export function dive(base: Content): Content {
  return {
    ...base,
    rooms: addRooms(base.rooms),
    x: abyss,
    revision: digest({
      unbound: base.revision,
      rules: ABYSS_RULES,
      rooms: all,
      scenes: kit.Campaign.scenes,
      anchors: kit.Campaign.anchors,
      cast: kit.Cast.map((c) => [c.id, c.hp]),
    }),
  }
}
export const abyssContent = (packs: Pack[] = []): Content => dive(unboundContent(packs))
