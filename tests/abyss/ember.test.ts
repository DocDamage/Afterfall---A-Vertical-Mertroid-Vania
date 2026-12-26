import { expect, it } from 'vitest'
import sheet from '../../src/content/ember.json' with { type: 'json' }
import { ember, emberFit } from '../../src/view/ember.ts'
import type { Batch, Tex } from '../../src/view/batch.ts'
import type { S } from '../../src/sim/kit.ts'
import { COURIER_HEIGHT_M } from '../../src/view/anim.ts'
import { MOON_ART } from '../../src/view/hollow-moon.ts'
import { MOON } from '../../src/abyss/road/returns.ts'
import { sentry, warden, witness } from '../../src/view/returns.ts'
import type { View } from '../../src/view/scene.ts'
import type { Foe } from '../../src/sim/types.ts'

it('keeps every Ember stance about four inches below the Courier’s crown with feet planted', () => {
  // Number of source rows above the crown in the opening pose. Horns
  // and raised weapons account for different amounts of the frame.
  const top: Record<string, number> = {
    scythe: 5,
    whip: 5,
    daggers: 6,
    dual: 5,
    greatsword: 11,
    chakram: 6,
    fans: 6,
    flintlock: 5,
    halberd: 5,
    unarmed: 5,
  }
  const entries = Object.entries(sheet).filter(([id]) => id.endsWith('_combat_ready_idle'))
  expect(entries).toHaveLength(Object.keys(top).length)
  for (const [id, frames] of entries) {
    const { scale, lift } = emberFit(id)
    const crown = frames[0]![3]! - top[id.split('_')[1]!]!
    const difference = ((1 - (crown * scale) / 1.66) * COURIER_HEIGHT_M) / 0.0254
    expect(Math.abs(difference - 4), id).toBeLessThan(1.1)
    for (const f of frames) expect(f[5]! + lift - f[3]! / 2, id).toBe(0)
  }
})

it('keeps the body still while the ink shifts, and omits the effect for calm mode and afterimages', () => {
  function draw(tick: number, calm = false, main = true, face = 1, g = 1) {
    const calls: Parameters<Batch['quad']>[] = []
    const b = { quad: (...args: Parameters<Batch['quad']>) => calls.push(args) } as unknown as Batch
    const S = { P: {}, R: { act: tick, weapon: 'whip' } } as unknown as S
    ember(b, {} as Tex, S, { clip: 'idle', k: 0 }, 4, 8, face, g, {}, calm, main)
    return calls
  }
  for (const d of [-1, 1]) {
    const first = draw(0, false, true, d, d)
    const later = draw(28, false, true, d, d)
    const body = first.at(-1)!
    expect(first.length).toBeGreaterThan(1)
    expect(later).not.toEqual(first)
    expect(later.at(-1)).toEqual(body)
    expect(first).toEqual(draw(0, false, true, d, d))
    expect(draw(0, true, true, d, d)).toEqual([body])
    expect(draw(0, false, false, d, d)).toEqual([body])
    for (const q of first.slice(0, -1)) {
      expect(q[2]).toBeGreaterThanOrEqual(body[2])
      expect(q[2] + q[4]).toBeLessThanOrEqual(body[2] + body[4])
      expect(q[9]?.a).toBeLessThan(0.35)
      expect(q[9]?.flipX).toBe(d < 0)
      expect(q[9]?.flipY).toBe(d < 0)
    }
  }
})

it('prints the same two inks behind every pixel warden, guard and visitor without shifting their poses', () => {
  const tex = {} as Tex
  function draw(n: number, face: number, calm: boolean, clock = 0) {
    const calls: Parameters<Batch['quad']>[] = []
    const v = {
      // Exercise each packed cel, including the fallback while the skull layers load.
      assets: { get: (key: string) => (key === MOON_ART ? null : tex) },
      b: { quad: (...args: Parameters<Batch['quad']>) => calls.push(args) },
      o: { calm },
      time: clock,
    } as unknown as View
    const tick = 85
    const f = { face, mode: 'idle', sy: 3, x: 1, max: 100, hp: 100, seen: 0 } as Foe
    if (n < 15) warden(v, tick, f, n, 1)
    else if (n < 30) sentry(v, { R: { act: tick } } as S, f, n, 1, 4, 80)
    else witness(v, tick, n, 1, 3, face, true)
    return calls
  }
  for (let n = 0; n < 66; n++) {
    for (const face of [-1, 1]) {
      const frame = draw(n, face, false)
      const body = frame.at(-1)!
      expect(frame).toHaveLength(8)
      expect(draw(n, face, true)).toEqual([body])
      expect(draw(n, face, false, 2)).toEqual(frame)
      expect(draw(n, -face, false).at(-1)![9]?.flipX).toBe(!body[9]?.flipX)
      const ink = frame.slice(0, -1)
      expect(new Set(ink.map((q) => q[9]?.tint))).toEqual(new Set([0xff86a5, 0x80d9f6]))
      for (const q of ink) {
        expect(q[9]?.flipX).toBe(body[9]?.flipX)
        expect(q[2]).toBeGreaterThanOrEqual(body[2])
        expect(q[2] + q[4]).toBeLessThanOrEqual(body[2] + body[4])
      }
    }
  }
})

it('keeps the layered Hollow Moon facing forward while its eyes follow the traveller', () => {
  function draw(face: number, tick: number, calm = false) {
    const calls: Parameters<Batch['quad']>[] = []
    const v = {
      assets: { get: (file: string) => (file === MOON_ART ? {} : null) },
      kit: () => {},
      b: { quad: (...args: Parameters<Batch['quad']>) => calls.push(args) },
      o: { calm },
    } as unknown as View
    const f = { face, mode: 'idle', sy: 3, x: 1, max: 100, hp: 100, seen: 0 } as Foe
    expect(warden(v, tick, f, MOON, 1)).toBe(true)
    return calls
  }
  const left = draw(-1, 85),
    right = draw(1, 85)
  const ink = left.filter((q) => q[9]?.tint)
  expect(ink).toHaveLength(7)
  expect(new Set(ink.map((q) => q[9]?.tint))).toEqual(new Set([0xff86a5, 0x80d9f6]))
  const layer = (calls: typeof left, row: number) => calls.find((q) => q[2] === 96 * row && !q[9]?.tint)!
  expect(layer(left, 0)).toEqual(layer(right, 0))
  expect(layer(left, 0)[8]).toBeGreaterThan(11)
  expect(left.filter((q) => q[2] === 13 * 96)).toHaveLength(2)
  for (const i of [6, 7]) expect(layer(left, i)[5]).toBeLessThan(layer(right, i)[5])
  expect(layer(left, 1)[6]).not.toEqual(layer(draw(-1, 108), 1)[6])
  expect(draw(-1, 85, true)).toEqual(draw(-1, 108, true))
  expect(draw(-1, 85, true).some((q) => q[9]?.tint)).toBe(false)
})
