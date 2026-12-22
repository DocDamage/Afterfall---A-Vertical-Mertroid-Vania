/* eslint-disable @typescript-eslint/no-explicit-any */
import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { MemoryCloud } from './cloud.ts'
import { assign, defaults, mendSettings } from '../../src/app/settings.ts'
import { setFirst } from '../../src/afterfall/commands.ts'
import { newKeep } from '../../src/afterfall/state.ts'
import { frameFrom } from '../../src/input/frame.ts'
import { stateDigest } from '../../src/input/trace.ts'
import { startRun } from '../../src/meta/profile.ts'
import { BrowserBackend, MemoryBackend, stampOf } from '../../src/save/backend.ts'
import { Cloud, compare } from '../../src/save/cloud.ts'
import { open, seal, type Envelope, type Library, type Payload } from '../../src/save/envelope.ts'
import { Store } from '../../src/save/store.ts'
import { step } from '../../src/sim/step.ts'
import type { GameState } from '../../src/sim/types.ts'
import { C, Rig } from '../util.ts'
import { attempt, F, full, Lab } from './util.ts'

const lib: Library = { plain: C, full: F }
const old = (id: string) => readFileSync(`tools/fixtures/saves/base-1.0.0-${id}.json`, 'utf8')
const pay = (G: GameState, slots: Record<string, GameState> = {}): Payload => ({
  profile: G.profile, settings: defaults(), run: G.run, after: { keep: G.af!, slots },
}) // prettier-ignore
const state = (p: Payload): GameState =>
  JSON.parse(
    JSON.stringify({ profile: p.profile, run: p.run, ...(p.run?.af ? { af: p.after!.keep } : {}) }),
  ) as GameState
const ok = async (s: Store, slot: 1 | 2 | 3 = 1) => {
  const r = await s.load(slot)
  if (r.status !== 'ok') throw new Error(`${r.status}: ${r.notes.join(' ')}`)
  return r
} // prettier-ignore

describe('saves of version 1.0.0', () => {
  for (const id of ['rest', 'quantum'])
    test(`${id}: opens unchanged, plays on exactly and keeps a verified original`, async () => {
      const text = old(id)
      const was = (JSON.parse(text) as Envelope).payload
      const b = new MemoryBackend()
      b.slots.set('1.primary', text)
      const s = new Store(b, lib, '1.1.0')
      const r = await ok(s)
      const now = r.env.payload
      // Reading alone never changes the file.
      expect(b.slots.get('1.primary')).toBe(text)
      expect(now.profile).toEqual(was.profile)
      expect(now.run).toEqual(was.run)
      expect(now.settings.text).toBe(125)
      expect(now.after!.keep.p.letters).toEqual([])
      // The descent keeps its old rules, tick for tick.
      const a = JSON.parse(JSON.stringify({ profile: was.profile, run: was.run })) as GameState
      const c = state(now)
      expect(c.af).toBeUndefined()
      for (let i = 0; i < 900; i++) {
        const m = i % 120 < 60 ? 2 : i % 40 < 5 ? 32 : 0
        step(a, frameFrom(a.run!.tick + 1, m, 0), C)
        step(c, frameFrom(c.run!.tick + 1, m, 0), C)
        if (!a.run || a.run.over) break
      }
      expect(stateDigest(c)).toBe(stateDigest(a))
      await s.commit(1, now)
      expect(await s.original(1)).toBe(text)
      expect((JSON.parse(b.slots.get('1.primary')!) as Envelope).schema).toBe(3)
      // A second start finds format 3 and never replaces the original.
      const again = new Store(b, lib, '1.1.0')
      const r2 = await ok(again)
      expect(r2.env.payload.profile).toEqual(was.profile)
      await again.commit(1, r2.env.payload)
      expect(await again.original(1)).toBe(text)
    })
  test('going back: the kept original opens in the build without the expansion', async () => {
    const b = new MemoryBackend()
    b.slots.set('1.primary', old('rest'))
    const s = new Store(b, lib, '1.1.0')
    await s.commit(1, (await ok(s)).env.payload)
    // The older build refuses the new format and leaves it alone.
    const after = b.slots.get('1.primary')!
    expect((await new Store(b, C, '1.0.0').load(1)).status).toBe('newer')
    expect(b.slots.get('1.primary')).toBe(after)
    const back = await open((await s.original(1))!, C, 1)
    expect(back.ok).toBe(true)
    if (back.ok) {
      const t = new Store(b, C, '1.0.0')
      await t.importInto(1, back.env)
      expect((await ok(t)).env.payload.profile).toEqual((JSON.parse(old('rest')) as Envelope).payload.profile)
    }
  })
  test('a failed copy of the original stops the first new save', async () => {
    const b = new MemoryBackend()
    b.slots.set('1.primary', old('rest'))
    const s = new Store(b, lib, '1.1.0')
    const r = await ok(s)
    b.setMeta = async () => {
      throw new Error('full')
    }
    await expect(s.commit(1, r.env.payload)).rejects.toThrow('full')
    expect(b.slots.get('1.primary')).toBe(old('rest'))
  })
})

describe('format 3', () => {
  test('keeps the campaign and all ten challenges, each resumed identically', async () => {
    const G = full()
    startRun(F, G, { id: 'camp', seed: 5, mode: 'campaign', start: 6 })
    new Lab(G).go(400, { right: true })
    const slots: Record<string, GameState> = {}
    for (const m of ['plus', 'rush', 'ascent', 'infinite', 'daily', 'hardcore', 'expedition', 'style', 'random', 'nightmare'])
      slots[m] = attempt(m).go(200, { right: true }).G
    const b = await BrowserBackend.open('v3')
    await new Store(b, lib, '1.1.0').commit(1, pay(G, slots))
    const r = await ok(new Store(b, lib, '1.1.0'))
    expect(r.notes).toEqual([])
    expect(stateDigest(state(r.env.payload))).toBe(stateDigest(G))
    for (const [id, s] of Object.entries(slots)) {
      const back = r.env.payload.after!.slots[id]!
      expect(stateDigest(back), id).toBe(stateDigest(s))
      expect(stateDigest(new Lab(back).go(300, { left: true, strike: true }).G), id).toBe(stateDigest(new Lab(s).go(300, { left: true, strike: true }).G))
    }
  }) // prettier-ignore
  test('a damaged challenge is dropped alone', async () => {
    const G = full()
    const rush = attempt('rush').G
    const text = await seal({
      schema: 3, gameVersion: '1.1.0', contentRevision: F.revision, slot: 1, slotGeneration: 1, commitNumber: 1, savedAtUtc: '', lineage: { profile: 'p', id: 'a', ancestors: [] },
      payload: pay(G, { rush, plus: { ...attempt('plus').G, profile: { broken: 1 } as never } }),
    }) // prettier-ignore
    const r = await open(text, lib, 1)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(Object.keys(r.env.payload.after!.slots)).toEqual(['rush'])
    expect(r.notes.join()).toMatch(/New Game\+.*campaign is not affected/)
  })
  test('progress that contradicts itself is refused and the last good copy is used', async () => {
    const b = new MemoryBackend()
    const s = new Store(b, lib, '1.1.0')
    s.snapEvery = 0
    const G = full()
    G.profile.secured = 1
    await s.commit(1, pay(G))
    G.profile.secured = 2
    await s.commit(1, pay(G))
    const bad = full()
    bad.af!.p.seals = ['god']
    await expect(s.commit(1, pay(bad))).rejects.toThrow(/did not pass its own check/)
    expect((await ok(new Store(b, lib, 't'))).env.payload.profile.secured).toBe(2)
    // Both normal copies are lost. The newest of the older copies returns.
    b.slots.set('1.primary', '{')
    b.slots.set('1.backup', '{')
    const r = await ok(new Store(b, lib, 't'))
    expect(r.env.payload.profile.secured).toBe(2)
    expect(b.slots.get('1.broken')).toBe('{')
  })
  test('older copies rotate through three places, newest first', async () => {
    const b = new MemoryBackend()
    const s = new Store(b, lib, 't')
    s.snapEvery = 0
    const G = full()
    for (let i = 1; i <= 7; i++) {
      G.profile.secured = i
      await s.commit(1, pay(G))
    }
    const all = await s.snapshots(1)
    expect(all.map((x) => stampOf(x.text)!.commit)).toEqual([7, 6, 5])
    const r = await s.preview(all[2]!.text, 1)
    if (!r.ok) throw new Error(r.why)
    await s.importInto(1, r.env)
    expect((await ok(new Store(b, lib, 't'))).env.payload.profile.secured).toBe(5)
  })
  test('a slot is saved, loaded and reset without touching the other two', async () => {
    const b = new MemoryBackend()
    const s = new Store(b, lib, 't')
    for (const i of [1, 2, 3] as const) await s.commit(i, pay(Object.assign(full(), {})))
    const other = [b.slots.get('1.primary'), b.slots.get('3.primary')]
    await s.reset(2, defaults())
    expect((await ok(s, 2)).env.payload.after!.keep).toEqual(newKeep((await ok(s, 2)).env.payload.profile))
    expect([b.slots.get('1.primary'), b.slots.get('3.primary')]).toEqual(other)
  })
  test('unknown weapons, forms and hostile text never enter', async () => {
    for (const edit of [
      (k: any) => (k.primary = 'excalibur'), (k: any) => k.p.forms.push('envy2'), (k: any) => (k.primary = k.reserve = 'razor'),
      (k: any) => (k.p.letters = ['<img onerror=1>']), (k: any) => (k.__proto__x = 1), (k: any) => (k.p.bestStyle = 1e99),
    ]) {
      const G = full()
      edit(G.af)
      const text = await seal({ schema: 3, gameVersion: '1', contentRevision: F.revision, slot: 1, slotGeneration: 1, commitNumber: 1, savedAtUtc: '', lineage: { profile: 'p', id: 'a', ancestors: [] }, payload: pay(G) })
      expect((await open(text, lib, 1)).ok, String(edit)).toBe(false)
    }
  }) // prettier-ignore
})

describe('cloud saves', () => {
  const two = async () => {
    const make = () => {
      const b = new MemoryBackend()
      return { b, s: new Store(b, lib, 't') }
    }
    const [a, c] = [make(), make()]
    const G = full()
    await a.s.commit(1, pay(G))
    return { a, c, G, cloud: new MemoryCloud() }
  }
  test('stay off without a provider and say so', async () => {
    const c = new Cloud(null)
    expect(c.on).toBe(false)
    expect(c.reason).toMatch(/no cloud provider/)
    expect(await c.sync(lib, 1, 'x')).toMatchObject({ state: 'off' })
  })
  test('one history moves on, two histories are never merged', async () => {
    const { a, c, G, cloud } = await two()
    const one = new Cloud(cloud)
    const other = new Cloud(cloud)
    const text = (s: Store) => s.exportSlot(1)
    expect((await one.sync(lib, 1, await text(a.s))).verdict).toBe('local')
    // The second device is empty and takes the save as it is.
    const got = await other.sync(lib, 1, null)
    expect(got.verdict).toBe('remote')
    c.b.slots.set('1.primary', got.remote!)
    await ok(c.s)
    G.profile.secured = 77
    await c.s.commit(1, pay(G))
    expect((await other.sync(lib, 1, await text(c.s))).verdict).toBe('local')
    // The first device has not played in between: the newer one is offered.
    expect((await one.sync(lib, 1, await text(a.s))).verdict).toBe('remote')
    // Now it has. Nothing is written until somebody chooses.
    G.profile.secured = 55
    await a.s.commit(1, pay(G))
    const before = cloud.text('slot-1')
    const r = await one.sync(lib, 1, await text(a.s))
    expect(r).toMatchObject({ verdict: 'split', state: 'split' })
    expect(cloud.text('slot-1')).toBe(before)
    expect((await compare(lib, 1, await text(a.s), 'damaged')).toString()).toBe('local')
  })
  test('offline uploads are tried again after 5, 30 and 120 seconds and never lost', async () => {
    const { a, cloud } = await two()
    const waits: number[] = []
    const jobs: (() => void)[] = []
    const one = new Cloud(cloud, (s, f) => (waits.push(s), jobs.push(f)))
    cloud.offline = true
    const text = await a.s.exportSlot(1)
    expect((await one.sync(lib, 1, text)).state).toBe('waiting')
    for (let i = 0; i < 3; i++) {
      jobs.at(-1)!()
      await new Promise((r) => setTimeout(r, 5))
    }
    expect(waits).toEqual([5, 30, 120])
    cloud.offline = false
    expect((await one.sync(lib, 1, text)).state).toBe('idle')
    expect(cloud.text('slot-1')).toBe(text)
  })
  test('a write by another device in between is noticed', async () => {
    const { a, c, G, cloud } = await two()
    G.profile.secured = 3
    await c.s.commit(1, pay(G))
    cloud.sneak = (await c.s.exportSlot(1))!
    const r = await new Cloud(cloud).sync(lib, 1, await a.s.exportSlot(1))
    expect(r.verdict).toBe('split')
    expect(cloud.text('slot-1')).toBe(await c.s.exportSlot(1))
  })
})

describe('settings of version 1.0.0', () => {
  test('keep every control and give new actions only free keys', () => {
    const o = JSON.parse(old('rest')) as Envelope
    const raw = JSON.parse(JSON.stringify(o.payload.settings)) as { game: Record<string, string[]> }
    raw.game.strike = ['KeyR', 'KeyT', 'X']
    const s = mendSettings(raw)
    expect(s.game.strike).toEqual(['KeyR', 'KeyT', 'X', ''])
    expect(s.game.swap[0]).toBe('')
    expect(s.game.transform[0]).toBe('')
    expect(s.game.ability[0]).toBe('KeyG')
    for (const k of Object.keys(raw.game)) if (k !== 'strike') expect(s.game[k as 'jump'].slice(0, 3), k).toEqual(raw.game[k])
    expect(assign(s, 'game', 'swap', 0, 'KeyQ', false)).toBe(false)
  }) // prettier-ignore
})
test('the first weapon can be any that is owned, and a classic descent has no expansion state', () => {
  expect(new Rig({ start: 1 }).R.af).toBeUndefined()
  const G = full()
  setFirst(G, 'razor' as never)
  expect(G.af!.primary).toBe('razor')
})
