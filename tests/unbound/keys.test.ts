import { describe, expect, it } from 'vitest'
import { assign, defaults, GAME_BINDS, mendSettings, SHARED } from '../../src/app/settings.ts'
import { PAD, Sampler, type PadLike } from '../../src/input/devices.ts'
import { BIT, UNBOUND_ACTIONS } from '../../src/input/frame.ts'

const pad = (...on: number[]): PadLike => ({
  index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: on.includes(i), value: +on.includes(i) })),
}) // prettier-ignore

describe('the nine controls of the layer', () => {
  it.each(UNBOUND_ACTIONS)('%s answers its key and its controller binding, and nothing else answers with it', (a) => {
    const [key, , chord] = GAME_BINDS[a as 'heavy']
    const k = new Sampler(GAME_BINDS)
    k.keyDown(key!)
    expect(k.sample(0).pressed).toBe(BIT[a])
    const buttons = chord!.split('+').map((b) => (PAD as readonly string[]).indexOf(b))
    const p = new Sampler(GAME_BINDS)
    p.pad(pad(...buttons.slice(0, -1)))
    p.sample(0)
    p.pad(pad(...buttons))
    const f = p.sample(1)
    expect(f.pressed & BIT[a]).toBeTruthy()
    for (const [other, bit] of Object.entries(BIT)) if (other !== a && other !== 'map') expect(f.held & bit, other).toBe(0)
  }) // prettier-ignore
  it('shares no key and no button with another action', () => {
    const seen = new Map<string, string>()
    for (const [a, codes] of Object.entries(GAME_BINDS))
      for (const c of codes.filter(Boolean)) {
        if (seen.has(c)) expect(SHARED.includes(a) && SHARED.includes(seen.get(c)!), `${c}: ${a}, ${seen.get(c)}`).toBe(true)
        seen.set(c, a)
      }
  }) // prettier-ignore
  it('can be moved to a free key, and never silently takes one that is in use', () => {
    const s = defaults()
    expect(assign(s, 'game', 'heavy', 0, 'KeyJ', false)).toBe(false)
    expect(assign(s, 'game', 'heavy', 0, 'Digit7', false)).toBe(true)
    const k = new Sampler(s.game)
    k.keyDown('Digit7')
    expect(k.sample(0).pressed).toBe(BIT.heavy)
  })
})

describe('default controller', () => {
  it('backsteps on B, maps on View and distinguishes stick aim from D-pad interaction', () => {
    const sample = new Sampler(GAME_BINDS)
    for (const [key, button] of Object.entries({
      jump: 'A',
      strike: 'X',
      heavy: 'Y',
      parry: 'LT',
      dash: 'RT',
      hook: 'RB',
      interact: 'DUp',
      stride: 'B',
      map: 'View',
    }))
      expect(GAME_BINDS[key as 'jump'][2]).toBe(button)
    expect(sample.means('View')).toBe(BIT.map)
    expect(sample.means('B')).toBe(BIT.stride)
    expect(sample.means('DUp')).toBe(BIT.up | BIT.interact | BIT.execute)
    sample.pad({ ...pad(), axes: [0, -1] })
    expect(sample.sample(0).pressed).toBe(BIT.up)
    sample.pad(pad(4, 12))
    expect(sample.sample(1).pressed).toBe(BIT.near)
    sample.pad(pad())
    sample.sample(2)
    const flick = (n: number) => sample.pad({ ...pad(), axes: [0, 0, 0, n] })
    expect(flick(0.33)).toEqual([])
    expect(flick(1)).toEqual(['RDown'])
    expect(sample.means('RDown')).toBe(BIT.loadout)
    expect(sample.sample(0).pressed).toBe(0)
    expect(flick(0.6)).toEqual([])
    expect(flick(1)).toEqual([])
    flick(0)
    expect(flick(0.9)).toEqual(['RDown'])
    expect(sample.pad({ ...pad(), axes: [0, 0, 1, 0] })).toEqual([])
    flick(0)
    expect(sample.pad({ ...pad(), axes: [0, 0, 0.9, 0.86] })).toEqual([])
    expect(sample.pad({ ...pad(), axes: [0, 0, 1, 0] })).toEqual(['RSide'])
    expect(flick(1)).toEqual([])
  })

  it('never starts a heavy, art or normal attack on releasing a chord', () => {
    const s = new Sampler(GAME_BINDS)
    s.pad(pad(4, 5))
    s.sample(0)
    s.pad(pad(4, 5, 2))
    expect(s.sample(1).pressed).toBe(BIT.strike)
    s.pad(pad(4, 2))
    expect(s.sample(2).pressed).toBe(0)
    s.pad(pad(2))
    expect(s.sample(3).pressed).toBe(0)
    s.pad(pad())
    expect(s.sample(4).held).toBe(0)
  })

  it('upgrades the old factory pad while leaving keyboard and custom pad choices intact', () => {
    const game = defaults().game
    game.strike[0] = 'KeyZ'
    game.strike[3] = ''
    const before = {
      map: 'LB',
      stride: 'LB+LS',
      cycle: 'LB+RB',
      heavy: 'LB+X',
      interact: 'Y',
      execute: 'Y',
      ability: 'B',
      super: 'LT',
      loadout: 'View',
      parry: 'LB+B',
      art: 'LB+RS',
      finish: 'LB+Y',
      leisure: 'LB+View',
    }
    for (const [action, button] of Object.entries(before)) game[action as keyof typeof before][2] = button
    const upgraded = mendSettings({ game }).game
    expect(upgraded.strike[0]).toBe('KeyZ')
    expect(upgraded.heavy[2]).toBe('Y')
    expect(upgraded.loadout[2]).toBe('RDown')
    game.heavy[2] = 'RB+LT'
    expect(mendSettings({ game }).game).toEqual(game)
  })
})
