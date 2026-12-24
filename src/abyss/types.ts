import type { Foe } from '../sim/types.ts'
import type { World } from './kit.ts'

/** Durable part: what every descent through the shaft leaves behind. */
export interface Chart {
  memory?: import('./sin.ts').Memory
  atlas?: import('./road/state.ts').Atlas
  v: 1
  /** New campaigns take the shaft. Off keeps the older route. */
  on: boolean
  /** Deepest opened seal of each circle, or −1. */
  seals: number[]
  /** Relics of the angel that were seen and remembered. */
  seen: number[]
  kept: number[]
  /** Set pieces that were answered, rare signs that were met, glyph locks and secret chapels. */
  solved: number[]
  omens: number[]
  locks: number[]
  chapels: number[]
  /** Last words of the living prisoner. */
  ends: string[]
  opened: number
  shown: string[]
}

/** Live part of one descent. */
export interface Dive {
  sin?: import('./sin.ts').Sin
  v: 1
  s: World
  /** A swing is out. Its first active tick is the blow that the shaft hears. */
  live: boolean
  /** Fall speed of the last airborne tick. */
  fall: number
  /** Creatures of the main plane while the courier walks another one. */
  away: Foe[]
  /** Pool the courier left with the last jump. */
  wet: string
  /** Row of the chapel whose door was used, or −1. */
  door: number
  /** Limit on the running speed, as a share of the ordinary one. */
  drag: number
  /** Row on which the courier entered this descent. */
  from: number
}
