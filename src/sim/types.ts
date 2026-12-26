import type { BaseWeapon, WeaponId } from '../content/schema.ts'
import type { Keep, Sess } from '../afterfall/types.ts'

export type RelicRef = { id: number; taint: boolean }
export type Draft = { kind: 'effect' | 'relic'; id: number; taint?: boolean }

export interface EchoRecord {
  runId: string
  mode: 'campaign' | 'quantum'
  seed: number
  rev: string
  ord: number
  tid: string
  mir: boolean
  /** Shade anchor in room-local coordinates; y is the supporting plane. */
  x: number
  y: number
  g: 1 | -1
  floor: number
  depth: number
  pouch: number
  reso: number
  /** 480 ticks sampled every fourth tick as relative x, y pairs. */
  path: number[]
  /** Recorded slash ticks inside the 480-tick loop. */
  cuts: number[]
}

export interface Profile {
  secured: number
  /** Kept as string sets sorted by insertion so canonical state is stable. */
  weapons: BaseWeapon[]
  ranks: [number, number, number, number]
  relics: number[]
  tainted: boolean
  weapon: BaseWeapon
  equip: RelicRef[]
  tethers: string[]
  bossClears: string[]
  memories: string[]
  titles: string[]
  bestiary: string[]
  hints: string[]
  solved: string[]
  quantum: boolean
  clears: number
  bestDepth: number
  bestFloor: number
  threads: number
  kills: number
  timePlayed: number
  echo: EchoRecord | null
}

export interface ChainLink {
  x: number
  y: number
  px: number
  py: number
}
export interface Lash {
  /** The tip is taut until the player holds through the crack. */
  links?: ChainLink[]
  retract?: number
  next?: Record<string, number>
}
export interface Atk {
  lash?: Lash
  key: string
  t: number
  ax: number
  ay: number
  face: 1 | -1
  /** Target ids already struck, one entry per pulse as `pulse:id`. */
  hits: string[]
  landed: boolean
  bounced: boolean
  /** Contact point and attack clock of the first strike. The pose recoils as hit stop releases. */
  impact?: { x: number; y: number; at: number; weight: number; guard: boolean }
  chained: boolean
  /** Set for pogo and plunge moves boosted by Cinder Spur. */
  spur: boolean
}
export interface Player {
  x: number
  y: number
  px: number
  py: number
  vx: number
  vy: number
  face: 1 | -1
  /** 1 pulls toward −Y, −1 toward +Y. */
  g: 1 | -1
  sup: string | null
  mat: string
  grace: number
  jb: number
  db: number
  ab: number
  abx: number
  aby: number
  cut: boolean
  dash: { t: number; dir: number; air: boolean; back?: boolean; dy?: number } | null
  dashCd: number
  air: number
  hook: { id: string; x: number; y: number; t: number; swing: boolean; r: number; whip?: number } | null
  hookCd: number
  hookT: number
  wallLock: number
  kickT: number
  /** Ticks after a kick in which the prior wall is ignored for steering. */
  kickDir: number
  climb: number
  climbed: boolean
  ledge: { x: number; y: number; dir: 1 | -1; t: number; up: boolean } | null
  regrab: number
  turned: boolean
  turnT: number
  oppT: number
  slide: { t: number; dir: number; roll: boolean } | null
  small: boolean
  rollWant: number
  glide: number
  glideCd: number
  fast: number
  fastOut: number
  drop: string | null
  dropT: number
  inv: number
  stun: number
  contact: number
  dodge: number
  atk: Atk | null
  /** Last finished or cancelled move id for chain continuation. */
  chain: { id: string; ground: number; until: number } | null
  parryT: number
  parryAt: number
  counterT: number
  charge: number
  charged: number
  holds: number
  hover: number
  /** Edges captured while hitstop or a stun prevented their use. */
  pend: number
  parryX: number
  sup2: { w: WeaponId; t: number; hits: string[]; land: number; face: 1 | -1 } | null
  suture: boolean
  needle: number
  needleHit: { id: string; at: number; dmg: number } | null
  spur: boolean
  draft: number
  cur: boolean
  ice: boolean
  landV: number
  landT: number
  parryPose: number
  ringT: number
}

export interface Foe {
  id: string
  kind: string
  ord: number
  tag: string
  x: number
  y: number
  px: number
  py: number
  vx: number
  vy: number
  /** Supporting plane and shelf extent. */
  sy: number
  x0: number
  x1: number
  hx: number
  hy: number
  hp: number
  max: number
  face: 1 | -1
  mode: 'idle' | 'move' | 'tell' | 'act' | 'recover' | 'stagger'
  t: number
  seen: number
  lx: number
  ly: number
  sx: number
  lofted: boolean
  hurtT: number
  stag: number[]
  calm: number
  summon: boolean
  seq: number
}

export type ShotMove =
  | { k: 'lin' }
  | { k: 'arc'; x0: number; y0: number; x1: number; y1: number; h: number; n: number }
  | { k: 'boom'; x0: number; x1: number; n: number }
  | { k: 'path'; pts: number[]; dx: number; x0: number; x1: number }
  | { k: 'grow'; n: number; h: number }
export interface Shot {
  id: string
  /** Attack key or enemy archetype that owns the shot. */
  src: string
  /** Visual family. */
  art: string
  form: 'ball' | 'box' | 'line'
  x: number
  y: number
  px: number
  py: number
  vx: number
  vy: number
  w: number
  h: number
  x2: number
  y2: number
  /** Ticks before it becomes dangerous. */
  wait: number
  t: number
  life: number
  dmg: number
  parry: boolean
  soft: boolean
  move: ShotMove
  /** Spawned on expiry: a puddle or a post. */
  then: '' | 'puddle' | 'post'
  from: string
  spent: boolean
  /** Bosses, foes and hazards differ in arena clearing. */
  boss: boolean
}

export interface Boss {
  id: string
  ord: number
  x: number
  y: number
  px: number
  py: number
  /** Arena floor. */
  by: number
  size: number
  face: 1 | -1
  hp: number
  max: number
  phase: number
  step: number
  mode: 'intro' | 'tell' | 'act' | 'recover' | 'phase' | 'stagger' | 'dead'
  key: string
  t: number
  n: number
  extra: number
  lx: number
  ly: number
  aim: number
  memo: number[]
  hit: boolean
  half: number
  halfTo: number
  sx: number
  sy: number
  pend: boolean
  shatter: number
  shell: boolean
  beat: number
  grate: number
  seq: number
  hurtT: number
  mass: number
  flies: { x: number; y: number; alive: boolean; t: number; cd: number }[]
}

export interface RoomState {
  ord: number
  tid: string
  top: number
  mir: boolean
  t: number
  visited: boolean
  /** 0 open, 1 locked, 2 cleared. */
  lock: number
  lockT: number
  /** Per platform: 0 solid, positive shaking ticks, negative absent ticks. */
  plat: number[]
  /** Per prop: 0 fresh, higher values are kind-specific progress. */
  prop: number[]
  propT: number[]
  loz: number
  /** Per spawn: 0 waiting, 1 live, 2 defeated. */
  spawn: number[]
  spawnX: number[]
  /** Sampled player path for replay hazards. */
  rec: number[]
}

export interface Shade {
  ord: number
  x: number
  y: number
  g: 1 | -1
  t: number
  pouch: number
  reso: number
  path: number[]
  cuts: number[]
  gone: boolean
}

export interface RunStats { kills: number; peak: number; banked: number; hits: number; parries: number; bounces: number } // prettier-ignore

export interface Run {
  id: string
  seed: number
  mode: 'campaign' | 'quantum'
  rev: string
  /** Resolved room ids for the campaign, including pack substitutions. */
  route: string[]
  startOrd: number
  tick: number
  act: number
  freeze: number
  hold: number
  ord: number
  /** Added to route coordinates to obtain world coordinates; changes on an origin shift. */
  base: number
  /** Depth already travelled before the current route began. */
  deep0: number
  low: number
  cam: number
  pcam: number
  rooms: Record<string, RoomState>
  p: Player
  hp: number
  soul: number
  pouch: number
  reso: number
  grace: number
  weapon: WeaponId
  equip: RelicRef[]
  altars: string[]
  blessings: string[]
  aegis: number
  gift: Draft | null
  boon: Draft | null
  offer: Draft[] | null
  offerFor: string
  foes: Foe[]
  shots: Shot[]
  posts: { id: string; x: number; y: number; t: number }[]
  decoys: { x: number; y: number; t: number }[]
  waves: { x: number; y: number; dir: number; t: number; dmg: number; hits: string[] }[]
  boss: Boss | null
  shade: Shade | null
  shadeDone: boolean
  /** Recent positions and slash edges for Echo recording, sampled every fourth tick. */
  hist: number[]
  cuts: number[]
  trail: number[]
  stats: RunStats
  ask: string
  askAt: string
  over: '' | 'dead' | 'won' | 'retired' | 'reaper'
  banked: string[]
  reaper: '' | 'ready' | 'fighting' | 'won'
  reaperGate: { ord: number; x: number; y: number } | null
  shards: { at: number; n: number }[]
  loops: number
  seq: number
  serial: number
  rate: number
  assist: boolean
  noAim: boolean
  net: number
  check: string | null
  wonAt: number
  first: boolean
  /** Live expansion state. Absent in classic play, so classic records stay byte for byte the same. */
  af?: Sess
}

export interface GameState {
  profile: Profile
  run: Run | null
  /** Durable expansion progress. Absent when the expansion is switched off. */
  af?: Keep
}

export type EventKind =
  | 'jump' | 'land' | 'glide' | 'hook' | 'dash' | 'move' | 'telegraph' | 'strike' | 'hit' | 'parry' | 'bounce' | 'hurt'
  | 'death' | 'phase' | 'room' | 'hazard' | 'payment' | 'refund' | 'unlock' | 'bell' | 'purchase' | 'draft' | 'victory'
  | 'journal' | 'notice' | 'saveError' | 'kill' | 'super' | 'soul' | 'gate' | 'break' | 'step' | 'release' | 'interact'
  | 'shard' | 'lock' | 'shatter' | 'spawn' | 'intro' | 'hint' | 'crumble' | 'recover' | 'full' | 'af' // prettier-ignore
export interface GameEvent {
  /** Visual identity survives removal from the active enemy list. */
  fallen?: { face: number; floor: number; guest?: number; guard?: 'head' | 'twisted' | 'damned' }
  runId: string
  tick: number
  seq: number
  kind: EventKind
  id: string
  x: number
  y: number
  n: number
}
