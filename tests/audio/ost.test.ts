import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  CHASE,
  lag,
  listOf,
  moodOf,
  SCORE,
  SECRET,
  STORY,
  TALK,
  Tension,
  threat,
  type Mood,
} from '../../src/audio/ost.ts'
import { apart, TRACKS, WHEEL, type TrackId } from '../../src/audio/tracks.ts'
import { baseContent } from '../../src/content/base.ts'
import { tales } from '../../src/abyss/road/tales.ts'
import type { GameState } from '../../src/sim/types.ts'
import { story } from '../after/util.ts'

const ids = Object.keys(TRACKS) as TrackId[]
const second = 120

describe('the forty pieces', () => {
  it('all have a place in the game, and nothing asks for another one', () => {
    const used = new Set<string>([...SECRET, ...CHASE, ...Object.values(STORY).flat(), ...Object.values(TALK), ...Object.values(SCORE).flatMap((s) => [...s.calm, s.uneasy, s.fight, ...s.giants, s.boss, s.last ?? '', s.rest])]) // prettier-ignore
    used.delete('')
    expect([...used].sort()).toEqual([...ids].sort())
    expect(ids).toHaveLength(40)
  })
  it('have marks that lie inside them, in order', () => {
    for (const id of ids) {
      const t = TRACKS[id]
      expect(t.in, id).toBeLessThan(5)
      expect(t.hot, id).toBeGreaterThanOrEqual(t.in)
      expect(t.out, id).toBeGreaterThan(t.in + 60)
      expect(t.out, id).toBeLessThanOrEqual(t.sec)
      expect(t.hot, id).toBeLessThan(t.out - 5)
    }
  })
  it.runIf(existsSync('public/ost/index.json'))('are the files that lie in public', () => {
    const { files } = JSON.parse(readFileSync('public/ost/index.json', 'utf8')) as { files: string[] }
    expect(files.map((f) => f.slice(0, -4)).sort()).toEqual([...ids].sort())
  })
})

describe('the way through a circle', () => {
  it('knows every world of the shaft and every teller of a story', () => {
    for (const w of Object.keys(baseContent().worlds)) expect(SCORE, w).toHaveProperty(w)
    for (const t of tales) if (!t.id.startsWith('home.')) expect(TALK, t.id).toHaveProperty([t.id])
  })
  it('climbs through keys that share most of their notes', () => {
    for (const [w, s] of Object.entries(SCORE)) {
      // The Hidden Sanctuary has only its old score and one guardian. The lag between far keys keeps the two apart.
      if (w === 'reaper') continue
      const key = (id: string) => (id ? TRACKS[id as TrackId].key : s.key)
      expect(apart(key(s.uneasy), key(s.fight)), `${w}, uneasy to fight`).toBeLessThanOrEqual(2)
      expect(apart(key(s.fight), key(s.boss)), `${w}, fight to guardian`).toBeLessThanOrEqual(2)
      expect(Math.min(...s.calm.map((c) => apart(key(c), key(s.uneasy)))), `${w}, calm to uneasy`).toBeLessThanOrEqual(
        2,
      )
    }
  })
  it('never plays a piece for danger where all is calm', () => {
    for (const [w, s] of Object.entries(SCORE)) for (const id of [s.uneasy, s.fight, s.boss]) if (id) expect(s.calm, w).not.toContain(id)
  }) // prettier-ignore
  it('lets keys that would clash hardly overlap', () => {
    expect(lag('Em', 'Am')).toBe(0)
    expect(lag('Em', 'Dm')).toBeGreaterThan(0)
    expect(lag('Em', 'Fm')).toBeGreaterThan(0.5)
    expect(lag(null, 'Fm')).toBe(0)
    for (const a of Object.keys(WHEEL) as (keyof typeof WHEEL)[]) for (const b of Object.keys(WHEEL) as (keyof typeof WHEEL)[]) expect(apart(a, b)).toBe(apart(b, a)) // prettier-ignore
  })
})

describe('tension', () => {
  const run = (t: Tension, danger: number, seconds: number) => {
    const seen: number[] = []
    for (let i = 0; i < seconds * second; i++) if (t.step(danger) !== seen.at(-1)) seen.push(t.level)
    return seen
  }
  it('climbs one step after another while a fight grows', () => {
    const t = new Tension()
    expect(run(t, 0.9, 6)).toEqual([0, 1, 2])
  })
  it('stays quiet for a single blow', () => {
    const t = new Tension()
    run(t, 0.45, 1.5)
    expect(run(t, 0, 10)).toEqual([0])
  })
  it('grows uneasy with one enemy and never calls that a fight', () => {
    expect(run(new Tension(), 0.42, 60)).toEqual([0, 1])
  })
  it('calls two enemies at once a fight', () => {
    expect(run(new Tension(), 0.59, 10)).toEqual([0, 1, 2])
  })
  it('does not flicker between two waves, and calms down slowly', () => {
    const t = new Tension()
    run(t, 0.9, 8)
    for (let i = 0; i < 10; i++) {
      expect(run(t, 0, 4)).toEqual([2])
      expect(run(t, 0.9, 4)).toEqual([2])
    }
    expect(run(t, 0, 60)).toEqual([2, 1, 0])
  })
  it('takes at least twelve seconds for every step down', () => {
    const t = new Tension()
    run(t, 1, 8)
    let steps = 0
    let last = t.level
    let at = 0
    for (let i = 0; i < 60 * second; i++) {
      if (t.step(0) !== last) {
        if (steps++) expect(i - at).toBeGreaterThanOrEqual(12 * second)
        at = i
        last = t.level
      }
    }
    expect(steps).toBe(2)
  })
})

describe('the present moment', () => {
  const G = () => story(1).G
  const foe = (g: GameState, mode: string, dx = 3) => {
    const p = g.run!.p
    g.run!.foes.push({ hp: 5, kind: 'shade', tag: '', x: p.x + dx, y: p.y, mode } as never)
  }
  it('measures danger by those who attack nearby', () => {
    const g = G()
    g.run!.foes = []
    expect(threat(g)).toBe(0)
    foe(g, 'idle')
    expect(threat(g)).toBe(0)
    foe(g, 'tell')
    const one = threat(g)
    expect(one).toBeGreaterThan(0.3)
    foe(g, 'act')
    foe(g, 'act')
    expect(threat(g)).toBeGreaterThan(one)
    const far = G()
    far.run!.foes = []
    foe(far, 'act', 60)
    expect(threat(far)).toBe(0)
  })
  it('chooses the mood', () => {
    const g = G()
    const mood = (role: string, level: 0 | 1 | 2): Mood => moodOf(g, role, level)
    expect([mood('shaft', 0), mood('shaft', 1), mood('shaft', 2)]).toEqual(['calm', 'uneasy', 'fight'])
    expect(mood('sanctuary', 0)).toBe('rest')
    expect(mood('boss', 0)).toBe('uneasy')
    const boss = (hp: number, mode: string) => void (g.run!.boss = { id: 'nadir', hp, max: 90, mode } as never)
    boss(90, 'tell')
    expect(mood('boss', 0)).toBe('boss')
    boss(30, 'tell')
    expect(mood('boss', 0)).toBe('last')
    expect(listOf('nadir', 'last')).toEqual(['c20'])
    boss(0, 'dead')
    expect(mood('boss', 0)).toBe('calm')
  })
})
