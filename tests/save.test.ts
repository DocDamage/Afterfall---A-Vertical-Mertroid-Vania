import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { defaults } from '../src/app/settings.ts'
import { newProfile } from '../src/meta/profile.ts'
import { BrowserBackend, MemoryBackend, SmallBackend } from '../src/save/backend.ts'
import { open, seal, type Envelope, type Payload } from '../src/save/envelope.ts'
import { checkRun } from '../src/save/shape.ts'
import { Store } from '../src/save/store.ts'
import type { GameState } from '../src/sim/types.ts'
import { stateDigest } from '../src/input/trace.ts'
import { C, Rig } from './util.ts'

const fill = (secured: number): Payload => ({ profile: { ...newProfile(), secured }, settings: defaults(), run: null })
const secured = async (s: Store, slot: 1 | 2 | 3 = 1) => {
  const r = await s.load(slot)
  return r.status === 'ok' ? r.env.payload.profile.secured : r.status
}

test('S interrupted writes never lose the last durable state', async () => {
  for (const [stage, want] of [['temp', 10], ['replace', 20], ['receipt', 20]] as const) {
    const b = new MemoryBackend()
    const s = new Store(b, C, 'test')
    await s.commit(1, fill(10))
    b.fail = stage
    await expect(s.commit(1, fill(20))).rejects.toThrow()
    b.fail = ''
    // A fresh launch sees either the old state or the complete new one.
    const again = new Store(b, C, 'test')
    expect(await secured(again), stage).toBe(want)
    await again.commit(1, fill(30))
    expect(await secured(again), stage).toBe(30)
  } // prettier-ignore
})
test('S a damaged primary falls back to its backup and keeps the broken copy', async () => {
  const b = new MemoryBackend()
  const s = new Store(b, C, 'test')
  await s.commit(1, fill(10))
  await s.commit(1, fill(20))
  b.slots.set('1.primary', b.slots.get('1.primary')!.replace('"secured":20', '"secured":99'))
  const r = await new Store(b, C, 'test').load(1)
  expect(r.status === 'ok' && r.env.payload.profile.secured).toBe(10)
  expect(r.notes.join(' ')).toMatch(/restored/)
  expect(b.slots.get('1.broken')).toContain('"secured":99')
  b.slots.set('1.primary', '{')
  b.slots.delete('1.backup')
  expect((await new Store(b, C, 'test').load(1)).status).toBe('damaged')
})
test('S newer schemas are refused without being touched', async () => {
  const b = new MemoryBackend()
  const text = JSON.stringify({ schema: 3, payload: {} })
  b.slots.set('2.primary', text)
  expect((await new Store(b, C, 'test').load(2)).status).toBe('newer')
  expect(b.slots.get('2.primary')).toBe(text)
})
test('S import and reset of slot 2 leave slots 1 and 3 byte-identical', async () => {
  const b = await BrowserBackend.open('iso')
  const s = new Store(b, C, 'test')
  for (const i of [1, 2, 3] as const) await s.commit(i, fill(i * 11))
  const before = [await b.read(1), await b.read(3)]
  const file = (await s.exportSlot(3))!
  const p = await s.preview(file, 2)
  expect(p.ok).toBe(true)
  if (p.ok) await s.importInto(2, p.env)
  expect(await secured(s, 2)).toBe(33)
  await s.reset(2, defaults())
  expect(await secured(s, 2)).toBe(0)
  expect((await b.read(2)).backup).toBeNull()
  expect([await b.read(1), await b.read(3)]).toEqual(before)
  b.close()
})
test('S a stale window cannot overwrite a newer slot', async () => {
  const b = await BrowserBackend.open('stale')
  const one = new Store(b, C, 'test')
  const two = new Store(b, C, 'test')
  await one.commit(1, fill(1))
  await two.load(1)
  await one.commit(1, fill(2))
  await expect(two.commit(1, fill(9))).rejects.toThrow(/Another window/)
  expect(await secured(one)).toBe(2)
  await one.reset(1, defaults())
  await expect(two.commit(1, fill(9))).rejects.toThrow(/Another window/)
  b.close()
})
test('S autosaves collapse while commits stay ordered', async () => {
  const b = new MemoryBackend()
  const s = new Store(b, C, 'test')
  const jobs = [s.autosave(1, fill(1)), s.autosave(1, fill(2)), s.autosave(1, fill(3)), s.commit(1, fill(4))]
  await Promise.all(jobs)
  expect(await secured(s)).toBe(4)
  expect(s.stamp(1)!.commit).toBe(2)
})
test('S version 1 converts, keeps its source and drops nothing silently', async () => {
  const src = JSON.stringify({ profile: { bankedShards: 412.9, deepestDepth: -4, unlockedWeapons: ['whip', 'laser'], settings: { music: 15, shake: 'x' } }, run: { hp: 2 } }) // prettier-ignore
  const r = await open(src, C, 1)
  expect(r.ok).toBe(true)
  if (!r.ok) return
  const p = r.env.payload
  expect([p.profile.secured, p.profile.bestDepth]).toEqual([412, 0])
  expect(p.profile.weapons).toEqual(['scythe', 'whip'])
  expect(p.profile.relics).toEqual([1])
  expect([p.settings.music, p.settings.shake]).toEqual([15, 40])
  expect(p.run).toBeNull()
  expect(p.legacy).toBe(src)
  expect(r.notes).toHaveLength(2)
  expect((await open('{"hello":1}', C, 1)).ok).toBe(false)
  expect((await open('x'.repeat(8 * 1024 * 1024 + 1), C, 1)).ok).toBe(false)
})
test('S suspension resumes identically at awkward moments', async () => {
  const b = new MemoryBackend()
  const s = new Store(b, C, 'test')
  const cases: [string, Rig][] = [
    ['gust', new Rig({ start: 6 }).run(300)],
    ['crumbling slab', new Rig({ start: 16 }).run(260, { right: true })],
    ['phase two', new Rig({ start: 9 }).run(400, { strike: true })],
    ['mid-air dash', new Rig({ start: 1 }).run(30).run(6, { dash: true, right: true })],
    ['Quantum replay', new Rig({ mode: 'quantum', start: 1 }).run(500, { left: true })],
  ]
  for (const [name, r] of cases) {
    const p: Payload = { profile: r.G.profile, settings: defaults(), run: r.R }
    await s.commit(1, p)
    const back = await s.load(1)
    expect(back.status, name).toBe('ok')
    if (back.status !== 'ok') continue
    const G: GameState = { profile: back.env.payload.profile, run: back.env.payload.run }
    expect(stateDigest(G), name).toBe(stateDigest(r.G))
    const twin = new Rig()
    twin.G = G
    r.held = twin.held = 0
    r.run(600, { right: true })
    twin.run(600, { right: true })
    expect(stateDigest(twin.G), name).toBe(stateDigest(r.G))
  }
})
test('S imported descents are checked field by field', () => {
  const r = new Rig({ start: 2 }).run(100)
  const good = JSON.parse(JSON.stringify(r.R)) as Record<string, unknown>
  expect(checkRun(C, r.G.profile, good).errors).toEqual([])
  const p = good.p as Record<string, unknown>
  expect(checkRun(C, r.G.profile, { ...good, hp: 'six' }).errors[0]).toMatch(/run\.hp/)
  expect(checkRun(C, r.G.profile, { ...good, extra: 1 }).errors[0]).toMatch(/run\.extra/)
  expect(checkRun(C, r.G.profile, { ...good, p: { ...p, vx: null } }).errors[0]).toMatch(/run\.p\.vx/)
  expect(checkRun(C, r.G.profile, { ...good, shots: [{ x: 1 }] }).errors.length).toBeGreaterThan(0)
})
test('S a missing content revision keeps the descent for later', async () => {
  const r = new Rig({ start: 1 })
  const run = { ...r.R, rev: 'other' }
  const e: Omit<Envelope, 'checksum'> = {
    schema: 2, gameVersion: 't', contentRevision: 'other', slot: 1, slotGeneration: 1, commitNumber: 1, savedAtUtc: new Date(0).toISOString(),
    payload: { profile: r.G.profile, settings: defaults(), run },
  } // prettier-ignore
  const o = await open(await seal(e), C, 1)
  expect(o.ok && o.stranded).toBe(true)
  expect(o.ok && o.env.payload.run!.rev).toBe('other')
})
test('S limited storage enforces its size and keeps a backup', async () => {
  const m = new Map<string, string>()
  const ls = {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  } as unknown as Storage
  const b = new SmallBackend(ls)
  const s = new Store(b, C, 'test')
  await s.commit(1, fill(5))
  await s.commit(1, fill(6))
  expect((await b.read(1)).backup).toContain('"secured":5')
  await expect(b.write(1, 'x'.repeat(SmallBackend.LIMIT + 1), { generation: 1, commit: 99 })).rejects.toThrow(
    /too large/,
  )
  expect(await secured(s)).toBe(6)
})
