import { den, pilgrim, Plan, zone } from './plan.ts'
import type { Stage } from './types.ts'

/** Heresy teaches the mirror: its light shows which floors are only painted. */
export const heresy: Stage[] = []
const add = (p: Plan) => void heresy.push(p.s)
type Row = readonly [x: number, y: number, real: boolean]
/** Shelves that look alike. The painted ones lose their pale edge in the light of a mirror. */
const books = (p: Plan, ch: number, list: readonly Row[], w = 3.6) =>
  list.map(([x, y, real]) =>
    p.piece(x, y, w, { look: 'book', ...(real ? {} : { sham: true, tell: [ch, 0.5] as const }) }),
  )

{
  const p = new Plan('heresy.mirror', 5, [43, 55], {
    name: 'The First Mirror',
    goal: 'Turn the mirror and trust only what keeps its edge',
    tip: 'In the light a painted shelf turns red and broken. A real one keeps its pale edge.',
  }, { seal: true, mark: 'landmark' }) // prettier-ignore
  p.cp(-8, 52, 12)
  const a = p.lever(40)
  p.switch(-4, 53.5, a, 'next', 'mirror')
  p.deck(36, [[8, 12]], { look: 'net' })
  const t = books(p, a, [
    [1.4, 49, false],
    [1.4, 45, true],
    [7, 47, true],
    [12, 50, false],
  ])
  const [, , b1] = t as [number, number, number, number]
  const top = p.piece(12.2, 44, 3)
  p.sign(-10, 52, 'The net below forgives', 'safe')
  const low = p.cp(9, 22, 9)
  const b = p.lever(40)
  p.switch(12, 23.5, b, 'next', 'mirror')
  const u = books(p, b, [
    [1.6, 24.4, true],
    [1.6, 21, false],
    [-4.6, 27, true],
    [-4.6, 23.6, false],
    [-11, 24.4, false],
  ])
  p.pit('ash', -14, 4, 10)
  p.rock(-14, 8, 4, 10)
  const far = p.cp(-11, 29.6, 5.6)
  const seal = p.lever(60)
  p.switch(-12, 31.1, seal, 'next', 'mirror')
  p.loot('shard', 12, 46, 1)
  p.win([[seal, 0.99]])
  p.way(`s0`, `p${b1}`, `p${top}`, `p${low}`, `s1`, `p${u[0]}`, `p${u[2]}`, `p${far}`, `s2`)
  add(p)
}
{
  const p = new Plan('heresy.library', 5, [80, 92], {
    name: 'The Burning Library',
    goal: 'Cross the stacks before the fire reaches them',
    tip: 'Every reading room has a mirror. A glance costs a second, a false shelf costs more.',
  }, { half: 31, mark: 'arch' }) // prettier-ignore
  p.rock(-20, 37, 31, 39.4)
  p.rock(-31, 17, 20, 19.4)
  p.cp(0, 47, 10)
  const m1 = p.lever(30)
  p.switch(-3, 48.5, m1, 'set', 'mirror', { n: 1 })
  const f1 = p.run(1300, { zone: zone(-31, 40, -5, 60) })
  p.harm('fire1', 46, 49, 30, 20, 'fire', { move: [{ ch: f1, dx: -56 }], back: true, when: [[f1, 0.002]] })
  const a = books(p, m1, [
    [-8.4, 47.6, false],
    [-8.4, 44.4, true],
    [-14, 46.8, true],
    [-14, 43.4, false],
    [-19.6, 45, true],
    [-19.6, 48.4, false],
  ])
  const left = p.cp(-26.4, 45.6, 7)
  p.pit('ember1', -20, 24, 39.4)
  p.piece(19, 47, 12)
  p.loot('page', 23, 48.3)
  p.piece(-26, 38.6, 5)
  p.piece(-23.4, 32.6, 4)
  const turn = p.cp(-26, 26.4, 9)
  const m2 = p.lever(30)
  p.switch(-24, 27.9, m2, 'set', 'mirror', { n: 1 })
  const f2 = p.run(1700, { zone: zone(-20, 19, 31, 36) })
  p.harm('fire2', -47, 29, 30, 20, 'fire', { move: [{ ch: f2, dx: 58 }], back: true, when: [[f2, 0.002]] })
  const b = books(p, m2, [
    [-17, 26.6, true],
    [-17, 30, false],
    [-10.8, 28.6, true],
    [-10.8, 25, false],
    [-4.6, 26, false],
    [-4.6, 29.6, true],
    [1.6, 27, true],
    [1.6, 30.6, false],
    [7.8, 28.4, true],
    [7.8, 24.6, false],
    [14, 27, true],
  ])
  const right = p.cp(26.8, 27, 6.8)
  p.pit('ember2', -20, 21, 19.4)
  p.piece(26, 19, 5)
  p.piece(23, 13, 4)
  const low = p.cp(23, 7, 11)
  const seal = p.lever(60)
  const st = p.piece(12, 6.4, 5)
  p.switch(11, 7.9, seal, 'next', 'mirror', { r: 1.3 })
  p.loot('plate', -24, 1.4)
  p.win([[seal, 0.99]])
  p.way(
    `s0`,
    `p${a[1]}`,
    `p${a[2]}`,
    `p${a[4]}`,
    `p${left}`,
    `@-21.4,41`,
    `p${turn}`,
    `s1`,
    `p${b[0]}`,
    `p${b[2]}`,
    `p${b[5]}`,
    `p${b[6]}`,
    `p${b[8]}`,
    `p${b[10]}`,
    `p${right}`,
    `@21.6,21`,
    `p${low}`,
    `p${st}`,
    `s2`,
  )
  den(p, 5, -21, 0)
  add(p)
}
{
  const p = new Plan('heresy.lenses', 5, [226, 238], {
    name: 'Three Lenses',
    goal: 'Turn the great lens until the right door stands open',
    tip: 'Each stop of the lens opens one door and closes the others.',
  }, { mark: 'hanging' }) // prettier-ignore
  p.cp(-1, 54, 10)
  const a = p.lever(50, { n: 3 })
  p.switch(-4.4, 55.5, a, 'next', 'mirror')
  p.rock(-14, 44, -4.6, 45.4, { look: 'door', when: [[a, 0.4]] })
  p.rock(-4.6, 44, 4.6, 45.4, { look: 'door', when: [[a, 0, 0.6]] })
  p.rock(4.6, 44, 14, 45.4, { look: 'door', when: [[a, 0, 1.6]] })
  p.rock(-5.4, 26, -4, 44)
  p.rock(4, 26, 5.4, 44)
  // Left holds a shard, the middle a pit, the right goes on.
  p.piece(-9.6, 34, 8)
  p.loot('shard', -10, 35.2, 3)
  p.rock(-14, 26, -5.4, 27.4)
  p.piece(-7.4, 39, 2.6)
  p.piece(-12.2, 43, 3)
  p.pit('ash', -4, 4, 28)
  p.rock(-4, 26, 4, 28)
  const right = p.cp(11, 36, 5)
  const b = p.lever(50)
  p.switch(12.4, 37.5, b, 'next', 'mirror')
  p.rock(5.4, 26, 14, 27.4, { look: 'door', when: [[b, 0, 0.5]] })
  const c = p.lever(40)
  const low = p.cp(9.6, 14, 8)
  p.switch(12, 15.5, c, 'set', 'mirror', { n: 1 })
  const s = books(p, c, [
    [2, 14.6, false],
    [2, 11.4, true],
    [-4, 13.4, true],
    [-4, 17, false],
  ])
  const end = p.cp(-10.8, 15.6, 6)
  const seal = p.lever(60)
  p.switch(-12, 17.1, seal, 'next', 'lever')
  p.win([[seal, 0.99]])
  p.way(
    `s0`,
    `c${a}>0.95`,
    `s0`,
    `c${a}>1.9`,
    `p${right}`,
    `s1`,
    `p${low}`,
    `s2`,
    `p${s[1]}`,
    `p${s[2]}`,
    `p${end}`,
    `s3`,
  )
  add(p)
}
{
  const p = new Plan('heresy.tomb', 5, [372, 384], {
    name: 'Faith or Proof',
    goal: 'Leap in good faith, or light every step',
    tip: 'Left: no mirror, but the real shelves hum with sparks. Right: a mirror on every floor.',
  }, { mark: 'arch' }) // prettier-ignore
  const none = p.lever(40)
  p.cp(0, 54, 10)
  p.sign(-3.6, 54, 'Good faith: quick, shards', 'risk')
  p.sign(3.6, 54, 'Proof: a light on every floor', 'safe')
  p.rock(-1.2, 14, 1.2, 50)
  const f = books(
    p,
    none,
    [
      [-4.4, 47, true],
      [-11, 47, false],
      [-4.4, 39, false],
      [-11, 39, true],
      [-4.4, 31, true],
      [-11, 31, false],
    ],
    4,
  )
  for (const [x, y] of [
    [-4.4, 48.2],
    [-11, 40.2],
    [-4.4, 32.2],
  ] as const)
    p.loot('shard', x, y, 1)
  p.harm('coal1', -11, 43.4, 4, 0.9, 'thorn', { back: true })
  p.harm('coal2', -4.4, 35.4, 4, 0.9, 'thorn', { back: true })
  p.harm('coal3', -11, 27.4, 4, 0.9, 'thorn', { back: true })
  const m = p.lever(40)
  const n = p.lever(40)
  const r0 = p.piece(4, 48, 4)
  p.switch(12.4, 47.6, m, 'set', 'mirror', { n: 1 })
  const g = books(
    p,
    m,
    [
      [11.4, 46, true],
      [4, 40, false],
      [11, 40, true],
    ],
    4.4,
  )
  p.switch(12.4, 34, n, 'set', 'mirror', { n: 1 })
  const h = books(
    p,
    n,
    [
      [11.4, 32.4, true],
      [4, 32.4, true],
      [4, 26, true],
      [11, 26, false],
    ],
    4.4,
  )
  p.harm('coal4', 4, 36.4, 5, 0.9, 'thorn', { back: true })
  p.harm('coal5', 11, 21, 5, 0.9, 'thorn', { back: true })
  p.loot('heart', 4, 27.2, 1)
  const end = p.cp(0, 8, 14)
  const seal = p.lever(60)
  const e = p.switch(-4.4, 9.5, seal, 'next', 'mirror')
  p.win([[seal, 0.99]])
  p.way(`p${f[0]}`, `p${f[3]}`, `p${f[4]}`, `p${end}`, `s${e}`)
  p.way(`p${r0}`, `p${g[0]}`, `s0`, `p${g[2]}`, `p${h[0]}`, `s1`, `p${h[1]}`, `p${h[2]}`, `p${end}`, `s${e}`)
  pilgrim(p, 5, 4, 8)
  add(p)
}
{
  const p = new Plan('heresy.faces', 5, [569, 581], {
    name: 'The True Face',
    goal: 'Strike the mirrors in the order of the lights',
    tip: 'The lanterns burn in the right order from left to right: middle, high, low.',
  }, { mark: 'landmark' }) // prettier-ignore
  p.piece(-9, 52, 9)
  p.piece(9, 46, 9)
  const foot = p.cp(0, 5, 12)
  const o = p.order(3)
  const a = p.piece(-8, 8, 4)
  const b = p.piece(-11.6, 11, 4)
  const c = p.piece(-8, 14, 5)
  const d = p.piece(8, 8, 4)
  const e = p.piece(11.6, 11, 4)
  const f = p.piece(8, 14, 4)
  const g = p.piece(11.4, 17, 4.4)
  p.switch(-8, 15.5, o, 'order', 'mirror', { n: 0 })
  p.switch(11.6, 18.5, o, 'order', 'mirror', { n: 1 })
  p.switch(4.6, 6.5, o, 'order', 'mirror', { n: 2 })
  p.sign(0, 5, 'Middle, high, low', 'way')
  p.harm('eye', 0, 12, 4, 9, 'blade', { beat: { every: 420, warn: 130, live: 20, at: 100 } })
  p.foe('acolyte', 0, foot)
  p.loot('shard', -11.6, 12.4, 1)
  p.win([[o, 2.5]])
  p.way(
    `p${foot}`,
    `p${a}`,
    `p${b}`,
    `p${c}`,
    `s0`,
    `p${foot}`,
    `p${d}`,
    `p${e}`,
    `p${f}`,
    `p${g}`,
    `s1`,
    `p${foot}`,
    `s2`,
  )
  add(p)
}
