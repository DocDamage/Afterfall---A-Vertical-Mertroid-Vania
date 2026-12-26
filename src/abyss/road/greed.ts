import { den, pilgrim, Plan, zone } from './plan.ts'
import type { Stage } from './types.ts'

/** Greed teaches the weight: a sack or a body on one pan lifts whatever hangs on the other. */
export const greed: Stage[] = []
const add = (p: Plan) => void greed.push(p.s)

{
  const p = new Plan('greed.scales', 3, [43, 55], {
    name: 'The First Scale',
    goal: 'Carry the sacks to the pan',
    tip: 'Touch a sack to carry it. Step on the pan with the scales mark to lay it down.',
  }, { seal: true, mark: 'landmark' }) // prettier-ignore
  p.cp(-6.6, 50, 14)
  p.piece(11, 52.6, 5)
  p.loot('sack', 11.6, 53.6)
  p.piece(4, 47, 3)
  const pan = p.s.pieces.length
  const w1 = p.load([pan], { rate: 200, fall: 200, sacks: 1, keep: true })
  p.slide(w1, -11, 50.6, 4, 0, -14, { look: 'pan' })
  p.rock(-14, 34, 14, 35.4, { look: 'door', when: [[w1, 0, 0.9]] })
  p.loot('shard', -12, 37, 1)
  // Below, two sacks lie at the ends of a long hall.
  const hall = p.cp(0, 14, 13)
  p.loot('sack', -12, 24.4)
  p.piece(-11.6, 23.2, 4)
  p.piece(-8.4, 17, 3)
  p.piece(-12, 20, 3)
  p.loot('sack', 12, 10.4)
  p.piece(11.6, 9.2, 4)
  const ramp = p.piece(4.8, 11.8, 3.2)
  const q = p.s.pieces.length
  const w2 = p.load([q], { rate: 260, fall: 200, sacks: 2, linger: 40 })
  p.slide(w2, 8.6, 14.6, 3.8, 0, 15, { look: 'pan' })
  const top = p.cp(1.4, 30, 9)
  const seal = p.lever(60)
  p.switch(-1.6, 31.5, seal, 'next', 'lever')
  p.win([[seal, 0.99]])
  p.way(`l0`, `p${pan}`, `c${w1}>0.95`, `p${hall}`, `l2`, `l3`, `p${ramp}`, `p${q}`, `c${w2}>0.95`, `p${top}`, `s0`)
  add(p)
}
{
  const p = new Plan('greed.haul', 3, [80, 92], {
    name: 'The Long Haul',
    goal: 'Dash across the brittle vault, or haul treasure by the lifts',
    tip: 'Up: short and fragile. Down: longer, but the sacks buy an extra plate and shards.',
  }, { half: 32, mark: 'arch' }) // prettier-ignore
  p.rock(-32, 38, -4, 40.4)
  p.rock(4, 38, 23, 40.4)
  p.rock(-23, 14, 32, 16.4)
  p.cp(-4.4, 47, 10.8)
  p.sign(0, 47, 'Brittle vault: short', 'risk')
  p.sign(-5.6, 47, 'Lifts: long, with treasure', 'safe')
  // Upper way: cracked slabs over a pit of coins.
  const b1 = p.piece(8, 46.4, 4, { crumble: 46 })
  const b2 = p.piece(14, 47.4, 4, { crumble: 46 })
  const b3 = p.piece(20, 46.4, 4, { crumble: 46 })
  p.pit('coins', 4, 23, 40.4)
  const right = p.cp(28.8, 45, 6)
  p.piece(29, 38.6, 5)
  p.piece(25.4, 32, 4)
  // Lower way: down the middle, then lifts to both sides.
  const mid = p.cp(0, 24, 14)
  p.loot('sack', -14, 27)
  p.piece(-13, 25.6, 6)
  p.loot('shard', -28, 34.4, 2)
  p.piece(-21.6, 27.6, 5)
  p.piece(-28, 33, 6)
  p.piece(-25, 30.4, 3)
  const pan = p.s.pieces.length
  const w = p.load([pan], { rate: 160, fall: 160, sacks: 1, linger: 30 })
  p.slide(w, 9.6, 23, 4, 7.6, 3, { look: 'pan' })
  const east = p.cp(26, 26, 11)
  p.loot('plate', 30, 27.4)
  p.pit('coins2', 7, 20.4, 16.4)
  // Together again
  const end = p.lever(60)
  p.door(-6, 16.4, 38, [[end, 0, 0.5]])
  p.s.blocks[3] = { ...p.s.blocks[3]!, x0: -23, x1: -22 }
  p.switch(24, 27.5, end, 'next', 'winch', { r: 1.3 })
  const west = p.cp(-27.6, 12, 8)
  p.piece(-28, 20, 6)
  p.piece(-18, 9, 5)
  const seal = p.lever(60)
  p.switch(-10.4, 8.5, seal, 'next', 'lever', { r: 1.3 })
  const last = p.piece(-10.6, 7, 6)
  // The winch also lets a cradle down over the coins, so that nobody who came by the upper way needs a sack to cross.
  p.piece(15.4, 24.6, 3.6, { look: 'cradle', when: [[end, 0.5]] })
  p.win([[seal, 0.99]])
  p.way(
    `p${b1}`,
    `p${b2}`,
    `p${b3}`,
    `p${right}`,
    `@24.2,41`,
    `p${east}`,
    `s0`,
    `p${pan}`,
    `p${mid}`,
    `@-15,27`,
    `@-27,18`,
    `p${west}`,
    `p${last}`,
    `s1`,
  )
  p.way(
    `@2.6,42`,
    `p${mid}`,
    `l0`,
    `p${pan}`,
    `c${w}>0.95`,
    `p${east}`,
    `s0`,
    `p${pan}`,
    `p${mid}`,
    `@-15,27`,
    `@-27,18`,
    `p${west}`,
    `p${last}`,
    `s1`,
  )
  den(p, 3, 22.4, 26)
  add(p)
}
{
  const p = new Plan('greed.twins', 3, [243, 255], {
    name: 'The Twin Lifts',
    goal: 'Stand on one lift to call its twin down',
    tip: 'The twin waits below for a moment, then climbs again with whoever stands on it.',
  }, { seal: true, mark: 'hanging' }) // prettier-ignore
  const foot = p.cp(0, 6, 12)
  p.piece(-9, 52, 10)
  p.piece(9, 44, 10)
  const a = p.s.pieces.length
  const l1 = p.load([a], { rate: 170, fall: 300, linger: 170 })
  p.slide(l1, -9.6, 8.6, 5, 0, -3, { look: 'pan' })
  const b = p.slide(l1, 9, 15.4, 4.6, 0, -9.6, { look: 'lift' })
  const mid = p.cp(3, 17.6, 6)
  const c = p.s.pieces.length
  const l2 = p.load([c], { rate: 170, fall: 300, linger: 190 })
  p.slide(l2, 10.6, 20.4, 5, 0, -3, { look: 'pan' })
  const d = p.slide(l2, -7.4, 28, 4.6, 0, -11, { look: 'lift' })
  const top = p.cp(1, 30, 9)
  const seal = p.lever(60)
  p.switch(3.4, 31.5, seal, 'next', 'lever')
  p.harm('coin', -2, 24, 3, 12, 'shell', { beat: { every: 420, warn: 120, live: 26, at: 60 } })
  p.loot('shard', 12, 37, 2)
  p.piece(12, 35.6, 3)
  p.win([[seal, 0.99]])
  p.way(
    `p${foot}`,
    `p${a}`,
    `c${l1}>0.9`,
    `p${b}`,
    `c${l1}<0.05`,
    `p${mid}`,
    `p${c}`,
    `c${l2}>0.9`,
    `p${d}`,
    `c${l2}<0.05`,
    `p${top}`,
    `s0`,
  )
  add(p)
}
{
  const p = new Plan('greed.fractures', 3, [343, 355], {
    name: 'Read the Fractures',
    goal: 'Cross the vault floor before it gives way',
    tip: 'Red edges have begun to break. A shelf that held once will not hold twice.',
  }, { seal: true, mark: 'landmark' }) // prettier-ignore
  p.cp(-9, 54, 9)
  const quake = p.run(1700, { zone: zone(-3, 30, 14, 60) })
  p.harm('fall', 0, 84, 28, 16, 'dark', { move: [{ ch: quake, dy: -58 }], back: true, when: [[quake, 0.002]] })
  const k = [
    p.piece(-1, 50, 4, { crumble: 60 }),
    p.piece(6, 46, 4, { crumble: 60 }),
    p.piece(12, 41, 4, { crumble: 60 }),
  ]
  p.harm('gold1', -5, 41, 18, 1, 'thorn', { back: true })
  k.push(
    p.piece(8.4, 35, 4, { crumble: 60 }),
    p.piece(1, 32, 4, { crumble: 60 }),
    p.piece(-6, 29, 4, { crumble: 60 }),
    p.piece(-12, 25, 4, { crumble: 60 }),
  )
  p.harm('gold2', 5, 23, 18, 1, 'thorn', { back: true })
  k.push(p.piece(-9, 18, 5, { crumble: 60 }))
  const end = p.cp(4, 9, 14)
  const seal = p.lever(60)
  p.switch(8.6, 10.5, seal, 'next', 'winch')
  p.loot('shard', 12, 43, 1)
  p.loot('shard', -12, 27, 1)
  p.loot('shard', 1, 34, 1)
  p.win([[seal, 0.99]])
  p.way(...k.map((i) => `p${i}`), `p${end}`, `s0`)
  // Stand clear of the chute that opens when the winch is raised.
  pilgrim(p, 3, 5, 9)
  add(p)
}
{
  const p = new Plan('greed.toll', 3, [443, 455], {
    name: 'The Toll Gate',
    goal: 'Pay the toll in sacks, or squeeze through the press',
    tip: 'Left: three sacks open the gate. Right: the press never sleeps, but it is quick.',
  }, { seal: true, mark: 'arch' }) // prettier-ignore
  p.cp(0, 54, 11)
  p.sign(-4, 54, 'Pay three sacks', 'safe')
  p.sign(4, 54, 'The press: quick and cruel', 'risk')
  p.rock(-1.2, 14, 1.2, 50)
  p.piece(-10.8, 47, 6)
  p.loot('sack', -12.4, 48.2)
  p.piece(-4.4, 41, 5)
  p.loot('sack', -4, 42.2)
  p.piece(-11, 35, 5)
  p.loot('sack', -12.4, 36.2)
  const pan = p.s.pieces.length
  const w = p.load([pan], { rate: 120, fall: 200, sacks: 3, keep: true })
  p.slide(w, -4.6, 29, 5, 0, -5, { look: 'pan' })
  p.rock(-14, 20, -1.2, 21.4, { look: 'door', when: [[w, 0, 0.9]] })
  for (const [i, y] of [44, 35, 26].entries()) {
    p.harm(`press${i}`, 7.6, y, 12.4, 2.4, 'hammer', {
      beat: { every: 300, warn: 100, live: 50, at: i * 100 },
      back: true,
    })
    p.piece(i % 2 ? 11.4 : 4, y - 4, 4)
    p.loot('shard', i % 2 ? 11.4 : 4, y - 2.8, 1)
  }
  const end = p.cp(0, 8, 14)
  const seal = p.lever(60)
  const e = p.switch(-4.4, 9.5, seal, 'next', 'winch')
  p.win([[seal, 0.99]])
  p.way(`l0`, `l1`, `l2`, `p${pan}`, `c${w}>0.95`, `p${end}`, `s${e}`)
  p.way(`@8,31`, `p${end}`, `s${e}`)
  add(p)
}
