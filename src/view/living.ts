import { hiddenId } from '../afterfall/bosses.ts'
import { live } from '../afterfall/events.ts'
import { D as AF } from '../afterfall/kit/rules.ts'
import { FLOOR, LOFT, STALLS } from '../afterfall/station.ts'
import type { Content } from '../content/load.ts'
import { isRelic } from '../unbound/state.ts'
import { idle } from '../input/frame.ts'
import { approachId, doorX, LANE } from '../living/bosses.ts'
import { foeKey } from '../living/foes.ts'
import { split } from '../living/hear.ts'
import { actorAt, actors, PLACES, strangers, TARGETS, TRAIN, weather } from '../living/hub.ts'
import { SCENE_OF, lightning, planOf, plate, secretOf, type Spot, under } from '../living/places.ts'
import { PLINTHS, spaceId } from '../living/rooms.ts'
import { envelope, FIGURES, GATE, SCARVES, STEP } from '../living/scene.ts'
import { active, HEAVY } from '../living/state.ts'
import { slopeOf, waterOf } from '../living/terrain.ts'
import type { Life, Live } from '../living/types.ts'
import { context, HY, type S } from '../sim/kit.ts'
import type { Foe, GameEvent, GameState } from '../sim/types.ts'
import type { Geo } from '../world/geo.ts'
import { courierPose, type Pose } from './anim.ts'
import { sprite, type Ask, type Pack, type Time } from './atlas.ts'
import type { AfterView } from './after.ts'
import type { Look } from './batch.ts'
import { LivingScenes } from './living-scenes.ts'
import type { View } from './scene.ts'

export interface QuietOptions {
  moth: boolean
  idle: boolean
  blood: boolean
  scars: boolean
  /** Outline of the last descent that ended here. */
  shade: boolean
  numbers: 'off' | 'crit' | 'all'
  bars: 'off' | 'aim' | 'hurt' | 'all'
  odd: readonly string[]
  /** Warning colours, or 0 for the supplied ones. */
  guard: number
  avoid: number
  special: number
}
export const QUIET: QuietOptions = {
  moth: true, idle: true, blood: false, scars: true, shade: true, numbers: 'off', bars: 'hurt', odd: [], guard: 0, avoid: 0, special: 0,
} // prettier-ignore

export const AMBER = 0xffcf7d
export const IVORY = 0xfff1cf
export const CYAN = 0x55dfd7
export const CORAL = 0xff7866
export const INK = 0x0e1b29
const SCALE = { low: 0.4, medium: 0.6, high: 0.85 } as const
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
/** The same scatter in every frame, because pictures must not flicker. */
export const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}

/**
 * Gestures of the moth in the twelve drawings of the painted moth: 0 sealed, 1 opening, 2 out, 3 at rest, 4 to 7 one beat
 * of the wings, 8 to 11 with its light. `rate` is drawings per second, `rot` leans the drawing.
 */
interface Flutter { f: readonly number[]; rate?: number; rot?: (t: number) => number } // prettier-ignore
const MOTH: Record<string, Flutter> = {
  perch: { f: [3, 3, 3, 3, 3, 4, 3, 3], rate: 3 }, shelter: { f: [6] }, tumble: { f: [4, 5, 6, 7], rate: 16, rot: (t) => t * 9 }, chase: { f: [4, 5, 6, 7], rate: 18 },
  inspect: { f: [4, 5, 6, 5], rate: 12, rot: (t) => Math.sin(t * 5) * 0.2 }, fear: { f: [6, 6, 7], rate: 14 }, wake: { f: [1, 2, 2, 3], rate: 3 },
  mimic: { f: [3], rot: (t) => Math.sin(t * 2.4) * 0.3 }, gift: { f: [2] }, sleep: { f: [6, 6, 6, 6, 6, 5], rate: 1.5, rot: () => -0.2 },
  home: { f: [8, 9, 10, 11, 10, 9], rate: 7 }, guide: { f: [8, 9, 10, 9], rate: 10 }, fold: { f: [3, 2, 1, 0] }, hum: { f: [4, 5, 6, 7], rate: 12 },
  exchange: { f: [3, 3, 4, 5, 4], rate: 4 }, bow: { f: [3], rot: () => -0.5 }, letter: { f: [0] },
} // prettier-ignore
export const WINGS = { key: 'moth.quiet', rig: 'ub:moth', clips: Array.from({ length: 12 }, (_, i) => String(i)) }
/** People who stand and wave. They come from the painted residents. */
const HAND = { key: 'crowd.hand', rig: 'crowd_2', clips: ['wave0', 'wave1', 'wave2', 'rest0', 'rest1', 'rest2'] }
const POSES = ['look','adjust','play','sit','journal','sleep','dream','threat','reach','stumble','wipe','shade','cold','wind','pockets','reflection','breath','brink','firefly','awe','eat','telescope','pet','piano','read'] // prettier-ignore
const ARMED = ['draw','inspect','sheathe','victory','bank','thread','skip','surf','phantom','recoil','vault','skim','chain','sling'] // prettier-ignore
/** Pictures of `wonder` that each part of the descent uses. */
const TELLS: Record<string, string[]> = {
  lust: ['gust'], gluttony: ['decay', 'flower', 'tree'], greed: ['gaze'], wrath: ['leviathan', 'fish'], heresy: ['restore', 'book'], violence: ['tree', 'flower'],
  treachery: ['heart'], quantum: ['village', 'firefly'],
} // prettier-ignore
const HERE: Record<string, string[]> = {
  orchestra: ['note'], names: ['flower'], sunrise: ['village', 'firefly', 'seat'], recursive: ['telescope'], fisher: ['fish', 'ripples', 'spark'], sleeper: ['leviathan'],
  again: ['book'], bed: ['lamp', 'spark'], truce: ['armor'], chamber: ['note', 'book'], station: ['seat', 'meal', 'telescope', 'window', 'train', 'candles', 'flower', 'lamp', 'book', 'firefly', 'note'],
} // prettier-ignore
const ODD = ['spark', 'fish', 'clock', 'village', 'book', 'track']
const FOE = ['surrender', 'scar', 'crack', 'armor']
/** Poses of the original controller that a quiet gesture may replace. */
const CALM = new Set(['idle', 'land', 'run'])
const ONE: Record<string, number> = {
  draw: 48,
  inspect: 160,
  sheathe: 48,
  victory: 160,
  bank: 24,
  thread: 26,
  skip: 26,
  phantom: 20,
  recoil: 26,
  vault: 28,
  chain: 26,
  sling: 30,
}

interface Gesture { clip: string; at: number; n: number; loop: boolean; key: string } // prettier-ignore
interface Number_ { x: number; y: number; n: number; at: number; t: number; big: boolean; id: string } // prettier-ignore
interface Mote { x: number; y: number; vx: number; vy: number; t: number; life: number; size: number; tint: number; floor: number; hop: boolean } // prettier-ignore

/** Pictures of the living world. They read the simulation and never change it. */
export class LivingView {
  readonly v: View
  readonly host: AfterView
  readonly scenes: LivingScenes
  o: QuietOptions = QUIET
  /** Present rules and progress, or null where the living world is absent. */
  w: { k: Life; a: Live } | null = null
  private last = -1
  private edge = new Map<string, boolean>()
  private rest = new Map<string, number>()
  private gesture: Gesture | null = null
  private arm: Gesture | null = null
  private pal = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    face: 1,
    ready: false,
    blast: 0,
    tap: 0,
    gift: 0,
    hint: -1e9,
    where: '',
    bow: 0,
  }
  private nums: Number_[] = []
  private motes: Mote[] = []
  private push = new Map<string, { t: number; dx: number; n: number }>()
  private glow = 1
  private storm = 0
  private wet = false
  private tread = 0
  private prints: { ord: number; x: number; y: number; t: number }[] = []
  private bought = ''
  private kicks: { x: number; y: number; t: number }[] = []
  private burns: { ord: number; x: number; y: number }[] = []
  /** Landings since the approach of the choir began. */
  lands = 0
  private room = ''
  constructor(v: View, host: AfterView) {
    this.v = v
    this.host = host
    this.scenes = new LivingScenes(this)
  }
  reset() {
    this.nums = []
    this.motes = []
    this.push.clear()
    this.edge.clear()
    this.gesture = this.arm = null
    this.pal.ready = false
    this.burns = []
  }

  // What has to be loaded

  private part(C: Content, tid: string, G: GameState): Ask[] {
    const s = SCALE[this.v.assets.quality]
    const id = tid.split('/').pop()!
    const [a = '', b = ''] = id.split('.')
    const out: Ask[] = []
    const won = (key: string, clips: string[] | undefined) => clips?.length && out.push({ key: `won.${key}`, rig: 'wonder', clips, scale: s })
    if (id === 'station') won('station', HERE.station)
    else if (a === 'living') {
      won(b, HERE[b])
      if (b === 'names') {
        const got = G.af!.p.letters
        if (got.length) out.push({ key: 'obj.names', rig: 'objects', clips: got.map((v) => `garden.${v}`), scale: s })
      }
      if (b === 'mothcity') out.push({ key: 'obj.moths', rig: 'objects', clips: ['window.lit'], scale: s })
    } else if (a === 'approach') {
      out.push({ key: `far.${b}`, rig: `boss_${b}`, clips: ['idle'], scale: s * 0.7 }, { key: `obj.seal.${b}`, rig: 'objects', clips: [`seal.${b}`], scale: s })
      won('approach', ['track', 'book', 'crack'])
    } else {
      if (b === 'lesson' || b === 'vault' || b === 'rest') won(a, TELLS[a])
      if (b === 'draft' || C.rooms[tid]?.role === 'sanctuary') won('quantum', TELLS.quantum)
      if (b === '1') won('odd', ODD)
      if (id === 'hidden.unborn') won('violence', TELLS.violence)
    }
    return out
  } // prettier-ignore
  wants(G: GameState, C: Content, here: [string, number][], ahead: [string, number][]): { now: Ask[]; next: Ask[] } {
    if (!G.run?.af?.lw || !G.af?.lw) return { now: [], next: [] }
    const s = SCALE[this.v.assets.quality]
    const hero = this.host.free.crisp ? 1 : s
    const now: Ask[] = [
      { key: 'iri.quiet', rig: 'living:iri_quiet', clips: POSES, scale: hero },
      { key: 'won.foe', rig: 'wonder', clips: [...FOE, 'steam', 'firefly', 'spark'], scale: s },
    ]
    if (!isRelic(G.run.weapon)) now.push({ key: `iri.${G.run.weapon}`, rig: `living:iri_${G.run.weapon}`, clips: ARMED, scale: hero })
    now.push({ ...WINGS, scale: s * 0.7 }, { ...HAND, scale: hero })
    for (const [t] of here) now.push(...this.part(C, t, G))
    return { now, next: ahead.flatMap(([t]) => this.part(C, t, G)) }
  } // prettier-ignore
  /** Figures of the original cast that a quiet place borrows. */
  cast(G: GameState, tid: string): string[] {
    const k = G.af?.lw
    if (!k || !G.run?.af?.lw) return []
    if (tid === 'violence.lesson' || tid === 'living.truce') return ['sentinel']
    if (tid === 'approach.archivist.0' || tid === 'approach.archivist.1')
      return ['imp', ...k.felled.filter((f) => f !== 'fly')]
    if (tid.startsWith('approach.')) return ['imp']
    return []
  }

  // Helpers for every picture of this package

  pack(clip: string): Pack | null {
    return this.host.packs.find('wonder', clip)
  }
  /** Draws the visible part of a picture around a point, with a height in metres. */
  won(clip: string, x: number, y: number, tall: number, q: Time = { t: this.v.time * 120 }, o: Look = {}, face = 1) {
    const m = MOTH[clip]
    if (m) return this.flutter(m, x, y, tall, q, o, face)
    const p = this.pack(clip)
    const f = p?.clips[clip]?.frames[0]
    if (!p || !f || !this.v.onView(y, tall + 2)) return
    const size = tall / Math.max(f.off[3], 0.02)
    const cx = f.off[0] + f.off[2] / 2 - f.pivot[0]
    const cy = f.off[1] + f.off[3] / 2 - f.pivot[1]
    sprite(this.v.b, p, clip, this.v.o.calm && q.t !== undefined ? { t: 0 } : q, x - cx * size * face, y + cy * size, size, face, 1, o)
  } // prettier-ignore
  /** The painted moth and its letter. The drawing keeps one size while the wings beat. */
  private flutter(m: Flutter, x: number, y: number, tall: number, q: Time, o: Look, face: number) {
    const p = this.host.packs.get(WINGS.key)
    if (!p || !this.v.onView(y, tall + 2)) return
    const t = this.v.o.calm ? 0 : (q.t ?? 0) / 120
    const i = q.k !== undefined ? Math.min(m.f.length - 1, Math.floor(q.k * m.f.length)) : Math.floor(t * (m.rate ?? 0)) % m.f.length
    sprite(this.v.b, p, String(m.f[i]), { t: 0 }, x, y, tall * 1.4, face, 1, { ...o, rot: (o.rot ?? 0) + face * (m.rot?.(t) ?? 0) })
  } // prettier-ignore
  /** Loads the painted moth and residents for a page outside play. */
  gather(scale: number) {
    this.host.packs.want({ ...WINGS, scale })
    this.host.packs.want({ ...HAND, scale: 1 })
  }
  /** A painted resident who waves or waits. */
  neighbour(n: number, x: number, fy: number, wave: boolean, o: Look = {}, face = 1, size = 1) {
    const p = this.host.packs.get(HAND.key)
    if (p) sprite(this.v.b, p, `${wave && !this.v.o.calm ? 'wave' : 'rest'}${n % 3}`, { t: this.v.time * 120 + n * 30 }, x, fy, 1.86 * size, face, 1, o)
  } // prettier-ignore
  /** A painted resident asleep in a block of ice. It moves again once its part is played. */
  iced(n: number, x: number, fy: number, h: number, awake: boolean, a = 1, tint = 0x9fd2ee, face = 1) {
    const { v } = this
    const w = h * 0.36
    v.fill(x - w, fy, x + w, fy + h * 0.78, 0x7fc4e8, 0.24 * a)
    this.neighbour(n, x, fy + 0.08, awake, awake ? { a } : { a: 0.85 * a, tint, gray: 0.85 }, face, h / 2.2)
    v.fill(x - w, fy, x + w, fy + h * 0.78, 0xcfefff, (awake ? 0.08 : 0.2) * a)
    const top = [[-w, 0.78], [-w * 0.45, 1], [w * 0.5, 0.96], [w, 0.78]] as const
    for (let i = 1; i < top.length; i++) v.line(x + top[i - 1]![0], fy + h * top[i - 1]![1], x + top[i]![0], fy + h * top[i]![1], 0.06, 0xeafaff, 0.85 * a)
    for (const s of [-1, 1]) v.line(x + s * w, fy, x + s * w, fy + h * 0.78, 0.06, 0xeafaff, 0.85 * a)
  } // prettier-ignore
  /** The same, standing on the ground. */
  foot(clip: string, x: number, fy: number, tall: number, q?: Time, o: Look = {}, face = 1) {
    this.won(clip, x, fy + tall / 2, tall, q, o, face)
  }
  /** A resting pose of the courier for somebody else: a memory, a double, a shadow. */
  ghost(pose: Pose, x: number, fy: number, face: number, tint: number, a: number, scale = 1, g = 1, gray = 1) {
    this.v.rig('courier', pose, x, fy, face, g, { tint, a, gray }, scale)
  }
  /** Painting in a wooden frame on the far wall. */
  panel(id: string, x: number, y: number, h: number, a = 1, o: Look = {}) {
    const t = this.v.assets.get(`living/paint/${id}.webp`)
    if (!t) return
    const w = (h * t.w) / t.h
    const { v } = this
    for (const [m, c, k] of [[0.34, 0x1a1411, 0.95], [0.24, 0x7c5524, 1], [0.08, 0xf1cf7f, 0.9]] as const) v.fill(x - w / 2 - m, y - h / 2 - m, x + w / 2 + m, y + h / 2 + m, c, k * a)
    v.b.quad(t, 0, 0, t.w, t.h, x, y, w, h, { a, ...o })
  } // prettier-ignore
  glint(s: Spot, a = 1) {
    const { v } = this
    const k = v.o.calm ? 1 : 0.7 + 0.3 * Math.sin(v.time * 3)
    v.kit('glow', s.x, s.fy + 0.7, 2.4 * k, 2.4 * k, { tint: AMBER, a: 0.55 * a, add: 1 })
    this.won('spark', s.x, s.fy + 0.7, 0.7 * k, { t: v.time * 120 }, { a })
  }
  dot(x: number, y: number, r: number, tint: number, a: number) {
    this.v.kit('dot', x, y, r * 2, r * 2, { tint, a })
  }

  // Once per frame

  frame(S: S) {
    this.w = active(S)
    const w = this.w
    if (!w) return
    const { R, P } = S
    if (this.room !== `${R.id}/${R.ord}`) {
      this.room = `${R.id}/${R.ord}`
      this.lands = 0
      this.edge.clear()
      this.pal.bow = 0
      if (this.burns.length > 16) this.burns.splice(0, this.burns.length - 16)
    }
    if (this.last !== R.act) this.queue(S, w.k, w.a)
    this.last = R.act
    const over = (g: Gesture | null) => g && (R.act < g.at || (!g.loop && R.act - g.at >= g.n))
    if (over(this.gesture)) this.gesture = null
    if (over(this.arm)) this.arm = null
    void P
  }
  /** Short answers of the body to what happens around it. Each needs a new occasion and a pause between two. */
  private queue(S: S, k: Life, a: Live) {
    const { P, R, geo } = S
    const still = P.sup !== null && Math.abs(P.vx) < 0.05 && !P.atk
    const say = (clip: string, on: boolean, loop = false, n = 72) => {
      const was = this.edge.get(clip) ?? false
      this.edge.set(clip, on)
      if (!on) {
        if (this.gesture?.clip === clip && this.gesture.loop) this.gesture = null
        return
      }
      if (was || R.act - (this.rest.get(clip) ?? -1e9) < 360) return
      this.rest.set(clip, R.act)
      this.gesture = { clip, at: R.act, n, loop, key: '' }
    }
    const armed = R.foes.find((f) => f.mode === 'tell' && f.ord === R.ord && Math.hypot(f.x - P.x, f.y - P.y) < 7)
    if (armed) this.gesture = this.gesture?.clip === 'threat' ? this.gesture : null
    const world = geo.room.world
    const edge = P.sup !== null && S.sups.some((q) => q.key === P.sup && Math.min(P.x - q.x0, q.x1 - P.x) < 0.6)
    const fly = this.insect(S)
    const boss = R.boss
    const bright = this.light(S)
    this.glow += (bright - this.glow) * 0.004
    // From the least to the most urgent. The last one that starts is shown.
    say('shade', still && bright > this.glow * 1.35 && !boss)
    say('reflection', world === 'fraud' && still && a.still > 30, true)
    say('cold', world === 'treachery' && still && R.act % 1440 < 90)
    say('wind', world === 'lust' && P.sup !== null && S.near.some((n) => n.s.ord === R.ord && n.g.hazards.some((h) => h.kind === 'wind' && Math.abs(P.x - h.x) < h.w / 2 + 2 && Math.abs(P.y - h.y) < h.h / 2 + 3.5)) && S.room.t % 486 > 294, true)
    say('brink', edge && a.still > 48, true)
    say('firefly', !!fly && Math.hypot(fly.x - P.x, fly.y - P.y) < 2 && still && a.still > 90)
    say('breath', R.hp === 1 && S.st.maxHp > 1 && still, true)
    say('wipe', S.room.lock === 2 && !R.foes.length && still && a.still > 90 && this.kicks.some((q) => R.act - q.t < 2400))
    say('awe', boss?.mode === 'intro' && boss.size > 3.2 && P.sup !== null, true)
    say('threat', !!armed && P.sup !== null, false, 24)
    say('reach', P.sup === null && P.vy * P.g < -4 && Math.abs(P.x) > S.half - 0.4 - 0.55)
    if (this.bought && still) {
      this.gesture = { clip: 'pockets', at: R.act, n: 72, loop: false, key: '' }
      this.bought = ''
    }
    if (this.storm > 0) this.storm--
    // Treads near the ground: four sparks on metal, dust elsewhere, rings on water.
    if (P.dash && P.dash.t === 1 && P.sup !== null) for (let i = 0; i < 5; i++) this.mote(P.x, P.y - HY, -P.dash.dir * (1 + rnd(R.act + i) * 3), rnd(i + R.act * 3) * 1.6, 0.4, 0.16, 0xcfc4ac, P.y - HY)
    // Metal answers in four directions, ice in splinters, water in rings where somebody comes out of it.
    const ground = P.sup === null ? '' : (P.mat ?? '')
    if (P.dash && P.sup !== null && P.dash.t % 12 === 1) {
      if (ground === 'gate') for (let i = 0; i < 4; i++) this.mote(P.x, P.y - HY, (i < 2 ? -1 : 1) * (2 + (i % 2) * 3), 2 + (i % 2) * 3, 0.4, 0.07, 0xffd27d, P.y - HY, true)
      if (/^ice/.test(ground) || world === 'treachery') for (let i = 0; i < 6; i++) this.mote(P.x, P.y - HY, (i - 2.5) * 1.6, 3, 0.5, 0.08, 0xdff4ff, P.y - HY, true)
    }
    const wet = under(S)
    if (this.wet && !wet) for (const s of [2, 3.2]) this.host.pop('world.ripple', P.x, P.y, { size: s, life: 0.6, add: 0.3 })
    this.wet = wet
    // Two heavy blades press the feet into the ground for ten seconds.
    if (HEAVY.has(R.weapon) && P.sup !== null && Math.abs(P.vx) > 2 && Math.abs(P.x - this.tread) > 1.1) {
      this.tread = P.x
      this.prints.push({ ord: R.ord, x: P.x, y: P.y - HY, t: R.act })
      if (this.prints.length > 16) this.prints.shift()
    }
    this.prints = this.prints.filter((q) => R.act - q.t < 1200)
    if (a.surf && R.act % 3 === 0) this.mote(P.x, P.y - HY, -P.face * 3, 2, 0.35, 0.09, AMBER, -1e9)
    if (a.skim && R.act % 5 === 0) this.v.fx.spawn('petals', P.x, P.y - HY, { size: 1, tint: 0xbfeaff, life: 0.3, minor: true })
    if (P.sup === null && a.drop > 12 && R.act % 6 === 0 && !this.v.o.calm)
      this.v.fx.spawn('wind', P.x + (rnd(R.act) - 0.5) * 1.6, P.y + 1.4, { size: 1.4, rot: Math.PI / 2, a: 0.3, vy: 5, minor: true })
    void k
  } // prettier-ignore
  /** Rough brightness of the place where the courier stands. */
  private light(S: S): number {
    let n = 1
    for (const q of S.geo.props)
      if (['altar', 'lantern', 'exit', 'memory', 'rest'].includes(q.kind))
        n += Math.max(0, 0.8 - Math.hypot(q.x - S.P.x, q.y - S.P.y) / 6)
    return n + (S.R.ord === 0 && S.P.y > S.geo.top - 8 ? 0.6 : 0)
  }
  private mote(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    size: number,
    tint: number,
    floor: number,
    hop = false,
  ) {
    if (this.motes.length > 90) this.motes.shift()
    this.motes.push({ x, y, vx, vy, t: 0, life, size, tint, floor, hop })
  }
  step(dt: number) {
    for (const m of this.motes) {
      m.t += dt
      m.vy -= 14 * dt
      m.x += m.vx * dt
      m.y += m.vy * dt
      // A spark bounces once and keeps two fifths of its speed.
      if (m.hop && m.y < m.floor && m.vy < 0) {
        m.y = m.floor
        m.vy *= -0.4
        m.vx *= 0.4
        m.hop = false
      }
    }
    this.motes = this.motes.filter((m) => m.t < m.life)
    for (const n of this.nums) n.t += dt
    this.nums = this.nums.filter((n) => n.t < 0.65)
  }
  shift(dy: number) {
    for (const q of [...this.motes, ...this.nums, ...this.kicks, ...this.burns, ...this.prints]) q.y += dy
    this.pal.y += dy
  }

  // Events

  react(events: readonly GameEvent[], S: S) {
    const w = active(S)
    if (!w) return
    const { R, P } = S
    const { v } = this
    const heavy = HEAVY.has(R.weapon)
    for (const e of events) {
      switch (e.kind) {
        case 'hit':
          if (e.n > 0 && e.id !== 'guard') this.struck(S, e, heavy)
          break
        case 'parry':
          this.storm = 18
          for (let i = 0; i < 6; i++) this.mote(e.x, e.y, (rnd(e.seq + i) - 0.5) * 9, 0.5 + rnd(e.seq * 3 + i) * 3, 0.9, 0.09, IVORY, P.y - HY, true)
          break
        case 'land':
          this.lands++
          if (e.n > 27 && w.a.drop > 18) this.gesture = { clip: 'stumble', at: R.act, n: 54, loop: false, key: '' }
          else if (e.n > 16) for (const s of [-1, 1]) this.mote(e.x, e.y - 0.7, s * 3, 1.4, 0.4, 0.14, S.geo.room.world === 'treachery' ? 0xeaf6ff : 0xcfc4ac, e.y - 0.8)
          if (S.geo.room.world === 'treachery' && e.n > 16) for (let i = 0; i < 6; i++) this.mote(e.x, e.y - 0.6, (i - 2.5) * 1.6, 3, 0.5, 0.08, 0xdff4ff, e.y - 0.8, true)
          break
        case 'super':
          this.pal.blast = 60
          break
        case 'purchase':
          this.bought = S.geo.room.world === 'greed' ? '1' : ''
          break
        case 'kill':
          this.kicks.push({ x: e.x, y: e.y, t: R.act })
          if (this.kicks.length > 4) this.kicks.shift()
          for (let i = 0; i < 9; i++) this.mote(e.x + (rnd(i + e.seq) - 0.5) * 6, e.y - 0.5, (rnd(i * 5 + e.seq) - 0.5) * 6, 1 + rnd(i + 40) * 3, 0.7, 0.12, 0xb9a98a, e.y - 0.9)
          break
        case 'af':
          this.news(S, w.a, e)
      }
    }
    void v
  } // prettier-ignore
  private struck(S: S, e: GameEvent, heavy: boolean) {
    const { R, P } = S
    const f = R.foes.find((x) => Math.hypot(x.x - e.x, x.y - e.y) < 1.8)
    const dx = Math.sign((f?.x ?? R.boss?.x ?? e.x) - P.x) || P.face
    if (f) this.push.set(f.id, { t: R.act, dx, n: heavy ? 6 : 4 })
    // Pixels along the blow, faded by the comfort sliders.
    this.v.jolt(heavy ? 0.6 : 0.2, heavy ? 3 : 1)
    if (this.o.blood && f && !['wisp', 'gargoyle', 'sentinel'].includes(f.kind)) for (let i = 0; i < 3; i++) this.mote(e.x, e.y, dx * (2 + rnd(e.seq + i) * 3), 1 + rnd(e.seq * 7 + i) * 2, 0.5, 0.07, 0x8a3324, e.y - 1)
    if (this.o.numbers === 'off') return
    const big = !!P.sup2 || !!S.R.af?.exec || e.n >= 1.5 * (S.C.weapons[R.weapon]?.damage ?? 1e9) * S.st.dmg
    if (this.o.numbers === 'crit' && !big) return
    const id = f?.id ?? (R.boss ? 'boss' : '')
    const had = this.nums.find((n) => n.id === id && R.act - n.at < 6)
    if (had) {
      had.n += e.n
      had.big ||= big
      return
    }
    if (this.nums.length >= 24) this.nums.shift()
    this.nums.push({ x: e.x, y: e.y + 0.9, n: e.n, at: R.act, t: 0, big, id })
  } // prettier-ignore
  private news(S: S, a: Live, e: GameEvent) {
    const { R, P } = S
    const { v } = this
    if (e.id === 'super.pulse' || e.id.startsWith('spikes')) this.pal.blast = 60
    if (e.id === 'super.pulse' && P.sup !== null) this.burns.push({ ord: R.ord, x: e.x, y: P.y - HY })
    if (!e.id.startsWith('living.')) return
    const [what, id] = split(e.id.slice(7))
    if (what.startsWith('move.')) {
      const key = what.slice(5)
      this.arm = { clip: key, at: R.act, n: ONE[key] ?? 24, loop: key === 'surf' || key === 'skim', key }
      if (key === 'skim') v.fx.spawn('petals', e.x, e.y - 0.8, { size: 2, tint: 0xbfeaff, life: 0.5 })
      else v.fx.spawn('phaseBurst', e.x, e.y, { size: 2.4, tint: key === 'phantom' ? CYAN : AMBER, add: 0.6, a: 0.7, life: 0.35 })
      return
    }
    switch (what) {
      case 'surf.end':
      case 'loop':
        this.arm = null
        break
      case 'do':
        if (ONE[id]) this.arm = { clip: id, at: R.act, n: ONE[id], loop: false, key: 'do' }
        break
      case 'bow':
        this.arm = { clip: 'victory', at: R.act, n: 160, loop: false, key: 'do' }
        break
      case 'toll':
      case 'key':
      case 'chime':
        // Every tone has a shape: as many short marks around the ring as its number.
        this.host.pop('world.ripple', e.x, e.y, { size: 4, life: 0.7, add: 0.4 })
        this.kick(e.x, e.y, e.n)
        break
      case 'spare':
      case 'mind.yield':
        v.fx.spawn('petals', e.x, e.y + 1, { size: 2, life: 0.6 })
        break
      case 'footfall':
        for (let i = 0; i < 10; i++) this.mote(-12 + 24 * rnd(i + e.seq), S.geo.top - 2 - 6 * rnd(i * 3), 0, -1, 1.4, 0.13, 0xb9a98a, -1e9)
        v.jolt(0.2, 2)
        break
      case 'bow.knight':
        this.pal.bow = 120
        break
      case 'weight.fall':
        v.jolt(0.8, 6)
        v.fx.spawn('shockwave', e.x, e.y + 0.5, { size: 5 })
        break
    }
    void a
  } // prettier-ignore
  private ticks: { x: number; y: number; n: number; at: number }[] = []
  private kick(x: number, y: number, n: number) {
    this.ticks.push({ x, y, n, at: this.v.time })
    if (this.ticks.length > 6) this.ticks.shift()
  }

  // The courier

  /** A quiet drawing that replaces the present pose, or null. Danger and combat always win. */
  suit(S: S, pose: Pose): { p: Pack; clip: string; q: Time } | null {
    const w = this.w
    const { R, P } = S
    if (!w || R.over || P.stun > 0 || P.atk || P.sup2 || P.parryPose > 0) return null
    const t = this.v.time * 120
    const arm = this.host.packs.get(`iri.${R.weapon}`)
    const m = this.arm
    const { a } = w
    if (m && arm?.clips[m.clip]) {
      const on = m.key === 'do' ? pose.clip === 'idle' : m.clip === 'surf' ? !!a.surf : m.clip === 'skim' ? !!a.skim : P.sup === null
      if (on) return { p: arm, clip: m.clip, q: m.loop ? { t: R.act - m.at } : { k: (R.act - m.at) / m.n } }
      if (m.key === 'do' ? pose.clip !== 'idle' : true) this.arm = null
    }
    const quiet = this.host.packs.get('iri.quiet')
    if (!quiet || !this.o.idle) return null
    if (this.gesture?.clip === 'reach' && pose.clip === 'fall') return { p: quiet, clip: 'reach', q: { k: (R.act - this.gesture.at) / 72 } }
    if (!CALM.has(pose.clip) || Math.abs(P.vx) > 0.6) return null
    const g = this.gesture
    if (g && quiet.clips[g.clip]) return { p: quiet, clip: g.clip, q: g.loop ? { t: R.act - g.at } : { k: (R.act - g.at) / g.n } }
    const p = a.pose
    if (p === 'inspect' && arm?.clips.inspect) return { p: arm, clip: 'inspect', q: { t: (a.quiet % 160) * 1 } }
    const key = { tea: 'sit', feed: 'pet', keys: 'piano', read: 'read', candle: 'adjust', rearrange: 'adjust' }[p] ?? p
    if (!quiet.clips[key] || p === 'rest') return null
    const c = quiet.clips[key]
    const once = p === 'look' || p === 'adjust' || p === 'play'
    const age: Time = once ? { k: Math.min(0.999, a.quiet / 96) } : { t: key === 'sleep' ? t * 0.4 : t }
    if (!c.loop && once && a.quiet > 96) return null
    return { p: quiet, clip: key, q: age }
  } // prettier-ignore
  /** Marks around the body: the banked momentum, the ribbon of a chain and the steam of a breath. */
  around(S: S, x: number, y: number) {
    const w = this.w
    if (!w) return
    const { v } = this
    const { a } = w
    const { P, R } = S
    if (a.travel.bank > 0) {
      v.kit('ring', x, y, 1.9, 1.9, { tint: AMBER, a: 0.4 + 0.05 * a.travel.bank })
      for (let i = 0; i < Math.ceil(a.travel.bank / 1.5); i++) this.dot(x + Math.cos(i + v.time * 4) * 0.95, y + Math.sin(i + v.time * 4) * 0.95, 0.07, AMBER, 1)
    }
    if (a.travel.links >= 4 && !v.o.calm) for (let i = 1; i < 6; i++) v.line(x - P.vx * 0.012 * i, y - P.vy * 0.012 * i, x - P.vx * 0.012 * (i + 1), y - P.vy * 0.012 * (i + 1), 0.12 - i * 0.016, 0xd9484f, 0.8 - i * 0.12)
    if (this.gesture?.clip === 'cold') this.won('steam', x + P.face * 0.6, y + 0.9, 0.5, { k: (R.act - this.gesture.at) / 90 }, { a: 0.8 })
    if (this.gesture?.clip === 'reflection') this.ghost(courierPose(R, S.C, v.time - 0.05), x + P.face * 1.5, y - HY, -P.face, 0xcfe8ff, 0.28)
  } // prettier-ignore

  // Enemies

  /** Sideways shift of an enemy after a blow. */
  offset(S: S, f: Foe): number {
    const q = this.w && this.push.get(f.id)
    if (!q) return 0
    const t = S.R.act - q.t
    if (t < 0 || t > q.n * 2) {
      this.push.delete(f.id)
      return 0
    }
    const far = (3 * q.n) / 120
    return q.dx * far * (t < q.n ? t / q.n : 2 - t / q.n)
  }
  /** Old scars, cracked armour, a white flag. Everything is drawn beside the warning marks, never on them. */
  foe(S: S, f: Foe, x: number, y: number) {
    const w = this.w
    if (!w || f.kind === 'fly') return
    const { v } = this
    const tall = f.kind === 'sentinel' ? 2.2 : 1.5
    const key = foeKey(S, f)
    const n = this.o.scars ? (w.k.p.scars[key] ?? 0) : 0
    for (let i = 0; i < n; i++) this.won('scar', x + (i - 1) * 0.22, y + 0.3 - i * 0.2, 0.34, { k: 0.4 }, { a: 0.85, rot: i * 1.3 })
    if (f.kind === 'sentinel' && f.hp < f.max / 2) {
      const deep = f.hp < f.max * 0.2
      for (const i of deep ? [0, 1, 2] : [0]) this.won('crack', x + f.face * (0.35 - i * 0.3), y + 0.2 - i * 0.3, deep ? 0.8 : 0.6, { k: 0.9 }, { tint: deep ? 0x120d10 : 0x3a3032, a: 0.95, rot: i * 2 })
    }
    const m = w.a.minds[f.id]
    if (!m) return
    const top = y + tall
    const t = S.R.act
    switch (m.as) {
      case 'yield':
        this.won('surrender', x + 0.3, top + 0.4, 0.95, { t })
        v.kit('glow', x, top + 0.4, 2, 2, { tint: 0xffffff, a: 0.3, add: 1 })
        break
      case 'feint': {
        // The cloth is torn and does not hold still. The swipe has the same marks as every other attack.
        const k = (m.t - m.n) / 54
        if (m.t < m.n) this.won('surrender', x + 0.3 + (v.o.calm ? 0.06 : Math.sin(t * 0.9) * 0.05), top + 0.4, 0.95, { t: t * 3 }, { tint: 0xd8c4ae, a: t % 14 < 11 ? 0.95 : 0.35, rot: 0.16 })
        else if (k < 1) {
          const at = f.x + f.face * 1.6
          v.warn({ x0: at - 1.2, x1: at + 1.2, y0: f.y - 0.8, y1: f.y + 0.8 }, k, IVORY)
          v.glyph(true, x, top + 0.4, k)
        }
        break
      }
      case 'hesitate':
      case 'flee':
        for (const i of [-1, 0, 1]) v.line(x + i * 0.3, top + 0.15, x + i * 0.4, top + 0.5, 0.06, 0xbfeaff, 0.9)
        break
      case 'counter':
        v.kit('ring', x + f.face * 0.5, y, 2, 2, { tint: IVORY, a: 0.95 })
        v.line(x + f.face * 0.9, y - 0.8, x + f.face * 0.9, y + 0.8, 0.12, IVORY, 0.95)
        break
      case 'sleep':
        for (const i of [0, 1, 2]) this.host.text('z', x + 0.3 + i * 0.3, top + 0.1 + i * 0.3 + (v.o.calm ? 0 : Math.sin(v.time * 2 + i) * 0.06), 0.34 + i * 0.1, IVORY, 0.85)
        break
      case 'investigate':
        this.host.text('?', x, top + 0.4, 0.6, AMBER, 0.95)
        break
      case 'protect':
        v.kit('arrow', x, top + 0.3, 0.5, 0.5, { rot: f.face > 0 ? -Math.PI / 2 : Math.PI / 2, tint: 0xbfeaff, a: 0.9 })
        break
      case 'neutral':
        this.won('flower', x, top + 0.35, 0.5, { t: 0 })
        break
      case 'duel':
        v.fx.spawn('hit', (x + m.x) / 2, y, { size: 1, minor: true, life: 0.12 })
        break
    }
  } // prettier-ignore
  /** Whether an enemy shows how much of it is left. */
  bar(S: S, f: Foe): boolean {
    switch (this.w ? this.o.bars : 'hurt') {
      case 'off':
        return false
      case 'all':
        return true
      case 'aim':
        return Math.abs(f.y - S.P.y) < 2.5 && (f.x - S.P.x) * S.P.face > -0.5 && Math.abs(f.x - S.P.x) < 7
      default:
        return f.hp < f.max
    }
  }

  // Rooms

  behind(S: S, g: Geo, ord: number) {
    const w = this.w
    if (!w) return
    const { k, a } = w
    if (k.moves) this.terrain(g)
    const here = ord === S.R.ord
    for (const q of this.prints) {
      if (q.ord !== ord) continue
      const a = 0.75 * Math.min(1, (1200 - (S.R.act - q.t)) / 300)
      for (const [dx, w] of [[-0.12, 0.13], [0.1, 0.2]] as const) this.v.kit('dot', q.x + dx, q.y + 0.05, w * 2, 0.13, { tint: 0x2a2018, a })
    } // prettier-ignore
    for (const q of this.burns)
      if (q.ord === ord) this.v.kit('glow', q.x, q.y + 0.04, 3.2, 0.4, { tint: 0x120a08, a: 0.75 })
    if (here && g.room.id === 'station') return this.hub(S, k, a)
    if (here && (g.room.id.startsWith('living.') || g.room.id.startsWith('approach.')))
      return this.scenes.draw(S, g, k, a)
    if (!here || S.R.ord >= 1000) {
      if (here) this.scenes.arena(S, g, k, a)
      return
    }
    const plan = planOf(S)
    if (plan.tell) this.scenes.tell(S, g, plan.tell, k, a)
    if (plan.meet && S.R.af!.ch?.mode !== 'ascent') this.scenes.meet(S, plan.meet, k, a)
    if (plan.rare && a.rare) this.glint(plan.rare)
    if (plan.rare && a.show) this.scenes.show(S, plan.rare, a.show)
    if (plan.odd && !this.o.odd.includes(plan.odd.id)) this.scenes.odd(S, g, plan.odd, k, a)
    this.before(S, g, k)
    this.marks(S, g, k)
    const fly = this.insect(S)
    if (fly) {
      this.v.kit('glow', fly.x, fly.y, 1.1, 1.1, { tint: 0xd8ff9a, a: 0.5, add: 1 })
      this.won('firefly', fly.x, fly.y, 0.7)
    }
  }
  /** Slopes to ride and water to cross. Both can be seen to be neither ground nor danger. */
  private terrain(g: Geo) {
    const { v } = this
    const s = slopeOf(g)
    if (s && v.onView((s.y0 + s.y1) / 2, 8)) {
      v.line(s.x0, s.y0 - 0.16, s.x1, s.y1 - 0.16, 0.34, INK, 0.72)
      v.line(s.x0, s.y0, s.x1, s.y1, 0.1, AMBER, 0.95, 0.5)
      const rot = Math.atan2(s.y1 - s.y0, s.x1 - s.x0) + Math.PI / 2
      for (let i = 1; i < 5; i++) v.kit('arrow', lerp(s.x0, s.x1, i / 5), lerp(s.y0, s.y1, i / 5) + 0.42, 0.42, 0.42, { tint: AMBER, a: 0.75, rot })
    }
    const w = waterOf(g)
    if (w && v.onView(w.y, 3)) {
      const t = v.o.calm ? 0 : v.time
      v.fill(w.x0, w.y - 0.55, w.x1, w.y, 0x2f7f9c, 0.42)
      for (let x = w.x0; x < w.x1 - 0.01; x += 0.7) {
        const x1 = Math.min(w.x1, x + 0.7)
        v.line(x, w.y + Math.sin(x * 2 + t * 2) * 0.05, x1, w.y + Math.sin(x1 * 2 + t * 2) * 0.05, 0.08, 0xd7f6ff, 0.9)
      }
      for (const x of [w.x0, w.x1]) if (Math.abs(x) < 13.5) v.line(x, w.y - 0.6, x, w.y + 0.25, 0.1, 0x7fb4c2, 0.8)
    }
  } // prettier-ignore
  /** Notes that the player pinned to this place. The words appear beside the courier. */
  private marks(S: S, g: Geo, k: Life) {
    const { v } = this
    for (const m of k.marks) {
      if (m.id !== g.room.id) continue
      const x = m.x * (S.room.mir ? -1 : 1)
      const y = m.y + g.top
      if (!v.onView(y, 3)) continue
      v.line(x, y - 0.7, x, y + 0.5, 0.06, 0xa97a4a, 1)
      this.host.wood.put(v.b, 'page', x + 0.28, y + 0.2, {}, 0.36)
      if (m.note && Math.hypot(S.P.x - x, S.P.y - y) < 3) this.host.text(m.note.length > 44 ? m.note.slice(0, 43) + '…' : m.note, x, y + 1.5, 0.62, IVORY, 0.95)
    }
  } // prettier-ignore
  /** One harmless light in the green and dark circles. */
  insect(S: S): { x: number; y: number } | null {
    const { geo } = S
    if (
      S.R.ord >= 1000 ||
      !['violence', 'gluttony', 'limbo', 'garden'].includes(geo.room.world) ||
      geo.room.role === 'boss'
    )
      return null
    const p = geo.plats[Math.floor(geo.plats.length / 2)]
    if (!p) return null
    const t = this.v.o.calm ? 0 : this.v.time
    return { x: p.x0 + 1.5 + Math.sin(t * 0.7) * 0.5, y: p.y + 1.5 + Math.sin(t * 1.3) * 0.3 }
  }
  /** The weather behind one lit or dark window of the Station. Called when that window has been drawn. */
  pane(x: number, loft: number, i: number) {
    if (!this.w) return
    const { v } = this
    const sky = weather(this.w.a.hub)
    if (!sky) return
    const [tint, a] = sky === 1 ? [0x35607f, 0.42] : [0xdfe8ea, 0.5]
    v.fill(x - 0.47, loft + 4.3, x + 0.47, loft + 5.2, tint, a)
    // The pointed upper part of the pane, in thin strips.
    for (let n = 0; n < 8; n++) {
      const w = 0.47 * Math.sqrt(1 - ((n + 0.5) / 8) ** 1.6)
      v.fill(x - w, loft + 5.2 + n * 0.08, x + w, loft + 5.28 + n * 0.08, tint, a)
    }
    if (sky === 1)
      for (let n = 0; n < 7; n++) {
        const q = (n * 0.37 + i * 0.21 + (v.o.calm ? 0 : v.time * 1.6)) % 1
        const rx = x - 0.4 + ((n * 0.29) % 0.82)
        v.fill(rx, loft + 5.2 - q * 0.7, rx + 0.025, loft + 5.4 - q * 0.7, 0xe4f2fa, 0.85)
      }
  }
  /** The latest death in this very room: the outline of its last seconds, the weapon beside it and the cause. */
  private before(S: S, g: Geo, k: Life) {
    const l = k.last
    const { v } = this
    if (!this.o.shade || !l || l.run === S.R.id || l.tid !== g.room.id || l.seed !== S.R.seed || v.warning) return
    const path = k.p.ghost
    if (path.length < 2) return
    const i = v.o.calm ? path.length - 1 : Math.floor((v.time * 30) % (path.length + 60))
    const q = path[Math.min(path.length - 1, i)]!
    const r = path[Math.max(0, Math.min(path.length - 1, i) - 1)]!
    // The place may be mirrored this time. The recorded steps turn with it.
    const x = (q[1]! / 100) * (l.mir === S.room.mir ? 1 : -1)
    const y = q[2]! / 100 - l.top + g.top
    const near = S.R.foes.some((f) => f.mode !== 'idle' && f.mode !== 'move' && Math.hypot(f.x - x, f.y - y) < 3)
    if (near || !v.onView(y, 2)) return
    const dx = q[1]! - r[1]!
    this.ghost(Math.abs(dx) > 8 ? { clip: 'run', t: v.time * 120 } : { clip: 'idle', t: 0 }, x, y - HY, dx < 0 ? -1 : 1, CYAN, 0.24)
    const [ex, ey] = [l.x * (S.room.mir ? -1 : 1), l.y + g.top]
    v.clip(l.weapon, 3, ex + 0.9, ey, 1.1, { a: 0.24, tint: CYAN })
    this.host.text(({ fall: '↓', hazard: '!', world: '!', boss: '♦' } as Record<string, string>)[l.cause] ?? '×', ex, ey + 1.5, 0.5, CYAN, 0.5)
  } // prettier-ignore

  // The Station

  /** Whether a resident is at work. Away from it a card lies on the desk. */
  away(S: S, id: string): boolean {
    if (!this.w) return false
    const a = actors(S).find((v) => v.id === id)
    return !!a && (a.stage !== 'work' || a.walk || a.lift)
  }
  get residents() {
    return !!this.w
  }
  private hub(S: S, k: Life, a: Live) {
    const { v, host } = this
    const top = S.geo.top
    const floor = top + FLOOR
    const loft = top + LOFT
    const t = a.hub
    // A train stands behind the great window for twelve seconds.
    if (a.train > 0) {
      const at = TRAIN - a.train
      const x = 9 + 26 * (1 - Math.min(1, at / 200)) - 34 * Math.max(0, (at - (TRAIN - 200)) / 200)
      this.foot('train', x, floor + 0.1, 5.6, { t: v.time * 120 }, { tint: 0x9fb0c8 })
      const n = k.p.arrivals <= 1 && a.train > TRAIN / 2 ? 0 : k.p.passengers
      for (let i = 0; i < n; i++) {
        const px = x - 3 + i * 0.75
        this.dot(px, floor + 3.4, 0.2, 0x0b1420, 0.95)
        v.fill(px - 0.2, floor + 2.7, px + 0.2, floor + 3.2, 0x0b1420, 0.95)
        if (i === 5) v.line(px - 0.25, floor + 3.15, px + 0.45, floor + 3, 0.12, 0xd9484f, 1)
      }
      if (n >= 9) this.neighbour(1, x + 3.6, floor + 2.4, true)
    }
    // The weather stays behind the panes of the nine bays. Pennants, puddles by the door and lamps answer it.
    const sky = weather(t)
    AF.branches.forEach((_, i) => {
      const x = -18 + i * 4.5
      const px = x + 2.25
      const sway = v.o.calm ? 0 : Math.sin(v.time * 1.4 + i) * 0.12
      for (let n = 0; n < 16; n++) {
        const [c, w] = [px + (sway * n) / 16, 0.24 * (1 - n / 16)]
        v.fill(c - w, loft - 0.35 - 0.04 * (n + 1), c + w, loft - 0.35 - 0.04 * n, [0xd9a441, 0x5f86a8, 0x9fb09a][sky]!, 0.95)
      }
    })
    if (sky === 1)
      for (const x of [-22.6, -21.4, 21.8]) v.kit('glow', x, floor + 0.04, 1.8, 0.22, { tint: 0xa9d4ea, a: 0.8 })
    if (sky) for (const x of [-20, 20]) v.kit('glow', x, floor + 3, 4.6, 4.6, { tint: AMBER, a: 0.22, add: 1 })
    for (const s of PLACES) {
      const y = top + s.y
      if (s.id === 'telescope') this.foot('telescope', s.x, y, 1.7)
      else if (s.id === 'window') this.won('window', s.x, y + 2.6, 2.6, { t: 0 })
      else if (s.id === 'plaque' || s.id === 'back') host.wood.put(v.b, 'plaque', s.x, y + 1.2, { tint: k.cards.includes(s.id === 'plaque' ? 'clue.garden' : 'clue.desk') ? 0xb48a48 : AMBER }, 0.55)
      else if (s.id === 'names' ? S.G.af!.p.letters.length : k.p.seen.includes('chamber')) {
        host.wood.put(v.b, 'lift', s.x, y, {}, 0.8)
        v.kit('glow', s.x, y + 1.2, 3.4, 3.4, { tint: s.id === 'names' ? 0xa8e0a0 : AMBER, a: 0.35, add: 1 })
        if (s.id === 'chamber') v.object('bell', s.x, y + 1, 1.2)
        else this.won('flower', s.x, y + 1.4, 0.8)
      }
    }
    TARGETS.forEach((q, i) => {
      const y = floor + q.y
      const hit = (a.targets[i] ?? 0) > 0
      v.line(q.x, y + 0.3, q.x, y + 1.7, 0.04, 0x8a7a58, 0.9)
      for (const [r, c] of [[0.95, 0xe9d9ae], [0.6, 0xb8443f], [0.26, 0xe9d9ae]] as const) v.kit('dot', q.x, y, r, r, { tint: hit ? 0x6f6a60 : c })
      if (hit) v.kit('ring', q.x, y, 1.3, 1.3, { tint: AMBER, a: 0.9 })
    })
    host.wood.put(v.b, 'table', -4, floor)
    this.won('meal', -4, floor + 1.35, 0.5)
    for (const x of [-6.2, -2.4, -1.4]) this.foot('seat', x, floor, 1.1, { t: 0 }, {}, x < -4 ? 1 : -1)
    const home = STALLS.find((s) => s.id === 'residence')
    if (home && S.G.af!.p.letters.includes(home.branch!)) {
      const y = top + home.y
      k.h.lamps.forEach((on, i) => {
        const x = home.x - 1.9 + i * 0.47
        if (on) this.won('candles', x, y + 2.85, 0.62)
        else v.fill(x - 0.05, y + 2.55, x + 0.05, y + 2.85, 0xe9dfc4, 0.9)
      })
      k.h.furniture.forEach((f, i) => {
        const x = home.x - 1.8 + i * 1.2
        if (f === 'linen') v.fill(x - 0.4, y, x + 0.4, y + 0.24, 0xe8dcc2, 0.95)
        else if (f === 'stool') this.foot('seat', x, y, 0.7, { t: 0 })
        else if (f === 'planter') this.foot('flower', x, y, 0.6, { t: 0 })
        else this.foot('lamp', x, y, 0.8)
      })
    }
    for (const s of strangers(t)) this.ghost({ clip: 'run', t: v.time * 60 }, s.x, floor, s.face, 0x2a3448, 0.75)
    for (const q of actors(S)) this.resident(S, q, top, a)
    if (a.fed) for (let i = 0; i < 4; i++) this.won('firefly', -16 + Math.sin(v.time + i * 2) * 1.6, loft + 1.6 + Math.cos(v.time * 1.3 + i) * 0.5, 0.45)
  } // prettier-ignore
  private resident(S: S, q: ReturnType<typeof actorAt>, top: number, a: Live) {
    const turn = Math.floor(a.hub / 240) % 2 === q.i % 2
    const near = Math.abs(S.P.x - q.x) < 2.4 && Math.abs(S.P.y - HY - top - q.y) < 1.5
    const clip = q.walk ? 'walk' : near ? 'talk' : { work: 'work', meal: 'sit', garden: 'collect', talk: turn ? 'talk' : 'listen', music: 'practice', rest: q.i % 2 ? 'sit' : 'sleep' }[q.stage]
    const face = near && !q.walk ? (S.P.x < q.x ? -1 : 1) : q.stage === 'talk' && !q.walk ? (q.i % 2 ? -1 : 1) : q.face
    this.host.npc(q.id, clip, q.x, top + q.y, face)
    if (q.stage === 'music' && !q.walk && !this.v.o.calm) this.won('note', q.x + Math.sin(this.v.time * 2) * 0.3, top + q.y + 2.2 + ((this.v.time * 0.6 + q.i * 0.3) % 1), 0.4, { t: 0 }, { a: 1 - ((this.v.time * 0.6 + q.i * 0.3) % 1) })
  } // prettier-ignore

  // The moth and everything above the figures

  front(S: S, x: number, y: number, dt: number) {
    const w = this.w
    if (!w) return
    const { v } = this
    for (const m of this.motes) this.dot(m.x, m.y, m.size * (1 - (m.t / m.life) * 0.6), m.tint, 1 - m.t / m.life)
    for (const q of this.ticks) {
      const k = (v.time - q.at) / 1.2
      if (k < 0 || k > 1) continue
      for (let i = 0; i < q.n; i++) {
        const r = Math.PI / 2 - (i - (q.n - 1) / 2) * 0.32
        const d = 1.5 + k * 1.2
        v.line(q.x + Math.cos(r) * d, q.y + Math.sin(r) * d, q.x + Math.cos(r) * (d + 0.4), q.y + Math.sin(r) * (d + 0.4), 0.1, AMBER, 1 - k)
      }
    }
    if (this.storm > 0) {
      const r = ((3 * Math.PI) / 180) * Math.sin(this.storm * 1.1) * (this.storm / 18)
      v.line(x + S.P.face * 0.8 - Math.sin(r) * 0.8, y - 0.2, x + S.P.face * 0.8 + Math.sin(r) * 0.8, y + 1.2, 0.07, IVORY, this.storm / 18)
    }
    if (w.a.pose === 'inspect') this.flourish(S, w.a, x, y)
    this.scenes.over(S, w.k, w.a)
    for (const n of this.nums) {
      const k = n.t / 0.65
      this.host.text(String(Math.round(n.n)), n.x, n.y + k * 0.9, n.big ? 0.75 : 0.5, n.big ? AMBER : IVORY, 1 - k * k)
    }
    if (S.R.over === 'dead') return this.farewell(S, x, y)
    if (this.o.moth && spaceId(S.geo.room.id) !== 'descent') this.moth(S, x, y, dt)
  } // prettier-ignore
  /** Seconds since the end. The view sets it before each frame. */
  dead = 0
  /** Descends, touches the face twice and folds itself into the letter that nobody has read yet. */
  private farewell(S: S, x: number, y: number) {
    if (!this.o.moth) return
    const { v } = this
    const t = this.dead * 120
    if (t > 180) return
    const [hx, hy] = [x + S.P.face * 0.4, y - S.P.g * 0.35]
    const n = S.G.af!.p.letters.length
    const a = t < 144 ? 1 : 1 - (t - 144) / 36
    const tap = t > 36 && t < 96 ? Math.abs(Math.sin(((t - 36) / 60) * Math.PI * 2)) * 0.45 : 0
    const down = v.o.calm ? 1 : clamp(t / 36, 0, 1)
    const at: [number, number] = [lerp(this.pal.x || hx, hx, down), lerp(this.pal.y || hy + 3, hy, down) + tap]
    v.kit('glow', at[0], at[1], 2, 2, { tint: AMBER, a: 0.3 * a, add: 1 })
    if (t < 96) this.won('wake', at[0], at[1], 0.75, { t: v.time * 120 }, { a })
    else this.won('fold', at[0], at[1] + (t - 96) * 0.004, 0.7, { k: clamp((t - 96) / 48, 0, 0.999) }, { a })
    if (n >= 6 && t < 144) this.won('wake', at[0] - S.P.face * 0.9, at[1] + 0.5, 0.6, { t: v.time * 120 + 40 }, { a: a * 0.9 }, -1)
    if (S.G.af!.p.endings.length) this.won('spark', hx, hy + 0.9 + t * 0.006, 0.8, { t: v.time * 120 }, { a })
  } // prettier-ignore
  /** One state at a time, in a fixed order: blast, guardian, weather, secret, interaction, sleep, imitation, travel. */
  private moth(S: S, x: number, y: number, dt: number) {
    const { v, pal: m } = this
    const { k, a } = this.w!
    const { P, R, geo } = S
    const t = R.act
    const still = P.sup !== null && Math.abs(P.vx) < 0.1
    const first = [x - P.face, y + P.g * 1.2] as const
    let [tx, ty] = first
    let clip = still ? 'perch' : 'hum'
    const room = geo.room
    const timed = R.af!.ch && !['plus', 'expedition'].includes(R.af!.ch.mode)
    const secret = timed ? null : this.secret(S)
    if (m.where !== `${R.ord}`) {
      m.where = `${R.ord}`
      if (secret && t - m.hint < 10800) m.hint = t - 9000
    }
    if (m.blast > 0) {
      const q = 1 - m.blast / 60
      clip = 'tumble'
      tx -= P.face * 2.4 * Math.sin(q * Math.PI)
      m.blast -= dt * 120
    } else if (m.bow > 0) {
      clip = 'bow'
      m.bow -= dt * 120
      tx = x + 1.6 * P.face
    } else if ((R.boss && (R.boss.mode === 'tell' || R.boss.mode === 'intro')) || room.id.startsWith('approach.')) {
      clip = 'fear'
      tx = x - P.face * 0.5
      ty = y + P.g * 0.5
    } else if (R.af!.ev?.id === 'flood' && live(S)) {
      clip = 'shelter'
      tx = x - P.face * 0.2
      ty = y + P.g * 0.45
    } else if (secret && t - m.hint >= 10800 - 480 && (t - m.hint < 10800 || (m.hint = t) >= 0)) {
      // One short flight toward a door nobody has opened, at most every ninety seconds.
      clip = Math.hypot(secret.x - x, secret.y - y) < 4 ? 'inspect' : 'guide'
      const d = Math.hypot(secret.x - x, secret.y - y) || 1
      const far = Math.min(4, d)
      tx = x + ((secret.x - x) / d) * far
      ty = y + ((secret.y - y) / d) * far + (clip === 'inspect' && !v.o.calm ? Math.abs(Math.sin(v.time * 9)) * 0.2 : 0)
    } else if (room.id === 'station' && a.hub < 480) {
      clip = 'home'
      tx = Math.sin(v.time * 2) * 2
      ty = geo.top + FLOOR + 6 + Math.cos(v.time * 2)
    } else if (a.pose === 'play') {
      clip = 'chase'
      tx = x + P.face * 0.6 + Math.cos(v.time * 5) * 0.6
      ty = y + 1.1 + Math.sin(v.time * 5) * 0.4
    } else if (a.pose === 'sleep' || a.pose === 'dream') {
      clip = 'sleep'
      tx = x - P.face * 0.25
      ty = y + 0.15
    } else if (k.mementos.length && room.role === 'sanctuary' && still && a.t < 600) clip = 'gift'
    else if (a.run.idle > 5400 && still) clip = room.role === 'sanctuary' ? 'hum' : 'mimic'
    else if (room.world === 'nursery' && planOf(S).part === '1') clip = 'exchange'
    else if (still) {
      const fly = this.insect(S)
      if (fly && Math.hypot(fly.x - x, fly.y - y) < 5 && t % 1800 < 360) {
        clip = 'chase'
        tx = fly.x + Math.cos(v.time * 4)
        ty = fly.y + Math.sin(v.time * 4)
      } else if (a.still > 90) {
        tx = x - P.face * 0.2
        ty = y + P.g * 0.5
      }
    }
    // It stays beside whatever killed the last courier for a moment.
    const l = k.last
    if (l && l.run !== R.id && l.tid === room.id && l.seed === R.seed && a.t < 360 && !timed) {
      tx = l.x * (S.room.mir ? -1 : 1)
      ty = l.y + geo.top + 1.4
      clip = 'inspect'
    }
    if (!m.ready || Math.hypot(m.x - x, m.y - y) > 10) Object.assign(m, { x: first[0], y: first[1], vx: 0, vy: 0, ready: true })
    // Critically damped, settled after 0.22 seconds.
    const o = 1 / 0.22
    const h = Math.min(dt, 0.05)
    const e = Math.exp(-o * h)
    const go = (p: number, u: number, to: number): [number, number] => {
      const d = p - to
      const j = (u + o * d) * h
      return [to + (d + j) * e, (u - o * j) * e]
    }
    const was = m.x
    ;[m.x, m.vx] = go(m.x, m.vx, tx)
    ;[m.y, m.vy] = go(m.y, m.vy, ty)
    if (Math.abs(m.x - was) > 0.004) m.face = m.x > was ? 1 : -1
    const n = S.G.af!.p.letters.length
    const tall = 0.42 + 0.03 * n
    this.won(clip, m.x, m.y, clip === 'home' || clip === 'guide' ? tall * 2 : clip === 'perch' || clip === 'sleep' || clip === 'shelter' || clip === 'fear' ? tall * 0.9 : tall, { t: v.time * 120 }, {}, m.face)
    // A small double tap on the wing says what the hum says.
    if (clip === 'hum' || clip === 'inspect') for (const i of [0, 1]) if (v.time % 1.5 < 0.7) v.kit('ring', m.x, m.y, 0.8 + i * 0.4, 0.8 + i * 0.4, { tint: AMBER, a: 0.5 - i * 0.2 })
  } // prettier-ignore
  private secret(S: S) {
    return secretOf(S, this.w!.k, this.w!.a)
  }
  /** What each weapon shows when it is looked at. One loop of the clip is one thought. */
  private flourish(S: S, a: Live, x: number, y: number) {
    const { v } = this
    const { P, R } = S
    const f = P.face
    const t = (a.quiet % 160) / 160
    const wave = Math.sin(t * Math.PI)
    const glow = (gx: number, gy: number, s: number, tint: number, al: number) => v.kit('glow', gx, gy, s, s, { tint, a: al, add: 1 })
    switch (R.weapon as string) {
      case 'scythe':
        return glow(x + f * (0.45 + 0.3 * Math.sin(t * 3)), y + 0.5 + 0.35 * Math.cos(t * 3), 0.7, IVORY, 0.8 * wave)
      case 'fangs':
        for (const s of [-1, 1]) v.line(x + f * 0.9 - s * 0.35, y - 0.1, x + f * 0.9 + s * 0.35, y + 0.7, 0.05, IVORY, 0.6 * wave)
        return
      case 'cleaver':
        if (a.quiet % 160 === 80) for (const s of [-1, 1]) this.mote(x - f * 0.3, y - HY, s * 1.4, 1, 0.4, 0.12, 0xcfc4ac, y - HY)
        return
      case 'whip':
        return this.dot(x + f * 0.9 + 0.4 * Math.sin(t * 25) * (1 - t), y - 0.5, 0.12, AMBER, 0.9)
      case 'greatsword':
        // The window in the blade catches a sunbeam.
        v.line(x + f * 0.8, y + 0.3, x + f * 2.6, y + 3.2, 0.35, 0xffe7a8, 0.28 * wave)
        return glow(x + f * 0.8, y + 0.3, 1.1, 0xffe7a8, 0.8 * wave)
      case 'spear': {
        const q = this.secret(S)
        v.line(x + f * (0.4 + t * 1.6), y + 1 + 0.25 * Math.sin(t * 9), x + f * (0.75 + t * 1.6), y + 1.12 + 0.25 * Math.sin(t * 9), 0.09, 0xf4f1e6, 0.9 * wave)
        if (q && Math.hypot(q.x - P.x, q.y - P.y) < 6) v.kit('ring', x + f * 0.6, y + 0.8, 1 + t * 1.6, 1 + t * 1.6, { tint: AMBER, a: 0.8 * (1 - t) })
        return
      }
      case 'bells':
        for (const i of [0, 1]) if (Math.floor(t * 4) % 2 === i) v.kit('ring', x + f * (0.5 + i * 0.5), y + 0.1, 0.9, 0.9, { tint: AMBER, a: 0.7 })
        return
      case 'gauntlets':
        if (t > 0.5 && t < 0.62) v.kit('ring', x + f * 0.7, y + 0.2, 0.6 + (t - 0.5) * 9, 0.6 + (t - 0.5) * 9, { tint: 0xe9d9ae, a: 1 - (t - 0.5) * 8 })
        return
      case 'thread': {
        // The last three numbers are the newest place where somebody stood safely.
        const [sx = x, sy = y] = R.af!.safe.slice(-3)
        const d = Math.hypot(sx - x, sy - y)
        const [ex, ey] = d > 1 ? [x + ((sx - x) / d) * Math.min(3.2, d), y + ((sy - y) / d) * Math.min(3.2, d)] : [x + f * 1.6, y + 0.4]
        return v.line(x + f * 0.4, y + 0.1, ex, ey, 0.05, 0xd9484f, 0.9 * wave)
      }
      case 'hourglass':
        if (a.quiet % 8 === 0 && t > 0.3 && t < 0.7) this.mote(x + f * 0.6 + (rnd(a.quiet) - 0.5) * 0.3, y, 0, 4.6, 0.5, 0.07, 0xe9c06a, -1e9)
        return
      case 'razor':
        if (t > 0.5 && t < 0.66) v.kit('glow', x + f * 0.7, y + 0.4, 1.3, 1.3, { tint: 0xdff4ff, a: 0.9, add: 1 })
    }
  } // prettier-ignore
  context(G: GameState, C: Content) {
    return context(C, G, idle())
  }
}
export {
  AF,
  approachId,
  doorX,
  envelope,
  FIGURES,
  GATE,
  HY,
  hiddenId,
  LANE,
  lightning,
  PLINTHS,
  plate,
  SCARVES,
  SCENE_OF,
  spaceId,
  STEP,
}
