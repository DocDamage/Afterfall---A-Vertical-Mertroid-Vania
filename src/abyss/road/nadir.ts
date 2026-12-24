import { gadget, RISE } from './gadgets.ts'
import { Plan, turned, zone } from './plan.ts'
import type { Cond, Stage } from './types.ts'

/** The last circle: down through the ruins of earlier choices, up through nine memories, and home with the letter. */
export const nadir: Stage[] = []
const N = 9
const add = (p: Plan) => void nadir.push(p.s)

{
  const p = new Plan('nadir.camps', N, [0, 12], {
    name: 'The Ruined Camps',
    goal: 'Find a way down through what you built',
    tip: 'Whatever you raised in the camps changes this place. With or without it, there is a way down.',
  }, { next: 'nadir.crossing', mark: 'landmark' }) // prettier-ignore
  const mason = p.fact('mason')
  const bell = p.fact('bell')
  const baker = p.fact('baker')
  p.cp(0, 53, 12)
  // The mason's stair is short. Without it, the broken shelves lead round by the left.
  p.piece(8.6, 51, 4, { when: [[mason, 1]] })
  p.piece(11.6, 47, 4, { when: [[mason, 1]] })
  p.rock(-6, 41, 14, 43, { look: 'door', when: [[mason, 0, 0.5]] })
  p.rock(-6, 41, 6, 43, { when: [[mason, 1]] })
  const l1 = p.piece(-10, 47, 5, { crumble: 100 })
  p.loot('shard', 12, 48.4, 2, { when: [[mason, 1]] })
  // The bell keeper hung a bell above the pit. Everybody else waits for the drifting stones.
  const mid = p.cp(-8.6, 32, 9)
  const s = p.swing(4.2, { push: 1.2, max: 1.2 })
  p.switch(-5, 33.5, s, 'push', 'bell', { when: [[bell, 1]] })
  p.hang(s, 1.4, 33, 4, 6, { when: [[bell, 1]] })
  const drift = p.clock(420)
  const d1 = p.slide(drift, 0.4, 32.4, 4, 2.6, 0, { look: 'cart', when: [[bell, 0, 0.5]] })
  const east = p.cp(10, 34.4, 7)
  p.pit('ash', -4, 6, 26)
  p.rock(-4, 24, 6.4, 26)
  // The baker left bread. The oven also keeps a second door open.
  p.loot('heart', 12, 35.4, 1, { when: [[baker, 1]] })
  const gate = p.lever(60)
  p.switch(8, 35.9, gate, 'next', 'lever')
  p.rock(6.4, 24, 14, 25.4, { look: 'door', when: [[gate, 0, 0.5]] })
  const low = p.cp(4, 9, 12)
  const seal = p.lever(60)
  p.switch(0, 10.5, seal, 'next', 'bell')
  p.folk(7, 9, 'nadir.camps', 'pilgrim')
  p.win([[seal, 0.99]])
  p.way(`p${l1}`, `p${mid}`, `p${d1}`, `p${east}`, `s1`, `p${low}`, `s2`)
  add(p)
}
{
  const p = new Plan('nadir.crossing', N, [0, 12], {
    name: 'The Parting',
    goal: 'Take the road that your pact left open',
    tip: 'An ally holds the rope. A rival cut it. Alone, you find the long way round.',
  }, { half: 30, next: 'nadir.deep', mark: 'arch' }) // prettier-ignore
  const ally = p.fact('ally')
  const rival = p.fact('rival')
  p.rock(-30, 36, -8, 38)
  p.rock(8, 36, 21, 38)
  p.rock(-21, 16, 30, 18)
  p.cp(0, 47, 14)
  // With an ally: straight down the middle on held ropes. Nobody else can use them.
  p.rock(-8, 36, 8, 38, { look: 'door', when: [[ally, 0, 0.5]] })
  p.sign(-4, 47, 'The rope is held for friends', 'way')
  // Everybody: over the drifting stones in the east.
  const c = p.clock(440)
  const a1 = p.slide(c, 10.6, 46.4, 4, 1.4, 0, { look: 'cart' })
  const a2 = p.piece(17.4, 47.4, 4)
  const right = p.cp(26, 45.6, 7.6)
  // A rival has set blades on the way and left a purse behind.
  p.harm('trap1', 14, 49.4, 2.4, 3, 'blade', { when: [[rival, 1]], beat: { every: 320, warn: 120, live: 24, at: 0 } })
  p.loot('shard', 28, 47, 4, { when: [[rival, 1]] })
  p.piece(27, 38, 5)
  p.piece(23.4, 32, 4)
  const turn = p.cp(25, 26, 10)
  const b1 = p.piece(16.4, 26.4, 4)
  const b2 = p.piece(10, 27.4, 4, { crumble: 90 })
  const mid = p.cp(0, 25, 12)
  p.harm('trap2', 10, 30, 2.4, 3, 'blade', { when: [[rival, 1]], beat: { every: 320, warn: 120, live: 24, at: 160 } })
  const b3 = p.slide(c, -11, 25.6, 4, 1.4, 0, { look: 'cart' })
  const b4 = p.piece(-17, 26.4, 4, { crumble: 90 })
  const left = p.cp(-26, 25, 7.6)
  p.pit('dark', -20, 20, 18)
  const low = p.cp(-23, 8, 12)
  p.folk(-26, 8, 'nadir.parting', 'pilgrim')
  const last = p.piece(-11.4, 7, 6)
  const seal = p.lever(60)
  p.switch(-9.6, 8.5, seal, 'next', 'lever', { r: 1.3 })
  p.win([[seal, 0.99]])
  p.way(
    `p${a1}`,
    `p${a2}`,
    `p${right}`,
    `@22,41`,
    `p${turn}`,
    `p${b1}`,
    `p${b2}`,
    `p${mid}`,
    `p${b3}`,
    `p${b4}`,
    `p${left}`,
    `@-21.8,21`,
    `p${low}`,
    `p${last}`,
    `s0`,
  )
  add(p)
}
{
  const p = new Plan('nadir.deep', N, [0, 12], {
    name: 'Where the Fall Ends',
    goal: 'Turn the weight of the world',
    tip: 'The wheel turns gravity for a few seconds. Walk along the ceiling, then come down on the high ledge.',
  }, { next: 'nadir.memory1', mark: 'hanging' }) // prettier-ignore
  p.cp(-7, 30, 12)
  p.piece(7, 30, 14)
  // Beside the wheel everything falls upward for a while. Whoever walks along the ceiling comes down on the ledge.
  const w = p.lever(30, { back: 760 })
  p.switch(-3, 31.5, w, 'set', 'winch', { n: 1 })
  p.flip(zone(0, 30, 14, 60), [[w, 0.5]])
  p.piece(7, 58, 14, { mat: 'rest', look: 'spine' })
  p.rock(-1, 58.4, 14, 60)
  p.rock(-1, 40, 0, 58)
  const ledge = p.cp(10.6, 51, 6.8)
  const k = p.lever(60)
  p.switch(12.6, 52.5, k, 'set', 'winch', { n: 1 })
  p.loot('shard', 4, 55, 3)
  p.rock(-14, 20, 14, 22, { look: 'door', when: [[k, 0, 0.5]] })
  const low = p.cp(0, 8, 14)
  const seal = p.lever(70)
  p.switch(0, 9.5, seal, 'next', 'bell', { r: 1.6 })
  p.loot('heart', -10, 3, 1)
  p.win([[seal, 0.99]])
  p.way(`s0`, `@9,56.6`, `c${w}<0.5`, `p${ledge}`, `s1`, `p${low}`, `s2`)
  add(p)
}

const kept = [
  'the bells',
  'the hands',
  'the flood',
  'the scales',
  'the river',
  'the mirror',
  'the anchors',
  'the strings',
  'the ice',
]
/** Three memories in one room, upside down. Every chamber asks its circle's machine once more. */
function memory(k: 0 | 1 | 2) {
  const cs = [[8, 7, 6], [5, 4, 3], [2, 1, 0]][k]!
  const H = 20
  const p = new Plan(`nadir.memory${k + 1}`, N, [0, 13], {
    name: ['Three Cold Memories', 'Three Burning Memories', 'Three First Memories'][k]!,
    goal: `Rise through ${cs.map((c) => kept[c]).join(', ')}`,
    tip: 'You fall upward here. Every lantern keeps what you remembered.',
  }, { top: 65, next: k < 2 ? `nadir.memory${k + 2}` : undefined, mark: 'landmark' } as Partial<Stage>) // prettier-ignore
  p.cp(0, 62, 10)
  const way: string[] = []
  cs.forEach((c, i) => {
    const y = (2 - i) * H
    const s: 1 | -1 = i % 2 ? 1 : -1
    if (i < 2) {
      p.rock(-14, y - 1.6, -3, y)
      p.rock(3, y - 1.6, 14, y)
    }
    // Both halves of the floor carry a lantern, so a slip costs one jump.
    const land = p.cp(-s * 7.5, y + 0.4, 11)
    p.piece(s * 7.5, y + 0.4, 11, { mat: 'rest', look: 'rest' })
    const go = gadget(p, c, y + 0.4, s)
    const top = p.cp(s * 7.5, y + 0.4 + RISE, 11, { look: 'spine' })
    const key = p.lever(50)
    const sw = p.switch(s * 11, y + 1.9 + RISE, key, 'set', 'bell', { n: 1, r: 1.3 })
    if (i < 2) p.rock(-3, y - 1.6, 3, y, { look: 'door', when: [[key, 0, 0.5]] })
    p.harm(`m${i}`, -s * 6, y + 6.6, 6, 1.2, 'blade', { beat: { every: 420, warn: 130, live: 22, at: 90 * i } })
    way.push(...(i ? [`@0,${y + 14}`] : []), `p${land}`, ...go, `p${top}`, `s${sw}`)
    if (i === 2) p.win([[key, 0.95]])
  })
  p.way(...way)
  nadir.push(turned(p.s))
} // prettier-ignore
memory(0)
memory(1)
memory(2)

{
  const all: Cond[] = []
  const p = new Plan('nadir.home', N, [0, 6], {
    name: 'The Last Letter',
    goal: 'Carry the last letter home',
    tip: 'Everybody you helped is here. Knock when you are ready.',
  }, { half: 30, kind: 'home', mark: 'arch' }) // prettier-ignore
  p.cp(-24, 6, 11)
  const steps = [p.piece(-14, 7.6, 6), p.piece(-6, 9, 6), p.piece(2, 7.6, 6), p.piece(10, 9, 6)]
  p.cp(22, 7, 14)
  const people = ['limbo', 'lust', 'gluttony', 'greed', 'wrath', 'heresy', 'violence', 'fraud', 'treachery']
  const at = [
    [-27, 6],
    [-21, 6],
    [-14, 7.6],
    [-6, 9],
    [2, 7.6],
    [10, 9],
    [17, 7],
    [19.4, 7],
    [21.8, 7],
  ] as const
  people.forEach((c, i) => {
    const f = p.fact(`${c}.pilgrim`)
    p.folk(at[i]![0], at[i]![1], `home.${c}`, 'pilgrim', [[f, 1]])
  })
  const door = p.lever(120)
  p.switch(27, 8.5, door, 'next', 'bell', { r: 1.4 })
  p.win([[door, 0.99], ...all])
  p.way(...steps.map((i) => `p${i}`), `s0`)
  add(p)
}
