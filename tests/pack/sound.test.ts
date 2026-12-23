import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import type { AfterAudio } from '../../src/audio/after.ts'
import * as pack from '../../src/audio/pack.ts'
import type { GameEvent } from '../../src/sim/types.ts'
import { FAMILY, kindOf } from '../../src/unbound/state.ts'
import { keyOf } from '../../src/unbound/tech.ts'
import { free, range, rich, U } from '../unbound/util.ts'

const DIR = 'public/pack/'
const index = JSON.parse(readFileSync(`${DIR}sfx.json`, 'utf8')) as Record<string, number[]>
const event = (kind: string, id = '', n = 0) => ({ seq: 1, kind, id, x: 0, y: 0, n }) as unknown as GameEvent
/** The real map of events to sounds with a silent player. */
function ears() {
  const said: string[] = []
  const a = new pack.PackAudio('/', { bank: { ctx: { currentTime: 0 }, voices: [], cache: new Map() } } as unknown as AfterAudio)
  Object.assign(a, { index })
  vi.spyOn(a, 'play').mockImplementation(([s]) => (said.push(...s.split('|')), true))
  vi.spyOn(a, 'warm').mockImplementation(() => {})
  return { a, said }
} // prettier-ignore

describe('the supplied one-shots', () => {
  it('are 561 takes in 191 sounds, each with its file', () => {
    const all = Object.entries(index).flatMap(([id, takes]) => takes.map((_, i) => `${DIR}sfx/${id}-${i}.ogg`))
    expect(Object.keys(index)).toHaveLength(191)
    expect(all).toHaveLength(561)
    expect(all.filter((f) => !existsSync(f))).toEqual([])
    // Nothing but the clock of the longest melodies may hold a voice for long.
    expect(Math.max(...Object.values(index).flat())).toBeLessThan(7)
  })
  it('are all heard somewhere, and nothing asks for a sound that is missing', () => {
    const { a, said } = ears()
    const L = free(1, { G: rich() })
    const hear = (kind: string, id = '', n = 0) => void a.react(event(kind, id, n), L.G, U)
    for (const w of FAMILY) {
      L.R.weapon = w as never
      hear('hit', 'x', 3)
      hear('super', w)
      const key = keyOf(w, w === 'scarf' ? 13 : 2)
      for (const t of [0, 90]) {
        L.P.atk = { key, t, landed: false, hits: [] } as never
        a.tick(L.G, U)
      }
      L.P.atk = null
      a.tick(L.G, U)
    }
    for (const kind of [...range(114).map(kindOf), 'gargoyle', 'wisp', 'sentinel', 'leech', 'imp', 'acolyte', 'duelist', 'valkyrie', 'fly'])
      for (const k of ['telegraph', 'release', 'kill']) hear(k, kind, 60)
    for (const id of Object.keys(pack.BLOW)) hear('release', id)
    for (const id of Object.keys(pack.SIGN)) hear('af', id)
    for (const id of Object.keys(pack.FREE)) hear('af', `ub.${id}`)
    for (const i of range(16)) hear('af', `ub.move:${i}`)
    for (const id of Object.keys(pack.HOME)) hear('af', `living.${id}`)
    for (const id of Object.keys(pack.DEEP)) hear('af', `abyss.${id}`)
    for (const world of new Set(Object.values(U.rooms).map((r) => r.world))) {
      const tid = Object.keys(U.rooms).find((t) => U.rooms[t]!.world === world)!
      L.R.rooms[L.R.ord]!.tid = tid
      for (const [k, id] of [['gate', 'open'], ['gate', 'grateOpen'], ['lock'], ['crumble', 'fall'], ['break', 'crack'], ['room', tid]] as const) hear(k, id, 1)
      a.step(world, 0)
      if (pack.AIR[world]) a.play(pack.AIR[world])
    }
    a.play(pack.STEP.cistern!)
    for (const id of ['gust', 'impact', 'wave', 'bile', 'spear', 'arch', 'observed', 'unobserved']) hear('hazard', id, 1)
    for (const id of ['shot', 'cache', 'seal', 'phase', 'wall', 'crackHit']) hear('break', id)
    for (const id of ['lantern', 'cache', 'memory', 'broker', 'forge', 'altar', 'exit', 'shrine', 'inverter', 'ribbon', 'observer']) hear('interact', id)
    for (const [k, id, n] of [
      ['jump', 'wall'], ['land', 'stone', 40], ['dash'], ['glide'], ['move', 'mantle'], ['move', 'swing'], ['move', 'rail'], ['hook', 'x'], ['hit', 'guard'], ['bounce'], ['parry'], ['hurt', 'x', 1], ['hurt', 'barrier'], ['death'], ['full'], ['soul', 'charge'],
      ['telegraph', 'flame'], ['telegraph', 'bile'], ['release', 'unknown'], ['intro', 'limbo'], ['phase', 'limbo'], ['spawn', 'imp'], ['spawn', 'duelist'], ['shatter'], ['victory', 'limbo'], ['refund'], ['payment'], ['recover'], ['purchase', 'altar.x'], ['purchase', 'rank1'], ['purchase', 'x'],
      ['shard', '', 1], ['shard', '', 12], ['unlock', 'tether.whip'], ['unlock', 'relic1'], ['draft'], ['journal'], ['bell'], ['notice', 'sanctuary'], ['saveError'],
    ] as [string, string?, number?][]) hear(k, id, n)
    for (const screen of [...Object.keys(pack.PAGE), 'title', 'settings', 'loadout', 'book', 'broker', 'slots', 'confirm'])
      for (const k of ['Open', 'Move', 'Tab', 'Adjust', 'Back', 'Locked', 'Confirm'] as const)
        for (const key of ['resume', 'begin', 'x']) a.ui(k, { screen, key, over: screen === 'confirm' })
    const heard = new Set(said)
    expect([...heard].filter((id) => !index[id])).toEqual([])
    expect(Object.keys(index).filter((id) => !heard.has(id))).toEqual([])
  }) // prettier-ignore
  it('take the place of plain sounds and leave the tuned ones and the warnings alone', () => {
    const { a } = ears()
    const L = free(1, { G: rich() })
    const own = (kind: string, id = '', n = 1) => a.react(event(kind, id, n), L.G, U)
    for (const [k, id] of [['dash'], ['gate', 'open'], ['crumble', 'shake'], ['shard'], ['break', 'cache']] as const) expect(own(k, id), k).toBe(true)
    for (const [k, id] of [['telegraph', 'gargoyle'], ['parry'], ['hit', 'x'], ['hurt'], ['victory', 'limbo'], ['bell'], ['af', 'puzzle.step']] as const) expect(own(k, id), k).toBe(false)
  }) // prettier-ignore
  it('stays silent and hands over to the older library until its table is open', () => {
    const a = new pack.PackAudio('/', { bank: null } as unknown as AfterAudio)
    const L = free(1, { G: rich() })
    expect(a.ready).toBe(false)
    expect(a.ui('Confirm', { screen: 'title' })).toBe(false)
    expect(a.react(event('dash'), L.G, U)).toBe(false)
    a.tick(L.G, U)
  })
  it('leaves the silent descent without any sound', () => {
    const { a, said } = ears()
    const L = free(1, { G: rich() })
    a.react(event('dash'), L.G, U)
    expect(said).not.toEqual([])
    said.length = 0
    const R = L.G.run!
    R.rooms[R.ord] = { ...R.rooms[R.ord]!, tid: 'living.descent' }
    for (const k of ['dash', 'jump', 'land', 'hit'] as const) expect(a.react(event(k), L.G, U)).toBe(false)
    a.tick(L.G, U)
    expect(said).toEqual([])
  })
  it('never plays the same take twice in a row and keeps a shortest pause', () => {
    const files: string[] = []
    const ctx = { currentTime: 0 }
    const a = new pack.PackAudio('/', { full: false, bank: { ctx, voices: [], cache: new Map() } } as unknown as AfterAudio)
    Object.assign(a, { index, clip: (f: string) => (files.push(f), new Promise(() => {})) })
    for (const i of range(30)) {
      ctx.currentTime = i * 0.05
      a.play(['item.coin'])
    }
    expect(files).toHaveLength(15)
    expect(files.every((f, i) => f !== files[i + 1])).toBe(true)
    expect(new Set(files).size).toBe(3)
  }) // prettier-ignore
})
