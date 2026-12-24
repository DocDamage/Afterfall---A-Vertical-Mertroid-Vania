import { BIT } from '../../src/input/frame.ts'
import { expect, test } from 'vitest'
import { A, Campaign, Deep, fresh, readBack } from './util.ts'
import { startRun } from '../../src/meta/profile.ts'
import { applyCommand } from '../../src/meta/commands.ts'
import { checkRun } from '../../src/save/shape.ts'
import { fightTitan } from '../../tools/abyss/titan-bot.ts'
import { signature } from '../../src/abyss/styles.ts'
import { coreHP } from '../../src/abyss/titans.ts'
readBack()
function descent(giants = true, tuning: 2 | 3 = 3) {
  const G = fresh()
  startRun(A, G, { id: 'giants', seed: 20261223, mode: 'campaign', start: 0, af: { gravity: true, tuning, giants } })
  return new Deep(G)
}
const rows = Array.from({ length: 6000 }, (_, i) => i).filter((i) => Campaign.at(i).giants !== undefined)
test('all 27 giant anchors wake a separate encounter with a playable checkpoint', () => {
  expect(rows).toHaveLength(27)
  for (const row of rows) {
    const d = descent().put(row).go(2)
    expect(d.dive.sin!.titan?.row).toBe(row)
    expect(d.R.foes.find((f) => f.tag === 'titan')?.hp).toBe(coreHP(d.dive.sin!.titan!))
    expect(checkRun(A, d.G.profile, d.R, d.G.af).errors).toEqual([])
  }
})
test('an ordinary frontal greatsword strike damages the exposed heart', () => {
  const d = descent().put(111, 4)
  d.R.weapon = 'greatsword'
  d.go(2)
  const f = d.R.foes.find((f) => f.tag === 'titan')!
  d.P.x = f.x + 2 * f.face
  d.P.face = f.face === 1 ? -1 : 1
  d.go(1, {}, BIT.strike).go(38)
  expect(f.hp).toBeLessThan(f.max)
})
test.each([2, 3] as const)('heart bonuses respect the warning, heart health and balance revision %i', (tuning) => {
  const d = descent(true, tuning).put(111).go(2)
  const f = d.R.foes.find((q) => q.tag === 'titan')!
  const damage = () => signature(d.ctx(), f, 20)?.damage ?? 20
  d.R.weapon = 'bells'
  d.dive.sin!.titan!.tick = 87
  expect(damage()).toBe(tuning === 3 ? 30 : 20)
  d.dive.sin!.titan!.tick = 88
  expect(damage()).toBe(20)
  d.R.weapon = 'thread'
  expect(damage()).toBe(20)
  f.hp--
  expect(damage()).toBe(tuning === 3 ? 24 : 20)
  f.tag = 'ordinary'
  expect(damage()).toBe(20)
  f.tag = 'titan'
  d.R.weapon = 'scythe'
  expect(damage()).toBe(20)
})
test('previous campaign rules leave the painted giants in the background', () => {
  const d = descent(false).put(rows[0]!).go(5)
  expect(d.dive.sin!.titan).toBeUndefined()
})
test('dying at the second heart and retrying preserves the broken first heart', () => {
  const d = descent().put(111).go(2)
  for (let i = 0; i < 1600 && d.dive.sin!.titan?.phase === 0; i++) d.go(1, {}, fightTitan(d.R))
  expect(d.dive.sin!.titan?.phase).toBe(1)
  d.go(6000, {}, 0, (r) => !!r.R.over)
  expect(d.R.over).toBe('dead')
  expect(applyCommand(d.G, { type: 'phase' }, A).ok).toBe(true)
  expect(d.dive.sin!.titan?.phase).toBe(1)
  expect(d.R.foes.filter((f) => f.tag === 'titan')).toHaveLength(1)
  for (let i = 0; i < 3200 && d.dive.sin!.titan && !d.R.over; i++) d.go(1, {}, fightTitan(d.R))
  expect(d.dive.sin!.giants).toEqual([111])
  expect(d.R.check).toBeNull()
  expect(d.R.foes.some((f) => f.tag === 'titan')).toBe(false)
  d.put(111).go(3)
  expect(d.dive.sin!.titan).toBeUndefined()
})
