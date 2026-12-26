import { NAMES, Plan, zone } from './plan.ts'
import { ramparts } from './wings.ts'
import type { Stage } from './types.ts'

/** The two transepts are equally short routes. The west wing pays in shards, the east in armour. */
const entry = new Plan(
  'limbo.transept',
  0,
  [1, 4],
  {
    name: 'The Twin Bells',
    goal: 'Defeat a guard and ring either bell',
    tip: 'Beyond the bells, explore west for a dash on kill or east for an extra air dash.',
  },
  { half: 95, mark: 'arch' },
)
entry.cp(0, 4.4, 7)
for (const d of [-1, 1]) {
  const key = entry.fact(d < 0 ? 'west' : 'east')
  entry.foe(d < 0 ? 'duelist' : 'imp', 3.7 * d, entry.piece(14.5 * d, 0, 19), { opens: key })
  entry.door(25 * d, 0, 12, [[key, 0, 0]])
  entry.piece(8 * d, 2.2, 4)
  entry.piece(21 * d, 4.8, 4)
  entry.loot('shard', d * 21, 5.95, 2)
  entry.loot(d < 0 ? 'shard' : 'plate', d * 30, 1.2, d < 0 ? 6 : 1, { when: [[key, 1]] })
}
const bells = entry.lever(12)
for (const d of [-1, 1]) entry.switch(35 * d, 1.45, bells, 'set', 'bell', { n: 1, when: [[d < 0 ? 0 : 1, 1]] })
entry.win([[bells, 0.99]])
entry.way('s0')
entry.way('s1')
ramparts(entry)

/** A long solid balcony sends the player out to one wall. The crypt runs beneath it to the opposite wall.
 * The entrance side, sentries, elevated cache and machinery differ from one circle to the next. */
const halls: [name: string, dir: number, half: number, scout: string, guard: string, mark: string][] = [
  ['The Lantern Walk', 1, 46, 'gargoyle', 'duelist', 'tower'],
  ['The Bridal Stair', -1, 43, 'wisp', 'imp', 'arch'],
  ['The Carvers’ Hall', 1, 48, 'leech', 'gargoyle', 'landmark'],
  ['The Assay Vault', -1, 52, 'acolyte', 'duelist', 'tower'],
  ['The Armoury Below', 1, 50, 'imp', 'gargoyle', 'arch'],
  ['The Forbidden Stacks', -1, 46, 'wisp', 'duelist', 'hanging'],
  ['The Briar Walk', -1, 49, 'imp', 'gargoyle', 'landmark'],
  ['The Counterfeit Court', 1, 52, 'acolyte', 'duelist', 'arch'],
  ['The Winter Cloister', -1, 54, 'valkyrie', 'gargoyle', 'tower'],
]
export const galleries: Stage[] = [entry.s]
for (const [c, [name, d, half, scout, guard, mark]] of halls.entries()) {
  const east = d > 0
  const p = new Plan(
    NAMES[c] + '.gallery',
    c,
    [13, 19],
    {
      name,
      goal: east ? 'Head east, then west below the arches' : 'Head west, then east below the arches',
      tip: 'Defeat the gatekeeper below and ring the far bell. The high alcove holds a cache.',
    },
    { half, mark },
  )
  const turn = half - 8
  const far = d * (half - 4)
  const key = p.fact('keeper')
  const bell = p.lever(12)
  p.rock(east ? -half : -turn, 19, east ? turn : half, 21)
  p.cp(0, 25, 7)
  // A short detour behind the player leads up to a cache and a way back to the main balcony.
  p.piece(-d * 11, 23.5, 6)
  p.piece(-d * 18, 26, 5)
  p.hook(-d * 24, 29.5)
  p.piece(-d * 28, 28.5, 8)
  p.loot('plate', -d * 27, 29.6)
  p.loot('shard', -d * 30, 29.6, 5)
  p.loot('shard', d * 7, 22.2, 1)
  p.loot('shard', d * 12, 22.2, 1)
  p.loot('shard', d * (turn - 2), 22.2, 1)
  const watch = p.piece(19 * d, 21, 19)
  p.foe(scout, 0, watch)
  p.cp(far, 12, 7.8)
  p.steps(far, far - d * 2, 0, 12, 4.5)
  p.loot('heart', far, 1.2)
  const post = p.piece(-d * (half - 22), 0, 19)
  p.foe(guard, 0, post, { opens: key })
  p.door(-d * (half - 11), 0, 19, [[key, 0, 0]])
  p.switch(-far, 1.5, bell, 'set', 'bell', { n: 1, when: [[key, 1]] })
  p.loot('shard', -d * (half - 7), 1.2, 4, { when: [[key, 1]] })
  // Landmarks on the return leg. There is always a level path for a grounded sword fight.
  switch (c) {
    case 0:
      p.piece(17, 4, 8)
      p.foe('wisp', 0, p.piece(6, 2.8, 6))
      p.loot('heart', 17, 5.2)
      break
    case 1:
      p.wind(zone(-26, 0, -19, 12), 0, 11)
      p.piece(-13, 9, 7)
      p.loot('heart', -13, 10.1)
      break
    case 2:
      p.piece(15, 3.2, 7, { look: 'raft' })
      p.pit('teeth', 12, 18, 0)
      p.foe('leech', 0, p.piece(6.5, 0, 7))
      break
    case 3:
      p.lift(-21, 0.1, 9)
      p.piece(-11, 11, 7)
      p.loot('shard', -11, 12.2, 10)
      break
    case 4:
      p.hang(p.swing(4), 13, 4, 6, 5)
      p.harm('axe', 13, 1, 2, 2, 'blade', { move: [{ ch: p.clock(330), dx: 6 }] })
      break
    case 5:
      p.steps(-18, -12, 0, 13, 6)
      p.piece(-6, 13, 8)
      p.loot('plate', -6, 14.2)
      p.foe('acolyte', 0, p.piece(6, 4, 7))
      break
    case 6:
      p.pit('thorns', -24.5, -19.5, 0)
      p.hook(-22, 9)
      p.piece(-22, 2.5, 6, { crumble: 85 })
      break
    case 7:
      p.foe('imp', 1, p.piece(20, 0, 14))
      p.slide(p.clock(440), 9, 6, 5, 7, 2)
      p.loot('shard', 10, 9, 6)
      break
    case 8:
      p.slide(p.clock(470), -19, 2.6, 7, 3, 0, { look: 'floe' })
      p.pit('ice', -21.5, -16.5, 0)
      p.foe('wisp', 0, p.piece(-8, 4, 5))
  }
  p.win([[bell, 0.99]])
  p.way('@' + far + ',12.8', 's0')
  galleries.push(p.s)
}
