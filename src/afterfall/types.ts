import type { WeaponId } from '../content/schema.ts'
import type { Boss, Foe, RelicRef, Shot } from '../sim/types.ts'
import type { Floor } from './kit/fields.ts'
import type { Progress, Session } from './kit/rules.ts'
import type { Life, Live } from '../living/types.ts'
import type { Post, Vault } from '../unbound/types.ts'
import type { Chart, Dive } from '../abyss/types.ts'

export interface Best { runs: number; clears: number; ticks: number; hits: number; score: number; assisted: boolean } // prettier-ignore
export interface Tally {
  runs: number
  ticks: number
  deaths: number
  falls: number
  parries: number
  dodges: number
  given: number
  taken: number
  kills: number
  rescues: number
  combo: number
  style: number
  loop: number
  by: Record<string, number>
}
export interface Daily { day: string; seed: number; bosses: number; ticks: number; hits: number; official: boolean; assisted: boolean; done: boolean } // prettier-ignore
export interface Loadout { name: string; equip: RelicRef[] } // prettier-ignore

/** Durable expansion progress, stored beside the original profile. */
export interface Keep {
  v: 1
  p: Progress
  /** 0 waiting, 1 accepted. */
  letter: 0 | 1
  /** Vault latches already opened. */
  open: string[]
  /** Circles entered through their lesson at least once. */
  found: string[]
  /** Hidden entrances that stay available in the Station. */
  hidden: string[]
  /** Boss id whose learned technique is equipped. */
  tech: string
  form: string
  primary: WeaponId | ''
  reserve: WeaponId | ''
  garden: string[]
  pend: string[]
  shown: string[]
  loadouts: (Loadout | null)[]
  /** Event lever, legs and stamps. */
  lever: boolean
  leg: number
  legs: string[]
  cycle: number
  skip: number
  stamps: Record<string, number>
  /** Story lines and illustrations kept in the journal. */
  notes: string[]
  sight: string[]
  daily: Daily[]
  days: number
  best: Record<string, Best>
  stats: Record<string, Tally>
  /** Achievements waiting for a platform to acknowledge them. */
  queue: string[]
  /** Recent transaction ids. A repeated id changes nothing. */
  tx: string[]
  splits: Record<string, number[]>
  /** Progress of the living world. Absent until a save meets it. */
  lw?: Life
  /** Progress of the Unbound layer. Absent until a save meets it. */
  ub?: Vault
  /** Durable part of the open shaft. */
  ab?: Chart
}

export interface Bolt {
  id: string
  kind: 'wave' | 'bird' | 'reflect' | 'echo' | 'shock' | 'cast' | 'twin'
  x: number
  y: number
  px: number
  py: number
  vx: number
  vy: number
  w: number
  h: number
  t: number
  life: number
  dmg: number
  /** Attack key that owns this damage. */
  src: string
  hits: string[]
  /** Fixed origin for returning and delayed bolts. */
  ox: number
  oy: number
  wait: number
  quiet: boolean
}

/** One suspended parent room. At most two exist. */
export interface Frame {
  ord: number
  x: number
  y: number
  g: 1 | -1
  sup: string | null
  hp: number
  side: string
  /** Everything alive in the parent waits here unchanged. */
  foes: Foe[]
  decoys: { x: number; y: number; t: number }[]
  cam: number
  shots: Shot[]
  posts: { id: string; x: number; y: number; t: number }[]
  boss: Boss | null
  air: number
}

export interface Puzzle {
  id: string
  bits: number
  /** Next expected index for ordered puzzles. */
  n: number
  t: number
  done: boolean
  /** Pan sides for the mint: −1 left, 0 unplaced, 1 right. */
  pan: [number, number, number]
  sel: number
  fails: number
  /** Drain progress per basin. */
  low: [number, number, number]
}

/** Host state around one Quantum floor. */
export interface FloorX {
  ord: number
  id: string
  n: number
  q: Floor
  /** Entry snapshot for the puzzle reset. */
  snap: string
  clean: boolean
  cross: boolean
  /** Beat progress, one bit per stage goal. */
  got: number
  season: number
  pollen: number
  nest: number[]
  cocoon: [number, number, number]
  door: boolean
  stop: number
  hand: number
  cones: number
  coneT: number
  gate: number
  plate: number
  fired: number
  keys: string[]
  jumps: number
  dashes: number
  safe: number[]
  anchorUse: number
  mark: string
  resets: number
}

export interface EventState {
  id: string
  leg: number
  circle: string
  at: number
  state: 'on' | 'done' | 'skip' | 'forfeit'
  n: number
  need: number
  ids: string[]
  t: number
  y: number
  who: Foe | null
  hp: number
  rooms: string[]
  noise: number
  loud: boolean
}

export interface Challenge {
  mode: string
  id: string
  seed: number
  picked: number
  day: string
  rules: string[]
  bosses: string[]
  official: boolean
  marathon: boolean
  start: number
  /** Ticks at which each guardian fell. */
  split: number[]
  hits: number
  over: '' | 'won' | 'lost' | 'left'
  why: string
  /** Style trial arenas. */
  score: number[]
  arena: number
  clock: number
  spare: number
  suspends: number
  /** Room entry snapshot for Expedition. */
  back: string
  assisted: boolean
  /** Practice clones never report anything back. */
  practice: string
  endless: boolean
}

export interface Hidden {
  /** Turn counter for the shared pattern table. */
  id: string
  turn: number
  key: string
  mode: 'intro' | 'tell' | 'act' | 'recover' | 'phase' | 'dead'
  t: number
  n: number
  lx: number
  ly: number
  trace: number[]
  read: string
  hit: boolean
  phase: number
  books: [number, number]
  shell: number
  label: string
}

/** Live expansion state of one descent. */
export interface Sess {
  s: Session
  /** Ordinal seen by the last tick, to notice a room change. */
  at: number
  side: string
  stack: Frame[]
  puz: Puzzle | null
  bolts: Bolt[]
  tack: { x: number; y: number; t: number } | null
  /** Remaining ticks of a swap request, a held skill chord and a buffered hook. */
  swapQ: number
  hookQ: number
  supQ: number
  guard: { t: number; dx: number; dy: number; n: number } | null
  whiff: number
  /** Ability was cast this tick and waits for the floor step. */
  cast: boolean
  /** This run exists only to walk the Station from the title screen. */
  visit: boolean
  exec: { id: string; t: number; x: number; y: number } | null
  reel: { id: string; t: number; x: number; y: number } | null
  reeled: boolean
  /** Clinch in progress. `me` moves the courier toward a heavy target. */
  pull: { id: string; t: number; x: number; me: boolean; fx: number } | null
  shove: Record<string, number>
  charm: { id: string; until: number; t: number } | null
  marked: boolean
  ammo: Shot | null
  pile: { x: number; y: number; y0: number } | null
  soul: number
  rate: number
  shotRate: number
  tech: { at: number; use: string; t: number; n: number }
  last: string
  lastDmg: number
  keys: string[]
  free: boolean
  /** Safe grounded poses as x, y, tick triples. */
  safe: number[]
  /** Ability latch, hold time and active effect. */
  use: { t: number; id: string; until: number }
  frozen: number
  fx: FloorX | null
  ev: EventState | null
  ch: Challenge | null
  hb: Hidden | null
  lift: [number, number]
  lifting: [number, number]
  visits: string[]
  uniq: string[]
  rules: { dmg: number; guard: number; ledge: number; assisted: boolean }
  rail: Record<string, number>
  feint: Record<string, number>
  tally: Tally
  paid: string[]
  /** Loops of an endless run whose reward was given. */
  drafted: number
  stat: { x: number; y: number }
  /** Live state of the living world, only in descents that began with it. */
  lw?: Live
  /** Live state of the Unbound layer, only in descents that began with it. */
  ub?: Post
  /** Live part of the open shaft. */
  ab?: Dive
}
