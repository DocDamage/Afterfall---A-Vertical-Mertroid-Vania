import { BIT, CONTROLS, frameFrom, maskOf, type Action, type Control, type InputFrame } from './frame.ts'

/** Two keyboard codes, then two gamepad controls. A chord joins codes with a plus sign, held parts first. */
export type Bind = [string, string, string, string]
export type Table<K extends string> = Record<K, Bind>
export const PAD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Start', 'LS', 'RS', 'DUp', 'DDown', 'DLeft', 'DRight'] as const // prettier-ignore

export interface PadLike { axes: readonly number[]; buttons: readonly { pressed: boolean; value: number }[]; index: number; connected: boolean } // prettier-ignore

/** Pause, map, loadout and photo belong to the interface and never reach the simulation. */
const PLAY = ~(BIT.pause | BIT.map | BIT.loadout | BIT.photo)
/** Ticks between two strikes while hold-to-repeat is on. */
const REPEAT = 24

/** Radial dead zone rescaled so full tilt still reaches one. */
export function stick(x: number, y: number, dead = 0.2): [number, number] {
  const r = Math.hypot(x, y)
  if (r <= dead) return [0, 0]
  const k = Math.min(1, (r - dead) / (1 - dead)) / r
  return [x * k, y * k]
}

/** Latches raw device edges between ticks and turns them into frames. */
export class Sampler {
  binds: Table<Control>
  private keys = new Set<string>()
  private pads = new Set<string>()
  /** Controls that finished a chord. They stay part of it until they are let go, whatever happens to the first half. */
  private taken = new Map<string, number>()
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
  dead = 0.2
  flipX = false
  flipY = false
  /** Holding Slash keeps striking. */
  repeat = false
  private rep = 0
  device: 'key' | 'pad' = 'key'
  constructor(binds: Table<Control>) {
    this.binds = binds
  }
  private maskOf(code: string, slots: number[]): number {
    let m = 0
    let long = 0
    // The longest finished chord wins over the plain use of its last part.
    for (const a of CONTROLS)
      for (const s of slots) {
        const parts = (this.binds[a][s] ?? '').split('+')
        if (parts[parts.length - 1] !== code || !parts.slice(0, -1).every((p) => this.on(p))) continue
        if (parts.length > long) m = 0
        if (parts.length < long) continue
        long = parts.length
        m |= maskOf(a)
      }
    return m
  }
  private on(code: string) {
    return this.keys.has(code) || this.pads.has(code)
  }
  /** Actions of a controller button that just went down. A finished chord hides the plain use of its last part. */
  means(code: string): number {
    return this.maskOf(code, [2, 3])
  }
  keyDown(code: string, repeat = false): number {
    if (repeat || this.keys.has(code)) return 0
    this.keys.add(code)
    this.device = 'key'
    const m = this.maskOf(code, [0, 1])
    this.taken.set(code, m)
    this.latch |= m
    // Let go and pressed again before the next tick is a fresh press, although no tick saw the release.
    this.stale &= ~m
    return m
  }
  keyUp(code: string) {
    this.keys.delete(code)
    this.taken.delete(code)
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
      // A diagonal or a rolled stick must never turn a backstep into an inventory action.
      const rx = Math.abs(p.axes[2] ?? 0),
        ry = p.axes[3] ?? 0
      const active = this.pads.has('RSide') ? 'RSide' : this.pads.has('RDown') ? 'RDown' : ''
      if (active) {
        if (Math.hypot(rx, ry) > 0.34) now.add(active)
      } else {
        const flick = rx >= 0.8 && Math.abs(ry) < 0.48 ? 'RSide' : ry >= 0.8 && rx < 0.45 ? 'RDown' : ''
        if (flick) {
          now.add(flick)
          down.push(flick)
        }
      }
      ;[this.ax, this.ay] = stick(p.axes[0] ?? 0, -(p.axes[1] ?? 0), this.dead)
      if (this.flipX) this.ax = -this.ax
      if (this.flipY) this.ay = -this.ay
      if (down.length || Math.hypot(this.ax, this.ay) > 0.3) this.device = 'pad'
    } else this.ax = this.ay = 0
    for (const c of this.pads) if (!now.has(c)) this.taken.delete(c)
    this.pads = now
    for (const d of down) {
      const m = this.maskOf(d, [2, 3])
      this.taken.set(d, m)
      this.latch |= m
      this.stale &= ~m
    }
    return down
  }
  /** True for a control that opens chords of other actions. */
  leads(code: string): boolean {
    return CONTROLS.some((a) => this.binds[a].some((b) => b.includes('+') && b.split('+').slice(0, -1).includes(code)))
  }
  /** True while one physical control is down. */
  isDown(code: string): boolean {
    return this.on(code)
  }
  /** True while a key for this action is down. */
  holds(a: Action): boolean {
    const b = this.binds[a]
    return this.keys.has(b[0]) || this.keys.has(b[1])
  }
  private down(): number {
    let m = 0
    // A held technique must never turn into an art or a slash as modifiers are released.
    for (const [code, mask] of this.taken) {
      if (this.on(code)) m |= mask
      else this.taken.delete(code)
    }
    for (const a of CONTROLS)
      if (this.binds[a].some((b) => b && !b.includes('+') && !this.taken.has(b) && this.on(b))) m |= maskOf(a)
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
    if (this.repeat && held & this.prior & BIT.strike) {
      if (++this.rep >= REPEAT) {
        this.rep = 0
        held &= ~BIT.strike
      }
    } else this.rep = 0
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
  /** Ignores these controls until they are pressed again. A menu key that was just used must not act in the room. */
  spare(codes: readonly string[]) {
    for (const c of codes) {
      const m = c ? this.maskOf(c, [0, 1, 2, 3]) : 0
      this.stale |= m
      this.latch &= ~m
    }
  }
  clear() {
    this.keys.clear()
    this.pads.clear()
    this.taken.clear()
    this.ax = this.ay = 0
    this.stale = 0
    this.latch = 0
    this.glideOn = false
  }
}
