import { register } from '../../afterfall/pocket.ts'
import { SIDE, SIDE_TOP } from '../../afterfall/state.ts'
import type { Room } from '../../content/load.ts'
import { CIRCLES } from '../../meta/profile.ts'
import { hidden } from './hidden.ts'
import { nadir } from './nadir.ts'
import { school } from './school.ts'
import { rooms as passages, refuges } from './passages.ts'
import { stages } from './stages.ts'
import type { Stage } from './types.ts'

/** Rooms of the road are named like this. */
export const ROOM = 'rd.'
const PAD = 9
/** Open air below a room, so that nothing but its own floor is seen there. */
const DEEP = 26
/** The stage of each circle that can be run against the clock once it was solved. */
export const TRIALS = [
  'limbo.belfry', 'lust.sails', 'gluttony.teeth', 'greed.twins', 'wrath.battery', 'heresy.mirror', 'violence.waves', 'fraud.puppets', 'treachery.hammers',
] as const // prettier-ignore
/** Seconds for the gold mark. */
export const PAR = [34, 30, 34, 44, 38, 26, 32, 28, 34]
/** The same machines without lanterns, prizes or visitors. A sack belongs to its machine and stays. */
const trial = (s: Stage): Stage => ({
  ...s, id: `trial.${s.id}`, kind: 'trial', seal: false, folk: [], signs: [], foes: [], loot: s.loot.filter((q) => q.k === 'sack'), way: [],
  goal: 'As fast as you can', tip: 'There is one lantern only. The clock stops when the floor opens.',
  pieces: s.pieces.map((p, i) => (p.cp && i !== s.pieces.findIndex((q) => q.cp) ? { ...p, cp: false } : p)),
}) // prettier-ignore

/** Stages that stand beside the shaft in a room of their own. */
export const annexes: Stage[] = [
  ...nadir,
  ...hidden,
  ...TRIALS.map((id) => trial(stages.find((s) => s.id === id)!)),
  // Their places in this list are written into saves, so new rooms always come last.
  ...school,
].map((s) => ({ ...s, by: SIDE_TOP - PAD - s.top }))

const shell = (id: string, world: string, top: number): Room =>
  ({
    id, world, role: 'shaft', height: top + 2 * PAD + DEEP, platforms: [{ x: 0, y: -(top + 2 * PAD + DEEP - 1), w: 28, mat: 'stone' }],
    props: [{ kind: 'entry', x: 0, y: -(top + 2 * PAD + DEEP - 1) }], spawns: [], hazards: [], loz: [],
  }) as unknown as Room // prettier-ignore
/** The last hunt borrows a guardian of the Quantum floors, in an arena of its own. */
export const LAIR = 'hunt.echo'
const lair = {
  id: LAIR, world: 'echo', role: 'boss', height: 20, platforms: [{ x: 0, y: -17, w: 28, mat: 'gate' }],
  props: [{ kind: 'entry', x: -7, y: -17 }, { kind: 'lantern', x: -6, y: -12 }, { kind: 'lantern', x: 6, y: -12 }],
  spawns: [{ kind: 'boss', x: 5, y: -17, tag: 'echo' }], hazards: [], loz: [],
} as unknown as Room // prettier-ignore
/** Their shells. They stay out of the digest of the older layout, so earlier saves and recordings keep their revision. */
export const shells: Room[] = [
  ...[...annexes, ...passages, ...refuges].map((s) => shell(ROOM + s.id, s.c > 8 ? 'nadir' : CIRCLES[s.c]!, s.top)),
  lair,
]
annexes.forEach((s, i) => register(ROOM + s.id, SIDE + 8200 + i))
register(LAIR, SIDE + 8400)
refuges.forEach((s, i) => register(ROOM + s.id, SIDE + 8800 + i))
passages.forEach((s, i) => register(ROOM + s.id, SIDE + 8500 + i))
