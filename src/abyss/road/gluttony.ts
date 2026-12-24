import { den, pilgrim, Plan, zone } from './plan.ts'
import type { Stage } from './types.ts'

/** Gluttony teaches the valve: it fills or empties a chamber, and everything that floats goes along. */
export const gluttony: Stage[] = []
const add = (p: Plan) => void gluttony.push(p.s)

{
  const p = new Plan('gluttony.drain', 2, [43, 55], {
    name: 'The Flooded Larder',
    goal: 'Drain the first chamber and fill the second',
    tip: 'Down dives, jump swims a stroke. Water lifts you wherever it rises.',
  }, { seal: true, mark: 'landmark' }) // prettier-ignore
  p.cp(-8, 54, 11)
  const one = p.lever(260)
  p.water(zone(-14, 32, 14, 51), { rise: { ch: one, dy: -18.6 } })
  p.rock(-14, 30, 9.4, 32)
  p.rock(9.4, 30, 14, 32, { look: 'door', when: [[one, 0, 0.9]] })
  p.switch(-11, 34, one, 'next', 'valve')
  p.piece(-10.6, 32.6, 5)
  p.piece(4, 41, 4)
  p.piece(-6, 46, 3.4)
  p.loot('shard', 4, 42.2, 2)
  // Second chamber: only the water reaches the shelf above.
  const dry = p.cp(8.8, 8, 10)
  const two = p.lever(330)
  p.switch(11.6, 9.5, two, 'next', 'valve')
  p.water(zone(-14, 1, 14, 2), { rise: { ch: two, dy: 20 } })
  p.piece(12, 19, 3.6)
  const shelf = p.cp(-10.4, 22.4, 7)
  const seal = p.lever(60)
  p.switch(-12, 23.9, seal, 'next', 'lever')
  p.loot('heart', -12, 3, 1)
  p.win([[seal, 0.99]])
  p.way(`@0,46`, `@-2,36`, `s0`, `c${one}>0.95`, `p${dry}`, `s1`, `c${two}>0.95`, `p${shelf}`, `s2`)
  add(p)
}
{
  const p = new Plan('gluttony.throat', 2, [76, 88], {
    name: 'The Closing Throat',
    goal: 'Escape through the gullet before it shuts',
    tip: 'The tide follows round every bend. Teeth warn before they close.',
  }, { half: 30, mark: 'arch' }) // prettier-ignore
  p.rock(-19, 37, 30, 39.4)
  p.rock(-30, 17, 19, 19.4)
  p.cp(2, 46, 11)
  const r1 = p.run(900, { zone: zone(-30, 39, -5, 60) })
  p.harm('gulp1', 44, 49, 30, 20, 'tide', { move: [{ ch: r1, dx: -54 }], back: true, when: [[r1, 0.002]] })
  const a1 = p.piece(-8, 45.4, 4.4)
  const a2 = p.piece(-14.6, 46.8, 4)
  p.harm('bite1', -11.4, 48.6, 2.4, 4, 'teeth', { beat: { every: 330, warn: 110, live: 40, at: 0 } })
  const left = p.cp(-26, 45, 7.6)
  p.pit('acid1', -19, 24, 39.4)
  p.piece(18, 46, 10)
  p.loot('shard', 21, 47.2, 3)
  p.piece(-26, 38.6, 5)
  p.piece(-22.4, 32.6, 4)
  const turn = p.cp(-25, 26, 10)
  // The middle chamber is flooded in waves. Rafts rise with them.
  const wave = p.clock(480)
  p.water(zone(-19.6, 19.4, 19, 21.8), { rise: { ch: wave, dy: 1.6 } })
  const f1 = p.slide(wave, -15, 23.6, 4.2, 0, 1.6, { look: 'raft' })
  const f2 = p.slide(wave, -8, 23.6, 4.2, 0, 1.6, { look: 'raft' })
  const f3 = p.slide(wave, -1, 23.6, 4.2, 0, 1.6, { look: 'raft' })
  const f4 = p.slide(wave, 6, 23.6, 4.2, 0, 1.6, { look: 'raft' })
  const f5 = p.slide(wave, 13.8, 23.6, 4.2, 0, 1.6, { look: 'raft' })
  p.harm('bite2', -4.5, 28, 2.2, 5, 'teeth', { beat: { every: 360, warn: 110, live: 40, at: 100 } })
  p.harm('bite3', 9.5, 28, 2.2, 5, 'teeth', { beat: { every: 360, warn: 110, live: 40, at: 260 } })
  const right = p.cp(26.4, 26, 7)
  p.piece(26, 18.6, 5)
  p.piece(22.4, 12.6, 4)
  const low = p.cp(24, 7, 11)
  const seal = p.lever(60)
  const st = p.piece(12, 6, 6)
  p.switch(10.6, 7.5, seal, 'next', 'valve', { r: 1.3 })
  p.loot('plate', -20, 1.4)
  p.win([[seal, 0.99]])
  p.way(
    `p${a1}`,
    `p${a2}`,
    `p${left}`,
    `@-20.6,41`,
    `p${turn}`,
    `p${f1}`,
    `p${f2}`,
    `p${f3}`,
    `p${f4}`,
    `p${f5}`,
    `p${right}`,
    `@21,21`,
    `p${low}`,
    `p${st}`,
    `s0`,
  )
  den(p, 2, -17, 0)
  add(p)
}
{
  const p = new Plan('gluttony.teeth', 2, [243, 255], {
    name: 'The Tooth Gates',
    goal: 'Pull every tooth and pass the jaws',
    tip: 'Each valve holds one jaw open for a while. The warning is always the same length.',
  }, { seal: true, mark: 'hanging' }) // prettier-ignore
  p.cp(-7.4, 54, 13)
  const one = p.lever(30, { back: 720 })
  p.switch(-11.6, 55.5, one, 'set', 'valve', { n: 1 })
  p.rock(-14, 42, 4.6, 44)
  p.rock(4.6, 42, 14, 44, { look: 'door', when: [[one, 0, 0.5]] })
  p.piece(9.4, 49, 5)
  const mid = p.cp(9.4, 34, 9)
  const two = p.lever(30, { back: 720 })
  p.switch(12.4, 35.5, two, 'set', 'valve', { n: 1 })
  p.harm('jaw1', 1.4, 36, 2.6, 6, 'teeth', { beat: { every: 300, warn: 100, live: 90, at: 0, stop: [two, 0.5] } })
  p.piece(1.4, 32.4, 4)
  const west = p.cp(-9.6, 32, 8.6)
  p.rock(-5, 22, 14, 24)
  p.rock(-14, 22, -5, 24, { look: 'door', when: [[two, 0, 0.5]] })
  const three = p.lever(60)
  const low = p.cp(-8, 13, 10)
  p.harm('jaw2', 0.6, 13, 2.4, 6, 'teeth', { beat: { every: 260, warn: 100, live: 70, at: 0 } })
  p.harm('jaw3', 6, 13, 2.4, 6, 'teeth', { beat: { every: 260, warn: 100, live: 70, at: 130 } })
  const s1 = p.piece(3.3, 11.4, 2.8)
  const end = p.piece(10.8, 12.4, 6)
  p.switch(12.4, 13.9, three, 'next', 'valve')
  p.loot('shard', 3.3, 13, 2)
  p.win([[three, 0.99]])
  p.way(`s0`, `p${mid}`, `s1`, `p${west}`, `p${low}`, `p${s1}`, `p${end}`, `s2`)
  add(p)
}
{
  const p = new Plan('gluttony.rafts', 2, [343, 355], {
    name: 'What Floats',
    goal: 'Raise and lower the raft to reach both valves',
    tip: 'The valve knows three heights. The raft goes with the water, and so can you.',
  }, { seal: true, mark: 'landmark' }) // prettier-ignore
  const foot = p.cp(-9, 14, 9)
  p.piece(9, 50, 9)
  p.piece(-9, 42, 7)
  const tap = p.lever(230, { n: 3 })
  p.switch(-11.8, 15.5, tap, 'next', 'valve')
  p.water(zone(-4.4, 1, 14, 9), { rise: { ch: tap, dy: 10 } })
  const raft = p.slide(tap, 1, 9.4, 5, 0, 10, { look: 'raft' })
  const key = p.lever(60)
  const east = p.cp(11, 21.6, 5.6)
  p.switch(12.4, 23.1, key, 'next', 'lever')
  const seal = p.lever(60)
  const high = p.cp(11, 31.6, 5.6)
  p.switch(12.4, 33.1, seal, 'next', 'bell', { when: [[key, 0.5]] })
  p.switch(-3, 24, tap, 'next', 'valve')
  p.rock(-4.4, 1, -3.8, 11.6)
  p.loot('shard', 6, 3, 2)
  p.foe('imp', 1, foot)
  p.win([[seal, 0.99]])
  p.way(
    `p${foot}`,
    `s0`,
    `p${raft}`,
    `c${tap}>0.95`,
    `p${east}`,
    `s1`,
    `p${raft}`,
    `s3`,
    `c${tap}>1.95`,
    `p${high}`,
    `s2`,
  )
  add(p)
}
{
  const p = new Plan('gluttony.gut', 2, [441, 455], {
    name: 'Acid or Broth',
    goal: 'Cross the acid quickly, or swim the long broth',
    tip: 'Left: breaking shelves over acid, with shards. Right: deep water and hearts.',
  }, { seal: true, mark: 'arch' }) // prettier-ignore
  p.cp(0, 66, 10)
  p.sign(-3.6, 66, 'Acid: short, brittle, shards', 'risk')
  p.sign(3.6, 66, 'Broth: long and gentle', 'safe')
  p.rock(-1.2, 16, 1.2, 62)
  const l1 = p.piece(-5, 60, 4, { crumble: 80 })
  const l2 = p.piece(-11, 52, 4, { crumble: 80 })
  const l3 = p.piece(-5, 43, 4, { crumble: 80 })
  const l4 = p.piece(-11, 34, 4, { crumble: 80 })
  p.harm('acid1', -4, 50, 5, 1, 'thorn', { back: true })
  p.harm('acid2', -11, 41, 5.6, 1, 'thorn', { back: true })
  p.harm('acid3', -4, 32, 5, 1, 'thorn', { back: true })
  for (const [x, y] of [
    [-11, 54],
    [-5, 45],
    [-11, 36],
  ] as const)
    p.loot('shard', x, y, 1)
  p.water(zone(1.2, 18, 14, 58))
  p.rock(1.2, 45, 9, 46.4)
  p.rock(6, 32, 14, 33.4)
  p.loot('heart', 12, 41, 1)
  p.loot('heart', 3, 28, 1)
  p.rock(1.2, 16.6, 8, 18)
  const end = p.cp(0, 8, 15)
  const seal = p.lever(60)
  p.switch(-5, 9.5, seal, 'next', 'valve')
  p.win([[seal, 0.99]])
  p.way(`p${l1}`, `p${l2}`, `p${l3}`, `p${l4}`, `p${end}`, `s0`)
  p.way(`@11.6,45`, `@3.6,33`, `@11,17`, `p${end}`, `s0`)
  pilgrim(p, 2, 5, 8)
  add(p)
}
