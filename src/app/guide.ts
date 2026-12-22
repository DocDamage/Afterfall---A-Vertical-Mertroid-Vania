import type { Atk } from '../sim/types.ts'

/** Ticks without a new attack after which a route starts over. The combo counter forgets after the same time. */
const PATIENCE = 180
/** Follows one practice route: which of its attacks were made in a row. It only watches and never changes play. */
export class Guide {
  readonly name: string
  readonly steps: readonly string[]
  /** Steps made in a row. */
  at = 0
  /** Finished rounds. */
  done = 0
  private last: Atk | null = null
  private idle = 0
  constructor(name: string, steps: readonly string[]) {
    this.name = name
    this.steps = steps
  }
  /** Reports true at the moment the last step begins. */
  see(atk: Atk | null): boolean {
    if (!atk || atk === this.last) {
      if (!atk && ++this.idle > PATIENCE) this.at = 0
      return false
    }
    this.last = atk
    this.idle = 0
    if (this.at >= this.steps.length) this.at = 0
    this.at = this.steps[this.at] === atk.key ? this.at + 1 : +(this.steps[0] === atk.key)
    if (this.at < this.steps.length) return false
    this.done++
    return true
  }
}
