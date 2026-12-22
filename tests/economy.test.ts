import { expect, test } from 'vitest'
import type { EchoRecord, GameState } from '../src/sim/types.ts'
import { startRun } from '../src/meta/profile.ts'
import { bankable } from '../src/meta/commands.ts'
import { derive } from '../src/sim/stats.ts'
import { ordOfFloor, REAPER_ORD } from '../src/world/route.ts'
import { shiftOrigin } from '../src/sim/rooms.ts'
import { hurtBoss } from '../src/sim/boss.ts'
import { C, Rig, SEED } from './util.ts'

const clone = (G: GameState): GameState => JSON.parse(JSON.stringify(G)) as GameState
/** Stands beside the first prop of a kind and presses interact. */
function use(r: Rig, kind: string) {
  const q = r.ctx().geo.props.find((p) => p.kind === kind)!
  r.put(q.x, q.fy + r.P.g * 0.8)
  r.settle()
  r.run(1, { interact: true })
  return q
}
const bell = (r: Rig) => use(r, 'bell')

test('S banking moves 65 of 101 once and dying keeps the rest', () => {
  const r = new Rig({ start: 1 })
  r.clearFoes()
  r.R.pouch = 101
  bell(r)
  expect(r.R.ask).toBe('bell')
  expect(r.cmd({ type: 'ring' }).ok).toBe(true)
  expect([r.R.pouch, r.G.profile.secured]).toEqual([36, 65])
  r.run(20)
  r.run(1, { interact: true })
  const again = r.R.ask === 'bell' ? r.cmd({ type: 'ring' }) : { ok: false }
  expect(again.ok).toBe(false)
  r.cmd({ type: 'close' })
  expect([r.R.pouch, r.G.profile.secured]).toEqual([36, 65])
  r.R.over = 'dead'
  const s = r.cmd({ type: 'settle' })
  expect(s.ok && s.summary!.lost).toBe(36)
  expect(r.G.profile.echo!.pouch).toBe(36)
  expect(r.G.run).toBeNull()
  expect(r.cmd({ type: 'settle' }).ok).toBe(false)
  expect(r.G.profile.secured).toBe(65)
})
test('S banking floors, eighty percent variant and zero-balance tether', () => {
  const r = new Rig({ start: 1 })
  r.R.pouch = 1
  expect(bankable(C, r.G)).toBe(0)
  r.G.profile.relics.push(10)
  r.R.equip = [{ id: 10, taint: false }]
  r.R.pouch = 101
  expect(bankable(C, r.G)).toBe(80)
  r.R.pouch = 0
  bell(r)
  expect(r.cmd({ type: 'ring' }).ok).toBe(true)
  expect(r.G.profile.tethers).toContain('limbo')
})
test('S Echo recovery pays once, halves Resonance and a new death replaces it', () => {
  const a = new Rig({ start: 1 })
  a.clearFoes().settle()
  a.R.pouch = 36
  a.R.reso = 3
  a.R.over = 'dead'
  a.cmd({ type: 'settle' })
  const e = a.G.profile.echo as EchoRecord
  startRun(C, a.G, { id: 'next', seed: SEED + 5, mode: 'campaign', start: 1 })
  const h = a.R.shade!
  expect(h).toBeTruthy()
  a.clearFoes()
  a.put(h.x, h.y + 2.6 * h.g)
  a.run(1, { strike: true, down: true }).run(30, { down: true })
  expect(a.R.pouch).toBe(36)
  expect(a.R.reso).toBeGreaterThanOrEqual(1.5)
  expect(a.G.profile.echo).toBeNull()
  expect(a.G.profile.relics).toContain(12)
  expect(a.has('refund')).toHaveLength(1)
  a.R.over = 'dead'
  a.cmd({ type: 'settle' })
  expect(a.G.profile.echo!.runId).toBe('next')
  expect(a.G.profile.echo).not.toBe(e)
})
test('E upgrades: rank-two edge costs 255, caps hold and max Quickstep is 53 ticks', () => {
  const r = new Rig({ start: 5 })
  expect(r.ctx().geo.room.role).toBe('sanctuary')
  const p = r.G.profile
  p.secured = 254
  p.ranks[1] = 1
  const bad = r.cmd({ type: 'rank', i: 1, owned: 1 })
  expect(bad).toEqual({ ok: false, why: 'Needs 1 more secured shards.' })
  expect(p.secured).toBe(254)
  p.secured = 255
  expect(r.cmd({ type: 'rank', i: 1, owned: 1 }).ok).toBe(true)
  expect([p.secured, p.ranks[1]]).toEqual([0, 2])
  expect(r.cmd({ type: 'rank', i: 1, owned: 1 }).ok).toBe(false)
  p.secured = 1e6
  for (let i = 0; i < 4; i++) for (let k = 0; k < 9; k++) r.cmd({ type: 'rank', i, owned: p.ranks[i]! })
  expect(p.ranks).toEqual([5, 5, 5, 4])
  expect(derive(C, r.G).dashCd).toBe(53)
})
test('E weapons persist, blessings expire and a rest heals only once', () => {
  const r = new Rig({ start: 4 })
  r.run(140)
  hurtBoss(r.ctx(), 9999, 0, 0)
  r.run(100)
  hurtBoss(r.ctx(), 9999, 0, 0)
  r.R.hp = 2
  r.run(170)
  r.put(0, r.ctx().geo.bottom - 0.5)
  r.run(20)
  expect(r.ctx().geo.room.role).toBe('sanctuary')
  expect(r.R.hp).toBe(derive(C, r.G).maxHp)
  r.G.profile.secured = 5000
  r.R.pouch = 500
  expect(r.cmd({ type: 'weapon', id: 'cleaver' }).ok).toBe(true)
  const cost = 5000 - r.G.profile.secured
  expect(cost).toBe(C.weapons.cleaver.cost)
  r.cmd({ type: 'weapon', id: 'cleaver' })
  expect(5000 - r.G.profile.secured).toBe(cost)
  expect(r.cmd({ type: 'blessing', i: 0 }).ok).toBe(true)
  expect(r.cmd({ type: 'blessing', i: 0 }).ok).toBe(false)
  r.R.hp = 3
  use(r, 'exit')
  expect(r.R.ask).toBe('exit')
  expect(r.cmd({ type: 'exit' }).ok).toBe(true)
  expect(r.R.ord).toBe(6)
  expect(r.R.hp).toBe(3)
  r.R.over = 'dead'
  r.cmd({ type: 'settle' })
  startRun(C, r.G, { id: 'b', seed: 1, mode: 'campaign', start: 0 })
  expect(r.R.weapon).toBe('cleaver')
  expect(r.R.blessings).toEqual([])
})
test('E altars need one spare health, never pay twice and do not stack', () => {
  let tried = 0
  for (let ord = 0; ord < 47; ord++) {
    const room = C.rooms[C.campaign[ord]!]!
    const q = room.props.find((p) => p.kind === 'altar')
    if (!q) continue
    tried++
    const a = C.catalog.altars.find((x) => x.name === q.p)!
    const r = new Rig({ start: ord })
    r.clearFoes()
    r.R.foes = []
    use(r, 'altar')
    expect(r.R.ask, room.id).toBe('altar')
    r.R.hp = a.hp
    expect(r.cmd({ type: 'offer' }).ok).toBe(false)
    expect(r.R.pouch).toBe(0)
    r.R.hp = a.hp + 1
    expect(r.cmd({ type: 'offer' }).ok).toBe(true)
    expect([r.R.hp, r.R.pouch]).toEqual([1, a.shards])
    expect(r.G.profile.tainted).toBe(true)
    r.R.hp = 6
    r.R.ask = 'altar'
    expect(r.cmd({ type: 'offer' }).ok).toBe(false)
    expect(r.R.altars).toEqual([a.name])
  }
  expect(tried).toBeGreaterThan(0)
})
test('E relic points grow 3, 4, 5 and invalid sets are explained', () => {
  const r = new Rig({ start: 5 })
  const p = r.G.profile
  p.relics = C.catalog.relics.map((x) => x.id)
  const cheap = C.catalog.relics.filter((x) => x.cost === 1).map((x) => ({ id: x.id, taint: false }))
  const pick = (n: number) => {
    const out: { id: number; taint: boolean }[] = []
    let left = n
    for (const x of [...C.catalog.relics].sort((a, b) => b.cost - a.cost))
      if (x.cost <= left) {
        out.push({ id: x.id, taint: false })
        left -= x.cost
      }
    return out
  }
  void cheap
  expect(r.cmd({ type: 'relics', equip: pick(3) }).ok).toBe(true)
  expect(r.cmd({ type: 'relics', equip: pick(4) }).ok).toBe(false)
  p.bossClears = ['greed']
  expect(r.cmd({ type: 'relics', equip: pick(4) }).ok).toBe(true)
  p.bossClears = ['greed', 'treachery']
  expect(r.cmd({ type: 'relics', equip: pick(5) }).ok).toBe(true)
  expect(r.cmd({ type: 'relics', equip: [{ id: 1, taint: true }] }).ok).toBe(false)
  expect(r.cmd({ type: 'relics', equip: [{ id: 1, taint: false }, { id: 1, taint: false }] }).ok).toBe(false) // prettier-ignore
})
test('N the Nadir: a rung shell banks once, marks phase three and clears are awarded once', () => {
  const r = new Rig({ start: 46 })
  r.run(140)
  const b0 = r.R.boss!
  expect(b0.half).toBe(14)
  hurtBoss(r.ctx(), 1e6, 0, 0)
  r.run(110)
  const b = r.R.boss!
  expect(b.phase).toBe(1)
  expect(b.half).toBe(10.5)
  // A real pogo on the opened shell.
  Object.assign(b, { mode: 'stagger', t: 0, n: 300, x: 0, y: b.by + 2 })
  r.R.shots = []
  r.R.pouch = 41
  r.put(0, b.y + 4)
  r.run(1, { strike: true, down: true }).run(40, { down: true })
  expect(b.shell).toBe(true)
  expect([r.R.pouch, r.G.profile.secured]).toEqual([0, 41])
  r.put(0, b.y + 4)
  r.R.pouch = 9
  r.run(1, { strike: true, down: true }).run(40, { down: true })
  expect([r.R.pouch, r.G.profile.secured]).toEqual([9, 41])
  hurtBoss(r.ctx(), 1e6, 0, 0)
  r.run(110)
  expect(r.R.boss!.phase).toBe(2)
  expect(typeof r.R.check).toBe('string')
  const at = clone(JSON.parse(r.R.check!) as GameState)
  r.run(300)
  for (let i = 0; i < 2; i++) {
    r.R.over = 'dead'
    expect(r.cmd({ type: 'phase' }).ok).toBe(true)
    expect(r.R.boss!.hp).toBe(at.run!.boss!.hp)
    expect([r.R.pouch, r.G.profile.secured, r.R.over]).toEqual([9, 41, ''])
    expect(r.G.profile.echo).toBeNull()
  }
  for (let i = 0; i < 400 && r.R.boss!.half > 6.6; i++) {
    r.R.hp = 1e6
    r.R.boss!.hp = 1
    r.run(4)
  }
  expect(r.R.boss!.half).toBeCloseTo(6.5, 0)
  hurtBoss(r.ctx(), 1e6, 0, 0)
  expect(r.R.over).toBe('won')
  expect([r.G.profile.clears, r.G.profile.quantum]).toEqual([1, true])
  r.run(50)
  expect(r.G.profile.clears).toBe(1)
  expect(r.cmd({ type: 'descend' }).ok).toBe(true)
  expect([r.R.mode, r.R.ord, r.R.over]).toEqual(['quantum', 0, ''])
  r.R.hp = 1e6
  r.run(60)
  expect(r.has('hurt', 'world')).toHaveLength(0)
})
test('N the Nadir can be won without opening the shell', () => {
  const r = new Rig({ start: 46 })
  r.R.hp = 1e6
  r.run(140)
  for (let i = 0; i < 3; i++) {
    hurtBoss(r.ctx(), 1e6, 0, 0)
    r.run(200)
  }
  expect(r.R.over).toBe('won')
  expect(r.R.check).toBeNull()
})
test('Q drafts are fixed per loop, survive reopening and expire at the next guardian', () => {
  const r = new Rig({ mode: 'quantum', start: ordOfFloor(4) })
  r.run(140)
  while (r.R.boss!.mode !== 'dead') {
    r.R.hp = 1e6
    hurtBoss(r.ctx(), 1e6, 0, 0)
    r.run(100)
  }
  r.run(200)
  expect(r.R.ord).toBe(5)
  expect(r.R.ask).toBe('draft')
  const offer = JSON.stringify(r.R.offer)
  expect(r.cmd({ type: 'close' }).ok).toBe(false)
  const copy = clone(r.G)
  expect(JSON.stringify(copy.run!.offer)).toBe(offer)
  expect(r.R.offer).toHaveLength(3)
  expect(r.R.offer![0]!.kind).toBe('effect')
  expect(r.cmd({ type: 'draft', i: 1 }).ok).toBe(true)
  expect(r.cmd({ type: 'draft', i: 0 }).ok).toBe(false)
  expect(r.R.gift).toBeTruthy()
  use(r, 'exit')
  expect(r.cmd({ type: 'exit' }).ok).toBe(true)
  expect(r.R.ord).toBe(6)
  expect(r.R.gift).toBeTruthy()
})
test('Q origin shift keeps relative coordinates, anchors and depth', () => {
  const r = new Rig({ mode: 'quantum', start: 0 })
  r.settle()
  r.run(30, { hook: true })
  const before = clone(r.G).run!
  shiftOrigin(r.ctx(), true)
  const a = r.R
  const d = a.base - before.base
  expect(a.p.y - before.p.y).toBeCloseTo(d, 9)
  for (const [i, f] of a.foes.entries()) expect(f.y - before.foes[i]!.y).toBeCloseTo(d, 9)
  for (const k of Object.keys(a.rooms)) expect(a.rooms[k]!.top - before.rooms[k]!.top).toBeCloseTo(d, 9)
  expect(a.low).toBe(before.low)
})
test('R the hidden shrine opens a separate duel, pays and returns to the same place', () => {
  let ord = -1
  C.campaign.forEach((id, i) => C.rooms[id]!.props.some((p) => p.kind === 'shrine') && (ord = i))
  expect(ord).toBeGreaterThan(0)
  const r = new Rig({ start: ord })
  r.clearFoes()
  const q = r.ctx().geo.props.find((p) => p.kind === 'shrine')!
  r.R.rooms[ord]!.prop[q.i] = 2
  use(r, 'shrine')
  expect(r.R.ask).toBe('reaperGate')
  expect(r.cmd({ type: 'close' }).ok).toBe(true)
  r.run(1).run(1, { interact: true })
  expect(r.cmd({ type: 'reaper' }).ok).toBe(true)
  expect(r.R.ord).toBe(REAPER_ORD)
  r.run(140)
  const low = r.R.low
  while (r.R.boss!.mode !== 'dead') {
    r.R.hp = 1e6
    hurtBoss(r.ctx(), 1e6, 0, 0)
    r.run(100)
  }
  r.run(200)
  expect(r.R.pouch).toBe(450)
  expect(r.R.ask).toBe('reaper')
  expect(r.cmd({ type: 'boon', i: 0, equip: [] }).ok).toBe(true)
  expect(r.R.ord).toBe(ord)
  expect(Math.abs(r.P.x - q.x)).toBeLessThan(4)
  expect(r.R.low).toBe(low)
  expect(r.R.reaper).toBe('won')
  r.run(20)
  use(r, 'shrine')
  expect(r.R.ask).toBe('')
})
