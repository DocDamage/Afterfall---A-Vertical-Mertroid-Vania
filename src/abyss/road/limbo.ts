import { den, pilgrim, Plan, zone } from './plan.ts'
import type { Stage } from './types.ts'

/** Limbo teaches the bell: a blow sets it swinging, and whatever hangs on the same chain swings along. */
export const limbo: Stage[] = []
const add = (p: Plan) => void limbo.push(p.s)

{
  const p = new Plan('limbo.bell', 0, [45, 55], {
    name: 'The First Bell',
    goal: 'Strike the bell. Ride what it moves',
    tip: 'Strike the bell twice while it swings away. Jump from the cradle at the top of its arc.',
  }, { seal: true, mark: 'tower' }) // prettier-ignore
  // Above: one bell, one cradle and a net to fall into.
  p.cp(-6.5, 42, 15)
  const a = p.swing(4)
  p.switch(-0.4, 43.5, a, 'push', 'bell')
  const cradle = p.hang(a, 5.5, 41, 4.2, 7)
  const high = p.cp(11.7, 46.2, 4.6)
  const hatch = p.lever(70)
  p.switch(12.6, 47.5, hatch, 'next', 'lever')
  p.deck(34, [[-3, 3]], { look: 'net' })
  p.piece(0, 34, 6, { mat: 'gate', look: 'hatch', when: [[hatch, 0, 0.6]] })
  p.piece(-12, 36.9, 4)
  p.piece(-7.5, 39.6, 3.2)
  p.loot('shard', 5.5, 46.4, 1)
  p.sign(-3, 42, 'The bell moves the cradle', 'way')
  // Below: the first swing leads to the second.
  const land = p.cp(-1, 18, 8.6)
  const b = p.swing(3.8)
  p.switch(2.2, 19.5, b, 'push', 'bell')
  const c1 = p.hang(b, 8.4, 17, 3.8, 6)
  const right = p.cp(12.4, 21.9, 3.2)
  const c = p.swing(4.2)
  p.switch(12.8, 23.4, c, 'push', 'bell')
  const c2 = p.hang(c, 3.6, 22.4, 4.2, 7)
  const left = p.cp(-9.5, 27.6, 9)
  const seal = p.lever(90)
  p.switch(-11.5, 29, seal, 'next', 'lever')
  p.lift(-8, 0.4, 18)
  p.loot('plate', 12.6, 9.4)
  p.piece(12.3, 8, 3.4)
  p.piece(8, 4.6, 3.4)
  p.foe('wisp', 0, land)
  p.win([[seal, 0.99]])
  p.way(`s0`, `p${cradle}`, `p${high}`, `s1`, `p${land}`, `s2`, `p${c1}`, `p${right}`, `s3`, `p${c2}`, `p${left}`, `s4`)
  add(p)
}

{
  const p = new Plan('limbo.procession', 0, [72, 84], {
    name: 'The Procession',
    goal: 'Follow the dead through the winding nave',
    tip: 'Every bell moves the shelves on its own chain. The pilgrims walk whether you ring or not.',
  }, { half: 30, mark: 'arch' }) // prettier-ignore
  // Three galleries, one below the other. The way bends round the end of each.
  p.rock(-30, 36, 17, 38.4)
  p.rock(-17, 18, 30, 20.4)
  p.cp(-3, 46, 13)
  const a = p.swing(4.4)
  p.switch(2.2, 47.5, a, 'push', 'bell')
  const a1 = p.hang(a, 8.6, 45.4, 4.4, 6)
  const a2 = p.hang(a, 17, 45.4, 4.4, 6)
  const right = p.cp(26, 45.8, 8)
  p.pit('nave', 3.6, 17, 38.4)
  p.piece(-20, 46, 12)
  p.piece(-10.6, 47.4, 3)
  p.loot('shard', -23, 47.2, 2)
  p.loot('heart', -20, 47.2, 1)
  // Middle gallery, right to left, on the backs of the procession.
  p.piece(23.5, 39.6, 4)
  p.piece(27.6, 34, 4.8)
  const mid = p.cp(24.6, 27.6, 10.8)
  const walk = p.clock(620)
  const w1 = p.slide(walk, 13.4, 27.2, 4.6, 3.4, 0, { look: 'pall' })
  const w2 = p.slide(walk, 3, 28.2, 4.6, -3.4, 0, { look: 'pall' })
  const b = p.swing(4)
  p.switch(4, 32, b, 'push', 'bell')
  const w3 = p.hang(b, -7, 26.6, 4.4, 6)
  const left = p.cp(-23.4, 27.6, 12.8)
  p.piece(-14.4, 27.2, 3, { crumble: 70 })
  p.pit('crypt', -17, 19, 20.4)
  p.foe('acolyte', 0, left)
  // Lowest gallery: three bells, from the smallest to the largest.
  const low = p.cp(-23, 9.6, 14)
  p.piece(-27.4, 17.6, 4.6)
  const toll = p.order(3)
  p.switch(-26, 11.2, toll, 'order', 'bell', { n: 1, r: 1.2 })
  p.switch(-17.4, 11.2, toll, 'order', 'bell', { n: 0, r: 0.9 })
  p.piece(-10.6, 7.4, 4.4)
  p.piece(-4, 9.4, 4)
  p.switch(-4, 10.9, toll, 'order', 'bell', { n: 2, r: 1.5 })
  p.sign(-20.6, 9.6, 'Small, middle, great', 'way')
  p.door(8, 0, 18, [[toll, 0, 2.5]])
  p.piece(18, 5, 8)
  p.loot('plate', 24, 1.6)
  p.steps(12, 14, 0, 5, 3)
  p.win([[toll, 2.5]])
  p.way(
    `s0`,
    `p${a1}`,
    `p${a2}`,
    `p${right}`,
    `p${mid}`,
    `p${w1}`,
    `p${w2}`,
    `s1`,
    `p${w3}`,
    `p${left}`,
    `p${low}`,
    `s3`,
    `s2`,
    `s4`,
  )
  den(p, 0, 21, 0)
  add(p)
}
{
  const p = new Plan('limbo.nave', 0, [243, 255], {
    name: 'Ropes or Water',
    goal: 'Climb down the bell ropes, or sink through the flooded nave',
    tip: 'Left: a short way over thorns, with shards. Right: slow and safe. Both reach the same bell.',
  }, { seal: true, mark: 'tower' }) // prettier-ignore
  p.cp(0, 53, 9)
  p.sign(-3.4, 53, 'Bell ropes: short, sharp, shards', 'risk')
  p.sign(3.4, 53, 'Flooded nave: slow and safe', 'safe')
  p.rock(-1.2, 12, 1.2, 48)
  // Ropes
  const a = p.swing(3.6)
  p.switch(-6, 50.4, a, 'push', 'bell')
  const r1 = p.piece(-8.6, 48.4, 4)
  const r2 = p.hang(a, -7.4, 38, 3.6, 5.4)
  const r3 = p.piece(-12.4, 32, 3.2)
  p.hook(-6.4, 37)
  const b = p.swing(3.2)
  p.switch(-12.6, 33.6, b, 'push', 'bell')
  const r4 = p.hang(b, -6.6, 26, 3.4, 4.6)
  const r5 = p.piece(-11.8, 20, 3.4)
  p.harm('rope', -7.4, 31.4, 5, 1, 'thorn', { back: true })
  p.harm('rope2', -4, 18, 5.6, 1, 'thorn', { back: true })
  for (const [x, y] of [
    [-3.4, 41],
    [-3.4, 29],
    [-12, 23],
  ] as const)
    p.loot('shard', x, y, 1)
  // A leap past the last rope reaches the lamp of the chapel lift.
  p.piece(-2.9, 24.4, 3)
  p.loot('lift', -2.6, 25.8)
  // Water
  const tap = p.lever(300, { n: 3 })
  p.water(zone(1.2, 12, 14, 44), { rise: { ch: tap, dy: -13 } })
  const n1 = p.piece(4.2, 45.4, 5)
  p.rock(1.2, 34, 9.8, 35.4)
  const n2 = p.piece(5, 35.9, 5)
  p.switch(5, 37.4, tap, 'set', 'valve', { n: 1 })
  p.rock(5.2, 23.6, 14, 25)
  const n3 = p.piece(10, 25.5, 5)
  p.switch(10, 27, tap, 'set', 'valve', { n: 2 })
  p.loot('heart', 12.4, 26.8, 1)
  p.piece(4, 15, 4)
  // Together again
  const end = p.cp(0, 8, 12)
  pilgrim(p, 0, 3.4, 8)
  const seal = p.lever(90)
  p.switch(-3.6, 9.5, seal, 'next', 'bell')
  p.win([[seal, 0.99]])
  p.way(`p${r1}`, `s0`, `p${r2}`, `p${r3}`, `s1`, `p${r4}`, `p${r5}`, `p${end}`, `s4`)
  p.way(`p${n1}`, `p${n2}`, `s2`, `c${tap}>0.9`, `p${n3}`, `s3`, `c${tap}>1.8`, `p${end}`, `s4`)
  add(p)
}
{
  const p = new Plan('limbo.belfry', 0, [343, 355], {
    name: 'The Counterweight',
    goal: 'Reverse the great weight and ring the belfry',
    tip: 'Strike the winch, then stand on the pan. Bells that shake are about to fall.',
  }, { seal: true, mark: 'hanging' }) // prettier-ignore
  p.cp(-7.5, 52, 13)
  p.rock(-14, 40, 4, 41.6)
  p.piece(1.2, 48.6, 3.4)
  const mid = p.piece(9.6, 40.6, 5)
  // The pans hang on one chain. The winch says which of them is heavy.
  const winch = p.lever(60)
  const foot = p.cp(-9.4, 6, 9)
  p.switch(-11.8, 7.6, winch, 'next', 'winch', { r: 1.2 })
  const pan = p.s.pieces.length
  const ride = p.load([pan], { rate: 330, fall: 260, linger: 40, when: [[winch, 0.5]] })
  p.slide(ride, -2.4, 6.6, 4, 0, 27, { look: 'pan' })
  p.slide(ride, 8.4, 33, 4, 0, -27, { look: 'pan' })
  p.switch(11.6, 9, winch, 'next', 'winch', { r: 1.2 })
  p.piece(11.8, 6, 4)
  p.harm('fall1', -2.4, 20, 3, 26, 'shell', {
    beat: { every: 420, warn: 130, live: 26, at: 0 },
    when: [[ride, 0, 0.9]],
  })
  p.piece(-6.6, 18.6, 2.8)
  p.piece(-11.8, 21.4, 3.2)
  p.loot('shard', -12, 23, 2)
  const top = p.cp(-9.6, 34.4, 8.8)
  const bell = p.lever(80, { n: 2 })
  p.switch(-12.2, 36, bell, 'next', 'bell', { r: 1.4 })
  p.foe('wisp', 2, top)
  p.loot('plate', 13, 41.8)
  p.piece(12.6, 27, 2.8)
  p.win([[bell, 0.99]])
  p.way(`p${mid}`, `p${foot}`, `s0`, `p${pan}`, `c${ride}>0.93`, `p${top}`, `s2`)
  add(p)
}
{
  const p = new Plan('limbo.falling', 0, [441, 455], {
    name: 'The Falling Bells',
    goal: 'Ride the great bell down before the dark arrives',
    tip: 'The bell falls as soon as you stand on it. Leap over the beams and back onto its crown.',
  }, { seal: true, mark: 'tower' }) // prettier-ignore
  p.cp(-8.4, 64, 11)
  const fall = p.run(900, { zone: zone(-3, 60, 6, 68) })
  const bell = p.slide(fall, 1, 61.6, 7, 0, -49, { look: 'cradle', mat: 'rest' })
  p.harm('dark', 0, 84, 28, 16, 'dark', { move: [{ ch: fall, dy: -57 }], back: true, when: [[fall, 0.001]] })
  // Beams reach in from the sides, so the courier changes places on the way down.
  p.harm('beam1', 3.4, 48, 3.4, 0.9, 'thorn', {})
  p.harm('beam2', -1.6, 38, 3.4, 0.9, 'thorn', {})
  p.harm('beam3', 3.4, 28, 3.4, 0.9, 'thorn', {})
  p.piece(-10.4, 44, 4)
  p.piece(11.4, 34, 4)
  p.loot('shard', -10.4, 45.4, 2)
  p.loot('shard', 11.4, 35.4, 2)
  p.piece(-9, 22, 4)
  p.piece(9.6, 18, 4)
  const end = p.cp(-8.6, 10.6, 9)
  const seal = p.lever(60)
  p.switch(-11, 12.2, seal, 'next', 'lever')
  p.win([[seal, 0.99]])
  p.way(`p${bell}`, `c${fall}>0.97`, `p${end}`, `s0`)
  add(p)
}
