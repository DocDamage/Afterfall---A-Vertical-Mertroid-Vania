/* eslint-disable @typescript-eslint/no-explicit-any */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { defaults } from '../../src/app/settings.ts'
import { frameFrom } from '../../src/input/frame.ts'
import { startRun } from '../../src/meta/profile.ts'
import { MemoryBackend } from '../../src/save/backend.ts'
import type { Library, Payload } from '../../src/save/envelope.ts'
import { Store } from '../../src/save/store.ts'
import { step } from '../../src/sim/step.ts'
import type { GameState } from '../../src/sim/types.ts'
import { newLife } from '../../src/living/state.ts'
import { checkPost, mergeVault, vaultSchema } from '../../src/unbound/save.ts'
import { newPost, newVault } from '../../src/unbound/state.ts'
import { full, F } from '../after/util.ts'
import { L as Living } from '../living/util.ts'
import { C } from '../util.ts'
import { B, contest, free, ord, plainStart, rich, U } from './util.ts'

const lib: Library = { plain: C, full: F, living: Living, unbound: U }
const pay = (G: GameState, slots: Record<string, GameState> = {}): Payload =>
  ({ profile: G.profile, settings: defaults(), run: G.run, after: { keep: G.af!, slots } }) as Payload
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T
/** Restless hands: moves, strikes, arts, techniques, forms and powers. */
const hands = (i: number) =>
  (i % 150 < 70 ? 2 : i % 150 < 130 ? 1 : 0) | (i % 47 < 6 ? 16 : 0) | (i % 31 < 3 ? 32 : 0) | (i % 97 < 2 ? 64 : 0) |
  (i % 61 < 2 ? B.heavy : 0) | (i % 211 < 2 ? B.art : 0) | (i % 83 < 2 ? B.travel : 0) | (i % 163 < 2 ? B.cycle : 0) | (i % 401 < 2 ? B.finish : 0) | (i % 307 < 2 ? 8192 : 0) // prettier-ignore

describe('saves with the Unbound update', () => {
  it('stores and continues a descent exactly, in the middle of everything', async () => {
    for (const at of ['limbo.trial', 'wrath.boss', 'greed.vault']) {
      const r = free(ord(at), { weapon: 'unwritten', reserve: 'scythe', form: 'wrath' })
      for (let i = 0; i < 900 && !r.R.over; i++) {
        r.R.hp = Math.max(r.R.hp, 4)
        step(r.G, frameFrom(r.R.tick + 1, hands(i), i ? hands(i - 1) : 0), U)
      }
      const b = new MemoryBackend()
      const s = new Store(b, lib, '1.3.0')
      await s.load(1)
      await s.commit(1, pay(r.G))
      expect(JSON.parse(b.slots.get('1.primary')!).schema).toBe(5)
      const got = await s.load(1)
      if (got.status !== 'ok') throw Error(got.notes.join())
      expect(got.notes).toEqual([])
      const p = got.env.payload
      expect(p.after!.keep.ub).toEqual(copy(r.vault))
      const G = copy({ profile: p.profile, run: p.run, af: p.after!.keep }) as GameState
      const H = copy(r.G)
      for (let i = 0; i < 700; i++) {
        if (!G.run || G.run.over) break
        const f = () => frameFrom(G.run!.tick + 1, hands(i), i ? hands(i - 1) : hands(899))
        step(G, f(), U)
        step(H, f(), U)
      }
      // The checkpoint is stored as text, and its keys may stand in another order after loading.
      const flat = (x: GameState) => {
        const o = copy(x) as any
        if (o.run?.check) o.run.check = JSON.parse(o.run.check)
        return o
      }
      expect(flat(G), at).toEqual(flat(H))
    }
  })
  it('an earlier build calls such a save newer instead of damaged', async () => {
    const b = new MemoryBackend()
    const s = new Store(b, lib, '1.3.0')
    await s.load(1)
    await s.commit(1, pay(free(1).G))
    const old = new Store(b, { plain: C, full: F, living: Living }, '1.2.0')
    expect((await old.load(1)).status).toBe('newer')
  })
  it('saves of 1.1 and 1.2 open unchanged, and turning the update on takes nothing away', async () => {
    for (const [v, rules] of [['1.1.0', F], ['1.2.0', Living]] as const) {
      const G = full()
      if (v === '1.2.0') G.af!.lw = newLife()
      startRun(rules, G, { id: 'old', seed: 70, mode: 'campaign', start: 1 })
      for (let i = 0; i < 200; i++) step(G, frameFrom(G.run!.tick + 1, 2, i ? 2 : 0), rules)
      const b = new MemoryBackend()
      const old = new Store(b, v === '1.1.0' ? { plain: C, full: F } : { plain: C, full: F, living: Living }, v)
      await old.load(1)
      await old.commit(1, pay(G))
      const text = b.slots.get('1.primary')!
      const now = new Store(b, lib, '1.3.0')
      const got = await now.load(1)
      if (got.status !== 'ok') throw Error('lost')
      expect(b.slots.get('1.primary')).toBe(text)
      expect(got.env.payload.run!.rev).toBe(rules.revision)
      expect(got.env.payload.after!.keep.ub).toBeUndefined()
      const p = got.env.payload
      p.after!.keep.ub = newVault()
      await now.commit(1, p)
      const again = await now.load(1)
      if (again.status !== 'ok') throw Error('lost')
      const { ub, ...rest } = again.env.payload.after!.keep
      expect(ub).toEqual(newVault())
      expect(rest).toEqual(copy(G.af))
      expect(again.env.payload.profile).toEqual(copy(G.profile))
      // The descent in progress keeps the rules it began with.
      expect(again.env.payload.run).toEqual(copy(G.run))
    }
  }) // prettier-ignore
  it('calls only a save of an older version old, whatever its format', async () => {
    for (const lw of [false, true])
      for (const [v, note] of [['1.1.0', true], ['1.2.0', true], ['1.3.0', false], ['1.10.0', false], ['2.0.0', false]] as const) {
        const G = full()
        if (lw) G.af!.lw = newLife()
        const b = new MemoryBackend()
        const s = new Store(b, lib, v)
        await s.load(1)
        await s.commit(1, pay(G))
        const text = b.slots.get('1.primary')!
        const now = new Store(b, lib, '1.3.0')
        const r = await now.load(1)
        if (r.status !== 'ok') throw Error('lost')
        expect(r.env.schema, v).toBe(lw ? 4 : 3)
        expect(r.notes.some((n) => n.includes('before the Unbound update')), v).toBe(note)
        expect(await now.prior(1), v).toBe(note ? text : null)
        // The notice is given once. After the next save the copy stays and the notice does not return.
        await now.commit(1, r.env.payload)
        const again = new Store(b, lib, '1.3.0')
        const q = await again.load(1)
        expect(q.status === 'ok' && q.notes, v).toEqual([])
        expect(await again.prior(1), v).toBe(note ? text : null)
      }
  }) // prettier-ignore
  it('reads every stored fixture of the earlier versions', async () => {
    const dir = 'tests/fixtures'
    const files = existsSync(dir) ? readdirSync(dir, { recursive: true }).map(String).filter((f) => /save.*\.json$/.test(f)) : []
    for (const f of files) {
      const text = readFileSync(`${dir}/${f}`, 'utf8')
      if (!text.includes('"schema"')) continue
      const b = new MemoryBackend()
      b.slots.set('1.primary', text)
      const r = await new Store(b, lib, '1.3.0').load(1)
      expect(['ok', 'newer'], f).toContain(r.status)
    }
  }) // prettier-ignore
  it('refuses broken records', () => {
    const good = copy(rich().af!.ub!) as any
    expect(vaultSchema.safeParse(good).success).toBe(true)
    const bad: [string, (o: any) => void][] = [
      ['unknown key', (o) => (o.extra = 1)],
      ['weapon that does not exist', (o) => (o.keys = [24])],
      ['older weapon as a relic', (o) => (o.keys = [3])],
      ['relic twice', (o) => (o.keys = [12, 12])],
      ['technique out of range', (o) => (o.move = 16)],
      ['negative count', (o) => (o.kills = -1)],
      ['infinite count', (o) => (o.kills = Infinity)],
      ['letter 89', (o) => (o.stage = 88)],
      ['wrong hunter', (o) => (o.hunt = { id: 5, hp: 1, rooms: 0 })],
      ['furniture outside', (o) => (o.home = { 0: [99, 0] })],
      ['six marks', (o) => (o.master = [0, 0, 0, 0, 0, 0])],
      ['too many records', (o) => (o.records = Object.fromEntries(Array.from({ length: 257 }, (_, i) => [`r${i}`, { ticks: 1, score: 1, hits: 0, n: 1 }])))],
    ]
    for (const [name, edit] of bad) {
      const o = copy(good)
      edit(o)
      expect(vaultSchema.safeParse(o).success, name).toBe(false)
    }
  }) // prettier-ignore
  it('fills what an older record did not know and changes nothing else', () => {
    const o = copy(rich().af!.ub!) as any
    delete o.pet
    delete o.finds
    const r = vaultSchema.parse(mergeVault(o))
    expect(r.pet).toBe(0)
    expect(r.finds).toEqual([])
    expect(r.keys).toEqual(o.keys)
  })
  it('checks the live part by its own shape', () => {
    const a = copy(newPost()) as any
    expect(checkPost(a)).toEqual([])
    expect(checkPost({ ...a, more: 1 }).length).toBeGreaterThan(0)
    expect(checkPost({ ...a, st: 'full' }).length).toBeGreaterThan(0)
    delete a.minds
    expect(checkPost(a).length).toBeGreaterThan(0)
  })
  it('keeps a challenge beside the campaign', async () => {
    const G = rich()
    const b = new MemoryBackend()
    const s = new Store(b, lib, '1.3.0')
    await s.load(1)
    await s.commit(
      1,
      pay({ ...G, run: null }, { letters: contest('letters').go(200).G, survival: contest('survival').go(300).G }),
    )
    const r = await s.load(1)
    if (r.status !== 'ok') throw Error('lost')
    expect(Object.keys(r.env.payload.after!.slots).sort()).toEqual(['letters', 'survival'])
    expect(r.notes).toEqual([])
  })
})

describe('a descent without the update', () => {
  it('plays tick for tick like 1.2.0, switch or no switch', () => {
    for (const start of [1, 7, 23]) {
      const make = (R: typeof F, on: boolean | null) => {
        const G = full()
        G.af!.lw = newLife()
        if (on !== null) G.af!.ub = newVault(on)
        startRun(R, G, { id: 'same', seed: 70, mode: 'campaign', start })
        return G
      }
      const A = make(Living, null)
      const D = make(U, false)
      for (let i = 0; i < 2400; i++) {
        if (!A.run || A.run.over) break
        const g = frameFrom(A.run.tick + 1, hands(i) % 8192, i ? hands(i - 1) % 8192 : 0)
        step(A, g, Living)
        step(D, g, U)
      }
      const strip = (G: GameState) => {
        const o = copy(G) as any
        delete o.af.ub
        o.run.rev = ''
        if (o.run.check) o.run.check = ''
        return o
      }
      expect(strip(D)).toEqual(strip(A))
    }
  })
  it('is what seeded competition always uses', () => {
    expect(free(1, { G: plainStart() }).R.af!.ub).toBeTruthy()
    const G = plainStart()
    G.af!.ub!.on = false
    startRun(U, G, { id: 'off', seed: 70, mode: 'campaign', start: 1 })
    expect(G.run!.af!.ub).toBeUndefined()
  })
})
