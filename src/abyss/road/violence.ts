import { den, pilgrim, Plan, zone } from './plan.ts'
import type { Stage } from './types.ts'

/** Violence teaches the anchor: cut in the right order, tendons snap back and carry whatever hangs on them. */
export const violence: Stage[] = []
const add = (p: Plan) => void violence.push(p.s)

{
  const p = new Plan('violence.anchors', 6, [43, 55], {
    name: 'The First Tendon',
    goal: 'Cut the anchors, one knot first',
    tip: 'Each anchor carries knots. Cut the one with a single knot first, then two, then three.',
  }, { seal: true, mark: 'landmark' }) // prettier-ignore
  p.cp(-7.4, 52, 13)
  const o = p.order(2)
  p.switch(-12, 53.5, o, 'order', 'anchor', { n: 1 })
  p.switch(-3.4, 53.5, o, 'order', 'anchor', { n: 0 })
  p.rock(-14, 40, 14, 41.6, { look: 'door', when: [[o, 0, 1.5]] })
  p.piece(8, 47, 6)
  const low = p.cp(0, 8, 13)
  const q = p.order(3)
  const a = p.piece(-9.6, 11, 4.4)
  const b = p.piece(-12, 14, 3.4)
  const c = p.piece(9.6, 11, 4.4)
  const d = p.piece(12, 14, 3.4)
  p.switch(-12, 15.5, q, 'order', 'anchor', { n: 0 })
  p.switch(12, 15.5, q, 'order', 'anchor', { n: 1 })
  p.switch(0, 9.5, q, 'order', 'anchor', { n: 2 })
  const t = p.run(60, { from: [[q, 0.5]] })
  p.slide(t, -4, 24, 5, 0, -5, { look: 'tendon' })
  p.loot('shard', 0, 22, 2)
  p.win([[q, 2.5]])
  p.way(`s1`, `s0`, `p${low}`, `p${a}`, `p${b}`, `s2`, `p${low}`, `p${c}`, `p${d}`, `s3`, `p${low}`, `s4`)
  add(p)
}
{
  const p = new Plan('violence.tide', 6, [80, 92], {
    name: 'The Rising Tide',
    goal: 'Wind up through the ribs before the blood reaches you',
    tip: 'The tide never stops, but it waits below the last lantern when it takes you.',
  }, { half: 30, mark: 'arch' }) // prettier-ignore
  // Down on the left without haste, then up again on the right with the tide behind.
  p.rock(-14, 16, 14, 46)
  p.cp(0, 53, 14)
  p.piece(-19, 47, 5)
  p.piece(-25, 38, 6)
  p.piece(-18.6, 29, 5)
  p.piece(-26, 20, 6)
  const low = p.cp(-20, 9, 12)
  const under = p.piece(-8, 8, 5)
  const mid = p.cp(3, 7, 12)
  p.loot('shard', -27, 1.4, 2)
  const rise = p.run(2300, { zone: zone(12, 4, 30, 30) })
  p.harm('tide', 0, -10, 60, 16, 'tide', { move: [{ ch: rise, dy: 50 }], back: true, when: [[rise, 0.002]] })
  const k = [
    p.piece(17, 9, 4, { look: 'tendon' }), p.piece(23, 11.8, 4, { look: 'tendon' }), p.piece(27.6, 14.6, 4, { look: 'tendon' }), p.piece(21.6, 17.4, 4, { crumble: 90, look: 'tendon' }),
    p.piece(16.4, 20.2, 4, { crumble: 90, look: 'tendon' }), p.piece(22, 23, 4, { look: 'tendon' }),
  ] // prettier-ignore
  const rest = p.cp(27, 25.6, 5.6)
  k.push(
    p.piece(20.6, 28.4, 4, { crumble: 90, look: 'tendon' }),
    p.piece(16.4, 31.2, 4, { look: 'tendon' }),
    p.piece(22, 34, 4, { crumble: 90, look: 'tendon' }),
    p.piece(27.4, 36.8, 4, { look: 'tendon' }),
    p.piece(21.6, 39.6, 4, { look: 'tendon' }),
  )
  p.harm('thorn', 21.6, 26, 3, 1, 'thorn')
  const top = p.cp(21, 42.4, 10)
  const seal = p.lever(60)
  p.switch(24, 43.9, seal, 'next', 'anchor', { r: 1.3 })
  p.loot('plate', 28, 45)
  p.win([[seal, 0.99]])
  p.way(
    `p${low}`,
    `p${under}`,
    `p${mid}`,
    ...k.slice(0, 6).map((i) => `p${i}`),
    `p${rest}`,
    ...k.slice(6).map((i) => `p${i}`),
    `p${top}`,
    `s0`,
  )
  den(p, 6, 17.6, 42.4)
  add(p)
}
{
  const p = new Plan('violence.waves', 6, [226, 238], {
    name: 'Between the Nerves',
    goal: 'Leap the thorn waves and strike both nerves',
    tip: 'The waves run in one rhythm. Jump when the thorns are a body’s length away.',
  }, { mark: 'hanging' }) // prettier-ignore
  p.piece(-9, 50, 9)
  p.piece(9, 42, 9)
  p.piece(-9, 34, 9)
  const foot = p.cp(0, 6, 24, { look: 'deck' })
  const w = p.clock(380, 0, { wave: 'ramp' })
  p.harm('wave', 0, 6.5, 1.8, 1, 'thorn', { move: [{ ch: w, dx: 15 }] })
  const a = p.order(4)
  p.switch(-11, 7.5, a, 'order', 'anchor', { n: 0 })
  p.switch(11, 7.5, a, 'order', 'anchor', { n: 1 })
  const u = p.piece(-10.6, 13.4, 5)
  const v = p.piece(-5, 10, 3.6)
  const x = p.piece(10.6, 13.4, 5)
  const y = p.piece(5, 10, 3.6)
  p.switch(-12, 14.9, a, 'order', 'anchor', { n: 2 })
  p.switch(12, 14.9, a, 'order', 'anchor', { n: 3 })
  p.loot('shard', 0, 16, 2)
  p.win([[a, 3.5]])
  p.way(`p${foot}`, `s0`, `s1`, `p${v}`, `p${u}`, `s2`, `p${y}`, `p${x}`, `s3`)
  add(p)
}
{
  const p = new Plan('violence.snare', 6, [372, 384], {
    name: 'The Snare',
    goal: 'Cut the tendons that hold the swing, then ride it',
    tip: 'A tendon swings on once it is struck. Its far end reaches the ledge.',
  }, { mark: 'landmark' }) // prettier-ignore
  p.piece(9, 52, 9)
  const foot = p.cp(-9, 6, 9)
  const o = p.order(2)
  p.switch(-12, 7.5, o, 'order', 'anchor', { n: 0 })
  p.switch(-6, 7.5, o, 'order', 'anchor', { n: 1 })
  const s = p.swing(4.6, { push: 1.1, max: 1.15 })
  const c1 = p.hang(s, 0.4, 8, 4, 8, { look: 'tendon', when: [[o, 1.5]] })
  p.switch(-3.6, 9.4, s, 'push', 'string', { when: [[o, 1.5]] })
  const mid = p.cp(10.6, 14, 6.6)
  const t = p.swing(4.6, { push: 1.1, max: 1.15 })
  p.switch(6.6, 15.5, t, 'push', 'string')
  const c2 = p.hang(t, 1.6, 14.6, 4.4, 8, { look: 'tendon' })
  const top = p.cp(-10.4, 21, 7)
  const seal = p.lever(60)
  p.switch(-12.2, 22.5, seal, 'next', 'anchor')
  p.pit('hooks', -4, 7, 0)
  p.harm('hook', 0, 27, 6, 1, 'thorn')
  p.loot('shard', 0, 29.4, 2)
  p.win([[seal, 0.99]])
  p.way(`p${foot}`, `s0`, `s1`, `s2`, `p${c1}`, `p${mid}`, `s3`, `p${c2}`, `p${top}`, `s4`)
  add(p)
}
{
  const p = new Plan('violence.wound', 6, [569, 581], {
    name: 'The Wound or the Vein',
    goal: 'Fall through the open wound, or follow the vein',
    tip: 'Left: a straight fall between thorns, with shards. Right: cut two anchors and walk.',
  }, { mark: 'arch' }) // prettier-ignore
  p.cp(0, 54, 10)
  p.sign(-3.6, 54, 'The wound: thorns, shards', 'risk')
  p.sign(3.6, 54, 'The vein: slow', 'safe')
  p.rock(-1.2, 14, 1.2, 50)
  for (const [i, y] of [46, 38, 30, 22].entries()) {
    const left = i % 2 === 0
    p.harm(`rib${i}`, left ? -10.6 : -4.2, y, left ? 6.8 : 6, 1, 'thorn', { back: true })
    p.loot('shard', left ? -4 : -11, y - 2, 1)
  }
  const o = p.order(1)
  const q = p.order(1)
  p.piece(8, 47, 9)
  p.switch(11.4, 48.5, o, 'order', 'anchor', { n: 0 })
  p.rock(1.2, 38, 14, 39.4, { look: 'door', when: [[o, 0, 0.5]] })
  p.piece(5, 31, 6)
  p.switch(4, 32.5, q, 'order', 'anchor', { n: 0 })
  p.rock(1.2, 23, 14, 24.4, { look: 'door', when: [[q, 0, 0.5]] })
  p.loot('heart', 12, 26, 1)
  const end = p.cp(-2.5, 7, 19)
  const seal = p.lever(60)
  const e = p.switch(-4.4, 8.5, seal, 'next', 'anchor')
  p.win([[seal, 0.99]])
  p.way(`@-4,44`, `@-10.4,36`, `@-4,28`, `@-10.4,20`, `p${end}`, `s${e}`)
  p.way(`s0`, `s1`, `p${end}`, `s${e}`)
  pilgrim(p, 6, 4, 7)
  add(p)
}
