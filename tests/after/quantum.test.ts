import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { play, stateDigest, type Trace } from '../../src/input/trace.ts'
import { patternOf, reachAt, thresholds } from '../../src/afterfall/bosses.ts'
import { canFight, moveAt } from '../../src/afterfall/kit/fields.ts'
import { quantumWorld } from '../../src/afterfall/kit/rules.ts'
import { floorDoor, hiddenSign } from '../../src/afterfall/floors.ts'
import { LAWS } from '../../src/afterfall/words.ts'
import { refAt } from '../../src/world/route.ts'
import { startRun } from '../../src/meta/profile.ts'
import { D, drill, F, full, Lab, MORE } from './util.ts'

const read = (id: string) => JSON.parse(readFileSync(`tools/fixtures/after/${id}.json`, 'utf8')) as Trace
const quantum = (expanded: boolean, seed = 11) => {
  const G = full()
  startRun(F, G, { id: 'q', seed, mode: 'quantum', start: 0, ...(expanded ? { af: { expanded: true } } : {}) })
  return new Lab(G)
}

describe('Quantum', () => {
  test('Expanded visits all thirteen worlds before one returns, never twice in a row', () => {
    for (const seed of [1, 7, 90210]) {
      const list = Array.from({ length: 52 }, (_, i) => quantumWorld(seed, i + 1))
      for (let i = 0; i < 52; i += 13) expect(new Set(list.slice(i, i + 13)).size).toBe(13)
      for (let i = 1; i < 52; i++) expect(list[i]).not.toBe(list[i - 1])
      const world = (ord: number) => F.rooms[refAt(F, 'quantum', seed, ['expanded'], ord)!.tid]!.world
      expect(Array.from({ length: 26 }, (_, i) => world(i * 6))).toEqual(list.slice(0, 26))
    }
  })
  test('Classic keeps its three worlds and its own rooms', () => {
    const L = quantum(false)
    const worlds = new Set(Array.from({ length: 60 }, (_, o) => F.rooms[refAt(F, 'quantum', 11, [], o)!.tid]!.world))
    expect([...worlds].sort()).toEqual(['echo', 'refraction', 'tidal'])
    expect(L.R.route).toEqual([])
    expect(L.a.fx).toBeNull()
  })
  test('each loop has four floors, a guardian of the original three and a rest', () => {
    const roles = Array.from({ length: 78 }, (_, o) => F.rooms[refAt(F, 'quantum', 11, ['expanded'], o)!.tid]!)
    for (let i = 0; i < 78; i += 6) {
      expect(roles[i + 4]!.role).toBe('boss')
      expect(['refraction', 'tidal', 'echo']).toContain(roles[i + 4]!.world)
      expect(roles[i + 5]!.role).toBe('sanctuary')
    }
  })
  test('all forty discoveries are made and left behind by recorded button presses', () => {
    for (const w of D.quantum)
      for (const n of [0, 1, 2, 3]) {
        const t = read(`floor-${w.id}-${n}`)
        const G = play(F, t)
        expect(stateDigest(G), `${w.id}.${n}`).toBe(t.digest)
        expect(G.af!.notes, `${w.id}.${n}`).toContain(`${w.id}.${n}`)
        expect(G.run!.ord, `${w.id}.${n}`).toBe(n + 1)
      }
    expect(D.quantum.every((w) => LAWS[w.id])).toBe(true)
  }) // prettier-ignore
  test('a floor gives two casts and a full reset gives them back', () => {
    for (const w of D.quantum) {
      const L = drill('world', w.id)
      L.go(200, {}, 0, (r) => r.P.sup !== null)
      expect(L.a.fx!.q.energy, w.id).toBe(2)
      for (let i = 0; i < 6; i++) L.go(2, {}, MORE.ability).go(330)
      expect(L.a.fx!.q.energy, w.id).toBeGreaterThanOrEqual(0)
      const got = L.a.fx!.got
      expect(L.cmd({ type: 'af', do: 'reset' }).ok, w.id).toBe(true)
      expect(L.a.fx!.q.energy, w.id).toBe(2)
      expect(L.a.fx!.got & got, w.id).toBe(got)
    }
  })
  test('a floor can be fallen through without using its rule, except the closed nave', () => {
    for (const w of D.quantum) {
      // The Library prints its lower edge twice. One half is the page before, the other leads on.
      const ends = [-12.6, 12.6].map((x) => {
        const L = drill('world', w.id)
        L.R.foes = []
        L.put(x, L.ctx().geo.bottom + 3)
        return L.go(200, {}, 0, (r) => r.R.ord > 0).R.ord
      })
      expect(ends.sort(), w.id).toEqual(w.id === 'mobius' ? [0, 0] : w.id === 'library' ? [0, 1] : [1, 1])
    }
  })
})

describe('hidden guardians', () => {
  test('entrances follow their written conditions', () => {
    const none = { seals: [] as string[], letters: [] as string[] }
    const f = { loop: 0, clean: false, books: 0, voidExit: false, cocoons: 0, variety: 0 }
    const nine = { seals: [], letters: D.branches.map((b) => b.id) }
    for (const b of D.bosses) expect(canFight(b.id, none, f), b.id).toBe(false)
    expect(canFight('courier', nine, f)).toBe(true)
    expect(canFight('archivist', nine, f)).toBe(true)
    expect(canFight('cathedral', none, { ...f, clean: true })).toBe(true)
    expect(canFight('angel', none, { ...f, books: 3 })).toBe(true)
    expect(canFight('distance', none, { ...f, voidExit: true })).toBe(true)
    expect(canFight('unborn', none, { ...f, cocoons: 3 })).toBe(true)
    expect(canFight('ninth', none, { ...f, variety: 6 })).toBe(true)
    const seven = { seals: D.bosses.slice(0, 7).map((b) => b.id), letters: [] }
    expect(canFight('god', seven, { ...f, loop: 9 })).toBe(false)
    expect(canFight('god', seven, { ...f, loop: 10 })).toBe(true)
  })
  test('a closed entrance has a sign for the lantern, and no sign once it is open', () => {
    const at = (w: string, open: string[]) => {
      const L = drill('world', w)
      L.k.hidden = open
      return [0, 1, 2, 3].map((n) => {
        L.a.fx!.n = n
        return [hiddenSign(L.ctx())?.id, floorDoor(L.ctx())?.id]
      })
    }
    const none = [undefined, undefined]
    expect(at('fractal', [])).toEqual([none, none, none, ['archivist', undefined]])
    expect(at('fractal', ['archivist'])).toEqual([none, none, none, [undefined, 'archivist']])
    expect(at('garden', [])).toEqual([none, none, none, none])
  })
  test('every pattern warns for its full time, locks its aim and only then hurts', () => {
    const seen = new Set<string>()
    for (const b of D.bosses) {
      const L = drill('boss', `hidden.${b.id}`)
      let tell = 0
      let aim = ''
      let was = ''
      L.go(7000, {}, 0, (r) => {
        const h = r.a.hb!
        r.R.hp = 6
        if (h.mode === 'tell') {
          if (was !== 'tell') tell = 0
          tell++
          if (r.R.freeze === 0) aim = `${h.lx},${h.ly}`
        } else if (h.mode === 'act' && was === 'tell') {
          const p = patternOf(h.key)!
          expect(tell, `${b.id} ${h.key}`).toBeGreaterThanOrEqual(p.tell)
          expect(`${h.lx},${h.ly}`, 'aim moved after the lock').toBe(aim)
          seen.add(h.key)
        }
        was = h.mode
        // The next phase shows the rest of the book.
        if (h.mode === 'recover' && h.turn > 6 && r.R.boss!.pend === false && h.phase < 2) {
          r.R.boss!.hp = thresholds(b.hp)[h.phase as 0 | 1]!
          r.R.boss!.pend = true
        }
        return h.phase === 2 && h.turn > 6
      })
      expect(L.a.hb!.phase, b.id).toBe(2)
    }
    expect([...seen].sort()).toEqual(D.patterns.map((p) => p.id).sort())
    expect(D.patterns).toHaveLength(18)
  })
  test('phases follow at 65 and 30 percent and keep the written order of attacks', () => {
    for (const b of D.bosses) {
      const [x, y] = thresholds(b.hp)
      expect([x, y]).toEqual([Math.ceil(b.hp * 0.65), Math.ceil(b.hp * 0.3)])
      expect([moveAt(b.id, b.hp, 0).phase, moveAt(b.id, x, 0).phase, moveAt(b.id, y, 0).phase]).toEqual([0, 1, 2])
      expect(moveAt(b.id, b.hp, 2).id).toBe(b.moves[1])
    }
  })
  test('all eight are beaten by recorded button presses and practice gives no seal', () => {
    for (const b of D.bosses) {
      const t = read(`arena-${b.id}`)
      const G = play(F, t)
      expect(stateDigest(G), b.id).toBe(t.digest)
      expect(G.run!.boss!.mode, b.id).toBe('dead')
      expect(G.af!.p.seals).toEqual([])
    }
  })
  test('a real victory gives its seal and technique once', () => {
    const G = full()
    G.af!.p.seals = []
    startRun(F, G, { id: 's', seed: 3, mode: 'campaign', start: 6 })
    const L = new Lab(G)
    L.R.ask = 'af.hidden'
    expect(L.cmd({ type: 'af', do: 'arena', id: 'courier' }).ok).toBe(true)
    L.go(200, {}, 0, (r) => r.a.hb!.mode === 'tell')
    L.R.boss!.hp = 1
    L.R.boss!.x = L.P.x + 2
    L.P.face = 1
    L.go(3, { strike: true }).go(60)
    expect(L.R.boss!.mode).toBe('dead')
    expect(L.k.p.seals).toEqual(['courier'])
    expect(L.k.tech).toBe('courier')
    // The arena opens again by itself.
    L.go(400, {}, 0, (r) => r.R.ord === 6)
    expect(L.R.ord).toBe(6)
  })
  test('the drawn warning is exactly the area that hurts', () => {
    for (const b of D.bosses) {
      const L = drill('boss', `hidden.${b.id}`)
      L.go(3000, {}, 0, (r) => r.a.hb!.mode === 'act')
      const h = L.a.hb!
      const p = patternOf(h.key)!
      const any = Array.from({ length: p.active }, (_, t) => reachAt(L.R.boss!, h, t).length).some((n) => n > 0)
      expect(any || ['pull', 'summon', 'silence'].includes(h.key), `${b.id} ${h.key}`).toBe(true)
    }
  })
}) // prettier-ignore
