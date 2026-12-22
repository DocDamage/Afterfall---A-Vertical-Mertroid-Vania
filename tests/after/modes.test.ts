import { describe, expect, test } from 'vitest'
import {
  ARENA_TICKS,
  better,
  claimDaily,
  climbRoute,
  donors,
  fitsSeed,
  modeLock,
  readCode,
  reportBack,
  rushRoute,
  shareCode,
} from '../../src/afterfall/modes.ts'
import { challenge } from '../../src/afterfall/kit/rules.ts'
import { HY } from '../../src/sim/kit.ts'
import { stateDigest } from '../../src/input/trace.ts'
import { attempt, D, drill, F, full, Lab } from './util.ts'

const kill = (L: Lab) => {
  L.go(900, {}, 0, (r) => {
    r.R.hp = 6
    return !!r.R.boss && !['intro', 'phase'].includes(r.R.boss.mode)
  })
  const b = L.R.boss!
  b.hp = 1
  b.phase = Math.max(b.phase, F.bosses[b.id]?.thresholds.length ?? 2)
  for (let i = 0; i < 40 && (L.R.boss?.mode as string) !== 'dead' && !L.R.over; i++) {
    L.R.hp = 6
    L.P.atk = null
    L.put(b.x - 1.6, b.y)
    L.P.face = 1
    L.go(3, { strike: true }).go(50)
    if (L.R.boss) L.R.boss.hp = Math.min(L.R.boss.hp, 1)
  }
} // prettier-ignore

describe('the ten modes', () => {
  test('open at their written point', () => {
    const G = full()
    G.profile.clears = 0
    G.profile.quantum = false
    G.af!.p.wins = []
    G.af!.p.modeClears = []
    expect(D.modes.filter((m) => !modeLock(G, m.id)).map((m) => m.id)).toEqual(['expedition'])
    G.af!.p.wins = ['limbo', 'greed']
    expect(D.modes.filter((m) => !modeLock(G, m.id)).map((m) => m.id).sort()).toEqual(['daily', 'expedition', 'style'])
    G.profile.clears = 1
    expect(modeLock(G, 'nightmare')).toBe('Finish New Game+ first.')
    expect(modeLock(G, 'rush')).toBe('')
  })
  test('never write into the story save while they run', () => {
    for (const m of D.modes) {
      const main = full()
      const before = JSON.stringify(main)
      const L = attempt(m.id, {}, main)
      L.go(300, { right: true, strike: true })
      expect(JSON.stringify(main), m.id).toBe(before)
      expect(L.R.af!.ch!.mode).toBe(m.id)
    }
  })
  test('repeat exactly from the same seed', () => {
    for (const m of D.modes) {
      const one = attempt(m.id, { seed: 77 }).go(600, { right: true })
      const two = attempt(m.id, { seed: 77 }).go(600, { right: true })
      expect(stateDigest(one.G), m.id).toBe(stateDigest(two.G))
    }
  })
  test('a result is counted once and rewards are never taken back', () => {
    const main = full()
    const L = attempt('rush', {}, main)
    L.a.ch!.over = 'won'
    L.R.act = 5000
    expect(reportBack(main, L.G)).toBe(true)
    expect(reportBack(main, L.G)).toBe(false)
    expect(main.af!.best.rush).toMatchObject({ runs: 1, clears: 1, ticks: 5000 })
    expect(main.profile.titles).toContain('Unbroken')
    const slow = attempt('rush', {}, main)
    slow.R.id = 'rush-2'
    slow.a.ch!.over = 'won'
    slow.R.act = 9000
    reportBack(main, slow.G)
    expect(main.af!.best.rush).toMatchObject({ runs: 2, clears: 2, ticks: 5000 })
    const soft = attempt('rush', {}, main)
    soft.R.id = 'rush-3'
    Object.assign(soft.a.ch!, { over: 'won', assisted: true })
    soft.R.act = 100
    reportBack(main, soft.G)
    expect(main.af!.best.rush!.ticks).toBe(5000)
    expect(main.af!.best['rush.assisted']!.ticks).toBe(100)
  })
  test('New Game+ keeps the kit, reverses waves, adds armor and hits harder', () => {
    const L = attempt('plus')
    expect(L.G.profile.weapons).toHaveLength(4)
    expect(L.k.p.letters).toEqual([])
    L.jump(2)
    L.put(0, L.ctx().geo.gate!.y + HY).go(500, {}, 0, (r) => r.R.foes.filter((f) => f.tag === 'required').length > 0)
    const req = L.ctx().geo.spawns.filter((s) => s.tag === 'required')
    const foe = L.R.foes.find((f) => f.tag === 'required')!
    const i = req.findIndex((s) => s.i === foe.seq)
    expect(foe.kind).toBe(req[req.length - 1 - i]!.kind)
    expect(foe.max).toBe(Math.ceil(Math.ceil(F.enemies[foe.kind]!.hp * (L.ctx().st.q.hp ?? 1)) * 1.25))
    expect(Object.keys(L.a.feint).filter((k) => k.startsWith('armor:'))).toHaveLength(1)
    expect(challenge('plus', 1, '')).toMatchObject({ hp: 1.25, hitAdd: 1 })
  })
  test('Boss Rush: ten guardians in order, two health after each, a marathon with every known extra', () => {
    const k = full().af!
    expect(rushRoute(k, false).map((r) => r.split('.')[0])).toEqual([...D.branches.map((b) => b.from), 'nadir'])
    const long = rushRoute(k, true)
    expect(long.length).toBeGreaterThanOrEqual(10 + 3 + 8)
    const L = attempt('rush')
    kill(L)
    L.R.hp = 3
    L.go(200, {}, 0, (r) => r.R.ask === 'af.next')
    expect(L.R.ask).toBe('af.next')
    expect(L.a.ch!.split).toHaveLength(1)
    expect(L.cmd({ type: 'af', do: 'next' }).ok).toBe(true)
    expect(L.R.ord).toBe(1)
    expect(L.R.boss).not.toBeNull()
  })
  test('Ascension climbs nine shafts, ends at the bridge and never goes higher', () => {
    const r = climbRoute()
    expect(r.filter((x) => x.startsWith('return.'))).toHaveLength(9)
    expect(r.at(-1)).toBe('bridge')
    const L = attempt('ascent')
    L.jump(r.indexOf('return.lake') >= 0 ? r.indexOf(r.find((x) => x.startsWith('return.'))!) : 1)
    L.go(60)
    const hp = L.R.hp
    const cam = L.R.cam
    L.put(0, L.R.cam - 11).go(4)
    expect(L.said('climb.fall')).toBe(1)
    expect(L.R.hp).toBe(hp - 1)
    expect(L.R.cam).toBeGreaterThanOrEqual(cam - 12)
    const top = attempt('ascent')
    top.jump(r.length - 1)
    top.go(30)
    expect(top.R.ord).toBe(r.length - 1)
    top.go(400, { up: true, jump: true })
    expect(top.R.ord).toBe(r.length - 1)
  })
  test('Daily: one official attempt for each UTC day, one seed for everybody', () => {
    const main = full()
    const k = main.af!
    expect(claimDaily(k, '2026-12-22', 1)).toBe(true)
    expect(claimDaily(k, '2026-12-22', 1)).toBe(false)
    expect(claimDaily(k, '2026-12-23', 2)).toBe(true)
    const a = attempt('daily', { seed: 1, official: true })
    const b = attempt('daily', { seed: 999 })
    expect(a.R.seed).toBe(b.R.seed)
    expect(a.R.route).toHaveLength(9)
    expect(a.G.profile.weapon).toBe('scythe')
    expect(a.G.profile.ranks.every((r) => r === 0)).toBe(true)
    b.a.ch!.over = 'won'
    b.a.ch!.split = [1, 2, 3]
    reportBack(main, b.G)
    expect(main.profile.titles).not.toContain('Daybreak')
    expect(() => challenge('daily', 1, '', '2026-02-30')).toThrow()
  })
  test('Hardcore: death ends it, no Echo, no second try', () => {
    const L = attempt('hardcore')
    expect(L.cmd({ type: 'phase' }).ok).toBe(false)
    L.R.hp = 0
    L.go(400, {}, 0, (r) => !!r.a.ch!.over)
    L.R.over ||= 'dead'
    expect(L.G.profile.echo).toBeNull()
    expect(L.a.ch!.suspends).toBe(1)
  })
  test('Expedition: half damage rounded up, bells secure all, nine letters come home', () => {
    const main = full()
    main.af!.p.letters = ['bellspring']
    main.af!.p.choices = { bellspring: 0 }
    const L = attempt('expedition', {}, main)
    expect(L.ctx().st.bank).toBe(1)
    expect(F.x!.wound(L.ctx(), { kind: 'touch' } as never, 3)).toBe(2)
    L.k.p.letters = D.branches.map((b) => b.id)
    L.k.p.choices = Object.fromEntries(D.branches.map((b) => [b.id, 1]))
    L.a.ch!.over = 'won'
    reportBack(main, L.G)
    expect(main.af!.p.letters).toHaveLength(9)
    expect(main.af!.p.choices.bellspring).toBe(0)
    expect(main.af!.p.choices.mint).toBe(1)
  })
  test('Style Trials: ninety seconds, endless enemies, the best score of each arena stays', () => {
    const L = attempt('style')
    expect(ARENA_TICKS).toBe(90 * 120)
    L.go(200)
    expect(L.R.foes.length).toBe(2)
    L.a.s.style = 777
    L.a.ch!.clock = ARENA_TICKS - 2
    L.go(4)
    expect(L.R.ask).toBe('af.arena')
    expect(L.a.ch!.score[0]).toBeGreaterThanOrEqual(777)
    expect(L.cmd({ type: 'af', do: 'round', i: 1 }).ok).toBe(true)
    expect(L.R.ord).toBe(1)
    expect(L.a.s.style).toBe(0)
  })
  test('Randomizer: every seed is a fair exchange and mandatory unlocks stay', () => {
    for (let s = 1; s < 60; s++) {
      const list = donors(s)
      expect(new Set(list).size).toBe(9)
      if (fitsSeed(F, s)) expect(list.every((d) => F.rooms[`${d}.trial`])).toBe(true)
    }
    const L = attempt('random', { seed: 9 })
    expect(fitsSeed(F, L.a.ch!.picked)).toBe(true)
    expect(L.R.route.slice(0, 46)).toEqual(attempt('hardcore', { seed: 9 }).R.route.slice(0, 46))
  })
  test('Infinite: six health, a free weapon, no ranks, wounds are carried', () => {
    const L = attempt('infinite', { weapon: 'razor' })
    expect(L.R.weapon).toBe('razor')
    expect(L.R.mode).toBe('quantum')
    expect(L.ctx().st.maxHp).toBe(6)
    L.R.hp = 2
    L.go(3)
    L.jump(5)
    expect(L.R.hp).toBe(3)
    expect(L.cmd({ type: 'rank', i: 0, owned: 0 }).ok).toBe(false)
  })
  test('Nightmare: every third guardian attack is answered by another after a short rest', () => {
    const L = attempt('nightmare')
    L.jump(4)
    L.go(4000, {}, 0, (r) => {
      r.R.hp = 6
      return r.said('nightmare.pair') > 0
    })
    expect(L.said('nightmare.pair')).toBeGreaterThan(0)
    expect(L.R.boss!.n).toBeLessThanOrEqual(60)
  })
  test('practice is a copy: nothing in it reaches the save', () => {
    const main = full()
    const before = JSON.stringify(main)
    const L = drill('training', 'training')
    L.go(600, { strike: true })
    expect(JSON.stringify(main)).toBe(before)
    expect(L.G.af!.queue).toEqual([])
    expect(reportBack(main, L.G)).toBe(false)
  })
  test('shared codes are read as data', () => {
    const c = shareCode('rush', F.revision, 4242)
    expect(readCode(c)).toEqual({ mode: 'rush', rev: F.revision.slice(0, 8), seed: 4242 })
    for (const bad of ['', 'AF1-none-aaaaaaaa-1', 'AF1-rush-<script>-1', `${c}zzzzzz`, 'AF1-rush-aaaaaaaa-zzzzzzz']) expect(readCode(bad), bad).toBeNull()
  })
  test('ranking compares like with like', () => {
    const b = (o: object) => ({ runs: 1, clears: 1, ticks: 100, hits: 0, score: 1, assisted: false, ...o })
    expect(better(b({ ticks: 100 }), b({ ticks: 99 }), 'rush')).toBe(true)
    expect(better(b({ ticks: 100, hits: 1 }), b({ hits: 0 }), 'rush')).toBe(true)
    expect(better(b({ score: 12 }), b({ score: 13, ticks: 9000 }), 'infinite')).toBe(true)
    expect(better(b({ score: 3 }), b({ score: 2, ticks: 1 }), 'daily')).toBe(false)
  })
}) // prettier-ignore
