import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { LOOPS, scoreOf, UnboundAudio } from '../../src/audio/unbound.ts'
import type { AfterAudio } from '../../src/audio/after.ts'
import type { GameEvent } from '../../src/sim/types.ts'
import { bosses } from '../../src/unbound/kit/content.mjs'
import { arenaOf } from '../../src/unbound/modes.ts'
import { FAMILY, kindOf } from '../../src/unbound/state.ts'
import { keyOf } from '../../src/unbound/tech.ts'
import { B, contest, free, range, rich, ring, U, type Free } from './util.ts'

const DIR = 'public/unbound/audio'
const mediaTest = it.skipIf(import.meta.env.MODE === 'source')
const soundFiles = () => readdirSync(DIR).filter((f) => f.endsWith('.ogg')).map((f) => f.slice(0, -4)) // prettier-ignore
const event = (kind: string, id: string, n = 0) => ({ seq: 1, kind, id, x: 0, y: 0, n }) as unknown as GameEvent
/** The real map of events to sounds with a silent player. */
function ears() {
  const said: string[] = []
  const a = new UnboundAudio('/', { bank: { ctx: { currentTime: 0 }, voices: [], cache: new Map() } } as unknown as AfterAudio, () => {})
  vi.spyOn(a, 'effect').mockImplementation((id: string) => void said.push(id))
  vi.spyOn(a as unknown as { run: () => Promise<void> }, 'run').mockImplementation(async () => {})
  return { a, said }
} // prettier-ignore

describe('the supplied sounds', () => {
  mediaTest('are 15 arrangements of two layers and 245 effects, as the catalog says', () => {
    const files = soundFiles()
    const c = JSON.parse(readFileSync(`${DIR}/catalog.json`, 'utf8')) as { loops: { id: string; source: string; bpm: number; seconds: number }[]; effects: Record<string, unknown> } // prettier-ignore
    expect(files).toHaveLength(275)
    expect(LOOPS.map(([id, title, bpm, s]) => [id, title, bpm, s.toFixed(6)])).toEqual(c.loops.map((l) => [l.id, l.source, l.bpm, l.seconds.toFixed(6)])) // prettier-ignore
    for (const [id] of LOOPS) for (const n of [0, 1]) expect(files).toContain(`${id}${n}`)
    expect(Object.keys(c.effects)).toHaveLength(245)
  })
  mediaTest('are all heard somewhere in play, and nothing asks for a file that is missing', () => {
    const files = soundFiles()
    const { a, said } = ears()
    const L = ring()
    const G = L.G
    for (const w of FAMILY) {
      L.R.weapon = w as never
      L.ub.slot = 6
      a.react({ ...event('hit', 'x', 3) }, G)
      L.ub.slot = 24
      L.P.atk = { key: keyOf(w, 24), t: 0, landed: false, hits: [] } as never
      a.tick(G, U)
      L.P.atk = { key: keyOf(w, 24), t: 90, landed: false, hits: [] } as never
      a.tick(G, U)
      L.ub.slot = 2
      L.P.atk = { key: keyOf(w, 2), t: 0, landed: false, hits: [] } as never
      a.tick(G, U)
      L.P.atk = { key: keyOf(w, 2), t: 90, landed: false, hits: [] } as never
      a.tick(G, U)
    }
    for (const i of range(16)) a.react(event('af', `ub.move:${i}`), G)
    for (const i of range(114)) a.react(event('telegraph', kindOf(i), 40), G)
    for (const i of range(22)) a.react(event('phase', bosses[i]!.id.replace('boss_', '')), G)
    for (const i of range(8)) {
      L.ub.judge = { a: '', t: 0, form: i, dmg: 1 }
      a.react(event('af', 'ub.judge:x'), G)
    }
    for (const id of ['turned', 'route', 'foe.caught', 'new:relic:12', 'home', 'pair:0-1', 'wall:0', 'landed', 'gate:1']) a.react(event('af', `ub.${id}`), G)
    a.react(event('kill', kindOf(0), 1), G)
    const V = free(1, { G: rich() })
    V.visit('ub.home')
    a.step(V.G, U, false)
    const W = free(1, { G: rich() })
    W.visit('ub.0.under')
    a.step(W.G, U, false)
    a.step(W.G, U, true)
    for (const id of said) expect(files, id).toContain(id)
    const loops = LOOPS.flatMap(([id]) => [`${id}0`, `${id}1`])
    expect(files.filter((f) => !said.includes(f) && !loops.includes(f))).toEqual([])
  }) // prettier-ignore
  it('replaces the older sound of a relic and of a creature, and leaves all others alone', () => {
    const { a } = ears()
    const L = ring()
    L.R.weapon = 'unwritten' as never
    expect(a.react(event('strike', 'u1'), L.G)).toBe(true)
    expect(a.react(event('hit', 'x', 2), L.G)).toBe(true)
    expect(a.react(event('telegraph', kindOf(3), 40), L.G)).toBe(true)
    L.R.weapon = 'scythe' as never
    L.ub.slot = 0
    expect(a.react(event('strike', 'open'), L.G)).toBe(false)
    expect(a.react(event('hit', 'x', 2), L.G)).toBe(false)
    expect(a.react(event('telegraph', 'gargoyle', 40), L.G)).toBe(false)
  })
})

describe('music of the layer', () => {
  const at = (tid: string, f?: (L: Free) => void) => {
    const L = free(1, { G: rich() })
    L.visit(tid)
    f?.(L)
    return scoreOf(L.G, U)
  }
  it('gives every chapter its arrangement and leaves the older places alone', () => {
    expect(scoreOf(free(1).G, U)).toBeUndefined()
    for (const c of range(11)) expect(at(`ub.${c}.under`)).toEqual({ id: LOOPS[c]![0], danger: 0 })
    expect(at('ub.home')).toEqual({ id: 'rest', danger: 0 })
    expect(at('ub.3.run')!.id).toBe('courier')
    expect(scoreOf(contest('flight').G, U)!.id).toBe('courier')
    expect(scoreOf(contest('survival').G, U)!.id).toBe('station')
    expect(scoreOf(contest('letters').G, U)!.id).toBe('letter')
    expect(bosses.map((_, i) => arenaOf(i)).some((t) => t.startsWith('ub.'))).toBe(false)
  })
  it('raises the danger layer with enemies, combos and Overdrive', () => {
    const calm = at('ub.2.a')!
    expect(calm).toEqual({ id: 'color', danger: 0 })
    const near = at('ub.2.a', (L) => void L.creature(12, 4))!
    expect(near.danger).toBeGreaterThan(0.3)
    const keeper = at('ub.2.a', (L) => void L.creature(82, 4))!
    expect(keeper.id).toBe('god')
    expect(keeper.danger).toBeGreaterThanOrEqual(0.7)
    expect(at('ub.2.a', (L) => {
      L.creature(12, 4)
      L.go(2, {}, B.overdrive)
      L.ub.boost = 300
    })!.danger).toBe(1) // prettier-ignore
  })
  it('belongs to the music room once its place was entered', () => {
    const { a } = ears()
    const G = rich((g) =>
      Object.assign(g.af!.ub!, { found: [0, 4], routes: [], visits: 0, slain: {}, stage: 0, clears: 0 }),
    )
    expect(a.heard(G).map((p) => p.id)).toEqual(['ub.letter', 'ub.negative'])
    Object.assign(G.af!.ub!, { visits: 1, routes: [1], slain: { 80: 1 } })
    expect(a.heard(G)).toHaveLength(6)
  })
})
