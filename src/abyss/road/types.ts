/**
 * Authored stretches of the four-hour road. A stage is plain data: shelves, machines, hazards and what opens its floor.
 * Everything that changes while it is played lives in `Live`, which travels inside a save.
 */

/** Holds while the value of a channel lies between two limits. */
export type Cond = readonly [ch: number, min: number, max?: number]

/** One number that moves things. Every machine of a stage reads or drives a channel. */
export type Channel =
  /** Pendulum. The value is its angle in radians. */
  | { k: 'swing'; every: number; push: number; damp: number; max: number }
  /** Positions 0 … n−1. The value glides to the chosen one. `back` lets it return after so many ticks. */
  | { k: 'lever'; n: number; rate: number; at?: number; back?: number }
  /** Runs by itself between −1 and 1. It stands still while `stop` holds. */
  | { k: 'clock'; every: number; at?: number; wave?: 'sin' | 'ramp'; stop?: Cond }
  /** Rises while the courier stands on one of the pieces, and sinks after `linger` ticks without weight. */
  | {
      k: 'load'
      on: number[]
      off?: number[]
      rate: number
      fall: number
      linger?: number
      sacks?: number
      keep?: boolean
      when?: Cond[]
    }
  /** Goes from 0 to 1 once, from the moment its condition holds. A return to the checkpoint sets it back. */
  | { k: 'run'; ticks: number; from?: Cond[]; zone?: Zone; hold?: Cond }
  /** Counts blows in the right order. A wrong one starts again. */
  | { k: 'order'; n: number }
  /** Written from outside: the heart of a giant that is at stake, 3 once all of them are broken. */
  | { k: 'part' }
  /** Something true about this descent, such as a project of the camps or the pact. It is read when the stage begins. */
  | { k: 'fact'; id: string }
export interface Zone { x0: number; x1: number; y0: number; y1: number } // prettier-ignore

/** How a thing follows a channel: straight along an offset, or on a chain. */
export type Motion = { ch: number; dx?: number; dy?: number } | { ch: number; arc: number; up?: boolean }

export interface Piece {
  /** Middle and upper edge, in metres above the floor of the stage. */
  x: number
  y: number
  w: number
  mat: string
  look: string
  move?: Motion[]
  when?: Cond[]
  /** Gives way so many ticks after the first step, and returns later. */
  crumble?: number
  /** Solid for everybody, but only seen for what it is while this holds. */
  tell?: Cond
  /** Never solid. It only looks like a shelf. */
  sham?: boolean
  /** Resting here keeps the way so far. */
  cp?: boolean
  /** Heart of a giant to which this piece belongs, or every one of them. */
  part?: number
}
/**
 * Solid rock. It carries, blocks and shelters, so a stage can wind away from the shaft and back. With a condition it is
 * a door that stands only while that holds.
 */
export interface Block { x0: number; y0: number; x1: number; y1: number; look: string; when?: Cond[] } // prettier-ignore
export type Act = 'push' | 'next' | 'set' | 'start' | 'order'
export interface Switch {
  x: number
  y: number
  r: number
  ch: number
  act: Act
  /** Position for `set`, place in the order for `order`. */
  n: number
  look: string
  /** Rides on a piece. Its own place is then an offset. */
  on?: number
  when?: Cond[]
  /** Answers only while the courier is grounded nearby: ropes and valves are held, not struck. */
  hold?: boolean
}
export interface Field {
  k: 'wind' | 'water' | 'flip'
  box: Zone
  /** Metres per second for wind. */
  vx: number
  vy: number
  when?: Cond[]
  /** Moves the upper edge of water. */
  rise?: { ch: number; dy: number }
  /** Turns and scales wind with a channel, from −1 to 1. */
  by?: number
}
export interface Harm {
  id: string
  x: number
  y: number
  w: number
  h: number
  look: string
  move?: Motion[]
  when?: Cond[]
  /** Repeats: a warning of `warn` ticks, then `live` dangerous ones, once in `every`. */
  beat?: { every: number; warn: number; live: number; at: number; stop?: Cond }
  /** Takes the courier back to the last checkpoint. */
  back?: boolean
  /** Two-way danger that may be parried. */
  parry?: boolean
}
/** `lift` opens the lift of the circle's chapel for good. */
export type Prize = 'gem' | 'crest' | 'shard' | 'heart' | 'plate' | 'sack' | 'relic' | 'page' | 'lift'
export interface Loot { x: number; y: number; k: Prize; n: number; on?: number; when?: Cond[] } // prettier-ignore
export interface Hook { x: number; y: number; on?: number; when?: Cond[] } // prettier-ignore
export interface Guest { opens?: number; kind: string; x: number; on: number; when?: Cond[] } // prettier-ignore
/** Somebody or something that answers {interact}. */
export interface Folk { x: number; y: number; id: string; look: string; when?: Cond[] } // prettier-ignore
/** A painted sign before a fork. */
export interface Sign { x: number; y: number; text: string; look: 'safe' | 'risk' | 'way' } // prettier-ignore

/** One exercise of the couriers' school. It is over once its channel stands at 1. */
export interface Lesson {
  id: string
  ch: number
  /** Where it is asked. */
  zone: Zone
  /** Some exercises are proved by the machines of the room instead of by a move. */
  when?: Cond[]
}
/** Somebody to practise with: a post, a striking blade, one in the air, one that reels, or a real opponent. */
export interface Partner { k: 'post' | 'blade' | 'air' | 'weak' | 'rival'; x: number; y: number; when?: Cond[] } // prettier-ignore

export interface Stage {
  id: string
  c: number
  /** Rows of the shaft that it takes. The last one carries its floor. */
  first: number
  last: number
  /** The floor is a seal of the circle. */
  seal: boolean
  /** Half of its width. The shaft itself is 14 metres to either side. */
  half: number
  name: string
  goal: string
  tip: string
  /** Height above the floor. */
  top: number
  pieces: Piece[]
  blocks: Block[]
  channels: Channel[]
  switches: Switch[]
  fields: Field[]
  harms: Harm[]
  loot: Loot[]
  hooks: Hook[]
  foes: Guest[]
  folk: Folk[]
  signs: Sign[]
  /** Everything that must hold, and where the courier has to stand for it. */
  win: { all: Cond[]; in?: Zone }
  /** Walls that can be climbed. Most machines stand between smooth ones. */
  grip: boolean
  /** Everything falls upward here, and its floor lies above. */
  g?: -1
  /** Height of its floor, when it stands in a room of its own. */
  by?: number
  /** Room that follows once it is solved. Without one the way leads back to where the courier came from. */
  next?: string
  /** Its lamp stays lit in the book of the road: hidden room, hunt or trial. */
  kind?: 'passage' | 'vault' | 'way' | 'hidden' | 'trial' | 'home' | 'school'
  /** Landmark painted behind it. */
  mark: string
  /** Places that a player passes in order, for the tool that proves every stage. */
  way: string[][]
  lessons?: Lesson[]
  partners?: Partner[]
}

/** Everything that changes. */
export interface Live {
  id: string
  t: number
  /** Value, speed or target, and timer of each channel. */
  v: number[]
  u: number[]
  w: number[]
  /** Steps of crumbling pieces: positive while they give way, negative while they are gone. */
  cr: number[]
  /** Ticks for which a switch still shows that it was struck. */
  sw: number[]
  /** Loot taken. */
  got: number[]
  /** Piece of the last checkpoint. */
  cp: number
  /** Sacks on the back of the courier. */
  carry: number
  tries: number
  /** Guests that have arrived. */
  came: number
  done: boolean
  /** The courier must go back to the checkpoint on the next tick. */
  back: boolean
}
