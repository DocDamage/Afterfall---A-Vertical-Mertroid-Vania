import { describe, expect, test } from 'vitest'
import { Guide } from '../../src/app/guide.ts'
import type { Atk } from '../../src/sim/types.ts'
import { GAME_BINDS, assisted, defaults } from '../../src/app/settings.ts'
import { rail } from '../../src/afterfall/hooks.ts'
import { achievements, journal } from '../../src/afterfall/kit/records.ts'
import { newKeep } from '../../src/afterfall/state.ts'
import { Sampler } from '../../src/input/devices.ts'
import { BIT } from '../../src/input/frame.ts'
import { applyCommand } from '../../src/meta/commands.ts'
import { newProfile } from '../../src/meta/profile.ts'
import { context } from '../../src/sim/kit.ts'
import { idle } from '../../src/input/frame.ts'
import { D, F, Lab, ring, story } from './util.ts'

const rules = (L: Lab, dmg: number, guard: number, ledge: number) =>
  expect(applyCommand(L.G, { type: 'af', do: 'rules', dmg, guard, ledge }, F).ok).toBe(true)
const stats = (L: Lab) => context(F, L.G, idle()).st

describe('assistance', () => {
  test('guard window and ledge grace grow by the chosen amount', () => {
    const L = ring('spear')
    const was = { ...stats(L) }
    rules(L, 100, 2, 12)
    expect(stats(L).parry).toBe(was.parry * 2)
    expect(stats(L).graceTicks).toBe(was.graceTicks + 12)
    rules(L, 100, 1, 0)
    expect(stats(L).parry).toBe(was.parry)
  })
  test('received damage follows the setting and never rounds down to nothing', () => {
    const taken = (dmg: number) => {
      const L = story(8)
      L.go(200, {}, 0, (r) => r.P.sup !== null)
      rules(L, dmg, 1, 0)
      const f = L.foe(0.3)
      L.go(240, {}, 0, (r) => r.a.tally.taken > 0)
      expect(f.id).toBe('probe')
      return L.a.tally.taken
    }
    const whole = taken(100)
    expect(whole).toBeGreaterThan(0)
    expect(taken(50)).toBe(Math.ceil(whole / 2))
    expect(taken(25)).toBe(Math.ceil(whole / 4))
  })
  test('a run that was helped once stays marked, and only real help marks it', () => {
    const L = ring('spear')
    expect(L.a.rules.assisted).toBe(false)
    rules(L, 100, 1, 0)
    expect(L.a.rules.assisted).toBe(false)
    rules(L, 75, 1, 0)
    rules(L, 100, 1, 0)
    expect(L.a.rules.assisted).toBe(true)
    const s = defaults()
    expect([assisted(s), assisted({ ...s, guard: 2 }), assisted({ ...s, ledge: 6 }), assisted({ ...s, rate: 85 })]).toEqual([false, true, true, true])
  }) // prettier-ignore
  test('holding the attack repeats it only when that is chosen', () => {
    const presses = (repeat: boolean) => {
      const s = new Sampler(GAME_BINDS)
      s.repeat = repeat
      s.keyDown('KeyJ')
      return Array.from({ length: 240 }, (_, i) => s.sample(i + 1)).filter((f) => f.pressed & BIT.strike).length
    }
    expect(presses(false)).toBe(1)
    expect(presses(true)).toBeGreaterThan(5)
  })
  test('stick inversion turns both axes', () => {
    const s = new Sampler(GAME_BINDS)
    Object.assign(s, { flipX: true, flipY: true, dead: 0.18 })
    s.pad({ axes: [1, 0], buttons: [] } as never)
    expect(s.sample(1).x).toBe(-127)
    s.pad({ axes: [0, -1], buttons: [] } as never)
    expect(s.sample(2).y).toBe(-127)
  })
})

describe('trial rooms', () => {
  test('a rail breaks after twenty damage, then a shoved enemy falls on the spikes and the courier never does', () => {
    const L = story(7)
    expect(F.rooms[L.room()]!.role).toBe('combat')
    const at = () => rail(L.ctx())!
    expect(at().broken).toBe(false)
    const r = at()
    Object.assign(L.P, { x: r.side * 11.4, y: r.y + 0.95, vx: 0, vy: 0, face: r.side })
    L.R.foes = []
    L.go(30)
    L.G.run!.hp = 6
    for (let i = 0; i < 12 && !at().broken; i++) L.go(6, { strike: true }).go(60)
    expect(at().broken).toBe(true)
    expect(L.said('rail.break')).toBe(1)
    // The courier can stand in the opening unharmed.
    const hp = L.R.hp
    Object.assign(L.P, { x: r.side * 13, vx: 0 })
    L.R.foes = []
    L.go(120)
    expect(L.R.hp).toBe(hp)
    const f = L.foe(0)
    Object.assign(f, { x: r.side * 12.9, px: r.side * 12.9, y: r.y + 1.2, py: r.y + 1.2, hp: 60 })
    L.a.shove[f.id] = L.R.act
    L.go(2)
    expect(L.said('spikes')).toBe(1)
    expect(L.R.foes.some((x) => x.id === 'probe' && x.hp > 0)).toBe(false)
  })
})

describe('records', () => {
  test('two practice routes for each new weapon name real techniques', () => {
    const own = F.routes.filter((r) => D.weapons.some((w) => w.id === r.weapon))
    expect(own).toHaveLength(16)
    for (const r of own) for (const s of r.steps) expect(F.moves[s], s).toBeDefined()
  })
  test('a route follows attacks in order, forgives a pause and starts over after a wrong one', () => {
    const r = F.routes.find((x) => x.weapon === 'greatsword')!
    const g = new Guide(r.name, r.steps)
    const cast = (key: string) => {
      const atk = { key } as Atk
      const end = g.see(atk)
      expect(g.see(atk), 'one attack counts once').toBe(false)
      g.see(null)
      return end
    }
    expect(r.steps).toEqual(['greatsword.launch', 'greatsword.open', 'greatsword.pogo', 'spear.open'])
    cast('greatsword.launch')
    cast('greatsword.open')
    expect(g.at).toBe(2)
    cast('greatsword.open')
    expect(g.at).toBe(0)
    cast('greatsword.launch')
    expect(cast('greatsword.launch')).toBe(false)
    expect(g.at).toBe(1)
    for (let i = 0; i < 200; i++) g.see(null)
    expect(g.at).toBe(0)
    expect(r.steps.map(cast)).toEqual([false, false, false, true])
    expect(g.done).toBe(1)
  })
  test('a real pair of attacks in the ring moves the route on', () => {
    const L = ring('greatsword', 'spear')
    const g = new Guide('x', ['greatsword.open', 'greatsword.skill'])
    L.go(4, { strike: true }, 0, (r) => (g.see(r.P.atk), false))
    expect(g.at).toBe(1)
  })
  test('the journal counts 52 items and the ten goals are granted once each', () => {
    const p = newKeep(newProfile()).p
    expect(journal(p).total).toBe(52)
    expect(achievements(p)).toEqual([])
    p.letters.push('bellspring')
    expect(achievements(p)).toEqual(['post'])
    expect(achievements(p)).toEqual([])
    Object.assign(p, {
      letters: D.branches.map((b) => b.id), unlocked: D.weapons.map((w) => w.id), forms: D.forms.map((f) => f.id), seen: D.quantum.map((q) => q.id),
      seals: D.bosses.map((b) => b.id), cosmetics: D.events.map((e) => e.id), endings: ['letter', 'chorus', 'rest'], bestStyle: 2200,
    }) // prettier-ignore
    expect(journal(p).percent).toBe(100)
    expect(achievements(p)).toHaveLength(9)
    expect(p.trophies).toHaveLength(10)
  })
  test('practice never grants a goal', () => {
    const L = ring('bells')
    L.k.p.trophies = []
    L.go(60, { strike: true })
    expect(L.k.p.trophies).toEqual([])
    expect(L.k.queue).toEqual([])
  })
})
