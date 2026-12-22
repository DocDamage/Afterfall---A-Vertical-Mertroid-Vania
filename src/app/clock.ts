/** Fixed 120 Hz scheduler. Display time only decides how many whole ticks run. */
export const TICK = 1000 / 120
export const MAX_TICKS = 12
export const STALL = 250

export class Clock {
  acc = 0
  last = -1
  /** 100, 85 or 70 percent of real time. */
  rate = 100
  /** Returns ticks due now, or −1 when the gap is long enough that play should pause. */
  advance(now: number): number {
    if (this.last < 0) {
      this.last = now
      return 0
    }
    const dt = now - this.last
    this.last = now
    if (dt > STALL) {
      this.acc = 0
      return -1
    }
    this.acc += Math.max(0, dt) * (this.rate / 100)
    let n = Math.floor(this.acc / TICK + 1e-9)
    if (n > MAX_TICKS) {
      // Overload slows the world instead of skipping rules.
      n = MAX_TICKS
      this.acc = 0
      return n
    }
    this.acc -= n * TICK
    if (this.acc < 0) this.acc = 0
    return n
  }
  get alpha() {
    return Math.min(1, this.acc / TICK)
  }
  /** Passes time without owing ticks, while something other than play is waiting. */
  skip(now: number) {
    this.last = now
  }
  reset() {
    this.acc = 0
    this.last = -1
  }
}
