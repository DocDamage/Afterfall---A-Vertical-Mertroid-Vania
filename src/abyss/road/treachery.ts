import { den, pilgrim, Plan, zone } from './plan.ts'
import type { Stage } from './types.ts'

/** Treachery teaches the crystal: a blow freezes what moves, for as long as the light lasts. */
export const treachery: Stage[] = []
const add = (p: Plan) => void treachery.push(p.s)

{
  const p = new Plan('treachery.freeze', 8, [43, 55], {
    name: 'The First Frost',
    goal: 'Freeze the floes where you need them',
    tip: 'Strike the crystal to stop the floes. Strike it again, or wait, and they drift on.',
  }, { seal: true, mark: 'landmark' }) // prettier-ignore
  p.cp(-9, 50, 9)
  const f = p.lever(20, { back: 900 })
  p.switch(-5.6, 51.5, f, 'next', 'crystal')
  const c = p.clock(420, 0, { stop: [f, 0.5] })
  const a1 = p.slide(c, 0, 52, 4, 4, 0, { look: 'floe' })
  const a2 = p.slide(c, 7, 54.6, 4, -4, 0, { look: 'floe' })
  const right = p.cp(12, 56, 4)
  const g = p.lever(60)
  p.switch(12.6, 57.5, g, 'next', 'lever')
  p.rock(-14, 36, 14, 38, { look: 'door', when: [[g, 0, 0.5]] })
  p.piece(-6, 43, 6)
  p.piece(6, 41, 6)
  // Below, vertical floes: frozen at the right moment they make a stair.
  const low = p.cp(9.6, 12, 8)
  const h = p.lever(20, { back: 900 })
  p.switch(12, 13.5, h, 'next', 'crystal')
  const d = p.clock(480, 0, { stop: [h, 0.5] })
  const b1 = p.slide(d, 2.4, 15, 4, 0, 2.6, { look: 'floe' })
  const b2 = p.slide(d, -4, 18, 4, 0, -2.6, { look: 'floe' })
  const far = p.cp(-11, 21.4, 6)
  const seal = p.lever(60)
  p.switch(-12.2, 22.9, seal, 'next', 'crystal')
  p.loot('shard', -4, 26, 2)
  p.win([[seal, 0.99]])
  p.way(`p${a1}`, `p${a2}`, `p${right}`, `s1`, `p${low}`, `p${b1}`, `p${b2}`, `p${far}`, `s3`)
  add(p)
}
{
  const p = new Plan('treachery.lake', 8, [80, 92], {
    name: 'The Cracking Lake',
    goal: 'Escape across the ice while the lake breaks behind you',
    tip: 'Every floe holds for a moment. Keep going, and use the hooks when the ice is gone.',
  }, { half: 32, mark: 'arch' }) // prettier-ignore
  p.rock(-21, 36, 32, 38.4)
  p.rock(-32, 16, 21, 18.4)
  p.cp(2, 46, 12)
  p.piece(20, 47, 12)
  p.loot('shard', 24, 48.2, 3)
  const r1 = p.run(860, { zone: zone(-32, 38, -5, 60) })
  p.harm('crack1', 48, 48, 30, 20, 'tide', { move: [{ ch: r1, dx: -58 }], back: true, when: [[r1, 0.002]] })
  const a = [
    p.piece(-7.4, 45.4, 4, { crumble: 54, look: 'floe' }),
    p.piece(-13.4, 46.4, 4, { crumble: 54, look: 'floe' }),
    p.piece(-19.4, 45.4, 4, { crumble: 54, look: 'floe' }),
  ]
  p.hook(-13.4, 52)
  const left = p.cp(-27.6, 44.6, 7.6)
  p.pit('lake1', -21, 24, 38.4, 'ice')
  p.piece(-27, 37.6, 5)
  p.piece(-24, 31.4, 4)
  const turn = p.cp(-27, 25.4, 9)
  const r2 = p.run(1250, { zone: zone(-21, 18, 32, 36) })
  p.harm('crack2', -48, 28, 30, 20, 'tide', { move: [{ ch: r2, dx: 60 }], back: true, when: [[r2, 0.002]] })
  const c = p.clock(380)
  const b = [
    p.piece(-18.4, 25.6, 4, { crumble: 54, look: 'floe' }), p.slide(c, -11.6, 26.4, 4, 1.4, 0, { look: 'floe' }), p.piece(-5, 25.6, 4, { crumble: 54, look: 'floe' }),
    p.piece(1.2, 27, 4, { crumble: 54, look: 'floe' }), p.slide(c, 8, 26, 4, -1.4, 0, { look: 'floe' }), p.piece(16.4, 26.6, 4, { crumble: 60, look: 'floe' }),
  ] // prettier-ignore
  p.hook(-2, 32)
  p.hook(11, 32)
  const right = p.cp(27.6, 25.4, 7.6)
  p.pit('lake2', -21, 21, 18.4, 'ice')
  p.piece(27, 17.6, 5)
  p.piece(23.6, 11.6, 4)
  const low = p.cp(23, 6, 11)
  const st = p.piece(11, 7, 6)
  const seal = p.lever(60)
  p.switch(9, 8.5, seal, 'next', 'crystal', { r: 1.3 })
  p.loot('plate', -26, 1.4)
  p.win([[seal, 0.99]])
  p.way(
    ...a.map((i) => `p${i}`),
    `p${left}`,
    `@-22.4,41`,
    `p${turn}`,
    ...b.map((i) => `p${i}`),
    `p${right}`,
    `@22.4,21`,
    `p${low}`,
    `p${st}`,
    `s0`,
  )
  den(p, 8, -23, 0)
  add(p)
}
{
  const p = new Plan('treachery.footprint', 8, [228, 240], {
    name: 'The Footprint in the Ice',
    goal: 'Follow the frozen footprints to the other courier’s camp',
    tip: 'They stopped here before you. The crystal at their camp opens the ice below.',
  }, { mark: 'hanging' }) // prettier-ignore
  const foot = p.cp(0, 8, 11)
  p.piece(-9.6, 52, 8)
  p.piece(9.6, 45, 8)
  const f = p.lever(20, { back: 1100 })
  p.switch(-3.4, 9.5, f, 'next', 'crystal')
  const c = p.clock(400, 0, { stop: [f, 0.5] })
  const a1 = p.slide(c, 7, 12.6, 4, 0, 2.8, { look: 'floe' })
  const a2 = p.piece(12, 16, 4)
  const a3 = p.slide(c, 5.4, 19.6, 4, 0, -2.8, { look: 'floe' })
  const camp = p.cp(-5, 22.4, 11)
  p.loot('page', -8.6, 23.6)
  p.folk(-3, 22.4, 'treachery.courier', 'pilgrim')
  const k = p.lever(60)
  p.switch(-1, 23.9, k, 'next', 'crystal')
  p.rock(-14, 5, -6, 6.4, { look: 'door', when: [[k, 0, 0.5]] })
  p.rock(6, 5, 14, 6.4, { look: 'door', when: [[k, 0, 0.5]] })
  p.rock(-6, 5, 6, 6.4)
  p.win([[k, 0.99]], zone(-14, 0, 14, 4.6))
  p.way(`p${foot}`, `p${a1}`, `p${a2}`, `p${a3}`, `p${camp}`, `s1`, `@-10,3`)
  add(p)
}
{
  const p = new Plan('treachery.crevasse', 8, [424, 436], {
    name: 'Crevasse or Causeway',
    goal: 'Drop through the crevasse, or freeze a causeway',
    tip: 'Left: hammers of ice in a steady beat, with shards. Right: two crystals, no hurry.',
  }, { mark: 'arch' }) // prettier-ignore
  p.cp(0, 54, 10)
  p.sign(-3.6, 54, 'Crevasse: hammers, shards', 'risk')
  p.sign(3.6, 54, 'Causeway: slow and sure', 'safe')
  p.rock(-1.2, 14, 1.2, 50)
  for (const [i, y] of [44, 35, 26].entries()) {
    p.harm(`hammer${i}`, -7.6, y, 12.4, 2.4, 'hammer', {
      beat: { every: 320, warn: 110, live: 50, at: i * 100 },
      back: true,
    })
    p.piece(i % 2 ? -11.4 : -4, y - 4, 4)
    p.loot('shard', i % 2 ? -11.4 : -4, y - 2.8, 1)
  }
  const a = p.lever(80)
  const b = p.lever(80)
  p.piece(5, 46, 5)
  p.switch(5, 47.5, a, 'set', 'crystal', { n: 1 })
  p.rock(1.2, 38, 14, 39.4, { look: 'door', when: [[a, 0, 0.9]] })
  p.piece(10.4, 32, 6)
  p.switch(12, 33.5, b, 'set', 'crystal', { n: 1 })
  p.rock(1.2, 23, 14, 24.4, { look: 'door', when: [[b, 0, 0.9]] })
  p.loot('heart', 4, 26, 1)
  const end = p.cp(0, 7, 14)
  const seal = p.lever(60)
  const e = p.switch(-4.4, 8.5, seal, 'next', 'crystal')
  p.win([[seal, 0.99]])
  p.way(`@-8,31`, `p${end}`, `s${e}`)
  p.way(`s0`, `c${a}>0.95`, `s1`, `c${b}>0.95`, `p${end}`, `s${e}`)
  pilgrim(p, 8, 4, 7)
  add(p)
}
{
  const p = new Plan('treachery.hammers', 8, [613, 625], {
    name: 'The Hall of Hammers',
    goal: 'Climb between the hammer strikes',
    tip: 'One crystal stops all hammers for a while. The shards lie where they strike.',
  }, { mark: 'landmark' }) // prettier-ignore
  p.piece(-9, 53, 9)
  const foot = p.cp(-8, 4, 11)
  const f = p.lever(20, { back: 840 })
  p.switch(-12, 5.5, f, 'set', 'crystal', { n: 1 })
  const beat = (at: number) => ({ beat: { every: 300, warn: 110, live: 26, at, stop: [f, 0.5] as const } })
  const s1 = p.piece(0, 6.8, 4)
  const s2 = p.piece(6, 9.6, 4)
  const mid = p.cp(11.6, 12, 4.8)
  p.harm('h0', 0, 9.4, 4, 5, 'hammer', beat(0))
  p.harm('h1', 6, 12.2, 4, 5, 'hammer', beat(150))
  p.switch(12.8, 13.5, f, 'set', 'crystal', { n: 1 })
  const s3 = p.piece(5, 14.8, 4)
  const s4 = p.piece(-1, 17.6, 4)
  const s5 = p.piece(-7, 20.4, 4)
  p.harm('h2', 5, 17.4, 4, 5, 'hammer', beat(60))
  p.harm('h3', -1, 20.2, 4, 5, 'hammer', beat(180))
  p.harm('h4', -7, 23, 4, 5, 'hammer', beat(270))
  const top = p.cp(-2, 23.4, 5)
  const s6 = p.piece(4.4, 25.6, 4)
  const end = p.cp(11, 27.4, 6)
  const seal = p.lever(60)
  p.switch(12.6, 28.9, seal, 'next', 'crystal')
  p.loot('shard', 0, 8.4, 1)
  p.loot('shard', -7, 21.8, 1)
  p.win([[seal, 0.99]])
  p.way(`p${foot}`, `p${s1}`, `p${s2}`, `p${mid}`, `p${s3}`, `p${s4}`, `p${s5}`, `p${top}`, `p${s6}`, `p${end}`, `s2`)
  add(p)
}
