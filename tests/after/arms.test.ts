import { describe, expect, test } from 'vitest'
import { techniques } from '../../src/afterfall/kit/rules.ts'
import { addShot } from '../../src/sim/shots.ts'
import { moveDamage } from '../../src/sim/combat.ts'
import { ALL, D, F, Lab, MORE, ring } from './util.ts'
import type { Keys } from '../util.ts'

/** The real controls of each technique. */
const HOLD: Record<string, [Keys, Keys]> = {
  open: [{}, { strike: true }],
  launch: [{ up: true }, { up: true, strike: true }],
  pogo: [{ down: true }, { down: true, strike: true }],
  skill: [{ hook: true }, { hook: true, strike: true }],
  super: [{}, { super: true }],
}
function use(L: Lab, verb: string) {
  if (verb === 'pogo') {
    L.go(28, { jump: true })
    L.post(0, -2)
  } else if (verb === 'launch') L.post(0, 2.4)
  else L.post(1.6)
  L.R.soul = 100
  const [pre, now] = HOLD[verb]!
  L.go(2, pre)
  L.go(3, now)
}

describe('techniques', () => {
  test('all forty are registered with their supplied numbers', () => {
    expect(techniques).toHaveLength(40)
    for (const t of techniques) {
      const m = F.moves[t.key]!
      expect([m.windup, m.active, m.recovery, m.reach, m.width], t.key).toEqual([t.windup, t.active, t.recovery, t.reach, t.width])
    }
  }) // prettier-ignore
  for (const t of techniques) {
    const verb = t.key.split('.')[1]!
    test(`${t.key} starts from its control, hits once per rule and costs ${t.soul} Soul`, () => {
      const L = ring(t.weapon)
      use(L, verb)
      expect(L.P.atk?.key ?? L.has('strike').at(-1)?.id).toBe(t.key)
      expect(L.R.soul).toBeLessThanOrEqual(100 - t.soul)
      const S = L.ctx()
      const want = Math.max(1, moveDamage(S, F.moves[t.key]!, false))
      const f = L.R.foes[0]!
      L.go(260, {}, 0)
      const hits = L.has('hit').filter((e) => e.n > 0)
      if (t.key === 'thread.skill') {
        expect(L.said('tack')).toBe(1)
        return
      }
      expect(hits.length, 'no contact').toBeGreaterThan(0)
      const total = hits.reduce((n, e) => n + e.n, 0)
      if (verb === 'super') expect(total).toBe(want)
      else if (['open', 'launch', 'pogo'].includes(verb)) expect(hits[0]!.n).toBe(want)
      expect(f.hp).toBeLessThan(400)
      expect(L.P.atk).toBeNull()
    })
  }
  test('a technique without enough Soul does not begin', () => {
    const L = ring('spear')
    L.R.soul = 24
    L.go(2, { hook: true }).go(3, { hook: true, strike: true })
    expect(L.has('strike')).toHaveLength(0)
    const M = ring('spear')
    M.R.soul = 99
    M.go(3, { super: true })
    expect(M.has('strike')).toHaveLength(0)
  })
  test('skills do what their weapon promises', () => {
    const vault = ring('spear')
    use(vault, 'skill')
    vault.go(40, {}, 0, (r) => r.P.vy > 8)
    expect(vault.P.vy).toBeGreaterThan(8)
    const pull = ring('gauntlets')
    use(pull, 'skill')
    pull.pin = null
    const x = pull.R.foes[0]!
    x.x = pull.P.x + 1.9
    pull.go(60)
    expect(Math.abs(x.x - pull.P.x)).toBeLessThan(1.7)
    const bird = ring('grimoire')
    use(bird, 'skill')
    bird.pin = [bird.P.x + 5, bird.P.y]
    bird.go(160)
    expect(bird.R.foes[0]!.hp).toBeLessThan(400)
    const wave = ring('bells')
    use(wave, 'skill')
    wave.go(20, {}, 0, (r) => r.a.bolts.length > 0)
    expect(wave.a.bolts.map((b) => Math.sign(b.vx)).sort()).toEqual([-1, 1])
    const late = ring('hourglass')
    use(late, 'skill')
    late.go(140)
    expect(late.has('hit').filter((e) => e.n > 0).length).toBeGreaterThanOrEqual(2)
    const thread = ring('thread')
    thread.P.face = 1
    use(thread, 'skill')
    thread.go(60)
    expect(thread.a.tack).not.toBeNull()
  })
})

describe('swaps', () => {
  const at = (key: string) => F.moves[key]!
  for (const from of ALL)
    test(`${from} hands over to all eleven others`, () => {
      for (const to of ALL.filter((w) => w !== from)) {
        const L = ring(from, to)
        const x = L.P.x
        L.post(1.7)
        L.go(2, { strike: true })
        const key = L.P.atk!.key
        const m = at(key)
        L.go(200, {}, 0, (r) => !r.P.atk || (r.P.atk.landed && r.P.atk.t >= Math.max(m.windup + m.active, m.cancelFrom)))
        expect(L.P.atk?.landed, `${from} did not land before ${to}`).toBe(true)
        const combo = L.a.s.combo
        L.go(2, {}, MORE.swap)
        expect(L.R.weapon, `${from} to ${to}`).toBe(to)
        expect(L.a.s.primary).toBe(to)
        expect(L.a.s.reserve).toBe(from)
        expect(L.a.s.combo).toBeGreaterThanOrEqual(combo)
        expect(Math.abs(L.P.x - x)).toBeLessThan(1)
        // The new weapon answers at once.
        L.go(2)
        L.go(12, { strike: true }, 0, (r) => !!r.P.atk)
        expect(L.P.atk?.key.split('.')[0], `${from} to ${to}`).toBe(to)
        // The next change waits for the shared pause.
        const again = L.R.act
        L.go(1).go(1, {}, MORE.swap)
        expect(L.R.weapon, 'changed back too early').toBe(to)
        expect(L.R.act - again).toBeLessThan(24)
      }
    }) // prettier-ignore
  test('a missed attack cannot be cancelled into a swap', () => {
    const L = ring('greatsword', 'spear')
    L.R.foes = []
    L.go(3, { strike: true }).go(30)
    L.go(2, {}, MORE.swap)
    expect(L.R.weapon).toBe('greatsword')
  })
  test('an empty second place does nothing', () => {
    const L = ring('spear', 'spear')
    L.go(4, {}, MORE.swap)
    expect(L.R.weapon).toBe('spear')
  })
})

describe('defence and finishing', () => {
  const shot = (L: Lab, dx: number) => {
    const f = L.post(6)
    addShot(L.ctx(), { src: 'archer', art: 'bolt', form: 'ball', x: L.P.x + dx, y: L.P.y, vx: -Math.sign(dx) * 12, life: 300, dmg: 1, parry: true, from: f.id })
    return f
  } // prettier-ignore
  test('a directed guard sends a shot back and rewards it', () => {
    const L = ring('spear')
    const f = shot(L, 1.6)
    L.P.face = 1
    const charge = L.a.s.charge
    L.go(3, { dash: true, strike: true, right: true })
    L.go(30, {}, 0, (r) => r.said('parry.perfect') + r.said('parry.good') > 0)
    expect(L.said('parry.perfect') + L.said('parry.good')).toBe(1)
    expect(L.a.s.charge).toBeGreaterThan(charge)
    expect(L.R.hp).toBe(L.ctx().st.maxHp)
    L.go(120)
    expect(f.hp).toBeLessThan(400)
  })
  test('a guard that meets nothing leaves an opening', () => {
    const L = ring('spear')
    L.R.foes = []
    L.go(3, { dash: true, strike: true })
    L.go(40, {}, 0, (r) => r.said('guard.miss') > 0)
    expect(L.a.whiff).toBeGreaterThanOrEqual(23)
    L.go(2, { strike: true })
    expect(L.has('strike')).toHaveLength(0)
  })
  test('a dash through a blow in its first ticks counts as perfect', () => {
    const L = ring('spear')
    shot(L, 0.9)
    const c = L.a.s.charge
    L.go(8, { dash: true, right: true })
    expect(L.said('perfect')).toBe(1)
    expect(L.a.s.charge).toBe(Math.min(100, c + 12))
    expect(L.R.hp).toBe(L.ctx().st.maxHp)
  })
  test('execution needs a staggered enemy with little health and never touches a guardian', () => {
    const L = ring('spear')
    const f = L.foe(1.3, { hp: 60, max: 400, mode: 'stagger' as never, t: 60 })
    L.go(2, {}, MORE.execute)
    expect(L.said('execute')).toBe(1)
    L.go(40)
    expect(f.hp).toBeLessThanOrEqual(0)
    const M = ring('spear')
    M.foe(1.3, { hp: 200, max: 400, mode: 'stagger' as never, t: 60 })
    M.go(2, {}, MORE.execute)
    expect(M.said('execute')).toBe(0)
    const N = ring('spear')
    N.foe(1.3, { hp: 60, max: 400 })
    N.go(2, {}, MORE.execute)
    expect(N.said('execute')).toBe(0)
  })
  test('in the air the same control reels toward an enemy once', () => {
    const L = ring('spear')
    L.go(16, { jump: true })
    const f = L.foe(5, { y: L.P.y, py: L.P.y })
    L.go(2, {}, MORE.execute)
    expect(L.said('reel')).toBe(1)
    L.go(60, {}, 0, (r) => !r.a.reel)
    expect(Math.abs(f.x - L.P.x)).toBeLessThan(2.4)
    L.go(2).go(2, {}, MORE.execute)
    expect(L.said('reel')).toBe(1)
  })
})

describe('guardian techniques', () => {
  const learn = (id: string) => {
    const L = ring('spear')
    L.k.tech = id
    L.R.soul = 100
    return L
  }
  const cast = (L: Lab) => L.go(2, {}, MORE.ability).go(2, { strike: true }, MORE.ability)
  test('each of the eight costs 35 Soul and rests for 360 ticks', () => {
    for (const b of D.bosses) {
      const L = learn(b.id)
      L.post(4)
      if (b.id === 'courier') {
        L.R.foes = []
        L.go(40, { right: true }).go(6)
      }
      if (b.id === 'cathedral') L.go(20, { jump: true })
      if (b.id === 'archivist') L.go(3, { strike: true }).go(120)
      L.R.soul = 100
      cast(L)
      expect(L.R.soul, b.id).toBe(65)
      expect(L.a.tech.at, b.id).toBeGreaterThan(L.R.act + 350)
      const n = L.said('power.fail')
      L.go(30)
      cast(L)
      expect(L.R.soul, `${b.id} again`).toBeLessThanOrEqual(65)
      expect(L.said('power.fail'), `${b.id} refuses`).toBeGreaterThan(n)
    }
  })
  test('Moment of Rest holds enemies, not the courier', () => {
    const L = learn('god')
    const f = L.foe(5, { vx: 0 })
    cast(L)
    const x = f.x
    const me = L.P.x
    L.go(60, { left: true })
    expect(f.x).toBeCloseTo(x, 1)
    expect(L.P.x).toBeLessThan(me - 1)
  })
  test('Husk Double leaves a decoy and Bronze Drop strikes both sides', () => {
    const L = learn('unborn')
    cast(L)
    expect(L.R.decoys.length).toBe(1)
    const M = learn('cathedral')
    M.go(24, { jump: true })
    cast(M)
    M.go(200, {}, 0, (r) => r.said('tech.land') > 0)
    expect(M.a.bolts.filter((b) => b.kind === 'shock')).toHaveLength(2)
  })
})
