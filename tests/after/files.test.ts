/* eslint-disable @typescript-eslint/no-explicit-any */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { GAME_BINDS, assign, defaults } from '../../src/app/settings.ts'
import { NEWS } from '../../src/afterfall/words.ts'
import { AfterAudio, spotOf } from '../../src/audio/after.ts'
import { Sampler, type PadLike } from '../../src/input/devices.ts'
import { BIT } from '../../src/input/frame.ts'
import { play, type Trace } from '../../src/input/trace.ts'
import type { GameEvent, GameState } from '../../src/sim/types.ts'
import { direction, formatNumber, keyOf, pseudo, setLocale, template, tr } from '../../src/ui/locale.ts'
import { ALL, D, drill, F, full, story } from './util.ts'

const root = 'public/afterfall/'
const json = (p: string) => JSON.parse(readFileSync(root + p, 'utf8')) as any
const mediaTest = test.skipIf(import.meta.env.MODE === 'source')
const effects = () => json('audio/fx.json') as Record<string, { path: string }>
const has = (p: string) => existsSync(root + p)
const source = '../Afterfall/'

describe('supplied files', () => {
  test.skipIf(!existsSync(source))('rules, content and modules are the supplied ones, byte for byte', () => {
    const same = (a: string, b: string) => expect(readFileSync(a).equals(readFileSync(source + b)), a).toBe(true)
    for (const f of readdirSync(`${source}src`)) same(`src/afterfall/kit/${f}`, `src/${f}`)
    same('src/audio/afterfall.js', 'public/afterfall/audio.mjs')
    same('src/view/story.js', 'public/afterfall/story.mjs')
    same('src/view/animation.js', 'public/afterfall/animation.mjs')
  })
  mediaTest('every binding of the release leads to a file', () => {
    const fx = effects()
    const lost: string[] = []
    const need = (p: string) => has(p) || lost.push(p)
    for (const c of json('audio/music.json').cues) for (const s of Object.values(c.stems)) need(`audio/${s as string}`)
    for (const f of Object.values(fx)) need(`audio/${f.path}`)
    for (const a of Object.values<any>(json('audio/ambience.json'))) need(`audio/${a.path as string}`)
    for (const c of Object.values<any>(json('cinema.json'))) need(c.path)
    for (const p of Object.values<any>(json('paintings.json'))) {
      if (p.plate) need(p.plate)
      if (p.file) need(p.file)
      for (const q of Object.values<string>(p.portraits ?? {})) need(q)
      if (p.wide) need(p.wide)
      for (const l of p.layers ?? []) need(l.file)
    }
    for (const m of Object.values<any>(json('motion.json'))) need(m.rig)
    for (const b of D.branches)
      for (const mood of ['neutral', 'doubt', 'relief']) need(`portraits/${b.id}-${mood}.webp`)
    expect(lost).toEqual([])
  })
  mediaTest('every weapon, form, guardian, world and event has its own sounds and music', () => {
    const fx = effects()
    const want = [
      ...ALL.flatMap((w) => ['swing', 'contact', 'miss'].flatMap((k) => [1, 2, 3].map((n) => `weapon.${w}.${k}.${n}`))),
      ...D.forms.flatMap((f) => [`form.${f.id}.enter`, `form.${f.id}.exit`]), ...D.quantum.map((w) => `power.${w.id}`),
      ...D.events.map((e) => `event.${e.id}`), ...D.patterns.flatMap((p) => [`pattern.${p.id}.warn`, `pattern.${p.id}.contact`]),
    ] // prettier-ignore
    expect(want.filter((id) => !fx[id])).toEqual([])
    const cues = json('audio/music.json').cues.map((c: any) => c.id)
    expect(['station', ...D.quantum.map((w) => w.id), ...D.bosses.map((b) => b.id), 'letter', 'chorus', 'rest'].filter((id) => !cues.includes(id))).toEqual([])
  }) // prettier-ignore
})

/** The real routing with a bank that only writes down what it was asked for. */
function listen() {
  const heard = new Set<string>()
  const said = new Set<string>()
  const a = new AfterAudio('', () => {})
  a.bank = {
    score: json('audio/music.json').cues, voices: [], current: null, buses: {},
    effect: async (id: string) => (heard.add(id), true), prepare: async (ids: string[]) => void ids.forEach((i) => said.add(i)), mix() {}, silence() {}, stop() {}, level() {},
    play: async () => {}, ambience: async () => {},
  } as never // prettier-ignore
  return { a, heard, warmed: said }
}
describe('sound', () => {
  mediaTest('every sound asked for in all recordings exists, and warmed sounds do too', () => {
    const fx = effects()
    const { a, heard, warmed } = listen()
    const dir = 'tools/fixtures/after'
    for (const f of readdirSync(dir)) {
      const t = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as Trace
      let last: GameState | null = null
      play(F, t, (G, ev) => {
        if (!G.run) return
        for (const e of ev) a.react(e, G, () => {}, () => {})
        a.tick(G, F, () => {})
        last = G
      }) // prettier-ignore
      if ((last as GameState | null)?.run) a.warm(last!, F)
    }
    const known = (id: string) => !!fx[id] || [1, 2, 3].some((n) => fx[`${id}.${n}`])
    expect([...heard].filter((id) => !known(id))).toEqual([])
    expect([...warmed].filter((id) => !known(id))).toEqual([])
    expect(heard.size).toBeGreaterThan(50)
  })
  test('each place names its own score and ambience', () => {
    const at = (G: GameState) => spotOf(F, G)
    for (const w of D.quantum) expect(at(drill('world', w.id).G), w.id).toMatchObject({ id: w.id, room: w.id })
    for (const b of D.bosses) expect(at(drill('boss', `hidden.${b.id}`).G)).toMatchObject({ id: b.id, boss: true })
    expect(at(story(0, 'station').G)).toMatchObject({ id: 'station', rescues: 9 })
    // The original places keep the original music.
    expect(at(story(6).G).id).toBe('')
  })
  mediaTest('swings start with the active frames and a miss is heard only without a target', () => {
    const { a, heard } = listen()
    const L = story(6, '', (G) => void (G.af!.primary = 'spear'))
    L.R.foes = []
    L.R.weapon = 'spear' as never
    let n = 0
    for (let i = 0; i < 90; i++) {
      const before = L.ev.length
      L.go(1, i < 2 ? { strike: true } : {})
      for (const e of L.ev.slice(before) as GameEvent[]) a.react(e, L.G, () => {}, () => {})
      a.tick(L.G, F, () => {})
      if (heard.has('weapon.spear.swing') && !n) n = i + 1
    } // prettier-ignore
    expect(n).toBe(F.moves['spear.open']!.windup)
    expect([...heard].filter((x) => x.startsWith('weapon'))).toEqual(['weapon.spear.swing', 'weapon.spear.miss'])
  })
})

describe('controls', () => {
  const pad = (...on: number[]): PadLike => ({
    index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: on.includes(i), value: +on.includes(i) })),
  }) // prettier-ignore
  test('a chord wins over its last button and both presses stay single edges', () => {
    const s = new Sampler({ ...GAME_BINDS, ability: ['KeyG', '', 'LB+X', ''], swap: ['KeyR+KeyT', '', 'RS', ''] })
    s.pad(pad(4))
    s.sample(0)
    s.pad(pad(4, 2))
    const f = s.sample(1)
    expect(f.pressed & BIT.ability).toBeTruthy()
    expect(f.held & BIT.strike).toBeFalsy()
    expect(s.sample(2).pressed).toBe(0)
    const k = new Sampler({ ...GAME_BINDS, swap: ['KeyR+KeyT', '', 'RS', ''], transform: ['KeyT', '', 'LS', ''] })
    k.keyDown('KeyR')
    k.keyDown('KeyT')
    const g = k.sample(0)
    expect([!!(g.pressed & BIT.swap), !!(g.pressed & BIT.transform)]).toEqual([true, false])
  })
  test('four places for each action and one shared pair', () => {
    const s = defaults()
    for (const b of Object.values(s.game)) expect(b).toHaveLength(4)
    expect(s.game.interact[2]).toBe(s.game.execute[2])
    expect(assign(s, 'game', 'ability', 1, 'KeyW', false)).toBe(false)
    expect(assign(s, 'game', 'ability', 1, 'KeyN', false)).toBe(false)
    expect(assign(s, 'game', 'ability', 1, 'Period', false)).toBe(true)
    expect(assign(s, 'game', 'ability', 3, 'RB+DRight', false)).toBe(true)
  })
  test('the skill control presses Grapple and Slash together', () => {
    const k = new Sampler(GAME_BINDS)
    k.keyDown('KeyV')
    expect(k.sample(0).pressed).toBe(BIT.hook | BIT.strike)
  })
})

describe('language', () => {
  test('numbers are taken out, missing texts stay English and plural forms are chosen', () => {
    expect(template('Pass 2 of 3')).toEqual({ source: 'Pass {0} of {1}', args: ['2', '3'] })
    const k = keyOf('{0} letters')
    setLocale('en')
    expect(tr('9 letters')).toBe('9 letters')
    setLocale('xx' as never, { [k]: { one: '{0} Brief', other: '{0} Briefe' } }, 'de-DE')
    expect([tr('1 letters'), tr('9 letters'), tr('Loadout')]).toEqual(['1 Brief', '9 Briefe', 'Loadout'])
    expect(formatNumber(12345)).toBe('12.345')
    setLocale('mirror')
    expect(direction()).toBe('rtl')
    setLocale('pseudo')
    expect(tr('Loadout').length).toBeGreaterThanOrEqual(Math.floor(7 * 1.4))
    expect(pseudo('Loadout')).not.toMatch(/[a-zA-Z]/)
    setLocale('en')
  })
  test('player texts are plain: no code words, no placeholders', () => {
    const G = full()
    expect(G.af).toBeDefined()
    for (const [id, t] of Object.entries(NEWS)) {
      expect(t.length, id).toBeGreaterThan(2)
      expect(t, id).not.toMatch(/undefined|TODO|lorem|\{|\}/i)
    }
  })
})
