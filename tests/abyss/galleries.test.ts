import { describe, expect, it } from 'vitest'
import { galleries } from '../../src/abyss/road/galleries.ts'
import { readKeep } from '../../src/afterfall/save.ts'
import { tempered } from '../../src/content/feel.ts'
import { BIT, frameFrom, idle } from '../../src/input/frame.ts'
import { checkRun } from '../../src/save/shape.ts'
import { hitFoe } from '../../src/sim/combat.ts'
import { context } from '../../src/sim/kit.ts'
import { step } from '../../src/sim/step.ts'
import { above, C } from '../../tools/road/pilot.ts'

const rules = tempered(C)
const entry = galleries[0]!
const walk = (d: number) => (d > 0 ? BIT.right : BIT.left)

function play(st = entry, west = false) {
  const g = above(st, 7, undefined, rules)
  const r = g.run!,
    p = r.p,
    road = r.af!.ab!.sin!.road!
  const bell = st.switches.find((s) => s.look === 'bell' && (west ? s.x < 0 : st !== entry || s.x > 0))!
  const d = Math.sign(bell.x)
  const height = () => p.y + st.last * 5
  let prior = 0
  function press(mask: number) {
    const ev = step(g, frameFrom(r.tick + 1, mask, prior), rules)
    prior = mask
    return ev
  }
  function approach() {
    // Only presses from the shelf above. Walk out on the balcony, turn at the stairs, then return through the crypt.
    const live = road.live
    const y = height()
    if (live?.id !== st.id) return BIT.down | (r.tick % 36 ? 0 : BIT.jump)
    if (live.done) return walk(-Math.sign(p.x))
    if (y < 3 && Math.abs(p.x - bell.x) < 1.8) return r.tick % 15 ? 0 : BIT.interact
    const high = st !== entry && y > 19
    if (high && -d * p.x > st.half - 3) return 0
    let m: number = walk(high ? -d : d)
    const f = r.foes.find((q) => q.tag === 'road' && Math.abs(q.x - p.x) < 4.3 && Math.abs(q.y - p.y) < 2.2)
    if (f && p.sup) {
      const dx = f.x - p.x
      m = Math.abs(dx) > 3.45 || dx * p.face < 0 ? walk(dx) : 0
      if (!(r.tick % 15)) m |= BIT.strike
    }
    const leap = ({ 2: 21, 6: -26.5, 8: -23.5 } as Record<number, number>)[st.c]
    if (p.sup && y < 2 && leap !== undefined && (p.x - leap) * d > 0 && (p.x - leap) * d < 1) m |= BIT.jump
    if (prior & BIT.jump && !p.sup && p.vy > 0) m |= BIT.jump
    return m
  }
  return { g, r, p, road, height, press, approach }
}

describe('the cross galleries with the starting scythe', () => {
  for (const st of galleries)
    for (const west of st === entry ? [false, true] : [false]) {
      it(st.name + (west ? ' west' : ''), () => {
        const { r, road, height, press, approach } = play(st, west)
        expect(road.bounty).toBe(0)
        for (let i = 0; i < 4000 && !r.over && !r.ask && height() >= -1; i++) press(approach())
        expect(road.solved).toContain(st.id)
        expect(road.bounty).toBeGreaterThan(0)
        expect(r.hp).toBeGreaterThan(0)
        expect(height()).toBeLessThan(-1)
        if (st === entry) {
          expect(road.live?.v.slice(0, 2)).toEqual(west ? [1, 0] : [0, 1])
          if (west) expect(r.pouch).toBeGreaterThanOrEqual(48)
          else expect(r.af!.ab!.s.armor).toBeGreaterThan(0)
        }
      })
    }
})

function clash(block = false) {
  const rig = play()
  const { r, p, press, approach } = rig
  for (let i = 0; i < 500; i++) {
    const m = approach()
    if (block && m & BIT.strike) {
      const f = r.foes.find((q) => q.x > 0)!
      Object.assign(f, { kind: 'sentinel', face: -1, mode: 'idle', t: 0 })
    }
    const ev = press(m)
    if (p.atk?.impact) return { ...rig, hit: p.atk.impact, ev }
  }
  throw Error('No blade contact')
}

it('holds the contact pose, preserves a save during impact, and takes a guard tap during hit stop', () => {
  const { r, p, g, hit, ev, press } = clash()
  expect(hit.guard).toBe(false)
  expect(hit.x).toBeLessThan(r.foes.find((q) => q.x > 0)!.x)
  expect(ev.find((e) => e.kind === 'hit')).toMatchObject({ x: hit.x, y: hit.y })
  expect(checkRun(rules, g.profile, JSON.parse(JSON.stringify(r)), g.af).errors).toEqual([])
  const held = p.atk!.t,
    pause = r.freeze
  expect(pause).toBeGreaterThanOrEqual(6)
  for (let i = 0; i < pause; i++) press(i === 1 ? BIT.parry : 0)
  expect(p.atk!.t).toBe(held)
  for (let i = 0; i < 6; i++) press(0)
  expect(r.af!.guard).toBeTruthy()
  expect(p.atk).toBeNull()
})

it('rebounds off a raised shield without rewarding a hit', () => {
  const { p, hit, ev, r } = clash(true)
  expect(hit.guard).toBe(true)
  expect(p.atk?.landed).toBe(false)
  expect(ev.find((e) => e.kind === 'hit')).toMatchObject({ id: 'guard', n: 0 })
  expect(r.soul).toBe(0)
})

it.each([false, true])('pays the fifth kill once and increases attack, wounded %s', (hurt) => {
  const { r, g, road } = clash()
  const s = context(rules, g, idle())
  road.bounty = 4
  if (hurt) r.hp--
  const hp = r.hp,
    soul = r.soul
  const damage = () => rules.x!.weaponDamage!(r, r.weapon, 100)
  const before = damage()
  hitFoe(
    s,
    r.foes.find((q) => q.x > 0)!,
    999,
    { soul: 0, reso: false },
  )
  expect(road.bounty).toBe(5)
  expect(r.hp).toBe(hp + (hurt ? 1 : 0))
  expect(r.soul).toBe(soul + (hurt ? 0 : 25))
  expect(damage()).toBeCloseTo(before * 1.04)
})

it('saves the eighth form only with the seven masteries', () => {
  const k = play().g.af!
  k.form = 'unbound'
  k.ub!.master.fill(3)
  expect(readKeep(k).why).toBe('')
  k.ub!.master[0] = 2
  expect(readKeep(k).keep).toBeUndefined()
})
