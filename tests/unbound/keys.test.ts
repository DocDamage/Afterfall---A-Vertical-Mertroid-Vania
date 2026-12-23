import { describe, expect, it } from 'vitest'
import { assign, defaults, GAME_BINDS, SHARED } from '../../src/app/settings.ts'
import { PAD, Sampler, type PadLike } from '../../src/input/devices.ts'
import { BIT, UNBOUND_ACTIONS } from '../../src/input/frame.ts'

const pad = (...on: number[]): PadLike => ({
  index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: on.includes(i), value: +on.includes(i) })),
}) // prettier-ignore

describe('the nine controls of the layer', () => {
  it.each(UNBOUND_ACTIONS)('%s answers its key and its two buttons, and nothing else answers with it', (a) => {
    const [key, , chord] = GAME_BINDS[a as 'heavy']
    const k = new Sampler(GAME_BINDS)
    k.keyDown(key!)
    expect(k.sample(0).pressed).toBe(BIT[a])
    const [first, second] = chord!.split('+').map((b) => (PAD as readonly string[]).indexOf(b)) as [number, number]
    const p = new Sampler(GAME_BINDS)
    p.pad(pad(first))
    p.sample(0)
    p.pad(pad(first, second))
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
    expect(assign(s, 'game', 'heavy', 0, 'Digit1', false)).toBe(true)
    const k = new Sampler(s.game)
    k.keyDown('Digit1')
    expect(k.sample(0).pressed).toBe(BIT.heavy)
  })
})
