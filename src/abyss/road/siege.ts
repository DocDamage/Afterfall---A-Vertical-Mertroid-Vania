import { BIT, type InputFrame } from '../../input/frame.ts'
export type Fight = 'bridge' | 'gun' | 'bell'
type Enemy = {
  kind: 'twisted' | 'damned' | 'head' | 'burning'
  x: number
  y: number
  hp: number
  wind: number
  hurt: number
}
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(x, b))
export const fallTicks = 96
export const spearCycle = 210

/** Short encounters at the three points where control of the body matters.
 * Same input frames and 120 Hz step as the shaft. A loss retries this encounter. */
export class Siege {
  tick = 0
  x = 240
  y = 0
  vy = 0
  face = 1
  ember = false
  hp = 6
  hurt = 0
  swing = 0
  guard = 0
  dash = 0
  stage = 0
  charge = 0
  latch = 0
  floor = 0
  pull = 0
  startX = 0
  target = 0
  enemies: Enemy[] = []
  // A dying body no longer has collision, AI or a health bar.
  fallen: { kind: Enemy['kind']; x: number; y: number; face: number; tick: number }[] = []
  bolts: { x: number; y: number; v: number }[] = []
  phase = 0
  effect = 0
  signal = ''
  done = false
  aided = 0
  readonly kind: Fight
  readonly allies: number
  moving = false
  constructor(kind: Fight, allies = 0) {
    this.kind = kind
    this.allies = allies
    if (kind === 'bell') return
    this.ember = kind === 'gun'
    const add = (kind: Enemy['kind'], x: number, y = 0) =>
      this.enemies.push({ kind, x, y, hp: y ? 2 : 3, wind: 120, hurt: 0 })
    if (kind === 'bridge') {
      add('twisted', 812)
      add('head', 1360, 62)
    } else {
      add('damned', 720)
      add('burning', 1260, 68)
      add('twisted', 1440)
    }
  }
  get upper() {
    return (this.stage % 2 === 0 ? 1190 : 420) + Math.sin(this.tick / 85) * 105
  }
  get ring() {
    return this.stage % 2 === 0 ? 480 : 1120
  }
  get ready() {
    return this.kind === 'bell' && this.stage === 3
  }
  get cannon() {
    return this.stage === 0 ? 480 : 1260
  }
  private hit() {
    if (this.hurt || this.dash > 16) return
    this.hurt = 112
    this.hp--
    this.signal = 'hurt'
  }
  swap() {
    if (this.hp <= 0 || this.done) return
    this.ember = !this.ember
    this.signal = 'switch'
    this.effect = 32
    if (this.ready) this.done = true
    if (this.kind === 'bridge') this.stage = 1
  }
  step(f: InputFrame) {
    if (this.hp <= 0 || this.done) return
    this.tick++
    this.signal = ''
    // Sharing the trigger with the swap modifier can turn Square into art,
    // L2 into overdrive or R1 into ability. Keep the base actions here.
    let held = f.held | f.pressed
    if (held & BIT.art) held |= BIT.strike
    if (held & BIT.overdrive) held |= BIT.parry
    if (this.hurt) this.hurt--
    if (this.effect) this.effect--
    if ((this.kind === 'bridge' && !this.stage) || this.ready) return
    const axis = f.x / 127 || (held & BIT.leisure ? 1 : held & BIT.flood ? -1 : 0)
    this.moving = !!axis
    if (this.dash) this.dash--
    if (this.swing) this.swing--
    if (this.guard) this.guard--
    if (axis) this.face = Math.sign(axis)
    if (f.pressed & (BIT.dash | BIT.stride) && !this.dash) this.dash = 40
    if (f.pressed & BIT.jump && this.y === 0) this.vy = 7.6
    if (held & BIT.parry && !this.guard) this.guard = 55
    if (held & (BIT.strike | BIT.heavy) && !this.swing) {
      this.swing = 42
      this.signal = 'strike'
    }
    this.x = clamp(this.x + axis * 3.75 + (this.dash > 16 ? this.face * 7 : 0), 68, 1532)
    this.y = Math.max(0, this.y + this.vy)
    this.vy = this.y > 0 ? this.vy - 0.18 : 0
    if (this.kind === 'bell') {
      this.climb(f)
      return
    }
    const strike = this.swing === 37
    for (const e of this.enemies) {
      const d = this.x - e.x
      if (e.hurt) e.hurt--
      if (strike && Math.abs(d) < (this.ember ? 244 : 200) && Math.abs(e.y - this.y) < 142) {
        e.hp--
        e.hurt = 20
        e.x = clamp(e.x - Math.sign(d) * 40, 90, 1510)
        this.signal = 'hit'
      }
      if (e.hurt || e.hp <= 0) continue
      const flying = e.kind === 'head' || e.kind === 'burning'
      if (flying) e.y = 75 + 24 * Math.sin(this.tick / 41)
      if (Math.abs(d) > (flying ? 460 : 90) && e.wind > 55) e.x += Math.sign(d) * (flying ? 1.3 : 1.7)
      else if (--e.wind <= 0) {
        if (flying) this.bolts.push({ x: e.x, y: e.y, v: Math.sign(d || 1) * 4.1 })
        else if (Math.abs(d) < 138 && this.y < 92) {
          if (this.guard > 18) {
            e.hp--
            e.hurt = 60
            this.signal = 'hit'
          } else this.hit()
        }
        e.wind = flying ? 215 : 152
      }
    }
    this.fallen = this.fallen.filter((e) => this.tick - e.tick < fallTicks)
    for (const e of this.enemies)
      if (e.hp <= 0) this.fallen.push({ kind: e.kind, x: e.x, y: e.y, face: this.x < e.x ? -1 : 1, tick: this.tick })
    this.enemies = this.enemies.filter((e) => e.hp > 0)
    this.bolts = this.bolts.filter((b) => {
      b.x += b.v
      if (Math.abs(this.x - b.x) < 48 && b.y >= this.y && b.y < this.y + 132) {
        if (this.guard <= 18) this.hit()
        else this.signal = 'hit'
        return false
      }
      return b.x > 0 && b.x < 1600
    })
    if (this.kind === 'bridge') {
      if (!this.enemies.length && !this.fallen.length && this.x > 1380) this.done = true
    } else if (this.stage === 2) {
      if (++this.charge > 120) this.done = true
    } else if (
      Math.abs(this.x - this.cannon) < 155 &&
      this.ember === (this.stage === 0) &&
      (this.stage === 0 || !this.enemies.length) &&
      held & (BIT.interact | BIT.strike | BIT.heavy)
    ) {
      if (++this.charge >= 72) {
        this.charge = 0
        this.effect = 55
        this.stage++
        this.signal = 'hit'
      }
    }
  }
  private climb(f: InputFrame) {
    if (this.pull) {
      const p = 1 - --this.pull / 85
      this.x = this.startX + (this.upper - this.startX) * p
      this.y = 330 * p + 160 * Math.sin(Math.PI * p)
      if (!this.pull) {
        this.floor += 330
        this.stage++
        this.latch = this.phase = this.y = this.vy = 0
        this.signal = 'hit'
      }
      return
    }
    if (this.latch === 2) {
      if (f.pressed & (BIT.hook | BIT.ability)) {
        this.pull = 85
        this.startX = this.x
        this.signal = 'switch'
      }
      return
    }
    if (this.hp < 6 && this.allies && this.tick % 240 === 0 && this.aided < this.allies) {
      this.aided++
      this.hp = Math.min(6, this.hp + 1)
      this.effect = 45
    }
    if (this.ember && this.latch === 0 && this.swing === 37 && Math.abs(this.x - this.ring) < 212) {
      this.latch = 1
      this.phase = 0
      this.signal = 'hit'
    }
    if (++this.phase === spearCycle - 65) this.target = this.x
    if (this.phase >= spearCycle) {
      this.phase = 0
      if (Math.abs(this.x - this.target) < 105) {
        if (!this.ember && (this.guard > 18 || f.held & (BIT.parry | BIT.overdrive))) {
          if (this.latch === 1) this.latch = 2
          this.signal = 'hit'
          this.effect = 40
        } else if (this.y < 120) this.hit()
      }
    }
  }
}
