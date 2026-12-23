/** The simulation half of the Abyss kit, unchanged. Every file publishes one name, so the order matters. */
import './kit/passages.js'
import './kit/fluid.js'
import './kit/cast.js'
import './kit/flow.js'
import './kit/life.js'
import './kit/campaign.js'
import './kit/abyss.js'
import './kit/matter.js'
import './kit/omens.js'
import './kit/journey.js'
import './kit/shaft.js'

export type Liquid = 'blood' | 'slime' | 'mud'
/** One row of the shaft. Metres, positive down. */
export interface Row {
  n: number
  i: number
  kind: string
  feature: string | null
  pool: Liquid | null
  region: { name: string; zone: number; pattern: string[] }
  x: number
  y: number
  w: number
  grand: boolean
  matter: number | null
  anchor: boolean
  vision: number
  landmark: boolean
  biome: number
  event: boolean
}
export interface Mob {
  id: number
  n: number
  x: number
  y: number
  health: number
  armor: number
  small: boolean
  age: number
  stun: number
  frame: number
  dir: number
  gold?: boolean
  hunter?: boolean
  tracker?: boolean
  trapped?: boolean
  surfing?: boolean
  breath?: number
  /** Id of the creature of the game that stands for this one. */
  hid?: string
  /** Falls after its shelf broke. */
  v?: number
}
export interface Basin { n: number; blood: number; slime: number; mud: number; open: boolean; ice: number; charge: number; clog?: number; bones?: number } // prettier-ignore
export interface Fragment { x: number; y: number; vx: number; vy: number; kind: string; age: number; limit?: number } // prettier-ignore
/** What a shelf remembers. The kit adds fields freely. */
export type Site = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
export interface Book { seen: number[]; fragments: number[]; solved: number[]; events: number[]; deeds: Record<string, boolean | string>; kills: number } // prettier-ignore
export interface Crossing { from: number; to: number; n: number; x: number; y: number; age: number; link: number } // prettier-ignore
/** State of the kit. It is plain data and travels inside a save. */
export interface World {
  tick: number
  x: number
  y: number
  v: number
  vx: number
  on: number | null
  gate: number
  back: boolean
  plane?: number | null
  secret: boolean
  found: number[]
  cleared: number[]
  hits: number
  flash: number
  attack: number
  face: number
  prev: Record<string, boolean>
  progress: number
  age: number
  ride: number
  broken: number[]
  splashes: { tick: number; n: number; x: number; action: string; power: number; kind: string }[]
  routes: Record<string, Site>
  corpses: { n: number; x: number; meat: number; scout: number }[]
  tracks: { n: number; x: number; t: number }[]
  reflections: { x: number; y: number; face: number; v: number }[]
  soundEvents: { tick: number; key: string; gain: number }[]
  rage: number
  done: boolean
  seed: number
  sites: Record<string, Site>
  foes: Mob[]
  fragments: Fragment[]
  chronicle: Book
  crossing?: Crossing | null
  climb?: number
  beatAt?: number
  lastBeat?: number
  lastCry?: number
  cryAt?: number
  chute?: number
  grab?: number
  armor?: number
  stain?: Liquid | null
  mute?: boolean
  omen?: { id: number; t: number; n: number }
  flow?: { basins: Record<string, Basin>; drops: Site[]; added: number; drained: number }
  fluids?: Record<
    string,
    { h: number[]; v: number[]; n: number; x: number; y: number; w: number; kind: string; idle: number }
  >
  chunks?: Site[]
  strand?: { x: number; y: number; t: number }
  tether?: { x: number; y: number; n: number } | null
}
export interface Keys { hit: boolean; use: boolean; jump: boolean; drop: boolean; hold: boolean; near: boolean; far: boolean; flood: boolean } // prettier-ignore
type Hurt = (s: World) => void

interface Kit {
  Descent: {
    worlds: [string, string, string, string][]
    starts: number[]
    circle(n: number): number
    rowAt(n: number): Row
    create(n?: number): World
    phase(s: World): number
    wave(s: World): number
    targets(i: number, n: number): number[]
  }
  Journey: {
    materials: string[]
    actions: string[]
    planes: string[]
    titles: string[]
    instructions: string[]
    links: string[]
    lane(s: World): number
    epic(n: number): { start: number; index: number; i: number; j: number; id: number; title: string; offset: number }
    scale(s: World): number
    support(s: World, r: Row, t: number, plane?: number): Row
    cross(s: World, k: Keys): boolean
    tick(s: World, r: Row | null, k: Keys, hurt: Hurt): void
  }
  Campaign: {
    at(n: number): { scene: { start: number; index: number; i: number; j: number; id: number; title: string; offset: number }; story?: number; rooms?: number; puzzles?: number; rest?: number; paths?: number; statues?: number; minor?: number; giants?: number; rare?: number; terrain?: number; media?: number }
    anchors: { start: number; index: number; i: number; j: number; id: number; title: string }[]
    scenes: { id: number; title: string; hint: string; motion: string }[]
    relics: [number, string, string][]
    memory(s: World): Book
    mark(s: World, r: Row, k: Keys): void
  }
  Abyss: { step(s: World, r: Row, k: Keys, hurt: Hurt): void; phase(s: World, n: number, t?: number): number; hint(s: World, r: Row): string }
  Matter: {
    names: string[]
    profile(n: number): { m: number; i: number; title: string } | undefined
    active(n: number): boolean
    hint(s: World, r: Row): string
    step(s: World, r: Row, k: Keys, hurt: Hurt): void
    drag(s: World, r: Row): void
  }
  Omens: { step(s: World, k: Keys, hurt: Hurt): void; hint(s: World, r: Row): string; rare: string[]; minor: string[]; puzzle(i: number, j: number): string }
  Life: { step(s: World, r: Row | null, k: { hit: boolean; use: boolean; jump: boolean; drop: boolean }, hurt: Hurt): void; hint(s: World): string }
  Flow: { step(s: World, r: Row | null, use: boolean): void; wet(s: World, r: Row | null): Row | null; frozen(s: World, r: Row | null): boolean; total(b: Basin): number }
  Fluid: { step(s: World, r: Row | null): void; impact(s: World, r: Row, action: string): number; depth(s: World, r: Row | null, x: number): number }
  Cast: { id: number; name: string; world: number; ai: string; speed: number; hp: number; tell: number; period: number; sheet: string; frames: { rect: number[]; pivot: number[]; size: number }[] }[]
} // prettier-ignore

export const kit = globalThis as unknown as Kit

// A row never changes, and the kit asks for the same ones hundreds of times per tick.
const rows = new Map<number, Row>()
const fresh = kit.Descent.rowAt
kit.Descent.rowAt = (n) => {
  let r = rows.get(n)
  if (!r) rows.set(n, (r = Object.freeze(fresh(n))))
  return r
}
// The kit lists its set pieces with the first row that anybody asks for. The revision of the content reads that list.
kit.Descent.rowAt(0)
