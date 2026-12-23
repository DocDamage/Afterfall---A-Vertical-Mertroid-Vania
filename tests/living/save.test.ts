/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from 'vitest'
import { defaults } from '../../src/app/settings.ts'
import { frameFrom } from '../../src/input/frame.ts'
import { stateDigest } from '../../src/input/trace.ts'
import { startRun } from '../../src/meta/profile.ts'
import { MemoryBackend } from '../../src/save/backend.ts'
import type { Library, Payload } from '../../src/save/envelope.ts'
import { Store } from '../../src/save/store.ts'
import { step } from '../../src/sim/step.ts'
import type { GameState } from '../../src/sim/types.ts'
import { checkLive, lifeSchema, mergeLife } from '../../src/living/save.ts'
import { newLife } from '../../src/living/state.ts'
import { C } from '../util.ts'
import { F, full, Lab } from '../after/util.ts'
import { contest, L, living, ord } from './util.ts'
import { unboundContent } from '../../src/unbound/registry.ts'

const lib: Library = { plain: C, full: F, living: L, unbound: unboundContent() }
const pay = (G: GameState, slots: Record<string, GameState> = {}): Payload => ({
  profile: G.profile,
  settings: defaults(),
  run: G.run,
  after: { keep: G.af!, slots },
})
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T
const stick = (i: number) =>
  (i % 150 < 70 ? 2 : i % 150 < 130 ? 1 : 0) | (i % 47 < 6 ? 16 : 0) | (i % 31 < 3 ? 32 : 0) | (i % 97 < 2 ? 64 : 0)
async function round(p: Payload, l: Library = lib) {
  const b = new MemoryBackend()
  const s = new Store(b, l, '1.2.0')
  await s.load(1)
  await s.commit(1, p)
  return { b, s, r: await s.load(1) }
} // prettier-ignore

describe('saves with the living world', () => {
  it('stores and continues a descent exactly, in the middle of everything', async () => {
    const r = living(ord('limbo.lesson'))
    for (let i = 0; i < 700; i++) {
      r.ev.push(...step(r.G, frameFrom(r.R.tick + 1, stick(i), i ? stick(i - 1) : 0), L))
      if (r.R.over) break
    }
    const { b, r: got } = await round(pay(r.G))
    expect(JSON.parse(b.slots.get('1.primary')!).schema).toBe(4)
    if (got.status !== 'ok') throw Error(got.notes.join())
    const p = got.env.payload
    expect(p.after!.keep.lw).toEqual(copy(r.life))
    const G = copy({ profile: p.profile, run: p.run, af: p.after!.keep }) as GameState
    const H = copy(r.G)
    for (let i = 0; i < 600; i++) {
      const f = () => frameFrom(G.run!.tick + 1, stick(i), i ? stick(i - 1) : stick(699))
      if (!G.run || G.run.over) break
      step(G, f(), L)
      step(H, f(), L)
    }
    expect(await stateDigest(G)).toBe(await stateDigest(H))
  })
  it('an earlier build calls such a save newer instead of damaged', async () => {
    const r = living(ord('limbo.lesson')).go(30)
    const { b } = await round(pay(r.G))
    const s = new Store(b, { plain: C, full: F }, '1.1.0')
    expect((await s.load(1)).status).toBe('newer')
  })
  it('a save of 1.1.0 opens unchanged and its descent keeps the earlier rules', async () => {
    const G = full()
    startRun(F, G, { id: 'old', seed: 70, mode: 'campaign', start: 1 })
    const A = new Lab(G)
    A.go(200, { right: true })
    const b = new MemoryBackend()
    const old = new Store(b, { plain: C, full: F }, '1.1.0')
    await old.load(1)
    await old.commit(1, pay(A.G))
    const text = b.slots.get('1.primary')!
    expect(JSON.parse(text).schema).toBe(3)
    const now = new Store(b, lib, '1.2.0')
    const got = await now.load(1)
    if (got.status !== 'ok') throw Error('lost')
    expect(b.slots.get('1.primary')).toBe(text)
    expect(got.env.payload.run!.rev).toBe(F.revision)
    expect(got.env.payload.after!.keep.lw).toBeUndefined()
    // Turning the new layer on changes the file format and nothing of the old progress.
    const p = got.env.payload
    p.after!.keep.lw = newLife()
    await now.commit(1, p)
    const again = await now.load(1)
    if (again.status !== 'ok') throw Error('lost')
    const { lw, ...rest } = again.env.payload.after!.keep
    expect(lw).toEqual(newLife())
    expect(rest).toEqual(copy(A.G.af))
    expect(again.env.payload.run).toEqual(copy(A.G.run))
  })
  it('refuses broken records and keeps the last good copy', () => {
    const good = copy(living(1).life) as any
    expect(lifeSchema.safeParse(good).success).toBe(true)
    const bad: [string, (o: any) => void][] = [
      ['unknown key', (o) => (o.extra = 1)],
      ['infinite place', (o) => o.marks.push({ id: 'limbo.lesson', x: 1e99, y: 0, note: '' })],
      ['too many notes', (o) => (o.marks = Array.from({ length: 129 }, () => ({ id: 'limbo.lesson', x: 0, y: 0, note: '' })))],
      ['long note', (o) => o.marks.push({ id: 'limbo.lesson', x: 0, y: 0, note: 'x'.repeat(121) })],
      ['control characters', (o) => o.marks.push({ id: 'limbo.lesson', x: 0, y: 0, note: 'a\u0007b' })],
      ['unknown goal', (o) => o.p.achievements.push('Best Player')],
      ['double goal', (o) => (o.p.achievements = ['Return to Sender', 'Return to Sender'])],
      ['too much heat', (o) => (o.p.heat = Object.fromEntries(Array.from({ length: 2049 }, (_, i) => [`a/${i}`, 1])))],
      ['deep scar', (o) => (o.p.scars = { a: 4 })],
      ['raw input', (o) => o.q.history.push([1, 2])],
      ['lost chair', (o) => (o.h.furniture = ['linen'])],
      ['many passengers', (o) => (o.p.passengers = 10)],
    ]
    for (const [name, edit] of bad) {
      const o = copy(good)
      edit(o)
      expect(lifeSchema.safeParse(o).success, name).toBe(false)
    }
  }) // prettier-ignore
  it('fills what an older record did not know and changes nothing else', () => {
    const o = copy(newLife()) as any
    delete o.bows
    delete o.p.personal
    o.p.kills = 7
    const r = lifeSchema.parse(mergeLife(o))
    expect(r.bows).toEqual([])
    expect(r.p.personal).toEqual({})
    expect(r.p.kills).toBe(7)
  })
  it('checks the live part by its own shape', () => {
    const a = copy(living(1).lw) as any
    expect(checkLive(a)).toEqual([])
    expect(checkLive({ ...a, more: 1 }).length).toBeGreaterThan(0)
    expect(checkLive({ ...a, carry: 'x' }).length).toBeGreaterThan(0)
    expect(checkLive({ ...a, run: { ...a.run, trail: 4 } }).length).toBeGreaterThan(0)
    delete a.minds
    expect(checkLive(a).length).toBeGreaterThan(0)
  })
  it('a challenge of either rule set is kept beside the campaign', async () => {
    const a = contest('nightmare').go(30)
    const G = full()
    G.af!.lw = newLife()
    const { r } = await round(pay({ ...G, run: null }, { nightmare: a.G }))
    if (r.status !== 'ok') throw Error('lost')
    expect(Object.keys(r.env.payload.after!.slots)).toEqual(['nightmare'])
    // Nothing was repaired or dropped. The only message says that this record is older than the Unbound update.
    expect(r.notes).toEqual(['This save is from before the Unbound update. An exact copy of it is kept.'])
  })
})

describe('a descent without the living world', () => {
  it('plays tick for tick like the earlier version, switch or no switch', async () => {
    for (const start of [1, 7, 23]) {
      const make = (R: typeof F, on: boolean | null) => {
        const G = full()
        if (on !== null) G.af!.lw = newLife(on)
        startRun(R, G, { id: 'same', seed: 70, mode: 'campaign', start })
        return G
      }
      const A = make(F, null)
      const B = make(L, false)
      for (let i = 0; i < 2400; i++) {
        if (!A.run || A.run.over) break
        const f = () => frameFrom(A.run!.tick + 1, stick(i), i ? stick(i - 1) : 0)
        const g = f()
        step(A, g, F)
        step(B, g, L)
      }
      const strip = (G: GameState) => {
        const o = copy(G) as any
        delete o.af.lw
        o.run.rev = ''
        if (o.run.check) o.run.check = ''
        return o
      }
      expect(strip(B)).toEqual(strip(A))
    }
  })
  it('seeded competition never carries the new layer', () => {
    for (const m of ['daily', 'rush', 'style', 'infinite', 'random']) expect(contest(m).R.af!.lw, m).toBeUndefined()
    for (const m of ['plus', 'hardcore', 'expedition', 'nightmare', 'ascent']) expect(contest(m).R.af!.lw, m).toBeTruthy()
  }) // prettier-ignore
  it('a defeat stays in the record when the phase is tried again', () => {
    const r = living(ord('limbo.boss'))
    r.go(400)
    r.R.check = JSON.stringify({ profile: r.G.profile, run: { ...r.R, check: null }, af: r.G.af })
    r.R.over = 'dead'
    r.life.p.deaths = 3
    r.lw.run.death = true
    expect(r.cmd({ type: 'phase' }).ok).toBe(true)
    expect(r.life.p.deaths).toBe(3)
    r.R.hold = 0
    r.go(2)
    expect(r.lw.run.death).toBe(false)
  })
})
