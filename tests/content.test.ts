import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { baseInput } from '../src/content/base.ts'
import { ContentError, loadContent } from '../src/content/load.ts'
import { floorLabel, group, loopWorld, ordOfFloor, planRoute, refAt } from '../src/world/route.ts'
import { C, SEED } from './util.ts'

const copy = () => structuredClone(baseInput) as { catalog: any; rooms: any; moves: any } // eslint-disable-line @typescript-eslint/no-explicit-any
const fails = (f: (b: ReturnType<typeof copy>) => void): string => {
  const b = copy()
  f(b)
  try {
    loadContent(b)
  } catch (e) {
    expect(e).toBeInstanceOf(ContentError)
    return (e as Error).message
  }
  return ''
}

const plan = new URL('../../Plan/', import.meta.url)
test.skipIf(!existsSync(plan))('P base content matches the supplied plan', () => {
  for (const f of ['catalog.json', 'rooms.json'])
    expect(readFileSync(new URL('../src/content/base/' + f, import.meta.url), 'utf8')).toBe(
      readFileSync(new URL(f, plan), 'utf8'),
    )
})
test('P base content has the expected counts', () => {
  expect(Object.keys(C.rooms)).toHaveLength(66)
  expect(C.campaign).toHaveLength(47)
  expect(C.catalog.worlds).toHaveLength(15)
  expect(C.catalog.bosses).toHaveLength(14)
  expect(Object.keys(C.attacks)).toHaveLength(36)
  expect(C.catalog.relics).toHaveLength(12)
  expect(Object.keys(C.moves)).toHaveLength(60)
  expect(C.routes).toHaveLength(48)
})
test('P broken inputs fail on the exact field', () => {
  expect(fails((b) => delete b.catalog.attacks.rush)).toContain('bosses[0].phases[0][0]: unknown move rush')
  expect(
    fails((b) => {
      const r = b.rooms.rooms.find((x: { id: string }) => x.id === 'limbo.vault')
      r.props.find((p: string[]) => p[0] === 'cache')[1] = 4
    }),
  ).toMatch(/rooms\[3\]\.props\[3\]: cache has no support/)
  expect(fails((b) => b.rooms.rooms.push(structuredClone(b.rooms.rooms[0])))).toContain('duplicate room bridge')
  expect(fails((b) => (b.rooms.rooms[0].height = Infinity))).toContain('rooms.rooms[0].height')
  expect(
    fails((b) => {
      const r = b.rooms.rooms.find((x: { id: string }) => x.id === 'lust.rest')
      r.props = r.props.filter((p: string[]) => p[0] !== 'exit')
    }),
  ).toContain('rest room has no exit')
  expect(fails((b) => (b.moves.moves[0].chainOnHit = ['nothing']))).toContain('unknown move nothing')
})
test('Q bags never repeat a neighbouring world and keep fixed indices', () => {
  for (const seed of [1, SEED, 0xffffffff]) {
    for (let g = 0; g < 100; g++) expect([...group(seed, g)].sort()).toEqual([0, 1, 2])
    for (let l = 1; l < 300; l++) expect(loopWorld(seed, l)).not.toBe(loopWorld(seed, l - 1))
  }
  expect([0, 4, 5, 9, 14].map(floorLabel)).toEqual([
    'Loop +1 · Floor 1/5', 'Loop +1 · Floor 5/5', 'Loop +2 · Floor 1/5', 'Loop +2 · Floor 5/5', 'Loop +3 · Floor 5/5',
  ]) // prettier-ignore
  expect(ordOfFloor(14)).toBe(16)
  expect(refAt(C, 'quantum', SEED, [], 16)!.floor).toBe(14)
})
test('P route tops are contiguous', () => {
  const r = planRoute(C, SEED, 'campaign', 0, 47)
  for (let i = 1; i < r.length; i++) expect(r[i]!.top).toBe(r[i - 1]!.top - C.rooms[r[i - 1]!.tid]!.height)
  const wrath = r.find((x) => x.tid === 'wrath.lesson')!
  expect(wrath.top).toBeLessThan(0)
  const q = planRoute(C, SEED, 'quantum', 0, 30)
  for (let i = 1; i < q.length; i++) expect(q[i]!.top).toBe(q[i - 1]!.top - C.rooms[q[i - 1]!.tid]!.height)
})
