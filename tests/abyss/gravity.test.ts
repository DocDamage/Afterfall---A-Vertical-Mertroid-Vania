import { FAMILY } from '../../src/unbound/state.ts'
import { beginArena } from '../../src/abyss/arena.ts'
import { ending } from '../../src/abyss/letters.ts'
import { advice } from '../../src/abyss/styles.ts'
import { Bot } from '../../tools/abyss/bot.ts'
import { hurtBoss } from '../../src/sim/boss.ts'
import { expect, test } from 'vitest'
import { A, Deep, fresh, deep, readBack } from './util.ts'
import { startRun } from '../../src/meta/profile.ts'
import { applyCommand } from '../../src/meta/commands.ts'
import { checkRun } from '../../src/save/shape.ts'
import { starts } from '../../src/abyss/state.ts'
import { fragile, aftermath } from '../../src/abyss/gravity.ts'
import { BIT } from '../../src/input/frame.ts'
import { unit } from '../../src/unbound/arts.ts'
import { emit, weaponPower } from '../../src/sim/kit.ts'
import { obstacle } from '../../src/abyss/course.ts'
import type { Plunge } from '../../src/abyss/commands.ts'
readBack()
function game(tuning?: 1 | 2 | 3) {
  const G = fresh()
  startRun(A, G, {
    id: 'fall',
    mode: 'campaign',
    start: 0,
    seed: 22,
    af: { gravity: true, ...(tuning ? { tuning } : {}) },
  })
  return new Deep(G)
}
test.each(FAMILY)('new campaign power for %s preserves older saves and art scaling', (w) => {
  const old = game(),
    previous = game(1),
    current = game(3)
  const expected: Record<string, number> = { whip: 18, gauntlets: 15, razor: 21 }
  const weapon = w as typeof old.R.weapon
  old.R.weapon = previous.R.weapon = current.R.weapon = weapon
  const base = A.weapons[weapon].damage
  const power = expected[w] ?? base
  expect(weaponPower(A, old.R)).toBe(base)
  expect(weaponPower(A, previous.R)).toBe(power)
  expect(weaponPower(A, current.R)).toBeCloseTo(power * 1.05)
  expect(Math.round(weaponPower(A, current.R))).toBeGreaterThan(power)
  expect(unit(current.ctx())).toBeCloseTo(power * 1.05 * current.ctx().st.dmg)
  expect(A.weapons[weapon].damage).toBe(base)
  expect(JSON.parse(JSON.stringify(current.dive)).sin.tuning).toBe(3)
})
const cmd = (d: Deep, act: Plunge, n = 0) => applyCommand(d.G, { type: 'af', do: 'abyss', act, n }, A).ok
test('legacy runs stay unchanged, new vows persist and reject invalid values', () => {
  expect(deep().dive.sin).toBeUndefined()
  const d = game()
  expect(cmd(d, 'vow', 5)).toBe(true)
  expect(cmd(d, 'vow', 7)).toBe(false)
  expect(d.chart.memory!.vow).toBe(5)
  d.put(8).go(3)
  expect(cmd(d, 'pact', 1)).toBe(true)
  expect(cmd(d, 'pact', -1)).toBe(false)
  expect(checkRun(A, d.G.profile, d.R, d.G.af).errors).toEqual([])
})
test('all circles load, record visits and survive save round trips', () => {
  const d = game()
  for (let i = 0; i < 9; i++) {
    d.put(starts[i]! + 10).go(55)
    expect(d.dive.sin!.met).toBe(i)
    expect(checkRun(A, d.G.profile, d.R, d.G.af).errors).toEqual([])
  }
  expect(d.chart.memory!.visited.length).toBeGreaterThanOrEqual(9)
})
test('long drop impacts launch enemies, break ordinary shelves and never breach a gate', () => {
  const d = game()
  const n = Array.from({ length: 90 }, (_, i) => i + 4).find(fragile)!
  expect(n).toBeDefined()
  d.put(n)
  const f = d.post()
  d.dive.sin!.distance = 22
  d.go(1, {}, BIT.down)
  expect(f.hp).toBeLessThan(400)
  expect(d.chart.memory!.ruins).toContain(n)
  const gate = d.s.gate
  d.put(gate)
  d.dive.sin!.distance = 30
  d.go(1, {}, BIT.down)
  expect(d.chart.memory!.ruins).not.toContain(gate)
})
test('shelter, practice and guardian interludes preserve the underlying arena', () => {
  const d = game().put(5).go(1).jump(5)
  d.R.pouch = 20
  expect(cmd(d, 'camp')).toBe(true)
  expect(cmd(d, 'camp')).toBe(false)
  expect(cmd(d, 'train')).toBe(true)
  const hp = d.R.hp
  d.go(420)
  expect(d.dive.sin!.course).toBe(0)
  expect(d.R.hp).toBe(hp)
  d.jump(4).go(1)
  const S = d.ctx()
  S.R.boss!.phase = 1
  delete d.dive.sin!.living // legacy passage recording
  emit(S, 'phase', 'limbo')
  aftermath(S)
  const g = d.dive.sin!
  expect(g.course).toBe(1)
  for (let i = 0; i < 525; i++) {
    const o = obstacle(g, d.R.ord)
    d.go(1, {}, (g.target < o.x ? BIT.right : BIT.left) | (o.t === 72 ? BIT.strike : 0))
  }
  expect(g.marks).toBe(5)
  expect(g.course).toBe(0)
  expect(d.R.boss!.id).toBe('limbo')
})
test('perfect shade parries and executions give their respective rewards', () => {
  const d = game()
  cmd(d, 'vow', 4)
  const S = d.ctx()
  emit(S, 'parry', 'shade')
  emit(S, 'af', 'parry.perfect')
  emit(S, 'af', 'execute.strike')
  aftermath(S)
  expect(d.dive.sin!.grace).toBe(1200)
  expect(d.R.soul).toBe(100)
})

test('a deliberate long dive spawns the flock and the next seal still stops the fall', () => {
  const d = game()
  const n = Array.from({ length: 16 }, (_, i) => i + 9).find(fragile)!
  d.put(n)
  d.P.inv = 1500
  d.go(1, {}, BIT.down | BIT.flood)
  expect(d.dive.sin!.flight).toBeGreaterThan(n)
  expect(d.R.foes.some((f) => f.tag === 'flock')).toBe(true)
  const gate = d.s.gate
  let speed = 0
  for (let i = 0; i < 950 && d.dive.sin!.flight; i++) {
    d.go(1, {}, BIT.down)
    speed = Math.max(speed, -d.P.vy)
  }
  expect(speed).toBeGreaterThan(40)
  expect(d.dive.sin!.flight).toBe(0)
  expect(d.P.y).toBeGreaterThanOrEqual(-gate * 5)
  expect(d.R.foes.some((f) => f.tag === 'flock')).toBe(false)
})
test('a guard miss opens the Glass Halo penalty and clean ordinary strikes do not', () => {
  const d = game()
  cmd(d, 'vow', 6)
  d.put(7).go(60, {}, BIT.strike)
  expect(d.dive.sin!.miss).toBe(0)
  d.go(80).go(1, {}, BIT.parry).go(26)
  expect(d.dive.sin!.miss).toBeGreaterThan(0)
})
test('Treachery raises a rival after a hostile choice and a grave wisp at a previous death', () => {
  const d = game().put(9).go(1)
  expect(cmd(d, 'pact', -1)).toBe(true)
  d.chart.memory!.dead.push(5264)
  d.put(5264).go(2)
  expect(d.R.foes.map((f) => f.tag)).toEqual(expect.arrayContaining(['scavenger', 'fallen']))
})
test.each([0, 1, 2, 3, 4, 5, 6, 7, 8])('circle %i can reach and release its opening seal', (c) => {
  const d = game().put(starts[c]!)
  const bot = new Bot()
  const gate = d.s.gate
  for (let i = 0; i < 3500 && d.s.gate === gate; i++) d.press(bot.next(d.G))
  expect(d.chart.seals[c]).toBe(gate)
})
test('a real phase change checkpoints the passage and retains the retry preference', () => {
  const d = game().jump(4).go(1)
  const b = d.R.boss!
  b.mode = 'stagger'
  b.n = 20
  expect(hurtBoss(d.ctx(), b.max, 0, b.y)).toBe(true)
  expect(b.phase).toBe(1)
  // Enter via the normal end of an attack so that the transition event reaches the game loop.
  b.phase = 0
  b.pend = true
  b.mode = 'recover'
  b.key = A.bosses[b.id]!.phases[0]![0]!
  b.t = b.n
  d.go(1)
  expect(d.dive.sin!.arena?.t).toBe(0)
  expect(cmd(d, 'retry', 1)).toBe(true)
  d.go(550)
  d.R.over = 'dead'
  expect(applyCommand(d.G, { type: 'phase' }, A).ok).toBe(true)
  expect(d.chart.memory!.auto).toBe(true)
  expect(d.dive.sin!.arena?.t).toBe(0)
  expect(d.R.boss?.phase).toBe(1)
})
test.each(FAMILY)('%s lands an opening attack in Gravity of Sin', (w) => {
  const d = game(2).put(10).go(2)
  d.R.weapon = w as typeof d.R.weapon
  d.P.face = 1
  const f = d.post(1.4)
  d.go(2, {}, BIT.strike).go(70)
  expect(f.hp).toBeLessThan(f.max)
  expect(advice(w)).toBeTruthy()
  expect(d.R.hp).toBeGreaterThan(0)
})
test.each([4, 9, 14, 19, 24, 29, 34, 39, 44, 46])('live arena %i retains combat, movement and save data', (ord) => {
  const d = game().jump(ord).go(1)
  const b = d.R.boss!
  beginArena(d.ctx(), d.dive.sin!)
  d.go(110, {}, BIT.right)
  expect(d.dive.sin!.arena!.t).toBeGreaterThanOrEqual(80)
  expect(d.dive.sin!.course).toBe(0)
  expect(d.P.g).toBe(ord === 24 ? -1 : 1)
  expect(d.R.shots.length + d.ev.filter((e) => e.kind === 'hurt' || e.kind === 'parry').length).toBeGreaterThan(0)
  expect(checkRun(A, d.G.profile, d.R, d.G.af).errors).toEqual([])
  if (ord === 19 || ord === 44) expect(d.ctx().sups).toHaveLength(6)
  if (ord === 14) expect(d.ctx().sups[0]!.y).toBeCloseTo(b.y - b.size / 2)
  if (ord === 46) expect(d.ctx().sups).toHaveLength(0)
  expect(b.hp).toBeGreaterThan(0)
})
test('settlers repair their own circle and do not charge twice', () => {
  const d = game().put(8).go(2)
  d.chart.memory!.ruins.push(18, 714)
  d.jump(5).go(1)
  d.R.pouch = 80
  expect(cmd(d, 'camp')).toBe(true)
  for (const id of [0, 1, 2]) {
    expect(cmd(d, 'project', id)).toBe(true)
    expect(cmd(d, 'project', id)).toBe(false)
  }
  expect(d.R.pouch).toBe(10)
  expect(d.chart.memory!.ruins).toEqual([714])
})
test('five signed letters change the outcome even after a betrayal', () => {
  const d = game(),
    m = d.chart.memory!
  const seen = [ending(m)]
  for (let i = 0; i < 6; i++) {
    d.put(starts[i]! + 8).go(2)
    expect(cmd(d, 'pact', i === 1 ? -1 : 1)).toBe(true)
    seen.push(ending(m))
  }
  expect(m.signed).toEqual([0, 2, 3, 4, 5])
  expect(new Set(seen).size).toBe(4)
})
test('an allied Courier intervenes once and the enemy survives the rescue', () => {
  const d = game().put(8).go(1)
  expect(cmd(d, 'pact', 1)).toBe(true)
  const foe = d.post(1.6)
  d.R.hp = 2
  d.go(2)
  expect(foe.hp).toBe(352)
  expect(d.dive.sin!.rescue).toBeGreaterThan(1750)
  expect(d.P.inv).toBeGreaterThan(75)
})
test('the rival can be beaten with ordinary strikes in Treachery', () => {
  const d = game().put(9).go(1)
  expect(cmd(d, 'pact', -1)).toBe(true)
  d.put(starts[8]! + 14).go(2)
  const m = d.chart.memory!
  for (let i = 0; i < 2000 && !d.R.over && !m.duel; i++) {
    const f = d.R.foes.find((f) => f.tag === 'fallen')
    if (!f) break
    const dx = f.x - d.P.x
    d.go(1, {}, (Math.abs(dx) > 1.2 ? (dx > 0 ? BIT.right : BIT.left) : 0) | (i % 10 === 0 ? BIT.strike : 0))
  }
  expect(m.duel).toBe(true)
  expect(ending(m)).toContain('last post')
  expect(d.R.pouch).toBeGreaterThanOrEqual(100)
})
