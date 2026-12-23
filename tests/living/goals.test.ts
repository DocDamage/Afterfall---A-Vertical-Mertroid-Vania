import { describe, expect, it } from 'vitest'
import { harmHidden } from '../../src/afterfall/bosses.ts'
import { sideId } from '../../src/afterfall/pocket.ts'
import { doorX, FOOT } from '../../src/living/bosses.ts'
import { bellList, bellKey, lessonBell, LADDER } from '../../src/living/terrain.ts'
import type { GameEvent } from '../../src/sim/types.ts'
import { frameFrom } from '../../src/input/frame.ts'
import { step } from '../../src/sim/step.ts'
import { contest, D, L, living, ord, type Life } from './util.ts'

const has = (r: Life, i: number) => r.life.p.achievements.includes(D.achievements[i]!)
/** One finished batch with a single real event, weighed the way the game does it. */
function hear(r: Life, kind: string, id: string, n = 0, before?: (r: Life) => void) {
  before?.(r)
  const S = r.ctx()
  S.ev.push({ kind, id, n, x: r.P.x, y: r.P.y, tick: r.R.tick, seq: ++r.R.seq, runId: r.R.id } as unknown as GameEvent)
  r.C.x!.flush(S)
  r.C.x!.late(S)
  r.ev.push(...S.ev)
  return r
}
/** Stands before a hidden guardian after the two approach rooms. */
function arena(id: string, edit?: Parameters<typeof living>[1]) {
  const r = living(0, edit, { side: 'station' })
  r.R.ask = 'af.hidden'
  expect(r.cmd({ type: 'af', do: 'arena', id } as never).ok, id).toBe(true)
  return r
}
/** Walks through both approach rooms on foot. */
function walkIn(r: Life, id: string) {
  for (let n = 0; n < 2 && sideId(r.ctx()).startsWith('approach.'); n++) {
    const door = doorX(r.life, sideId(r.ctx()))
    r.go(900, { right: true }, 0, (q) => q.P.sup !== null && Math.abs(q.P.x - door) < 1.2)
    r.go(1).go(1, { interact: true }).go(3)
  }
  expect(sideId(r.ctx())).toBe(`hidden.${id}`)
  return r
}
/** Ends the fight with an ordinary blow after the introduction. */
function beat(r: Life, hp = 6) {
  for (let i = 0; i < 900 && r.R.boss?.mode === 'intro'; i++) r.go(1)
  r.R.shots = []
  r.R.hp = hp
  r.lw.run.hurt = 0
  r.R.boss!.hp = 5
  const S = r.ctx()
  r.lw.hpWas = r.R.hp
  harmHidden(S, 25, r.R.boss!.x, r.R.boss!.y)
  r.C.x!.flush(S)
  r.C.x!.late(S)
  r.ev.push(...S.ev)
  return r
}

describe('fifteen achievements, one step before, at and after', () => {
  it('01 Gravity Is a Suggestion: 7200 airborne ticks', () => {
    const r = living(ord('limbo.lesson'))
    r.R.foes = []
    r.lw.run.air = 7198
    const fly = () => {
      r.put(0, r.geo().top - 20)
      r.go(1)
    }
    fly()
    expect(has(r, 0)).toBe(false)
    fly()
    expect(has(r, 0)).toBe(true)
    fly()
    expect(r.life.p.achievements.filter((v) => v === D.achievements[0]).length).toBe(1)
    expect(r.told('trophy')).toBe(1)
    expect(r.life.queue).toEqual(['living.01'])
    r.stand(0)
    expect(r.lw.run.air).toBe(0)
  })
  it('02 Return to Sender: only a shot of its own sender counts', () => {
    const r = living(ord('limbo.lesson'))
    const f = r.foe(6, { hp: 1, max: 40 })
    r.pin = [f.x, f.y]
    r.R.af!.bolts.push({
      id: 'b1',
      kind: 'reflect',
      x: f.x,
      y: f.y,
      vx: 0,
      vy: 0,
      t: 0,
      n: 60,
      dmg: 20,
      hits: [],
      k: '',
    } as never)
    r.lw.owns['b1'] = 'someone'
    r.go(4)
    expect(has(r, 1)).toBe(false)
    hear(r, 'af', 'living.reflectKill:probe')
    expect(has(r, 1)).toBe(true)
  })
  it('03 Occupational Hazard: the counterweight ends the Cathedral', () => {
    const r = walkIn(arena('cathedral'), 'cathedral')
    for (let i = 0; i < 900 && r.R.boss?.mode === 'intro'; i++) r.go(1)
    expect(r.lw.weight).toBeTruthy()
    const pull = (r: Life) => {
      const S = r.ctx()
      S.ev.push({
        kind: 'hook',
        id: 'weight',
        n: 0,
        x: 4,
        y: 0,
        tick: r.R.tick,
        seq: ++r.R.seq,
        runId: r.R.id,
      } as never)
      r.C.x!.mid(S, [])
      r.ev.push(...S.ev)
    }
    pull(r)
    expect(r.lw.weight!.pulls).toBe(1)
    pull(r)
    expect(r.lw.weight!.pulls).toBe(2)
    const still = (n: number) => {
      for (let i = 0; i < n; i++) {
        const b = r.R.boss!
        b.x = b.px = 4
        b.hp = 20
        r.R.hp = 6
        r.P.inv = 60
        r.P.x = -10
        r.go(1)
      }
    }
    still(89)
    expect(r.lw.weight!.hit).toBe(false)
    expect(has(r, 2)).toBe(false)
    still(1)
    expect(r.lw.weight!.hit).toBe(true)
    expect(r.R.boss!.mode).toBe('dead')
    expect(has(r, 2)).toBe(true)
  })
  it('04 The Floor Is Optional: a whole shaft without a landing', () => {
    for (const land of [true, false]) {
      const r = living(ord('limbo.lesson'))
      r.R.foes = []
      r.lw.t = 100
      r.lw.run.landed = false
      if (land) hear(r, 'land', 'stone', 12, (q) => (q.P.sup = q.geo().plats.at(-1)!.key))
      r.jump(ord('limbo.lesson') + 1)
      expect(has(r, 3), `landed ${land}`).toBe(!land)
    }
  })
  it('05 Just One More Delivery: the tenth loop of one run', () => {
    const r = living(0, undefined, { mode: 'quantum' })
    hear(r, 'af', 'living.loop', 9)
    expect(has(r, 4)).toBe(false)
    hear(r, 'af', 'living.loop', 10)
    expect(has(r, 4)).toBe(true)
  })
  it('06 Professional Courtesy: the First Courier without a wound', () => {
    const r = beat(walkIn(arena('courier'), 'courier'))
    expect(has(r, 5)).toBe(true)
    expect(r.life.p.clean).toBe(1)
    const s = walkIn(arena('courier'), 'courier')
    for (let i = 0; i < 900 && s.R.boss?.mode === 'intro'; i++) s.go(1)
    hear(s, 'hurt', 'x', 1)
    s.R.boss!.hp = 5
    const S = s.ctx()
    harmHidden(S, 25, 0, 0)
    s.C.x!.flush(S)
    s.C.x!.late(S)
    expect(has(s, 5)).toBe(false)
  })
  it('07 A Very Patient Person: 36000 ticks beside one resident', () => {
    const r = living(0, undefined, { side: 'station' })
    const who = r.life
    r.go(20)
    r.lw.seat = { key: 'res:lake', x: r.P.x }
    r.lw.run.sit = 35998
    r.go(1)
    expect(who.p.achievements).toEqual([])
    r.go(1)
    expect(has(r, 6)).toBe(true)
    r.go(2, { right: true })
    expect(r.lw.seat).toBeNull()
    expect(r.lw.run.sit).toBe(0)
  })
  it('08 Against All Odds: exactly one health before the healing', () => {
    expect(has(beat(walkIn(arena('courier'), 'courier'), 2), 7)).toBe(false)
    expect(has(beat(walkIn(arena('courier'), 'courier'), 1), 7)).toBe(true)
  })
  it('10 Technically Still Alive: three falls to one health with a recovery between them', () => {
    const r = living(ord('limbo.lesson'))
    r.R.foes = []
    r.stand(0)
    const dip = () => {
      r.R.hp = 4
      r.go(2)
      r.R.hp = 1
      r.go(2)
    }
    dip()
    dip()
    expect(has(r, 9)).toBe(false)
    r.go(5)
    expect(has(r, 9)).toBe(false)
    dip()
    expect(has(r, 9)).toBe(true)
  })
  it('11 You Again?: four versions in any order', () => {
    const r = living(ord('limbo.lesson'))
    for (const id of ['recursive', 'again', 'ninth']) hear(r, 'af', `living.alternate:${id}`)
    expect(has(r, 10)).toBe(false)
    hear(r, 'af', 'living.alternate:courier')
    expect(has(r, 10)).toBe(true)
  })
  it('12 No Hard Feelings: every sincere offer accepted, at least one', () => {
    const r = living(ord('limbo.lesson'))
    hear(r, 'af', 'living.campaign')
    expect(has(r, 11)).toBe(false)
    hear(r, 'af', 'living.eligible:limbo.lesson/e1')
    hear(r, 'af', 'living.eligible:limbo.lesson/e2')
    hear(r, 'af', 'living.spare:limbo.lesson/e1')
    hear(r, 'af', 'living.campaign')
    expect(has(r, 11)).toBe(false)
    hear(r, 'af', 'living.spare:limbo.lesson/e2')
    hear(r, 'af', 'living.campaign')
    expect(has(r, 11)).toBe(true)
  })
  it('13 An Unreasonable Number of Bells: each bell of the campaign once', () => {
    const all = bellList(L)
    expect(new Set(all).size).toBe(all.length)
    const r = living(ord('limbo.lesson'), (G) => (G.af!.lw!.p.bells = all.filter((k) => k !== 'limbo.lesson')))
    r.R.foes = []
    const b = r.geo().props.find((p) => p.kind === 'bell')!
    r.stand(b.x, r.geo().plats.length - 1)
    r.lw.t = 60
    r.go(20)
    expect(has(r, 12)).toBe(false)
    r.go(1, { interact: true })
    r.cmd({ type: 'ring' })
    expect(r.life.p.bells).toContain(bellKey('limbo.lesson', b.i))
    expect(has(r, 12)).toBe(true)
  })
  it('14 The Long Way Home: an Ascension without a shortcut', () => {
    for (const cut of [false, true]) {
      const r = contest('ascent')
      expect(r.lw).toBeTruthy()
      if (cut) hear(r, 'af', 'living.shortcut')
      hear(r, 'af', 'living.ascent')
      expect(has(r, 13)).toBe(!cut)
    }
  })
  it('15 I Have Been Here Before: the third look, not the second', () => {
    const r = living(ord('limbo.vault')).stand(0)
    r.R.foes = []
    r.R.ask = 'living.scene'
    r.act('enter', 'recursive')
    r.go(20)
    r.put(4, r.geo().plats[0]!.y + 0.8).go(20)
    const look = () => r.go(1, { interact: true }).go(12)
    look()
    look()
    expect(has(r, 14)).toBe(false)
    look()
    expect(has(r, 14)).toBe(true)
    expect(r.life.p.titles).toContain('The Last Witness')
    look()
    expect(r.R.ask).toBe('living.lens')
    expect(r.act('follow').ok).toBe(true)
    look()
    look()
    look()
    expect(r.life.p.achievements.filter((v) => v === D.achievements[14]).length).toBe(1)
  })
  it('the keys of the keyboard, the melody of ten notes and the side door', () => {
    const r = living(0, (G) => (G.af!.lw!.p.bells = LADDER.slice(0, 8).map(lessonBell)), { side: 'station' })
    r.go(20)
    expect(r.act('note', 'puzzle', 9)).toEqual({ ok: false, why: 'missing:treachery' })
    r.life.p.bells.push('treachery.lesson')
    for (const n of D.melody.slice(0, 9)) expect(r.act('note', 'puzzle', n).ok).toBe(true)
    expect(r.life.p.seen).not.toContain('chamber')
    // A wrong key keeps the longest beginning that is still right.
    r.act('note', 'puzzle', 1)
    expect(r.lw.run.beat).toEqual([1])
    r.act('note', 'puzzle', 5)
    expect(r.lw.run.beat).toEqual([1, 5])
    r.go(601)
    r.act('note', 'puzzle', 3)
    expect(r.lw.run.beat).toEqual([])
    r.act('slow', undefined, 1)
    r.act('note', 'puzzle', 1)
    r.go(900)
    for (const n of D.melody.slice(1)) r.act('note', 'puzzle', n)
    expect(r.life.p.seen).toContain('chamber')
    expect(r.told('solved')).toBe(1)
  })
})

describe('the ways to the hidden guardians', () => {
  it('two rooms the first time, one after that, and Distance grows shorter', () => {
    for (const b of D.bosses) {
      const id = String(b[0])
      const r = arena(id)
      expect(sideId(r.ctx())).toBe(`approach.${id}.0`)
      walkIn(r, id)
      expect(r.R.boss?.id).toBe(`hidden.${id}`)
      expect(r.R.boss!.x).toBe(5)
      const again = arena(id, (G) => (G.af!.lw!.seen[`approach.${id}`] = 1))
      expect(sideId(again.ctx())).toBe(`approach.${id}.1`)
    }
    const way = (n: number) => {
      const r = arena('distance', (G) =>
        Object.assign(G.af!.lw!, { seen: { 'approach.distance': 1 }, losses: { distance: n } }),
      )
      return doorX(r.life, sideId(r.ctx())) + 11
    }
    expect([0, 1, 3, 6, 9].map(way)).toEqual([16, 14, 10, 4, 4])
  })
  it('the walking bell is heard every four beats and not at the threshold', () => {
    const r = arena('cathedral')
    r.go(FOOT * 4)
    expect(r.told('footfall')).toBeGreaterThanOrEqual(3)
    const n = r.told('footfall')
    r.put(doorX(r.life, sideId(r.ctx())), r.geo().plats[0]!.y + 0.8).go(FOOT * 2)
    expect(r.told('footfall')).toBe(n)
  })
  it('the Ninth answers with the most frequent three strikes as read, counter and retrace', () => {
    const r = walkIn(arena('ninth'), 'ninth')
    r.lw.run.combos = {
      'fangs.open|fangs.up|fangs.finish': 4,
      'scythe.open|scythe.up|scythe.air': 4,
      'whip.open|whip.open|whip.open': 1,
    }
    const b = r.R.boss!
    for (let i = 0; i < 900 && b.mode === 'intro'; i++) r.go(1)
    b.hp = 400
    r.R.af!.hb!.phase = 2
    b.phase = 2
    const keys: string[] = []
    const tells: number[] = []
    let last = ''
    for (let i = 0; i < 6000 && keys.length < 3; i++) {
      r.R.hp = 6
      r.P.inv = 60
      b.hp = 400
      r.go(1)
      const h = r.R.af!.hb!
      const k = `${h.key}/${h.mode}/${r.lw.replay.length}`
      if (h.mode === 'tell' && k !== last && r.lw.replay.length > keys.length) {
        keys.push(h.key)
        tells.push(h.n)
      }
      last = k
    }
    expect(r.lw.replay).toEqual(['fangs.open', 'fangs.up', 'fangs.finish'])
    expect(keys).toEqual(['read', 'counter', 'retrace'])
    expect(Math.min(...tells)).toBeGreaterThanOrEqual(72)
  })
  it('a returned visitor keeps every ordinary rule of the hidden fight', () => {
    const r = walkIn(arena('courier'), 'courier')
    const held = 0
    for (let i = 0; i < 300; i++) step(r.G, frameFrom(r.R.tick + 1, 0, held), r.C)
    expect(r.R.af!.hb?.id).toBe('courier')
  })
})
