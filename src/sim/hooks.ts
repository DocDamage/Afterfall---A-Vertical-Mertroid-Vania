import type { AfCommand } from '../afterfall/commands.ts'
import type { Content } from '../content/load.ts'
import type { Result } from '../meta/commands.ts'
import type { Begin } from '../meta/profile.ts'
import type { InputFrame } from '../input/frame.ts'
import type { Move } from '../content/schema.ts'
import type { RoomRef } from '../world/route.ts'
import type { Contact } from './combat.ts'
import type { S, Sup } from './kit.ts'
import type { Intent } from './player.ts'
import type { Stats } from './stats.ts'
import type { Atk, Foe, GameState, Player, Run } from './types.ts'

export interface Ask { i: number; kind: string; x: number; y: number; p?: string | number } // prettier-ignore

/**
 * Everything an expansion may add to the fixed tick. The base simulation never imports an expansion. Content that was
 * loaded without one has no hooks, so classic play keeps its exact traces.
 */
export interface Hooks {
  /** Extra input edges that are kept through hit stop. */
  edge: number
  interlude?(S: S): boolean
  weaponDamage?(R: Run, weapon: string, base: number): number
  directDamage?(S: S, f: Foe | null, dmg: number): { damage: number; landed?(): void } | undefined
  slain?(S: S, f: Foe): void
  /** Rooms of an expanded route. Returns undefined when the base route applies. */
  ref(seed: number, route: string[], ord: number): RoomRef | null | undefined
  stats(st: Stats, G: GameState): void
  /** Adjusts walls, pull and supports after the base working set is built. */
  refresh(S: S): void
  supports(S: S, out: Sup[]): void
  ceiling(S: S): number | undefined
  begin(G: GameState, R: Run, o: Begin): void
  early(S: S): void
  foes(S: S, list: Contact[], step: () => void, boss: () => void): void
  shots(S: S, list: Contact[], step: () => void): void
  prompt(S: S, base: () => Ask | null): Ask | null
  /** Returns true when the expansion moved the courier itself. */
  control(S: S, I: Intent): boolean
  strike(S: S, I: Intent): boolean
  /** The jump in the air. Returns true when this press has been used. */
  leap?(S: S): boolean
  swing(S: S, a: Atk, m: Move): boolean
  /** Adjusts a strike volume in place of the base shape. */
  reach(S: S, m: Move): number
  /** Whether an ordinary enemy turns this strike away. Only an expansion with its own guards has it. */
  blocks?(S: S, f: Foe, m: Move): boolean
  /** Fixed place in a guardian's pattern order, or undefined for the ordinary one. */
  turn?(S: S): number | undefined
  struck(S: S, f: Foe | 'boss', m: Move, first: boolean): void
  bounced(S: S): void
  hookable(S: S, ord: number, i: number): boolean
  extraHooks(S: S): { id: string; x: number; y: number }[]
  springs(S: S): { x: number; y: number; use: () => void }[]
  mid(S: S, list: Contact[]): void
  /** Returns true when it answered every contact of this tick. */
  defend(S: S, list: Contact[]): boolean
  wound(S: S, c: Contact, dmg: number): number
  hurt(S: S, c: Contact, dmg: number): void
  /** Returns true when a death was turned into something else. */
  death(S: S): boolean
  harm(S: S, dmg: number, x: number, y: number): boolean | undefined
  /** Runs before a room may change, so events of the outgoing room are counted there. */
  flush(S: S): void
  transit(S: S): boolean
  entered(S: S, first: boolean): void
  late(S: S): void
  spawned(S: S, f: Foe): void
  /** Returns true when the original consequences must not follow. */
  defeated(S: S, id: string): boolean
  /** Starts an own guardian in a boss room. Returns false for the original ones. */
  arena(S: S): boolean
  camera(S: S): number | undefined
  soul(S: S, n: number): number
  squad(S: S, kind: string, seq: number): string
  donor(S: S, world: string): string
  rang(S: S, key: string): void
  command(G: GameState, cmd: AfCommand, C: Content): Result
  /** A reason that blocks an original command, or an empty string. */
  refuse(G: GameState, type: string): string
  echoless(G: GameState): boolean
  /** First room of a descent when it is not the one that was asked for. */
  first?(R: Run): number | undefined
  /** Where a Sanctuary leads when it is not the next room. */
  onward?(S: S): number | undefined
  /** Start that a finished descent offers next. */
  retry?(G: GameState): number | undefined
  /** After a guardian fight was put back to its checkpoint. */
  retried?(S: S): void
  ended(G: GameState, how: 'settle' | 'retire' | 'finish'): void
}
export type { InputFrame, Player }
