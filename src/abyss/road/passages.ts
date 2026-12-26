import { verse, unlocked } from './verses.ts'
import { approach, landmarks, mezzanine } from './landmarks.ts'
import { SIDE_TOP } from '../../afterfall/state.ts'
import type { Stats } from '../../sim/stats.ts'
import { galleries } from './galleries.ts'
import { Plan, zone, starts } from './plan.ts'
import type { Atlas, Road } from './state.ts'
import type { Live, Stage } from './types.ts'
import { paths, wings } from './wings.ts'

/** Doors are paired at build time. Each landing has a position on the other
 * side, so leaving a room in either direction never sends you to its centre. */
export interface Landing {
  st: Stage
  x: number
  y: number
}
export interface Exit extends Landing {
  key: string
  to: Landing
  other: string
  kind: 'arch' | 'bridge' | 'breach' | 'boundary' | 'throne' | 'save' | 'return'
  secret?: number
}
export const rooms: Stage[] = []
export const exits = new Map<string, Exit[]>()
export const cloisters: Stage[] = []
export const arts = [
  'Vault · Up + jump launches higher',
  'Mist · Dash through silver screens',
  'Gills · Swim faster',
  'Talons · Keep climbing while holding Up',
  'Wings · Hold Up + jump to fly on the outer roads',
  'Polarity · Hold Up + guard to reverse gravity in a cloister',
  'Spark · Dash through silver screens to recover Soul',
  'Plume · Gain a second air dash',
  'Mercy · Return to a lantern with more protection',
]
export const halls: Stage[] = []
export const vaults: Stage[] = []
export const cracks = new Map<string, { id: number; x: number; y: number; ch: number }>()
const doors = (s: Stage) => {
  let d = exits.get(s.id)
  if (!d) exits.set(s.id, (d = []))
  return d
}
const at = (st: Stage, x: number, y = 0): Landing => ({ st, x, y })
function join(a: Landing, b: Landing, kind: Exit['kind'] = 'arch', secret?: number) {
  const ka = a.st.id + '.' + doors(a.st).length,
    kb = b.st.id + '.' + doors(b.st).length
  doors(a.st).push({ ...a, key: ka, to: b, other: kb, kind, secret })
  doors(b.st).push({ ...b, key: kb, to: a, other: ka, kind, secret })
}
const hallNames = [
  ['The Choir Walk', 'River of Brass', 'Candle Court', 'The Orchard Wall', 'The Blue Belfry', 'Halls of the Sexton'],
  [
    'Perfumer’s Lane',
    'The Crimson Pier',
    'House of Veils',
    'Balcony of Sighs',
    'The Long Engagement',
    'The Thorn Stairs',
  ],
  [
    'The Carcass Road',
    'The Salt Larder',
    'The Hollow Kiln',
    'The Butcher’s Ferry',
    'Tallow Arcade',
    'Chapel of the Maw',
  ],
  ['Penny Passage', 'Gallery of Debts', 'The King’s Scale', 'The Jewel Road', 'The Gold Weir', 'Counterfeit Row'],
  [
    'Rampart of Ash',
    'The Spear Bridge',
    'The Siege Rail',
    'The Eastern Watch',
    'The Scalding House',
    'The War Foundry',
  ],
  [
    'The Heretic’s Path',
    'The Burning Index',
    'Scribe’s Gallery',
    'The Starless Walk',
    'The Veiled Lectern',
    'The Heretic’s Choir',
  ],
  ['The Widow’s Ford', 'Pike Road', 'The Tooth Mill', 'The Far Battlement', 'The Broken Wheel', 'The Iron Weir'],
  ['The Wax Arcade', 'The Painted Wharf', 'The False Cloister', 'Alley of Faces', 'The Lying Glass', 'The Last Masque'],
  ['The Quiet March', 'The Frozen Quay', 'The White Causeway', 'The Glass Road', 'The Ice Works', 'The Silent Balcony'],
]
const vaultNames = [
  ['The Saint’s Blind Eye', 'The Sunken Organ', 'The Hollow Moon'],
  ['The Last Dance', 'The Pearl Ossuary', 'A Garden Under Glass'],
  ['The Marrow Well', 'The Bell in the Belly', 'The Gilded Tongue'],
  ['The Lost Ledger', 'The Pauper’s Throne', 'The Unminted Crown'],
  ['The Traitor’s Forge', 'The Unfired Cannon', 'The Field of Flags'],
  ['The Unwritten Page', 'The Prison of Stars', 'The Chapel of Doubt'],
  ['The Red Confessional', 'The Headless Court', 'The Crow Nursery'],
  ['The Mirror’s Back', 'The King of Rags', 'The Empty Audience'],
  ['The Warm Grave', 'The Ninth Lantern', 'The Day Before Winter'],
]
/** Each relic has three ranks. The distribution gives a new power in every early room. */
export const gifts = [
  ['Glass Moth', 'Longer reach for shards · Sense hidden walls', 'feather'],
  ['Vesper Fang', 'Finish a foe to restore 4 more Soul', 'spear'],
  ['Revenant’s Heart', 'One extra heart', 'memory'],
  ['Mercury Thread', 'Guard window lasts 25 ms longer', 'ribbon'],
  ['Storm Spur', 'Dash recovers 42 ms sooner', 'crescent'],
  ['Sunken Crown', 'Collect 5% more shards', 'coin'],
  ['Thornwing', 'Downward strikes bounce 8% higher', 'feather'],
  ['Blue Lantern', 'Another 0.1 s of safety after damage', 'flame'],
  ['Lion’s Seal', 'Take 15% less knockback', 'spear'],
] as const
export const giftOf = (n: number) => ((n % 3) * 3 + Math.floor(n / 3)) % 9
export function relics(st: Stats, k: Atlas) {
  for (const n of k.gems ?? [])
    switch (giftOf(n)) {
      case 0:
        st.pickup += 2
        break
      case 2:
        st.maxHp++
        break
      case 3:
        st.guardBonus = (st.guardBonus ?? 0) + 3
        break
      case 4:
        st.dashCd = Math.max(12, st.dashCd - 5)
        break
      case 5:
        if (k.journey) st.shards += 0.05
        else st.bank = Math.min(1, st.bank + 0.05)
        break
      case 6:
        st.pogoV *= 1.08
        break
      case 7:
        st.inv += 12
        break
      case 8:
        st.knock *= 0.85
        break
    }
}
const secretGuard = [
  [105, 74, 96],
  [106, 63, 97],
  [107, 77, 98],
  [108, 62, 99],
  [109, 69, 100],
  [110, 65, 101],
  [111, 60, 102],
  [112, 64, 103],
  [113, 59, 104],
]
export const westTask = [
  'Ring the organ bell to drain the nave',
  'Strike the high bell between the chandeliers',
  'Ride the counterweight and break the high chain',
  'Cut the anchor to lower the terrace',
  'Raise the standard above the cortege',
  'Turn the wheel beyond the silver glass',
  'Strike the small bell beside the great one',
  'Reverse the sorting chute',
  'Ride the draft and strike the lens bell',
]
export const westDone = (k: Atlas, c: number) => !!k.journey?.west.includes(c)
export const eastDone = (k: Atlas, c: number) => !!k.ledger?.feats.includes('cloister.' + c)
export const ready = (k: Atlas, c: number) => westDone(k, c) && eastDone(k, c)
export function nextTask(k: Atlas, c: number) {
  if (c < 0 || c > 8) return 'Deliver the last letter'
  if (!westDone(k, c)) return 'West · ' + landmarks[c]![0] + ' · ' + westTask[c]
  if (!eastDone(k, c)) return 'East · Defeat the warden in ' + cloisters[c]!.name
  return 'Both sides cleared · Descend to the guardian'
}
const hallAt = (c: number, side: number, i: number) => halls[c * 6 + side * 3 + i]!
export const isPassage = (s?: Stage | null) => s?.kind === 'passage' || s?.kind === 'vault'
const addRoom = (s: Stage) => {
  s.by = SIDE_TOP - 9 - s.top
  rooms.push(s)
  return s
}
for (let c = 0; c < 9; c++) {
  for (let side = 0; side < 2; side++)
    for (let i = 0; i < 3; i++) {
      const j = side * 3 + i
      const name = j === 2 ? landmarks[c]![0] : hallNames[c]![j]!
      const p = new Plan(
        'walk.' + c + '.' + j,
        c,
        [0, 4],
        {
          name,
          goal: j === 2 ? landmarks[c]![1] : 'Lower arches lead to courts. Upper arches follow the outer road.',
          tip: 'Look for gold light leaking through the stone.',
        },
        { kind: 'passage', half: 48, mark: ['arch', 'tower', 'hanging', 'landmark', 'tower', 'arch'][j]! },
      )
      const s = addRoom(p.s)
      halls.push(s)
      // Two stair landings stay clear even when the route is entered from the far side.
      for (const d of [-1, 1]) {
        p.cp(d * 44, 0.1, 6)
        p.cp(d * 40, 10, 10)
        approach(p, c, j, d)
        p.hook(d * 34, 14.5)
        p.piece(d * 26, 10, 18)
        p.piece(d * 12, 10, 7)
      }
      if (i === 1) {
        const ch = p.lever(1)
        p.switch(side ? -22 : 22, 11.6, ch, 'set', ['picture', 'bell', 'cascade'][c % 3]!, { n: 1, when: [[ch, 0, 0]] })
        p.sign(
          side ? -29 : 29,
          10,
          [
            'The empty frame remembers the sound of steel.',
            'The bell has no tongue. Lend it your blade.',
            'Something behind the water rings when struck.',
          ][c % 3]!,
          'way',
        )
      }
      const style = (c + j) % 6
      const sign = side === 0 ? 1 : -1
      if (style === 0) {
        p.rock(-7, 0, -4, 2.7)
        p.piece(0, 5.4, 6)
        p.piece(5, 8, 6)
        p.loot('plate', 0, 6.4)
      } else if (style === 1) {
        p.pit('weir', -2, 2, 0)
        p.slide(p.clock(280), 0, 2.5, 7, 3, 0, { look: 'raft' })
        p.hook(0, 8)
      } else if (style === 2) {
        p.lift(0, 0.12, 10, 7)
        p.wind(zone(-9, 0, 9, 9), 0, 6)
        p.loot('heart', 0, 5.4)
      } else if (style === 3) {
        for (const x of [-6, 6]) p.harm('pendulum', x, 1.5, 1.3, 2.7, 'blade', { move: [{ ch: p.clock(310), dy: 5 }] })
        p.piece(0, 3, 8)
        p.hook(0, 8)
      } else if (style === 4) {
        p.rock(-2, 0, 2, 5.3)
        for (const d of [-1, 1]) p.piece(d * 5, 2.6, 6)
        p.loot('shard', 0, 6.4, 12)
      } else {
        p.water(zone(-8, 0, 8, 5), { vx: sign * 3 })
        for (const d of [-1, 1]) p.piece(d * 5, 3, 6, { crumble: 70 })
        p.loot('heart', 0, 1.1)
      }
      // The upper crossing has a breakable recess on one side of the middle span.
      const x = mezzanine(p, c, j)
      if (c === 0 && j === 0) {
        // Vault puts the high return within reach on a second visit.
        p.piece(19, 16.4, 8, { when: [[p.fact('vaultReturn'), 1]] })
      }
      if (j === 2) {
        // Most sites already have a working machine. The others gain a target
        // on the far side of that machine, reachable from its moving platform.
        const task = [null, [0, 11.5], [21, 11.5], null, [16, 5.4], [24, 5.4], null, null, [-20, 14.4]][c]
        if (task) {
          const ch = p.lever(1)
          p.switch(task[0]!, task[1]!, ch, 'set', c === 2 ? 'chain' : c === 5 ? 'wheel' : 'bell', {
            n: 1,
            when: [
              [ch, 0, 0],
              [p.fact('journey'), 1],
            ],
          })
        }
        const letter = p.fact('delivered')
        p.piece(28, 13, 6, { when: [[letter, 1]] })
        p.piece(20, 16, 9, { when: [[letter, 1]] })
        p.loot('plate', 20, 17, 1, { when: [[letter, 1]] })
      }
      const ch = p.lever(1)
      p.rock(x - 1.3, 15.4, x + 1.3, 20.3, { when: [[ch, 0, 0]] })
      p.switch(x, 16.65, ch, 'set', 'crack', { n: 1, when: [[ch, 0, 0]] })
      const id = c * 3 + (side === 0 ? i : (2 - i + (c % 3) + 3) % 3)
      cracks.set(s.id, { id, x, y: 15.4, ch })
      // Keep fights on flat stretches. The middle path changes with the district.
      const patrol =
        c === 0 && (j === 0 || j === 5)
          ? [-16, 16, 25]
          : [
              [-19, 14, 23],
              [-14, 19, 29],
              [-24, 16, 21],
              [-17, 22, 26],
              [-20, 15, 30],
              [-13, 23, 22],
            ][(c * 5 + j * 3 + i) % 6]!
      p.foe(['imp', 'leech', 'duelist', 'acolyte', 'gargoyle', 'sentinel'][style]!, 0, p.piece(patrol[0]!, 0, 13))
      p.foe('ub' + (6 * c + [0, 1, 3, 2, 4, 0][style]!), 0, p.piece(patrol[1]!, 0, 13))
      p.foe(side ? 'imp' : 'duelist', 0, p.piece(-sign * patrol[2]!, 10, 12))
      p.loot('heart', sign * 29, 11.2)
      // These rooms have side exits. Their floors must never split down the middle.
      p.win([[p.fact('floor'), 1]])
    }
  for (let i = 0; i < 3; i++) {
    const n = c * 3 + i
    const p = new Plan(
      'vault.' + n,
      c,
      [0, 4],
      {
        name: vaultNames[c]![i]!,
        goal: 'Slay the keeper and take its relic',
        tip: 'The far arch opens into another district.',
      },
      { kind: 'vault', half: 29, mark: ['landmark', 'tower', 'arch'][i]! },
    )
    const s = addRoom(p.s)
    vaults.push(s)
    for (const d of [-1, 1]) {
      p.cp(25 * d, 0.1, 6)
      p.loot('heart', d * 21, 1.1)
      if (i === 0) {
        p.piece(13 * d, 3.1, 6)
        p.hook(9 * d, 9)
      }
      if (i === 1) {
        p.rock(16 * d - 1, 0, 16 * d + 1, 2.5)
        p.piece(d * 9, 5.1, 6)
        p.hook(0, 11)
      }
      if (i === 2) {
        p.slide(p.clock(300), d * 10, 4.4, 7, d * 3, 0, { look: 'raft' })
        p.hook(d * 6, 10)
      }
    }
    const dead = p.fact('keeper')
    // Telegraph the ceiling attack over one safe-to-leave patch at a time.
    if (i === 1) {
      for (const d of [-1, 1])
        p.harm('salvo', d * 5, 1.1, 7, 2.2, 'shell', {
          when: [[dead, 0, 0]],
          beat: { every: 390, warn: 94, live: 24, at: d < 0 ? 0 : 195 },
        })
    }
    p.foe('ub' + secretGuard[c]![i]!, 0, p.piece(0, 0, 27), { opens: dead })
    p.loot('gem', 0, 1.2, n, { when: [[dead, 1]] })
    p.win([[p.fact('floor'), 1]])
  }
}
for (let c = 0; c < 9; c++) {
  for (let side = 0; side < 2; side++) {
    const d = side * 2 - 1
    const first = hallAt(c, side, 0)
    // The first two ways out are available before any crest has been recovered.
    if (c === 0) join(at(galleries[0]!, d * 93), at(first, -40, 10))
    const gallery = galleries[c + 1]!
    join(at(gallery, d * (gallery.half - 16)), at(first, -27))
    for (let i = 0; i < 3; i++) {
      const hall = hallAt(c, side, i)
      for (const end of [0, 1]) {
        const court = wings[c * 6 + 2 * i + end]!
        join(at(court, d * (court.half - 2)), at(hall, end ? 44 : -44))
      }
      if (i < 2) join(at(hall, 40, 10), at(hallAt(c, side, i + 1), -40, 10))
      else if (c < 8) join(at(hall, 40, 10), at(hallAt(c + 1, side, 0), -40, 10), 'boundary')
      else
        doors(hall).push({
          ...at(hall, 40, 10),
          key: hall.id + '.last',
          other: '',
          to: at(hall, 40, 10),
          kind: 'throne',
        })
      const crack = cracks.get(hall.id)!
      join(at(hall, crack.x, crack.y), at(vaults[crack.id]!, d * 25), 'breach', crack.id)
    }
  }
  // Open the wheel on one balcony to unbar both ends of a high crossing.
  for (let i = 0; i < 6; i++) {
    const a = wings[c * 6 + i]!,
      b = wings[c * 6 + ((i + 2) % 6)]!
    join(at(a, 2 - a.half, 22), at(b, b.half - 2, 22), 'bridge')
  }
}
// Append to preserve the side-room ordinals stored in existing saves.
for (let c = 0; c < 9; c++) {
  const name = [
    'Choir of Rain',
    'The Widow’s Box',
    'The Sounding Well',
    'Amber Orrery',
    'House of Kites',
    'The Fallen Index',
    'The Salt Furnace',
    'Gilded Menagerie',
    'The Ninth Window',
  ][c]!
  const p = new Plan(
    'cloister.' + c,
    c,
    [0, 4],
    { name, goal: 'Defeat the warden to inherit a new art', tip: 'The far door opens on the opposite road.' },
    { kind: 'passage', half: 45, mark: 'tower', grip: true },
  )
  const s = addRoom(p.s)
  cloisters.push(s)
  for (const d of [-1, 1]) {
    p.cp(d * 41, 0.1, 7)
    p.steps(d * 37, d * 28, 0, 10, 5)
    p.piece(d * 20, 10, 18)
    p.hook(d * 23, 15)
    p.loot('heart', d * 19, 11)
    p.rock(d * 14 - 0.65, 0, d * 14 + 0.65, 7, { look: 'screen' })
    p.loot('shard', d * 9, 1.1, 20 + c * 2)
    if (c % 3 === 0) p.wind(zone(d * 30 - 3, 0, d * 30 + 3, 10), 0, 10)
    if (c % 3 === 1) p.harm('pendulum', d * 20, 1.8, 1.4, 3, 'blade', { move: [{ ch: p.clock(280), dy: 5 }] })
    if (c % 3 === 2) p.water(zone(d * 23 - 7, 0, d * 23 + 7, 7), { vx: -d * 2 })
    join(at(halls[c * 6 + (d < 0 ? 1 : 4)]!, -d * 22, 10), at(s, d * 41), 'breach', c * 3 + 1)
  }
  const fall = p.fact('warden')
  p.foe('ub' + (78 + c), 0, p.piece(0, 0, 24), { opens: fall })
  p.slide(p.clock(320), 0, 10, 12, 6, 0)
  p.hook(0, 16)
  p.loot('plate', 0, 1.2, 1, { when: [[fall, 1]] })
  p.win([[p.fact('floor'), 1]])
}
// Ember can read a return address in the piano lid. The postern is permanent for both travellers.
const post = new Plan(
  'redpost',
  0,
  [0, 4],
  {
    name: 'The House of Dead Letters',
    goal: 'Face the keeper of the lost mail',
    tip: 'The western arch opens on the high road.',
  },
  { kind: 'passage', half: 35, mark: 'tower' },
)
export const redpost = addRoom(post.s)
for (const d of [-1, 1]) {
  post.cp(d * 31, 0.1, 7)
  post.steps(d * 27, d * 18, 0, 10, 5)
  post.hook(d * 16, 15)
  post.piece(d * 12, 10, 10)
  post.piece(d * 6, 13, 5)
  post.loot('heart', d * 12, 11)
}
post.piece(0, 15.6, 8)
post.loot('plate', 0, 16.8)
post.foe('ub92', 0, post.piece(0, 0, 30), { opens: post.fact('postmaster') })
post.win([[post.fact('floor'), 1]])
join(at(cloisters[0]!, 16, 10), at(redpost, 31))
join(at(halls[3]!, -20, 10), at(redpost, -31))
for (let c = 0; c < 9; c++) join(at(halls[c * 6 + 5]!, 26, 10), at(halls[c * 6]!, 26, 10))
// All new rooms and all new door keys are appended to protect recorded destinations.
export const unwritten = Array.from({ length: 9 }, (_, c) => addRoom(verse(c)))
join(at(redpost, 0, 15.6), at(unwritten[0]!, -32))
for (let c = 0; c < 9; c++) {
  const s = unwritten[c]!
  if (c < 8) join(at(s, 32), at(unwritten[c + 1]!, -32))
  join(at(s, 24), at(halls[c * 6 + 2]!, 30, 10))
}
// The last landing of each circle is part of the shaft. Its arches are
// two-way shortcuts only once the player has reached the landing from above.
export const thresholds: Stage[] = []
export const refuges: Stage[] = []
const chapels = ['Rain', 'Roses', 'Salt', 'Amber', 'Ash', 'Vellum', 'Thorns', 'Masks', 'Frost']
for (let c = 0; c < 9; c++) {
  const height = (starts[c + 1] ?? 6000) - starts[c]!
  const gate = new Plan(
    'threshold.' + c,
    c,
    [height - 6, height - 2],
    {
      name: 'Gate of ' + chapels[c],
      goal: 'Complete the western landmark and the eastern cloister',
      tip: 'Step through the red arch to save.',
    },
    { half: 22, mark: 'arch' },
  )
  thresholds.push(gate.s)
  gate.cp(0, 12, 9)
  for (const d of [-1, 1]) {
    gate.piece(7 * d, 8.5, 8)
    gate.hook(12 * d, 12)
    gate.piece(12 * d, 4, 8)
    join(at(gate.s, 18 * d), at(halls[c * 6 + (d < 0 ? 2 : 4)]!, d < 0 ? -33 : 33), 'return')
  }
  // A one-way bridge spans the hole on return visits. Down + jump still descends.
  gate.piece(0, 0, 8, { mat: 'stone', look: 'deck', when: [[gate.fact('guardianDown'), 1]] })
  gate.win([[gate.fact('both'), 1]])
  const chapel = new Plan(
    'rest.' + c,
    c,
    [0, 4],
    { name: 'Chapel of ' + chapels[c], goal: 'Progress saved', tip: 'Return through the red arch.' },
    { kind: 'passage', half: 14, mark: 'arch' },
  )
  chapel.cp(0, 0.1, 6)
  chapel.win([[chapel.fact('floor'), 1]])
  const s = chapel.s
  s.by = SIDE_TOP - 9 - s.top
  refuges.push(s)
  for (const a of [at(galleries[c + 1]!, -9), at(halls[c * 6 + 2]!, 9), at(halls[c * 6 + 4]!, -9), at(gate.s, 7)])
    join(a, at(s, -9), 'save')
}
export function westSwitch(s: Stage, i: number) {
  const q = s.switches[i]
  return s.id === 'walk.' + s.c + '.2' && !!q && q.look !== 'crack' && (s.c !== 1 || q.x === 0)
}
// Draining the cathedral reveals the passage below Twin Bells. The
// cloister art connects the high ledge over Choir Walk to the same nave.
join(at(halls[2]!, 20), at(galleries[0]!, -18), 'return')
join(at(halls[0]!, 19, 16.4), at(halls[2]!, -20, 10), 'return')
// Alternating returns keep one long and one short route per tier.
const ribs = ['weebwb', 'ebwwbe', 'bweebw', 'webweb', 'ewbwew', 'bwebew', 'wbweeb', 'ebwewb', 'bewbew']
export const pairWon = (c: number, i: number, k: Atlas) =>
  [0, 1].some((j) => paths.get(wings[c * 6 + 2 * i + j]!.id)!.some((w) => k.marks?.includes(w.id)))
export const pairsWon = (c: number, k: Atlas) => [0, 1, 2].filter((i) => pairWon(c, i, k)).length
export const toBoss = (e: Exit, r: Road) =>
  e.kind === 'throne' || (e.kind === 'boundary' && e.st.c < e.to.st.c && !r.beaten.includes(e.st.c))
/** Empty means open. A still-hidden crack has no prompt at all. */
export function barred(e: Exit, k: Atlas, r: Road) {
  if (e.st.id.startsWith('verse.') && e.x > 0 && !k.ledger?.feats.includes(e.st.id))
    return 'Defeat the keeper of this page'
  if (e.st.id.startsWith('verse.') && e.to.st.id.startsWith('walk.') && e.st.c > 0 && !r.beaten.includes(e.st.c - 1))
    return 'Defeat the preceding guardian to rejoin this road'
  if (
    e.kind === 'breach' &&
    e.st.kind === 'vault' &&
    r.landing !== e.key &&
    !k.gems?.includes(e.secret!) &&
    !k.ledger?.worn.includes('quill')
  )
    return 'Take the relic to open this arch'
  if (e.kind === 'bridge' && !k.crossed?.includes(e.key)) {
    const w = paths.get(e.st.id)![Number(e.x > 0)]!
    if (!k.shortcuts?.includes(w.id) && !k.ledger?.worn.includes('key')) return 'Strike the wheel on this balcony'
  }
  if (
    k.journey &&
    e.kind === 'return' &&
    e.to.st.id.startsWith('threshold.') &&
    !k.survey?.[e.to.st.last] &&
    !k.crossed?.includes(e.key)
  )
    return 'Opens from the foot of the shaft'
  if (k.journey && e.st.id.startsWith('cloister.') && e.to.st.id.endsWith('.1') && !eastDone(k, e.st.c))
    return 'Defeat the warden to open the west passage'
  if (toBoss(e, r)) {
    if (r.spine && !r.beaten.includes(e.st.c)) return 'The guardian waits at the foot of the shaft'
    if (r.beaten.includes(e.st.c)) return ''
    const n = pairsWon(e.st.c, k)
    if (n < 3) return 'Guardian gate · ' + n + '/3 court pairs · Find one crest in each pair'
  }
  if (e.kind === 'boundary' && e.st.c > e.to.st.c && !r.beaten.includes(e.to.st.c))
    return 'Defeat the guardian above first'
  return ''
}
export function visible(e: Exit, k: Atlas) {
  if (e.kind === 'save') return !!k.journey && (!e.st.id.startsWith('rest.') || k.journey.entry === e.key)
  if (e.kind === 'return' && !e.st.id.startsWith('threshold.') && !e.to.st.id.startsWith('threshold.')) {
    if (!k.journey) return false
    return e.st === galleries[0] || e.to.st === galleries[0] ? westDone(k, 0) : eastDone(k, 0)
  }
  if (e.kind === 'return') return !!k.journey
  if (k.journey) {
    if (e.kind === 'throne') return false
    if (e.kind === 'boundary') {
      const c = Math.min(e.st.c, e.to.st.c)
      return (
        [1, 4, 6].includes(c) &&
        (c === 4
          ? e.st.id.endsWith('.5') || e.to.st.id.endsWith('.5')
          : e.st.id.endsWith('.2') || e.to.st.id.endsWith('.2'))
      )
    }
    if (e.to.st.id.startsWith('cloister.') && e.st.id.startsWith('walk.'))
      return e.st.id.endsWith('.4') || eastDone(k, e.st.c)
    if (e.kind === 'arch') {
      const court = wings.indexOf(e.st) >= 0 ? e.st : wings.indexOf(e.to.st) >= 0 ? e.to.st : null
      if (court) {
        const path = ribs[court.c]![wings.indexOf(court) % 6]
        const hall = court === e.st ? e.to.st : e.st
        return path === 'b' || path === (Number(hall.id.slice(-1)) < 3 ? 'w' : 'e')
      }
    }
  }
  if (e.st.id.startsWith('verse.')) return true
  if (e.to.st.id.startsWith('verse.')) return e.st === redpost ? unlocked(k) : !!k.ledger?.feats.includes(e.to.st.id)
  if (e.st.id.startsWith('walk.') && e.to.st.id.startsWith('walk.') && e.x === 26 && e.to.x === 26)
    return !!k.ledger?.feats.includes('diverted.' + e.st.c)
  if (e.to.st === redpost) return !!k.ledger?.feats.includes('letter.0')
  if (e.st.id.startsWith('walk.') && e.to.st.id.startsWith('cloister.'))
    return !!k.ledger?.feats.includes('portal.' + e.st.c) || !!k.ledger?.worn.includes('portrait')
  return (
    e.kind !== 'breach' || e.st.id.startsWith('cloister.') || e.st.kind === 'vault' || !!k.fissures?.includes(e.secret!)
  )
}
export function exitLabel(e: Exit, k: Atlas, r: Road) {
  return (
    barred(e, k, r) ||
    (toBoss(e, r)
      ? r.beaten.includes(e.st.c)
        ? 'Enter the sanctuary'
        : 'Challenge the guardian'
      : e.kind === 'breach' && !k.crossed?.includes(e.key)
        ? 'Step through the broken wall'
        : 'Enter ' + e.to.st.name)
  )
}
export function restoreRoom(st: Stage, L: Live, k: Atlas, r: Road) {
  if (westDone(k, st.c))
    st.switches.forEach((q, i) => {
      if (westSwitch(st, i) && st.channels[q.ch]?.k === 'lever') L.v[q.ch] = L.u[q.ch] = 1
    })
  const crack = cracks.get(st.id)
  if (crack && k.fissures?.includes(crack.id)) L.v[crack.ch] = L.u[crack.ch] = 1
  for (const q of st.foes) if (q.opens !== undefined && r.unlatched?.includes(st.id + '.' + q.opens)) L.v[q.opens] = 1
  if (k.ledger?.feats.includes('portal.' + st.c) && halls.includes(st) && /\.[14]$/.test(st.id))
    for (const q of st.switches) if (q.look !== 'crack') L.v[q.ch] = L.u[q.ch] = 1
  if (k.ledger?.feats.includes(st.id) && (cloisters.includes(st) || st === redpost || unwritten.includes(st)))
    L.v[st.foes[0]!.opens!] = 1
  const index = vaults.indexOf(st)
  if (index !== -1 && k.gems?.includes(index)) L.v[st.foes[0]!.opens!] = 1
}
