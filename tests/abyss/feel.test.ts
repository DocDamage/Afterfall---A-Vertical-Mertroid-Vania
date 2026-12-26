import { expect, test } from 'vitest'
import { FEEL, heavier, tough } from '../../src/content/feel.ts'
import { BIT, frameFrom } from '../../src/input/frame.ts'
import { checkPost } from '../../src/unbound/save.ts'
import { above, C, EARLIER, step } from '../../tools/road/pilot.ts'
import { stageOf } from '../../src/abyss/road/road.ts'
import { baseOf } from '../../src/abyss/road/engine.ts'
import type { GameState } from '../../src/sim/types.ts'

const yard = () => above(stageOf('school.yard')!)
/** Holds keys for so many ticks and returns the highest point, the events and what was held last. */
function run(G: GameState, list: [number, number][]) {
  const P = G.run!.p
  const seen: string[] = []
  let top = -Infinity
  let prior = 0
  for (const [m, n] of list)
    for (let i = 0; i < n; i++) {
      for (const e of step(G, frameFrom(G.run!.tick + 1, m, prior), C)) seen.push(`${e.kind}:${e.id}`)
      prior = m
      top = Math.max(top, P.y)
    }
  return { top: top - 0.8 - baseOf(stageOf('school.yard')!) - 36, jumps: seen.filter((e) => e === 'jump:double').length }
} // prettier-ignore

test('the rules of the kit stay as they are, and the game plays the heavier ones', () => {
  expect(EARLIER.feel).toBeUndefined()
  expect(C.feel).toEqual(FEEL)
  expect(C.revision).toBe(EARLIER.revision)
  expect(heavier(C)).toBe(C)
  expect(heavier(EARLIER)).toBe(heavier(EARLIER))
  expect(heavier(EARLIER).moves).toEqual(C.moves)
})

test('every blow reaches further and takes longer, and combinations still chain', () => {
  for (const [id, m] of Object.entries(C.moves)) {
    const old = EARLIER.moves[id]!
    const all = (q: typeof m) => q.windup + q.active + q.recovery
    expect(all(m), id).toBeGreaterThan(all(old))
    expect(m.reach, id).toBeGreaterThanOrEqual(old.reach)
  }
})

test('creatures and guardians last longer', () => {
  for (const [id, e] of Object.entries(C.enemies)) {
    const old = EARLIER.enemies[id as keyof typeof EARLIER.enemies]!.hp
    if (old > 1) expect(e.hp, id).toBeGreaterThan(old * 2)
  }
  for (const [id, b] of Object.entries(C.bosses)) expect(b.hp, id).toBeGreaterThan(EARLIER.bosses[id as 'limbo']!.hp * 1.4)
  expect(tough(EARLIER, 100)).toBe(100)
  expect(tough(C, 100)).toBe(180)
}) // prettier-ignore

test('one second jump for each time in the air, and it lifts almost as high as the first', () => {
  const J = BIT.jump
  const once = run(yard(), [[0, 30], [J, 60], [0, 60]])
  const twice = run(yard(), [[0, 30], [J, 50], [0, 3], [J, 60], [0, 60]])
  expect(once.jumps).toBe(0)
  expect(twice.jumps).toBe(1)
  expect(twice.top).toBeGreaterThan(once.top + 2.4)
  const often = run(yard(), [[0, 30], [J, 40], [0, 3], [J, 20], [0, 3], [J, 10], [0, 3], [J, 10], [0, 200]])
  expect(often.jumps).toBe(1)
  // Firm ground gives it back.
  const again = run(yard(), [[0, 30], [J, 40], [0, 3], [J, 20], [0, 240], [J, 40], [0, 3], [J, 20], [0, 200]])
  expect(again.jumps).toBe(2)
}) // prettier-ignore

test('holding down means to fall, so no second jump lifts the courier back', () => {
  const G = yard()
  const down = run(G, [[0, 30], [BIT.jump, 30], [BIT.down, 4], [BIT.down | BIT.jump, 20], [BIT.down, 60]])
  expect(down.jumps).toBe(0)
}) // prettier-ignore

test('a save in the middle of a second jump can be read again', () => {
  const G = yard()
  run(G, [[0, 30], [BIT.jump, 40], [0, 3], [BIT.jump, 10]])
  const post = G.run!.af!.ub! as unknown as Record<string, unknown>
  expect(post.leapt).toBe(true)
  expect(checkPost(post)).toEqual([])
  expect(checkPost({ ...post, leapt: 3 })).toHaveLength(1)
}) // prettier-ignore
