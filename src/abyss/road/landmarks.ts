import { Plan, zone } from './plan.ts'
export const landmarks = [
  ['The Drowned Cathedral', 'Strike the organ bell to drain the nave.'],
  ['The Silent Ballroom', 'Wake the dancers and ride their chandeliers.'],
  ['The Clockmaker’s Corpse', 'Take the counterweight through the ribs.'],
  ['The Hanging Gardens', 'Cut the anchor to drop the hanging terrace.'],
  ['The Funeral Viaduct', 'Cross above the cortege before the volley.'],
  ['Library of Unwritten Deaths', 'Read the high shelf from the other side of the glass.'],
  ['The Blind Belfry', 'The great bell still swings. Strike the small one.'],
  ['The Lost Sorting Hall', 'Turn the wheel to reverse the mail chute.'],
  ['Inverted Observatory', 'The draft catches you above the lens.'],
] as const
// Each line describes a particular walk, west to east. Signed offsets place the concealed gallery.
const recess = [
  [4, 14, -12, 22, -19, -4],
  [-16, 8, 19, -22, -9, 12],
  [9, -21, 15, -13, 6, 24],
  [19, -9, -22, 13, 4, -16],
  [-7, 18, -14, 23, -23, 11],
  [17, -13, 7, -20, 11, -6],
  [-24, 10, 16, -9, -17, 6],
  [13, -7, -19, 8, 18, -23],
  [-15, 21, -8, 17, -12, 4],
]
// The east and west approaches to a hall are drawn separately. Entry, exit
// and the two landings stay in place so a saved threshold remains valid.
const flights = [
  ['ss', 'sl', 'ws', 'hs', 'ls', 'ss'],
  ['wh', 'rs', 'sc', 'lw', 'hr', 'cs'],
  ['hr', 'wl', 'cs', 'rh', 'ws', 'lc'],
  ['ll', 'sl', 'hr', 'cl', 'wr', 'sh'],
  ['rc', 'ch', 'ss', 'rl', 'cw', 'lc'],
  ['hs', 'sw', 'lh', 'wr', 'ch', 'rl'],
  ['cr', 'sh', 'cw', 'lc', 'hl', 'wr'],
  ['lw', 'cl', 'rs', 'wh', 'sc', 'lr'],
  ['ch', 'hs', 'lw', 'rc', 'cs', 'wh'],
]
export function approach(p: Plan, c: number, j: number, d: number) {
  const path = flights[c]![j]![d < 0 ? 0 : 1]
  const x = (n: number) => n * d
  switch (path) {
    case 's':
      p.steps(x(36), x(33), 0, 10, 6)
      break
    case 'l':
      p.lift(x(33), 0.1, 10, 6)
      p.piece(x(26), 4, 5)
      p.piece(x(30), 7, 4)
      break
    case 'w':
      p.wind(zone(Math.min(x(32), x(37)), 0, Math.max(x(32), x(37)), 11), 0, 13)
      p.piece(x(27), 4, 6)
      p.piece(x(32), 7, 5)
      break
    case 'h':
      p.hang(p.swing(3), x(28), 5.5, 7, 4)
      p.piece(x(35), 3, 5)
      p.piece(x(34), 8, 5)
      break
    case 'r':
      p.slide(p.clock(350), x(28), 5, 8, x(5), 2)
      p.piece(x(36), 3.4, 5)
      p.piece(x(34), 7, 5)
      break
    case 'c':
      p.piece(x(31), 2.6, 8, { crumble: 100 })
      p.piece(x(24), 5, 6)
      p.piece(x(30), 7.5, 6, { crumble: 130 })
      break
  }
}
export function mezzanine(p: Plan, c: number, j: number) {
  const x = recess[c]![j]!,
    d = Math.sign(x)
  const h = 15.4
  p.piece(0, 10, 15)
  p.hook(0, 16)
  if (c === 0 && (j === 0 || j === 5)) {
    p.piece(-d * 5, 12.8, 5)
    p.piece(d, 15.4, 9)
    p.loot('shard', -d * 6, 13.9, 5)
    return x
  }
  const step = j === 2 && x > 0 && x > 14 ? x + 6 * d : x - d * 7
  p.piece(step, 12.8, 6)
  p.piece(x - d * 2.6, h, 9)
  p.loot('shard', step, 13.9, 5)
  if (Math.abs(x) > 10) p.hook(x - d * 5, 18.4)
  if (j === 2) {
    const channel = p.lever(20),
      off: [[number, number, number]] = [[channel, 0, 0]],
      on: [[number, number]] = [[channel, 1]]
    const switchAt = (x: number, look: string) => p.switch(x, 1.3, channel, 'set', look, { n: 1, when: off })
    const tip = landmarks[c]![1]
    p.sign(-31, 0, tip, 'way')
    switch (c) {
      case 0:
        switchAt(-18, 'bell')
        p.water(zone(-28, 0, 28, 7), { vx: 1.7, when: off })
        p.piece(-18, 4, 6, { when: on })
        p.loot('plate', 20, 1, 1, { when: on })
        break
      case 1:
        for (const i of [-1, 1]) {
          const ch = p.swing(3)
          p.hang(ch, i * 18, 5, 8, 5)
          p.switch(i * 15, 1.5, ch, 'push', 'bell', { n: i })
        }
        break
      case 2:
        p.slide(p.clock(410), -21, 5, 8, 0, 4.7)
        p.slide(p.clock(410, 205), 21, 5, 8, 0, 4.7)
        p.harm('gear', -13, 2, 2, 3, 'blade', { move: [{ ch: p.clock(400), dx: 7 }] })
        break
      case 3:
        switchAt(-17, 'chain')
        p.piece(15, 8, 12, { move: [{ ch: channel, dy: -5 }] })
        p.piece(23, 5.8, 7, { when: on })
        p.loot('plate', 18, 4, 1, { when: on })
        break
      case 4:
        for (const i of [-1, 0, 1])
          p.harm('procession' + (i + 1), i * 14, 1.2, 9, 2.4, 'shell', {
            beat: { every: 460, warn: 125, live: 24, at: 145 * (1 - i) },
          })
        p.piece(16, 4, 10)
        p.hook(-14, 8)
        break
      case 5:
        p.rock(18, 0, 19, 6.6, { look: 'screen' })
        p.steps(11, 15, 0, 10, 5)
        p.piece(24, 4, 6)
        p.loot('shard', 25, 5, 9)
        break
      case 6: {
        const ch = p.swing(5)
        p.switch(-18, 1.4, ch, 'push', 'bell', { n: 1 })
        p.hang(ch, -12, 6, 7, 9)
        p.harm('clapper', -12, 4, 3, 2, 'blade', { move: [{ ch, arc: 10 }] })
        break
      }
      case 7:
        switchAt(-14, 'wheel')
        p.wind(zone(-12, 0, 25, 6), 6, 0, { when: off })
        p.wind(zone(-12, 0, 25, 6), -5, 0, { when: on })
        p.lift(20, 0.1, 10, 6)
        break
      case 8:
        p.wind(zone(-23, 0, -16, 15), 0, 16)
        p.piece(-20, 13, 8)
        p.hook(18, 8)
        p.piece(17, 5, 7, { crumble: 78 })
        break
    }
  }
  return x
}
