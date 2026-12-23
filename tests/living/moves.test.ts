import { describe, expect, it } from 'vitest'
import { planOf } from '../../src/living/places.ts'
import { slopeOf, waterOf } from '../../src/living/terrain.ts'
import { L, living, ord, type Life } from './util.ts'

const air = (r: Life, x: number, y: number, vx: number, vy: number) => {
  r.put(x, y)
  Object.assign(r.P, { vx, vy, air: 1, jb: 0, db: 0, dashCd: 0, grace: 0, face: vx < 0 ? -1 : 1 })
  return r
}
const clear = (r: Life) => {
  r.R.foes = []
  return r
}

describe('ten additions to the movement', () => {
  it('Momentum Banking turns a fast fall into speed on the next step', () => {
    const r = clear(living(ord('limbo.lesson')))
    air(r, 0, r.geo().top - 6, 0, -20)
    r.go(1, { down: true, dash: true })
    expect(r.told('move.bank')).toBe(1)
    expect(r.lw.travel.bank).toBeCloseTo(9, 0)
    expect(r.P.dash).toBeNull()
    r.go(12, {})
    expect(r.told('move.bankRelease')).toBe(0)
    r.go(2, { right: true })
    expect(r.told('move.bankRelease')).toBe(1)
    expect(r.P.vx).toBeGreaterThan(7)
    expect(r.lw.travel.bank).toBe(0)
  })
  it('needs a fall of at least 12 and never repeats on a held key', () => {
    const r = clear(living(ord('limbo.lesson')))
    air(r, 0, r.geo().top - 6, 0, -10)
    r.go(1, { down: true, dash: true })
    expect(r.told('move.bank')).toBe(0)
    air(r, 0, r.geo().top - 6, 0, -20)
    r.go(20, { down: true, dash: true })
    expect(r.told('move.bank')).toBe(0)
  })
  it('a wound empties the bank', () => {
    const r = clear(living(ord('limbo.lesson')))
    r.lw.travel.bank = 9
    r.foe(0.3, { kind: 'gargoyle', mode: 'act' as never, t: 0 })
    r.R.foes[0]!.mode = 'act'
    r.go(3)
    expect(r.has('hurt').length).toBe(1)
    expect(r.lw.travel.bank).toBe(0)
  })
  it('Thread Cancel adds speed at the bottom of a swing', () => {
    const r = clear(living(ord('lust.lesson')))
    const h = r.geo().props.find((p) => p.kind === 'hook')!
    air(r, h.x, h.y - 5, 12, 0)
    r.P.hook = { id: 'x', x: h.x, y: h.y, t: 60, swing: true, r: 5 }
    r.held = 128
    r.go(2, { hook: true })
    r.go(1)
    expect(r.told('move.thread')).toBe(1)
    expect(Math.abs(r.P.vx)).toBeGreaterThan(14)
    expect(Math.abs(r.P.vx)).toBeLessThanOrEqual(21)
  })
  it('Bell Skip answers a pogo on a ringing bell once per ring', () => {
    const r = clear(living(ord('limbo.lesson')))
    const b = r.geo().props.find((p) => p.kind === 'bell')!
    r.stand(b.x - 1.2, r.geo().plats.length - 1)
    r.P.face = 1
    r.go(1, { strike: true }).go(20)
    expect(r.told('toll')).toBe(1)
    expect(r.life.p.bells).toContain('limbo.lesson')
    air(r, b.x, b.fy + 3.9, 0, -4)
    r.P.atk = null
    r.go(1, { strike: true, down: true })
    r.go(20, { down: true }, 0, (q) => (q as Life).told('move.skip') > 0)
    expect(r.told('move.skip')).toBe(1)
    expect(r.P.vy).toBeGreaterThan(12)
    expect(r.P.air).toBe(1)
  })
  it('Blade Surf rides every marked slope to its end', () => {
    let n = 0
    for (const w of ['limbo', 'lust', 'gluttony', 'greed', 'wrath', 'heresy', 'violence', 'fraud', 'treachery']) {
      const r = clear(living(ord(`${w}.lesson`)))
      const s = slopeOf(r.geo())
      expect(s, w).toBeTruthy()
      if (!s) continue
      n++
      const dir = Math.sign(s.x1 - s.x0)
      const slope = Math.abs((s.y1 - s.y0) / (s.x1 - s.x0))
      expect((Math.atan(slope) * 180) / Math.PI).toBeCloseTo(50, 0)
      air(r, s.x0 + dir * 0.2, s.y0 + 0.8, dir * 9, -9)
      r.go(6, { down: true, ...(dir > 0 ? { right: true } : { left: true }) })
      expect(r.told('move.surf'), w).toBe(1)
      expect(Math.abs(r.P.vx)).toBe(16)
      r.go(200, { down: true }, 0, (q) => (q as Life).told('surf.end') > 0)
      expect(r.told('surf.end'), w).toBe(1)
      expect(r.R.hp).toBeGreaterThan(0)
    }
    expect(n).toBe(9)
  })
  it('running off the shelf with Down held finds every slope', () => {
    for (const w of ['limbo', 'lust', 'gluttony', 'greed', 'wrath', 'heresy', 'violence', 'fraud', 'treachery']) {
      const r = clear(living(ord(`${w}.lesson`)))
      const s = slopeOf(r.geo())!
      const dir = Math.sign(s.x1 - s.x0)
      const at = (p: { x0: number; x1: number }) => (dir > 0 ? p.x1 : p.x0)
      const i = r.geo().plats.findIndex((p) => Math.abs(p.y - 1.2 - s.y0) < 0.01 && Math.abs(at(p) + dir * 0.7 - s.x0) < 0.01)
      const k = dir > 0 ? { right: true } : { left: true }
      r.stand(at(r.geo().plats[i]!) - dir * 3, i)
      r.go(200, k, 0, (q) => q.P.sup === null).go(6, k)
      r.go(120, { ...k, down: true }, 0, (q) => (q as Life).told('move.surf') > 0)
      expect(r.told('move.surf'), w).toBe(1)
    }
  }) // prettier-ignore
  it('nothing happens on a slope without the plunge', () => {
    const r = clear(living(ord('limbo.lesson')))
    const s = slopeOf(r.geo())!
    const dir = Math.sign(s.x1 - s.x0)
    air(r, s.x0 + dir * 0.2, s.y0 + 0.8, dir * 9, -9)
    r.go(12, dir > 0 ? { right: true } : { left: true })
    expect(r.told('move.surf')).toBe(0)
  })
  it('Phantom Step returns one air dash per airtime', () => {
    const r = clear(living(ord('limbo.lesson')))
    air(r, 0, r.geo().top - 12, 0, 0)
    r.R.shots.push({ id: 's', src: 'wisp', art: 'ember', form: 'ball', x: 0.6, y: r.P.y, px: 0.6, py: r.P.y, vx: 0, vy: 0, w: 1, h: 1, x2: 0, y2: 0, wait: 0, t: 0, life: 200, dmg: 1, parry: true, soft: true, move: { k: 'lin' }, then: '', from: '', spent: false, boss: false }) // prettier-ignore
    r.go(12, { dash: true, right: true })
    expect(r.told('move.phantom')).toBe(1)
    expect(r.P.air).toBe(1)
    expect(r.R.hp).toBe(r.ctx().st.maxHp)
  })
  it('Recoil Launch kicks away from the outer wall with a heavy blade', () => {
    const r = clear(living(ord('limbo.lesson'), (G) => Object.assign(G.af!, { primary: 'cleaver', reserve: 'scythe' })))
    air(r, 13, r.geo().top - 12, 0, 0)
    r.P.face = 1
    r.go(1, { strike: true, right: true })
    r.go(90, { right: true }, 0, (q) => (q as Life).told('move.recoil') > 0)
    expect(r.told('move.recoil')).toBe(1)
    expect(r.P.vx).toBeLessThan(-11)
    expect(r.P.vy).toBeGreaterThan(8)
  })
  it('Enemy Vault leaps over an ordinary enemy without a wound', () => {
    const r = living(ord('limbo.lesson'))
    r.stand(0)
    const f = r.foe(0.4, { kind: 'gargoyle' })
    r.pin = [0.4, r.ctx().geo.plats[0]!.y + 0.7]
    air(r, 0, r.pin[1] + 0.7 + 0.75, 3, -1)
    r.go(1, { right: true, jump: true })
    expect(r.told('move.vault')).toBe(1)
    expect(r.P.vy).toBeGreaterThan(10)
    expect(f.hp).toBe(400)
    expect(r.has('hit').length).toBe(0)
  })
  it('Water Skim lasts 36 ticks and only at speed', () => {
    const r = clear(living(ord('wrath.lesson')))
    const w = waterOf(r.geo())!
    expect(w).toBeTruthy()
    const y = w.y
    air(r, w.x0 + 0.5, y + 0.95, 13.5, -2)
    r.lw.carry = 13.5
    let n = 0
    r.go(80, { right: true }, 0, (q) => {
      if (q.P.sup?.endsWith(':skim')) n++
      return q.P.y < y - 2
    })
    expect(r.told('skim')).toBeGreaterThan(0)
    expect(n).toBeGreaterThan(10)
    expect(n).toBeLessThanOrEqual(37)
    const s = clear(living(ord('wrath.lesson')))
    air(s, w.x0 + 0.5, y + 0.95, 6, -2).go(30, { right: true })
    expect(s.told('skim')).toBe(0)
  })
  it('Chain Descent counts alternating links and forgets them on the ground', () => {
    const r = clear(living(ord('limbo.lesson')))
    air(r, 12, r.geo().top - 8, 0, -10)
    r.go(12)
    expect(r.lw.travel.links).toBe(1)
    r.lw.link = 'hook'
    r.lw.due = true
    r.go(12)
    expect(r.lw.travel.links).toBeGreaterThanOrEqual(2)
    r.stand(0)
    r.go(6)
    expect(r.lw.travel.links).toBe(0)
  })
  it('Gravity Slingshot follows a turn within six ticks', () => {
    for (const g of [1, -1] as const) {
      const r = clear(living(ord('limbo.lesson')))
      air(r, 0, r.geo().top - 20, 6, 0)
      r.P.g = g
      r.lw.flipAt = r.R.act - 3
      r.go(1, { dash: true, right: true })
      expect(r.told('move.sling')).toBe(1)
      expect(r.P.vx).toBeGreaterThan(12)
      expect(r.P.vy * g).toBeGreaterThan(12)
      const late = clear(living(ord('limbo.lesson')))
      air(late, 0, late.geo().top - 20, 6, 0)
      late.lw.flipAt = late.R.act - 7
      late.go(1, { dash: true, right: true })
      expect(late.told('move.sling')).toBe(0)
    }
  })
  it('stays out of the way when the additions are switched off', () => {
    const r = clear(living(ord('limbo.lesson'), (G) => (G.af!.lw!.moves = false)))
    air(r, 0, r.geo().top - 6, 0, -20)
    r.go(1, { down: true, dash: true })
    expect(r.told('move.bank')).toBe(0)
    expect(r.P.dash ?? r.P.fast).toBeTruthy()
  })
})

describe('places', () => {
  it('finds one free place for everything in every room', () => {
    const bad: string[] = []
    let n = 0
    for (const [i, tid] of L.campaign.entries()) {
      const r = living(0)
      r.jump(i)
      const p = planOf(r.ctx())
      const all = [p.tell, p.rare, p.meet, p.odd].filter((s) => s !== null)
      n += all.length
      for (const s of all) {
        const g = r.geo().plats[s.plat]!
        if (s.x < g.x0 + 0.5 || s.x > g.x1 - 0.5) bad.push(`${tid}: ${s.id} hangs over the edge`)
        for (const o of all) if (o !== s && o.plat === s.plat && Math.abs(o.x - s.x) < 1.7) bad.push(`${tid}: ${s.id} meets ${o.id}`)
        const near = r.geo().props.filter((q) => ['bell', 'broker', 'forge', 'exit', 'altar'].includes(q.kind) && Math.hypot(q.x - s.x, q.fy - s.fy) < 1.7)
        if (near.length) bad.push(`${tid}: ${s.id} covers ${near[0]!.kind}`)
      }
      if (tid.endsWith('.lesson')) expect(p.tell, tid).toBeTruthy()
      if (tid.endsWith('.vault')) expect(p.rare, tid).toBeTruthy()
    }
    expect(bad).toEqual([])
    expect(n).toBe(9 + 9 + 2 + 9)
  }) // prettier-ignore
})
