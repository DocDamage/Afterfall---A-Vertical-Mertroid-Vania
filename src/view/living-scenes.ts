import { hiddenId } from '../afterfall/bosses.ts'
import { D as AF } from '../afterfall/kit/rules.ts'
import { FLOOR, LOFT } from '../afterfall/station.ts'
import { approachId, doorX, LANE } from '../living/bosses.ts'
import { actorAt } from '../living/hub.ts'
import { lightning, plate, type Spot } from '../living/places.ts'
import { PLINTHS, spaceId } from '../living/rooms.ts'
import { envelope, FIGURES, GATE, plants, SCARVES } from '../living/scene.ts'
import type { Life, Live } from '../living/types.ts'
import { HY, type S } from '../sim/kit.ts'
import type { Geo } from '../world/geo.ts'
import { courierPose } from './anim.ts'
import { sprite } from './atlas.ts'
import { AMBER, clamp, CORAL, CYAN, INK, IVORY, lerp, rnd, type LivingView } from './living.ts'

type Here = Spot & { id: string }
/** Seventeen points of a standing figure, from the head to the feet. */
const STARS = [[0, 1.9], [-0.18, 1.72], [0.18, 1.72], [0, 1.5], [-0.42, 1.35], [0.42, 1.35], [-0.6, 0.98], [0.62, 1.02], [-0.7, 0.62], [0.8, 0.72], [0, 1.1], [-0.2, 0.78], [0.2, 0.78], [-0.28, 0.4], [0.3, 0.42], [-0.34, 0], [0.4, 0]] as const // prettier-ignore
const BONES = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5], [4, 6], [5, 7], [6, 8], [7, 9], [3, 10], [10, 11], [10, 12], [11, 13], [12, 14], [13, 15], [14, 16]] as const // prettier-ignore

/** Sights of the circles, quiet spaces, approaches and anomalies. One short drawing for each. */
export class LivingScenes {
  private readonly q: LivingView
  constructor(q: LivingView) {
    this.q = q
  }
  private get v() {
    return this.q.v
  }
  private get t() {
    return this.q.v.o.calm ? 0 : this.q.v.time
  }

  // The title

  private lit: number[] = []
  /** Bridge with the marks of a whole journey. Each one fades in over two beats when it is new. */
  facade(on: readonly boolean[], dt: number, probe: boolean): boolean {
    const { q, v } = this
    const t = v.assets.get('living/paint/bridge.webp')
    const s = v.assets.quality === 'low' ? 0.4 : 0.7
    const p = q.host.packs.want({ key: 'won.title', rig: 'wonder', clips: ['train', 'wave', 'home', 'lamp', 'firefly', 'village', 'spark'], scale: s })
    const iri = q.host.packs.want({ key: 'iri.title', rig: 'living:iri_quiet', clips: ['sit'], scale: s })
    if (!t) return false
    if (probe) return true
    on.forEach((o, i) => (this.lit[i] = clamp((this.lit[i] ?? (o ? 1 : 0)) + (o ? dt : -dt) / 1.5, 0, 1)))
    const w = Math.max(v.vw, (v.vh * t.w) / t.h) * (v.o.calm ? 1.02 : 1.03 + 0.012 * Math.sin(v.time * 0.08))
    const h = (w * t.h) / t.w
    const X = (x: number) => (x - 0.5) * w
    const Y = (y: number) => (0.5 - y) * h
    const a = (i: number) => this.lit[i] ?? 0
    v.b.quad(t, 0, 0, t.w, t.h, 0, 0, w, h)
    const time = this.t
    // Mist lies over a road that nobody has walked yet. It thins with every step.
    const mist = 0.8 * (1 - Math.max(a(0) * 0.6, a(1) * 0.8, a(2)))
    if (mist > 0.01) for (let i = 0; i < 12; i++) v.kit('glow', X(((i * 0.11 + time * 0.004) % 1.3) - 0.15), Y(0.66 + 0.12 * Math.sin(i * 2)), w * 0.5, h * 0.4, { tint: 0xcfe0ea, a: mist })
    // The painted belfry is empty until the first guardian has given its bell back.
    if (a(0) < 1) for (const [x, y] of [[0.881, 0.3], [0.876, 0.33], [0.887, 0.345], [0.881, 0.36]] as const) v.kit('glow', X(x), Y(y), w * 0.075, h * 0.15, { tint: 0x86b2bb, a: 1 - a(0) })
    if (a(0)) {
      v.kit('glow', X(0.881), Y(0.32), h * 0.26, h * 0.26, { tint: AMBER, a: 0.4 * a(0), add: 1 })
      v.object('bell', X(0.881), Y(0.325), h * 0.12, { a: a(0) })
    }
    // Walking height of the bridge.
    const deck = (x: number) => 0.447 + 0.6 * (x - 0.5) ** 2
    if (p.tex) {
      if (a(1)) q.won('train', X(0.69 + (v.o.calm ? 0 : 0.012 * Math.sin(time * 0.3))), Y(deck(0.69) - 0.034), h * 0.08, { t: v.time * 120 }, { a: a(1) })
      for (let n = 0; n < 3; n++) if (a(2)) q.won('wave', X(0.435 + 0.04 * n), Y(deck(0.435 + 0.04 * n) - 0.036), h * 0.085, { t: v.time * 120 + n * 30 }, { a: a(2) })
      if (a(3)) q.won('home', X(0.5 + 0.23 * Math.cos(time * 0.44)), Y(0.4 + 0.07 * Math.sin(time * 0.67)), h * 0.05, { t: v.time * 120 }, { a: a(3) })
      if (a(4)) for (let n = 0; n < 9; n++) {
        const x = 0.42 + 0.043 * n
        v.kit('glow', X(x), Y(deck(x) + 0.045), h * 0.1, h * 0.1, { tint: AMBER, a: 0.9 * a(4), add: 1 })
        q.won('lamp', X(x), Y(deck(x) + 0.05), h * 0.04, { t: v.time * 120 + n * 17 }, { a: a(4) })
      }
      if (a(5)) for (let n = 0; n < 17; n++) q.won('firefly', X(0.5 + 0.39 * Math.sin(n * 4 + time * 0.22)), Y(0.16 + 0.08 * Math.sin(n)), h * 0.035, { t: v.time * 120 + n * 9 }, { a: a(5) })
    }
    if (a(6) && iri.tex) sprite(v.b, iri, 'sit', { t: v.time * 120 }, X(0.6), Y(deck(0.6) + 0.034), h * 0.32, 1, 1, { a: a(6) })
    if (a(7)) {
      // Everything lies inside one particle.
      const r = h * 0.47
      const n = 48
      for (let i = 0; i < n; i++) {
        const b = (i / n) * Math.PI * 2
        for (const [far, size] of [[0.14, 0.3], [0.3, 0.5], [0.52, 0.6]] as const) v.kit('glow', Math.cos(b) * (r + h * far), Math.sin(b) * (r + h * far), h * size, h * size, { tint: 0x09122a, a: 0.95 * a(7) })
      }
      for (const m of [-1, 1]) v.fill(m > 0 ? r + h * 0.42 : -w, -h, m > 0 ? w : -r - h * 0.42, h, 0x09122a, a(7))
      v.kit('ring', 0, 0, r * 2, r * 2, { tint: 0xd8f4ff, a: 0.6 * a(7) })
    }
    // Shade behind the words, independent of everything else.
    v.kit('glow', X(0.2), Y(0.22), w * 0.62, h * 0.5, { tint: 0x0e1b29, a: 0.72 })
    v.fill(-w, -h, w, Y(0.8), 0x0e1b29, 0.34)
    return true
  } // prettier-ignore

  // Ambient sights of the circles

  tell(S: S, g: Geo, s: Here, k: Life, a: Live) {
    const { q, v, t } = this
    const { P } = S
    const seen = k.flags.includes(`living.${s.id}.tell`)
    const dx = P.x - s.x
    const d = Math.hypot(dx, P.y - HY - s.fy)
    switch (s.id) {
      case 'limbo': {
        // Two waves. The third one belongs to whoever has met Mira.
        const n = S.G.af!.p.letters.includes('bellspring') ? 3 : 2
        const on = a.tell === 'limbo' && Math.floor(v.time * 0.8) % (n + 3) < n
        q.foot('wave', s.x, s.fy, 1.7, on ? { t: v.time * 160 } : { t: 0 }, { a: 0.92 })
        v.object('lantern', s.x - 0.7, s.fy + 1.1, 0.9)
        v.kit('glow', s.x - 0.7, s.fy + 1.1, on ? 4 : 2.6, on ? 4 : 2.6, { tint: AMBER, a: 0.4, add: 1 })
        break
      }
      case 'lust': {
        for (let i = 0; i < 3; i++) q.won('gust', s.x + Math.sin(t + i * 2) * 1.2, s.fy + 1.6 + i * 0.9, 0.7, { t: v.time * 120 + i * 30 }, { a: a.tell ? 0.9 : 0.4 })
        break
      }
      case 'gluttony': {
        const n = plate(k)
        v.fill(s.x - 0.9, s.fy, s.x + 0.9, s.fy + 0.5, 0x5a3a24, 0.95)
        if (n < 3) q.won('decay', s.x, s.fy + 0.7, 0.34, { k: [0.05, 0.4, 0.95][n]! })
        else q.foot('flower', s.x, s.fy + 0.5, 0.8)
        break
      }
      case 'greed':
        for (const i of [-1, 0, 1]) {
          const at = s.x + i * 1.5
          v.object('coin', at, s.fy + 2.1, 1.7, { gray: 0.6, tint: 0xb99b5c })
          const turn = d < 8 && S.R.pouch > 0 ? clamp(Math.atan2(P.y - s.fy - 2, P.x - at), -0.44, 0.44) : 0
          q.won('gaze', at + Math.sin(turn) * 0.2, s.fy + 2.1, 0.45, { t: 0 }, { tint: 0xffd98a, rot: turn })
        }
        break
      case 'wrath': {
        const lit = lightning(S.room.t)
        const y = s.fy - 1.6
        if (v.o.calm || v.o.flash < 40) for (let i = -6; i < 6; i++) v.line(s.x + i, y + Math.cos(i / 4) * 1.2, s.x + i + 1, y + Math.cos((i + 1) / 4) * 1.2, 0.08, 0xc9d8e4, lit || seen ? 0.7 : 0.25)
        else if (lit) {
          v.fill(-14, y - 3, 14, y + 3, 0xdfeaff, 0.16, 1)
          q.won('fish', s.x, y, 4.4, { t: v.time * 60 }, { tint: 0x0b1420, a: 0.85 })
          q.won('leviathan', s.x + 3.4, y + 0.3, 0.7)
        }
        break
      }
      case 'heresy': {
        const done = a.away >= 180 || a.tell === 'heresy'
        if (done && dx * P.face <= 0) q.won('book', s.x, s.fy + 0.7, 0.6)
        else q.won('restore', s.x, s.fy + 0.7, 1.1 - 0.5 * Math.min(1, a.away / 180), { k: Math.min(0.99, a.away / 181) }, { tint: 0x8d8078 })
        break
      }
      case 'violence': {
        const lean = (16 * Math.PI) / 180 * Math.min(1, a.bare / 30) * (a.bare < 90 ? a.bare / 90 : 1)
        for (const i of [-1.4, 0, 1.5]) q.foot('tree', s.x + i + Math.sign(i - dx || 1) * lean * 0.8, s.fy, 2.6 + i * 0.2, { k: 0.9 }, { rot: Math.sign(dx || 1) * lean, tint: 0xd9c3a4 })
        break
      }
      case 'fraud': {
        // The glass already shows what the hand is about to do.
        const near = d < 5 && P.sup !== null
        v.fill(s.x - 1, s.fy, s.x + 1, s.fy + 2.8, 0x9fc6de, 0.24)
        for (const x of [-1, 1]) v.line(s.x + x, s.fy, s.x + x, s.fy + 2.8, 0.09, 0xeaf6ff, 0.95)
        v.line(s.x - 1, s.fy + 2.8, s.x + 1, s.fy + 2.8, 0.09, 0xeaf6ff, 0.95)
        if (near) q.ghost(courierPose(S.R, S.C, v.time), s.x - clamp(dx + P.vx * 0.05, -0.6, 0.6), s.fy + 0.1, -P.face, 0xcfe8ff, 0.6, 1, 1, 0.6)
        else q.foot('mirror', s.x, s.fy + 0.1, 1.7)
        break
      }
      case 'treachery': {
        const n = k.seen['living.treachery.lesson'] ?? 0
        for (const i of [0, 1, 2]) {
          const slot = (i + n) % 3
          q.foot('frozen', s.x + (slot - 1) * 1.7, s.fy - 2.9, 2.2, { k: (i + 0.5) / 3 }, { a: 0.6, tint: [0xffffff, 0xbfe0ff, 0xe0c9ff][i]! })
        }
        break
      }
      case 'nadir': {
        const beat = v.o.calm ? 0 : Math.max(0, Math.sin(v.time * 4)) ** 6
        const r = 12 * (1 + 0.04 * beat)
        v.kit('glow', s.x, s.fy + 5, r, r, { tint: 0xff9ac0, a: 0.18, add: 1 })
        q.won('heart', s.x, s.fy + 5, 2 * (1 + 0.04 * beat), { t: v.time * 120 }, { a: 0.7 })
        break
      }
      case 'quantum': {
        const n = Math.min(3, Math.floor(a.t / 600))
        v.kit('glow', s.x, s.fy + 1.7, 3, 3, { tint: [0xd8ff9a, AMBER, CYAN, 0x3a3a70][n]!, a: 0.5, add: 1 })
        if (n === 0) q.won('firefly', s.x, s.fy + 1.7, 0.9)
        else q.won('village', s.x, s.fy + 1.7, 1.5, { k: n === 1 ? 0.05 : 0.45 }, n === 3 ? { tint: 0x4b5488 } : {})
      }
    }
  } // prettier-ignore

  // The rare answers

  show(S: S, s: Spot, w: { id: string; t: number; n: number }) {
    const { q, v } = this
    const k = w.t / w.n
    const fade = Math.min(1, w.t / 30, (w.n - w.t) / 30)
    switch (w.id) {
      case 'lust': {
        const x = lerp(11, -11, k)
        const y = s.fy - 5 + 15 * k
        q.won('letter', x + Math.cos(k * 25) * 1.6, y + Math.sin(k * 25) * 1.2, 0.8, { t: v.time * 120 }, { rot: k * 9 })
        v.kit('glow', x + Math.cos(k * 25) * 1.6, y + Math.sin(k * 25) * 1.2, 2.4, 2.4, { tint: AMBER, a: 0.5, add: 1 })
        break
      }
      case 'gluttony': {
        const h = Math.min(1, w.t / 240)
        v.kit('dot', s.x, s.fy + 0.25, 0.8, 0.5, { tint: 0xb46a3a })
        q.foot('tree', s.x, s.fy + 0.4, 0.3 + 5 * h, { k: Math.min(0.99, h) }, { a: fade })
        for (let i = 0; i < 9 * h; i++) q.won('flower', s.x + (rnd(i) - 0.5) * 4 * h, s.fy + 2 + rnd(i + 9) * 3.4 * h, 0.5, { t: 0 }, { a: fade })
        break
      }
      case 'greed':
        for (let i = 0; i < 26; i++) {
          // Two beats without weight, then a soft fall.
          const drop = Math.max(0, w.t / 120 - 1.25 - rnd(i) * 0.3)
          v.object('coin', s.x + (rnd(i + 3) - 0.5) * 11, Math.max(s.fy + 0.2, s.fy + 1.5 + rnd(i + 50) * 6 - 9 * drop * drop), 0.7, { a: fade })
        }
        break
      case 'wrath':
        v.fill(-14, s.fy - 5.4, 14, s.fy - 1, 0x16323f, 0.55 * fade)
        q.won('leviathan', s.x, s.fy - 3, 3.2 * Math.min(1, w.t / 90), { t: 0 }, { a: fade })
        break
      case 'heresy':
        for (let i = 0; i < 24; i++) {
          const r = (i / 23) * Math.PI
          const o = Math.min(1, w.t / 120)
          q.won('letter', s.x - Math.cos(r) * 3.6 * o, s.fy + 0.6 + Math.sin(r) * 4.4 * o, 0.6, { t: 0 }, { a: fade, rot: Math.PI / 2 - r })
        }
        q.won('book', s.x, s.fy + 0.7, 0.6, { t: 0 }, { a: fade })
        break
      case 'violence':
        for (let i = 0; i < 7; i++) {
          const o = clamp(w.t / 30 - i, 0, 1)
          if (o <= 0) continue
          for (const m of [-1, 1]) q.foot('tree', s.x - 6 + i * 2 + m * 0.5, s.fy, 3.2 * o, { k: 0.6 }, { a: fade, rot: m * 0.35, tint: 0xf0dcb8 })
          q.won('flower', s.x - 6 + i * 2, s.fy + 3 * o, 0.6, { t: 0 }, { a: fade })
        }
        break
      case 'fraud': {
        const x = s.x + 1.4 - 4.4 * k
        v.fill(s.x - 1.1, s.fy, s.x + 1.1, s.fy + 3, 0x9fc6de, 0.3 * fade)
        // The steps run backwards, and the figure keeps looking at the glass.
        q.ghost({ clip: 'run', t: 1e5 - w.t }, x, s.fy + Math.max(0, 0.8 - k * 3), 1, 0xcfe8ff, 0.7 * fade, 1, 1, 0.7)
        for (const m of [-1.1, 1.1]) v.line(s.x + m, s.fy, s.x + m, s.fy + 3, 0.09, 0xeaf6ff, fade)
      }
    }
    void S
  } // prettier-ignore

  // Doorsteps of the encounters

  meet(S: S, s: Here, k: Life, a: Live) {
    const { q, v, t } = this
    const { wood } = q.host
    const met = k.p.seen.includes(s.id)
    switch (s.id) {
      case 'giant':
        wood.put(v.b, 'post', s.x, s.fy)
        v.object('lantern', s.x, s.fy + 3.2, 0.9)
        if (a.wait > 240) q.ghost({ clip: 'run', t: 40 }, s.x - 6 + a.wait / 300, s.fy - 9, 1, 0x0b1420, Math.min(0.35, (a.wait - 240) / 1500), 8)
        break
      case 'coin':
        wood.put(v.b, 'plinth', s.x, s.fy)
        v.object('coin', s.x, s.fy + 1.45, 0.8)
        v.kit('ring', s.x, s.fy + 1.5, 1.3, 1.3, { tint: 0xcfe8ff, a: 0.8 })
        break
      case 'scarves':
        v.object('hook', s.x, s.fy + 2.5, 1)
        for (let i = 0; i < 6; i++) v.line(s.x + Math.sin(t * 2 + i) * 0.08, s.fy + 2.3 - i * 0.3, s.x + Math.sin(t * 2 + i + 1) * 0.08, s.fy + 2 - i * 0.3, 0.2 - i * 0.015, 0xba3e2e, 0.95)
        break
      case 'truce':
        v.rig('sentinel', { clip: 'idle', t: 0 }, s.x, s.fy, S.P.x < s.x ? -1 : 1, 1, { tint: 0xa9b3bd, gray: 0.5 })
        break
      case 'bed':
        wood.put(v.b, 'grille', s.x, s.fy, { tint: 0xc9b8e8 }, 0.75)
        for (let i = 0; i < 5; i++) v.line(s.x - 0.7 + i * 0.35, s.fy + 0.2, s.x - 0.7 + i * 0.35, s.fy + 2, 0.03, 0xd9484f, 0.8)
        break
      case 'fisher':
        for (let i = 0; i < 4; i++) v.fill(s.x - 1.5 + i * 0.78, s.fy, s.x - 0.8 + i * 0.78, s.fy + 0.16, 0x7d5433, 1)
        v.line(s.x + 1, s.fy + 0.2, s.x + 2.2, s.fy + 1.9, 0.07, 0xa97a4a, 1)
        v.line(s.x + 2.2, s.fy + 1.9, s.x + 2.3, s.fy - 0.6, 0.025, IVORY, 0.8)
        break
      case 'stairs':
        v.fill(s.x - 2, s.fy + 0.01, s.x + 2, s.fy + 0.08, 0xeaf6ff, 0.8)
        for (let i = 0; i < Math.floor(a.back / 60); i++) v.line(s.x - 1.6 + i * 0.6, s.fy + 0.4 + i * 0.32, s.x - 1.1 + i * 0.6, s.fy + 0.4 + i * 0.32, 0.05, 0xeaf6ff, 0.7, 0.2)
        break
      case 'again':
        wood.put(v.b, 'plinth', s.x, s.fy, { tint: 0xb8a8a0 })
        q.won('book', s.x, s.fy + 1.2, 0.55, { t: 0 }, k.cycle ? {} : { gray: 0.6 })
        break
      case 'sleeper': {
        const b = 0.5 + 0.5 * Math.sin(t * 0.8)
        for (let i = -4; i <= 4; i++) v.kit('dot', s.x + i * 0.5, s.fy - 0.35, 0.7, 0.5 + 0.12 * b, { tint: 0xd99aa0, a: 0.5 })
        break
      }
      case 'mothcity':
        if (S.G.af!.p.letters.length === 9) q.won('guide', s.x + Math.sin(t) * 0.3, s.fy + 1.5, 1.4)
    }
    if (a.offer === s.id) q.glint({ ...s, fy: s.fy + 0.6 })
    else if (!met && k.seen[`living.${s.id}.hint`]) q.glint(s, 0.4)
  } // prettier-ignore

  // Anomalies of the quantum floors

  odd(S: S, g: Geo, s: Here, k: Life, a: Live) {
    const { q, v, t } = this
    const { P, R } = S
    const y = s.fy
    switch (s.id) {
      case 'mobius': {
        const lean = clamp(P.vx * 0.03, -0.3, 0.3)
        const at = STARS.map(([x, h]) => [s.x + (x + lean * h) * 1.7, y + 3 + h * 1.7] as const)
        for (const [i, j] of BONES) v.line(...at[i]!, ...at[j]!, 0.03, 0xdbe8ff, 0.5, 0.15)
        at.forEach(([x, h], i) => v.kit('glow', x, h, 0.4 + 0.12 * Math.sin(t * 3 + i), 0.4, { tint: 0xffffff, a: 0.9, add: 1 }))
        break
      }
      case 'garden': {
        // Without an earlier visit a plain walk along the shelves is shown.
        const path = k.path.length >= 24 ? k.path : g.plats.flatMap((p) => [Math.round(p.x0 * 80), Math.round((p.y - g.top + HY) * 100), Math.round(p.x1 * 80), Math.round((p.y - g.top + HY) * 100)])
        const n = path.length / 2
        const i = Math.min(n - 1.001, (k.path.length >= 24 ? (a.t + 180) / 12 : (v.time * 0.5) % n))
        if (i < 0) break
        const j = Math.floor(i) * 2
        const x = -lerp(path[j]!, path[j + 2] ?? path[j]!, i % 1) / 100
        const h = lerp(path[j + 1]!, path[j + 3] ?? path[j + 1]!, i % 1) / 100 + g.top
        q.ghost({ clip: 'run', t: v.time * 120 }, x, h - HY, 1, 0xa8e0a0, 0.34)
        v.kit('hex', x, h, 2.4, 2.4, { tint: 0xa8e0a0, a: 0.4 })
        break
      }
      case 'fractal': {
        const pose = courierPose(R, S.C, v.time)
        let r = 3.4
        for (let i = 0; i < 3; i++, r *= 0.5) {
          v.kit('hex', s.x, y + 2.4, r, r, { tint: 0xcbb2f2, a: 0.85 })
          if (v.assets.get('art/shared/particles-0.webp')) q.ghost(pose, s.x + (P.x / 14) * r * 0.3, y + 2.4 - r * 0.3, P.face, 0xe8dcff, 0.9 - i * 0.2, r / 5.4, 1, 0.2)
        }
        break
      }
      case 'library': {
        q.host.wood.put(v.b, 'plinth', s.x, y)
        q.won('book', s.x, y + 1.2, 0.6, { t: 0 })
        const next = g.plats.find((p) => p.y < P.y - HY - 1)
        const way = !next ? '↓' : (next.x0 + next.x1) / 2 > P.x + 1 ? '↘' : (next.x0 + next.x1) / 2 < P.x - 1 ? '↙' : '↓'
        q.host.text(S.C.worlds[g.room.world]?.name ?? 'The Library', s.x, y + 2.9, 0.42, IVORY, 0.9)
        q.host.text(`${this.verb(S)} ${way}`, s.x, y + 2.35, 0.36, AMBER, 0.9)
        break
      }
      case 'negative': {
        const x = s.x + Math.sin(t * 0.5) * 4
        q.won('fish', x, y + 4, 4.2, { t: v.time * 60 }, { tint: 0x05080e, a: 0.5 }, Math.cos(t * 0.5) > 0 ? 1 : -1)
        v.kit('ring', x, y + 2, 1.6, 1.6, { tint: 0xeaf6ff, a: 0.8 })
        v.kit('glow', s.x + Math.sin(t * 0.5) * 2, y + 1, 0.7, 0.7, { tint: 0xffffff, a: 0.9, add: 1 })
        break
      }
      case 'clock':
        q.won('clock', s.x, y + 2, 1.5)
        if (!R.af!.ch || R.af!.ch.mode === 'plus') q.host.text(String(3 - (k.p.stations % 3)), s.x, y + 3.2, 0.7, AMBER, 0.95)
        break
      case 'nursery': {
        const b = (v.time % 6) / 6
        const clip = b > 0.8 ? 'bow' : 'exchange'
        const o = clip === 'bow' ? { k: Math.min(0.99, (b - 0.8) * 5) } : { t: v.time * 120 }
        v.line(s.x, y + 0.3, s.x, y + 2.8, 0.05, 0xeaf6ff, 0.6, 0.3)
        q.won(clip, s.x - 0.9, y + 1.6, 0.7, o)
        q.won(clip, s.x + 0.9, y + 1.6, 0.7, o, { a: 0.6, tint: 0xd8ecff }, -1)
        break
      }
      case 'color':
        if (P.sup !== null && Math.abs(P.vx) > 0.4)
          for (let i = 4; i <= 24; i += 4) v.kit('dot', P.x + (P.vx * i) / 120 + Math.sign(P.vx) * 0.4, P.y - HY + 0.05, 0.4, 0.12, { tint: [0xf26d6d, 0xf2c14e, 0x6dc7a1, 0x5fa8e8, 0xb58ae0, 0xf2f2ee][i / 4 - 1]!, a: 0.95 - i * 0.02 })
        v.kit('hex', s.x, y + 1.6, 1.6, 1.6, { tint: 0xffffff, a: 0.5 })
        break
      case 'dream': {
        const n = k.prior.length / 2
        q.host.wood.put(v.b, 'grille', s.x, y, { tint: 0xc9b8e8 }, 0.8)
        if (n < 2) break
        const i = Math.floor((v.time * 30) % (n + 30))
        const j = Math.min(n - 1, i) * 2
        const x = clamp(s.x - k.prior[j]! / 100, -13, 13)
        q.ghost({ clip: 'fall', t: v.time * 120 }, x, y + k.prior[j + 1]! / 100 - k.prior[(n - 1) * 2 + 1]! / 100, -1, 0xc9b8e8, 0.36)
        break
      }
      case 'observer': {
        const z = 0.5 - 0.5 * Math.cos(t * 0.5)
        v.kit('glow', s.x, y + 1.8, 2 + 2 * z, 2 + 2 * z, { tint: CYAN, a: 0.5, add: 1 })
        q.won('village', s.x, y + 1.8, 0.4 + 2 * z, { k: 0.4 })
        if (z > 0.6) q.panel('recursive', s.x, y + 1.8, 0.9 * z, (z - 0.6) * 2.4)
      }
    }
    if (!k.cards.includes(`anomaly.${s.id}`)) q.glint(s, 0.5)
  } // prettier-ignore
  private verb(S: S) {
    const { P } = S
    return P.dash ? 'dashes' : P.hook ? 'swings' : P.atk ? 'strikes' : P.sup === null ? (P.vy * P.g > 0 ? 'rises' : 'falls') : Math.abs(P.vx) > 0.6 ? 'runs' : 'reads'
  } // prettier-ignore

  // Quiet spaces

  private door(x: number, fy: number) {
    const { v, q } = this
    q.host.wood.put(v.b, 'lift', x, fy, {}, 0.78)
    v.kit('glow', x, fy + 1.2, 3, 3, { tint: AMBER, a: 0.3, add: 1 })
  }
  draw(S: S, g: Geo, k: Life, a: Live) {
    const id = g.room.id
    if (id.startsWith('approach.')) return this.near(S, g, k, a)
    this.space(S, g, spaceId(id), k, a)
  }
  private space(S: S, g: Geo, id: string, k: Life, a: Live) {
    const { q, v, t } = this
    const { wood } = q.host
    const s = a.scene
    const y = g.plats[0]!.y
    const n = s?.st.tick ?? 0
    const low = v.assets.quality === 'low'
    const hang = (dim = 1) => q.panel(id === 'names' ? 'names' : id, 0, y + 6.4, 6.6, dim)
    if (id !== 'descent' && id !== 'mothcity') this.door(id === 'chamber' ? -11 : GATE.x, y)
    switch (id) {
      case 'letters': {
        hang(0.85)
        const m = low ? 32 : 96
        for (let i = 0; i < m; i++) {
          const f = (rnd(i) + (v.o.calm ? 0 : v.time * (0.05 + rnd(i + 9) * 0.05))) % 1
          const x = ((rnd(i + 200) * 30 + (v.o.calm ? 0 : v.time * (0.6 + rnd(i))) + Math.sin(f * 14 + i)) % 30) - 15
          q.won('letter', x, y + 12 - f * 12, 0.34 + rnd(i + 70) * 0.2, { t: v.time * 120 + i * 13 }, { a: 0.5, rot: Math.sin(f * 11 + i) * 0.8 })
        }
        if (!s || s.st.done) break
        const e = envelope(n)
        if (s.bits & (1 << e.n)) break
        v.kit('glow', e.x, g.top + e.y, 3.4, 3.4, { tint: AMBER, a: 0.7, add: 1 })
        q.won('letter', e.x, g.top + e.y, 0.75, { t: v.time * 120 })
        break
      }
      case 'orchestra':
        hang(0.8)
        FIGURES.forEach((x, i) => {
          const on = !!s && !!(s.bits & (1 << i))
          if (on) v.kit('glow', x, y + 1.4, 4, 4, { tint: 0xbfeaff, a: 0.5, add: 1 })
          q.foot('frozen', x, y, 2.4 + (i % 3) * 0.2, on ? { t: v.time * 120 + i * 20 } : { t: 0 }, on ? {} : { tint: 0x8fa9c4, a: 0.9 }, i % 2 ? -1 : 1)
          if (on) q.won('note', x + 0.5, y + 3.1 + Math.sin(t * 2 + i) * 0.15, 0.5, { t: 0 })
        })
        break
      case 'names':
        hang(0.6)
        plants(S).forEach((x, i) => {
          const b = AF.branches[i]!
          const got = S.G.af!.p.letters.includes(b.id)
          const p = q.host.packs.get('obj.names')
          v.fill(x - 0.55, y, x + 0.55, y + 0.45, 0x7a4a2c, 1)
          v.fill(x - 0.65, y + 0.38, x + 0.65, y + 0.52, 0xb46a3a, 1)
          if (!got || !p) return
          const f = p.clips[`garden.${b.id}`]?.frames[0]
          if (f) sprite(v.b, p, `garden.${b.id}`, { t: v.time * 120 }, x, y + 0.5 + (f.off[1] + f.off[3] - f.pivot[1]) * 3, 3)
          q.host.text(b.rescue, x, y - 0.32, 0.34, s && s.bits & (1 << i) ? AMBER : IVORY, 0.95)
        })
        break
      case 'descent':
        // Two mirrored sheets are as long as the stretch that repeats, so no seam passes by.
        break
      case 'sunrise': {
        const f = (from: number, len = 240) => clamp((n - from) / len, 0, 1)
        const c = y + 6
        v.kit('glow', 0, c, 3 + 22 * f(240, 720), 3 + 14 * f(240, 720), { tint: 0x5a78c8, a: 0.5 * f(240), add: 1 })
        if (n > 960) q.panel('sunrise', 0, c, 0.6 + 6.4 * f(960, 480), f(960))
        q.won('firefly', 0, c, 0.9 + f(240), { t: v.time * 120 }, { a: 1 - f(960) })
        const sun = f(1920, 480)
        if (sun > 0) v.kit('glow', 0, c + 1.2 * sun, 5 * sun, 5 * sun, { tint: 0xffd890, a: 0.8, add: 1 })
        q.foot('seat', 3, y, 1.2, { t: 0 })
        break
      }
      case 'recursive': {
        const l = s?.st.level ?? 0
        let h = 6.8
        for (let i = 0; i <= Math.min(2, l); i++, h *= 0.35) {
          q.panel('recursive', 0, y + 6.2, h)
          // Twelve seconds of somebody crossing the bridge, smaller in every glass.
          const w = h * 1.5
          q.ghost({ clip: 'run', t: v.time * 120 }, -w / 2 + ((v.time / 12) % 1) * w, y + 6.2 - h * 0.3, 1, 0xffffff, 0.95, h / 14, 1, 0)
        }
        q.foot('telescope', 4, y, 1.9)
        for (let i = 0; i < 3; i++) v.kit('dot', 3.5 + i * 0.5, y + 2.3, 0.24, 0.24, { tint: i < l ? AMBER : 0x3a4658 })
        break
      }
      case 'giant': {
        hang(0.55)
        for (const x of [-8, 0, 8]) {
          wood.put(v.b, 'post', x, y, { tint: 0x6f7f90 }, 1.6)
          v.fill(x - 1.1, y + 4.9, x + 1.1, y + 5.4, 0x3a4658, 0.9)
        }
        const at = s?.t ?? 0
        const x = -14 + Math.min(4, at / 192) * 8
        q.ghost({ clip: 'run', t: (at * 24) / 192 }, x, y + 0.3, 1, 0x0b1420, at < 790 ? 0.62 : 0.2, 5)
        for (const i of [0, 1, 2]) v.kit('glow', x - 1.5 + i * 1.4, y + 1.2 + (i % 2) * 0.4, 3, 1.4, { tint: 0xdfe8f0, a: 0.35 })
        break
      }
      case 'coin':
        hang()
        wood.put(v.b, 'plinth', 3, y, {}, 1.3)
        v.object('coin', 3, y + 1.8, 1)
        v.kit('ring', 3, y + 1.85, 1.7, 1.7, { tint: 0xcfe8ff, a: 0.9 })
        if (s?.n) q.won('gaze', 3, y + 3.2, 0.5, { t: v.time * 60 })
        break
      case 'scarves':
        hang(0.6)
        for (const r of [0, 1, 2]) v.line(-11, y + 3 + r * 1.5, 11, y + 3 + r * 1.5, 0.05, 0xa97a4a, 0.9)
        SCARVES.forEach((x, i) => {
          for (const r of [0, 1, 2]) {
            const tint = [0xba3e2e, 0x2f7472, 0xc98a4b, 0x7c5a8c, 0x5a6ba5][(i + r * 2) % 5]!
            const o = s && s.bits & (1 << i) && r === 0
            for (let j = 0; j < 5; j++) v.line(x + r * 0.5 + Math.sin(t * 1.6 + i + j) * 0.1, y + 3 + r * 1.5 - j * 0.26, x + r * 0.5 + Math.sin(t * 1.6 + i + j + 1) * 0.1, y + 2.74 + r * 1.5 - j * 0.26, 0.24 - j * 0.02, tint, r ? 0.75 : 1)
            if (o) v.kit('ring', x, y + 2.4, 1.2, 1.2, { tint: AMBER, a: 0.8 })
          }
        })
        break
      case 'truce': {
        hang(0.7)
        const down = clamp(((s?.n ?? 0) - 180) / 60, 0, 1)
        v.rig('sentinel', { clip: 'idle', t: 0 }, 3, y, -1, 1, { tint: 0xc3ccd4, gray: 0.4 })
        v.line(2.3, y + 1.3, 2.3 - Math.cos(lerp(1.2, -0.9, down)) * 1.6, y + 1.3 + Math.sin(lerp(1.2, -0.9, down)) * 1.6, 0.12, 0xe6edf2, 1)
        if (s?.on) q.won('flower', 2.4, y + 2.8, 0.6)
        break
      }
      case 'bed': {
        hang(0.6)
        const on = !((s?.bits ?? 0) & 1)
        wood.put(v.b, 'bed', 0, y)
        if (on) q.foot('lamp', 3, y + 0.6, 1.2)
        v.fill(2.6, y, 3.4, y + 0.6, 0x7d5433, 1)
        // The shadow behind the lamp is as deep as the night.
        v.fill(4.4, y, 8.4, y + 5, 0x070b1c, on ? 0.35 : 0.85)
        if (!on) for (let i = 0; i < 46; i++) {
          const r = rnd(i) * 2
          v.kit('dot', 6.4 + Math.cos(i * 2.4 + t * 0.1) * r, y + 2.5 + Math.sin(i * 2.4 + t * 0.1) * r * 0.8, 0.09, 0.09, { tint: i % 4 ? 0xffffff : AMBER, a: 0.9 })
        }
        break
      }
      case 'fisher': {
        hang(0.75)
        for (let i = 0; i < 8; i++) v.fill(1 + i * 0.7, y, 1.62 + i * 0.7, y + 0.18, 0x7d5433, 1)
        v.fill(7, y - 0.4, 14, y + 0.25, 0x2f7f9c, 0.6)
        const up = (s?.t ?? 0) >= 960 && !s?.on
        v.line(5, y + 0.6, 7.4, y + 2.2, 0.08, 0xa97a4a, 1)
        v.line(7.4, y + 2.2, 8, y + (up ? 0.9 : 0.35), 0.03, IVORY, 0.9)
        v.kit('dot', 8, y + (up ? 0.9 : 0.35) + Math.sin(t * 2) * 0.05, 0.4, 0.4, { tint: 0xd9484f })
        if (up) q.won('ripples', 8, y + 0.3, 0.7)
        if (s?.on) {
          const h = Math.min(6, s.t * 0.004)
          q.won('spark', 8, y + 1 + h, 1.4)
          v.kit('glow', 8, y + 1 + h, 4, 4, { tint: 0xffe9a8, a: 0.7, add: 1 })
        }
        break
      }
      case 'stairs':
        hang(0.6)
        for (const p of S.sups) {
          if (p.i < 340) continue
          v.fill(p.x0, p.y - 0.3, p.x1, p.y, 0x9fc6de, 0.85)
          v.fill(p.x0, p.y - 0.08, p.x1, p.y, 0xffffff, 0.95)
          if (p.i === 346) this.door((p.x0 + p.x1) / 2, p.y)
        }
        break
      case 'again':
        hang()
        wood.put(v.b, 'plinth', 3, y, {}, 1.2)
        q.won('book', 3, y + 1.5, 0.8)
        break
      case 'sleeper': {
        hang(0.45)
        const b = v.o.calm ? 0.5 : 0.5 - 0.5 * Math.cos((((s?.t ?? 0) % 480) / 480) * Math.PI * 2)
        const open = clamp(((s?.t ?? 0) - 480) / 200, 0, 1)
        // A long flank rises and falls behind the grass. The shelf in front of it never moves.
        for (let i = -5; i <= 5; i++) v.kit('glow', i * 1.7, y + 0.6 + (1 - (i / 6) ** 2) * (1.2 + b * 0.3), 6, 5, { tint: 0x4d6b4a, a: 0.75 })
        q.won('leviathan', 0.5, y + 1.7 + b * 0.2, 0.1 + 1.3 * open, { t: v.time * 60 }, { tint: 0xf0e2c0 })
        for (let i = -6; i <= 6; i++) v.line(i * 1.2, y, i * 1.2 + 0.1, y + 0.35 + 0.1 * b, 0.06, 0x7da06a, 0.9)
        break
      }
      case 'mothcity':
        this.city(S, g, a)
        break
      case 'chamber': {
        q.panel('chamber', 0, y + 6.6, 5.6)
        wood.put(v.b, 'organ', -8.75, y, { tint: 0xd8c8a8 }, 0.7)
        PLINTHS.forEach((x, i) => {
          wood.put(v.b, 'plinth', x, y)
          const has = k.p.bells.length > i
          v.object('bell', x, y + 1, 1.1, has ? {} : { gray: 0.8, tint: 0x8a8f98 })
          for (let j = 0; j <= i; j++) v.kit('dot', x - i * 0.055 + j * 0.11, y + 0.45, 0.09, 0.09, { tint: AMBER })
        })
        const p = g.plats[1]
        if (p) {
          v.kit('glow', 0, p.y + 1, 4, 4, { tint: AMBER, a: 0.6, add: 1 })
          q.won('book', 0, p.y + 0.9, 0.8)
          q.won('note', 0, p.y + 1.8 + Math.sin(t * 2) * 0.1, 0.5, { t: 0 })
        }
      }
    }
    if (a.seat && id === 'sunrise') q.won('spark', a.seat.x, y + 3, 0.5)
  } // prettier-ignore
  private city(S: S, g: Geo, a: Live) {
    const { q, v, t } = this
    const { wood } = q.host
    const top = g.top
    for (let i = 0; i < 9; i++) q.host.obj('window.lit', -18 + i * 4.5, top + LOFT + 5, 5.6, { t: v.time * 120 + i * 40 }, { a: 0.95, tint: 0xffe4b0 })
    for (const x of [-14, -2, 6, 13]) {
      wood.put(v.b, 'post', x, top + FLOOR)
      v.kit('glow', x, top + FLOOR + 3.2, 4, 4, { tint: AMBER, a: 0.4, add: 1 })
    }
    q.panel('mothcity', 0, top + LOFT + 4, 3.4)
    v.object('bell', 0, top + FLOOR, 3.4)
    // The same rounds at the same hours, on nine pairs of wings.
    const at = (S.G.af?.lw?.p.stations ?? 0) * 2400 + (a.scene?.t ?? 0) * 4
    for (let i = 0; i < 9; i++) {
      const p = actorAt(i, at)
      const y = top + p.y + 1.1 + Math.sin(t * 2 + i) * 0.2
      q.won(p.walk ? 'chase' : p.stage === 'rest' ? 'sleep' : p.stage === 'music' ? 'hum' : 'mimic', p.x, y, 0.95, { t: v.time * 120 + i * 30 }, {}, p.face)
      if (p.stage === 'work') q.won('letter', p.x + 0.6, y - 0.6, 0.35, { t: 0 })
    }
  } // prettier-ignore

  // Rooms in front of a hidden guardian

  private near(S: S, g: Geo, k: Life, a: Live) {
    const { q, v, t } = this
    const { wood } = q.host
    const y = g.plats[0]!.y
    const [id, n] = approachId(g.room.id)
    const s = a.scene
    const at = s?.t ?? 0
    const door = doorX(k, g.room.id)
    this.door(-13, y)
    this.door(door, y)
    const seal = (x: number, h: number, size: number, o = {}) => q.host.mid('objects', `seal.${id}`, x, h, size, { t: 0 }, o)
    // The sign of whoever waits, on something that did not survive it.
    if (n === 0) {
      wood.put(v.b, 'board', -4, y, { rot: 0.14, tint: 0x9a9088 })
      seal(-4, y + 1.9, 3.4, { gray: 0.5, a: 0.9 })
      q.won('crack', -3.6, y + 1.7, 1.4, { k: 0.9 }, { tint: 0x120d10 })
    } else {
      const p = q.host.packs.get(`far.${id}`)
      const f = p?.clips.idle?.frames[0]
      if (p && f) sprite(v.b, p, 'idle', { t: v.time * 90 }, 6, y + 1.5, 9 / f.off[3], -1, 1, { tint: 0x0b1420, a: 0.55 })
      wood.put(v.b, 'plaque', -7, y + 1.6, {}, 1.2)
      seal(-7, y + 2.2, 1.9)
      // Somebody who had the same idea leaves in a hurry.
      const x = 3 - at * 0.055
      if (x > -13) v.rig('imp', { clip: 'move', t: at * 1.4 }, x, y, -1, 1, {})
    }
    switch (id) {
      case 'courier':
        for (let i = 0; i < 14; i++) q.won('track', -10 + i * 1.3, y + 0.05 + (i % 2) * 0.05, 0.12, { t: 0 }, { a: 0.9 })
        if (n === 1) q.ghost({ clip: 'idle', t: v.time * 120 }, door - 2, y, -1, 0x0b1420, 0.8)
        break
      case 'angel':
        for (let i = 0; i < 4; i++) {
          wood.put(v.b, 'plinth', -8 + i * 3.4, y, { tint: 0xc8b8a8 }, 0.9)
          wood.put(v.b, 'page', -8 + i * 3.4, y + 0.8, { rot: (rnd(i) - 0.5) * 0.4 }, 0.6)
        }
        break
      case 'distance':
        for (let i = 0; i * 4 < door + 11; i++) {
          const x = door - i * 4
          wood.put(v.b, 'post', x, y, { tint: 0x9a9088, rot: (rnd(i) - 0.5) * 0.2 }, 0.45)
          q.host.text(String(i), x, y + 1.7, 0.5, IVORY, 0.9)
        }
        break
      case 'unborn': {
        const x = -1
        v.object('seed', x, y + 0.5, 1.8, { tint: 0xf4e6c8 })
        for (const i of [-1, 0, 1]) v.line(x + 1.6 + i * 0.3, y + 0.1, x + 1.6 + i * 0.42, y + 0.75, 0.12, AMBER, 1)
        v.fill(x + 1.15, y, x + 2.05, y + 0.22, AMBER, 1)
        break
      }
      case 'archivist':
        for (const i of [0, 1]) {
          const x = -3 + i * 4
          wood.put(v.b, 'shelf', x, y)
          const f = k.felled[i]
          if (f && f !== 'fly') v.rig(f, { clip: 'idle', t: 0 }, x, y + 3.2, 1, 1, { tint: 0x7fe7ff, gray: 1, flash: 0.55, a: 0.95 })
        }
        break
      case 'ninth': {
        v.fill(-2.4, y, 0.4, y + 3.6, 0xb8cfe0, 0.3)
        for (const x of [-2.4, 0.4]) v.line(x, y, x, y + 3.6, 0.1, 0xeaf6ff, 1)
        v.clip(S.R.weapon, (t * 9) % 14 > 7.9 ? 7 : (t * 9) % 14, -1, y + 1.7, 2.8, { flipX: true, a: 0.8, tint: 0xcfe8ff })
        break
      }
      case 'god':
        // One voice of the choir falls silent with every landing.
        for (let i = 0; i < 9; i++) q.foot('mirror', -9 + i * 1.6, y + (i % 2) * 0.5, 1.5, { t: v.time * 90 + i * 20 }, { tint: 0xf0e0c0, a: i < 9 - q.lands ? 0.85 : 0.14 })
    }
  } // prettier-ignore
  /** What the living world adds inside a guardian's own room. */
  arena(S: S, g: Geo, k: Life, a: Live) {
    const { q, v } = this
    const b = S.R.boss
    const id = hiddenId(b)
    if (!b || !id) return
    const y = g.plats[0]!.y
    if (id === 'unborn') {
      // Sprouts, then trees, then what is left of them.
      const era = b.phase
      for (const x of [-11, -7, 7.5, 11]) {
        if (era === 0) q.foot('flower', x, y, 0.8, { t: 0 }, { a: 0.8 })
        else q.foot('tree', x, y, era === 1 ? 4.6 : 3, { k: 0.95 }, era === 1 ? { a: 0.75, tint: 0xb8d8a8 } : { a: 0.75, tint: 0x6a5a5a, rot: x > 0 ? 0.3 : -0.3 })
      }
    }
    if (id === 'courier' && b.mode === 'dead') {
      const p = q.host.packs.get('iri.quiet')
      const top = Object.entries(k.habits).sort((m, n) => n[1] - m[1])[0]?.[0] ?? 'look'
      const clip = p?.clips[top] ? top : 'look'
      if (p) sprite(v.b, p, clip, { t: v.time * 120 }, b.x + 2.4, b.by, (p.cell / p.ppu) * 0.016, -1, 1, { tint: 0x9fd8d4, a: 0.5 })
    }
    if (id === 'god') for (let i = 0; i < 9; i++) q.foot('mirror', -12 + i * 3, y + 9, 1.6, { t: v.time * 90 + i * 20 }, { tint: 0xf0e0c0, a: b.hp > b.max * 0.1 ? 0.35 : 0.06 })
    const w = a.weight
    if (!w || w.hit) return
    const h = w.pulls < 2 ? y + 6.6 : y + 6.6 - Math.max(0, w.t - 84) * 1.1
    v.line(w.x, h + 1, w.x, y + 16, 0.08, w.pulls ? CORAL : 0xa97a4a, 0.95, w.pulls ? 0.3 : 0)
    q.host.wood.put(v.b, 'weight', w.x, h, {}, 1.6)
    if (w.pulls) q.won('crack', w.x, h + 0.7, 0.8, { k: 0.9 }, { tint: 0x120d10 })
    if (w.pulls < 2) v.object('hook', w.x, h + 1.8, 0.9)
    else v.warn({ x0: w.x - LANE, x1: w.x + LANE, y0: y, y1: y + 4 }, Math.min(1, w.t / 90), CORAL)
  } // prettier-ignore
  /** Layers in front of the figures. */
  over(S: S, k: Life, a: Live) {
    const s = a.scene
    if (!s || spaceId(S.geo.room.id) !== 'descent') return
    const { q, v } = this
    const n = Math.min(v.assets.quality === 'low' ? 32 : 256, Math.floor(Math.max(0, s.st.tick - 720) / 4))
    for (let i = 0; i < n; i++) {
      const r = 2 + rnd(i) * 11
      const f = v.time * (0.4 + rnd(i + 60) * 0.5) * (i & 1 ? 1 : -1) + i
      q.won('chase', S.P.x * 0.5 + Math.cos(f) * r, S.P.y - 1 + Math.sin(f * 1.3) * r * 0.6, 0.3 + rnd(i + 5) * 0.35, { t: v.time * 160 + i * 23 }, { a: 0.9 }, i & 1 ? 1 : -1)
    }
    void k
    void INK
  } // prettier-ignore
  /** The shaft of the long way down. Returns false everywhere else. */
  shaft(S: S, cx: number, cy: number): boolean {
    if (spaceId(S.geo.room.id) !== 'descent') return false
    const { v } = this
    const t = v.assets.get('living/paint/descent.webp')
    v.fill(cx - v.vw, cy - v.vh, cx + v.vw, cy + v.vh, 0x070a12, 1)
    if (!t) return true
    const h = 20
    const w = Math.max((h * t.w) / t.h, v.vw)
    const top = S.geo.top
    for (let i = Math.floor((top - cy - v.vh) / h); i * h < top - cy + v.vh + h; i++)
      v.b.quad(t, 0, 0, t.w, t.h, cx, top - (i + 0.5) * h, w, h, { flipY: (i & 1) !== 0, a: 0.8 })
    return true
  }
}
