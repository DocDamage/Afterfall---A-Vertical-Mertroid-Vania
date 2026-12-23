import { describe, expect, it } from 'vitest'
import { foeKey, isLiar } from '../../src/living/foes.ts'
import { spawnFoe } from '../../src/sim/foes.ts'
import type { Foe } from '../../src/sim/types.ts'
import { living, ord, type Life } from './util.ts'

/** Lone enemies on the shelf of the courier, with real ids so that they belong to the room. */
function put(r: Life, list: { kind: string; dx: number; o?: Partial<Foe> }[]) {
  const S = r.ctx()
  const g = S.geo.plats[0]!
  r.R.foes = list.map(({ kind, dx, o }, i) => {
    const f = spawnFoe(S, { kind, x: r.P.x + dx, sy: g.y, ord: r.R.ord, tag: 'optional', seq: 60 + i } as never)
    Object.assign(f, { x0: g.x0, x1: g.x1, mode: 'move', t: 0, seen: 0, ...o })
    f.px = f.x
    f.py = f.y
    return f
  })
  r.lw.minds = {}
  return r.R.foes
} // prettier-ignore
const mind = (r: Life, i = 0) => r.lw.minds[r.R.foes[i]?.id ?? '']?.as
const start = (tid = 'limbo.lesson') => living(ord(tid)).stand(0)
/** Keeps the courier whole while a rule is watched. */
const safe = (r: Life, n: number, until?: (r: Life) => boolean) => {
  for (let i = 0; i < n; i++) {
    r.R.hp = 6
    r.P.inv = 60
    r.go(1)
    if (until?.(r)) return true
  }
  return !until
}
/** First sequence number whose enemy is, or is not, a liar. */
function honest(r: Life, kind: string, want: boolean) {
  for (let seq = 60; seq < 200; seq++) {
    const f = { ord: r.R.ord, seq, kind, tag: 'optional' } as Foe
    if (isLiar(r.ctx(), f) === want) return seq
  }
  throw Error('none')
}

describe('foe decisions', () => {
  it('a lone wounded enemy offers surrender, and sparing it pays nothing but opens the room', () => {
    const r = start()
    const seq = honest(r, 'gargoyle', false)
    const [f] = put(r, [{ kind: 'gargoyle', dx: 2, o: { seq, hp: 7, max: 40 } }])
    expect(safe(r, 40, (q) => mind(q) === 'yield')).toBe(true)
    const kills = r.life.p.kills
    const pouch = r.R.pouch
    expect(r.lw.run.eligible).toEqual([foeKey(r.ctx(), f!)])
    r.R.hp = 6
    r.stand(r.P.x)
    r.go(1, { interact: true })
    expect(r.told(`spare:${foeKey(r.ctx(), f!)}`)).toBe(1)
    expect(r.life.p.spared).toBe(1)
    safe(r, 300)
    expect(r.R.foes.some((x) => x.id === f!.id)).toBe(false)
    expect(r.life.p.kills).toBe(kills)
    expect(r.R.pouch).toBe(pouch)
  })
  it('nobody yields in company or above a fifth of its strength', () => {
    const r = start()
    put(r, [
      { kind: 'gargoyle', dx: 3, o: { hp: 7 } },
      { kind: 'gargoyle', dx: -4 },
    ])
    safe(r, 40)
    expect(mind(r)).not.toBe('yield')
    put(r, [{ kind: 'gargoyle', dx: 3, o: { hp: 9 } }])
    safe(r, 40)
    expect(mind(r)).toBeUndefined()
  })
  it('a weak enemy runs for 240 ticks before it offers', () => {
    const r = start()
    put(r, [{ kind: 'imp', dx: 2, o: { hp: 4 } }])
    expect(safe(r, 30, (q) => mind(q) === 'flee')).toBe(true)
    let n = 0
    safe(r, 300, (q) => (n++, mind(q) === 'yield'))
    expect(n).toBeGreaterThan(200)
    expect(n).toBeLessThan(250)
  })
  it('a liar shows its flag for 90 ticks or more, warns, swipes once and never earns credit', () => {
    const r = start()
    const seq = honest(r, 'gargoyle', true)
    put(r, [{ kind: 'gargoyle', dx: 2, o: { seq, hp: 7 } }])
    expect(safe(r, 40, (q) => mind(q) === 'feint')).toBe(true)
    let n = 0
    safe(r, 260, (q) => (n++, q.ev.some((e) => e.id.startsWith('living.mind.swipe'))))
    expect(n).toBeGreaterThanOrEqual(89)
    r.P.inv = 0
    r.R.hp = 6
    let hit = 0
    for (let i = 0; i < 80; i++) {
      r.go(1)
      if (r.has('hurt').length && !hit) hit = i
    }
    expect(hit).toBeGreaterThanOrEqual(50)
    expect(r.has('hurt').length).toBe(1)
    expect(r.lw.run.eligible).toEqual([])
  })
  it('an execution makes weak witnesses within eight units hesitate for 72 ticks', () => {
    const r = start()
    put(r, [
      { kind: 'imp', dx: 5 },
      { kind: 'gargoyle', dx: -5 },
    ])
    const S = r.ctx()
    S.ev.push({ kind: 'af', id: 'execute.strike', x: r.P.x, y: r.P.y, n: 0, seq: 1e6, runId: r.R.id, tick: 0 } as never)
    r.C.x!.late(S)
    expect(mind(r, 0)).toBe('hesitate')
    expect(mind(r, 1)).toBeUndefined()
    let n = 0
    safe(r, 200, (q) => (n++, mind(q, 0) !== 'hesitate'))
    expect(n).toBeGreaterThanOrEqual(70)
    expect(n).toBeLessThanOrEqual(74)
  })
  it('two hits from above send an archer to another shelf', () => {
    const r = start()
    const [f] = put(r, [{ kind: 'wisp', dx: 3 }])
    r.lw.above[f!.id] = [r.R.act, r.R.act]
    const at = [f!.x, f!.y]
    expect(safe(r, 30, (q) => mind(q) === 'relocate')).toBe(true)
    safe(r, 400, (q) => mind(q) !== 'relocate')
    const g = r.R.foes.find((x) => x.id === f!.id)!
    expect(Math.hypot(g.x - at[0]!, g.y - at[1]!)).toBeGreaterThanOrEqual(3)
  })
  it('a shield steps between a wounded friend and the courier', () => {
    const r = start()
    put(r, [
      { kind: 'sentinel', dx: 6 },
      { kind: 'gargoyle', dx: 4, o: { hp: 10, mode: 'stagger', t: 400 } },
    ])
    expect(safe(r, 40, (q) => mind(q) === 'protect')).toBe(true)
    safe(r, 100)
    const [s, w] = r.R.foes
    expect(s!.x).toBeLessThan(w!.x)
    expect(s!.face).toBe(-1)
  })
  it('a predator looks for the last noise and gives up after 360 ticks', () => {
    const r = start('limbo.lesson')
    const [f] = put(r, [{ kind: 'leech', dx: 7.5 }])
    r.lw.noise = { x: r.P.x, y: r.P.y, t: r.R.act, r: 8 }
    expect(safe(r, 24, (q) => mind(q) === 'investigate')).toBe(true)
    const x = f!.x
    safe(r, 60)
    expect(f!.x).toBeLessThan(x)
    r.put(0, r.geo().plats[3]!.y + 0.8)
    safe(r, 400, (q) => mind(q) !== 'investigate')
    expect(mind(r)).not.toBe('investigate')
  })
  it('a sleeping guard wakes from a landing nearby and not from soft steps', () => {
    const r = start()
    const [f] = put(r, [{ kind: 'sentinel', dx: 5, o: { mode: 'idle' } }])
    r.lw.minds[f!.id] = { as: 'sleep', t: 0, n: 1e9, x: 0, y: 0, k: '' }
    for (let i = 0; i < 120; i++) r.go(1, {}, 262144 | (i % 2 ? 2 : 2))
    expect(mind(r)).toBe('sleep')
    r.go(1, { jump: true }).go(120)
    expect(mind(r)).not.toBe('sleep')
  })
  it('three equal openers raise a guard that a different attack breaks', () => {
    const r = start()
    const [f] = put(r, [{ kind: 'duelist', dx: 2 }])
    r.lw.opener = { key: 'scythe.open', n: 3 }
    r.lw.above['opener'] = [r.R.act]
    expect(safe(r, 24, (q) => mind(q) === 'counter')).toBe(true)
    const S = r.ctx()
    expect(S.C.x!.blocks!(S, f!, S.C.moves['scythe.open']!)).toBe(true)
    expect(r.lw.minds[f!.id]!.x).toBe(-99)
    expect(S.C.x!.blocks!(S, f!, S.C.moves['scythe.up'] ?? S.C.moves['scythe.finish']!)).toBe(false)
    expect(mind(r)).toBeUndefined()
  })
  it('two rivals trade one blow that never kills', () => {
    const r = start()
    const [a, b] = put(r, [
      { kind: 'duelist', dx: 5 },
      { kind: 'duelist', dx: 7, o: { hp: 3 } },
    ])
    expect(safe(r, 24, (q) => mind(q, 0) === 'duel' || mind(q, 1) === 'duel')).toBe(true)
    safe(r, 90)
    expect(Math.min(a!.hp, b!.hp)).toBeGreaterThanOrEqual(1)
    expect(r.lw.dueled.length).toBe(2)
    expect(r.life.p.kills).toBe(0)
  })
  it('the forest always holds one sincere offer', () => {
    const r = living(ord('violence.trial'))
    const g = r.geo().gate!
    r.put(0, g.y + 0.8)
    r.settle()
    let seen = false
    for (let i = 0; i < 4000 && !seen; i++) {
      r.R.hp = 6
      r.P.inv = 60
      const live = r.R.foes.filter((f) => f.tag === 'required' && f.hp > 0)
      if (live.length > 1) for (const f of live.slice(1)) f.hp = 0
      r.go(1)
      r.R.foes = r.R.foes.filter((f) => f.hp > 0)
      seen = r.lw.run.eligible.length > 0
    }
    expect(seen).toBe(true)
  })
  it('mercy leaves one optional enemy neutral until it is struck', () => {
    const r = living(ord('limbo.lesson'), (G) => (G.af!.lw!.p.spared = 6))
    r.stand(0)
    put(r, [
      { kind: 'gargoyle', dx: 4 },
      { kind: 'gargoyle', dx: -4 },
    ])
    safe(r, 24)
    const calm = r.R.foes.filter((f) => r.lw.minds[f.id]?.as === 'neutral')
    expect(calm.length).toBe(1)
    const x = calm[0]!.x
    safe(r, 120)
    expect(calm[0]!.x).toBe(x)
    const S = r.ctx()
    S.C.x!.struck(S, calm[0]!, S.C.moves['scythe.open']!, true)
    expect(r.lw.minds[calm[0]!.id]).toBeUndefined()
    safe(r, 60)
    expect(r.lw.minds[calm[0]!.id]?.as).not.toBe('neutral')
  })
})
