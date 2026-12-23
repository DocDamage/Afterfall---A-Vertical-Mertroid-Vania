import { expect, it } from 'vitest'
import type { GameState } from '../../src/sim/types.ts'
import { living, ord } from './util.ts'

/** Falls in Limbo through a real wound, with an earlier number of deaths. */
function fall(before: number, edit?: (G: GameState) => void, air = 0) {
  const r = living(ord('limbo.lesson'), (G) => {
    G.af!.lw!.p.deaths = before
    edit?.(G)
  }).stand(0, 1)
  r.R.foes = []
  if (air) {
    r.put(r.P.x, r.P.y + 6)
    r.lw.run.air = air
  }
  r.R.hp = 1
  r.P.inv = 0
  r.foe(0.3, { kind: 'gargoyle', mode: 'act' as never, t: 0 })
  r.R.foes[0]!.mode = 'act'
  r.go(4)
  expect(r.R.over).toBe('dead')
  return r
}

it('one death is counted once and leaves a trail, a scar and a mark on the map of falls', () => {
  const r = fall(0)
  r.go(20)
  const p = r.life.p
  expect(p.deaths).toBe(1)
  expect(p.ghost.length).toBeGreaterThan(0)
  expect(Object.values(p.heat).reduce((a, b) => a + b, 0)).toBe(1)
  expect(Math.max(...Object.values(p.scars))).toBeLessThanOrEqual(3)
})

it('a letter comes with the first death and every third one, not between', () => {
  const got = [0, 1, 2, 3, 4, 5].map((n) => fall(n).life.p.letters.length)
  expect(got).toEqual([1, 0, 1, 0, 0, 1])
})

it('a death at the end of a fall of more than two seconds brings a letter too', () => {
  expect(fall(1, undefined, 230).life.p.letters).toHaveLength(0)
  expect(fall(1, undefined, 241).life.p.letters).toHaveLength(1)
})

it('the fifth death brings one keepsake of a rescued resident, once and without a price', () => {
  const r = fall(4, (G) => void (G.af!.p.letters = ['lake', 'loom']))
  const [secured, pouch] = [r.G.profile.secured, r.R.pouch]
  expect(r.cmd({ type: 'settle' }).ok).toBe(true)
  expect(r.life.mementos).toHaveLength(1)
  expect(['lake', 'loom']).toContain(r.life.mementos[0])
  expect(r.life.tx).toContain('memento/5')
  expect(r.G.profile.secured - secured).toBeLessThanOrEqual(pouch)
  expect(r.cmd({ type: 'settle' }).ok).toBe(false)
  expect(r.life.mementos).toHaveLength(1)
  const s = fall(3, (G) => void (G.af!.p.letters = ['lake']))
  s.cmd({ type: 'settle' })
  expect(s.life.mementos).toHaveLength(0)
})
