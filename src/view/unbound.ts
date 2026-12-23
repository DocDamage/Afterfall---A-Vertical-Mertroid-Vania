/* Painted cast */
import type { Content } from '../content/load.ts'
import { hiddenId } from '../afterfall/bosses.ts'
import { sideId } from '../afterfall/pocket.ts'
import { plain, SIDE } from '../afterfall/state.ts'
import { BODIES } from '../sim/foes.ts'
import { HY, type S } from '../sim/kit.ts'
import type { Boss, Foe, GameEvent, GameState, Shot } from '../sim/types.ts'
import { FORM_IDS } from '../unbound/arts.ts'
import { hidden, lineOf, marks, warnOf, wayOf } from '../unbound/foes.ts'
import { lastForm, PART_AT } from '../unbound/guardians.ts'
import { circleHere, spots, type Spot } from '../unbound/places.ts'
import { FLIGHT, partOf, TRACKS } from '../unbound/rooms.ts'
import { SPECIES, type Way } from '../unbound/species.ts'
import { bossIndex, FAMILY, isOwn, isRelic, SIGNS, speciesOf } from '../unbound/state.ts'
import { slotOfKey } from '../unbound/tech.ts'
import { SPAN } from '../unbound/travel.ts'
import type { Fx, Post, Vault } from '../unbound/types.ts'
import type { Geo } from '../world/geo.ts'
import type { AfterView } from './after.ts'
import { sprite, type Ask, type Pack, type Time } from './atlas.ts'
import type { Look } from './batch.ts'
import { ALL, held, put, type Figure } from './hero.ts'
import type { View } from './scene.ts'

const AMBER = 0xffcf7d
const CORAL = 0xff7866
const IVORY = 0xfff1cf
const CYAN = 0x55dfd7
const INK = 0x0e1b29
const RED = 0xd9484f
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const BEAST = ['idle', 'move', 'tell', 'attack']
const SCALE = { low: 0.5, medium: 0.75, high: 1 } as const
/** Marks that no parry answers. */
const AVOID = new Set<Way>(['slam', 'guard', 'trap', 'sentinel'])
/** Light of the eight forms and of the great powers, as rows of the painted effects. */
const FORM_ROW = 24
const STAR_ROW = 32
export const FORM_LIGHT = [0xffe08a, 0xffc64a, 0xff7a55, 0x7fe0a0, 0xff9ab8, 0xd99be0, 0x9fb6e8, 0xfff1cf] as const // prettier-ignore

// Poses of the courier

/** How the painted light of a technique lies over its blow: turn in degrees, size, shift forward, how many copies. */
interface Arc { rot: number; k: number; dx?: number; n?: number; back?: true; flip?: true } // prettier-ignore
const ARC: readonly Arc[] = [
  { rot: 0, k: 1 }, { rot: 18, k: 1.05, flip: true }, { rot: 0, k: 1.1, n: 2, back: true }, { rot: -14, k: 1.05, dx: 0.4 }, { rot: 0, k: 1.35, dx: 0.3 },
  { rot: -38, k: 1.1 }, { rot: -52, k: 1.2 }, { rot: -30, k: 1.4, n: 2 }, { rot: 8, k: 1.25, dx: 0.5 }, { rot: 0, k: 1.15 },
  { rot: 0, k: 1.3, n: 2 }, { rot: 0, k: 1.5, n: 3 }, { rot: 72, k: 1.1 }, { rot: -90, k: 1.1 }, { rot: 24, k: 1 },
  { rot: -6, k: 1.15, dx: 0.7 }, { rot: -10, k: 0.95 }, { rot: 0, k: 1.3, dx: 0.6 }, { rot: 30, k: 1.3, n: 2 }, { rot: -20, k: 1.2 },
  { rot: 40, k: 1.1 }, { rot: 0, k: 1.5 }, { rot: -24, k: 1.25 }, { rot: -80, k: 1.25 }, { rot: 0, k: 1.5, dx: 0.3 },
] // prettier-ignore

/** Drawing of a traversal technique: page row and the order of its cells. */
interface Step { row: number; at: (S: S, a: Post, k: number) => number; hang: boolean; rot?: (S: S, a: Post) => number } // prettier-ignore
const loop = (rate: number) => (S: S) => Math.floor(S.R.act / rate) % 4
const go = (_S: S, _a: Post, k: number) => Math.min(3, Math.floor(k * 4))
const MOVE: readonly Step[] = [
  { row: 0, hang: true, at: (S) => (S.P.vy * S.P.g > 5 ? 3 : Math.abs(S.P.vx) > 9 ? 2 : S.P.vy * S.P.g < -4 ? 1 : 0) },
  { row: 1, hang: false, at: loop(6) },
  { row: 2, hang: false, at: loop(6), rot: (_S, a) => a.dir * 0.5 },
  { row: 3, hang: true, at: (S) => (Math.abs(S.P.vx) < 1 ? 0 : [1, 2, 1, 0][Math.floor(S.R.act / 9) % 4]!) },
  { row: 4, hang: true, at: go },
  { row: 5, hang: false, at: loop(9) },
  { row: 6, hang: true, at: (_S, _a, k) => (k < 0.04 ? 0 : k < 0.1 ? 1 : k < 0.18 ? 2 : 3), rot: () => 0 },
  { row: 7, hang: true, at: go },
  { row: 8, hang: false, at: go },
  { row: 9, hang: false, at: loop(10) },
  { row: 10, hang: true, at: go },
  { row: 11, hang: true, at: go },
  { row: 12, hang: true, at: (S) => (S.P.vy * S.P.g > 0 ? 1 : 2 + (Math.floor(S.R.act / 30) % 2)) },
  { row: 13, hang: true, at: go },
  { row: 14, hang: false, at: go },
  { row: 15, hang: true, at: (_S, _a, k) => (k < 0.06 ? 0 : k < 0.12 ? 1 : 2 + (Math.floor(k * 14) % 2)) },
] // prettier-ignore

interface Pop { row: number; x: number; y: number; size: number; rot: number; t: number; n: number; a: number; face: number } // prettier-ignore

/** Painted scenery of the own rooms: a plate behind the shelves of a circle. */
export function skyOf(tid: string): string {
  const id = plain(tid)
  if (!id.startsWith('ub.')) return ''
  if (id === 'ub.home') return 'ub.home'
  if (id === 'ub.arena') return 'ub.hall'
  if (id === 'ub.flight') return 'ub.s12'
  if (id.startsWith('ub.l.')) {
    const n = Number(id.slice(5))
    const c = Math.floor(n / 8)
    return `ub.s${c === 9 ? 9 + (n % 3) : c === 10 ? 12 + (n % 2) : c}`
  }
  const at = partOf(id)
  if (!at) return ''
  const { c, part } = at
  if (part === 'under') return c >= 9 ? 'ub.gate' : `ub.u${c}`
  if (c < 9) return `ub.s${c}`
  return c === 9 ? `ub.s${{ a: 9, b: 10, run: 11 }[part as 'a'] ?? 9}` : `ub.s${part === 'b' ? 13 : 12}`
}

/** Pictures of the Unbound layer. Like the other renderers it only reads the simulation. */
export class FreeView {
  readonly v: View
  readonly host: AfterView
  /** Characters keep their full painted detail at every quality level. */
  crisp = true
  private w: { k: Vault; a: Post } | null = null
  private pops: Pop[] = []
  private waits = new Map<number, number>()
  /** Drawing of the courier in the last frame, for doubles and after-images. */
  last: Figure | null = null
  constructor(v: View, host: AfterView) {
    this.v = v
    this.host = host
  }
  reset() {
    this.pops = []
    this.waits.clear()
    this.last = null
  }
  get on() {
    return !!this.w
  }

  // What has to be loaded

  private get hero() {
    return this.crisp ? 1 : SCALE[this.v.assets.quality]
  }
  beast(id: number): Ask {
    return { key: `ub.c${id}`, rig: `ub:c${id}`, clips: BEAST, scale: this.hero }
  }
  private place(tid: string, ord: number, G: GameState, C: Content): Ask[] {
    if (!tid) return []
    const s = SCALE[this.v.assets.quality]
    const out: Ask[] = []
    const id = plain(tid)
    const set = (name: string, clips: string[]) => out.push({ key: `ub.${name}`, rig: `ub:${name}`, clips, scale: s })
    if (id === 'ub.home') {
      set('home', ALL)
      set('visitors', ALL.slice(0, 9))
      set('t5', ALL)
    } else {
      const at = partOf(id)
      if (at?.part === 'under') {
        set('home', ALL)
        set('relic', ALL)
      }
      if (at?.part === 'run' || id === 'ub.flight') set('moth', ['8', '9', '10', '11'])
      if (id === 'limbo.rest') set('relic', ['11'])
    }
    const room = C.rooms[tid]
    if (room?.role === 'boss' && G.run) {
      const b = G.run.boss
      const i = bossIndex(b && b.ord === ord ? b.id : id.startsWith('hidden.') ? id : room.world)
      if (i >= 0) out.push({ key: `ub.v${i}`, rig: `ub:v${i}`, clips: ALL.slice(0, 4), scale: this.v.assets.quality === 'low' ? 0.7 : 1 })
    }
    return out
  } // prettier-ignore
  /** `cast` holds the kinds that the rooms can show, and only the own ones are answered here. */
  wants(G: GameState, C: Content, here: [string, number][], ahead: [string, number][], cast: string[], later: string[]): { now: Ask[]; next: Ask[] } {
    const a = G.run?.af?.ub
    const k = G.af?.ub
    if (!a || !k) return { now: [], next: [] }
    const now: Ask[] = []
    const s = SCALE[this.v.assets.quality]
    const page = (set: string, clips = ALL) => now.push({ key: `ub.${set}`, rig: `ub:${set}`, clips, scale: this.hero })
    const light = (row: number) => now.push({ key: `ub.fx.${row}`, rig: `ub:fx${Math.floor(row / 3)}`, clips: [String(row % 3)], scale: s })
    const R = G.run!
    for (const w of new Set([R.weapon as string, R.af!.s.reserve as string])) {
      const i = FAMILY.indexOf(w)
      if (i < 0) continue
      light(i)
    }
    const all = !!R.af!.ch?.practice || R.af!.ch?.mode === 'flight'
    const moves = new Set(all ? SPAN.map((_, i) => i) : k.moves)
    const f = (FORM_IDS as readonly string[]).indexOf(R.af!.s.active || G.af!.form)
    if (f >= 0) {
      moves.add([0, 6, 5, 1, 3, 9, 12, 11][f]!)
      light(FORM_ROW + f)
      if (f === 7) now.push({ key: 'ub.mantles', rig: 'ub:mantles', clips: ALL.slice(0, 7), scale: 1 })
    }
    if (k.cast >= 0) light(STAR_ROW)
    for (const p of new Set([...moves].map((i) => Math.floor(i / 3)))) page(`t${p}`)
    const kinds = new Set(cast.filter(isOwn).map(speciesOf))
    for (const q of R.foes) if (isOwn(q.kind)) kinds.add(speciesOf(q.kind))
    for (const q of a.fx) if (q.k === 'ally') kinds.add(Number(q.a) || 0)
    if (k.hunt) kinds.add(k.hunt.id)
    if (a.trial?.id.startsWith('den:')) kinds.add(Number(a.trial.id.slice(4)))
    for (const i of kinds) if (i >= 0) now.push(this.beast(i))
    for (const [t, o] of here) now.push(...this.place(t, o, G, C))
    return { now, next: [...later.filter(isOwn).map((x) => this.beast(speciesOf(x))), ...ahead.flatMap(([t, o]) => this.place(t, o, G, C))] }
  } // prettier-ignore

  // Once per frame

  frame(S: S) {
    const a = S.R.af?.ub
    const k = S.G.af?.ub
    this.w = a && k ? { a, k } : null
    if (!this.w) return
    if (this.waits.size > 400) this.waits.clear()
  }
  step(dt: number) {
    for (const p of this.pops) p.t += dt
    this.pops = this.pops.filter((p) => p.t < p.n)
  }
  shift(dy: number) {
    for (const p of this.pops) p.y += dy
  }
  /** Chosen colours of coat and scarf. */
  get colors(): [number, number] {
    return this.w ? [this.w.k.coat, this.w.k.scarf] : [0, 0]
  }
  /** Colour of coat and scarf as one number for the shader. */
  dye(G: GameState): number {
    const k = G.af?.ub
    return k ? k.coat + 8 * k.scarf : 0
  }
  pop(row: number, x: number, y: number, size: number, o: Partial<Pop> = {}) {
    if (this.pops.length > 24) this.pops.shift()
    this.pops.push({ row, x, y, size, rot: 0, t: 0, n: 0.42, a: 1, face: 1, ...o })
  }
  react(events: readonly GameEvent[], G: GameState) {
    const P = G.run?.p
    if (!P || !G.run?.af?.ub) return
    const { v } = this
    const fx = v.fx
    const calm = v.o.calm
    for (const e of events) {
      if (e.kind !== 'af' || !e.id.startsWith('ub.')) continue
      const [what, arg = '', more = ''] = e.id.slice(3).split(':')
      switch (what) {
        case 'pair': {
          const [i, j] = arg.split('-').map(Number)
          this.pop(i!, e.x, e.y, 5)
          this.pop(j!, e.x, e.y, 6.4, { n: 0.6, face: -1 })
          v.jolt(0.5, 5)
          break
        }
        case 'quake':
          for (const d of [-1, 0, 1]) fx.spawn('collapse', e.x + d * 1.2, e.y + 0.4, { size: 2 + e.n * 0.6, vx: d * 3 })
          v.jolt(0.35 + 0.2 * e.n, 5)
          break
        case 'part':
          fx.spawn('shatter', e.x, e.y, { size: 5, life: 0.6 })
          this.pop(STAR_ROW, e.x, e.y, 5, { n: 0.5 })
          v.jolt(0.7, 7)
          break
        case 'judge.blow':
          v.jolt(0.8, 7)
          break
        case 'power':
          this.pop(STAR_ROW, e.x, e.y, 7, { n: 0.7 })
          break
        case 'overdrive':
          fx.spawn('phaseBurst', e.x, e.y, { size: 6, tint: 0xff9d43, add: 1 })
          break
        case 'swallowed':
        case 'surfed':
        case 'turned':
          fx.spawn('parry', e.x, e.y, { size: 2.4, life: 0.3 })
          break
        case 'landed':
          for (const d of [-1, 1]) fx.spawn('dash', e.x + d * 0.6, e.y + 0.3, { size: 1.8, flip: d < 0, tint: AMBER })
          break
        case 'anchor.set':
        case 'anchor.back':
          fx.spawn('phaseBurst', e.x, e.y, { size: 3, tint: CYAN, add: 0.8 })
          break
        case 'coin':
          fx.spawn('hit', e.x, e.y, { size: 1.2, minor: true, tint: AMBER })
          break
        case 'wall':
          v.debris.burst(e.x, e.y, 3, calm ? 6 : 16)
          fx.spawn('shatter', e.x, e.y, { size: 5 })
          v.jolt(0.8, 6)
          break
        case 'seal':
          fx.spawn('bell', e.x, e.y + 1.2, { size: 3.4, life: 0.7, add: 0.5 })
          break
        case 'solved':
        case 'route':
          this.pop(STAR_ROW, e.x, e.y + 1.5, 8, { n: 1 })
          break
        case 'gate':
          fx.spawn('phaseBurst', e.x, e.y, { size: 4, tint: AMBER, add: 0.8 })
          break
        case 'den':
        case 'hunter':
        case 'legend':
          fx.spawn('phaseBurst', e.x, e.y, { size: 5, life: 0.7, tint: CORAL })
          v.jolt(0.5, 5)
          break
        case 'heal':
        case 'refill':
          fx.spawn('soul', e.x, e.y, { size: 2.6, vy: 1.5, add: 0.8 })
          break
        case 'mastered':
        case 'rank':
          this.pop(what === 'rank' ? Math.max(0, FAMILY.indexOf(arg)) : FORM_ROW + Number(arg), P.x, P.y + 0.6, 5, { n: 0.8 })
          break
        case 'move':
          if (arg === '1' || arg === '11') fx.spawn('phaseBurst', e.x, e.y, { size: 2.6, tint: CYAN, add: 0.7, minor: true })
          break
        default:
          if (what?.startsWith('foe.')) this.sign(what.slice(4), arg, e, more)
      }
    }
  } // prettier-ignore
  private sign(what: string, _arg: string, e: GameEvent, _more: string) {
    const { fx } = this.v
    if (what === 'ward' || what === 'answer') fx.spawn('shatter', e.x, e.y, { size: 1.7, tint: IVORY })
    else if (what === 'second') {
      fx.spawn('phaseBurst', e.x, e.y, { size: 6, tint: 0xff9a4d, add: 0.7 })
    } else if (what === 'open') fx.spawn('shatter', e.x, e.y, { size: 2.8 })
    else if (what === 'blink') fx.spawn('dissolve', e.x, e.y, { size: 2.4 })
    else if (what === 'rage') fx.spawn('phaseBurst', e.x, e.y, { size: 4, tint: CORAL, add: 0.6 })
    else if (what === 'stole') fx.spawn('orb', e.x, e.y, { size: 1.6, vy: 2 })
  }
  /** One frame of a painted light. `k` runs from 0 to 1. */
  light(row: number, k: number, x: number, y: number, size: number, o: Look = {}, face = 1) {
    const p = this.host.packs.get(`ub.fx.${row}`)
    if (!p) return false
    sprite(this.v.b, p, String(row % 3), { k: clamp(k, 0, 0.999) }, x, y, size, face, 1, o)
    return true
  }

  // The courier

  /** Drawing for what only this layer knows: the great power, a held charge and the traversal techniques. */
  own(S: S): Figure | null {
    if (!this.w) return null
    const { a } = this.w
    const { P, R } = S
    if (R.over === 'dead' || P.stun > 0) return null
    if (a.judge) {
      const t = a.judge.t / 108
      return held(S, t < 0.2 ? 'crouch' : t < 0.42 ? 'glow' : t < 0.5 ? 'over' : t < 0.86 ? 'blast' : 'stance', { dy: t > 0.2 && t < 0.5 ? 0.25 * Math.sin(((t - 0.2) / 0.3) * Math.PI) : 0 })
    }
    if (P.sup2) return isRelic(R.weapon) ? held(S, (['crouch', 'glow', 'over', 'blast', 'slam', 'stance'] as const)[Math.min(5, Math.floor((P.sup2.t / 60) * 6))]!) : null
    if (P.atk || this.host.busy) return null
    if (a.charge > 0 || (a.hold > 14 && P.sup !== null)) return held(S, 'glow')
    if (a.move < 0 || a.mt <= 0) return null
    const m = MOVE[a.move]!
    const f = (m.row % 3) * 4 + m.at(S, a, 1 - a.mt / SPAN[a.move]!)
    return { set: `t${Math.floor(m.row / 3)}`, frame: String(f), hang: m.hang, rot: (m.rot?.(S, a) ?? 0) * P.g, dx: 0, dy: 0, face: P.face }
  } // prettier-ignore
  /** Cloth and light of a form around a figure of these pages. */
  cloak(S: S, x: number, feet: number, face: number, g: number, front: boolean) {
    const id = S.R.af!.s.active
    const i = (FORM_IDS as readonly string[]).indexOf(id)
    if (i < 0 || !this.w) return
    const { v } = this
    const y = feet + g * 0.95
    if (front) {
      if (i < 7 || v.o.calm) return
      for (let j = 0; j < 7; j++) {
        const t = j * 0.898 + v.time * 1.2
        v.kit('glow', x + Math.cos(t) * 1.5, y + 0.2 + Math.sin(t) * 1.2, 0.7, 0.7, { tint: FORM_LIGHT[j]!, a: 0.8, add: 1 })
      }
      return
    }
    v.kit('glow', x, y, 3.4, 3.4, { tint: FORM_LIGHT[i]!, a: 0.34, add: 1 })
    // The seven sins wear the cloth of their own rigs. The eighth form borrows all seven in turn.
    const p = i === 7 ? this.host.packs.get('ub.mantles') : null
    if (!p) return
    sprite(v.b, p, String(Math.floor(v.time * 2) % 7), { t: v.time * 120 }, x - face * 0.55, y - g * 0.1, 1.5, face, g)
  } // prettier-ignore
  /** Light of a swing over its true strike area. Returns true when the older arcs are not wanted. */
  arc(S: S, key: string, k: number, cx: number, cy: number, size: number, rot: number, face: number): boolean {
    if (!this.w) return false
    const w = FAMILY.indexOf(S.R.weapon as string)
    const slot = slotOfKey(key)
    if (w < 0 || slot < 0) return false
    const q = ARC[slot]!
    const at = S.P.atk?.ay ?? 0
    const tilt = at ? 0 : ((q.rot * Math.PI) / 180) * face
    // Quick strokes stay small. Finishers and charges may fill the strike area.
    const big = clamp(size * q.k, 2, [0, 1, 13, 14, 15, 16].includes(slot) ? 3.4 : 5.2)
    const n = this.v.o.calm ? 1 : (q.n ?? 1)
    let ok = false
    for (let i = 0; i < n; i++) {
      const u = clamp(k * (1 + 0.15 * (n - 1)) - i * 0.15, 0, 0.999)
      const dir = q.back && i % 2 ? -face : face
      ok = this.light(w, 0.12 + u * 0.88, cx + (q.dx ?? 0) * face + (q.back && i % 2 ? -size * 0.6 * face : 0), cy + i * 0.25, big * (1 + i * 0.12), { rot: rot + tilt * (i % 2 ? -0.6 : 1), a: 0.8 - i * 0.2, flipY: !!q.flip }, dir) || ok
    }
    return ok
  } // prettier-ignore

  /** Ropes, marks and everything of the courier that acts on its own. */
  around(S: S, x: number, y: number) {
    const w = this.w
    if (!w) return
    const { v } = this
    const { a } = w
    const { P, R } = S
    const t = v.time
    if (a.rope) {
      v.line(x + P.face * 0.25, y + P.g * 0.75, a.rope.x, a.rope.y, 0.1, RED, 0.95)
      v.line(x + P.face * 0.25, y + P.g * 0.75, a.rope.x, a.rope.y, 0.035, 0xff9a90, 0.9)
      v.kit('ring', a.rope.x, a.rope.y, 0.7, 0.7, { tint: AMBER, a: 0.9 })
    }
    if (a.anchor && a.anchor.ord === R.ord) {
      const q = a.anchor
      v.kit('ring', q.x, q.y, 1.7 + 0.15 * Math.sin(t * 5), 1.7 + 0.15 * Math.sin(t * 5), { tint: CYAN, a: 0.9 })
      v.rig('courier', { clip: 'idle', t: 0 }, q.x, q.y - q.g * HY, P.face, q.g, { tint: CYAN, a: 0.35, gray: 1 })
    }
    if (a.boost > 0) {
      v.kit('glow', x, y, 3, 3, { tint: 0xff9d43, a: 0.4 + (v.o.calm ? 0 : 0.12 * Math.sin(t * 12)), add: 1 })
      v.fill(x - 0.7, y + P.g * 1.35, x - 0.7 + 1.4 * Math.min(1, a.boost / 600), y + P.g * 1.35 + 0.07, 0xffa24d, 1)
    }
    if (a.charge > 0 || a.hold > 14) {
      const n = a.charge > 0 ? a.charge : Math.floor(a.hold / 40)
      const full = Math.min(1, a.hold / 120)
      v.kit('glow', x, y, 1.6 + full * 2.2, 1.6 + full * 2.2, { tint: AMBER, a: 0.35 + 0.35 * full, add: 1 })
      for (let i = 0; i < 3; i++) v.kit('hex', x - 0.45 + i * 0.45, y + P.g * 1.55, 0.34, 0.34, { tint: i < n ? AMBER : 0x8b97a5, a: i < n ? 1 : 0.5 })
    }
    if (a.stored > 0) for (let i = 0; i < a.stored; i++) v.kit('dot', x + Math.cos(t * 3 + i * 1.3) * 1.1, y + Math.sin(t * 3 + i * 1.3) * 1.1, 0.26, 0.26, { tint: 0xd35bd8, a: 1 })
    if (a.slow > 0) v.kit('ring', x, y, 13, 13, { tint: 0xcbb7ff, a: 0.35 * Math.min(1, a.slow / 40) })
    if (a.mt > 0 && [5, 9, 1].includes(a.move) && !v.o.calm)
      for (let i = 1; i < 5; i++) v.kit('dot', x - P.face * (0.5 + i * 0.55), y - P.g * 0.72, 0.34 - i * 0.05, 0.12, { tint: a.move === 9 ? 0xb8a4ff : AMBER, a: 0.8 - i * 0.15 })
    for (const f of R.foes) {
      const n = Math.max(a.marks[f.id] ?? 0, 0) - R.act
      if (n > 0) v.kit('hex', f.x, f.y, 1.7, 1.7, { tint: AMBER, a: Math.min(0.9, n / 60) })
      if ((a.binds[f.id] ?? 0) > R.act) {
        v.line(x, y, f.x, f.y, 0.05, RED, 0.75, 0.3)
        v.kit('ring', f.x, f.y, 1.8, 1.8, { tint: RED, a: 0.7 })
      }
    }
    for (const q of a.fx) this.one(S, q)
  } // prettier-ignore
  private one(S: S, q: Fx) {
    const { v } = this
    const { P, R } = S
    if (!v.onView(q.y, q.r + 3)) return
    const age = q.n - q.t
    const k = clamp(age / Math.max(1, q.n), 0, 1)
    const have = Math.max(0, FAMILY.indexOf(FAMILY.includes(q.a) ? q.a : (R.weapon as string)))
    const t = v.o.calm ? 0 : v.time
    switch (q.k) {
      case 'echo':
        v.kit('ring', q.x, q.y, q.r * 2 * (1.25 - 0.25 * k), q.r * 2 * (1.25 - 0.25 * k), { tint: AMBER, a: 0.25 + 0.4 * k })
        this.light(have, k, q.x, q.y, q.r * 2.3, { a: 0.3 + 0.6 * k }, q.f)
        break
      case 'smash':
        if (k > 0.35) this.light(have === 0 ? 2 : have, (k - 0.35) / 0.65, q.x, q.y + 0.4, q.r * 2.2, { a: 0.95 }, q.f)
        break
      case 'pulse':
        if (age < q.n - 22) break
        v.kit('ring', q.x, q.y, q.r * 2 * clamp(1 - q.t / 22, 0.1, 1), q.r * 2 * clamp(1 - q.t / 22, 0.1, 1), { tint: IVORY, a: 0.35 + 0.5 * (q.t / 22), add: 0.4 })
        break
      case 'glyph':
        v.kit('ring', q.x, q.y, q.r * 2, q.r * 2, { tint: AMBER, a: 0.3 + 0.5 * k })
        v.kit('hex', q.x, q.y, q.r * 1.4, q.r * 1.4, { tint: IVORY, a: 0.3 + 0.4 * k, rot: t })
        if (k > 0.6) this.light(have, (k - 0.6) / 0.4, q.x, q.y, q.r * 2.2, { a: 0.95 })
        break
      case 'well':
        v.kit('glow', q.x, q.y, q.r * 2, q.r * 2, { tint: 0x4b2a78, a: 0.6 })
        if (!this.light(11, 0.55 + 0.2 * Math.sin(t * 6), q.x, q.y, q.r * 1.5, { rot: t * 2.4 })) v.kit('ring', q.x, q.y, q.r, q.r, { tint: 0xcaa7ff, a: 0.8 })
        break
      case 'floor': {
        const a = Math.min(1, q.t / 60)
        v.fill(q.x - q.r, q.y - 0.24, q.x + q.r, q.y, INK, 0.8 * a)
        v.fill(q.x - q.r, q.y - 0.09, q.x + q.r, q.y, 0x9feaff, 0.95 * a)
        break
      }
      case 'thread':
        v.line(P.x, P.y, q.x, q.y, 0.06, RED, 0.9 * (1 - k))
        v.kit('ring', q.x, q.y, 1.5, 1.5, { tint: RED, a: 0.8 * (1 - k) })
        break
      case 'ribbon':
        this.light(have, 0.3 + 0.35 * (0.5 + 0.5 * Math.sin(t * 8)), q.x, q.y, 2.6, { rot: t * 5 * q.f, a: 0.9 }, q.f)
        v.line(P.x, P.y + 0.3, q.x, q.y, 0.08, RED, 0.8)
        break
      case 'ally': {
        const id = Number(q.a) || 0
        const p = this.host.packs.get(`ub.c${id}`)
        const o: Look = { tint: 0xb8f6ff, a: 0.72 * Math.min(1, q.t / 40), gray: 0.55 }
        if (!p) v.kit('glow', q.x, q.y, 2, 2, { tint: CYAN, a: 0.8, add: 1 })
        else this.beastAt(p, age % 45 < 14 ? 'attack' : 'move', { t: v.time * 120 }, q.x, q.y, SPECIES[id]!.fly, q.f, 1, o)
        break
      }
      case 'double': {
        const feet = q.y - P.g * HY
        const o: Look = { tint: q.a === 'mirror' ? 0xffd7f2 : 0xa8e8ff, a: 0.5 * Math.min(1, q.t / 30), gray: 0.5 }
        if (!this.last || !put(v.b, this.host.packs, this.last, q.x, feet, P.face, P.g, o)) v.rig('courier', P.sup === null ? { clip: 'fall', t: v.time * 120 } : Math.abs(P.vx) > 1 ? { clip: 'run', t: R.act } : { clip: 'idle', t: v.time * 120 }, q.x, feet, P.face, P.g, o)
        break
      }
      case 'bolt':
        this.bolt(q, have, t)
        break
      case 'judge':
        this.scene(S, q)
        break
    }
  } // prettier-ignore
  private bolt(q: Fx, w: number, t: number) {
    const { v } = this
    const rot = Math.atan2(q.vy, q.vx)
    const face = q.vx < 0 ? -1 : 1
    v.line(q.x, q.y, q.x - q.vx * 0.05, q.y - q.vy * 0.05, 0.12, AMBER, 0.5, 0, 1)
    if (q.a === 'coin') return v.object('coin', q.x, q.y, 0.9, { rot: t * 11 })
    if (q.a === 'razor') {
      if (!this.light(11, 0.4, q.x, q.y, 1.7, { rot: -t * 16 })) v.kit('ring', q.x, q.y, 1, 1, { tint: IVORY, a: 1 })
      return
    }
    if (q.a === 'fang' && this.light(14, 0.3 + 0.3 * Math.sin(t * 14), q.x, q.y, 1.7, { rot: face < 0 ? rot - Math.PI : rot }, face)) return
    if (q.a === 'lance' && this.light(5, 0.5, q.x, q.y, 2.4, { rot: face < 0 ? rot - Math.PI : rot }, face)) return
    v.kit('glow', q.x, q.y, 1.5, 1.5, { tint: AMBER, a: 0.8, add: 1 })
    if (!this.light(w, 0.1, q.x, q.y, 1.6, { rot: face < 0 ? rot - Math.PI : rot }, face)) v.clip('orb', q.t / 4, q.x, q.y, 1.1)
  } // prettier-ignore
  /** An ultimate darkens the room, gathers its light behind the courier and lets it go toward the enemies. */
  private scene(S: S, q: Fx, back = false) {
    const { v } = this
    const j = this.w!.a.judge
    const t = 1 - q.t / q.n
    const row = j && j.form >= 0 ? FORM_ROW + j.form : Math.max(0, FAMILY.indexOf(S.R.weapon as string))
    const x = S.P.x
    const y = S.P.y
    const size = lerp(6, 13, clamp((t - 0.2) / 0.5, 0, 1))
    const at = clamp(x + S.P.face * (t < 0.5 ? 0 : 3 * Math.min(1, (t - 0.5) * 5)), -8, 8)
    const a = t < 0.9 ? 1 : (1 - t) * 10
    if (back) {
      if (!this.light(row, t < 0.24 ? 0.05 : t < 0.5 ? 0.3 : t < 0.84 ? 0.6 : 0.9, at, y + 1.6, size, { a: 0.95 * a }, S.P.face)) v.kit('ring', x, y, size, size, { tint: AMBER, a: 0.8 * a })
      return
    }
    for (const b of [54, 66, 78]) {
      const u = (q.n - q.t - b) / 24
      if (u > 0 && u < 1) v.kit('ring', x, y, 18 * u + 2, 18 * u + 2, { tint: IVORY, a: 0.7 * (1 - u), add: 0.4 })
    }
  } // prettier-ignore
  /** The darkening and the painted light lie behind the figures, so neither the courier nor a warning is ever covered. */
  dim(S: S, x: number, y: number) {
    const j = this.w?.a.judge
    if (!j) return
    const k = Math.min(1, j.t / 18, (108 - j.t) / 14)
    const { v } = this
    v.fill(x - v.vw, y - v.vh, x + v.vw, y + v.vh, 0x080d18, (v.o.calm ? 0.35 : 0.62) * Math.max(0, k))
    for (const q of this.w!.a.fx) if (q.k === 'judge') this.scene(S, q, true)
  }

  // Creatures

  /** Draws one of the four drawings. Walkers stand on their feet, fliers hang by their middle. */
  private beastAt(p: Pack, clip: string, q: Time, x: number, y: number, fly: boolean, face: number, g: number, o: Look, grow = 1) {
    const c = p.clips[clip]
    if (!c) return
    const i = q.k !== undefined ? 0 : Math.floor(((q.t ?? 0) * c.fps) / 120) % c.frames.length
    const f = c.frames[i]!
    const tall = f.off[3] * (f.size ?? 1) * grow
    // The painted feet may hang a little below the pivot, so the whole visible box is used.
    const low = (f.off[1] + f.off[3] - f.pivot[1]) * (f.size ?? 1) * grow
    sprite(this.v.b, p, clip, q, x, fly ? y + g * (low - tall / 2) : y, grow, face, g, o)
  } // prettier-ignore
  private tall(id: number): number {
    const f = this.host.packs.get(`ub.c${id}`)?.clips.idle?.frames[0]
    return f ? f.off[3] * (f.size ?? 1) : SPECIES[id]!.body[1]
  }
  foe(S: S, f: Foe, x: number, y: number): boolean {
    const w = this.w
    if (!isOwn(f.kind)) return false
    const { v } = this
    const id = speciesOf(f.kind)
    const s = SPECIES[id]!
    const g = S.geo.g
    const h = BODIES.get(f.kind)?.[1] ?? s.body[1]
    const feet = y - (g * h) / 2
    const high = Math.max(h, this.tall(id))
    const top = s.fly ? y + g * (high / 2 + 0.55) : feet + g * (high + 0.55)
    if (f.tag === 'perch') {
      // A living stepping stone: a calm creature with a mark that says so.
      const p = this.host.packs.get(`ub.c${id}`)
      const bob = v.o.calm ? 0 : Math.sin(v.time * 2 + f.x) * 0.08
      v.kit('ring', x, y, 1.9, 1.9, { tint: AMBER, a: 0.7 })
      if (p) this.beastAt(p, 'move', { t: v.time * 90 + f.x * 20 }, x, y + bob, true, f.x > 0 ? -1 : 1, g, {}, 0.8)
      return true
    }
    if (!w) return true
    const { a } = w
    const b = a.minds[f.id]
    const way = b ? wayOf(s, b) : s.ways[0]!
    const tint = AVOID.has(way) ? CORAL : IVORY
    const away = hidden(S, f)
    const n = warnOf(S, f)
    if (f.mode === 'tell' || (f.mode === 'act' && f.t < 26 && (way === 'burrow' || way === 'hunt'))) {
      const k = f.mode === 'tell' ? f.t / n : 1
      const l = lineOf(S, f)
      for (const q of marks(S, f)) v.warn(q, k, tint)
      if (l) v.strip(l[0], l[1], l[2], l[3], way === 'pull' ? 0.7 : 0.5, k, tint)
      else if (AIMED.has(way)) {
        const d = Math.atan2(f.ly - f.y, f.lx - f.x)
        v.line(f.x, f.y, f.x + Math.cos(d) * 12, f.y + Math.sin(d) * 12, 0.08, IVORY, 0.35 + 0.5 * k, 0.8)
      }
      v.glyph(!AVOID.has(way), x, top + g * 0.5, k)
      v.kit('glow', x, y, high * 1.3, high * 1.3, { tint: tint === CORAL ? 0xff5a30 : AMBER, a: 0.18 + 0.3 * k, add: 1 })
    } else if (f.mode === 'act' && !away) for (const q of marks(S, f)) v.warn(q, 1, tint, true)
    if (away) {
      // Below the ground only the moving earth can be seen, and a phantom leaves a faint outline.
      if (way === 'burrow' && f.mode === 'act') {
        v.clip('collapse', v.time * 9, x, f.sy + g * 0.35, 1.8, { a: 0.9 })
        return true
      }
    }
    const p = this.host.packs.get(`ub.c${id}`)
    if (!p) {
      v.kit('glow', x, y, high, high, { tint: 0x9fb6d8, a: 0.6 })
      return true
    }
    if (!s.fly) v.kit('glow', x, f.sy + g * 0.04, s.body[0] * 1.5, 0.3, { tint: 0, a: 0.5 })
    const t = v.time * 120 + id * 17
    const moving = f.mode === 'move' && Math.abs(f.x - f.px) > 0.002
    const clip = f.mode === 'tell' ? 'tell' : f.mode === 'act' ? 'attack' : moving || s.fly ? 'move' : 'idle'
    const calm = v.o.calm
    const breath = calm ? 0 : Math.sin(v.time * (moving ? 9 : 2.4) + id) * (moving ? 0.035 : 0.014)
    const k = f.mode === 'tell' ? f.t / n : 0
    // Four drawings carry each creature, so weight comes from the body: it gathers, lunges, sways and staggers.
    const rot = f.mode === 'stagger' ? 0.2 * -f.face * g : f.mode === 'tell' ? 0.1 * k * f.face * g : f.mode === 'act' ? -0.09 * f.face * g : moving && !calm ? Math.sin(v.time * 9 + id) * 0.035 : 0
    const jit = f.hurtT > 7 && !calm ? Math.sin(f.hurtT * 3) * 0.06 : f.mode === 'tell' && k > 0.7 && !calm ? Math.sin(v.time * 60) * 0.03 : 0
    const rage = s.trait === 'enrage' && f.hp < f.max * 0.45
    const o: Look = {
      rot, flash: f.hurtT > 6 ? 0.5 : 0, a: away ? 0.28 : 1, gray: f.mode === 'stagger' ? 0.45 : 0,
      ...((a.slow > 0 || (a.stuns[f.id] ?? 0) - 200 > S.R.act) && f.mode === 'stagger' ? { tint: 0xc9dcff } : rage ? { tint: 0xffb8a4 } : {}),
    }
    if ((rage || b?.two) && !calm) v.kit('glow', x, y, high * 1.2, high * 1.2, { tint: CORAL, a: 0.25, add: 1 })
    this.beastAt(p, clip, { t }, x + jit, s.fly ? y + (calm ? 0 : Math.sin(v.time * 3 + id) * 0.06) : feet, s.fly, f.face, g, o, 1 + breath)
    // A raised shield, a stance that answers and a shell are always marked in the same way.
    if (s.trait === 'brace' && b && b.guard > 0) v.line(x + f.face * (s.body[0] / 2 + 0.25), y - h * 0.45, x + f.face * (s.body[0] / 2 + 0.25), y + h * 0.45, 0.13, IVORY, 0.95)
    if (way === 'parry' && f.mode === 'act' && b?.got === 0) v.kit('ring', x + f.face * 0.4, y, high * 1.1, high * 1.1, { tint: IVORY, a: 0.95 })
    if (s.rank && f.mode !== 'stagger') this.crown(x, top + g * (f.mode === 'tell' ? 1.6 : 0.55), s.rank)
    if (f.mode === 'stagger') for (const i of [0, 1, 2]) v.kit('dot', x + Math.cos(v.time * 4 + i * 2.1) * 0.5, top + Math.sin(v.time * 4 + i * 2.1) * 0.12, 0.16, 0.16, { tint: AMBER, a: 0.95 })
    v.after.quiet.foe(S, f, x, y)
    return true
  } // prettier-ignore
  /** Rank above a great creature: one bar for a keeper, two for a hunter, a star for a legend. */
  private crown(x: number, y: number, rank: number) {
    const { v } = this
    if (rank === 3) return void v.kit('hex', x, y, 0.55, 0.55, { tint: AMBER, a: 0.95 })
    for (let i = 0; i < rank; i++)
      v.kit('arrow', x, y + i * 0.24, 0.5, 0.32, { tint: rank === 2 ? CORAL : AMBER, a: 0.95 })
  }
  /** Health line of a great creature is as wide as its body. */
  bar(S: S, f: Foe, x: number, y: number): boolean {
    if (!this.w || !isOwn(f.kind) || f.tag === 'perch') return false
    const s = SPECIES[speciesOf(f.kind)]!
    if (f.hp >= f.max && !s.rank) return true
    const { v } = this
    const g = S.geo.g
    const top = s.fly
      ? y + (g * this.tall(s.id)) / 2
      : y - (g * s.body[1]) / 2 + g * Math.max(s.body[1], this.tall(s.id))
    const wide = s.rank ? 1.6 : 0.7
    v.fill(x - wide, top + g * 0.12, x + wide, top + g * 0.26, INK, 0.85)
    v.fill(
      x - wide,
      top + g * 0.12,
      x - wide + (2 * wide * Math.max(0, f.hp)) / f.max,
      top + g * 0.26,
      s.rank ? AMBER : CORAL,
      1,
    )
    return true
  }

  // Guardians

  /** The last form of a guardian has its own drawings. Returns true when they replaced the older ones. */
  boss(S: S, b: Boss, x: number, y: number): boolean {
    const w = this.w
    if (!w) return false
    const i = bossIndex(b.id)
    const p = this.host.packs.get(`ub.v${i}`)
    if (i < 0 || !p || !lastForm(S, b)) return false
    const { v } = this
    const h = hiddenId(b) ? S.R.af!.hb : null
    const mode = h?.mode ?? b.mode
    const t = h && mode !== 'dead' ? h.t : b.t
    const n = Math.max(1, h?.n ?? b.n)
    // The change of form is seen: the older body burns away and the new one steps out of its light.
    if (mode === 'phase' && t < n * 0.45) {
      v.kit('glow', x, y, b.size * 3 * (t / n + 0.4), b.size * 3 * (t / n + 0.4), { tint: AMBER, a: 0.8 * (t / n) * 2, add: 1 })
      return false
    }
    const k = clamp(t / n, 0, 1)
    const calm = v.o.calm
    const frame = mode === 'dead' ? '3' : mode === 'tell' ? '1' : mode === 'act' ? '2' : mode === 'stagger' ? '3' : '0'
    const f = p.clips[frame]!.frames[0]!
    const size = Math.max(7.2, b.size * 2.05) * (1 + (calm ? 0 : 0.012 * Math.sin(v.time * 2)))
    const float = FLOATS.has(b.id)
    const base = float ? y - size * 0.4 : y - b.size / 2
    const a = mode === 'dead' ? 1 - clamp((b.t - 110) / 40, 0, 1) : 1
    const born = mode === 'phase' ? clamp((k - 0.45) / 0.4, 0, 1) : 1
    if (b.y - b.size / 2 < b.by + 8) v.kit('glow', x, b.by + 0.06, size * 0.8, 0.5, { tint: 0, a: 0.6 * a })
    if (mode !== 'dead') v.kit('glow', x, base + size * 0.45, size * 1.1, size * 1.1, { tint: 0xffa040, a: 0.2 + (calm ? 0 : 0.05 * Math.sin(v.time * 3)), add: 1 })
    const rot = mode === 'tell' ? 0.05 * k * b.face : mode === 'act' ? -0.05 * b.face : 0
    sprite(v.b, p, frame, { k: 0 }, x + (mode === 'act' && !calm ? b.face * 0.35 * Math.sin(k * Math.PI) : 0), base, size, b.face, 1, { a, rot, flash: b.hurtT > 4 ? 0.35 : 1 - born })
    void f
    if (mode === 'stagger') v.kit('ring', x, y, 6, 6, { tint: CYAN, a: 0.5 + 0.3 * Math.sin(v.time * 6) })
    return true
  } // prettier-ignore
  /** Three marks show the parts that can still break. */
  parts(S: S, b: Boss, x: number) {
    const w = this.w
    const l = w?.a.parts
    if (!l || ['intro', 'phase', 'dead'].includes(b.mode)) return
    const { v } = this
    PART_AT.forEach(([dx, dy], i) => {
      const px = x + dx * b.size * b.face
      const py = b.y - b.size / 2 + dy * b.size
      if (l[i]! <= 0) return v.kit('glow', px, py, 1.3, 1.3, { tint: 0xff7847, a: 0.75, add: 1 })
      if (Math.abs(S.P.x - b.x) > 9) return
      v.kit('ring', px, py, 0.62, 0.62, { tint: AMBER, a: 0.75 })
      if (i !== 1) v.kit('arrow', px, py, 0.3, 0.3, { rot: i ? 0 : Math.PI, tint: IVORY, a: 0.95 })
      else v.kit('dot', px, py, 0.2, 0.2, { tint: IVORY, a: 0.95 })
    })
  }

  // Projectiles

  shot(q: Shot, x: number, y: number): boolean {
    if (!q.art.startsWith('ub')) return false
    const { v } = this
    const t = v.o.calm ? 0 : v.time
    const tint = q.parry ? IVORY : CORAL
    const boxed = { x0: x - q.w / 2, x1: x + q.w / 2, y0: y - q.h / 2, y1: y + q.h / 2 }
    if (q.wait > 0) {
      const id = Number(q.id ?? 0) || Math.round(q.x * 1000 + q.y * 7)
      const full = Math.max(this.waits.get(id) ?? 0, q.wait)
      this.waits.set(id, full)
      const k = 1 - q.wait / full
      if (q.form === 'box') v.warn(boxed, k, tint)
      else if (q.form === 'line') v.strip(q.x, q.y, q.x2, q.y2, q.w, k, tint)
      else {
        v.kit('ring', x, y, 1 + (1 - k) * 1.4, 1 + (1 - k) * 1.4, { tint, a: 0.5 + 0.5 * k })
        const l = Math.hypot(q.vx, q.vy) || 1
        v.line(x, y, x + (q.vx / l) * 5, y + (q.vy / l) * 5, 0.07, tint, 0.4 + 0.4 * k, 0.6)
      }
      return true
    }
    const spin = Math.atan2(q.vy, q.vx)
    const glow = (c: number, r = 1.8) => v.kit('glow', x, y, r, r, { tint: c, a: 0.65, add: 1 })
    switch (q.art.slice(3)) {
      case 'web':
        for (let i = 0; i < 3; i++) v.kit('hex', x, y, q.w * (0.5 + i * 0.35), q.w * (0.5 + i * 0.35), { tint: 0xe9f2ff, a: 0.9 - i * 0.2, rot: t * 2 })
        for (let i = 0; i < 3; i++) v.line(x + Math.cos(i * 1.05 + t * 2) * q.w * 0.6, y + Math.sin(i * 1.05 + t * 2) * q.w * 0.6, x - Math.cos(i * 1.05 + t * 2) * q.w * 0.6, y - Math.sin(i * 1.05 + t * 2) * q.w * 0.6, 0.04, 0xffffff, 0.8)
        return true
      case 'lob':
        glow(0xffb060)
        v.object('bile', x, y, 1.1, { tint: 0xffd2a0, rot: t * 5 })
        return true
      case 'quake':
        v.warn(boxed, 1, CORAL, true)
        v.clip('collapse', q.t / 4, x, y + 0.2, 1.8, { flipX: q.vx < 0 })
        return true
      case 'burst':
        v.warn(boxed, 1, CORAL, true)
        v.clip('collapse', q.t / 2, x, y + 0.2, Math.max(q.w, q.h) * 1.3)
        v.kit('fade', x, y, q.w, q.h, { tint: 0xffa860, a: 0.7, flipY: true, add: 0.6 })
        return true
      case 'beam':
        v.line(q.x, q.y, q.x2, q.y2, q.w * 2.2, 0xffb060, 0.35, 0, 1)
        v.line(q.x, q.y, q.x2, q.y2, q.w, 0xff9a50, 0.95)
        v.line(q.x, q.y, q.x2, q.y2, q.w * 0.35, 0xffffff, 0.95)
        return true
      case 'heart':
        glow(0xff7fa8)
        v.object('plume', x, y, 1, { tint: 0xff9ab8, rot: spin - Math.PI / 4 })
        return true
      case 'thorn':
        v.object('dart', x, y, 1.3, { rot: spin - Math.PI / 2, tint: 0xc8e69a })
        return true
      case 'rain':
        glow(0x8fc8ff, 1.5)
        v.object('shard', x, y, 1.2, { rot: spin + Math.PI / 2 })
        return true
      case 'fire':
        glow(0xff8a4a, 2.2)
        v.object('flame', x, y, 1.4, { rot: t * 4 })
        return true
      case 'coin':
        v.object('coin', x, y, 0.95, { rot: t * 8 })
        return true
      case 'prism':
        glow(0xc9b3ff, 2)
        v.kit('hex', x, y, 1.1, 1.1, { tint: 0xffffff, a: 1, rot: t * 4 })
        v.kit('hex', x, y, 0.7, 0.7, { tint: 0xff9ad0, a: 1, rot: -t * 4 })
        return true
      case 'razor':
        v.object('crescent', x, y, 1.6, { rot: t * 13 })
        return true
      case 'echo':
        v.kit('ring', x, y, 1.9, 1.9, { tint: AMBER, a: 0.9 })
        v.rig('courier', { clip: 'dash', k: 0.5 }, x, y - 0.7, q.vx < 0 ? -1 : 1, 1, { tint: 0xffb8a0, a: 0.8, gray: 1 })
        return true
      default:
        glow(q.parry ? 0xffd27d : 0xff7a5a)
        v.clip('orb', t * 12, x, y, Math.max(q.w, 0.6) * 2, { rot: spin })
        return true
    }
  } // prettier-ignore

  // Rooms

  private stand(p: Pack | null, frame: string, x: number, fy: number, tall: number, o: Look = {}, face = 1, wide = 0) {
    const f = p?.clips[frame]?.frames[0]
    if (!p || !f) return false
    const size = Math.min(tall / f.off[3], wide ? wide / f.off[2] : Infinity)
    sprite(this.v.b, p, frame, { k: 0 }, x - (f.off[0] + f.off[2] / 2 - f.pivot[0]) * size * face, fy + (f.off[1] + f.off[3] - f.pivot[1]) * size, size, face, 1, o)
    return true
  } // prettier-ignore
  private word(text: string, x: number, y: number, h: number, tint: number, a = 1) {
    this.host.text(text, x, y, h, tint, a)
  }
  /** Everything of this layer that stands in a room, behind the figures. */
  dress(S: S, g: Geo, ord: number) {
    const w = this.w
    if (!w || ord !== S.R.ord) return
    const { k, a } = w
    const { v } = this
    const id = g.room.id
    const list = spots(S)
    const here = circleHere(S)
    for (const q of list) if (v.onView(q.fy, 4)) this.spot(S, q, k, a, here?.c ?? 0)
    if (id === 'ub.home') this.home(g, k)
    const floor = g.plats[0]!.y
    const gates = here?.part === 'run' && ord >= SIDE ? TRACKS[here.c]!.gates : id === 'ub.flight' ? FLIGHT : null
    if (gates) {
      const at = a.trial?.gates ?? 0
      gates.forEach(([x, up], i) => {
        const y = floor + up
        if (!v.onView(y, 3)) return
        const past = i < at
        const now = i === at
        const r = now ? 3.4 + (v.o.calm ? 0 : 0.2 * Math.sin(v.time * 4)) : 3
        v.kit('ring', x, y, r, r, { tint: past ? 0x7fe0a0 : now ? AMBER : IVORY, a: past ? 0.35 : now ? 0.95 : 0.45 })
        this.word(String(i + 1), x, y, now ? 0.9 : 0.7, past ? 0x7fe0a0 : IVORY, past ? 0.4 : 0.9)
      })
      const next = gates[at]
      if (next && !v.onView(floor + next[1], -1)) {
        const up = floor + next[1] > S.P.y
        v.kit('arrow', next[0], S.R.cam + (up ? 1 : -1) * (v.vh / 2 - 1.2), 1.2, 1, { rot: up ? Math.PI : 0, tint: AMBER, a: 0.95 })
      }
    }
  } // prettier-ignore
  /** A brass frame in the wall. `open` shows a stair behind it. */
  private frame2(x: number, fy: number, open: boolean, tint: number, tall = 2.9) {
    const { v } = this
    const w = tall * 0.62
    v.fill(x - w / 2 - 0.16, fy, x + w / 2 + 0.16, fy + tall + 0.16, 0x4a3417, 1)
    v.fill(x - w / 2 - 0.08, fy, x + w / 2 + 0.08, fy + tall + 0.08, 0xd6a95a, 1)
    v.fill(x - w / 2, fy, x + w / 2, fy + tall, open ? 0x0b0f19 : 0x7a5526, 1)
    if (open) {
      for (let i = 0; i < 5; i++) v.fill(x - w / 2 + i * w * 0.1, fy + tall * (0.42 - i * 0.09), x + w / 2 - i * w * 0.1, fy + tall * (0.48 - i * 0.09), 0x3b4a63, 0.9 - i * 0.14)
      v.kit('glow', x, fy + tall * 0.4, w * 1.6, tall, { tint, a: 0.4, add: 1 })
      return
    }
    v.kit('hex', x, fy + tall / 2, w * 0.95, w * 0.95, { tint: 0xf2cf86, a: 0.95 })
    v.kit('ring', x, fy + tall / 2, w * 0.7, w * 0.7, { tint: 0x3a2812, a: 0.9 })
    for (const [i, j] of [[-1, 0.12], [1, 0.12], [-1, 0.88], [1, 0.88]] as const) v.kit('dot', x + i * w * 0.4, fy + tall * j, 0.16, 0.16, { tint: 0xf7dfa6, a: 1 })
  } // prettier-ignore
  private spot(S: S, q: Spot, k: Vault, a: Post, c: number) {
    const { v } = this
    const { x, fy } = q
    const t = v.o.calm ? 0 : v.time
    const near = Math.hypot(x - S.P.x, fy + HY - S.P.y) < 2.2
    const home = this.host.packs.get('ub.home')
    const n = Number(q.p ?? 0)
    const pulse = 0.5 + (v.o.calm ? 0 : 0.18 * Math.sin(v.time * 3))
    switch (q.kind) {
      case 'ub.mural': {
        const read = k.decoded.includes(n)
        v.fill(x - 0.95, fy, x + 0.95, fy + 2.5, 0x2a3040, 1)
        v.fill(x - 0.85, fy + 0.1, x + 0.85, fy + 2.4, read ? 0x54607a : 0x434b60, 1)
        v.fill(x - 1.1, fy + 2.4, x + 1.1, fy + 2.62, 0x6d7993, 1)
        for (let i = 0; i < 5; i++) v.fill(x - 0.6 + (i % 2) * 0.1, fy + 0.35 + i * 0.16, x + 0.55 - (i % 3) * 0.12, fy + 0.4 + i * 0.16, 0x9aa8c2, 0.55)
        if (!read) v.kit('glow', x, fy + 1.6, 3.4, 3.4, { tint: AMBER, a: pulse, add: 1 })
        this.word(SIGNS[n] ?? '', x, fy + 1.72, 0.95, read ? AMBER : IVORY)
        break
      }
      case 'ub.wall': {
        const open = k.walls.includes(n)
        this.frame2(x, fy, open, 0x8fd0ff)
        if (!open) this.word(SIGNS[n] ?? '', x, fy + 1.45, 0.62, 0x2a1c0a)
        break
      }
      case 'ub.den': {
        this.frame2(x, fy, true, CORAL, 3.1)
        const blink = t % 5 > 0.15 ? 1 : 0
        for (const s of [-0.24, 0.24]) v.kit('dot', x + s, fy + 1.95, 0.17, 0.12 * blink + 0.02, { tint: 0xffb35a, a: 0.95 })
        for (let i = 0; i < 3; i++) v.line(x + 1.15 + i * 0.16, fy + 2.3, x + 0.95 + i * 0.16, fy + 1.4, 0.05, 0xe9d3ac, 0.85)
        break
      }
      case 'ub.pass':
        this.frame2(x, fy, true, CYAN)
        break
      case 'ub.exit':
        this.frame2(x, fy, true, AMBER)
        v.kit('arrow', x, fy + 3.5, 0.55, 0.5, { tint: IVORY, a: 0.85, rot: x < 0 ? Math.PI / 2 : -Math.PI / 2 })
        break
      case 'ub.home':
        this.frame2(x, fy, true, 0xffb35a)
        if (home) this.stand(home, '6', x + 1.35, fy, 0.9)
        break
      case 'ub.run':
        v.line(x, fy, x, fy + 2.3, 0.12, 0x8a6a3a, 1)
        v.object('ribbon', x + 0.45, fy + 1.9, 1.5)
        v.kit('arrow', x, fy + 2.75, 0.7, 0.62, { rot: Math.PI, tint: k.routes.includes(n) ? 0x7fe0a0 : AMBER, a: 0.95 })
        break
      case 'ub.seal': {
        const lit = a.runes.includes(n) || k.solved.includes(c)
        v.kit('glow', x, fy + 1.3, 3, 3, { tint: lit ? AMBER : CYAN, a: lit ? 0.8 : 0.3, add: 1 })
        v.object('bell', x, fy + 0.02, 1.9, { tint: lit ? 0xffffff : 0xa8b6cc, rot: lit ? Math.sin(t * 5) * 0.08 : 0 })
        for (let i = 0; i <= n; i++) v.kit('dot', x - n * 0.14 + i * 0.28, fy + 2.35, 0.17, 0.17, { tint: lit ? AMBER : IVORY, a: 0.9 })
        break
      }
      case 'ub.parcel': {
        const open = k.solved.includes(n)
        if (home) this.stand(home, '9', x, fy, 1.35, open ? {} : { tint: 0x9aa6bd })
        if (!open) for (const s of [-1, 1]) v.line(x - 0.75, fy + (s > 0 ? 0.1 : 1.35), x + 0.75, fy + (s > 0 ? 1.35 : 0.1), 0.09, 0xb9c4d6, 0.95, 0.24)
        if (open && !k.keys.includes(12 + n)) {
          v.kit('glow', x, fy + 2.5, 3.6, 3.6, { tint: AMBER, a: 0.6, add: 1 })
          this.stand(this.host.packs.get('ub.relic'), String(n), x, fy + 1.8 + Math.sin(t * 2) * 0.08, 1.5, {}, 1, 1.8)
        }
        break
      }
      case 'ub.goal': {
        const p = this.host.packs.get('ub.moth')
        const shut = (TRACKS[n]?.lid && !a.runes.includes(8)) || (TRACKS[n]?.bell && !a.runes.includes(9) && !k.routes.includes(n))
        v.kit('glow', x, fy + 1.3, 4.4, 4.4, { tint: shut ? 0x6b7890 : AMBER, a: 0.6, add: 1 })
        if (p) this.stand(p, String(8 + (Math.floor(t * 5) % 4)), x, fy + 0.35 + Math.sin(t * 2) * 0.1, 2, shut ? { gray: 0.8, a: 0.7 } : {}, 1, 2.2)
        if (shut && TRACKS[n]?.lid) this.frame2(x, fy, false, AMBER, 2.4)
        break
      }
      case 'ub.bell':
        v.object('bell', x, fy + 0.02, 2.4)
        break
      case 'ub.star':
        this.light(STAR_ROW, 0.3 + 0.3 * (0.5 + 0.5 * Math.sin(t * 2)), x, fy + 1.4, 3.4, { rot: t * 0.3 })
        v.kit('glow', x, fy + 1.4, 5, 5, { tint: 0xc9b3ff, a: pulse, add: 1 })
        break
      case 'ub.scarf': {
        v.line(x - 0.3, fy + 2.3, x + 0.3, fy + 2.3, 0.14, 0x8a6a3a, 1)
        if (!k.keys.includes(23)) this.stand(this.host.packs.get('ub.relic'), '11', x, fy + 1.2, 1.1, {}, 1, 1.5)
        break
      }
      case 'ub.refill':
        v.object('lantern', x, fy + 1.1, 1.7)
        for (const s of [0, 1, 2]) v.kit('dot', x + (s - 1) * 0.32, fy + 0.3, 0.24, 0.34, { tint: [CORAL, 0x8fd0ff, 0xffe08a][s]!, a: 0.95 })
        break
      case 'ub.mirror':
        v.fill(x - 0.75, fy + 0.1, x + 0.75, fy + 2.9, 0xb98a45, 1)
        v.fill(x - 0.6, fy + 0.25, x + 0.6, fy + 2.75, 0x9fc4d8, 1)
        v.line(x - 0.45, fy + 0.7, x + 0.35, fy + 2.5, 0.12, 0xffffff, 0.35)
        if (Math.abs(S.P.x - x) < 3) v.rig('courier', { clip: 'idle', t: v.time * 120 }, x + (x - S.P.x) * 0.12, fy + 0.27, -S.P.face, 1, { a: 0.55, tint: 0xcfe8ff, dye: this.dye(S.G) }, 0.92)
        break
      case 'ub.train':
        v.line(x, fy, x, fy + 1.7, 0.2, 0x7a5a30, 1)
        v.line(x - 0.6, fy + 1.25, x + 0.6, fy + 1.25, 0.16, 0x7a5a30, 1)
        v.kit('dot', x, fy + 1.85, 0.7, 0.7, { tint: 0xc9a36a, a: 1 })
        v.kit('ring', x, fy + 1.1, 0.8, 0.8, { tint: RED, a: 0.9 })
        break
      case 'ub.guest':
        this.stand(this.host.packs.get('ub.visitors'), String(n), x, fy, 1.8 + (v.o.calm ? 0 : 0.012 * Math.sin(v.time * 2)), {}, S.P.x < x ? -1 : 1)
        break
    }
    if (near && q.kind !== 'ub.guest') v.kit('glow', x, fy + 1.2, 4, 4, { tint: AMBER, a: 0.16, add: 1 })
  } // prettier-ignore
  /** Furniture where the player put it. */
  private home(g: Geo, k: Vault) {
    const p = this.host.packs.get('ub.home')
    if (!p) return
    const floor = g.plats[0]!.y
    for (const [i, [x, up]] of Object.entries(k.home)) {
      const n = Number(i)
      const [tall, high] = FURNITURE[n] ?? [2, 0]
      this.stand(p, i, x, floor + Math.max(up, high), tall)
    }
  }

  // Above the figures

  /** Wind and falling ash, so the weather of a descent can be seen. The other two kinds are still air. */
  private air(kind: number) {
    if (kind !== 1 && kind !== 2) return
    const { v } = this
    const wind = kind === 1
    const n = ({ high: 42, medium: 28, low: 14 }[v.assets.quality] * v.o.particles) / 100
    // With reduced motion the marks stay where they are and only say what kind of air this is.
    const t = v.o.calm ? 0 : v.time
    const w = v.vw + 4
    const h = v.vh + 4
    const wrap = (x: number, m: number) => (((x % m) + m) % m) - m / 2
    for (let i = 0; i < n; i++) {
      const r = (k: number) => Math.abs(Math.sin((i + k) * 91.7 + 3.1) * 9301.3) % 1
      const deep = 0.5 + r(0.1) * 0.6
      const x = wrap(r(0.4) * w + t * (wind ? 15 : 0.5) * deep - v.x * deep, w)
      const y = wrap(r(0.7) * h + t * (wind ? 0.9 : -4.2) * deep - v.y * deep + (wind ? Math.sin(t * 1.3 + i) * 0.5 : 0), h)
      if (wind) v.kit('white', v.x + x, v.y + y, 2.6 * deep, 0.05, { tint: 0xffe7b8, a: 0.5 * deep, rot: 0.06 })
      else v.kit('dot', v.x + x, v.y + y, 0.17 * deep, 0.21 * deep, { tint: 0xffe7b8, a: 0.75 * deep })
    }
  } // prettier-ignore

  front(S: S) {
    if (!this.w) return
    // Rooms with a roof of their own have no weather.
    if (!/^(station|training|ub\.home|living)/.test(sideId(S))) this.air(this.w.a.weather)
    for (const p of this.pops) this.light(p.row, p.t / p.n, p.x, p.y, p.size, { rot: p.rot, a: p.a }, p.face)
  }
}
/** Height of every piece and how high it hangs. */
const FURNITURE: Record<number, [number, number]> = {
  0: [2.1, 0], 1: [1.5, 2.2], 2: [1.7, 2.1], 3: [2.3, 0], 4: [1.8, 0], 5: [0.7, 1.5], 6: [1.4, 0], 7: [1.1, 0], 8: [1.7, 2.1], 9: [1.2, 0], 10: [2.7, 0], 11: [2, 0],
} // prettier-ignore
const FLOATS = new Set(['nadir', 'echo', 'refraction', 'tidal'])
const AIMED = new Set<Way>(['shoot', 'web', 'throw', 'charm', 'flee', 'swarm', 'trap'])
