import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { play, stateDigest, type Trace } from '../../src/input/trace.ts'
import { mark, RESIDENT } from '../../src/afterfall/powers.ts'
import { STALLS, openStall } from '../../src/afterfall/station.ts'
import { modifiers, routes, skills } from '../../src/afterfall/kit/rules.ts'
import { newKeep } from '../../src/afterfall/state.ts'
import { HY } from '../../src/sim/kit.ts'
import { D, drill, EXTRA, F, full, Lab, story } from './util.ts'

const read = (id: string) => JSON.parse(readFileSync(`tools/fixtures/after/${id}.json`, 'utf8')) as Trace

describe('nine letters', () => {
  test('every annex is solved by recorded button presses, from its latch to the far lift', () => {
    D.branches.forEach((b, i) => {
      const t = read(`annex-${b.id}`)
      const G = play(F, t)
      const k = G.af!
      expect(stateDigest(G), b.id).toBe(t.digest)
      expect(k.p.letters, b.id).toEqual([b.id])
      expect(k.p.doors).toEqual([b.id])
      expect(k.p.choices[b.id]).toBe(i % 2)
      expect(k.open).toContain(b.id)
      expect(k.notes).toContain(`memory.${b.id}`)
      if (i < 8) expect(k.p.unlocked).toContain(EXTRA[i])
      if (i < 7) expect(k.p.forms).toEqual([D.forms[i]!.id])
      expect(F.rooms[G.run!.rooms[G.run!.ord]!.tid]!.world).toBe(b.to)
    })
  }) // prettier-ignore
  test('abilities come from their guardians and open their own branch only', () => {
    for (const b of D.branches) {
      const p = newKeep({ bossClears: [b.source], weapons: ['scythe'] } as never).p
      expect(skills(p)).toContain(b.need)
      expect(routes(p, b.from).map((r) => r.id)).toContain(b.id)
      expect(routes(newKeep().p, b.from)).toEqual([])
    }
  })
  test('a letter is answered once and its choice never changes', () => {
    const L = story(3, 'annex.bellspring', (G) => {
      G.af!.p.letters = []
      G.af!.p.choices = {}
    })
    L.go(20)
    L.a.puz!.done = true
    L.put(RESIDENT.x, L.ctx().geo.top + RESIDENT.y + HY).settle()
    L.go(1, { interact: true })
    expect(L.R.ask).toBe('af.resident')
    expect(L.cmd({ type: 'af', do: 'rescue', id: 'bellspring', answer: 1 }).ok).toBe(true)
    L.R.ask = 'af.resident'
    const before = JSON.stringify(L.k)
    expect(L.cmd({ type: 'af', do: 'rescue', id: 'bellspring', answer: 0 }).ok).toBe(false)
    expect(JSON.stringify(L.k)).toBe(before)
  })
  test('a wrong step in an ordered puzzle costs nothing but the way back', () => {
    const L = story(28, 'annex.ash', (G) => void (G.af!.p.letters = []))
    L.go(20)
    const hp = L.R.hp
    const m = mark(L.ctx(), 'ash', 2)
    L.cmd({ type: 'af', do: 'reset' })
    expect(L.a.puz!.fails).toBe(1)
    expect(L.R.hp).toBe(hp)
    expect(m.x).toBeTypeOf('number')
  })
  test('the free exit works before the letter is answered', () => {
    const L = story(3, 'annex.bellspring', (G) => {
      G.af!.p.letters = []
      G.af!.p.doors = []
    })
    L.go(20)
    L.R.ask = 'af.lift'
    expect(L.cmd({ type: 'af', do: 'lift', to: 'onward', branch: 'bellspring' }).ok).toBe(false)
    expect(L.cmd({ type: 'af', do: 'lift', to: 'return', branch: 'bellspring' }).ok).toBe(true)
    expect(L.R.ord).toBe(3)
  })
})

describe('the Last Station', () => {
  test('each facility opens with its own resident and answers at its place', () => {
    const L = story(3, 'station')
    for (const s of STALLS) {
      const G = full()
      G.af!.p.letters = []
      G.af!.p.wins = []
      G.profile.clears = 0
      expect(openStall({ G }, s.id), s.id).toBe(s.id === 'bell')
      if (s.branch) {
        G.af!.p.letters = [s.branch]
        expect(openStall({ G }, s.id), s.id).toBe(true)
      }
      const geo = L.ctx().geo
      L.R.ask = ''
      L.put(s.x, geo.top + s.y + HY).settle()
      L.go(2).go(1, { interact: true })
      expect(L.R.ask, s.id).toContain(s.id)
      L.R.ask = ''
    }
    expect(F.rooms.station!.platforms.length).toBeGreaterThan(1)
  })
  test('nothing hurts anybody there and the descent waits unchanged', () => {
    const L = story(2)
    L.go(300)
    const at = [L.R.ord, L.P.x, L.P.y, L.R.hp, L.R.foes.length, L.R.soul]
    L.R.ask = 'af.door'
    expect(L.cmd({ type: 'af', do: 'station' }).ok).toBe(true)
    L.go(600, { strike: true, right: true })
    expect(L.R.hp).toBe(at[3])
    expect(L.cmd({ type: 'af', do: 'leave' }).ok).toBe(true)
    expect([L.R.ord, L.P.x, L.P.y, L.R.hp, L.R.foes.length, L.R.soul]).toEqual(at)
  })
  test('both lifts carry the courier up and down', () => {
    const L = story(3, 'station')
    for (const x of [-20, 20]) {
      const top = L.ctx().geo.top
      L.put(x * 0.8, top - 18 + HY).settle()
      L.go(200, x < 0 ? { left: true } : { right: true }, 0, (r) => Math.abs(r.P.x) > 19.4)
      L.go(260, {}, 0, (r) => r.P.y > top - 11.2 + HY - 0.3)
      expect(L.P.y, `lift ${x}`).toBeGreaterThan(top - 11.6 + HY - 0.3)
    }
  })
  test('practice buys one side of the fork and can be unlearned', () => {
    const L = story(3, 'station')
    const p = L.k.p
    const learn = (node: string) => L.cmd({ type: 'af', do: 'node', weapon: 'spear', node }).ok
    expect(learn('edge')).toBe(false)
    p.xp.spear = 300
    expect(learn('flow')).toBe(false)
    expect(learn('edge')).toBe(true)
    expect(learn('flow')).toBe(true)
    expect(learn('guard')).toBe(false)
    expect(learn('legend')).toBe(false)
    expect(learn('depth')).toBe(true)
    expect(learn('legend')).toBe(true)
    expect(L.cmd({ type: 'af', do: 'respec', weapon: 'spear' }).ok).toBe(true)
    expect(p.skills.spear).toEqual(['edge'])
    expect(p.xp.spear).toBe(300)
    expect(learn('guard')).toBe(true)
  })
  test('loadouts, wall color, keepsakes and the lever are stored', () => {
    const L = story(3, 'station')
    L.k.p.cosmetics = ['blood']
    expect(L.cmd({ type: 'af', do: 'saveSet', i: 1, name: 'Fast' }).ok).toBe(true)
    expect(L.cmd({ type: 'af', do: 'loadSet', i: 1 }).ok).toBe(true)
    expect(L.cmd({ type: 'af', do: 'loadSet', i: 2 }).ok).toBe(false)
    expect(L.cmd({ type: 'af', do: 'decor', wall: 'moss' }).ok).toBe(true)
    expect(L.cmd({ type: 'af', do: 'decor', wall: 'gold' }).ok).toBe(false)
    expect(L.cmd({ type: 'af', do: 'show', id: 'blood', on: true }).ok).toBe(true)
    expect(L.cmd({ type: 'af', do: 'show', id: 'hunt', on: true }).ok).toBe(false)
    expect(L.cmd({ type: 'af', do: 'lever', on: true }).ok).toBe(true)
    expect([L.k.p.decor, L.k.shown, L.k.lever, L.k.loadouts[1]?.name]).toEqual(['moss', ['blood'], true, 'Fast'])
  })
  test('three endings open in order and stay earned', () => {
    const end = (letters: number, seals: number, id: string) => {
      const L = story(3, 'station', (G) => {
        G.af!.p.letters.length = letters
        G.af!.p.seals.length = seals
      })
      const ok = L.cmd({ type: 'af', do: 'ending', id }).ok
      expect(L.k.p.endings).toEqual(ok ? [id] : [])
      return ok
    }
    expect([end(0, 0, 'letter'), end(5, 8, 'chorus'), end(6, 0, 'chorus'), end(9, 7, 'rest'), end(8, 8, 'rest'), end(9, 8, 'rest')]).toEqual([true, false, true, false, false, true])
  }) // prettier-ignore
})

describe('growth', () => {
  test('the greenhouse sprouts after the next finished room, not at once', () => {
    const L = story(2, '', (G) => void (G.af!.pend = ['kitchen']))
    expect(L.k.garden).toEqual([])
    L.go(30)
    expect(L.k.garden).toEqual([])
    L.jump(3)
    expect(L.k.garden).toEqual(['kitchen'])
    expect(L.k.pend).toEqual([])
  })
  test('all supplied recordings of climbs reach the next room', () => {
    for (const b of D.branches) {
      const id = `climb-${b.id}`
      expect(existsSync(`tools/fixtures/after/${id}.json`), id).toBe(true)
      const t = read(id)
      const G = play(F, t)
      expect(stateDigest(G), id).toBe(t.digest)
    }
  })
  test('no form is active outside its time', () => {
    const L = drill('training', 'training')
    expect(modifiers((L as Lab).a.s).damage).toBe(1)
  })
})
