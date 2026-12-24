import { gadget, RISE } from './gadgets.ts'
import { NAMES, Plan } from './plan.ts'
import type { Stage } from './types.ts'

/**
 * One hidden room for every circle. Each of them sets the machine of its own circle against one of another circle, and
 * keeps its relic behind one of three questions: a way up and back, a door that will not wait, or an order to be read.
 */
export const hidden: Stage[] = []
const words = [
  ['The Drowned Belfry', 'Two machines lead up. The key is above, and the relic lies below'],
  ['The Dressing Room', 'The curtain opens from above, but only for a few breaths'],
  ['The Cold Pantry', 'Three marks, three floors. The dots tell the order'],
  ['The Empty Strongbox', 'Two machines lead up. The key is above, and the relic lies below'],
  ['The Quiet Lock', 'The gate opens from above, but only for a few breaths'],
  ['The Unburned Shelf', 'Three marks, three floors. The dots tell the order'],
  ['The Stag’s Hollow', 'Two machines lead up. The key is above, and the relic lies below'],
  ['Behind the Stage', 'The curtain opens from above, but only for a few breaths'],
  ['The Unbroken Ice', 'Three marks, three floors. The dots tell the order'],
] as const
/** The other machine in the room. */
const guest = [2, 7, 4, 0, 1, 8, 3, 5, 6]
const orders = [
  [1, 2, 0],
  [2, 0, 1],
  [1, 0, 2],
] as const

for (let c = 0; c < 9; c++) {
  const kind = c % 3
  const s: 1 | -1 = c % 2 ? -1 : 1
  const p = new Plan(`hidden.${NAMES[c]!}`, c, [0, 9], {
    name: words[c]![0], goal: words[c]![1], tip: 'Nothing here is needed below. Leave through the door whenever you like.',
  }, { top: 45, kind: 'hidden', mark: 'arch' } as Partial<Stage>) // prettier-ignore
  const Y = 8
  const land = p.cp(-s * 7.5, Y, 11)
  p.piece(s * 7.5, Y, 11, { mat: 'rest', look: 'rest' })
  p.folk(-s * 12, Y, 'leave', 'door')
  const one = gadget(p, c, Y, s)
  const mid = p.cp(s * 7.5, Y + RISE, 11, { look: 'spine' })
  const two = gadget(p, guest[c]!, Y + RISE, -s as 1 | -1)
  const high = p.cp(-s * 7.5, Y + 2 * RISE, 11, { look: 'spine' })
  // The relic lies in a vault under the first ledge. Its shaft begins beside the landing.
  const seal = p.lever(70)
  const way: string[] = []
  if (kind < 2) {
    const key = p.lever(50, kind ? { back: 1300 } : {})
    const k = p.switch(-s * 11.4, Y + 2 * RISE + 1.5, key, 'set', kind ? 'winch' : 'bell', { n: 1, r: 1.3 })
    p.rock(s * 13 - 1, Y - 1.4, s * 13 + 1, Y, { look: 'door', when: [[key, 0, 0.5]] })
    p.rock(-14, Y - 1.4, s > 0 ? 12 : -12, Y, {})
    if (s < 0) {
      // The rock above reaches from the door to the far wall on either side.
      p.s.blocks.pop()
      p.rock(-12, Y - 1.4, 14, Y)
    }
    way.push(`p${land}`, ...one, `p${mid}`, ...two, `p${high}`, `s${k}`, `@${s * 13},${Y - 3}`)
  } else {
    const seq: readonly number[] = orders[(c - 2) / 3]!
    const key = p.order(3)
    const spots = [
      [-s * 9, Y + 1.5],
      [s * 11.4, Y + RISE + 1.5],
      [-s * 11.4, Y + 2 * RISE + 1.5],
    ] as const
    const marks = spots.map(([x, y], i) => p.switch(x, y, key, 'order', 'anchor', { n: seq[i]!, r: 1.2 }))
    p.rock(s * 13 - 1, Y - 1.4, s * 13 + 1, Y, { look: 'door', when: [[key, 0, 2.5]] })
    if (s > 0) p.rock(-14, Y - 1.4, 12, Y)
    else p.rock(-12, Y - 1.4, 14, Y)
    way.push(`p${land}`)
    const legs = [[], [...one, `p${mid}`], [...two, `p${high}`]]
    let at = 0
    for (let n = 0; n < 3; n++) {
      const i = seq.indexOf(n)
      if (i > at) for (let j = at + 1; j <= i; j++) way.push(...legs[j]!)
      else if (i < at) way.push(i ? `p${mid}` : `p${land}`)
      way.push(`s${marks[i]!}`)
      at = i
    }
    way.push(`@${s * 13},${Y - 3}`)
  }
  p.loot('relic', -s * 4, 1.4)
  p.folk(-s * 8, 0, `quest.${c}`, 'altar')
  const end = p.switch(-s * 11.6, 1.5, seal, 'next', 'bell', { r: 1.3 })
  p.win([[seal, 0.99]])
  way.push(`l${p.s.loot.length - 1}`, `s${end}`)
  p.way(...way)
  hidden.push(p.s)
}
