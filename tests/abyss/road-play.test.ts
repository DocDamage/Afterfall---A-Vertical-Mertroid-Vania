import { expect, test } from 'vitest'
import { annexes } from '../../src/abyss/road/annex.ts'
import { giants } from '../../src/abyss/road/giants.ts'
import { stages } from '../../src/abyss/road/stages.ts'
import { drop } from '../../tools/road/campaign.ts'
import { exitOf, halls, press } from '../../tools/road/exits.ts'
import { above, C, kept, step } from '../../tools/road/pilot.ts'
import { formed, forms } from '../../tools/road/forms.ts'
import { beside } from '../../tools/road/hunt.ts'
import { ASKED, purse } from '../../tools/road/purse.ts'
import { diariesOf, report, summary, totalOf } from '../../tools/road/times.ts'
import { CRAFT_COST } from '../../src/abyss/road/tales.ts'
import { BIT, frameFrom } from '../../src/input/frame.ts'
import { stateDigest, type Item } from '../../src/input/trace.ts'
import type { GameState } from '../../src/sim/types.ts'

/** Presses the recorded keys on a new save, without any help. */
function play(G: GameState, items: Item[]) {
  let prior = 0
  for (const it of items) {
    if (!Array.isArray(it)) throw new Error('Only presses are recorded on the road')
    for (let i = 0; i < it[1]; i++) {
      step(G, frameFrom(G.run!.tick + 1, it[0], prior), C)
      prior = it[0]
    }
  }
  return G.run!
}
const sin = (R: ReturnType<typeof play>) => R.af!.ab!.sin!
// Trials repeat a stretch that is on the list already.
const rooms = [...stages, ...annexes].filter((s) => !s.id.startsWith('trial.'))

test('every way through every stretch can be walked with the first equipment', () => {
  const wrong: string[] = []
  for (const st of rooms) {
    if (!st.way.length) wrong.push(`${st.id} has no way`)
    st.way.forEach((_, i) => {
      const items = kept(`${st.id}-${i}`)
      if (!items) return wrong.push(`${st.id}#${i} was never recorded`)
      const R = play(above(st), items)
      if (!sin(R).road!.solved.includes(st.id)) wrong.push(`${st.id}#${i} is not finished any more`)
    })
  }
  expect(wrong).toEqual([])
}, 120_000)

test('the rooms of the Nadir can be finished in every form that camps and pact give them', () => {
  const wrong = forms.flatMap((f) => {
    const items = kept(f.name)
    return items && sin(play(formed(f), items)).road!.solved.includes(f.id) ? [] : [f.name]
  })
  expect(wrong).toEqual([])
})

test('a finished stretch is safe, and its open floor leads out from where it ends', () => {
  const wrong: string[] = []
  for (const st of stages)
    st.way.forEach((_, i) => {
      const G = above(st)
      play(G, kept(`${st.id}-${i}`)!)
      const out = drop({ G, prior: 0, items: [] }, st)
      if (!out) wrong.push(`${st.id}#${i} cannot be left`)
      else if (out.G.run!.hp < G.run!.hp - 1) wrong.push(`${st.id}#${i} costs ${G.run!.hp - out.G.run!.hp} hearts`)
    })
  expect(wrong).toEqual([])
}, 120_000)

test('every hall of the school leads on to the next one', () => {
  expect(halls.length).toBe(9)
  halls.forEach((st, i) => {
    const G = above(st)
    press(G, exitOf(st))
    expect(G.run!.af!.side, st.id).toBe(halls[i + 1] ? `rd.${halls[i + 1]!.id}` : '')
  })
}, 120_000)

test('all twenty-seven giants fall to the scythe', () => {
  const wrong: string[] = []
  for (const g of giants) {
    const items = kept(`giant-${g.row}-scythe`)
    if (!items) wrong.push(`${g.st.name} was never recorded`)
    else {
      const R = play(beside(g.row), items)
      if (R.over || !sin(R).giants!.includes(g.row)) wrong.push(`${g.st.name} stands`)
    }
  }
  expect(wrong).toEqual([])
}, 120_000)

test('nobody has to gather shards twice: a straight descent pays for every camp and every craft', () => {
  let left = 0
  for (let c = 0; c < 9; c++) {
    const p = purse(c)
    expect(p.way + p.giants, `circle ${c + 1}`).toBeGreaterThanOrEqual(ASKED)
    left += p.way + p.giants - ASKED
  }
  expect(left).toBeGreaterThanOrEqual(3 * CRAFT_COST)
}, 120_000)

test('the diary of a save becomes a report', () => {
  const G = above(stages[0]!)
  play(G, kept(`${stages[0]!.id}-0`)!)
  const found = diariesOf(JSON.parse(JSON.stringify({ payload: { after: { keep: G.af } } })))
  expect(found).toHaveLength(1)
  const d = found[0]!
  expect(totalOf(d)).toBeGreaterThan(600)
  expect(report({ file: 'one.json', d }).join('\n')).toContain('Limbo')
  expect(summary([{ file: 'one.json', d }]).join('\n')).toContain('stopped in Limbo')
  expect(summary([{ file: 'two.json', d: { ...d, end: 'won' } }]).join('\n')).toContain('1 finished')
})

test('a fall from one stretch into the next is the same after a reload', () => {
  const st = stages[0]!
  const G = above(st)
  const items = kept(`${st.id}-0`)!
  play(G, items)
  const top = G.run!.p.y
  let twin = JSON.parse(JSON.stringify(G)) as GameState
  let prior = 0
  for (let i = 0; i < 2400 && G.run!.p.y > top - 130; i++) {
    const { x, sup } = G.run!.p
    const m = sup && Math.abs(x) > 1 ? (x > 0 ? BIT.left : BIT.right) : BIT.down | (sup && i % 20 === 0 ? BIT.jump : 0)
    G.run!.hp = twin.run!.hp = 6
    for (const g of [G, twin]) step(g, frameFrom(g.run!.tick + 1, m, prior), C)
    prior = m
    expect(G.run!.p.py - G.run!.p.y).toBeLessThan(2)
    expect(stateDigest(twin)).toBe(stateDigest(G))
    if (i % 10 === 0) twin = JSON.parse(JSON.stringify(G)) as GameState
  }
  expect(G.run!.p.y).toBeLessThan(top - 60)
}, 60_000)
