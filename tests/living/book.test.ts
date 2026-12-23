import { expect, test } from 'vitest'
import { Preview } from '../../src/app/preview.ts'
import { Guide } from '../../src/app/guide.ts'
import { fullContent } from '../../src/afterfall/registry.ts'
import { circle, circlesOf, falls, nameOf, notes, pinned } from '../../src/living/complete.ts'
import { performance_ } from '../../src/living/lab.ts'
import { applyCommand } from '../../src/meta/commands.ts'
import { follow } from '../../tools/chains.ts'
import { C as plain } from '../util.ts'
import { L, living, ord } from './util.ts'

const full = fullContent()
const view = { react() {}, render() {} } as never

test('every combination has a stored performance that really makes its attacks in a row', async () => {
  expect(full.routes).toHaveLength(64)
  for (const r of full.routes) {
    const p = await performance_({ plain, full }, r)
    expect(p, r.name).not.toBeNull()
    const show = new Preview(view, p!.C, { ...r, G: p!.G, items: p!.items })
    const g = new Guide(r.name, r.steps)
    const f = follow(r.steps)
    let made = false
    while (show.tick()) {
      const a = show.G.run!.p.atk
      made = g.see(a) || made
      f.see(show.G, [])
    }
    expect(made, `${r.weapon} ${r.name}`).toBe(true)
    expect(show.done).toBe(true)
  }
})
test('a preview starts over from exactly the same state and answers half speed and single steps', async () => {
  const r = full.routes[0]!
  const p = (await performance_({ plain, full }, r))!
  const before = JSON.stringify(p.G)
  const show = new Preview(view, p.C, { ...r, G: p.G, items: p.items })
  show.rate = 0.5
  show.frame(0.1)
  expect(show.G.run!.tick - JSON.parse(before).run.tick).toBe(6)
  show.nudge()
  expect(show.running).toBe(false)
  show.frame(0.1)
  expect(show.G.run!.tick - JSON.parse(before).run.tick).toBe(7)
  show.restart()
  expect(JSON.stringify(show.G)).toBe(before)
})

test('circle completion counts every id once and keeps three categories', () => {
  const s = living(1)
  const { G } = s
  G.profile.memories = ['limbo']
  G.profile.bossClears = ['limbo']
  G.profile.tethers = []
  G.af!.p.letters = []
  G.af!.p.doors = []
  G.profile.solved = []
  G.af!.lw!.flags = ['living.limbo.tell', 'tone.1', 'living.lust.tell']
  const c = circle(L, G, 'limbo')
  expect(c.parts.map((p) => p.name)).toEqual(['Story', 'Optional rooms', 'Living World'])
  expect(c.parts[0]).toMatchObject({ found: 2, total: 3 })
  expect(c.parts[1]!.found).toBe(0)
  expect(c.parts[1]!.total).toBeGreaterThanOrEqual(2)
  expect(c.parts[2]).toMatchObject({ found: 2, total: 4 })
  expect(c.percent).toBe(Math.floor((100 * 4) / c.total))
  G.af!.lw!.flags.push('living.limbo.giant')
  expect(circle(L, G, 'limbo').parts[2]).toMatchObject({ found: 3, total: 4 })
  expect(circlesOf(L, G)).toHaveLength(10)
})
test('the map of falls keeps only cells inside rooms that exist', () => {
  const { life } = living(1)
  life.p.heat = { 'limbo.lesson/2/-3': 4, 'limbo.lesson/40/-3': 9, 'limbo.lesson/1/-400': 2, 'nowhere/1/-1': 5, 'lust.vault/0/-2': 1 }
  expect(falls(L, life)).toEqual([
    { tid: 'limbo.lesson', n: 4, cells: [[2, -3, 4]] },
    { tid: 'lust.vault', n: 1, cells: [[0, -2, 1]] },
  ])
}) // prettier-ignore
test('a circle is marked on the map after two missed chances, with its general clue only', () => {
  const { life } = living(1)
  expect(pinned(life, 'greed')).toBe('')
  life.q.eligibleVisits.coin = 2
  expect(pinned(life, 'greed')).toMatch(/^Greed has/)
  life.p.seen.push('coin')
  expect(pinned(life, 'greed')).toBe('')
})
test('finds and observations have plain names', () => {
  const { life } = living(1)
  life.flags = ['living.limbo.tell', 'living.lust.rare']
  life.cards = ['clue.garden', 'anomaly.mobius', 'enc.coin', 'unknown.x']
  const n = notes(life)
  expect(n).toHaveLength(5)
  for (const q of n) {
    expect(q.name).toBeTruthy()
    expect(q.text).toBeTruthy()
  }
  for (const id of ['living.limbo.tell', 'living.greed.coin', 'tone.3', 'chamber', 'cache.limbo.vault', 'bell.limbo.lesson:0'])
    expect(nameOf(L, id), id).not.toBe(id)
}) // prettier-ignore

test('a guardian fight can begin again from the pause page, with what the player owned at its door', () => {
  const s = living(ord('limbo.boss')).go(60)
  const R = () => s.G.run!
  expect(R().boss).toBeTruthy()
  expect(typeof R().check).toBe('string')
  const door = JSON.parse(R().check!)
  R().pouch += 40
  R().hp = 1
  // Without the wish to begin again a living courier has nothing to retry.
  expect(R().over).toBeFalsy()
  expect(applyCommand(s.G, { type: 'phase' }, L).ok).toBe(false)
  const r = applyCommand(s.G, { type: 'phase', restart: true }, L)
  expect(r.ok).toBe(true)
  expect(R().hp).toBe(door.run.hp)
  expect(R().pouch).toBe(door.run.pouch)
  expect(R().over).toBeFalsy()
  // Outside a fight there is nothing to begin again.
  const calm = living(ord('limbo.lesson')).go(30)
  expect(applyCommand(calm.G, { type: 'phase', restart: true }, L).ok).toBe(false)
})
test('the quiet menu opens from the map under the rule of its own control', () => {
  const s = living(ord('limbo.lesson')).stand(0, 1)
  expect(s.act('rest').ok).toBe(true)
  expect(s.G.run!.ask).toBe('living.leisure')
  const t = living(ord('limbo.lesson')).stand(0, 1)
  t.P.sup = null
  expect(t.act('rest').ok).toBe(false)
})
