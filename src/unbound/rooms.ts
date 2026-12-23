import type { Content, Room } from '../content/load.ts'
import { register } from '../afterfall/pocket.ts'
import { SIDE } from '../afterfall/state.ts'
import { CHAPTERS, kindOf } from './state.ts'

/** Shelf in heights above the floor: centre, height, width and material. */
type Shelf = readonly [x: number, up: number, w: number, mat?: string]
type Spot = readonly [kind: string, x: number, up: number]
type Danger = readonly [kind: string, x: number, up: number, w: number, h: number, dir?: number]
interface Plan { shelves: readonly Shelf[]; props?: readonly Spot[]; dangers?: readonly Danger[]; floor?: string } // prettier-ignore

/** Scenery behind each chapter. */
export const SCENE = [...CHAPTERS.slice(0, 9), 'observer', 'station']
const build = (id: string, world: string, role: string, height: number, p: Plan, more: Partial<Room> = {}): Room => {
  const f = 3 - height
  return {
    id, world, role, height,
    platforms: [{ x: 0, y: f, w: 28, mat: p.floor ?? 'rest' }, ...p.shelves.map(([x, up, w, mat]) => ({ x, y: f + up, w, mat: mat ?? 'stone' }))],
    props: [{ kind: 'entry', x: -11.5, y: f }, ...(p.props ?? []).map(([kind, x, up]) => ({ kind, x, y: f + up }))], spawns: [],
    hazards: (p.dangers ?? []).map(([kind, x, up, w, h, dir]) => ({ kind, x, y: f + up, w, h, dir: dir ?? 0 })), loz: [], ...more,
  } as unknown as Room
} // prettier-ignore

/** Three seals over the parcel, as in the source. Equal heights differ by a hair, because a shelf is named by its height. */
const UNDER: Plan = {
  shelves: [
    [-6, 3.2, 4.4],
    [0, 4.8, 4.4],
    [6, 3.21, 4.4],
  ],
  props: [
    ['lantern', -9, 7],
    ['lantern', 9, 7],
  ],
}
export const SEAL_AT = [[-6, 3.2], [0, 4.8], [6, 3.21]] as const // prettier-ignore

/** Twenty-two dens, two per chapter. Each one asks for another way to move around its keeper. */
const DENS: readonly (readonly [Plan, Plan])[] = [
  [{ shelves: [[-9, 3.4, 6], [9, 3.41, 6]], props: [['hook', 0, 7.5]] }, { shelves: [[0, 3.4, 8], [-9, 6.6, 5], [9, 6.61, 5]], props: [['hook', -5, 10], ['hook', 5, 10]] }],
  [{ shelves: [[-7, 3.3, 7], [7, 5.2, 7]], props: [['hook', 0, 9]], dangers: [['wind', 0, 5, 6, 10, 1]] }, { shelves: [[-10, 3.2, 5], [0, 5.4, 5], [10, 3.21, 5]], props: [['hook', -5, 9], ['hook', 5, 9]] }],
  [{ shelves: [[-6, 3.4, 6], [6, 3.41, 6], [0, 6.8, 6]], dangers: [['bile', 0, 0, 5, 1]] }, { shelves: [[-8, 3.2, 8], [8, 3.21, 8]], dangers: [['bile', -8, 0, 4, 1], ['bile', 8, 0, 4, 1]] }],
  [{ shelves: [[-8, 3.4, 5, 'crumble'], [8, 3.41, 5, 'crumble'], [0, 6.4, 7]] }, { shelves: [[-3, 3.4, 5], [5, 6.6, 5], [-9, 6.61, 5]], props: [['hook', 9, 10]] }],
  [{ shelves: [[0, 3.4, 12]], props: [['hook', -8, 7], ['hook', 8, 7]] }, { shelves: [[-10, 3.3, 5], [10, 3.31, 5], [-4, 6.5, 5], [4, 6.51, 5]] }],
  [{ shelves: [[-7, 3.4, 6], [7, 3.41, 6]], dangers: [['flame', 0, 3, 2.4, 6]] }, { shelves: [[0, 3.4, 6], [-10, 5.4, 5], [10, 5.41, 5]], dangers: [['flame', -6, 3, 2, 6], ['flame', 6, 3, 2, 6]] }],
  [{ shelves: [[-11, 3.4, 5], [11, 3.41, 5], [-11, 7, 5], [11, 7.01, 5]], props: [['hook', 0, 8]] }, { shelves: [[-7, 3.4, 5], [7, 3.41, 5], [0, 6.8, 5], [-9, 9.6, 5], [9, 9.61, 5]] }],
  [{ shelves: [[-6, 3.4, 9], [8, 3.41, 6], [6, 6.8, 9], [-8, 6.81, 6]] }, { shelves: [[0, 3.4, 5], [-9, 3.41, 5], [9, 3.42, 5]], props: [['ghost', -5, 6.8], ['ghost', 5, 6.8]] }],
  [{ shelves: [[-8, 3.4, 7, 'ice'], [8, 3.41, 7, 'ice']], floor: 'ice' }, { shelves: [[0, 3.4, 9, 'ice'], [-11, 6.4, 4], [11, 6.41, 4]], props: [['hook', -6, 10], ['hook', 6, 10]] }],
  [{ shelves: [[-9, 3.3, 6], [2, 5, 6], [10, 7.6, 6]], props: [['hook', -4, 11]] }, { shelves: [[9, 3.3, 6], [-2, 5, 6], [-10, 7.6, 6]], props: [['hook', 4, 11]] }],
  [{ shelves: [[-7, 3.4, 8], [7, 3.41, 8], [0, 6.8, 8]] }, { shelves: [[0, 3.4, 10], [-10, 6.8, 6], [10, 6.81, 6]], props: [['hook', 0, 10]] }],
] // prettier-ignore

/** An advanced route: its goal, its gates in order, a par time in seconds and living stepping stones. */
export interface Track { name: string; plan: Plan; height: number; goal: readonly [number, number]; gates: readonly (readonly [number, number])[]; par: number; perch?: readonly (readonly [number, number])[]; lid?: true; bell?: readonly [number, number] } // prettier-ignore
/** Eleven routes by hand. Each asks for the techniques that its chapter teaches. A fall costs time and nothing else. */
export const TRACKS: readonly Track[] = [
  { // Scarf Swing carries from shelf to shelf, Perfect Landing keeps the speed.
    name: 'The Rope Walk', height: 40, goal: [0, 28.6], par: 26, gates: [[2, 8.5], [-2, 15], [2, 21.5], [-3, 27]],
    plan: { shelves: [[-7, 3.2, 8], [7, 9.6, 8], [-7, 16, 8], [7, 22.4, 8], [0, 28.6, 9]], props: [['lantern', 0, 6], ['lantern', 0, 19]] },
  },
  { // Long floats from wall to wall.
    name: 'Paper Wind', height: 40, goal: [11, 22.2], par: 34, gates: [[0, 11], [0, 17.5], [0, 24]],
    plan: {
      shelves: [[-6, 3.2, 6], [-11.5, 6.4, 5], [-6.5, 9.6, 5], [-12, 12.8, 4], [12, 9.2, 4], [8, 12.4, 5], [12, 15.6, 4], [-12, 12.2, 4], [-8, 15.6, 5], [-12, 18.8, 4], [-8, 22, 5], [-12, 25.2, 4], [11, 22.2, 6]],
      dangers: [['wind', 0, 20, 10, 8, 1]], props: [['ribbon', 2, 0]],
    },
  },
  { // Living stepping stones up, one stone fall down.
    name: 'The Long Drop', height: 40, goal: [0, 3.2], lid: true, par: 26, gates: [[-6, 7], [0, 13], [5, 19.5], [-8, 23]],
    perch: [[-8, 6], [-3, 9.5], [2, 13], [7, 16.5], [3, 20], [-2, 23]],
    plan: { shelves: [[0, 3.2, 8], [-9, 22, 8]], dangers: [['bile', -9, 0, 7, 1], ['bile', 9, 0, 7, 1]] },
  },
  { // Wall to wall, then along a line of coins with wings.
    name: 'Between Two Vaults', height: 46, goal: [11.5, 31], par: 32, gates: [[0, 8], [0, 13.5], [0, 19], [0, 30]],
    perch: [[-6, 27], [0, 29], [6, 31]],
    plan: { shelves: [[-12.4, 3.2, 3.2], [12.4, 6.4, 3.2], [-12.4, 9.6, 3.2], [12.4, 12.8, 3.2], [-12.4, 16, 3.2], [12.4, 19.2, 3.2], [-12.2, 23.6, 3.6], [11.5, 31, 5]], dangers: [['bile', 0, 0, 16, 1]] },
  },
  { // Level rides over burning water.
    name: 'Black Ice', height: 34, goal: [-11, 20.2], par: 30, gates: [[0, 7.5], [0, 14], [0, 21]],
    plan: {
      shelves: [[-10, 3.2, 6], [-12, 6.4, 4], [12, 6.41, 4], [9, 9.6, 5], [12, 12.8, 4], [-12, 12.81, 4], [-9, 16, 5], [-12, 19.2, 4], [12, 19.21, 4], [-11, 20.2, 1]],
      dangers: [['flame', -4, 7.5, 2, 3], ['flame', 4, 7.5, 2, 3], ['flame', 0, 14, 3, 3]],
    },
  },
  { // Steps through standing fire. A swing turns back on itself.
    name: 'Through the Fire', height: 40, goal: [0, 26], par: 34, gates: [[-2, 4.5], [2, 10.8], [0, 19]],
    plan: {
      shelves: [[0, 3.2, 26], [-11, 6.4, 5], [0, 9.6, 26], [11, 12.8, 5], [-4, 19.4, 7], [0, 26, 8]],
      dangers: [['flame', -5, 5, 1.6, 3.4], ['flame', 0, 5, 1.6, 3.4], ['flame', 5, 5, 1.6, 3.4], ['flame', 5, 11.4, 1.6, 3.4], ['flame', 0, 11.4, 1.6, 3.4], ['flame', -5, 11.4, 1.6, 3.4]],
    },
  },
  { // Straight up the trunk.
    name: 'The Trunk', height: 60, goal: [0, 44], par: 26, gates: [[-13, 8], [13, 18], [-13, 28], [13, 38]],
    plan: { shelves: [[-12, 9, 4], [12, 18, 4], [-12, 27, 4], [12, 36, 4], [0, 44, 9]], props: [['lantern', 0, 12], ['lantern', 0, 30]] },
  },
  { // Undersides carry where the floor is missing.
    name: 'Upside Down', height: 44, goal: [10, 28], par: 34, gates: [[0, 7.5], [0, 15.5], [0, 23.5]],
    plan: {
      shelves: [[-9, 3.2, 6], [-10, 6.4, 5], [0, 12.4, 14], [10, 8.4, 5], [11, 11.6, 4], [10, 14.8, 5], [0, 20.8, 14], [-10, 16.8, 5], [-11.5, 20, 4], [-10, 23.2, 5], [0, 29.2, 14], [10, 25, 4], [10, 28, 4]],
    },
  },
  { // A bell below, a door above, and one kept place.
    name: 'The Kept Place', height: 40, goal: [10, 25.6], par: 40, bell: [-10, 0], gates: [[6, 13], [10, 26]],
    plan: { shelves: [[-6, 3.2, 6], [2, 6.4, 6, 'ice'], [9, 9.6, 6], [2, 12.8, 6, 'ice'], [-6, 16, 6], [2, 19.2, 6, 'ice'], [9, 22.4, 5], [10, 25.6, 6]] },
  },
  { // Everything once.
    name: 'In Another Well', height: 56, goal: [0, 45], par: 44, gates: [[2, 8], [-13, 18], [0, 23], [0, 31], [4, 39]],
    perch: [[-5, 37], [0, 40.5]],
    plan: { shelves: [[-7, 3.2, 8], [7, 9.6, 7], [-11, 12.8, 6], [-12, 22, 4], [12, 21.9, 4], [10, 25, 6], [-10, 25.2, 5], [-9, 33.4, 7], [0, 45, 10]], dangers: [['flame', 0, 22.6, 3, 4]] },
  },
  { // The last delivery climbs the inside of the Station clock.
    name: 'The Last Rail', height: 60, goal: [0, 47.5], par: 46, gates: [[-2, 9], [13, 19], [0, 26], [0, 33], [-13, 41]],
    perch: [[4, 30], [-1, 33]],
    plan: { shelves: [[7, 3.2, 8], [-7, 9.6, 8], [11.5, 12.8, 5], [12, 22, 4], [-12, 25, 4], [-7, 28.2, 5], [9, 27, 5], [-9, 36.2, 6], [-12, 45, 4], [0, 47.5, 9]], dangers: [['wind', 0, 25, 12, 8, -1]] },
  },
] // prettier-ignore

/** Terrain of one letter, after the rule of the source package. */
export function terrain(stage: number): Shelf[] {
  const c = Math.floor(stage / 8)
  const k = (stage * 7 + c * 3) % 11
  const t: [number, number, number][] = [
    [-12, -6 + (k % 4), 3.5], [1 + (k % 4), 11 + (k % 2), 3 + (k % 4) * 0.42], [-5 + (k % 3), 2 + (k % 4), 6.75 + (k % 3) * 0.45],
    [-13 + (k % 2), -7, 10.3], [5 + (k % 4), 12, 11.5],
  ] // prettier-ignore
  if (k % 2) t.push([-2.5, 1, 2.1])
  if (k % 3 === 0) t.push([10, 13, 7.6])
  if (k % 4 === 2) t.push([-13, -10, 7.3])
  return t.map(([a, b, h], i) => [(a + b) / 2, Math.round(h * 100) / 100 + i * 0.001, b - a] as const)
}
const QUANTA = ['refraction', 'tidal', 'mobius', 'garden', 'fractal', 'clock', 'dream', 'observer']
/** Creatures of one letter. Rooms five and seven belong to guardians. */
export function pack(stage: number): number[] {
  const c = Math.floor(stage / 8)
  const n = stage % 8
  if (n === 2 || n === 6) return c < 9 ? [78 + c * 2 + (n === 6 ? 1 : 0)] : [96 + ((c + n) % 9), 54 + (c - 9) * 12 + n]
  const base = c < 9 ? c * 6 : 54 + (c - 9) * 12
  // The two later chapters hold twelve species, so their four ordinary rooms share them without a repeat.
  const q = c < 9 ? (n === 4 ? 3 : n) : n > 2 ? n - 1 : n
  return [0, 1, 2].map((j) => base + ((q * 3 + j) % (c < 9 ? 6 : 12)))
}
const HIDDEN = ['courier', 'cathedral', 'angel', 'distance', 'unborn', 'archivist', 'ninth', 'god']
/** Room of a letter. The sixth and the eighth of every chapter are the arenas that exist already. */
export function letterRoom(stage: number): string {
  const c = Math.floor(stage / 8)
  const n = stage % 8
  if (n === 7) return c < 9 ? `${CHAPTERS[c]}.boss` : c === 9 ? 'nadir.boss' : 'reaper.boss'
  if (n === 5) return c < 8 ? `hidden.${HIDDEN[c]}` : ['refraction.boss', 'tidal.boss', 'echo.boss'][c - 8]!
  return `ub.l.${stage}`
}
export const LETTERS = Array.from({ length: 88 }, (_, i) => letterRoom(i))
function letter(stage: number): Room {
  const c = Math.floor(stage / 8)
  const ids = pack(stage)
  const shelves = terrain(stage)
  const world = c === 9 ? QUANTA[stage % 8]! : SCENE[c]!
  const r = build(`ub.l.${stage}`, world, 'combat', 20, {
    shelves, floor: 'gate', props: [['hook', -8, 11], ['hook', 0, 13], ['hook', 9, 12], ['lantern', -4, 5]],
  }) // prettier-ignore
  const f = r.platforms[0]!.y
  const third = shelves[2]!
  return {
    ...r, spawns: ids.map((id, i) => ({
      kind: kindOf(id), x: i === 2 ? third[0] : ids.length === 1 ? 6 : [5, 10][i]!, y: i === 2 ? f + third[1] : f, tag: 'required',
    })) as Room['spawns'],
  } // prettier-ignore
}

export const DEN_IDS = CHAPTERS.flatMap((_, c) => [`ub.${c}.a`, `ub.${c}.b`])
export const rooms: Room[] = [
  ...CHAPTERS.map((_, c) => build(`ub.${c}.under`, SCENE[c]!, 'sanctuary', 20, UNDER)),
  ...CHAPTERS.flatMap((_, c) => [0, 1].map((n) => build(`ub.${c}.${n ? 'b' : 'a'}`, SCENE[c]!, 'shaft', 20, DENS[c]![n]!))),
  ...TRACKS.map((t, c) => build(`ub.${c}.run`, SCENE[c]!, 'shaft', t.height, t.plan)),
  build('ub.home', 'station', 'sanctuary', 20, { shelves: [] }),
  build('ub.arena', 'station', 'shaft', 20, { shelves: [[-9, 3.5, 7], [7, 4.2, 8], [-1, 7.5, 6]], props: [['hook', -8, 11], ['hook', 0, 13], ['hook', 9, 12]] }),
  build('ub.flight', 'dream', 'shaft', 24, { shelves: [[-9, 3.5, 7], [7, 4.2, 8], [-1, 7.5, 6], [-10, 10.3, 6], [9, 11.5, 6]], props: [['hook', -8, 11.4], ['hook', 0, 13], ['hook', 9, 14]] }),
] // prettier-ignore
const letters = LETTERS.flatMap((id, i) => (id.startsWith('ub.') ? [letter(i)] : []))
/** Five gates of the traversal trial, as heights above the floor. */
export const FLIGHT = [[-9, 5.2], [8, 6], [-1, 9.2], [-10, 12], [9, 13.2]] as const // prettier-ignore

rooms.forEach((r, i) => register(r.id, SIDE + 5000 + 10 * i))
export const all = [...rooms, ...letters]
export function addRooms(base: Record<string, Room>): Record<string, Room> {
  return { ...base, ...Object.fromEntries(all.map((r) => [r.id, r])) }
}
/** Chapter and part of a room of this layer, or null. */
export function partOf(tid: string): { c: number; part: string } | null {
  const m = /^ub\.(\d+)\.(under|a|b|run)$/.exec(tid)
  return m ? { c: Number(m[1]), part: m[2]! } : null
}
export const stageOf = (tid: string) => (tid.startsWith('ub.l.') ? Number(tid.slice(5)) : -1)
/** Keeper of a den. Chapters without own minibosses are held by two hunters. */
export const keeperOf = (c: number, part: string) =>
  c < 9 ? 78 + c * 2 + (part === 'b' ? 1 : 0) : pack(c * 8 + (part === 'b' ? 6 : 2))[0]!
export type { Content }
