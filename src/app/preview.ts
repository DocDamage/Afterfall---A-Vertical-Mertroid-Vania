import type { Content } from '../content/load.ts'
import { frameFrom } from '../input/frame.ts'
import { step } from '../sim/step.ts'
import type { GameState } from '../sim/types.ts'
import type { View } from '../view/scene.ts'

export type Seg = [number, number]
/** Plays a stored performance on a state of its own. It never touches the player's game and gives nothing. */
export class Preview {
  readonly name: string
  readonly steps: string[]
  readonly weapon: string
  rate = 1
  running = true
  /** Held controls of the last ticks, newest last. */
  readonly past: number[] = []
  G: GameState
  private readonly C: Content
  private readonly first: string
  private readonly items: Seg[]
  private readonly view: View
  private i = 0
  private n = 0
  private prior = 0
  private owed = 0
  private rest = 0
  constructor(view: View, C: Content, o: { name: string; weapon: string; steps: string[]; G: GameState; items: Seg[] }) {
    this.view = view
    this.C = C
    this.name = o.name
    this.steps = o.steps
    this.weapon = o.weapon
    this.G = o.G
    this.first = JSON.stringify(o.G)
    this.items = o.items
  } // prettier-ignore
  restart() {
    this.G = JSON.parse(this.first) as GameState
    this.i = this.n = this.prior = this.owed = this.rest = 0
    this.past.length = 0
    this.running = true
  }
  get done() {
    return this.i >= this.items.length
  }
  tick(): boolean {
    const it = this.items[this.i]
    if (!it || !this.G.run || this.G.run.over) return false
    const ev = step(this.G, frameFrom(this.G.run.tick + 1, it[0], this.prior), this.C)
    this.prior = it[0]
    this.past.push(it[0])
    if (this.past.length > 120) this.past.shift()
    if (ev.length) this.view.react(ev, this.G)
    if (++this.n >= it[1]) {
      this.n = 0
      this.i++
    }
    return true
  }
  nudge() {
    // A step after the last one is the first one again.
    if (this.done) this.restart()
    this.running = false
    this.tick()
  }
  frame(dt: number) {
    if (this.running) {
      this.owed += Math.min(dt, 0.1) * 120 * this.rate
      while (this.owed >= 1) {
        this.owed--
        if (!this.tick()) this.rest += 1 / 120
      }
      // One breath after the last strike, then again from the start.
      if (this.rest > 1.2) this.restart()
    }
    this.view.render(this.G, 1, dt, true)
  }
}
