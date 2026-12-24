import { den, pilgrim, Plan, zone } from './plan.ts'
import type { Stage } from './types.ts'

/** Wrath teaches the sluice: the river turns, and wrecks and barges turn with it. */
export const wrath: Stage[] = []
const add = (p: Plan) => void wrath.push(p.s)

{
  const p = new Plan('wrath.sluice', 4, [43, 55], {
    name: 'The First Sluice',
    goal: 'Turn the river and ride the wrecks',
    tip: 'A sluice sends the current the other way. Wrecks follow it.',
  }, { seal: true, mark: 'landmark' }) // prettier-ignore
  p.cp(-8.4, 50, 11)
  const a = p.lever(260)
  p.switch(-4.4, 51.5, a, 'next', 'sluice')
  const w1 = p.slide(a, -0.4, 47.6, 4.4, 8.6, 4.4, { look: 'wreck' })
  p.slide(a, 9, 44, 4.4, -9, -6, { look: 'wreck' })
  const right = p.cp(12, 54.4, 4)
  const gate = p.lever(60)
  p.switch(12.6, 55.9, gate, 'next', 'lever')
  p.rock(-14, 32, 14, 34, { look: 'door', when: [[gate, 0, 0.5]] })
  p.harm('fire', 0, 34.4, 28, 0.8, 'thorn', { back: true, when: [[gate, 0, 0.5]] })
  p.piece(-9, 38, 6)
  p.piece(8, 37, 7)
  // Lower basin: the same river, seen from below.
  const low = p.cp(-9, 14, 9)
  const b = p.lever(260, { n: 2 })
  p.switch(-11.6, 15.5, b, 'next', 'sluice')
  const w3 = p.slide(b, -1.4, 13.4, 4.4, 6, 5, { look: 'wreck' })
  const mid = p.cp(11, 20, 5.6)
  p.switch(12.6, 21.5, b, 'next', 'sluice')
  const w4 = p.slide(b, 0, 28, 4.4, 5, -6, { look: 'wreck' })
  const top = p.cp(-9.4, 28.6, 8)
  const seal = p.lever(60)
  p.switch(-11.8, 30.1, seal, 'next', 'lever')
  p.loot('shard', 0, 5, 2)
  p.win([[seal, 0.99]])
  p.way(
    `s0`,
    `p${w1}`,
    `c${a}>0.95`,
    `p${right}`,
    `s1`,
    `p${low}`,
    `s2`,
    `p${w3}`,
    `c${b}>0.95`,
    `p${mid}`,
    `p${w4}`,
    `p${mid}`,
    `s3`,
    `p${w4}`,
    `c${b}<0.05`,
    `p${top}`,
    `s4`,
  )
  add(p)
}
{
  const p = new Plan('wrath.barge', 4, [88, 100], {
    name: 'The Siege Barge',
    goal: 'Board the barge and cross the river under fire',
    tip: 'The barge leaves as soon as you board. Leap the chains, and leave the red marks before the shells land.',
  }, { half: 32, mark: 'arch' }) // prettier-ignore
  p.rock(-20, 34, 32, 36.4)
  p.rock(-32, 14, 20, 16.4)
  // From the bridge head to the left bank.
  p.cp(2, 45, 12)
  p.piece(-6.4, 43.6, 4)
  p.piece(-13, 42.4, 4)
  const bank = p.cp(-27, 41, 9)
  p.piece(-20, 41.4, 3.4)
  p.piece(20, 45.6, 12)
  p.loot('shard', 24, 47, 3)
  p.pit('river1', -20, 26, 36.4)
  p.piece(-27.6, 34.4, 5)
  p.piece(-24, 28.4, 4)
  // Crossing, left to right, over the whole width.
  const dock = p.cp(-28, 23, 7)
  const boat = p.s.pieces.length
  const go = p.run(1500, { zone: zone(-23.4, 21, -14, 34) })
  p.slide(go, -20.4, 22.4, 7.6, 40, 0, { look: 'raft', mat: 'rest' })
  p.pit('river2', -24, 24, 16.4)
  for (const [i, x] of [-11, 0, 11].entries()) p.harm(`chain${i}`, x, 23.5, 0.9, 1.9, 'thorn')
  for (let i = 0; i < 4; i++) {
    const at = 0.16 + i * 0.2
    p.harm(`shell${i}`, -20.4 + 40 * at + (i % 2 ? 2.2 : -2.2), 27, 3.6, 10, 'shell', {
      when: [[go, at - 0.06, at + 0.1]],
      beat: { every: 240, warn: 100, live: 24, at: i * 60 },
    })
  }
  const pier = p.cp(28, 23, 7)
  p.piece(28, 15.4, 5)
  p.piece(24.6, 10, 4)
  const low = p.cp(23, 5.6, 9)
  p.piece(14, 6.4, 4)
  const seal = p.lever(60)
  const st = p.piece(8, 7, 5)
  p.switch(7, 8.5, seal, 'next', 'sluice', { r: 1.3 })
  p.loot('plate', -28, 1.4)
  p.win([[seal, 0.99]])
  p.way(
    `p${bank}`,
    `@-21.8,37`,
    `p${dock}`,
    `p${boat}`,
    `r${boat}:${go}>0.36`,
    `r${boat}:${go}>0.64`,
    `r${boat}:${go}>0.94`,
    `p${pier}`,
    `@22,18`,
    `p${low}`,
    `p${st}`,
    `s0`,
  )
  den(p, 4, -25, 0)
  add(p)
}
{
  const p = new Plan('wrath.cranes', 4, [243, 255], {
    name: 'The Wreckers’ Cranes',
    goal: 'Swing the wrecks into a stair',
    tip: 'The crane has three stops. Only one of them builds the whole stair.',
  }, { seal: true, mark: 'hanging' }) // prettier-ignore
  const foot = p.cp(-8, 5, 11)
  p.piece(9, 50, 9)
  p.piece(-9, 42, 9)
  const a = p.lever(140, { n: 3 })
  p.switch(-12, 6.5, a, 'next', 'winch')
  const w1 = p.slide(a, -9, 13.6, 4, 4.4, -3, { look: 'wreck' })
  const w2 = p.slide(a, 12, 16.6, 4, -4, -3, { look: 'wreck' })
  const w3 = p.slide(a, 3, 5, 4, -2.5, 4.3, { look: 'wreck' })
  const mid = p.cp(-9.6, 16.4, 7)
  const b = p.lever(140, { n: 3 })
  p.switch(-12, 17.9, b, 'next', 'winch')
  const v1 = p.slide(b, 3, 26, 4, -2, -3.4, { look: 'wreck' })
  const v2 = p.slide(b, -6, 17, 4, 4.6, 2.6, { look: 'wreck' })
  const v3 = p.slide(b, 12, 32, 4, -2.4, -3.2, { look: 'wreck' })
  const top = p.cp(2.4, 28.4, 7)
  const seal = p.lever(60)
  p.switch(4.8, 29.9, seal, 'next', 'lever')
  p.harm('shell', 7, 20, 4, 12, 'shell', { beat: { every: 420, warn: 120, live: 24, at: 0 } })
  p.loot('shard', 12, 34, 2)
  p.win([[seal, 0.99]])
  p.way(
    `p${foot}`,
    `s0`,
    `c${a}>0.95`,
    `s0`,
    `c${a}>1.9`,
    `p${w1}`,
    `p${w2}`,
    `p${w3}`,
    `p${mid}`,
    `s1`,
    `c${b}>0.95`,
    `s1`,
    `c${b}>1.9`,
    `p${v1}`,
    `p${v2}`,
    `p${v3}`,
    `p${top}`,
    `s2`,
  )
  add(p)
}
{
  const p = new Plan('wrath.battery', 4, [343, 355], {
    name: 'Under the Battery',
    goal: 'Climb from cover to cover and spike the guns',
    tip: 'Rock keeps the shells out. Move when the marks go dark.',
  }, { seal: true, mark: 'landmark' }) // prettier-ignore
  const foot = p.cp(-9.6, 4, 8)
  p.piece(9, 52, 9)
  p.piece(-9.4, 46, 7)
  const guns = p.lever(60)
  const beat = (at: number) => ({ beat: { every: 380, warn: 120, live: 26, at, stop: [guns, 0.5] as const } })
  p.harm('gun0', -1.6, 14, 5, 22, 'shell', beat(0))
  p.harm('gun1', 7, 18, 5, 24, 'shell', beat(190))
  p.rock(-6, 10.4, -3.6, 12)
  const k1 = p.piece(-2, 6.8, 4)
  const k2 = p.piece(4.4, 9.4, 4)
  const c1 = p.cp(11.6, 12, 4.8)
  p.rock(9.6, 16.4, 14, 17.6)
  const k3 = p.piece(4.6, 14.6, 4)
  const k4 = p.piece(-2, 17.4, 4)
  const c2 = p.cp(-10.6, 20, 6.6)
  p.rock(-14, 24.6, -8, 25.8)
  const k5 = p.piece(-3.6, 22.8, 4)
  const k6 = p.piece(3, 25.6, 4)
  const top = p.cp(10.4, 28.4, 7)
  p.switch(12.4, 29.9, guns, 'next', 'sluice')
  p.loot('shard', -11, 27, 2)
  p.foe('imp', 0, c2)
  p.win([[guns, 0.99]])
  p.way(`p${foot}`, `p${k1}`, `p${k2}`, `p${c1}`, `p${k3}`, `p${k4}`, `p${c2}`, `p${k5}`, `p${k6}`, `p${top}`, `s0`)
  add(p)
}
{
  const p = new Plan('wrath.chains', 4, [443, 455], {
    name: 'Chains or Channel',
    goal: 'Slide down the burning chains, or lower the channel',
    tip: 'Left: swinging hulls and shells, with shards. Right: open each lock from its sluice.',
  }, { seal: true, mark: 'arch' }) // prettier-ignore
  p.cp(0, 54, 10)
  p.sign(-3.6, 54, 'Burning chains', 'risk')
  p.sign(3.6, 54, 'The channel: safe locks', 'safe')
  p.rock(-1.2, 14, 1.2, 50)
  const a = p.clock(400)
  const h1 = p.hang(a, -7.4, 45, 4, 5)
  const h2 = p.hang(a, -7.4, 35, 4, 5)
  const h3 = p.hang(a, -7.4, 25, 4, 5)
  p.harm('burn1', -7.4, 40, 4, 1, 'thorn', { back: true })
  p.harm('burn2', -7.4, 30, 4, 1, 'thorn', { back: true })
  p.harm('burn3', -7.4, 20, 4, 1, 'thorn', { back: true })
  for (const y of [47, 37, 27]) p.loot('shard', y === 37 ? -12.6 : -2.4, y - 3, 1)
  const l1 = p.lever(180)
  const l2 = p.lever(180)
  p.rock(1.2, 38, 14, 39.4, { look: 'door', when: [[l1, 0, 0.9]] })
  p.rock(1.2, 24, 14, 25.4, { look: 'door', when: [[l2, 0, 0.9]] })
  p.water(zone(1.2, 39.4, 14, 47), { rise: { ch: l1, dy: -7.5 } })
  p.water(zone(1.2, 25.4, 14, 33), { rise: { ch: l2, dy: -7.5 } })
  p.switch(12, 41, l1, 'set', 'sluice', { n: 1 })
  p.switch(4, 27, l2, 'set', 'sluice', { n: 1 })
  p.loot('heart', 4, 41, 1)
  const end = p.cp(0, 7, 14)
  const seal = p.lever(60)
  const e = p.switch(-4.4, 8.5, seal, 'next', 'sluice')
  p.win([[seal, 0.99]])
  p.way(`p${h1}`, `p${h2}`, `p${h3}`, `p${end}`, `s${e}`)
  p.way(`s0`, `c${l1}>0.95`, `s1`, `c${l2}>0.95`, `p${end}`, `s${e}`)
  pilgrim(p, 4, 4, 7)
  add(p)
}
