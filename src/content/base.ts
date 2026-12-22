import catalog from './base/catalog.json' with { type: 'json' }
import rooms from './base/rooms.json' with { type: 'json' }
import moves from './base/moves.json' with { type: 'json' }
import { loadContent, type Content } from './load.ts'
import type { Pack } from './schema.ts'

export const baseInput = { catalog, rooms, moves }
export const baseContent = (packs: Pack[] = []): Content => loadContent(baseInput, packs)
