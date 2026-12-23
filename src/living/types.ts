import type { create } from './kit/adapter.ts'
import type { house, stage } from './kit/scenes.ts'
import type { support } from './kit/support.ts'
import type { P, S as Session } from './kit/world.ts'

/** The last death as the next descent meets it again. */
export interface Last {
  tid: string
  seed: number
  /** Room height in the world, which turns the recorded path into room coordinates. */
  top: number
  mir: boolean
  weapon: string
  cause: string
  /** Room-local place of the death. */
  x: number
  y: number
  run: string
}
export interface Mark { id: string; x: number; y: number; note: string } // prettier-ignore
export interface Resident { greet: string; seat: string; keep: string } // prettier-ignore

/** Durable Living World progress. It sits beside the Afterfall progress and never replaces a part of it. */
export interface Life {
  v: 1
  /** Whether a new descent uses these rules at all. */
  on: boolean
  /** The ten movement additions, separately optional. */
  moves: boolean
  /** Holds a started bell melody for as long as the player needs. */
  slow: boolean
  p: P
  h: ReturnType<typeof house>
  q: ReturnType<typeof support>
  /** Stable keys `living.<world>.<id>` of everything seen once. */
  flags: string[]
  /** Repeat visits per stable key. */
  seen: Record<string, number>
  /** Eligible visits of the rare circle moments. */
  rare: Record<string, number>
  /** Scenes watched to their end. */
  scenes: string[]
  /** Written observations in the journal. */
  cards: string[]
  marks: Mark[]
  last: Last | null
  /** Deaths of guardians by id, and the guardian that won most recently. */
  losses: Record<string, number>
  victor: string
  /** The two species that fell most recently. */
  felled: string[]
  /** How often each quiet habit was seen. */
  habits: Record<string, number>
  greet: number
  heard: string
  res: Record<string, Resident>
  mementos: string[]
  /** Transactions that must never happen twice. */
  tx: string[]
  /** Room-local samples of the last clean way through a garden floor. */
  path: number[]
  /** Last movement of the previous descent. */
  prior: number[]
  /** Room that was cleared since the last Station visit. */
  fresh: boolean
  /** Goals that wait for a platform. */
  queue: string[]
  /** Newest finds with their place. */
  finds: { id: string; at: string; n: number }[]
  /** Heat bins that were folded together, one total per circle. */
  cold: Record<string, number>
  /** Name and ending of the previous cycle, kept for First Names. */
  cycle: { name: string; ending: string } | null
  /** Bosses whose first victory pose was shown. */
  bows: string[]
}

export interface Mind {
  as: 'hesitate' | 'flee' | 'yield' | 'feint' | 'leave' | 'relocate' | 'protect' | 'investigate' | 'sleep' | 'counter' | 'duel' | 'neutral'
  t: number
  n: number
  x: number
  y: number
  /** Attack that a raised guard answers. */
  k: string
} // prettier-ignore

export interface Scene {
  id: string
  st: ReturnType<typeof stage>
  /** A replay from the museum gives nothing. */
  rehearse: boolean
  /** Places touched, one bit each. */
  bits: number
  n: number
  t: number
  /** Current choice or lamp. */
  on: boolean
}

/** Live state of one descent. Everything here starts empty and is dropped with the run. */
export interface Live {
  v: 1
  run: Session
  travel: ReturnType<typeof create>['travel']
  pose: string
  /** Horizontal speed above the ordinary limit that a move granted. It only ever falls. */
  carry: number
  /** Consecutive ticks on a support. */
  gt: number
  /** Depth of the present fall. */
  drop: number
  dropY: number
  /** Last ring per bell and the ring that already gave its skip. */
  rings: Record<string, number>
  skip: string
  skipAt: number
  skim: { y: number; air: number } | null
  surf: { x0: number; y0: number; x1: number; y1: number } | null
  /** Kind of the last link and whether the next one waits to be counted. */
  link: string
  due: boolean
  g: 1 | -1
  flipAt: number
  /** Ordinal and template that were handled as an arrival. */
  at: number
  tid: string
  /** Ticks since the arrival and the counters of the present room. */
  t: number
  still: number
  away: number
  bare: number
  back: number
  wait: number
  shelf: number
  quiet: number
  tell: string
  rare: string
  show: { id: string; t: number; n: number } | null
  /** Encounters that were already tried in this room visit. */
  tried: string[]
  offer: string
  scene: Scene | null
  minds: Record<string, Mind>
  /** Recent hits from above and repeated openers per enemy. */
  above: Record<string, number[]>
  opener: { key: string; n: number }
  noise: { x: number; y: number; t: number; r: number } | null
  dueled: string[]
  hpWas: number
  wonHp: number
  killer: string
  /** Owners of returned shots. */
  owns: Record<string, string>
  circleAt: number
  circle: string
  loops: number
  seat: { key: string; x: number } | null
  /** Active Station time. */
  hub: number
  talk: string
  /** Ticks of the visiting train. */
  train: number
  targets: number[]
  weight: { pulls: number; t: number; x: number; hit: boolean; hook: string } | null
  replay: string[]
  hush: number
  pulled: boolean
  fed: boolean
  leis: number
  /** Door that opens when this tick ends. */
  door: '' | 'leave' | 'onward'
}
