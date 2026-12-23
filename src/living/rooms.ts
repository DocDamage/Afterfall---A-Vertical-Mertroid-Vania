import type { Content, Room } from '../content/load.ts'
import { SIDE } from '../afterfall/state.ts'
import { register } from '../afterfall/pocket.ts'
import { D } from './kit/world.ts'

type Shelf = [number, number, number, string]
const flat = (id: string, world: string, entry = -12.2, more: Partial<Room> = {}): Room => ({
  id, world, role: 'sanctuary', height: 20, platforms: [{ x: 0, y: -13, w: 28, mat: 'rest' }] as Room['platforms'],
  props: [{ kind: 'entry', x: entry, y: -13 }], spawns: [], hazards: [], loz: [], ...more,
}) // prettier-ignore
const shelves = (list: Shelf[]) => list.map(([x, y, w, mat]) => ({ x, y, w, mat })) as Room['platforms']

/** Floor of every quiet space, relative to its top. */
export const GROUND = -13
export const CHAMBER = 12
export const PLINTHS = Array.from({ length: 9 }, (_, i) => -10 + 2.5 * i)
export const FALL = { top: -8, wrap: 40, low: 84 }

/** World whose scenery stands behind each quiet space. */
const SPACES: Record<string, string> = {
  letters: 'limbo', orchestra: 'treachery', names: 'station', sunrise: 'observer', recursive: 'surface', giant: 'limbo', coin: 'greed', scarves: 'lust',
  truce: 'violence', bed: 'dream', fisher: 'wrath', stairs: 'fraud', again: 'heresy', sleeper: 'gluttony',
} // prettier-ignore
export const SPACE_IDS = [...Object.keys(SPACES), 'descent', 'mothcity']

export const rooms: Room[] = [
  ...Object.entries(SPACES).map(([id, world]) => flat(`living.${id}`, world)),
  // The long fall repeats inside this shaft until its time is over.
  {
    id: 'living.descent', world: 'nadir', role: 'shaft', height: 96, platforms: shelves([[0, -90, 28, 'rest']]),
    props: [{ kind: 'entry', x: 0, y: -90 }], spawns: [], hazards: [], loz: [],
  },
  // The hub's own floor plan, with other residents.
  {
    id: 'living.mothcity', world: 'station', role: 'sanctuary', height: 22, platforms: shelves([[0, -18, 48, 'rest'], [0, -11, 42, 'stone']]),
    props: [{ kind: 'entry', x: -6, y: -18 }], spawns: [], hazards: [], loz: [],
  },
  flat('living.chamber', 'station', -8.75, { platforms: shelves([[0, -13, 24, 'rest'], [0, -10, 3.4, 'stone']]) }),
  ...D.bosses.flatMap((b) => [0, 1].map((n) => flat(`approach.${b[0]!}.${n}`, HOME(b[0]!), -11))),
] // prettier-ignore

function HOME(id: string): string {
  return { courier: 'station', cathedral: 'mobius', angel: 'library', distance: 'negative', unborn: 'nursery', archivist: 'fractal', ninth: 'dream', god: 'observer' }[id] ?? 'station'
} // prettier-ignore

const base = SIDE + 1000
rooms.forEach((r, i) => register(r.id, base + 10 * i))
export const roomIds = rooms.map((r) => r.id)
/** Rooms where nothing may hurt anybody and no weapon counts. */
export const isQuiet = (tid: string) => tid.startsWith('living.') || tid.startsWith('approach.')
export const spaceId = (tid: string) => (tid.startsWith('living.') ? tid.slice(7) : '')
export function addRooms(C: Content): Record<string, Room> {
  return { ...C.rooms, ...Object.fromEntries(rooms.map((r) => [r.id, r])) }
}
