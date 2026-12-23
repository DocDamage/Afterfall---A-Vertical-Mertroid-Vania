import { chai, describe, expect, it } from 'vitest'
import { bosses, enemies } from '../../src/unbound/kit/content.mjs'
import { spawnFoe } from '../../src/sim/foes.ts'
import { kindOf } from '../../src/unbound/state.ts'
import { SPECIES } from '../../src/unbound/species.ts'
import { lastForm, partHealth, wearPart } from '../../src/unbound/guardians.ts'
import { arenaOf } from '../../src/unbound/modes.ts'
import { arena, free, ord, plainStart, range, ring, U, type Free } from './util.ts'

chai.config.truncateThreshold = 0
const alone = (id: number, dx = 4) => {
  const L = ring()
  // In the ring a creature only strikes when practice against living enemies is chosen.
  L.a.ch!.endless = true
  L.R.foes = []
  const f = L.creature(id, dx)
  f.hp = f.max = 1e6
  return { L, f }
}
const lastPhase = (i: number) => (U.bosses[arenaOf(i).replace('.boss', '')]?.phases.length ?? 3) - 1
const finite = (L: Free, what: string) => {
  for (const f of L.R.foes) expect([f.x, f.y, f.vx, f.vy].every(Number.isFinite), what).toBe(true)
}

describe('the bestiary', () => {
  it('has 78 ordinary creatures, 18 den keepers, 9 hunters and 9 legends', () => {
    expect(enemies).toHaveLength(114)
    expect(range(4).map((r) => SPECIES.filter((s) => s.rank === r).length)).toEqual([78, 18, 9, 9])
    expect(bosses).toHaveLength(22)
  })
  it('gives no two creatures of one chapter the same way of fighting', () => {
    for (const w of new Set(SPECIES.map((s) => s.world))) {
      const own = SPECIES.filter((s) => s.world === w && s.rank === 0).map(
        (s) => `${s.ways.join()}|${s.trait}|${s.fly}`,
      )
      expect(new Set(own).size, `chapter ${w}`).toBe(own.length)
    }
  })
})

describe.each(SPECIES.map((s) => [enemies[s.id]!.name as string, s.id] as const))('%s', (_n, id) => {
  it('warns before it strikes, reaches the courier and leaves a pause', () => {
    const { L, f } = alone(id)
    let warned = 0
    let acts = 0
    let rests = 0
    let was: string = f.mode
    for (let i = 0; i < 1500; i++) {
      L.go(1)
      L.R.hp = 8
      if (f.mode !== was) {
        if (f.mode === 'tell') warned++
        if (f.mode === 'act') {
          acts++
          expect(was, 'a blow without a warning').toBe('tell')
        }
        if (f.mode === 'recover' || f.mode === 'stagger') rests++
        was = f.mode
      }
    }
    finite(L, 'place')
    expect(warned).toBeGreaterThan(1)
    expect(acts).toBeGreaterThan(1)
    expect(rests).toBeGreaterThan(0)
  })
  it('can be beaten and pays once', () => {
    const { L, f } = alone(id, 1.4)
    f.hp = f.max = 1
    L.pin = null
    for (let i = 0; i < 900 && L.R.foes.includes(f); i++) {
      L.P.x = L.P.px = Math.max(-12, Math.min(12, f.x - 1.3))
      L.P.y = L.P.py = f.y
      L.P.vy = 0
      L.P.face = 1
      L.R.hp = 8
      L.go(1, i % 6 < 2 ? { strike: true } : {})
    }
    expect(L.R.foes.includes(f)).toBe(false)
    expect(L.ev.filter((e) => e.kind === 'kill' && e.id === kindOf(id))).toHaveLength(1)
  })
})

describe('great creatures', () => {
  it.each(SPECIES.filter((s) => s.rank > 0).map((s) => [s.id]))('%i changes once below half of its health', (id) => {
    const { L, f } = alone(id)
    L.go(60)
    expect(L.heard('foe.second')).toBe(0)
    f.hp = f.max * 0.45
    L.go(400)
    expect(L.ub.minds[f.id]!.two).toBe(true)
    expect(L.heard('foe.second')).toBe(1)
  })
})

describe('creatures in the descent', () => {
  it('meets every species of the nine circles within a few descents and keeps old enemies beside them', () => {
    const CIRCLES = ['limbo', 'lust', 'gluttony', 'greed', 'wrath', 'heresy', 'violence', 'fraud', 'treachery']
    CIRCLES.forEach((c, i) => {
      const G = plainStart()
      const seen = new Set<string>()
      for (let seed = 1; seed < 14; seed++) {
        const L = free(ord(`${c}.trial`), { G: structuredClone({ ...G, run: null }), seed })
        for (const s of [2, 3]) spawnFoe(L.ctx(), { kind: s === 2 ? 'gargoyle' : 'wisp', x: s === 2 ? 6 : -7, sy: L.ctx().geo.gate!.y, ord: L.R.ord, tag: 'required', seq: s })
        for (const f of L.R.foes) {
          seen.add(f.kind)
          // A beaten species steps back behind the ones that were not beaten yet.
          if (f.kind.startsWith('ub')) G.af!.ub!.slain[Number(f.kind.slice(2))] = 1 + (G.af!.ub!.slain[Number(f.kind.slice(2))] ?? 0)
        }
      }
      expect([...seen].filter((k) => k.startsWith('ub')).map((k) => Number(k.slice(2))).sort((x, y) => x - y), c).toEqual(range(6, i * 6))
      expect([...seen].some((k) => !k.startsWith('ub')), c).toBe(true)
    })
  }) // prettier-ignore
  it('leaves the lesson as it was', () => {
    const L = free(ord('limbo.lesson'), { G: plainStart() })
    expect(L.R.foes.every((f) => !f.kind.startsWith('ub') || f.ord !== L.R.ord)).toBe(true)
  })
})

describe.each(range(22).map((i) => [bosses[i]!.name as string, i] as const))('%s', (_n, i) => {
  it('answers with its own further attacks in the last form, always after a warning', () => {
    const L = arena(i, lastPhase(i))
    L.go(1500, {}, 0, (r) => !!r.R.boss && r.R.boss.mode !== 'intro' && r.R.boss.mode !== 'phase')
    const b = L.R.boss!
    expect(b).toBeTruthy()
    expect(lastForm(L.ctx(), b)).toBe(true)
    for (let k = 0; k < 4000 && L.heard('guard') < 3; k++) {
      L.R.hp = 8
      L.go(1)
    }
    expect(L.heard('guard')).toBeGreaterThan(2)
    expect(L.ev.some((e) => e.kind === 'af' && e.id === `ub.guard:${i}` && e.n === 1)).toBe(true)
    finite(L, 'place')
  })
  it('loses a part to repeated blows and stands open for a while', () => {
    const L = arena(i, lastPhase(i))
    L.go(1500, {}, 0, (r) => !!r.R.boss && ['tell', 'act', 'recover'].includes(r.R.boss.mode))
    const S = L.ctx()
    const n = partHealth(L.R.boss!)
    wearPart(S, L.C.moves['scythe.open']!, n + 1)
    expect(L.ub.parts!.filter((x) => x <= 0)).toHaveLength(1)
    expect(S.ev.some((e) => e.id.startsWith(`ub.part:${i}:`))).toBe(true)
  })
})
