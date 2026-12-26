/** A creature that follows from room to room until somebody wins. */
export interface Hunt { id: number; hp: number; rooms: number } // prettier-ignore
export interface Mark { ticks: number; score: number; hits: number; n: number } // prettier-ignore

/** Durable progress of the Unbound layer. It sits beside the Afterfall and Living World progress and replaces nothing. */
export interface Vault {
  v: 1
  /** Whether a new descent uses these rules. */
  on: boolean
  /** Relic weapons by family number, 12 to 23. */
  keys: number[]
  /** Learned traversal techniques and the chosen one. */
  moves: number[]
  move: number
  /** Powers of fallen guardians and the chosen one. */
  power: number[]
  cast: number
  /** Relic slots of the loadout. Empty text means that the Afterfall slot counts. */
  first: string
  second: string
  /** Inscriptions read, brass walls broken, undercrofts entered and opened, by chapter. */
  decoded: number[]
  walls: number[]
  found: number[]
  solved: number[]
  /** Advanced routes finished, by chapter. */
  routes: number[]
  /** Mastery marks of the seven older forms. */
  master: number[]
  /** Techniques landed per weapon as a bit field, and the number of landed hits. */
  used: Record<string, number>
  hits: Record<string, number>
  /** Pair techniques that landed once. */
  pairs: string[]
  /** Kills per species, and species that were met. */
  slain: Record<string, number>
  met: number[]
  /** Guardians beaten under these rules, with broken parts as bits. */
  falls: Record<string, number>
  parts: Record<string, number>
  kills: number
  /** Furnishings owned, and where they stand: x and height. */
  loot: number[]
  home: Record<string, [number, number]>
  coat: number
  scarf: number
  visits: number
  visitors: number
  pet: number
  records: Record<string, Mark>
  /** Finished journeys through the 88 letters and the checkpoint of an open one. */
  clears: number
  stage: number
  hunt: Hunt | null
  /** Lessons that were shown. */
  shown: string[]
  /** Transactions that must never happen twice. */
  tx: string[]
  /** Newest finds for the journal. */
  finds: string[]
}

export type FxKind =
  | 'arc' | 'echo' | 'smash' | 'thread' | 'pulse' | 'glyph' | 'well' | 'floor' | 'ribbon' | 'ally' | 'double' | 'bolt' | 'pair' | 'dust' | 'judge'
  | 'trap' // prettier-ignore
/** Everything of the courier that acts on its own for a while. Presentation reads the same list. */
export interface Fx {
  id: number
  k: FxKind
  /** Variant: weapon, art or species, depending on the kind. */
  a: string
  x: number
  y: number
  vx: number
  vy: number
  /** Ticks left and the full length. */
  t: number
  n: number
  r: number
  dmg: number
  f: 1 | -1
  hits: string[]
}

/** Mind of one creature of this layer. */
export interface Brain {
  /** Attack in use, 0 for the main one and 1 for the second. */
  k: number
  step: number
  guard: number
  rally: number
  /** Remembered aim. */
  ax: number
  ay: number
  /** State of its trait. */
  z: number
  cool: number
  /** Somebody hangs on its chain, or its stance was answered. */
  got: number
  /** Warning or attack that a light blow may not stop. */
  keep: '' | 'tell' | 'act'
  kt: number
  /** A great creature has begun its second phase. */
  two: boolean
  /** Last known place, so a fall is still known one tick later. */
  kind: string
  x: number
  y: number
  sy: number
}
export interface Rope { x: number; y: number; len: number } // prettier-ignore
export interface Anchor { ord: number; x: number; y: number; vx: number; vy: number; g: 1 | -1 } // prettier-ignore

/** An own encounter in a side room: a den, a wave, a letter or a flight. */
export interface Trial {
  id: string
  /** Stage inside a mode, wave or letter. */
  n: number
  t: number
  clock: number
  score: number
  hits: number
  state: 'wait' | 'on' | 'done'
  /** Gates of a flight that were passed. */
  gates: number
  best: number
}

/** Live state of one descent. */
export interface Post {
  v: 1
  serial: number
  /** Buffered attack: 1 strike, 2 heavy, 3 art. */
  q: { k: 1 | 2 | 3; until: number; x: number; y: number } | null
  /** Slot of the present swing, or −1. */
  slot: number
  light: number
  heavy: number
  /** Ticks in which the string goes on, and how many hits landed in it. */
  link: number
  n: number
  hold: number
  charge: number
  counter: number
  kind: 0 | 1 | 2
  boost: number
  /** Running ultimate or finisher. */
  judge: { a: string; t: number; form: number; dmg: number } | null
  /** Pair technique that waits for its first active tick. */
  pair: [number, number] | null
  parry: number
  /** Traversal: strength left, pause, technique in use and its ticks. */
  st: number
  cd: number
  move: number
  mt: number
  dir: 1 | -1
  rope: Rope | null
  anchor: Anchor | null
  flip: number
  jump: number
  hits: string[]
  air: number
  fx: Fx[]
  /** Until-ticks per creature. */
  /** Techniques used since the last ground contact. A repeated one costs more each time. */
  worn: number[]
  /** Revision of the weapon rules. A recording without it keeps the shorter list of moves that it was made with. */
  kit?: number
  /** The second jump was used since the last footing. */
  leapt?: boolean
  marks: Record<string, number>
  binds: Record<string, number>
  stuns: Record<string, number>
  splat: Record<string, number>
  drops: Record<string, number>
  stored: number
  slow: number
  healed: number
  powerAt: number
  copy: string
  last: number
  minds: Record<string, Brain>
  /** Breakable parts of the present guardian, high, middle and low. */
  parts: [number, number, number] | null
  guard: string
  step: number
  bt: number
  /** Seals rung in the undercroft, as they were rung. */
  runes: number[]
  at: string
  weather: number
  trial: Trial | null
  /** Consecutive hits in a form. */
  row: number
  /** Station visit that started from a home door. */
  door: string
  calm: number
}
