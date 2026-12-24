import { Plan, starts } from './plan.ts'
import { gadget, RISE } from './gadgets.ts'
import type { Cond, Stage } from './types.ts'

/** What a giant asks for: climb it, run from it, or besiege it. */
export type Role = 'terrain' | 'pursuit' | 'siege'
export interface Heart {
  /** Piece that carries it, and its place on that piece. */
  on: number
  x: number
  /** It shows itself as soon as this holds. */
  open: Cond[]
}
export interface Giant { row: number; c: number; form: number; role: Role; long: boolean; st: Stage; hearts: Heart[]; escape: boolean; goals: string[]; ways: string[][] } // prettier-ignore

const T = 'terrain'
const P = 'pursuit'
const G = 'siege'
/** Three different fights in every circle, in a changing order. The long one is marked. */
const cast: [Role, Role, Role, long: number][] = [
  [T, P, G, 2], [G, P, T, 2], [T, P, G, 1], [P, G, T, 1], [T, G, P, 1],
  [P, T, G, 1], [T, P, G, 0], [P, T, G, 2], [T, P, G, 1],
] // prettier-ignore
const names = [
  ['The Choir Below', 'Vesperwing', 'The First Reliquary'],
  ['The Thorn Bride', 'Silk Eater', 'The Rose Oracle'],
  ['The Bottomless Gut', 'Gullet of Flies', 'The Banquet Saint'],
  ['The Coin Serpent', 'The Vault Keeper', 'The Hollow Mint'],
  ['Chainbreaker', 'The Drowned Admiral', 'The Iron Judge'],
  ['The Ash Prophet', 'The Burning Choir', 'The False Sun'],
  ['The Flayed Root', 'The Crimson Host', 'The Blood Altar'],
  ['The Painted Maw', 'The Borrowed Face', 'The Mirror King'],
  ['The Deep Sleeper', 'The Pale Leviathan', 'The Last Oath'],
]
const rows = [
  [111, 270, 461], [111, 270, 461], [111, 270, 461], [111, 311, 470], [82, 311, 470],
  [121, 320, 520], [121, 320, 520], [121, 361, 561], [121, 361, 561],
] // prettier-ignore
/** What the machines of a circle are called when a goal names them. */
const means = [
  'bells', 'sails', 'valves', 'counterweights', 'sluices', 'mirrors', 'anchors', 'strings', 'crystals',
] // prettier-ignore
/** What rises, closes in or falls during a chase. */
const doom = ['dark', 'thorn', 'tide', 'fire', 'fire', 'fire', 'tide', 'dark', 'tide']
const trap = ['bell', 'sail', 'valve', 'winch', 'sluice', 'mirror', 'anchor', 'string', 'crystal']

/** Channel 0 of every giant tells which heart is at stake. 3 means that all of them are broken. */
const part = (a: number, b = a): Cond => [0, a, b]
const W = 11
const X = 7.5

function build(c: number, form: number): Giant {
  const role = cast[c]![form] as Role
  const long = cast[c]![3] === form
  const row = starts[c]! + rows[c]![form]!
  const s: 1 | -1 = (c + form) % 2 ? -1 : 1
  const o = (): 1 | -1 => (s === 1 ? -1 : 1)
  const p = new Plan(`giant.${c}.${form}`, c, [rows[c]![form]!, rows[c]![form]!], { name: names[c]![form]!, goal: '', tip: '' }, { top: 46 })
  p.channel({ k: 'part' })
  p.s.pieces[0] = { ...p.s.pieces[0]!, cp: true, look: 'stone', mat: 'gate' }
  const hearts: Heart[] = []
  const ways: string[][] = []
  const goals: string[] = []
  const ledge = (side: number, y: number, more: object = {}) => p.cp(side * X, y, W, { look: 'spine', ...more })
  if (role === 'terrain') {
    // Its body is the way. It breathes, and the hearts lie ever higher.
    const breath = p.clock(520 - 14 * c)
    const move = (i: number) => [{ ch: breath, dx: i % 2 ? 0.9 : -0.9, dy: 0.45 }]
    const g1 = gadget(p, c, 0, s)
    const a = ledge(s, RISE, { move: move(0) })
    const g2 = gadget(p, c, RISE, o())
    const b = ledge(o(), 2 * RISE, { move: move(1) })
    hearts.push({ on: a, x: s * 2, open: [] })
    hearts.push({ on: b, x: o() * 2, open: [] })
    ways.push([...g1, `p${a}`], [...g2, `p${b}`])
    if (long) {
      // Two courses lie before the last heart, and the ledge between them is no place to rest.
      const g3 = gadget(p, c, 2 * RISE, s)
      const d = ledge(s, 3 * RISE, { move: move(2) })
      const g4 = gadget(p, c, 3 * RISE, o())
      const e = ledge(o(), 4 * RISE, { move: move(3) })
      // Its last heart shows itself once both hooks in its shoulders are struck out.
      const hook1 = p.lever(40)
      const hook2 = p.lever(40)
      const k1 = p.switch(s * 11, 3 * RISE + 1.5, hook1, 'set', trap[c]!, { n: 1, r: 1.3, when: [part(2)] })
      const k2 = p.switch(o() * 11, 4 * RISE + 1.5, hook2, 'set', trap[c]!, { n: 1, r: 1.3, when: [part(2)] })
      hearts.push({ on: e, x: o() * 2, open: [[hook1, 0.95], [hook2, 0.95]] })
      ways.push([...g3, `p${d}`, `s${k1}`, ...g4, `p${e}`, `s${k2}`])
      p.harm('hand2', o() * 6, 2 * RISE + 5.4, 15, 1, 'blade', { beat: { every: 400, warn: 130, live: 24, at: 200 }, when: [part(2)] })
      p.harm('hand3', s * 6, 3 * RISE + 5.4, 15, 1, 'blade', { beat: { every: 400, warn: 130, live: 24, at: 0 }, when: [part(2)] })
    } else {
      hearts.push({ on: b, x: 0, open: [] })
      ways.push([`p${b}`])
    }
    // A limb sweeps the way between two hearts. It always leaves the ledges alone.
    // A pan rises slowly, so there the limb sweeps the ground beside it instead.
    const slow = c === 3
    p.harm('hand0', slow ? -s * 7 : 0, slow ? 1.4 : 4.6, 5, 1.2, 'blade', { beat: { every: 420, warn: 130, live: 22, at: 0 }, when: [part(0)] })
    p.harm('hand1', slow ? s * 7 : 0, RISE + (slow ? 1.4 : 4.6), 5, 1.2, 'blade', { beat: { every: 400, warn: 130, live: 22, at: 120 }, when: [part(1)] })
    goals.push(`Climb its body with the ${means[c]}`, 'Climb on. The next heart beats above you', long ? `Climb to both shoulders and strike the ${trap[c]} on each` : 'The last heart beats beside you')
  } else if (role === 'pursuit') {
    // It hunts the courier up its own nest. At the end waits what hurts it.
    const top = long ? 3 : 2
    const ways0: string[] = []
    const sides: (1 | -1)[] = [s, o(), s]
    const ledges: number[] = []
    for (let i = 0; i < top; i++) {
      ways0.push(...gadget(p, c, i * RISE, sides[i]!))
      const n = p.piece(sides[i]! * X, (i + 1) * RISE, W, { mat: 'rest', look: 'spine', cp: i === top - 1 })
      ways0.push(`p${n}`)
      ledges.push(n)
    }
    const last = ledges.at(-1)!
    const end = sides[top - 1]!
    const sprung = p.lever(30)
    const hunt = p.run((long ? 2300 : 1700) - 25 * c, { from: [part(0)], zone: { x0: -14, x1: 14, y0: 2.4, y1: 60 }, hold: [sprung, 0.5] })
    p.harm('hunt', 0, -9, 28, 14, doom[c]!, { move: [{ ch: hunt, dy: top * RISE + 5 }], back: true, when: [part(0), [hunt, 0.002], [sprung, 0, 0.5]] })
    const t0 = p.switch(end * 10.6, top * RISE + 1.5, sprung, 'set', trap[c]!, { n: 1, r: 1.3, when: [part(0)] })
    hearts.push({ on: last, x: -end * 1.5, open: [[sprung, 0.95]] })
    ways.push([...ways0, `s${t0}`])
    // Then it dives, and its own fury seals the way behind it.
    const again = p.lever(30)
    const low = p.switch(s * 6, 1.5, again, 'set', trap[c]!, { n: 1, r: 1.3, when: [part(1)] })
    const dive = p.run(1500 - 25 * c, { from: [part(1)], hold: [again, 0.5] })
    p.harm('dive', 0, top * RISE + 22, 28, 16, doom[c] === 'dark' ? 'dark' : 'fire', { move: [{ ch: dive, dy: -(top * RISE + 10) }], when: [part(1), [again, 0, 0.5]] })
    hearts.push({ on: 0, x: -s * 5, open: [[again, 0.95]] })
    ways.push(['p0', `s${low}`])
    hearts.push({ on: 0, x: 0, open: [] })
    ways.push(['p0'])
    goals.push(`Run upward, then turn the ${trap[c]} on it`, `Dive to the ground and strike the ${trap[c]}`, 'It lies open. Finish it')
  } else {
    // Its armour opens from both flanks. Afterwards the hall comes down.
    const plate1 = p.lever(40)
    const plate2 = p.lever(40)
    const g1 = gadget(p, c, 0, s)
    const a = ledge(s, RISE)
    const k1 = p.switch(s * 10.8, RISE + 1.5, plate1, 'set', trap[c]!, { n: 1, r: 1.3 })
    const first = [...g1, `p${a}`, `s${k1}`]
    const open: Cond[] = [[plate1, 0.95]]
    if (long) {
      const g2 = gadget(p, c, RISE, o())
      const b = ledge(o(), 2 * RISE)
      const k2 = p.switch(o() * 10.8, 2 * RISE + 1.5, plate2, 'set', trap[c]!, { n: 1, r: 1.3 })
      first.push(...g2, `p${b}`, `s${k2}`)
      open.push([plate2, 0.95])
    }
    first.push('p0')
    hearts.push({ on: 0, x: -s * 6, open }, { on: 0, x: s * 6, open }, { on: 0, x: 0, open })
    ways.push(first, ['p0'], ['p0'])
    const ruin = p.run(1500, { from: [part(3)] })
    p.harm('ruin', 0, -9, 28, 14, doom[c]!, { move: [{ ch: ruin, dy: 20 }], back: true, when: [part(3)] })
    // Fallen blocks of its own armour make the stairs of the way out.
    const rubble = [0, 1, 2].map((i) => p.piece((i % 2 ? -1 : 1) * o() * 5, 2.6 + i * 2.7, 3.6, { look: 'wreck', when: [part(3)] }))
    const out = p.cp(o() * X, 3 * 2.7 + 2.4, W, { look: 'spine', when: [part(3)] })
    p.win([[ruin, 0.001]], { x0: -14, x1: 14, y0: 10, y1: 60 })
    ways.push([...rubble.map((i) => `p${i}`), `p${out}`])
    goals.push(`Open its armour with the ${means[c]}${long ? ' on both flanks' : ''}`, 'Its second heart beats faster', 'Break the last heart, then get out', 'The hall is falling. Climb out')
  }
  p.s.goal = goals[0]!
  return { row, c, form, role, long, st: p.s, hearts, escape: role === 'siege', goals, ways }
} // prettier-ignore

export const giants: Giant[] = Array.from({ length: 27 }, (_, i) => build(Math.floor(i / 3), i % 3))
const byRow = new Map(giants.map((g) => [g.row, g]))
export const giantAt = (row: number) => byRow.get(row)
