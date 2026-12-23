import { existsSync, readFileSync } from 'node:fs'
import { chai, describe, expect, it } from 'vitest'
import { frameFrom } from '../../src/input/frame.ts'
import { step } from '../../src/sim/step.ts'
import { costs, travel } from '../../src/unbound/kit/content.mjs'
import { TRACKS } from '../../src/unbound/rooms.ts'
import { costOf } from '../../src/unbound/travel.ts'
import { B, free, ord, plainStart, range, ring, rich, routeStart, U, type Free } from './util.ts'

chai.config.truncateThreshold = 0
/** In the ring with one technique chosen. */
const with_ = (i: number) => {
  const L = ring()
  L.R.foes = []
  L.vault.move = i
  L.ub.st = 100
  L.P.face = 1
  return L
}
const used = (L: Free, i: number) => L.ev.filter((e) => e.kind === 'af' && e.id === `ub.move:${i}`).length
const press = (L: Free, keys = {}) => L.go(2, keys, B.travel).go(1, keys)
const air = (L: Free, up = 4) => L.put(L.P.x, L.P.y + up).go(1)

describe('sixteen techniques', () => {
  it('have a name, a price and a lesson each', () => {
    expect(new Set(travel).size).toBe(16)
    expect(costs).toHaveLength(16)
  })
  it('swings on the scarf and gains speed', () => {
    const L = with_(0)
    press(air(L, 3))
    expect(L.ub.rope).toBeTruthy()
    const x = L.P.x
    L.go(40, { right: true })
    expect(L.P.x).toBeGreaterThan(x + 1.5)
    L.go(2, { jump: true })
    expect(L.ub.rope).toBeNull()
  })
  it('steps level through an attack', () => {
    const L = with_(1)
    air(L, 3)
    const y = L.P.y
    press(L)
    L.go(20)
    expect(L.P.inv).toBeGreaterThan(-1)
    expect(Math.abs(L.P.y - y)).toBeLessThan(0.6)
    expect(L.P.x).toBeGreaterThan(1.5)
  })
  it('runs up a wall', () => {
    const L = with_(2)
    L.put(13.6, L.P.y + 1).go(4, { right: true })
    const y = L.P.y
    press(L, { right: true })
    L.go(40, { right: true })
    expect(L.P.y).toBeGreaterThan(y + 4)
  })
  it('holds the underside of a shelf', () => {
    const L = with_(3)
    // The training ring has one shelf on its left side.
    L.put(-8, L.P.y).go(30)
    press(L)
    L.go(40)
    expect(L.P.vy).toBe(0)
    expect(L.P.sup).toBeNull()
  })
  it('leaps on an enemy and off it for nothing', () => {
    const L = with_(4)
    L.creature(0, 4)
    const st = L.ub.st
    press(L)
    expect(L.ub.st).toBe(st)
    expect(L.P.vy).toBeGreaterThan(8)
    expect(L.P.x).toBeGreaterThan(2)
  })
  it('rides the weapon, falls like a stone and springs up again', () => {
    let L = with_(5)
    press(L)
    L.go(50)
    expect(L.P.x).toBeGreaterThan(6)
    L = with_(6)
    press(air(L, 6))
    L.go(60, {}, 0, (r) => (r as Free).heard('quake') > 0)
    expect(L.heard('quake')).toBe(1)
    L.go(4)
    expect(L.P.vy).toBeGreaterThan(8)
  })
  it('turns a fall around with a fresh rope', () => {
    const L = with_(7)
    air(L, 4)
    L.P.vx = 9
    press(L)
    expect(L.P.vx).toBeLessThan(0)
  })
  it('gives strength back for a well timed landing', () => {
    const L = with_(8)
    L.put(0, L.P.y + 0.6)
    L.P.vy = -6
    L.ub.st = 40
    press(L)
    expect(L.heard('landed')).toBe(1)
    expect(L.ub.st).toBeGreaterThan(60)
  })
  it('skates over a gap, turns gravity, floats and slows a fall', () => {
    let L = with_(9)
    air(L, 3)
    const y = L.P.y
    press(L)
    L.go(40)
    expect(Math.abs(L.P.y - y)).toBeLessThan(0.6)
    L = with_(10)
    press(L)
    expect(L.P.g).toBe(-1)
    L.go(90)
    expect(L.P.g).toBe(1)
    L.go(400, {}, 0, (r) => r.P.sup !== null)
    expect(L.P.sup).not.toBeNull()
    for (const i of [12, 15]) {
      L = with_(i)
      press(air(L, 7))
      L.go(60)
      expect(L.P.vy, travel[i]).toBeGreaterThan(-5.5)
    }
  })
  it('appears behind an enemy, and jumps from wall to wall', () => {
    let L = with_(11)
    const f = L.creature(0, 5)
    press(L)
    expect(L.P.x).toBeGreaterThan(f.x)
    L = with_(13)
    L.put(13.6, L.P.y + 3).go(3, { right: true })
    press(L, { right: true })
    expect(L.P.vx).toBeLessThan(-12)
  })
  it('keeps a place and returns to it', () => {
    const L = with_(14)
    press(L)
    expect(L.ub.anchor).toBeTruthy()
    const x = L.ub.anchor!.x
    L.go(60, { left: true })
    L.ub.st = 100
    press(L)
    expect(L.P.x).toBeCloseTo(x, 0)
  })
  it('costs more each time the same technique is used without ground', () => {
    const L = with_(0)
    expect(costOf(L.ub, 0)).toBe(costs[0])
    press(air(L, 3))
    expect(costOf(L.ub, 0)).toBe(2 * costs[0]!)
    expect(costOf(L.ub, 7)).toBe(costs[7])
    L.go(400, {}, 0, (r) => r.P.sup !== null && !(r as Free).ub.mt).go(2)
    expect(costOf(L.ub, 0)).toBe(costs[0])
  })
  it('goes on into a blow of its own', () => {
    const L = with_(5)
    press(L)
    L.go(6).go(2, { strike: true })
    expect(L.ev.some((e) => e.id === 'ub.slot:15')).toBe(true)
  })
  it('is only there once it was learned', () => {
    const L = free(ord('limbo.lesson'), { G: plainStart() })
    L.R.hold = 0
    press(L)
    expect(L.heard('travel.none')).toBe(1)
    expect(range(16).some((i) => used(L, i))).toBe(false)
  })
})

describe('advanced routes', () => {
  it.each(TRACKS.map((t, c) => [t.name, c] as const))(
    '%s can be finished by real input with every gate within par',
    (_n, c) => {
      const file = `tests/unbound/routes/${c}.json`
      expect(existsSync(file)).toBe(true)
      const r = JSON.parse(readFileSync(file, 'utf8')) as { ticks: number; score: number; items: [number, number][] }
      const G = routeStart(c)
      let prior = 0
      for (const [m, n] of r.items)
        for (let i = 0; i < n; i++) {
          step(G, frameFrom(G.run!.tick + 1, m, prior), U)
          prior = m
        }
      const k = G.af!.ub!
      expect(k.routes).toEqual([c])
      expect(k.records[`run.${c}`]).toMatchObject({ ticks: r.ticks, score: 2 })
      expect(r.ticks).toBeLessThan(TRACKS[c]!.par * 120)
    },
  )
  it('gives lasting strength, and costs nothing when it is missed', () => {
    const G = routeStart(0)
    expect(G.run!.hp).toBeGreaterThan(0)
    const L = free(1, { G: rich() })
    L.visit('ub.0.run').go(200)
    expect(L.R.hp).toBe(L.ctx().st.maxHp)
  })
})
