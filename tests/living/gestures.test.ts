import { beforeEach, describe, expect, it } from 'vitest'
import type { AfterView } from '../../src/view/after.ts'
import { LivingView, QUIET } from '../../src/view/living.ts'
import type { View } from '../../src/view/scene.ts'
import type { Boss, GameEvent } from '../../src/sim/types.ts'
import { Life, living, ord } from './util.ts'

/** The picture layer without a graphics card: it reads real states of the game, and its drawing calls go nowhere. */
const none = (): never =>
  new Proxy(() => undefined, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : none()), apply: () => undefined, set: () => true }) as never // prettier-ignore
interface Inner { gesture: { clip: string; at: number; n: number; loop: boolean } | null; motes: { tint: number; hop: boolean }[]; nums: { n: number; big: boolean; id: string }[]; glow: number; kicks: { x: number; y: number; t: number }[] } // prettier-ignore

class Watch {
  readonly s: Life
  readonly view: LivingView
  shown: string[] = []
  private sent = 0
  constructor(s: Life) {
    this.s = s
    const v = { o: { calm: false }, time: 0, assets: { quality: 'medium', get: () => null }, fx: { spawn() {} }, jolt() {}, kit() {}, onView: () => true } // prettier-ignore
    this.view = new LivingView(v as unknown as View, { packs: none(), pop() {} } as unknown as AfterView)
    this.view.o = { ...QUIET, idle: true }
    this.look()
    this.i.gesture = null
    this.shown = []
  }
  get i() {
    return this.view as unknown as Inner
  }
  get now() {
    return this.i.gesture?.clip ?? ''
  }
  /** A picture of a later tick, without play in between. */
  next() {
    this.s.R.act++
    this.look()
  }
  look() {
    const S = this.s.ctx()
    this.view.react(this.s.ev.slice(this.sent), S)
    this.sent = this.s.ev.length
    this.view.frame(S)
    if (this.now && this.now !== this.shown.at(-1)) this.shown.push(this.now)
  }
  /** Plays with one picture for every tick. */
  go(n: number, k = {}, each?: () => void) {
    for (let i = 0; i < n && this.s.G.run; i++) {
      each?.()
      this.s.go(1, k)
      this.look()
    }
    return this
  }
}
const at = (tid: string, x = 0) => new Watch(living(ord(tid)).stand(x, 0))
let w: Watch
beforeEach(() => {
  w = undefined as never
})

describe('thirteen reactions of the body', () => {
  it('faces an enemy that lifts its weapon, for 24 ticks', () => {
    w = at('limbo.lesson')
    const f = w.s.foe(3)
    Object.assign(f, { mode: 'tell', t: 40 })
    w.next()
    expect(w.now).toBe('threat')
    expect(w.i.gesture!.n).toBe(24)
    // Beyond seven units nobody looks up.
    w = at('limbo.lesson')
    Object.assign(w.s.foe(8), { mode: 'tell', t: 40 })
    w.next()
    expect(w.now).toBe('')
  })
  it('stretches a hand toward a near wall in a fall', () => {
    w = at('limbo.lesson')
    w.s.put(w.s.ctx().half - 0.6, w.s.P.y + 6)
    Object.assign(w.s.P, { sup: null, vy: -8, wall: 0 })
    w.next()
    expect(w.now).toBe('reach')
  })
  it('stumbles after a drop of more than 18 units', () => {
    w = at('limbo.lesson')
    const land = (n: number): GameEvent => ({ kind: 'land', id: '', x: w.s.P.x, y: w.s.P.y, n, seq: 1 }) as unknown as GameEvent
    const S = w.s.ctx()
    w.s.lw.drop = 12
    w.view.react([land(30)], S)
    expect(w.now).toBe('')
    w.s.lw.drop = 19
    w.view.react([land(30)], S)
    expect(w.i.gesture).toMatchObject({ clip: 'stumble', n: 54 })
  }) // prettier-ignore
  it('wipes the blade once a fight is over', () => {
    w = at('limbo.lesson')
    w.s.R.foes = []
    w.s.ctx().room.lock = 2
    w.i.kicks.push({ x: 0, y: 0, t: w.s.R.act })
    w.go(80)
    expect(w.shown).not.toContain('wipe')
    w.go(40)
    expect(w.shown).toContain('wipe')
  })
  it('shades the eyes when it gets much brighter', () => {
    w = at('limbo.lesson')
    w.i.glow = 0.6
    w.look()
    w.go(2)
    expect(w.shown).toContain('shade')
  })
  it('breathes out white in the cold, once in 1,440 ticks', () => {
    w = at('treachery.lesson')
    w.s.R.act = 1438
    w.go(6)
    expect(w.shown).toContain('cold')
    w.go(100)
    w.shown = []
    w.go(1200)
    expect(w.shown).not.toContain('cold')
  })
  it('leans into a gust and stops with it', () => {
    w = at('lust.trial')
    w.s.R.foes = []
    w.s.stand(3, 1)
    w.s.ctx().room.t = 486 * 2 + 295
    w.next()
    expect(w.now).toBe('wind')
    w.s.ctx().room.t = 486 * 3 + 10
    w.next()
    expect(w.now).toBe('')
  }) // prettier-ignore
  it('looks into the pouch after a purchase in Greed only', () => {
    for (const [tid, clip] of [['greed.lesson', 'pockets'], ['lust.lesson', '']] as const) {
      w = at(tid)
      w.s.R.foes = []
      w.view.react([{ kind: 'purchase', id: 'x', x: 0, y: 0, n: 1, seq: 1 } as unknown as GameEvent], w.s.ctx())
      w.go(2)
      expect(w.now === 'pockets' ? 'pockets' : '').toBe(clip)
    }
  }) // prettier-ignore
  it('meets a reflection in Fraud', () => {
    w = at('fraud.lesson')
    w.go(80, {}, () => (w.s.R.foes = []))
    expect(w.shown).toContain('reflection')
    expect(w.i.gesture!.loop).toBe(true)
  })
  it('breathes hard at one point of health and stops after healing', () => {
    w = at('limbo.lesson')
    w.s.R.hp = 1
    w.go(2, {}, () => (w.s.R.foes = []))
    expect(w.now).toBe('breath')
    w.s.R.hp = 3
    w.go(2, {}, () => (w.s.R.foes = []))
    expect(w.now).not.toBe('breath')
  })
  it('looks down at an edge after 48 still ticks and is never pushed', () => {
    w = at('limbo.lesson')
    const q = w.s.geo().plats[0]!
    w.s.stand(q.x1 - 0.4, 0)
    w.look()
    const x = w.s.P.x
    w.go(40, {}, () => (w.s.R.foes = []))
    expect(w.shown).not.toContain('brink')
    w.go(20, {}, () => (w.s.R.foes = []))
    expect(w.now).toBe('brink')
    expect(w.s.P.x).toBe(x)
  })
  it('reaches for a firefly after 90 still ticks', () => {
    for (const o of [1, 2, 3, 11, 12, 13, 31, 32, 33]) {
      const s = living(o)
      s.R.foes = []
      const spots = s.geo().plats.flatMap((p, i) => [0.2, 0.5, 0.8].map((k) => [i, p.x0 + (p.x1 - p.x0) * k] as const))
      for (const [i, x] of spots) {
        s.stand(x, i)
        s.lw.still = 0
        const probe = new Watch(s)
        if (!probe.view.insect(s.ctx())) continue
        w = probe
        w.go(130, {}, () => (w.s.R.foes = []))
        if (!w.shown.includes('firefly')) continue
        const fly = w.view.insect(w.s.ctx())!
        expect(Math.hypot(fly.x - x, fly.y - w.s.P.y)).toBeLessThan(2)
        return
      }
    }
    throw new Error('No firefly was near enough in nine rooms')
  }) // prettier-ignore
  it('stands in awe only while a great guardian introduces itself', () => {
    w = at('limbo.boss')
    const S = w.s.ctx()
    S.R.boss = { mode: 'intro', size: 4, x: 5, y: w.s.P.y, t: 100 } as unknown as Boss
    w.i.gesture = null
    w.s.R.act++
    w.look()
    expect(w.now).toBe('awe')
    S.R.boss.mode = 'idle' as never
    w.s.R.act++
    w.look()
    expect(w.now).toBe('')
  })
  it('waits 360 ticks before the same reaction returns', () => {
    w = at('limbo.lesson')
    const lift = () => {
      Object.assign(w.s.foe(3), { mode: 'tell', t: 40 })
      w.s.R.act++
      w.look()
      const seen = w.now
      w.s.R.foes = []
      w.i.gesture = null
      w.s.R.act++
      w.look()
      return seen
    }
    expect(lift()).toBe('threat')
    expect(lift()).toBe('')
    w.s.R.act += 340
    expect(lift()).toBe('')
    w.s.R.act += 30
    expect(lift()).toBe('threat')
  })
})

describe('numbers and small pieces of a hit', () => {
  const hit = (n: number, id = ''): GameEvent => ({ kind: 'hit', id, x: 1.4, y: 0, n, seq: 3 }) as unknown as GameEvent
  const struck = (numbers: 'off' | 'crit' | 'all', n: number) => {
    w = at('limbo.lesson')
    w.view.o = { ...w.view.o, numbers }
    const f = w.s.foe(1.4)
    w.view.react([{ ...hit(n), x: f.x, y: f.y }], w.s.ctx())
    return w.i.nums
  }
  it('shows damage as chosen and adds blows that come together', () => {
    expect(struck('off', 5)).toHaveLength(0)
    expect(struck('all', 5)).toMatchObject([{ n: 5, big: false }])
    expect(struck('crit', 5)).toHaveLength(0)
    expect(struck('crit', 500)).toMatchObject([{ n: 500, big: true }])
    const list = struck('all', 5)
    const f = w.s.R.foes[0]!
    w.view.react([{ ...hit(7), x: f.x, y: f.y }], w.s.ctx())
    expect(list).toMatchObject([{ n: 12 }])
    for (let i = 0; i < 40; i++) {
      w.s.R.act += 10
      w.view.react([{ ...hit(1), x: f.x, y: f.y }], w.s.ctx())
    }
    expect(w.i.nums.length).toBeLessThanOrEqual(24)
    w.view.step(0.7)
    expect(w.i.nums).toHaveLength(0)
  })
  it('throws six sparks off a parry that bounce once, and splinters off a hard landing on ice', () => {
    w = at('limbo.lesson')
    w.view.react([{ kind: 'parry', id: '', x: w.s.P.x, y: w.s.P.y, n: 0, seq: 1 } as unknown as GameEvent], w.s.ctx())
    expect(w.i.motes.filter((m) => m.hop)).toHaveLength(6)
    for (let i = 0; i < 50; i++) w.view.step(1 / 60)
    expect(w.i.motes).toHaveLength(6)
    expect(w.i.motes.filter((m) => m.hop)).toHaveLength(0)
    w = at('treachery.lesson')
    w.view.react([{ kind: 'land', id: '', x: w.s.P.x, y: w.s.P.y, n: 20, seq: 1 } as unknown as GameEvent], w.s.ctx())
    expect(w.i.motes.filter((m) => m.hop)).toHaveLength(6)
  })
}) // prettier-ignore
