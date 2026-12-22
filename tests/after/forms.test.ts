import { describe, expect, test } from 'vitest'
import { moveDamage } from '../../src/sim/combat.ts'
import { addSoul, credit } from '../../src/sim/kit.ts'
import { addShot } from '../../src/sim/shots.ts'
import { ALL, D, F, Lab, MORE, ring } from './util.ts'

const put = (L: Lab, id: string) => {
  L.k.form = id
  L.a.s.charge = 100
  return L.go(2, {}, MORE.form)
}
describe('forms', () => {
  test('every form works with all twelve weapons, ends by itself and then rests', () => {
    for (const f of D.forms)
      for (const w of ALL) {
        const L = ring(w, 'scythe', f.id)
        put(L, f.id)
        expect(L.a.s.active, `${f.id} with ${w}`).toBe(f.id)
        expect(L.a.s.charge).toBe(0)
        L.post(1.7)
        L.go(3, { strike: true })
        expect(L.P.atk?.key.split('.')[0], `${f.id} with ${w}`).toBe(w)
        L.R.foes = []
        L.go(740)
        expect(L.a.s.active).toBe('')
        L.a.s.charge = 100
        L.go(2, {}, MORE.form)
        expect(L.a.s.active, 'came back too early').toBe('')
        L.R.act = L.a.s.readyAt
        L.a.s.charge = 100
        L.go(2).go(2, {}, MORE.form)
        expect(L.a.s.active).toBe(f.id)
      }
  }) // prettier-ignore
  test('a form needs a full charge and an answered letter', () => {
    const L = ring('spear', 'scythe', 'pride')
    L.a.s.charge = 99
    L.go(2, {}, MORE.form)
    expect(L.a.s.active).toBe('')
    L.k.p.forms = []
    L.a.s.charge = 100
    L.go(2).go(2, {}, MORE.form)
    expect(L.a.s.active).toBe('')
  })
  test('Wrath: more damage, quicker start, less protection', () => {
    const L = ring('greatsword')
    const S = L.ctx()
    const before = moveDamage(S, F.moves['greatsword.open']!, false)
    const inv = S.st.inv
    put(L, 'wrath')
    const T = L.ctx()
    expect(moveDamage(T, F.moves['greatsword.open']!, false) / before).toBeCloseTo(1.35, 1)
    expect(T.st.inv).toBe(Math.max(24, Math.round(inv * 0.65)))
    L.go(2).go(1, { strike: true })
    expect(L.P.atk!.t).toBeGreaterThanOrEqual(18 - Math.ceil(18 * 0.8))
  })
  test('Greed: double shards, a fifth is spilled by a blow and can be picked up again', () => {
    const L = ring('spear', 'scythe', 'greed')
    put(L, 'greed')
    expect(L.ctx().st.shards).toBeCloseTo(2, 5)
    credit(L.ctx(), 100)
    L.R.pouch = 1000
    const f = L.post(6)
    addShot(L.ctx(), { src: 'archer', art: 'bolt', form: 'ball', x: L.P.x + 1, y: L.P.y, vx: -14, life: 60, dmg: 1, from: f.id })
    L.go(20, {}, 0, (r) => r.R.pouch < 1000)
    expect(L.R.pouch).toBe(800)
    L.go(200, {}, 0, (r) => r.P.stun <= 0)
    const pile = L.a.pile!
    L.put(pile.x, pile.y)
    L.go(4)
    expect(L.R.pouch).toBe(1000)
  })
  test('Pride: a parry strikes back for 40 and returns a dash, a miss costs 18 more ticks', () => {
    const L = ring('spear', 'scythe', 'pride')
    put(L, 'pride')
    const f = L.post(1.2)
    L.P.air = 0
    addShot(L.ctx(), { src: 'archer', art: 'bolt', form: 'ball', x: L.P.x + 1.4, y: L.P.y, vx: -12, life: 90, dmg: 1, parry: true, from: f.id })
    L.go(3, { dash: true, strike: true, right: true })
    L.go(30, {}, 0, (r) => r.said('parry.perfect') + r.said('parry.good') > 0)
    expect(400 - f.hp).toBeGreaterThanOrEqual(40)
    const M = ring('spear', 'scythe', 'pride')
    put(M, 'pride')
    M.R.foes = []
    M.go(3, { dash: true, strike: true })
    M.go(40, {}, 0, (r) => r.said('guard.miss') > 0)
    expect(M.has('af', 'guard.miss')[0]!.n).toBe(42)
  })
  test('Envy: keeps one parried shot and throws it with the grapple control', () => {
    const L = ring('spear', 'scythe', 'envy')
    put(L, 'envy')
    const f = L.post(6)
    addShot(L.ctx(), { src: 'archer', art: 'bolt', form: 'ball', x: L.P.x + 1.4, y: L.P.y, vx: -12, life: 90, dmg: 1, parry: true, from: f.id })
    L.go(3, { dash: true, strike: true, right: true })
    L.go(30, {}, 0, (r) => !!r.a.ammo)
    expect(L.a.ammo).not.toBeNull()
    L.go(30)
    const hp = f.hp
    L.go(2, { hook: true })
    expect(L.said('envy.cast')).toBe(1)
    expect(L.P.hook).toBeNull()
    L.go(80)
    expect(f.hp).toBeLessThan(hp)
  })
  test('Lust: the first marked enemy changes sides for 360 ticks, later the others hurry', () => {
    const L = ring('spear', 'scythe', 'lust')
    put(L, 'lust')
    L.post(1.8)
    L.go(3, { strike: true })
    L.go(60, {}, 0, (r) => !!r.a.charm)
    expect(L.a.charm?.id).toBe('probe')
    const at = L.R.act
    L.pin = null
    L.go(400, {}, 0, (r) => !r.a.charm)
    expect(L.R.act - at).toBeGreaterThan(330)
    L.go(420, {}, 0, (r) => r.a.s.active === '')
    expect(L.a.s.revenge).toBeGreaterThan(L.R.act)
  })
  test('Gluttony: heavier fall and one health for every third kill', () => {
    const L = ring('greatsword', 'scythe', 'gluttony')
    const g = L.ctx().st.fall
    put(L, 'gluttony')
    expect(L.ctx().st.fall / g).toBeCloseTo(1.12, 2)
    L.R.hp = 2
    for (let i = 0; i < 3; i++) {
      L.post(1.8).hp = 5
      L.go(3, { strike: true })
      L.go(120)
    }
    expect(L.R.hp).toBe(3)
  })
  test('Sloth: enemies and shots at 70 percent, Soul at half', () => {
    const run = (form: string) => {
      const L = ring('spear', 'scythe', 'sloth')
      if (form) put(L, form)
      else L.go(2)
      const f = L.foe(-8)
      const q = addShot(L.ctx(), { src: 'archer', art: 'bolt', form: 'ball', x: -12, y: L.P.y + 6, vx: 5, life: 400, dmg: 1, from: f.id })
      const x = q.x
      L.R.soul = 0
      addSoul(L.ctx(), 20)
      L.go(100)
      return [q.x - x, L.R.soul] as const
    }
    const [far, soul] = run('')
    const [near, half] = run('sloth')
    expect(near / far).toBeCloseTo(0.7, 1)
    expect(half).toBe(soul / 2)
  })
}) // prettier-ignore
