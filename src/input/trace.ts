import type { Content } from '../content/load.ts'
import { heavier, tempered } from '../content/feel.ts'
import { digest } from '../content/hash.ts'
import { applyCommand, type Command } from '../meta/commands.ts'
import { newProfile, startRun } from '../meta/profile.ts'
import { step } from '../sim/step.ts'
import type { GameEvent, GameState, Profile } from '../sim/types.ts'
import { frameFrom, type InputFrame } from './frame.ts'

/** One entry is either [held mask, ticks], [held mask, ticks, x, y] for analog input, or a menu command. */
export type Item = [number, number] | [number, number, number, number] | Command
export interface Trace {
  /** 1 is a recording of the original game. 2 needs the expansion and always carries its starting state. */
  v: 1 | 2
  /** Rule set of the expansion, for version 2. */
  rules?: number
  rev: string
  /** Present since blows have weight and there is a second jump. Recordings without it keep the older feel. */
  feel?: 1 | 2
  seed: number
  mode: 'campaign' | 'quantum'
  start: number
  /** Omitted for a new save with starter equipment. */
  profile?: Profile
  /** Complete starting state for a recording that begins inside a resumed descent. */
  state?: GameState
  items: Item[]
  ticks: number
  digest: string
}

/** Content that a recording was made with. A different revision is refused, never approximated. */
export function contentOf(
  lib: {
    plain: Content
    full: Content | null
    living?: Content | null
    unbound?: Content | null
    abyss?: Content | null
  },
  t: Pick<Trace, 'v' | 'rev' | 'state' | 'feel'>,
): Content {
  const C =
    t.v === 1 ? lib.plain : ([lib.living, lib.unbound, lib.abyss].find((c) => c?.revision === t.rev) ?? lib.full)
  if (!C) throw new Error('This recording needs the expansion.')
  if (t.v === 2 && !t.state) throw new Error('This recording has no starting state.')
  if (C.revision !== t.rev) throw new Error('This recording belongs to another game version.')
  return t.feel === 2 ? tempered(C) : t.feel ? heavier(C) : C
}

/** Stable identity of everything that must survive a replay. */
export const stateDigest = (G: GameState) => digest(G)

export function openTrace(C: Content, t: Pick<Trace, 'seed' | 'mode' | 'start' | 'profile' | 'state'>): GameState {
  if (t.state) return JSON.parse(JSON.stringify(t.state)) as GameState
  const G: GameState = {
    profile: t.profile ? (JSON.parse(JSON.stringify(t.profile)) as Profile) : newProfile(),
    run: null,
  }
  startRun(C, G, { id: 'trace', seed: t.seed, mode: t.mode, start: t.start })
  return G
}

/** Feeds a trace through the real reducer. `each` may stop playback by returning true. */
export function play(C: Content, t: Trace, each?: (G: GameState, ev: GameEvent[]) => boolean | void): GameState {
  const G = openTrace(C, t)
  let prior = 0
  for (const it of t.items) {
    if (Array.isArray(it)) {
      const [m, n, x, y] = it
      for (let i = 0; i < n; i++) {
        if (!G.run) return G
        const ev = step(G, frameFrom(G.run.tick + 1, m, prior, x, y), C)
        prior = m
        if (each?.(G, ev)) return G
      }
    } else {
      const r = applyCommand(G, it, C)
      if (!r.ok) throw new Error(`Replay command ${it.type} refused: ${r.why}`)
      if (each?.(G, r.events)) return G
    }
  }
  return G
}

/** Gives a stored row of inputs back one step at a time, beside live controls or in their place. */
export class Player {
  private i = 0
  private n = 0
  private prior = 0
  private readonly items: readonly Item[]
  constructor(items: readonly Item[]) {
    this.items = items
  }
  /** Menu choices that stand before the next input. They take no time, so all of them are given at once. */
  choices(): Command[] {
    const out: Command[] = []
    for (let it = this.items[this.i]; it && !Array.isArray(it); it = this.items[++this.i]) out.push(it)
    return out
  }
  /** The next input, or null at the end. */
  next(tick: number): InputFrame | null {
    const it = this.items[this.i]
    if (!Array.isArray(it)) return null
    const [held, n, x, y] = it
    const f = frameFrom(tick, held, this.prior, x, y)
    this.prior = held
    if (++this.n >= n) {
      this.n = 0
      this.i++
    }
    return f
  }
}

/** Collects live input into the same format, joining equal frames. */
export class Recorder {
  items: Item[] = []
  ticks = 0
  add(m: number, x: number, y: number) {
    this.ticks++
    const last = this.items[this.items.length - 1]
    const plain = x === (m & 2 ? 127 : 0) - (m & 1 ? 127 : 0) && y === (m & 4 ? 127 : 0) - (m & 8 ? 127 : 0)
    if (Array.isArray(last) && last[0] === m && (plain ? last.length === 2 : last[2] === x && last[3] === y)) last[1]++
    else this.items.push(plain ? [m, 1] : [m, 1, x, y])
  }
  command(c: Command) {
    this.items.push(c)
  }
}
