import { newDrill } from '../afterfall/modes.ts'
import { newKeep } from '../afterfall/state.ts'
import type { Content } from '../content/load.ts'
import { idle } from '../input/frame.ts'
import { newProfile, startRun } from '../meta/profile.ts'
import { spawnFoe } from '../sim/foes.ts'
import { context, geoFor } from '../sim/kit.ts'
import type { GameState } from '../sim/types.ts'

type Spot = [kind: string, x: number, lift: number]
/** Wide shelves beside a wall with an anchor above them, and the enemies a chain is tried against. */
interface Lab { ord: number; y: number; spots: Spot[] } // prettier-ignore
const TRIAL = { ord: 17, y: -20 }
const VAULT = { ord: 3, y: -11 }
export const LAYOUTS: Lab[] = [
  { ...TRIAL, spots: [['gargoyle', -5, 0], ['acolyte', -1.4, 4], ['acolyte', -8.8, 4.2]] },
  { ...TRIAL, spots: [['gargoyle', -5, 0], ['gargoyle', -9.5, 0], ['acolyte', -1.2, 2.2], ['acolyte', -4.6, 3.4], ['acolyte', -8.4, 3.2], ['acolyte', -11.2, 3]] },
  { ...TRIAL, spots: [['gargoyle', -3, 0], ['gargoyle', -10, 0], ['acolyte', -6, 4.2], ['acolyte', 1.5, 5.6]] },
  { ...TRIAL, spots: [['gargoyle', -4, 0], ['acolyte', -1, 5], ['acolyte', 2.5, 4], ['acolyte', -5, 5]] },
  { ...TRIAL, spots: [['gargoyle', -6.5, 0], ['acolyte', -3.5, 3], ['acolyte', 0.5, 5.4]] },
  { ...TRIAL, spots: [['acolyte', 0.4, 4.6], ['acolyte', -2.2, 3.6], ['gargoyle', -4.5, 0], ['acolyte', -9.9, 3], ['gargoyle', -10.8, 0]] },
  { ...VAULT, spots: [['gargoyle', -4, 0], ['acolyte', -10.5, 2.6], ['acolyte', -7, 3]] },
] // prettier-ignore

/** A place of its own in which the stored inputs of one original chain work. */
export function lab(C: Content, weapon: 'scythe' | 'fangs' | 'cleaver' | 'whip', first: string, layout: number): GameState {
  const { ord, y, spots } = LAYOUTS[layout]!
  const G: GameState = { profile: newProfile(), run: null }
  G.profile.weapons = ['scythe', 'fangs', 'cleaver', 'whip']
  G.profile.weapon = weapon
  startRun(C, G, { id: 'lab', seed: 7, mode: 'campaign', start: ord })
  const r = G.run!
  r.weapon = weapon
  r.foes = []
  r.shots = []
  const FLOOR = geoFor(C, r, ord)!.top + y
  const at = { wall: -12.8, hook: -2, pogo: -7.5, counter: -6.5, sweep: -11 }[first] ?? -7.5
  Object.assign(r.p, { x: at, px: at, y: FLOOR + 0.8, py: FLOOR + 0.8, vx: 0, vy: 0, sup: null, face: 1 })
  r.cam = r.pcam = FLOOR + 0.8
  const S = context(C, G, idle())
  // Bodies on the shelf and in the air around the anchor. They stand still until struck.
  spots.forEach(([kind, x, lift], i) => {
    const f = spawnFoe(S, { kind, x, sy: FLOOR, ord, tag: 'optional', seq: 40 + i, lift })
    f.hp = f.max = 1e6
    if (first === 'counter' && i === 0) return
    f.mode = 'recover'
    f.t = -10000
  })
  return G
} // prettier-ignore

/** The practice hall with two weapons of the Station, untouched by anything the player owns. */
export function hall(C: Content, weapon: string, other: string): GameState {
  const G: GameState = { profile: newProfile(), run: null, af: newKeep() }
  G.af!.letter = 1
  G.af!.p.unlocked = [weapon, other]
  const g = newDrill(C, G, { kind: 'training', id: 'training', run: 'lab', arms: [weapon, other], seed: 7 })
  // A skill and a Super in a row need more Soul than one bar holds.
  g.run!.af!.ch!.endless = true
  return g
}

export interface Shown { weapon: string; name: string; layout: number; items: [number, number][] } // prettier-ignore
/** The stored performance of a route with the state that it begins in. */
export async function performance_(lib: { plain: Content; full: Content }, r: { weapon: string; name: string; steps: string[] }) {
  const all = (await import('./previews.json')).default as unknown as Shown[]
  const s = all.find((v) => v.weapon === r.weapon && v.name === r.name)
  if (!s) return null
  const base = s.layout >= 0
  const C = base ? lib.plain : lib.full
  const other = r.steps.map((k) => k.split('.')[0]!).find((w) => w !== r.weapon) ?? ''
  const G = base ? lab(C, r.weapon as 'scythe', r.steps[0]!.split('.')[1]!, s.layout) : hall(C, r.weapon, other)
  return { C, G, items: s.items }
} // prettier-ignore
