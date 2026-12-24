import { expect, test } from 'vitest'
import { hiddenId } from '../../src/afterfall/bosses.ts'
import { SIDE } from '../../src/afterfall/state.ts'
import type { Plunge } from '../../src/abyss/commands.ts'
import { annexes, TRIALS } from '../../src/abyss/road/annex.ts'
import { DENS, FAR, loose, noTravel, stops } from '../../src/abyss/road/ways.ts'
import { enterStage, solve, stageHere, stageOf } from '../../src/abyss/road/road.ts'
import { stages } from '../../src/abyss/road/stages.ts'
import { giants } from '../../src/abyss/road/giants.ts'
import { CRAFT_COST, HUNTS, quests, taleOf, tales } from '../../src/abyss/road/tales.ts'
import { chapelOf, circleAt, endOf, ordAt, starts } from '../../src/abyss/state.ts'
import { applyCommand } from '../../src/meta/commands.ts'
import { startRun } from '../../src/meta/profile.ts'
import { aftermath } from '../../src/abyss/gravity.ts'
import { checkRun } from '../../src/save/shape.ts'
import { hurtBoss } from '../../src/sim/boss.ts'
import { BIT } from '../../src/input/frame.ts'
import { A, Deep, fresh, readBack } from './util.ts'

readBack()
const af = { gravity: true, tuning: 3 as const, giants: true, road: true }
function game(more: object = {}, G = fresh()) {
  startRun(A, G, { id: 'road', mode: 'campaign', start: 0, seed: 22, af: { ...af, ...more } })
  return new Deep(G)
}
const cmd = (d: Deep, act: Plunge, n = 0, id = '') =>
  applyCommand(d.G, { type: 'af', do: 'abyss', act, n, ...(id ? { id } : {}) }, A)
const road = (d: Deep) => d.dive.sin!.road!
const atlas = (d: Deep) => d.chart.atlas!
/** Solves the stage around the courier the way a finished machine does. */
function finish(d: Deep) {
  for (let i = 0; i < 200 && !road(d).live; i++) d.go(1)
  const S = d.ctx()
  const st = stageHere(S)!
  solve(S, st, road(d).live!)
  return st
}
const sound = (d: Deep) => expect(checkRun(A, d.G.profile, d.R, d.G.af).errors).toEqual([])
const kill = (d: Deep) => {
  for (let i = 0; i < 9000 && d.R.boss && d.R.boss.mode !== 'dead'; i++) {
    d.R.hp = 6
    if (d.R.boss.mode !== 'intro' && d.R.boss.mode !== 'phase') hurtBoss(d.ctx(), 60, 0, 0)
    d.go(1)
    if (d.R.over) break
  }
}

test('every stage stands on rows of its own, inside of one circle', () => {
  expect(stages).toHaveLength(45)
  const taken = new Set<number>()
  for (const s of stages) {
    expect(circleAt(s.first)).toBe(s.c)
    expect(s.last).toBeLessThan(endOf(s.c))
    for (let n = s.first; n <= s.last; n++) {
      expect(taken.has(n), `${s.id} ${n}`).toBe(false)
      taken.add(n)
    }
    expect(s.way.length, s.id).toBeGreaterThan(0)
  }
  expect(giants).toHaveLength(27)
  for (const q of giants) expect(taken.has(q.row), `giant ${q.row}`).toBe(false)
  for (let c = 0; c < 9; c++) expect(taken.has(chapelOf(c)), `chapel ${c}`).toBe(false)
})
test('every circle has a pilgrim, a hidden door, a fork, an errand, a hunt and a trial', () => {
  for (let c = 0; c < 9; c++) {
    const mine = stages.filter((s) => s.c === c)
    expect(
      mine.flatMap((s) => s.folk).filter((f) => f.look === `pilgrim${c}`),
      `pilgrim ${c}`,
    ).toHaveLength(1)
    expect(
      mine.flatMap((s) => s.folk).filter((f) => f.look === 'door'),
      `door ${c}`,
    ).toHaveLength(1)
    expect(
      mine.some((s) => s.way.length > 1),
      `fork ${c}`,
    ).toBe(true)
    expect(DENS[c]!.c).toBe(c)
    expect(stageOf(TRIALS[c]!)!.c).toBe(c)
    expect(A.bosses[c < 8 ? `hidden.${HUNTS[c]}` : HUNTS[c]!], HUNTS[c]).toBeDefined()
  }
  for (const s of [...stages, ...annexes])
    for (const f of s.folk)
      if (!/^(leave|door\.|quest\.)/.test(f.id)) expect(taleOf(f.id), `${s.id} ${f.id}`).toBeDefined()
  expect(tales.length).toBeGreaterThanOrEqual(20)
  expect(quests).toHaveLength(3)
})
test('older descents know nothing of the road', () => {
  const d = game({ road: false })
  expect(d.dive.sin!.road).toBeUndefined()
  expect(cmd(d, 'gift', 1).ok).toBe(false)
  d.put(8).go(30)
  expect(stageHere(d.ctx())).toBeNull()
})
test('the last circle runs from the camps to the letter and reopens the world', () => {
  const d = game()
  road(d).beaten = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  d.jump(46).go(2)
  const seen: string[] = []
  for (const id of ['camps', 'crossing', 'deep', 'memory1', 'memory2', 'memory3']) {
    expect(d.R.af!.side).toBe(`rd.nadir.${id}`)
    const st = stageHere(d.ctx())!
    expect(d.P.g).toBe(st.g ?? 1)
    sound(d)
    d.go(5)
    seen.push(finish(d).id)
    // The open floor leads on by itself.
    d.P.x = d.P.px = 0
    d.P.y = d.P.py = st.by! + st.pieces[0]!.y - (st.g ?? 1) * 6
    d.P.sup = null
    d.go(3)
  }
  expect(seen).toHaveLength(6)
  expect(d.R.ord).toBe(46)
  expect(d.P.g).toBe(1)
  expect(d.R.boss?.id).toBe('nadir')
  const gravity = new Set<number>()
  const arenas = new Set<number>()
  for (let i = 0; i < 20000 && d.R.boss?.mode !== 'dead'; i++) {
    d.R.hp = 6
    const b = d.R.boss!
    if (b.mode !== 'intro' && b.mode !== 'phase' && i % 20 === 0) {
      const S = d.ctx()
      hurtBoss(S, 40, 0, 0)
      if (S.ev.some((e) => e.kind === 'phase')) aftermath(S)
    }
    d.go(1)
    gravity.add(d.P.g)
    if (d.dive.sin!.arena) arenas.add(d.dive.sin!.arena.c)
  }
  expect([...arenas]).toEqual([4, 8])
  expect(gravity.has(-1)).toBe(true)
  expect(d.R.over).toBeFalsy()
  d.go(260)
  expect(d.R.af!.side).toBe('rd.nadir.home')
  expect(d.P.g).toBe(1)
  sound(d)
  finish(d)
  d.go(2)
  expect(d.R.over).toBe('won')
  expect(d.G.profile.quantum).toBe(true)
  expect(d.G.profile.clears).toBe(1)
  expect(atlas(d).world!.solved).toContain('nadir.home')
  sound(d)
  expect(applyCommand(d.G, { type: 'finish' }, A).ok).toBe(true)
  expect(d.G.profile.clears).toBe(1)
  // The finished world opens again with everything that was won.
  const e = game({ again: true }, d.G)
  expect(road(e).beaten).toHaveLength(9)
  expect(road(e).solved).toContain('nadir.memory3')
  expect(stops(e.G).filter((s) => s.kind === 'rest')).toHaveLength(9)
  expect(noTravel(A, e.G)).toBe('')
  expect(cmd(e, 'travel', 4).ok).toBe(true)
  e.go(3)
  expect(e.R.ord).toBe(25)
  sound(e)
})
test('gifts and crafts belong to a sanctuary, and one of each is worn', () => {
  const d = game()
  expect(cmd(d, 'gift', 1).ok).toBe(false)
  d.jump(5).go(2)
  expect(cmd(d, 'gift', 1).ok).toBe(true)
  expect(atlas(d).gift).toBe('shock')
  expect(cmd(d, 'gift', 2).ok).toBe(true)
  expect(atlas(d).gift).toBe('glide')
  expect(cmd(d, 'gift', 5).ok).toBe(false)
  d.R.pouch = CRAFT_COST - 1
  expect(cmd(d, 'craft', 0).ok).toBe(false)
  d.R.pouch = CRAFT_COST
  expect(cmd(d, 'craft', 0).ok).toBe(true)
  expect(d.R.pouch).toBe(0)
  expect(cmd(d, 'craft', 1).ok).toBe(false)
  expect(cmd(d, 'craft', 0).ok).toBe(true)
  expect(atlas(d).craft).toBe('')
  expect(cmd(d, 'craft', 0).ok).toBe(true)
  expect(atlas(d).crafts).toEqual(['rend'])
  sound(d)
})
test('travel goes back to rested places and forward to the deepest one, and nothing closes again', () => {
  const d = game()
  expect(stops(d.G)).toEqual([])
  d.jump(5).go(2)
  d.jump(10).go(2)
  d.put(starts[2]! + 30).go(4)
  expect(road(d).far.row).toBeGreaterThanOrEqual(starts[2]! + 29)
  expect(cmd(d, 'travel', 0).ok).toBe(false)
  d.jump(10).go(2)
  const far = { ...road(d).far }
  expect(stops(d.G).map((s) => s.n)).toEqual([0, 1, FAR])
  expect(cmd(d, 'travel', 5).ok).toBe(false)
  expect(cmd(d, 'travel', 0).ok).toBe(true)
  d.go(3)
  expect(d.R.ord).toBe(5)
  expect(road(d).far).toEqual(far)
  sound(d)
  expect(cmd(d, 'travel', FAR).ok).toBe(true)
  d.go(3)
  expect(circleAt(starts[2]!)).toBe(2)
  expect(d.R.ord).toBeGreaterThanOrEqual(ordAt(starts[2]!))
  sound(d)
})
test('a hunt pays once and never touches the lists of older modes', () => {
  for (const n of [0, 8]) {
    const d = game()
    expect(cmd(d, 'hunt', n).ok).toBe(false)
    d.jump(5 + 5 * n).go(2)
    expect(cmd(d, 'hunt', n).ok).toBe(true)
    expect(d.R.ord).toBeGreaterThanOrEqual(SIDE)
    expect(!!hiddenId(d.R.boss)).toBe(n < 8)
    d.go(5)
    sound(d)
    kill(d)
    expect(d.R.boss!.mode).toBe('dead')
    d.go(400)
    expect(atlas(d).hunts).toEqual([n])
    if (n === 8) expect(d.R.ord).toBe(5 + 5 * n)
    expect(d.G.profile.bossClears).not.toContain(HUNTS[n])
    sound(d)
  }
})
test('a hunt can be left', () => {
  const d = game()
  d.jump(45).go(2)
  expect(cmd(d, 'hunt', 8).ok).toBe(true)
  d.go(30)
  expect(cmd(d, 'leave').ok).toBe(true)
  d.go(3)
  expect(d.R.ord).toBe(45)
  expect(road(d).side).toBe('')
})
test('hidden rooms and trials return to where they were entered', () => {
  const d = game()
  d.put(DENS[0]!.first).go(4)
  const home = d.R.ord
  expect(enterStage(d.ctx(), 'hidden.limbo')).toBe(true)
  d.go(4)
  sound(d)
  finish(d)
  expect(atlas(d).hidden).toEqual([0])
  expect(cmd(d, 'leave').ok).toBe(true)
  d.go(2)
  expect(d.R.ord).toBe(home)
  d.jump(5).go(2)
  expect(cmd(d, 'trial', 0).ok).toBe(true)
  d.go(40)
  finish(d)
  expect(atlas(d).trials[TRIALS[0]]).toBeGreaterThan(0)
  expect(cmd(d, 'leave').ok).toBe(true)
  d.go(2)
  expect(d.R.ord).toBe(5)
  expect(cmd(d, 'trial', 0).ok).toBe(true)
  d.go(40)
  expect(road(d).live!.done).toBe(false)
  sound(d)
})
test('a pilgrim is answered once, and the next one knows', () => {
  const d = game()
  const st = stages.find((s) => s.folk.some((f) => f.id === 'limbo.pilgrim'))!
  d.put(st.first).go(4)
  expect(cmd(d, 'tale', 0, 'lust.pilgrim').ok).toBe(false)
  expect(cmd(d, 'tale', 0, 'limbo.pilgrim').ok).toBe(true)
  expect(atlas(d).picks['limbo.pilgrim']).toBeUndefined()
  const aegis = d.R.aegis
  expect(cmd(d, 'tale', 1, 'limbo.pilgrim').ok).toBe(true)
  expect(d.R.aegis).toBe(aegis + 1)
  expect(cmd(d, 'tale', 2, 'limbo.pilgrim').ok).toBe(true)
  expect(atlas(d).picks['limbo.pilgrim']).toBe(1)
  const past = { m: d.chart.memory!, picks: atlas(d).picks, quests: {} }
  expect(taleOf('lust.pilgrim')!.open(past)).not.toBe(taleOf('lust.pilgrim')!.open({ ...past, picks: {} }))
  sound(d)
})
test('a stretch can be passed after three slips, and a retry keeps the diary', () => {
  const d = game()
  const st = stages[0]!
  d.put(st.first).go(4)
  expect(stageHere(d.ctx())?.id).toBe(st.id)
  expect(cmd(d, 'skip').ok).toBe(false)
  atlas(d).diaries[0]!.stages[st.id]!.back = 3
  expect(cmd(d, 'skip').ok).toBe(true)
  expect(road(d).solved).toContain(st.id)
  d.go(4)
  const before = atlas(d).diaries[0]!.parts.reduce((n, p) => n + p.t, 0)
  expect(typeof d.R.check).toBe('string')
  d.R.over = 'dead'
  expect(applyCommand(d.G, { type: 'phase' }, A).ok).toBe(true)
  expect(atlas(d).diaries[0]!.parts.reduce((n, p) => n + p.t, 0)).toBe(before)
  expect(road(d).solved).toContain(st.id)
  sound(d)
})
test('the map lists what is still open', () => {
  const d = game()
  expect(loose(d.G, 0)).toEqual([])
  d.jump(5).go(3)
  const kinds = loose(d.G, 0).map((q) => q.kind)
  for (const k of ['chapel', 'hidden', 'hunt', 'trial', 'tale', 'quest']) expect(kinds).toContain(k)
  expect(loose(d.G, 3)).toEqual([])
})
test.each([1, 2])('one save can finish the map, whichever way the pilgrims are answered (%i)', (answer) => {
  const d = game()
  road(d).beaten = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  road(d).far = { ord: ordAt(5999), row: 5999 }
  const k = atlas(d)
  const open = () => starts.slice(0, 9).flatMap((_, c) => loose(d.G, c))
  const doors = open().filter((q) => q.kind === 'chapel')
  expect(doors.length).toBeGreaterThan(80)
  for (const q of doors) d.chart.chapels.push(q.row!)
  for (let c = 0; c < 9; c++) {
    k.hidden.push(c)
    k.hunts.push(c)
    k.trials[TRIALS[c]!] = 4000
    k.picks[stages.flatMap((s) => (s.c === c ? s.folk : [])).find((f) => f.id.endsWith('.pilgrim'))!.id] = answer
  }
  for (const q of quests) k.quests[q.id] = 3
  expect(open()).toEqual([])
  sound(d)
})
test.each(['first', 'finished'])('every chapel on the list has a door that opens in the %s world', (kind) => {
  const world = () => {
    const d = game()
    road(d).far = { ord: ordAt(5999), row: 5999 }
    if (kind === 'first') return d
    road(d).beaten = [0, 1, 2, 3, 4, 5, 6, 7, 8]
    road(d).solved = stages.map((s) => s.id)
    d.dive.sin!.giants = giants.map((g) => g.row)
    return d
  }
  const d = world()
  const rows = starts.slice(0, 9).flatMap((_, c) => loose(d.G, c).flatMap((q) => (q.kind === 'chapel' ? [q.row!] : [])))
  expect(rows.length).toBeGreaterThan(80)
  const wrong: string[] = []
  for (const n of rows) {
    const e = world()
    e.put(n).press(0, 60).press(BIT.interact, 2)
    if (!e.R.af!.side.startsWith('ab.chapel')) wrong.push(`${n} ${e.R.p.sup} ${e.R.ord}`)
  }
  expect(wrong).toEqual([])
})
