import { expect, it } from 'vitest'
import { above, C } from '../../tools/road/pilot.ts'
import { galleries } from '../../src/abyss/road/galleries.ts'
import { paths, wings, ranks } from '../../src/abyss/road/wings.ts'
import { explore, known, column } from '../../src/abyss/road/survey.ts'
import { stageAtRow } from '../../src/abyss/road/road.ts'
import { newAtlas, newRoad } from '../../src/abyss/road/state.ts'
import { tempered } from '../../src/content/feel.ts'
import { BIT, frameFrom } from '../../src/input/frame.ts'
import { step } from '../../src/sim/step.ts'
import { applyCommand } from '../../src/meta/commands.ts'
import { stops } from '../../src/abyss/road/ways.ts'
import { checkRun } from '../../src/save/shape.ts'
import { readKeep } from '../../src/afterfall/save.ts'
const rules = tempered(C)

it('keeps every court off the old seals and gives each side its own permanent crest', () => {
  const ids = new Set<number>()
  const r = { ...newRoad(), bounty: 0 }
  expect(wings.length).toBe(54)
  for (const st of [galleries[0]!, ...wings]) {
    for (let n = st.first; n <= st.last; n++) expect(stageAtRow(n, r)).toBe(st)
    const pair = paths.get(st.id)!
    expect(pair[0]!.reward).not.toBe(pair[1]!.reward)
    for (const w of pair) {
      ids.add(w.id)
      expect(st.loot[w.prize]?.k).toBe('crest')
      expect(st.switches[w.switch]?.ch).toBe(w.cut)
    }
  }
  expect(ids.size).toBe(110)
})

it('reveals adjacent landings without painting unseen floors, the far wing or the intervening road', () => {
  const k = newAtlas(),
    st = wings[0]!,
    base = -st.last * 5
  const w = paths.get(st.id)![1]!
  explore(k, st, 16, base + 25)
  expect(known(k, 2, st.last - 4)).toBe(true)
  expect(known(k, 2, st.last - 2)).toBe(false)
  expect(known(k, -2, st.last - 4)).toBe(false)
  explore(k, st, w.drop, base + 16)
  expect(known(k, column(w.drop), st.last - 2)).toBe(true)
  expect(known(k, column(w.drop), st.last)).toBe(false)
  expect(known(k, 0, st.first - 1)).toBe(false)
})

// Run every layout with ALL_COURTS=1. The short pass drives one example of each floor plan.
for (const st of process.env.ALL_COURTS ? wings : wings.slice(0, 2))
  for (const w of paths.get(st.id)!) {
    it(
      st.name + ' ' + w.route + ' from the shelf above to the next descent',
      () => {
        const g = above(st, 7, undefined, rules),
          r = g.run!,
          p = r.p,
          road = r.af!.ab!.sin!.road!,
          k = g.af!.ab!.atlas!
        const d = w.d
        let prior = 0,
          s = 0,
          jump = 0
        for (let i = 0; i < 8500; i++) {
          const L = road.live,
            y = p.y + st.last * 5,
            u = p.x * d
          if (y < -1 || r.over || r.ask) break
          const on = L?.id === st.id
          const first = w.drop,
            second = w.turn
          let m: number = 0,
            goal = first
          if (s === 0 && y < 13 && on) s = 1
          if (s === 2 && y > 10) s = 1
          if (s === 1 && y < 3) s = 2
          if (L?.done) s = 3
          const lever = st.switches.find((q) => Math.sign(q.x) === d && q.y < 18)
          if (s === 1) goal = lever && !L?.u[lever.ch] ? lever.x * d : second
          if (s === 2) goal = !L?.v[w.lock] ? (w.altar > second ? w.altar - 17 : w.altar + 16) : w.altar
          if (s === 3) goal = 0
          const dir = Math.sign(goal - u) * d
          m = dir < 0 ? BIT.left : BIT.right
          if (Math.abs(goal - u) < 1.25) {
            m = 0
            if (s === 1 && lever && !L?.u[lever.ch]) m = i % 15 === 0 ? BIT.interact : 0
            else if (s !== 2) m = BIT.down | (i % 29 === 0 ? BIT.jump : 0)
          }
          if (!on) m = BIT.down | (i % 36 === 0 ? BIT.jump : 0)
          const f = r.foes.find((f) => f.tag === 'road' && Math.abs(f.x - p.x) < 4.3 && Math.abs(f.y - p.y) < 2.2)
          if (f && p.sup && s !== 3) {
            const dx = f.x - p.x
            m = Math.abs(dx) > 3.4 || dx * p.face < 0 ? (dx < 0 ? BIT.left : BIT.right) : 0
            if (i % 15 === 0) m |= BIT.strike
          }
          const mid = (first + second) / 2
          if (
            !f &&
            p.sup &&
            ((w.route === 'Spire' && s === 1 && u > mid - 9 && u < mid - 1) ||
              (w.route === 'Shaft' && s === 2 && u > mid + 3 && u < mid + 4.1))
          ) {
            m |= BIT.jump
            jump = 1
          }
          if (jump && (jump === 1 || p.vy > 0) && jump++ < 44) m |= BIT.jump
          else jump = 0
          if (p.ledge) m = BIT.down
          step(g, frameFrom(r.tick + 1, m, prior), rules)
          prior = m
        }

        expect(k.marks).toEqual([w.id])
        expect(road.solved).toContain(st.id)
        expect(p.y + st.last * 5).toBeLessThan(-1)
        expect(checkRun(rules, g.profile, structuredClone(r), g.af).errors).toEqual([])
        expect(readKeep(g.af!).why).toBe('')
      },
      20000,
    )
  }
const st = galleries[0]!
for (const w of paths.get(st.id)!) {
  it(
    w.route + ' ' + w.d + ' returns past the bells and keeps its gift through fast travel',
    () => {
      const d = w.d,
        g = above(st, 7, undefined, rules),
        r = g.run!,
        p = r.p,
        road = r.af!.ab!.sin!.road!,
        k = g.af!.ab!.atlas!
      let prior = 0,
        high = false
      for (let i = 0; i < 5600; i++) {
        const L = road.live,
          y = p.y + st.last * 5,
          u = p.x * d
        if (y < -1 || r.over || r.ask) break
        if (y >= 10 && u > 76) high = true
        const goal = !L?.done ? 35 : high ? 0 : 88
        let m: number = goal > u ? (d > 0 ? BIT.right : BIT.left) : d > 0 ? BIT.left : BIT.right
        if (!L) m = BIT.down | (i % 36 === 0 ? BIT.jump : 0)
        if (L && !L.done && Math.abs(u - 35) < 1.8) m = i % 15 === 0 ? BIT.interact : 0
        if (
          L?.done &&
          p.sup &&
          ((!high && d < 0 && u > 66 && u < 69) || (!high && u > 86 && (d > 0 || p.sup === 'rd:0')))
        )
          m |= BIT.jump
        if (L?.done && !high && Math.abs(u - 88) < 1.4) m &= BIT.jump
        if (!p.sup && p.vy > 0 && prior & BIT.jump) m |= BIT.jump
        const f = r.foes.find((f) => f.tag === 'road' && Math.abs(f.x - p.x) < 4.3 && Math.abs(f.y - p.y) < 2.2)
        if (f && p.sup) {
          m = Math.abs(p.x - f.x) > 3.45 || (f.x - p.x) * p.face < 0 ? (f.x < p.x ? BIT.left : BIT.right) : 0
          if (i % 15 === 0) m |= BIT.strike
        }
        if (p.ledge) m = BIT.down
        step(g, frameFrom(r.tick + 1, m, prior), rules)
        prior = m
        if (k.marks?.includes(w.id) && u < 19 && p.sup) {
          const to = stops(g).find((s) => s.kind === 'court')

          expect(applyCommand(g, { type: 'af', do: 'abyss', act: 'travel', n: to!.n }, rules).ok).toBe(true)
          for (let j = 0; j < 100; j++) step(g, frameFrom(r.tick + 1, 0, 0), rules)
          expect(ranks(k)[w.reward]).toBe(1)
          expect(road.live?.v[w.cut]).toBe(1)
          expect(road.live?.v[w.lock]).toBe(1)
          expect(p.x).toBeCloseTo(6)
          expect(checkRun(rules, g.profile, structuredClone(r), g.af).errors).toEqual([])
          const saved = readKeep(JSON.parse(JSON.stringify(g.af))).keep!.ab!.atlas!
          expect(saved.survey).toEqual(k.survey)
          expect(saved.marks).toEqual([w.id])
          return
        }
      }
      throw Error('Failed to get back to the bells')
    },
    20000,
  )
}
