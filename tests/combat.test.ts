import { expect, test } from 'vitest'
import { hurtBoss } from '../src/sim/boss.ts'
import { spawnFoe } from '../src/sim/foes.ts'
import type { Foe } from '../src/sim/types.ts'
import { C, Rig, type Keys } from './util.ts'

/** Courier in mid-air on the bridge with one chosen enemy below. */
function duel(kind: string, dx = 0, dy = -2.4, relics = false): { r: Rig; f: Foe } {
  const r = new Rig().clearFoes().settle()
  if (!relics) r.R.equip = []
  const f = spawnFoe(r.ctx(), { kind, x: dx, sy: -4, ord: 0, tag: 'optional', seq: 0 })
  r.put(0, f.y - dy)
  f.mode = 'recover'
  f.t = -10000
  return { r, f }
}
const strike = (r: Rig, k: Keys, n = 24) => r.run(1, { ...k, strike: true }).run(n, k)

test('C unmodified scythe deals 18 on a slash and 21 on a pogo', () => {
  const { r, f } = duel('sentinel', 1.8, 0)
  f.face = 1
  r.put(-0.3, f.y)
  r.settle()
  r.P.face = 1
  strike(r, {}, 20)
  expect(f.max - f.hp).toBe(18)
  expect(r.R.soul).toBe(8)
  const p = duel('sentinel')
  strike(p.r, { down: true })
  expect(p.f.max - p.f.hp).toBe(21)
  expect(p.r.has('bounce')).toHaveLength(1)
  expect(p.r.R.soul).toBe(14)
})
test('C kill rewards add Soul once and clamp at 100', () => {
  const a = duel('imp', 1.8, 0)
  a.f.hp = 10
  a.r.put(0, -3.2).settle()
  a.r.P.face = 1
  strike(a.r, {})
  expect(a.r.R.soul).toBe(20)
  const b = duel('imp')
  b.f.hp = 10
  strike(b.r, { down: true })
  expect(b.r.R.soul).toBe(26)
  const c = duel('imp')
  c.f.hp = 10
  c.r.R.soul = 99
  strike(c.r, { down: true })
  expect(c.r.R.soul).toBe(100)
  // Bounce and airborne kill both raise Resonance before the drop is priced.
  expect(c.r.R.reso).toBeGreaterThan(1.2)
  expect(c.r.R.pouch).toBe(Math.floor(10 * 1.22 + 0.5))
})
test('C touch and pogo on one tick favour the courier', () => {
  const { r, f } = duel('gargoyle')
  const hp = r.R.hp
  strike(r, { down: true }, 40)
  expect(r.R.hp).toBe(hp)
  expect(f.hp).toBe(40 - 21)
  expect(r.has('bounce')).toHaveLength(1)
})
test('C one bounce per swing across two enemies and a lantern', () => {
  const r = new Rig().clearFoes().settle()
  r.R.equip = []
  const S = r.ctx()
  const a = spawnFoe(S, { kind: 'imp', x: -0.8, sy: -18, ord: 0, tag: 'optional', seq: 0 })
  const b = spawnFoe(S, { kind: 'imp', x: 0.8, sy: -18, ord: 0, tag: 'optional', seq: 1 })
  for (const f of [a, b]) Object.assign(f, { y: -15, hp: 1, mode: 'recover', t: -9999, x0: -14, x1: 14, sy: -15.7 })
  r.put(0, -12.6)
  strike(r, { down: true })
  expect(r.has('bounce')).toHaveLength(1)
  expect(r.has('kill')).toHaveLength(2)
  expect(r.has('shard').filter((e) => e.n >= 9)).toHaveLength(2)
})
test('C parry answers on the sixth tick and not the seventh', () => {
  for (const [lead, ok] of [
    [5, true],
    [6, false],
  ] as const) {
    const { r, f } = duel('gargoyle', 3, 0)
    r.put(0, -4 + 0.8).settle()
    r.P.face = -1
    f.mode = 'act'
    f.face = -1
    f.x = 3
    const reach = 0.7 + 0.4 + 0.45
    // Rush covers 0.125 units per tick; place it so contact with the guard happens on a chosen tick.
    f.t = 0
    f.x = reach + 0.125 * lead + 0.06
    r.run(1, { strike: true, left: true })
    r.run(20, {})
    expect(r.has('parry').length, `lead ${lead}`).toBe(ok ? 1 : 0)
    if (ok) {
      expect(f.mode).toBe('stagger')
      expect(r.R.reso).toBeCloseTo(1.16, 5)
      expect(r.R.hp).toBe(6)
    } else expect(r.R.hp).toBe(5)
  }
})
test('C damage lowers Resonance, protects and knocks back', () => {
  const { r, f } = duel('gargoyle', 0.6, 0)
  f.x = 8
  r.put(0, -3.2).settle()
  r.R.reso = 2
  r.R.grace = 540
  f.x = 0.6
  r.run(1)
  expect(r.has('hurt')).toHaveLength(1)
  expect(r.R.hp).toBe(5)
  expect(r.R.reso).toBeCloseTo(1.45, 5)
  expect(r.P.vx).toBeLessThan(0)
  expect(r.P.stun).toBeGreaterThan(20)
  const inv = r.P.inv
  expect(inv).toBeGreaterThanOrEqual(89)
  f.x = r.P.x
  r.run(60)
  expect(r.R.hp).toBe(5)
})
test('C a Super needs a full charge, spends it and never refunds itself', () => {
  const { r, f } = duel('sentinel', 2, 0)
  r.put(0, f.y).settle()
  r.R.soul = 99
  r.run(1, { super: true })
  r.run(1)
  expect(r.R.soul).toBe(99)
  expect(r.P.sup2).toBeNull()
  r.R.soul = 100
  r.run(1, { super: true })
  r.run(61)
  expect(r.R.soul).toBe(0)
  expect(f.hp).toBeLessThanOrEqual(0)
  expect(r.has('hit').filter((e) => e.n === 36).length).toBe(2)
  expect(r.R.reso).toBe(1)
})
test('C Sentinel armour stops only frontal strikes', () => {
  const front = duel('sentinel', 1.8, 0)
  front.r.put(0, -3.2).settle()
  Object.assign(front.f, { mode: 'tell', t: -500, face: -1 })
  front.r.P.face = 1
  strike(front.r, {}, 18)
  expect(front.f.hp).toBe(68)
  const back = duel('sentinel', 1.8, 0)
  back.r.put(0, -3.2).settle()
  Object.assign(back.f, { mode: 'tell', t: -500, face: 1 })
  back.r.P.face = 1
  strike(back.r, {}, 18)
  expect(back.f.hp).toBe(50)
})
test('C boss damage clamps at each threshold and plays every phase', () => {
  const r = new Rig({ start: 4 })
  r.run(140)
  const b = r.R.boss!
  expect(b.mode).toBe('tell')
  expect(b.key).toBe('rush')
  r.R.hp = 1e9
  // A huge hit cannot skip the second stroke.
  const S = r.ctx()
  expect(hurtBoss(S, 5000, 0, 0)).toBe(true)
  expect(b.hp).toBe(135)
  expect(b.mode).toBe('phase')
  expect(hurtBoss(S, 50, 0, 0)).toBe(false)
  r.run(97)
  expect(b.phase).toBe(1)
  expect(b.mode).toBe('tell')
  r.ev = []
  r.run(3000, {}, () => r.has('telegraph').length >= 4)
  const seen = r.has('telegraph').map((e) => e.id)
  expect(seen.slice(0, 3)).toEqual(['rush', 'slam', 'rush'])
  hurtBoss(r.ctx(), 5000, 0, 0)
  expect(b.mode).toBe('dead')
  expect(r.G.profile.relics).toContain(2)
})
test('C every move obeys its declared window and never double-fires on release', () => {
  for (const key of ['scythe.open', 'fangs.open', 'cleaver.open', 'whip.open']) {
    const m = C.moves[key]!
    const { r, f } = duel('sentinel', 1.6, 0)
    r.R.weapon = m.weapon
    f.face = 1
    r.put(0, -3.2).settle()
    r.P.face = 1
    r.run(1, { strike: true })
    let first = -1
    for (let t = 1; t < 60 && first < 0; t++) {
      r.run(1)
      if (f.hp < f.max) first = t
    }
    expect(first, key).toBe(m.windup)
  }
  const { r } = duel('sentinel', 1.6, 0)
  r.put(0, -3.2).settle()
  r.R.foes = []
  r.run(60, { strike: true })
  r.run(120)
  const keys = r.has('strike').map((e) => e.id)
  expect(keys).toEqual(['scythe.open', 'scythe.charge'])
})
test('C ground string, launcher and whiff rules', () => {
  const { r, f } = duel('sentinel', 1.6, 0)
  f.max = f.hp = 9999
  f.face = 1
  r.put(0, -3.2).settle()
  r.P.face = 1
  const hold = () => Object.assign(f, { mode: 'recover', t: -9999, x: r.P.x + 1.6, vx: 0 })
  for (let i = 0; i < 90; i++) {
    hold()
    r.run(1, i % 8 === 0 ? { strike: true } : {})
  }
  expect(r.has('strike').slice(0, 3).map((e) => e.id)).toEqual(['scythe.open', 'scythe.return', 'scythe.finish']) // prettier-ignore
  const w = new Rig().clearFoes().settle()
  for (let i = 0; i < 90; i++) w.run(1, i % 8 === 0 ? { strike: true } : {})
  expect(
    w
      .has('strike')
      .map((e) => e.id)
      .every((k) => k === 'scythe.open'),
  ).toBe(true)
})
