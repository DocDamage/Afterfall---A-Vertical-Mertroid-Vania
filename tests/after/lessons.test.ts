import { expect, test } from 'vitest'
import { fullContent, lessonPack } from '../../src/afterfall/registry.ts'
import { checkPack } from '../../src/content/load.ts'
import { defaults } from '../../src/app/settings.ts'
import { provePack } from '../../src/world/packs.ts'
import { C } from '../util.ts'

test('K the eight optional lessons are valid and off until they are chosen', () => {
  const r = checkPack(lessonPack, C)
  expect(r.reports).toEqual([])
  expect(r.pack!.rooms).toHaveLength(8)
  expect(new Set(r.pack!.rooms.map((x) => x.world)).size, 'one for each circle after the first').toBe(8)
  expect(defaults().packs).not.toContain(lessonPack.id)
  // The expansion itself never replaces a room of the original campaign.
  for (const [id, room] of Object.entries(C.rooms)) expect(fullContent().rooms[id], id).toEqual(room)
})
test('K every optional lesson can be completed with starter equipment', () => {
  expect(provePack(lessonPack).map((x) => [x.room, x.ok, x.why])).toEqual(
    lessonPack.rooms.map((x) => [x.id, true, expect.any(String)]),
  )
}, 120000)
