import { den, pilgrim, Plan, zone } from './plan.ts'
import type { Stage } from './types.ts'

/** Lust teaches the sail: turned into a gust it carries whoever opens the coat. */
export const lust: Stage[] = []
const add = (p: Plan) => void lust.push(p.s)

{
  const p = new Plan('lust.sails', 1, [43, 55], {
    name: 'Torn Sails',
    goal: 'Turn the sails and ride the gust',
    tip: 'Strike a sail to turn it. Hold jump inside the gust to rise.',
  }, { seal: true, mark: 'landmark' }) // prettier-ignore
  p.cp(-7.5, 48, 13)
  const a = p.lever(40)
  p.switch(-2.4, 49.5, a, 'next', 'sail')
  p.wind(zone(0, 38, 5, 58), 0, 12, { when: [[a, 0.5]] })
  const high = p.cp(10.6, 54, 6.8)
  const hatch = p.lever(60)
  p.switch(12.4, 55.5, hatch, 'next', 'lever')
  p.deck(38, [[-2.6, 2.6]])
  p.door(0, 37, 38, [[hatch, 0, 0.5]])
  p.s.blocks[0] = { ...p.s.blocks[0]!, x0: -2.6, x1: 2.6 }
  p.sign(-5, 48, 'The gust carries an open coat', 'way')
  // Below, the wind blows sideways and turns with the second sail.
  const hall = p.cp(9, 24, 9)
  const c = p.lever(40)
  p.switch(10.6, 25.5, c, 'next', 'sail')
  p.wind(zone(-14, 12, 14, 36), -8, 0, { when: [[c, 0.5]] })
  p.wind(zone(-14, 12, 14, 36), 5, 0, { when: [[c, 0, 0.4]] })
  const leaf = p.piece(-0.6, 23, 3, { look: 'leaf' })
  const far = p.cp(-10.6, 24, 6)
  const d = p.lever(40)
  p.switch(-12, 25.5, d, 'next', 'sail')
  p.wind(zone(-7, 6, -3, 40), 0, 12, { when: [[d, 0.5]] })
  const top = p.piece(-10.8, 32.6, 5.4)
  const seal = p.lever(60)
  p.switch(-12, 34.1, seal, 'next', 'lever')
  p.loot('shard', 0, 33, 2)
  p.steps(5, 9, 0, 24, 3.6)
  p.win([[seal, 0.99]])
  p.way(`s0`, `p${high}`, `s1`, `@0,34`, `p${hall}`, `s2`, `p${leaf}`, `p${far}`, `s3`, `p${top}`, `s4`)
  add(p)
}
{
  const p = new Plan('lust.ballroom', 1, [76, 88], {
    name: 'The Collapsing Ballroom',
    goal: 'Outrun the falling floor through the long dance hall',
    tip: 'Cracked tiles fall after one step. The dark only takes you back to the last lantern.',
  }, { half: 30, mark: 'arch' }) // prettier-ignore
  p.rock(-30, 38, 19, 40.4)
  p.rock(-19, 18, 30, 20.4)
  p.cp(-2, 47.4, 10)
  const r1 = p.run(640, { zone: zone(4, 40, 30, 60) })
  p.harm('dark1', -40, 50, 30, 20, 'dark', { move: [{ ch: r1, dx: 52 }], back: true, when: [[r1, 0.002]] })
  const t1 = p.piece(6.4, 47, 3.6, { crumble: 60 })
  const t2 = p.piece(12, 48, 3.6, { crumble: 60 })
  const t3 = p.piece(17.6, 47, 3.6, { crumble: 60 })
  const right = p.cp(26, 46, 8)
  p.pit('floor1', -14, 19, 40.4)
  p.hook(12, 54)
  p.piece(-20, 47.4, 12)
  p.loot('shard', -24, 48.6, 3)
  p.piece(26.6, 40, 5)
  p.piece(23, 34, 4)
  // The second dance goes the other way, over hands that rise and sink.
  const turn = p.cp(26, 27.6, 8)
  const beat = p.clock(360)
  const h1 = p.slide(beat, 17.4, 27.4, 4, 0, 1.4, { look: 'hand' })
  const h2 = p.slide(beat, 10.4, 27.4, 4, 0, -1.4, { look: 'hand' })
  const h3 = p.slide(beat, 3.4, 27.4, 4, 0, 1.4, { look: 'hand' })
  const r2 = p.run(900, { zone: zone(-30, 20, 20, 38) })
  p.harm('dark2', 46, 30, 30, 19, 'dark', { move: [{ ch: r2, dx: -46 }], back: true, when: [[r2, 0.002]] })
  const t4 = p.piece(-3.4, 27, 3.8, { crumble: 60 })
  const t5 = p.piece(-10, 27.6, 3.8, { crumble: 60 })
  const t6 = p.piece(-16.6, 27, 3.8, { crumble: 60 })
  const left = p.cp(-26, 27, 8)
  p.pit('floor2', -19, 21, 20.4)
  p.harm('blade', -10, 30, 3, 1.4, 'blade', { beat: { every: 300, warn: 110, live: 24, at: 60 } })
  // Out through the cloakroom.
  const low = p.cp(-23, 9, 12)
  p.piece(-26.6, 17.6, 5)
  const seal = p.lever(60)
  p.switch(-9.4, 9, seal, 'next', 'bell', { r: 1.3 })
  const st = p.piece(-10.6, 7.4, 6)
  p.loot('plate', 20, 1.4)
  p.win([[seal, 0.99]])
  p.way(
    `p${t1}`,
    `p${t2}`,
    `p${t3}`,
    `p${right}`,
    `@20.5,41`,
    `p${turn}`,
    `p${h1}`,
    `p${h2}`,
    `p${h3}`,
    `p${t4}`,
    `p${t5}`,
    `p${t6}`,
    `p${left}`,
    `@-20.5,21`,
    `p${low}`,
    `p${st}`,
    `s0`,
  )
  den(p, 1, 17, 0)
  add(p)
}
{
  const p = new Plan('lust.hands', 1, [243, 255], {
    name: 'Between the Hands',
    goal: 'Climb from hand to hand to the ring above',
    tip: 'The hands rise and sink. Wait on a wrist until the next palm comes down.',
  }, { seal: true, mark: 'landmark' }) // prettier-ignore
  const foot = p.cp(0, 3, 14)
  p.piece(-9.6, 47, 8)
  p.piece(9.6, 40, 8)
  const beat = p.clock(520)
  const h1 = p.slide(beat, -4, 9.4, 4.6, 0, 4.4, { look: 'hand' })
  const h2 = p.slide(beat, 4, 18.4, 4.6, 0, -4.4, { look: 'hand' })
  const rest = p.cp(11.4, 21, 5)
  const h3 = p.slide(beat, -3.4, 27, 4.6, 0, 4.4, { look: 'hand' })
  const step = p.piece(4, 23, 3.4, { look: 'hand' })
  const top = p.cp(-10.6, 32, 6.6)
  const seal = p.lever(70)
  p.switch(-12.2, 33.5, seal, 'next', 'bell')
  p.harm('clap', 0, 14.4, 4, 1.2, 'blade', { beat: { every: 520, warn: 130, live: 20, at: 200 } })
  p.wind(zone(-14, 3, -9, 30), 0, 10, { when: [[p.lever(40), 0.5]] })
  p.switch(-6, 4.5, 1 + seal, 'next', 'sail')
  p.loot('shard', -11.4, 26, 2)
  p.foe('wisp', 2, rest)
  p.sign(3, 3, 'Or turn the sail and trust the wind', 'way')
  p.win([[seal, 0.99]])
  p.way(`p${foot}`, `p${h1}`, `p${h2}`, `p${rest}`, `p${step}`, `p${h3}`, `p${top}`, `s0`)
  add(p)
}
{
  const p = new Plan('lust.breath', 1, [343, 355], {
    name: 'The Long Breath',
    goal: 'Glide through the thorn curtains',
    tip: 'Hold jump to glide. Arrows show where each gust pushes.',
  }, { seal: true, mark: 'hanging' }) // prettier-ignore
  p.cp(-8.6, 55, 10)
  p.wind(zone(-14, 41, 14, 52), 5, 0)
  p.harm('veil1', -4.4, 41, 19.2, 1, 'thorn', { back: true })
  p.wind(zone(-14, 29, 14, 40), -5, 0)
  p.harm('veil2', 3.4, 29, 21.2, 1, 'thorn', { back: true })
  p.wind(zone(-14, 18, 14, 28), 5, 0)
  p.harm('veil3', -6.8, 17.4, 14.4, 1, 'thorn', { back: true })
  p.harm('veil4', 11, 17.4, 6, 1, 'thorn', { back: true })
  for (const [x, y] of [
    [7, 43.4],
    [-9.4, 31],
    [4, 20],
  ] as const)
    p.loot('shard', x, y, 1)
  p.piece(11.4, 34.4, 5)
  const end = p.cp(0, 7, 15)
  const seal = p.lever(60)
  p.switch(-5, 8.5, seal, 'next', 'bell')
  p.win([[seal, 0.99]])
  p.way(`@9,39`, `@-10,27`, `@5,15`, `p${end}`, `s0`)
  pilgrim(p, 1, 4, 7)
  add(p)
}
{
  const p = new Plan('lust.palm', 1, [441, 455], {
    name: 'The Upper Palm',
    goal: 'Pass the clapping hands or walk the quiet stair, then ride the gust to the palm',
    tip: 'Right: the hands clap in a steady beat, and shards lie between them. Left: longer, but nobody claps.',
  }, { seal: true, mark: 'landmark' }) // prettier-ignore
  p.cp(0, 66, 11)
  p.sign(-4, 66, 'Quiet stair', 'safe')
  p.sign(4, 66, 'Clapping hands: shards', 'risk')
  p.rock(-1.2, 26, 1.2, 62)
  const gate = p.lever(60)
  const s1 = p.piece(-4.8, 60, 7, { mat: 'rest', look: 'deck' })
  p.piece(-10.4, 52, 6.6)
  p.door(-7.4, 49, 50, [[gate, 0, 0.5]])
  p.s.blocks[1] = { ...p.s.blocks[1]!, x0: -14, x1: -1.2 }
  p.piece(-4, 52.6, 4)
  p.switch(-12.6, 53.5, gate, 'next', 'sail')
  p.piece(-10.6, 40, 5)
  p.piece(-4.4, 34, 5)
  for (const [i, y] of [54, 45, 36].entries()) {
    p.harm(`clap${i}`, 7.6, y, 12.4, 2, 'teeth', { beat: { every: 330, warn: 100, live: 60, at: i * 90 }, back: true })
    p.loot('shard', i % 2 ? 4 : 11, y - 4, 1)
    p.piece(i % 2 ? 4.4 : 10.6, y - 5.4, 4, { look: 'hand' })
  }
  const foot = p.cp(0, 9, 16)
  const sail = p.lever(40)
  const sw = p.switch(-5.4, 10.5, sail, 'next', 'sail')
  p.wind(zone(9, 1, 14, 26), 0, 12, { when: [[sail, 0.5]] })
  const palm = p.cp(3.4, 18.6, 8, { look: 'hand' })
  const seal = p.lever(60)
  const end = p.switch(1.4, 20.1, seal, 'next', 'bell')
  p.win([[seal, 0.99]])
  p.way(`p${s1}`, `s0`, `p${foot}`, `s${sw}`, `@11,21`, `p${palm}`, `s${end}`)
  p.way(`@8,40`, `p${foot}`, `s${sw}`, `@11,21`, `p${palm}`, `s${end}`)
  add(p)
}
