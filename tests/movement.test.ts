import { expect, test } from 'vitest'
import { BIT } from '../src/input/frame.ts'
import { shiftOrigin } from '../src/sim/rooms.ts'
import { C, Rig } from './util.ts'
import { tempered } from '../src/content/feel.ts'

const at = () => new Rig().clearFoes().settle()

test('M jump impulse, early release halves once and landing refreshes', () => {
  const full = at()
  const y0 = full.P.y
  let top = y0
  full.run(1, { jump: true })
  expect(full.P.vy).toBeGreaterThan(15.8)
  full.run(200, { jump: true }, (r) => ((top = Math.max(top, r.P.y)), r.P.vy <= 0))
  expect(top - y0).toBeGreaterThan(3.3)
  const cut = at()
  cut.run(6, { jump: true })
  const v = cut.P.vy
  cut.run(1)
  expect(cut.P.vy).toBeCloseTo(v / 2 - 38 / 120, 5)
  const w = cut.P.vy
  cut.run(1)
  expect(cut.P.vy).toBeCloseTo(w - 38 / 120, 5)
  cut.settle()
  expect(cut.P.air).toBe(1)
})
test('M grace and buffer honour their last tick and refuse the next', () => {
  for (const [wait, ok] of [
    [13, true],
    [14, false],
  ] as const) {
    const r = at()
    r.put(9.3, r.P.y)
    r.P.sup = '0:-4'
    r.run(200, { right: true }, (q) => q.P.sup === null)
    r.P.air = 0
    r.run(wait - 1 + 0, {})
    r.run(1, { jump: true })
    expect(r.has('jump').length, `grace ${wait}`).toBe(ok ? 1 : 0)
  }
  // Drop from a known height and press jump a fixed number of ticks before contact.
  const land = at()
  land.put(0, -4 + 0.8 + 3)
  let n = 0
  land.run(400, {}, (r) => (n++, r.P.sup !== null))
  for (const [early, ok] of [
    [13, true],
    [14, false],
  ] as const) {
    const r = at()
    r.put(0, -4 + 0.8 + 3)
    r.run(n - early - 1)
    r.run(1, { jump: true })
    r.run(30)
    expect(r.has('jump').length, `buffer ${early}`).toBe(ok ? 1 : 0)
  }
})
test('M dash travels 3.4 units in 17 ticks without falling', () => {
  const r = at()
  r.put(-5, 2)
  const { x, y } = r.P
  r.run(1, { dash: true, right: true })
  r.run(16, { right: true })
  expect(r.P.x - x).toBeCloseTo(3.4, 5)
  expect(r.P.y).toBe(y)
  expect(r.P.dash).toBeNull()
  expect(r.P.air).toBe(0)
  expect(r.P.dashCd).toBe(78 - 17)
})
test('M terminal fall cannot tunnel through a shelf', () => {
  for (let k = 0; k < 24; k++) {
    const r = at()
    r.put(0, 0.5 + k * 0.013)
    r.P.vy = -28
    r.run(60, {}, (q) => q.P.sup !== null)
    expect(r.P.y).toBeCloseTo(-3.2, 5)
  }
})
test('M wall kick, wall slide and one short climb', () => {
  const r = at()
  r.put(13.6, 0)
  r.R.startOrd = -1
  r.run(60, { right: true })
  expect(r.P.vy).toBeCloseTo(-4, 5)
  r.run(1, { right: true, jump: true })
  expect(r.P.vx).toBe(-10)
  expect(r.P.vy).toBeGreaterThan(15.8)
  r.run(11, { right: true, jump: true })
  expect(r.P.vx).toBe(-10)
  const c = at()
  c.R.startOrd = -1
  c.put(13.6, -1)
  c.run(1, { right: true, up: true })
  c.run(100, { right: true, up: true }, (q) => q.P.climb === 0)
  expect(c.P.y - -1).toBeGreaterThan(2.8)
  expect(c.P.y - -1).toBeLessThan(3.4)
})
test('M glide caps the fall, fast fall raises it', () => {
  const r = at()
  r.put(1, -5)
  r.run(20)
  r.run(60, { jump: true })
  expect(r.P.vy).toBeCloseTo(-5.5, 5)
  const f = at()
  f.put(1, -5)
  f.run(120, { down: true }, (q) => q.P.vy <= -34)
  expect(f.P.vy).toBe(-34)
})
test('M grapple pulls, releases with a pop and swings when held', () => {
  const r = at()
  r.put(-6, -24)
  r.R.ord = 0
  r.run(1, { hook: true, up: true })
  expect(r.P.hook?.id).toBe('0:4')
  r.run(80, { up: true }, (q) => !q.P.hook)
  expect(r.P.vy).toBeGreaterThan(11)
  expect(r.P.hookCd).toBeGreaterThan(170)
  const s = at()
  s.put(-9, -21)
  s.run(1, { hook: true, right: true })
  s.run(20, { hook: true, right: true })
  expect(s.P.hook?.swing).toBe(true)
  const h = s.P.hook!
  s.run(30, { hook: true, right: true })
  expect(Math.hypot(s.P.x - h.x, s.P.y - h.y)).toBeCloseTo(h.r, 5)
  s.run(1, {})
  expect(s.P.hook).toBeNull()
})
test('any weapon can reel, jump out of the swing and catch again a quarter-second later', () => {
  const s = new Rig({ content: tempered(C) }).clearFoes().settle().put(-9, -21)
  s.run(14, { hook: true, right: true })
  expect(s.P.hook?.swing).toBe(true)
  const radius = s.P.hook!.r
  s.run(8, { hook: true, up: true })
  expect(s.P.hook!.r).toBeCloseTo(radius - 0.4)
  s.run(1, { jump: true })
  expect(s.P.vy).toBeGreaterThan(9)
  expect(s.P.hookCd).toBe(29) // The release frame counts as the first tick.
  s.run(30)
  expect(s.P.hookCd).toBe(0)
})
test('M drop-through ignores only the current shelf', () => {
  const r = at()
  r.run(1, { down: true })
  r.run(1, { down: true, jump: true })
  expect(r.P.sup).toBeNull()
  r.run(300, {}, (q) => q.P.sup !== null)
  expect(r.P.y).toBeLessThan(-20)
})
test('M ledge grab and pull-up reach the shelf', () => {
  const r = at()
  r.put(-1.2, -11 + 0.4)
  r.run(60, { left: true }, (q) => !!q.P.ledge)
  expect(r.P.ledge).not.toBeNull()
  r.run(1, { up: true })
  r.run(31)
  expect(r.P.y).toBeCloseTo(-10.2, 5)
  expect(r.P.sup).toBe('0:-11')
})
test('M slide lowers the body, vaults and cannot pass a gate', () => {
  const r = at()
  r.run(1, { down: true })
  r.run(1, { down: true, dash: true })
  expect(r.P.small).toBe(true)
  expect(r.P.vx).toBe(15)
  r.run(9)
  r.run(1, { jump: true })
  expect(r.P.vy).toBeGreaterThan(13)
  expect(r.P.vx).toBeCloseTo(12, 0)
})
test('M ice changes only grounded handling', () => {
  const skid = (x: number) => {
    const r = new Rig({ start: 41 })
    r.put(x, r.ctx().geo.top - 26 + 0.8)
    r.settle()
    // Same shelf height, ice in the middle of the row at −18.
    r.put(x, r.ctx().geo.top - 18 + 0.8)
    r.run(2)
    r.P.vx = 9
    const x0 = r.P.x
    r.run(12)
    return { d: r.P.x - x0, vx: r.P.vx, mat: r.P.mat, r }
  }
  const ice = skid(-4)
  const stone = skid(-11)
  expect(ice.mat).toBe('ice')
  expect(stone.mat).toBe('stone')
  expect(ice.vx).toBeCloseTo(9 - (108 * 0.16 * 12) / 120, 5)
  expect(stone.vx).toBe(0)
  ice.r.run(1, { jump: true })
  ice.r.P.vx = 9
  ice.r.run(10, { jump: true })
  expect(ice.r.P.vx).toBeCloseTo(9 - (24 * 10) / 120, 5)
})
test('M inverted room reverses gravity but never left and right', () => {
  const seed = [...Array(60).keys()].find((s) => {
    const r = new Rig({ mode: 'quantum', seed: s })
    return r.ctx().geo.room.world === 'echo'
  })!
  const r = new Rig({ mode: 'quantum', seed })
  expect(r.P.g).toBe(-1)
  r.run(20)
  expect(r.P.sup).toBe('0:-4')
  expect(r.P.y).toBeCloseTo(-4.8, 5)
  r.run(10, { right: true })
  expect(r.P.vx).toBeGreaterThan(0)
  // Down enters the central current, which carries the courier through shelves.
  r.run(60, { left: true }, (q) => Math.abs(q.P.x) < 0.3)
  r.run(120, { down: true })
  expect(r.P.cur).toBe(true)
  expect(r.P.vy).toBeCloseTo(-8, 5)
})
test('M origin shift preserves relative motion, grapple and shots', () => {
  const seed = 5
  const a = new Rig({ mode: 'quantum', seed })
  const b = new Rig({ mode: 'quantum', seed })
  for (const r of [a, b]) r.run(100, { right: true })
  b.R.base += 0
  const S = b.ctx()
  shiftOrigin(S, true)
  a.run(200, { right: true, jump: true })
  b.run(200, { right: true, jump: true })
  expect(b.P.x).toBeCloseTo(a.P.x, 9)
  expect(b.P.y - b.R.base).toBeCloseTo(a.P.y - a.R.base, 9)
  expect(b.R.low).toBeCloseTo(a.R.low, 9)
})
test('I hitstop captures one pending press', () => {
  const r = at()
  r.R.freeze = 5
  r.run(1, { jump: true })
  r.run(4)
  expect(r.P.sup).not.toBeNull()
  r.run(1)
  expect(r.has('jump')).toHaveLength(1)
  expect(BIT.jump).toBe(16)
})
