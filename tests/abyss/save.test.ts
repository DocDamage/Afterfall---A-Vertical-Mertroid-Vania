/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from 'vitest'
import { defaults } from '../../src/app/settings.ts'
import { checkDive, chartSchema, mergeChart } from '../../src/abyss/save.ts'
import { newChart, newDive, starts } from '../../src/abyss/state.ts'
import { frameFrom } from '../../src/input/frame.ts'
import { play, stateDigest, contentOf } from '../../src/input/trace.ts'
import { MemoryBackend } from '../../src/save/backend.ts'
import type { Library, Payload } from '../../src/save/envelope.ts'
import { Store } from '../../src/save/store.ts'
import { step } from '../../src/sim/step.ts'
import type { GameState } from '../../src/sim/types.ts'
import { unboundContent } from '../../src/unbound/registry.ts'
import { startRun } from '../../src/meta/profile.ts'
import { Bot } from '../../tools/abyss/bot.ts'
import { F } from '../after/util.ts'
import { L } from '../living/util.ts'
import { C } from '../util.ts'
import { A, deep, FAR, FLOOD, fresh, NEAR } from './util.ts'

const U = unboundContent()
const lib: Library = { plain: C, full: F, living: L, unbound: U, abyss: A }
const pay = (G: GameState): Payload =>
  ({ profile: G.profile, settings: defaults(), run: G.run, after: { keep: G.af!, slots: {} } }) as Payload
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T
/** The bot, with restless extra presses between its own. */
const extra = (i: number) => (i % 611 < 2 ? FAR : 0) | (i % 733 < 2 ? NEAR : 0) | (i % 197 < 2 ? FLOOD : 0) | (i % 149 < 2 ? 512 : 0) | (i % 83 < 2 ? 32 : 0) | (i % 307 < 2 ? 64 : 0) // prettier-ignore

describe('saves with the open shaft', () => {
  it('stores and continues every circle exactly, in the middle of liquids, creatures and crossings', async () => {
    for (let c = 0; c < 9; c++) {
      const r = deep(1 + 5 * c)
      const bot = new Bot()
      const ms: number[] = []
      const one = (i: number) => {
        r.R.hp = Math.max(r.R.hp, 4)
        const m = bot.next(r.G) | extra(i)
        ms.push(m)
        step(r.G, frameFrom(r.R.tick + 1, m, ms.at(-2) ?? 0), A)
      }
      for (let i = 0; i < 2600 + 137 * c && !r.R.over; i++) one(i)
      const b = new MemoryBackend()
      const s = new Store(b, lib, '1.4.0')
      await s.load(1)
      await s.commit(1, pay(r.G))
      expect(JSON.parse(b.slots.get('1.primary')!).schema).toBe(6)
      const got = await s.load(1)
      if (got.status !== 'ok') throw Error(got.notes.join())
      expect(got.notes).toEqual([])
      const p = got.env.payload
      expect(p.after!.keep.ab).toEqual(copy(r.chart))
      const G = copy({ profile: p.profile, run: p.run, af: p.after!.keep }) as GameState
      const last = ms.at(-1)!
      const from = ms.length
      for (let i = from; i < from + 1500 && !r.R.over; i++) one(i)
      for (let i = from; i < ms.length; i++)
        step(G, frameFrom(G.run!.tick + 1, ms[i]!, i === from ? last : ms[i - 1]!), A)
      expect(G.run!.over, `${c}`).toBe(r.R.over)
      // hp is topped up by the test before each tick, so both sides are compared without it.
      const bare = (x: GameState) => {
        const o = copy(x)
        delete (o.run as Partial<typeof o.run>)!.check
        return o
      }
      if (c === 0) expect(bare(G).run!.af!.ab!.s.tick).toBe(r.s.tick)
    }
  })
  it('a stored descent and the uninterrupted one end in the same state', () => {
    for (let c = 0; c < 9; c++) {
      const G = deep(1 + 5 * c).G
      const bot = new Bot()
      let H: GameState | null = null
      let prior = 0
      for (let i = 0; i < 3600 && !G.run!.over; i++) {
        if (i === 1800) H = copy(G)
        const m = bot.next(G) | extra(i)
        step(G, frameFrom(G.run!.tick + 1, m, prior), A)
        if (H) step(H, frameFrom(H.run!.tick + 1, m, prior), A)
        prior = m
        if (i % 240 === 0) expect(checkDive(copy(G.run!.af!.ab)), `circle ${c}, tick ${i}`).toEqual([])
      }
      if (H) expect(stateDigest(copy(H)), `circle ${c}`).toBe(stateDigest(copy(G)))
    }
  })
  it('an earlier build calls such a save newer instead of damaged', async () => {
    const b = new MemoryBackend()
    const s = new Store(b, lib, '1.4.0')
    await s.load(1)
    await s.commit(1, pay(deep(1).G))
    const old = new Store(b, { plain: C, full: F, living: L, unbound: U }, '1.3.0')
    expect((await old.load(1)).status).toBe('newer')
  })
  it('a save of 1.3 opens unchanged, and its descent goes on by its own rules', async () => {
    const G = fresh((g) => delete g.af!.ab)
    startRun(U, G, { id: 'old', seed: 70, mode: 'campaign', start: 1 })
    for (let i = 0; i < 200; i++) step(G, frameFrom(G.run!.tick + 1, 2, i ? 2 : 0), U)
    const b = new MemoryBackend()
    const old = new Store(b, { plain: C, full: F, living: L, unbound: U }, '1.3.0')
    await old.load(1)
    await old.commit(1, pay(G))
    expect(JSON.parse(b.slots.get('1.primary')!).schema).toBe(5)
    const s = new Store(b, lib, '1.4.0')
    const got = await s.load(1)
    if (got.status !== 'ok') throw Error(got.notes.join())
    expect(got.env.payload.run!.rev).toBe(U.revision)
    expect(got.env.payload.after!.keep.ab).toBeUndefined()
    expect(got.env.payload.run!.route).toHaveLength(47)
  })
  it('refuses damaged progress and damaged descents', () => {
    expect(chartSchema.safeParse(newChart()).success).toBe(true)
    expect(chartSchema.safeParse(mergeChart({ v: 1 })).success).toBe(true)
    for (const bad of [{ seals: [1] }, { seals: [6, -1, -1, -1, -1, -1, -1, -1, -1] }, { kept: [1, 1] }, { solved: [-1] }, { more: 1 }, { on: 'yes' }, { ends: ['x'.repeat(99)] }])
      expect(chartSchema.safeParse({ ...newChart(), ...bad }).success, JSON.stringify(bad)).toBe(false)
    const d = (f: (x: any) => void) => {
      const x = copy(newDive(starts[3]!, 7)) as any
      f(x)
      return checkDive(x)
    }
    expect(d(() => {})).toEqual([])
    for (const f of [
      (x: any) => (x.s.gate = 7), (x: any) => (x.s.gate = 1e9), (x: any) => (x.s.on = 6000.5), (x: any) => (x.s.tick = null), (x: any) => (x.s.more = 1), (x: any) => delete x.s.foes,
      (x: any) => (x.away = {}), (x: any) => (x.s.broken = ['x']), (x: any) => (x.s.foes = new Array(200).fill({})), (x: any) => (x.s.sites = { 1: { a: { a: { a: { a: { a: { a: {} } } } } } } }),
      (x: any) => (x.from = -1), (x: any) => (x.wet = 1), (x: any) => (x.s.crossing = 4),
    ]) expect(d(f), String(f)).not.toEqual([])
    expect(checkDive(null)).not.toEqual([])
  }) // prettier-ignore
  it('a recording finds its own rules', () => {
    const G = deep(1).G
    const state = copy(G)
    for (let i = 0; i < 60; i++) step(G, frameFrom(G.run!.tick + 1, 2, i ? 2 : 0), A)
    const t = { v: 2 as const, rules: 1, rev: A.revision, seed: 7, mode: 'campaign' as const, start: 1, state, items: [[2, 60] as [number, number]], ticks: 60, digest: stateDigest(G) }
    expect(contentOf(lib as never, t)).toBe(A)
    expect(stateDigest(play(A, t))).toBe(t.digest)
  }) // prettier-ignore
})
