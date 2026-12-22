import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { frameFrom } from '../src/input/frame.ts'
import { step } from '../src/sim/step.ts'
import { FILE, follow, lab, type Stored } from '../tools/chains.ts'
import { C } from './util.ts'

const stored = Object.keys(C.weapons).flatMap((w) => JSON.parse(readFileSync(`${FILE}${w}.json`, 'utf8')) as Stored[])
test('C every example chain has a stored performance', () => {
  expect(stored.map((s) => `${s.weapon} ${s.name}`).sort()).toEqual(C.routes.map((r) => `${r.weapon} ${r.name}`).sort())
  expect(stored).toHaveLength(48)
})
for (const s of stored)
  test(`C ${s.weapon} performs ${s.name} from inputs alone`, () => {
    const { steps } = C.routes.find((r) => r.weapon === s.weapon && r.name === s.name)!
    const G = lab(C, s.weapon, steps[0]!.split('.')[1]!, s.layout)
    let hurt = 0
    const f = follow(steps)
    let prior = 0
    for (const [m, n] of s.items)
      for (let i = 0; i < n; i++) {
        const ev = step(G, frameFrom(G.run!.tick + 1, m, prior), C)
        prior = m
        if (f.w.i > 0) hurt += ev.filter((e) => e.kind === 'hurt').length
        f.see(G, ev.filter((e) => e.kind === 'strike').map((e) => e.id)) // prettier-ignore
      }
    expect(f.w).toEqual({ i: steps.length, done: true, lost: false })
    expect(hurt).toBe(0)
  })
