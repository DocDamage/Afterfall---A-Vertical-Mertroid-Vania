import { ACTIONS, BIT, frameFrom, type Action, type InputFrame } from './frame.ts'

export type Bind = [string, string, string]
export type Table<K extends string> = Record<K, Bind>
export const PAD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Start', 'LS', 'RS', 'DUp', 'DDown', 'DLeft', 'DRight'] as const // prettier-ignore

export interface PadLike { axes: readonly number[]; buttons: readonly { pressed: boolean; value: number }[]; index: number; connected: boolean } // prettier-ignore

/** Pause, map and loadout belong to the interface and never reach the simulation. */
const PLAY = ~(BIT.pause | BIT.map | BIT.loadout)

/** Radial dead zone rescaled so full tilt still reaches one. */
export function stick(x: number, y: number, dead = 0.2): [number, number] {
  const r = Math.hypot(x, y)
  if (r <= dead) return [0, 0]
  const k = Math.min(1, (r - dead) / (1 - dead)) / r
  return [x * k, y * k]
}

/** Latches raw device edges between ticks and turns them into frames. */
export class Sampler {
  binds: Table<Action>
  private keys = new Set<string>()
  private pads = new Set<string>()
  /** Actions pressed since the last tick, kept until a frame reports them. */
  private latch = 0
  private prior = 0
  /** Actions that must be released before they count again. */
  private stale = 0
  ax = 0
  ay = 0
  /** Glide toggle keeps jump held after a second press in the air. */
  glideToggle = false
  glideOn = false
  device: 'key' | 'pad' = 'key'
  constructor(binds: Table<Action>) {
    this.binds = binds
  }
  private maskOf(code: string, slots: number[]): number {
    let m = 0
    for (const a of ACTIONS) for (const s of slots) if (this.binds[a][s] === code) m |= BIT[a]
    return m
  }
  keyDown(code: string, repeat = false): number {
    if (repeat || this.keys.has(code)) return 0
    this.keys.add(code)
    this.device = 'key'
    const m = this.maskOf(code, [0, 1])
    this.latch |= m
    return m
  }
  keyUp(code: string) {
    this.keys.delete(code)
  }
  /** Reads one pad snapshot. Returns the controls that went down. */
  pad(p: PadLike | null): string[] {
    const now = new Set<string>()
    const down: string[] = []
    if (p) {
      PAD.forEach((name, i) => {
        const b = p.buttons[i]
        if (!b) return
        const was = this.pads.has(name)
        const on = name === 'LT' || name === 'RT' ? (was ? b.value >= 0.4 : b.value >= 0.55) : b.pressed
        if (on) now.add(name)
        if (on && !was) down.push(name)
      })
      ;[this.ax, this.ay] = stick(p.axes[0] ?? 0, -(p.axes[1] ?? 0))
      if (down.length || Math.hypot(this.ax, this.ay) > 0.3) this.device = 'pad'
    } else this.ax = this.ay = 0
    this.pads = now
    for (const d of down) this.latch |= this.maskOf(d, [2])
    return down
  }
  /** True while a key for this action is down. */
  holds(a: Action): boolean {
    const b = this.binds[a]
    return this.keys.has(b[0]) || this.keys.has(b[1])
  }
  private down(): number {
    let m = 0
    for (const a of ACTIONS) {
      const b = this.binds[a]
      if ((b[0] && this.keys.has(b[0])) || (b[1] && this.keys.has(b[1])) || (b[2] && this.pads.has(b[2]))) m |= BIT[a]
    }
    if (this.ax < -0.45) m |= BIT.left
    if (this.ax > 0.45) m |= BIT.right
    if (this.ay > 0.45) m |= BIT.up
    if (this.ay < -0.45) m |= BIT.down
    return m
  }
  /** Produces exactly one frame. A press reports one edge no matter how many ticks follow. */
  sample(tick: number, airborne = false): InputFrame {
    const down = this.down()
    this.stale &= down
    let held = (down | this.latch) & ~this.stale
    // A quick release and press inside one tick needs a released tick between two edges.
    const again = this.latch & this.prior & held
    if (again) {
      held &= ~again
      this.latch = again
    } else this.latch = 0
    if (this.glideToggle) {
      const edge = held & ~this.prior & BIT.jump
      if (!airborne) this.glideOn = false
      else if (edge) this.glideOn = !this.glideOn
      if (this.glideOn && airborne) held |= BIT.jump
    }
    let x = Math.round(this.ax * 127)
    let y = Math.round(this.ay * 127)
    const kx = (held & BIT.right ? 1 : 0) - (held & BIT.left ? 1 : 0)
    const ky = (held & BIT.up ? 1 : 0) - (held & BIT.down ? 1 : 0)
    if (!x || Math.abs(x) < 57) x = kx * 127 || x
    if (!y || Math.abs(y) < 57) y = ky * 127 || y
    const f = frameFrom(tick, held & PLAY, this.prior & PLAY, x, y)
    this.prior = held
    return f
  }
  /**
   * Drops everything held, for pause, focus loss and device loss. The last reported frame is kept, so the next one
   * carries the releases and a replay sees the same edges. A new recording starts with nothing held.
   */
  flush(fresh = false) {
    this.stale = this.down()
    this.latch = 0
    if (fresh) this.prior = 0
    this.glideOn = false
  }
  clear() {
    this.keys.clear()
    this.pads.clear()
    this.ax = this.ay = 0
    this.stale = 0
    this.latch = 0
    this.glideOn = false
  }
}
