import { den, pilgrim, Plan } from './plan.ts'
import type { Stage } from './types.ts'

/** Fraud teaches the string: one pull moves two things, and the second one always moves the other way. */
export const fraud: Stage[] = []
const add = (p: Plan) => void fraud.push(p.s)

{
  const p = new Plan('fraud.string', 7, [43, 55], {
    name: 'The First String',
    goal: 'Pull the string and watch the other side',
    tip: 'Every shelf has a twin in the reflection. When one comes closer, the other leaves.',
  }, { seal: true, mark: 'landmark' }) // prettier-ignore
  p.cp(0, 52, 9)
  const a = p.lever(150)
  p.switch(-3, 53.5, a, 'next', 'string')
  const l1 = p.slide(a, -13, 52.6, 4, 5, 0, { look: 'glass' })
  p.slide(a, 8, 52.6, 4, 5, 0, { look: 'glass' })
  const left = p.piece(-12, 55.6, 4)
  p.piece(12.4, 55.6, 3.2)
  const b = p.lever(60)
  p.switch(-12.4, 57.1, b, 'next', 'string')
  p.loot('shard', 12.4, 56.8, 2)
  p.rock(-14, 38, 14, 39.6, { look: 'door', when: [[b, 0, 0.5]] })
  // The lower hall mirrors the upper one, so the same pull has the opposite result.
  const low = p.cp(0, 16, 9)
  const c = p.lever(150)
  p.switch(3, 17.5, c, 'next', 'string')
  p.slide(c, -8, 16.8, 4, -5, 0, { look: 'glass' })
  const r2 = p.slide(c, 13, 16.8, 4, -5, 0, { look: 'glass' })
  const top = p.cp(12, 19.8, 4)
  const seal = p.lever(60)
  p.switch(12.6, 21.3, seal, 'next', 'mirror')
  p.piece(-12, 20, 4)
  p.loot('shard', -12, 21.2, 2)
  p.win([[seal, 0.99]])
  p.way(`s0`, `c${a}>0.95`, `p${l1}`, `p${left}`, `s1`, `p${low}`, `s2`, `c${c}>0.95`, `p${r2}`, `p${top}`, `s3`)
  add(p)
}
{
  const p = new Plan('fraud.mirror', 7, [80, 92], {
    name: 'The Shaft and Its Reflection',
    goal: 'Find the wing whose reflection does not lie',
    tip: 'Both wings look alike. In the false one the lantern hangs on the wrong side.',
  }, { half: 32, mark: 'arch' }) // prettier-ignore
  p.rock(-20, 32, 20, 34.4)
  p.rock(-32, 12, 14, 14.4)
  p.cp(0, 45, 14)
  p.sign(0, 45, 'One wing leads back here', 'way')
  // The false wing in the west ends in glass that is not there.
  p.piece(-11.4, 43.6, 4, { look: 'glass' })
  p.piece(-17.6, 45, 4, { look: 'glass' })
  p.cp(-27, 43.6, 9)
  p.piece(-27, 36, 9, { sham: true, look: 'glass', tell: [p.lever(30), 0.5] })
  p.rock(-32, 32, -20, 34.4)
  p.loot('page', -29.6, 45)
  // The true wing in the east.
  const t1 = p.piece(11.4, 43.6, 4, { look: 'glass' })
  const t2 = p.piece(17.6, 45, 4, { look: 'glass' })
  const east = p.cp(27, 43.6, 9)
  p.pit('glass1', -20, 20, 34.4)
  p.piece(26, 36, 5)
  p.piece(23, 29.6, 4)
  const turn = p.cp(26.4, 23.4, 9)
  const a = p.lever(120)
  p.switch(23.4, 24.9, a, 'next', 'string')
  const g1 = p.slide(a, 24, 27, 4, -7.4, -4, { look: 'glass' })
  const g2 = p.slide(a, 4, 24, 4, 6, 0, { look: 'glass' })
  const mid = p.cp(2, 22, 7)
  const b = p.lever(120)
  p.switch(-0.4, 23.5, b, 'next', 'string')
  const g3 = p.slide(b, -14, 22.6, 4, 7.6, 0, { look: 'glass' })
  const g4 = p.slide(b, -9, 25.4, 4, -5.4, -2, { look: 'glass' })
  const west = p.cp(-25.6, 22, 11)
  p.pit('glass2', -20, 13, 14.4)
  const c = p.lever(60)
  p.switch(-29.4, 23.5, c, 'next', 'mirror')
  p.door(14.6, 0, 12, [[c, 0, 0.5]])
  p.piece(18, 15.4, 5)
  const low = p.cp(23, 6, 12)
  const st = p.piece(9, 7, 6)
  const seal = p.lever(60)
  p.switch(7, 8.5, seal, 'next', 'string', { r: 1.3 })
  p.loot('plate', -28, 1.4)
  p.win([[seal, 0.99]])
  p.way(
    `p${t1}`,
    `p${t2}`,
    `p${east}`,
    `@21.4,38`,
    `p${turn}`,
    `s0`,
    `c${a}>0.95`,
    `p${g1}`,
    `p${g2}`,
    `p${mid}`,
    `s1`,
    `c${b}>0.95`,
    `p${g3}`,
    `p${g4}`,
    `p${west}`,
    `s2`,
    `p${g4}`,
    `p${g3}`,
    `p${mid}`,
    `p${g2}`,
    `@17,15`,
    `p${low}`,
    `p${st}`,
    `s3`,
  )
  den(p, 7, -25, 0)
  add(p)
}
{
  const p = new Plan('fraud.puppets', 7, [228, 240], {
    name: 'The Puppet Stage',
    goal: 'Pull three strings until the whole stair hangs right',
    tip: 'Each string moves its own shelf and the one after it.',
  }, { mark: 'hanging' }) // prettier-ignore
  p.piece(-9, 50, 9)
  p.piece(9, 42, 9)
  const foot = p.cp(0, 5, 14)
  const a = p.lever(100)
  const b = p.lever(100)
  const c = p.lever(100)
  p.switch(-5.4, 6.5, a, 'next', 'string')
  p.switch(0, 6.5, b, 'next', 'string')
  p.switch(5.4, 6.5, c, 'next', 'string')
  const move = (own: number, before: number | null, dx: number) => [
    { ch: own, dx },
    ...(before === null ? [] : [{ ch: before, dx: -dx }]),
  ]
  // Right for the climb: first string pulled, second pulled, third left alone.
  const s1 = p.piece(4, 7.8, 4, { look: 'glass', move: move(a, null, -12) })
  const s2 = p.piece(-8, 10.6, 4, { look: 'glass', move: move(b, a, 6) })
  const s3 = p.piece(4, 13.4, 4, { look: 'glass', move: move(c, b, 6) })
  const s4 = p.piece(4, 16.2, 4, { look: 'glass' })
  const top = p.cp(-5, 19, 9)
  const seal = p.lever(60)
  p.switch(-8.4, 20.5, seal, 'next', 'string')
  p.loot('shard', 12, 18, 2)
  p.piece(12, 16.6, 3)
  p.win([[seal, 0.99]])
  p.way(`p${foot}`, `s0`, `s1`, `c${b}>0.95`, `p${s1}`, `p${s2}`, `p${s3}`, `p${s4}`, `p${top}`, `s3`)
  add(p)
}
{
  const p = new Plan('fraud.shortcut', 7, [424, 436], {
    name: 'The False Shortcut',
    goal: 'Take the offered shortcut, or follow the strings',
    tip: 'Left: the shortcut is real, but its toll is thorns. Right: every string shows its end.',
  }, { mark: 'arch' }) // prettier-ignore
  p.cp(0, 54, 10)
  p.sign(-3.6, 54, 'Shortcut', 'risk')
  p.sign(3.6, 54, 'Follow the strings', 'safe')
  p.rock(-1.2, 14, 1.2, 50)
  const k = p.clock(340)
  for (const [i, y] of [45, 36, 27].entries()) {
    p.harm(`l${i}`, -13, y, 8, 1, 'thorn', { back: true, move: [{ ch: k, dx: i % 2 ? -1.6 : 1.6 }] })
    p.harm(`r${i}`, -2.4, y, 8, 1, 'thorn', { back: true, move: [{ ch: k, dx: i % 2 ? -1.6 : 1.6 }] })
    p.loot('shard', -7.6, y - 3, 1)
  }
  const a = p.lever(110)
  const b = p.lever(110)
  p.piece(4, 47, 5)
  p.switch(4, 48.5, a, 'next', 'string')
  p.rock(1.2, 38, 14, 39.4, { look: 'door', when: [[a, 0, 0.9]] })
  p.piece(10.6, 32, 6)
  p.switch(12, 33.5, b, 'next', 'string')
  p.rock(1.2, 23, 14, 24.4, { look: 'door', when: [[b, 0, 0.9]] })
  p.loot('heart', 4, 26, 1)
  const end = p.cp(0, 7, 14)
  const seal = p.lever(60)
  const e = p.switch(-4.4, 8.5, seal, 'next', 'mirror')
  p.win([[seal, 0.99]])
  p.way(`@-7.6,41`, `@-7.6,32`, `@-7.6,22`, `p${end}`, `s${e}`)
  p.way(`s0`, `c${a}>0.95`, `s1`, `c${b}>0.95`, `p${end}`, `s${e}`)
  pilgrim(p, 7, 4, 7)
  add(p)
}
{
  const p = new Plan('fraud.puppeteer', 7, [613, 625], {
    name: 'The Puppeteer’s Seat',
    goal: 'Climb the strings to the seat above the stage',
    tip: 'The seat sinks while you hang below it. Use the hooks when a shelf leaves.',
  }, { mark: 'landmark' }) // prettier-ignore
  p.piece(9, 54, 9)
  const foot = p.cp(-8, 4, 11)
  const q = p.clock(420)
  const s1 = p.slide(q, -1, 7, 4, 3, 0, { look: 'glass' })
  const s2 = p.slide(q, 6, 9.8, 4, -3, 0, { look: 'glass' })
  const rest = p.cp(11.4, 12.4, 5)
  const a = p.lever(110)
  p.switch(12.6, 13.9, a, 'next', 'string')
  const s3 = p.slide(a, -7, 15, 4, 11, 0, { look: 'glass' })
  const s4 = p.slide(a, 6, 17.6, 4, -8, 0, { look: 'glass' })
  const left = p.cp(-10.6, 19.6, 6)
  p.hook(-3, 27)
  p.harm('string', 3, 21.6, 6, 1, 'blade', { beat: { every: 360, warn: 120, live: 22, at: 0 } })
  const s5 = p.piece(-5, 22.4, 3.4, { look: 'glass' })
  const s6 = p.piece(1, 25, 3.4, { look: 'glass' })
  const top = p.cp(9, 27, 9)
  const seal = p.lever(60)
  p.switch(12, 28.5, seal, 'next', 'string')
  p.foe('duelist', 0, top)
  p.loot('shard', -12, 29, 2)
  p.piece(-12, 27.6, 3)
  p.win([[seal, 0.99]])
  p.way(
    `p${foot}`,
    `p${s1}`,
    `p${s2}`,
    `p${rest}`,
    `s0`,
    `c${a}>0.95`,
    `p${s3}`,
    `p${s4}`,
    `p${left}`,
    `p${s5}`,
    `p${s6}`,
    `p${top}`,
    `s1`,
  )
  add(p)
}
