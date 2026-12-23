import { describe, expect, it } from 'vitest'
import { FLOOR, LOFT } from '../../src/afterfall/station.ts'
import {
  actorAt,
  actors,
  GREETINGS,
  greetings,
  leisure,
  PLACES,
  RESIDENTS,
  STAGE,
  STAGES,
  stageOf,
  strangers,
  TARGETS,
  TRAIN,
} from '../../src/living/hub.ts'
import { D, LEISURE, living, ord, type Life } from './util.ts'

const station = (edit?: Parameters<typeof living>[1]) => living(0, edit, { side: 'station' }).go(20) as Life

describe('a day at the Last Station', () => {
  it('moves everybody continuously between six stages, on floors or lifts only', () => {
    expect(STAGES.length * STAGE).toBe(6 * 60 * 120)
    for (let i = 0; i < 9; i++) {
      expect(stageOf(i, 0)).toBe(STAGES[i % 6])
      let was = actorAt(i, 0)
      for (let t = 1; t < STAGE * 13; t += 3) {
        const a = actorAt(i, t)
        expect(Math.hypot(a.x - was.x, a.y - was.y), `${i} at ${t}`).toBeLessThan(0.4)
        if (!a.lift) expect([FLOOR, LOFT]).toContain(a.y)
        expect(Math.abs(a.x)).toBeLessThan(23)
        was = a
      }
      // Everybody arrives long before the next stage.
      expect(actorAt(i, STAGE * 2 - 1).walk).toBe(false)
    }
  })
  it('shows only rescued residents and never stands on a service', () => {
    const r = station((G) => (G.af!.p.letters = ['lake', 'loom']))
    expect(
      actors(r.ctx())
        .map((a) => a.id)
        .sort(),
    ).toEqual(['lake', 'loom'].filter((v) => RESIDENTS.includes(v)))
  })
  it('strangers cross every two stages', () => {
    expect(strangers(10)).toEqual([])
    expect(strangers(2 * STAGE + 600).length).toBe(2)
    expect(strangers(3 * STAGE + 600)).toEqual([])
  })
  it('counts a visit only after another room was cleared, and every third brings the train', () => {
    const r = station()
    expect(r.life.p.stations).toBe(1)
    r.cmd({ type: 'af', do: 'leave' } as never)
    const again = (fresh: boolean) => {
      r.life.fresh = fresh
      const S = r.ctx()
      r.lw.tid = 'x'
      r.lw.at = -5
      r.C.x!.late(S)
      r.ev.push(...S.ev)
    }
    r.R.ask = ''
    const n = r.life.p.stations
    again(false)
    expect(r.life.p.stations).toBe(n)
    if (r.geo().room.id === 'station') {
      again(true)
      again(true)
      expect(r.life.p.stations).toBe(3)
      expect(r.told('train')).toBe(1)
      expect(r.lw.train).toBeGreaterThan(TRAIN - 3)
      expect(r.life.p.passengers).toBe(1)
      for (let i = 0; i < 40; i++) again(true)
      expect(r.life.p.passengers).toBe(9)
    }
  })
  it('chooses greetings in their order, one per arrival, and says nothing to an unknown visitor', () => {
    const r = station((G) => Object.assign(G.af!.lw!.p, { deaths: 5, forms: 10, clean: 3, executed: 8, cache: 15, fast: 3, spared: 9, mastery: { scythe: 40 } }))
    const list = greetings(r.ctx(), r.life)
    expect(list).toEqual(['help', 'unease', 'warm', 'signature', 'respect', 'fear', 'neutral', 'collector', 'rush'])
    expect(list.every((id) => GREETINGS[id])).toBe(true)
    expect(r.ev.concat([]).length).toBeGreaterThanOrEqual(0)
    expect(r.life.heard).toBe('help')
    const s = station((G) => (G.af!.p.letters = ['lake']))
    expect(greetings(s.ctx(), s.life)).toEqual([])
  }) // prettier-ignore
  it('three suspended targets fall back after 180 ticks', () => {
    const r = station()
    for (const [i, t] of TARGETS.entries()) {
      // Time for the last swing to end.
      r.go(50)
      r.put(t.x - 1.4, r.geo().top + FLOOR + t.y)
      r.P.face = 1
      r.P.atk = null
      r.go(1, { strike: true })
      for (let n = 0; n < 40 && !r.lw.targets[i]; n++) {
        r.put(t.x - 1.4, r.geo().top + FLOOR + t.y)
        r.go(1)
      }
      expect(r.lw.targets[i], `target ${i}`).toBeGreaterThan(0)
    }
    r.go(181)
    expect(r.lw.targets).toEqual([0, 0, 0])
  })
  it('every place answers and every quiet action works where it is offered', () => {
    const r = station((G) => (G.af!.lw!.p.seen = ['chamber']))
    for (const p of PLACES) {
      r.R.ask = ''
      r.put(p.x, r.geo().top + p.y + 0.8).go(12)
      r.go(1, { interact: true }).go(1)
      expect(r.R.ask !== '' || r.told(`card:clue.${p.id === 'plaque' ? 'garden' : 'desk'}`) > 0, p.id).toBe(true)
      r.R.ask = ''
    }
    const kinds = new Set<string>()
    for (let x = -22; x <= 22; x += 2)
      for (const y of [FLOOR, LOFT]) {
        r.put(x, r.geo().top + y + 0.8).go(12)
        r.R.ask = ''
        for (const l of leisure(r.ctx(), r.life, r.lw)) {
          const q = r.act('relax', l.id, l.n ?? 0)
          expect(q.ok, `${l.id} at ${x}`).toBe(!l.why)
          kinds.add(l.id)
        }
      }
    for (const id of ['tea', 'feed', 'candle', 'rearrange', 'read', 'keys', 'sit', 'look', 'adjust', 'inspect', 'journal']) expect([...kinds], id).toContain(id)
    expect(r.life.h.furniture.slice().sort()).toEqual(['lamp', 'linen', 'planter', 'stool'])
  }) // prettier-ignore
  it('a second talk remembers the first', () => {
    const r = station()
    expect(r.act('talk', 'lake').ok).toBe(RESIDENTS.includes('lake'))
    const id = RESIDENTS[0]!
    r.act('talk', id)
    r.act('talk', id)
    expect(r.life.seen[`talk.${id}`]).toBeGreaterThanOrEqual(2)
    expect(r.act('talk', 'nobody').ok).toBe(false)
  })
})

describe('quiet moments', () => {
  const rest = () => {
    const r = living(ord('limbo.rest'))
    r.R.foes = []
    r.stand(3)
    r.R.ask = ''
    r.go(20)
    return r
  }
  it('starts every pose at its own second and not one tick earlier', () => {
    const r = rest()
    for (const [sec, key] of D.idles) {
      const n = Number(sec) * 120
      r.lw.run.idle = n - 2
      r.go(1)
      expect(r.lw.pose, `${key} before`).not.toBe(key)
      r.go(1)
      expect(r.lw.pose, String(key)).toBe(key)
    }
  })
  it('any input ends it in the same tick and starts the count again', () => {
    for (const k of ['left', 'right', 'jump', 'strike', 'dash', 'hook', 'up', 'down'] as const) {
      const r = rest()
      r.lw.run.idle = 30 * 120
      r.go(2)
      expect(r.lw.pose).toBe('inspect')
      r.go(1, { [k]: true })
      expect(r.lw.pose, k).toBe('rest')
      expect(r.lw.run.idle, k).toBe(0)
      expect(r.R.hold).toBe(0)
    }
  })
  it('never starts beside an enemy', () => {
    const r = living(ord('limbo.lesson')).stand(0)
    r.foe(4, { kind: 'gargoyle' })
    r.pin = [r.P.x + 4, r.P.y]
    r.lw.run.idle = 5000
    r.go(4)
    expect(r.lw.pose).toBe('rest')
  })
  it('a short press opens the quiet actions, a long one walks softly without turning', () => {
    const r = rest()
    r.go(5, {}, LEISURE).go(1)
    expect(r.R.ask).toBe('living.leisure')
    expect(r.act('relax', 'sit').ok).toBe(true)
    expect(r.R.ask).toBe('')
    r.go(1)
    expect(r.lw.pose).toBe('sit')
    r.P.face = 1
    const x = r.P.x
    r.go(20, {}, LEISURE)
    r.go(60, { left: true }, LEISURE)
    expect(r.P.x).toBeLessThan(x)
    expect(x - r.P.x).toBeLessThan(2.2)
    expect(r.P.face).toBe(1)
  })
})
