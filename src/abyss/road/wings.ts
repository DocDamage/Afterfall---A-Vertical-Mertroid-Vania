import { NAMES, Plan, zone } from './plan.ts'
import type { Stage, Live } from './types.ts'
import type { Atlas } from './state.ts'
import type { Stats } from '../../sim/stats.ts'

/** Floor plans use distances from the stairwell. The sign is applied only when placing a room. */
export interface Wing {
  id: number
  d: number
  drop: number
  turn: number
  altar: number
  cut: number
  seal: number
  lock: number
  prize: number
  switch: number
  route: string
  reward: number
}
export const paths = new Map<string, Wing[]>()
export const wings: Stage[] = []
export const crests = [
  ['Huntsman’s Spur', 'Kills refresh your dash', 'spear'],
  ['Kestrel Pin', 'One extra air dash', 'feather'],
  ['Thorn', '2% stronger attacks', 'spear'],
  ['Choir', '3% more Soul from blows', 'flame'],
  ['Quicksilver', '1 tick faster dash recovery', 'ribbon'],
  ['Martyr', '3% stronger downward strikes', 'crescent'],
  ['Pilgrim', '4% more shards from enemies', 'coin'],
  ['Reliquary', 'One extra heart per four seals', 'memory'],
] as const
export function ranks(k: Atlas) {
  const counts = crests.map(() => 0)
  for (const id of k.marks ?? []) {
    const rank = rewardById[id]
    if (rank !== undefined) counts[rank]!++
  }
  return counts
}
export function empower(st: Stats, k: Atlas) {
  if (!k.marks?.length) return
  const n = ranks(k)
  st.dashes += n[1]!
  st.dmg += n[2]! * 0.02
  st.soul += n[3]! * 0.03
  st.dashCd = Math.max(12, st.dashCd - n[4]!)
  st.pogo += n[5]! * 0.03
  st.shards += n[6]! * 0.04
  st.maxHp += Math.floor(n[7]! / 4)
}
const rewardById: number[] = []
function register(s: Stage, w: Wing) {
  const list = paths.get(s.id) ?? []
  list.push(w)
  rewardById[w.id] = w.reward
  paths.set(s.id, list)
}
export function reopen(st: Stage, L: Live, k: Atlas) {
  for (const w of paths.get(st.id) ?? []) {
    const found = k.marks?.includes(w.id)
    if (found || k.shortcuts?.includes(w.id)) L.u[w.cut] = L.v[w.cut] = 1
    if (!found) continue
    L.v[w.lock] = L.v[w.seal] = 1
    if (!L.got.includes(w.prize)) L.got.push(w.prize)
    if (w.id >= 2) L.v[0] = 1
    else L.v[w.id] = 1
  }
}

/** The two doors beyond the bells lead under their respective ramparts. Climb back over the fight. */
export function ramparts(p: Plan) {
  for (const d of [-1, 1]) {
    const west = d < 0
    const id = west ? 0 : 1
    const cut = p.lever(10),
      seal = p.fact('rampart'),
      lock = p.fact('ward')
    const x = (a: number) => a * d
    p.sign(
      x(38),
      0,
      west ? 'West rampart · Dash on kill · Outer road beyond' : 'East rampart · Air dash · Outer road beyond',
      'risk',
    )
    p.rock(west ? -82 : 42, 7.8, west ? -42 : 82, 9.4)
    p.door(x(41), 0, 8, [[id, 0, 0]])
    p.door(x(41), 8, 16, [[cut, 0, 0]])
    p.cp(x(47), 0.18, 6)
    p.foe(west ? 'imp' : 'leech', 0, p.piece(x(60), 0, 17))
    p.loot('heart', x(53), 1)
    if (west) {
      p.rock(-73, 0, -70, 2.65)
      p.hook(-71, 6.8)
      p.loot('shard', -71.5, 3.7, 4)
      p.lift(-88, 0.18, 10.5, 6)
    } else {
      p.piece(70, 3, 6, { crumble: 115 })
      p.loot('plate', 70, 4.1)
      p.steps(90, 86, 0, 10, 5)
    }
    p.hook(x(86), 14.5)
    p.cp(x(81.5), 9.45, 9)
    p.foe(west ? 'duelist' : 'gargoyle', 0, p.piece(x(69), 9.4, 13), { opens: lock })
    p.door(x(60), 9.4, 17.5, [[lock, 0, 0]])
    const prize = p.loot('crest', x(55), 10.5, id, { when: [[lock, 1]] })
    const sw = p.switch(x(46), 10.7, cut, 'set', 'wheel', { n: 1 })
    p.sign(x(48), 9.4, 'Strike the wheel to open the return gate', 'way')
    register(p.s, {
      id,
      d,
      drop: 87,
      turn: 69,
      altar: 55,
      cut,
      seal,
      lock,
      prize,
      switch: sw,
      route: 'Rampart',
      reward: id,
    })
  }
}

// Six hand-set sites in each circle. These spans leave every seal, chapel, mirror, return and arena intact.
const rows = [33, 113, 213, 313, 413, 513]
const names = [
  [
    'Vespers Court',
    'The Foundling House',
    'Cloister of Wax',
    'The Blind Library',
    'The Salt Aqueduct',
    'The Last Choir',
  ],
  [
    'The Perfumed Arcade',
    'Bridal Baths',
    'Orchard of Glass',
    'The Rose Theatre',
    'The Widows’ Walk',
    'The Broken Dowry',
  ],
  [
    'The Bone Kitchens',
    'The Root Cellar',
    'The Carving Rooms',
    'The Fasting House',
    'The Cistern of Teeth',
    'Supper Below',
  ],
  ['The Mint', 'The Tithe House', 'The Ransomed Bridge', 'Counting Court', 'Miser’s Folly', 'The Hollow Treasury'],
  ['The Ash Parade', 'Furnace Cloister', 'The Barracks', 'Pike Hall', 'The Siege Tunnels', 'The Drowned Arsenal'],
  [
    'Courtyard of Cinders',
    'The Index',
    'The Binding Rooms',
    'The Burnt Observatory',
    'The Copper Scriptorium',
    'Exile’s Archive',
  ],
  ['The Red Mill', 'The Flint Galleries', 'The Thorn Market', 'The Watch Barracks', 'The Wolf Pit', 'The Gallows Walk'],
  ['The False Nave', 'The Looking Glass', 'The Second Mint', 'The Stage Below', 'Painted Prison', 'House of Masks'],
  [
    'The Winter Gardens',
    'The White Harbour',
    'The Chime Works',
    'The Empty Ward',
    'The Blue Reliquary',
    'Icebound Court',
  ],
]
// Each pair sets the west and east plans. An arcade doubles back under the entrance.
// A shaft circles in from the far wall. A forge needs a counterweight. A spire rewards climbing.
const plans = [
  ['AS', 'FC', 'SA', 'CF', 'AF', 'SC'],
  ['CA', 'SF', 'AC', 'FS', 'CS', 'FA'],
  ['FS', 'AC', 'CF', 'SA', 'FA', 'CS'],
  ['SC', 'FA', 'CS', 'AF', 'SF', 'CA'],
  ['AF', 'CS', 'FA', 'SC', 'AS', 'FC'],
  ['SF', 'CA', 'FS', 'AC', 'CF', 'SA'],
  ['CF', 'AS', 'FC', 'SA', 'SC', 'AF'],
  ['SA', 'FC', 'AS', 'CF', 'FA', 'CS'],
  ['FC', 'SA', 'CF', 'AS', 'CS', 'FA'],
]
const widths = [
  [88, 98, 112, 84, 106, 116],
  [98, 86, 104, 114, 94, 110],
  [84, 94, 106, 116, 98, 88],
  [96, 112, 86, 102, 114, 90],
  [108, 86, 110, 98, 94, 116],
  [92, 100, 112, 86, 94, 108],
  [102, 106, 88, 112, 96, 116],
  [94, 86, 106, 96, 114, 110],
  [96, 108, 116, 102, 90, 118],
]
const sentries = ['imp', 'duelist', 'leech', 'gargoyle', 'duelist', 'imp', 'gargoyle', 'leech', 'duelist']
const routes: Record<string, string> = { A: 'Arcade', S: 'Shaft', F: 'Forge', C: 'Spire' }
for (const [c, sites] of names.entries())
  for (const [i, name] of sites.entries()) {
    const n = rows[i]!,
      h = widths[c]![i]!
    const p = new Plan(
      NAMES[c] + '.court' + i,
      c,
      [n, n + 6],
      {
        name,
        goal: 'Recover a crest from either wing',
        tip: 'Drop through the arches or jump the gap for a shortcut. The map shows both wings.',
      },
      { half: h, mark: ['arch', 'tower', 'landmark', 'hanging', 'arch', 'tower'][i]! },
    )
    const won = p.fact('passage')
    p.cp(0, 22, 7)
    // Open a central stair and a pair of lifts after the first recovery. The other wing is still playable.
    for (const y of [11, 22]) {
      p.rock(-4, y - 1.6, 4, y)
      for (const d of [-1, 1]) p.rock(d < 0 ? -9 : 4, y - 1.6, d < 0 ? -4 : 9, y, { when: [[won, 0, 0]] })
    }
    const pair = plans[c]![i]!
    for (const d of [-1, 1]) {
      const x = (m: number) => d * m
      const west = d < 0
      const id = 2 + 2 * (c * 6 + i) + (west ? 0 : 1)
      const t = pair[west ? 0 : 1]!
      const reward = 2 + ((i + c + (west ? 0 : 3)) % 6)
      const drop = t === 'A' ? h - 24 : t === 'S' ? 28 : t === 'F' ? h - 38 : 42
      const turn = t === 'A' ? 28 : t === 'S' ? h - 23 : t === 'F' ? 22 : h - 26
      const altar = t === 'A' ? h - 19 : t === 'S' ? 21 : t === 'F' ? h - 25 : 23
      const cut = p.lever(12),
        seal = p.fact('crest'),
        lock = p.fact('guard')
      const lane = (a: number, b: number, y: number, when?: [number, number, number][]) => {
        if (b > a) p.rock(west ? -b : a, y - 1.6, west ? -a : b, y, when ? { when } : {})
      }
      // A wall separates the two undercrofts. The latch is on the inside.
      p.door(x(11), 0, 9.4, [[seal, 0, 0]])
      p.lift(x(6.5), 0.15, 22, 4.5, { when: [[won, 1]] })
      p.sign(x(10), 22, (west ? 'West · ' : 'East · ') + routes[t] + ' · ' + crests[reward]![0], 'way')
      for (const [y, hole] of [
        [22, drop],
        [11, turn],
      ] as const) {
        lane(9, hole - 4.5, y)
        lane(hole + 4.5, h - 10, y)
        const landing = y === 22 ? h - 4 : h - 2
        lane(h - 10, landing, y, [[cut, 0, 0]])
        lane(landing, h, y)
        // Reversible stairs inside the shaft rather than a blind drop.
        const start = x(hole)
        p.piece(start - 1.4 * d, y - 3.1, 4.2)
        p.piece(start + 1.4 * d, y - 6.2, 4.2)
        p.piece(start - 1.4 * d, y - 9, 4.2)
        p.hook(start, y + 4.7)
      }
      p.sign(x(drop - 6), 22, 'Down to the ' + routes[t] + ' · Jump across for the wheel', 'safe')
      const sw = p.switch(x(h - 14), 23.4, cut, 'set', 'wheel', { n: 1 })
      p.sign(x(h - 17), 22, 'Strike the wheel for the lift and skybridge', 'way')
      p.lift(x(h - 6), 0.15, 22.1, 5.5, { when: [[cut, 1]], ticks: 155 })
      p.loot('shard', x(h - 20), 23.2, 5)
      p.loot('heart', x(drop), 12.2)
      p.cp(x(drop), 11.12, 6)
      p.cp(x(turn), 0.16, 6)
      const guard = (a: number) => p.foe(sentries[c]!, 0, p.piece(x(a), 0, 14), { opens: lock })
      const mid = (drop + turn) / 2
      if (t === 'A') {
        p.foe('imp', 0, p.piece(x(mid), 11, 16))
        guard(altar - 17)
        p.piece(x(mid + 5), 3.2, 6)
        p.loot('plate', x(mid + 5), 4.3)
      } else if (t === 'S') {
        // Put the low road through the teeth and a moving path above them.
        p.pit('teeth', Math.min(x(mid - 2), x(mid + 2)), Math.max(x(mid - 2), x(mid + 2)), 0)
        p.slide(p.clock(340), x(mid), 2.6, 7, d * 3, 0, { look: 'raft' })
        p.hook(x(mid), 8)
        guard(altar + 16)
      } else if (t === 'F') {
        // The wheel in the outer dead end retracts a portcullis behind the player.
        const bar = p.lever(35)
        p.door(x(mid), 11, 20.4, [
          [bar, 0, 0.95],
          [cut, 0, 0],
        ])
        p.switch(x(h - 18), 12.3, bar, 'set', 'wheel', { n: 1 })
        p.sign(x(drop + 5), 11, 'The outer wheel raises the inner gate', 'way')
        p.foe('duelist', 0, p.piece(x(h - 26), 11, 12))
        guard(altar - 15)
      } else {
        // A climb on the middle floor leads across a wall to the lower stair.
        p.rock(x(mid) - 1.2, 11, x(mid) + 1.2, 16)
        p.piece(x(mid - 4), 13.4, 5.5)
        p.piece(x(mid + 4), 13.4, 5.5)
        p.hook(x(mid), 19)
        p.loot('plate', x(mid), 17.1)
        guard(altar + 16)
      }
      // Each circle changes the optional upper crossing. The main stair never requires a purchased move.
      const high = (drop + h - 15) / 2
      if (c === 1 || c === 5) p.wind(zone(x(high) - 5, 22, x(high) + 5, 29), -d * 6, 5)
      else if (c === 2 || c === 6)
        p.harm('axe', x(high), 23.4, 1.4, 2.8, 'blade', { move: [{ ch: p.clock(310), dy: 4 }] })
      else if (c === 3 || c === 7) p.rock(x(high) - 1.3, 22, x(high) + 1.3, 24.6)
      else p.foe(c === 8 ? 'valkyrie' : 'imp', 0, p.piece(x(high), 22, 11))
      p.piece(x(drop), 22.4, 3.4, { crumble: 42, look: c === 8 ? 'floe' : 'cradle' })
      const prize = p.loot('crest', x(altar), 1.2, id, { when: [[lock, 1]] })
      register(p.s, { id, d, drop, turn, altar, cut, seal, lock, prize, switch: sw, route: routes[t]!, reward })
    }
    p.win([[won, 1]])
    wings.push(p.s)
  }
