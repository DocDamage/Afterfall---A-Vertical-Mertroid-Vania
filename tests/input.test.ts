import { expect, test } from 'vitest'
import { Clock, TICK } from '../src/app/clock.ts'
import { assign, clash, defaults, GAME_BINDS } from '../src/app/settings.ts'
import { Sampler, stick, type PadLike } from '../src/input/devices.ts'
import { BIT, frameFrom } from '../src/input/frame.ts'
import { openTrace, play, Recorder, stateDigest, type Trace } from '../src/input/trace.ts'
import { step } from '../src/sim/step.ts'
import { C, SEED } from './util.ts'

/** Scripted wall-clock key events, independent of display timing. */
const SCRIPT: [number, 'down' | 'up', string][] = []
{
  const keys = ['KeyD', 'Space', 'KeyJ', 'KeyA', 'ShiftLeft', 'KeyS', 'KeyL']
  let r = 7
  const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647
  const down = new Set<string>()
  for (let t = 100; t < 60000; t += 30 + rnd() * 160) {
    const k = keys[Math.floor(rnd() * keys.length)]!
    SCRIPT.push([t, down.has(k) ? 'up' : 'down', k])
    if (!down.delete(k)) down.add(k)
  }
}
function drive(steps: number[]) {
  const G = openTrace(C, { seed: SEED, mode: 'campaign', start: 6 })
  G.run!.hp = 1e6
  const clock = new Clock()
  const s = new Sampler(GAME_BINDS)
  const marks: string[] = []
  const events: string[] = []
  let now = 0
  let i = 0
  let k = 0
  let ticks = 0
  clock.advance(0)
  while (ticks < 7200) {
    now += steps[k++ % steps.length]!
    const n = clock.advance(now)
    // Input is applied on the tick it belongs to, so frame grouping cannot matter.
    for (let j = 0; j < n && ticks < 7200; j++) {
      const at = (ticks + 1) * TICK
      while (i < SCRIPT.length && SCRIPT[i]![0] <= at) {
        const [, d, c] = SCRIPT[i++]!
        if (d === 'down') s.keyDown(c)
        else s.keyUp(c)
      }
      if (G.run!.ask) G.run!.ask = ''
      G.run!.over = ''
      G.run!.hp = 1e6
      for (const e of step(G, s.sample(G.run!.tick + 1), C)) events.push(`${e.tick}/${e.seq}/${e.kind}/${e.id}`)
      ticks++
      if (ticks % 120 === 0) marks.push(stateDigest(G))
    }
  }
  return { marks, events: events.join('\n') }
}
test('I 30, 60, 144 Hz and uneven frames give one result', () => {
  const a = drive([1000 / 60])
  expect(a.marks).toHaveLength(60)
  for (const other of [[1000 / 30], [1000 / 144], [8, 24]]) {
    const b = drive(other)
    expect(b.marks).toEqual(a.marks)
    expect(b.events).toBe(a.events)
  }
})
test('I one press covering six ticks fires once and fast taps are not lost', () => {
  const s = new Sampler(GAME_BINDS)
  s.keyDown('KeyJ')
  let edges = 0
  for (let i = 0; i < 6; i++) if (s.sample(i).pressed & BIT.strike) edges++
  expect(edges).toBe(1)
  s.keyUp('KeyJ')
  s.sample(6)
  s.keyDown('KeyJ')
  s.keyUp('KeyJ')
  expect(s.sample(7).pressed & BIT.strike).toBeTruthy()
  expect(s.sample(8).held & BIT.strike).toBe(0)
  // Release and press inside one tick.
  s.keyDown('Space')
  s.sample(9)
  s.keyUp('Space')
  s.keyDown('Space')
  expect(s.sample(10).held & BIT.jump).toBe(0)
  expect(s.sample(11).pressed & BIT.jump).toBeTruthy()
  expect(s.keyDown('Space', true)).toBe(0)
})
test('I a key that is let go and pressed again between two ticks after a pause works at once', () => {
  const s = new Sampler(GAME_BINDS)
  s.keyDown('KeyD')
  s.sample(1)
  s.flush()
  expect(s.sample(2).held & BIT.right).toBe(0)
  s.keyUp('KeyD')
  s.keyDown('KeyD')
  expect(s.sample(3).held & BIT.right).toBeTruthy()
  expect(s.sample(4).held & BIT.right).toBeTruthy()
})
test('I focus loss with a held attack needs a fresh press', () => {
  const s = new Sampler(GAME_BINDS)
  s.keyDown('KeyJ')
  s.keyDown('KeyD')
  s.sample(1)
  s.flush()
  expect(s.sample(2).held).toBe(0)
  s.keyUp('KeyJ')
  s.sample(3)
  s.keyDown('KeyJ')
  expect(s.sample(4).pressed & BIT.strike).toBeTruthy()
})
test('I a long gap pauses instead of jumping and overload is bounded', () => {
  const c = new Clock()
  c.advance(0)
  expect(c.advance(100)).toBe(12)
  expect(c.advance(116.7)).toBeLessThanOrEqual(2)
  expect(c.advance(5000)).toBe(-1)
  expect(c.advance(5008.4)).toBe(1)
  c.reset()
  c.rate = 70
  c.advance(0)
  let n = 0
  for (let t = 10; t <= 1000; t += 10) n += c.advance(t)
  expect(Math.abs(n - 84)).toBeLessThanOrEqual(1)
})
test('I pad dead zone and trigger hysteresis', () => {
  expect(stick(0.19, 0)).toEqual([0, 0])
  expect(stick(1, 0)[0]).toBeCloseTo(1, 6)
  expect(stick(0.6, 0)[0]).toBeCloseTo(0.5, 6)
  const s = new Sampler(GAME_BINDS)
  const pad = (rt: number): PadLike => ({
    index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: false, value: i === 7 ? rt : 0 })),
  }) // prettier-ignore
  const on = [0.5, 0.56, 0.45, 0.41, 0.39, 0.5, 0.6].map((v, i) => {
    s.pad(pad(v))
    return !!(s.sample(i).held & BIT.dash)
  })
  expect(on).toEqual([false, true, true, true, false, false, true])
})
test('I binding conflicts need a swap and menu exits stay reachable', () => {
  const s = defaults()
  expect(clash(s, 'game', 'dash', 0, 'Space')).toEqual({ action: 'jump', slot: 0 })
  expect(assign(s, 'game', 'dash', 0, 'Space', false)).toBe(false)
  expect(assign(s, 'game', 'dash', 0, 'Space', true)).toBe(true)
  expect([s.game.dash[0], s.game.jump[0]]).toEqual(['Space', 'ShiftLeft'])
  expect(clash(s, 'menu', 'back', 0, 'KeyQ')).toBeNull()
  assign(s, 'menu', 'back', 1, '', false)
  assign(s, 'menu', 'back', 2, '', false)
  expect(assign(s, 'menu', 'back', 0, '', false)).toBe(false)
})
test('I the recorder reproduces analog play', () => {
  const rec = new Recorder()
  const base = { seed: SEED, mode: 'campaign' as const, start: 1 }
  const G = openTrace(C, base)
  let prior = 0
  for (let i = 0; i < 900; i++) {
    const x = Math.round(Math.sin(i / 40) * 127)
    const m = (i % 90 < 30 ? BIT.jump : 0) | (x > 57 ? BIT.right : x < -57 ? BIT.left : 0)
    rec.add(m, x, 0)
    step(G, frameFrom(G.run!.tick + 1, m, prior, x, 0), C)
    prior = m
  }
  const t: Trace = { v: 1, rev: C.revision, ...base, items: rec.items, ticks: rec.ticks, digest: stateDigest(G) }
  expect(stateDigest(play(C, JSON.parse(JSON.stringify(t)) as Trace))).toBe(t.digest)
})
