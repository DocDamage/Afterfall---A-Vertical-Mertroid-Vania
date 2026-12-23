/* Painted cast */
import { reachAt, hiddenId, SPINES } from '../afterfall/bosses.ts'
import { currents, HUNT, live, stallAt } from '../afterfall/events.ts'
import {
  blossom,
  cocoon,
  floorDoor,
  HAND,
  hands,
  hiddenSign,
  realDoor,
  reefSolid,
  springPad,
  target,
} from '../afterfall/floors.ts'
import { rail } from '../afterfall/hooks.ts'
import { D, station as growth } from '../afterfall/kit/rules.ts'
import { annexOf, latchAt, latchOpen, liftAt } from '../afterfall/pocket.ts'
import { annexLifts, decoy, exposed, mark, RESIDENT, wearer } from '../afterfall/powers.ts'
import { placeOf } from '../afterfall/looks.ts'
import type { Painting, Release } from '../afterfall/release.ts'
import { BOSS, BRANCH, inSide, isExtra } from '../afterfall/state.ts'
import { doorAt, HALF, openStall, STALLS, LOFT } from '../afterfall/station.ts'
import type { Bolt, FloorX, Hidden } from '../afterfall/types.ts'
import type { Content } from '../content/load.ts'
import { context, HY, type S, type Sup } from '../sim/kit.ts'
import { idle } from '../input/frame.ts'
import type { Boss, Foe, GameEvent, GameState } from '../sim/types.ts'
import type { Geo } from '../world/geo.ts'
import { courierPose, type Pose } from './anim.ts'
import { secondary } from './animation.js'
import { Atlases, socket, sprite, type Ask, type Pack, type Time } from './atlas.ts'
import type { Sheet } from './assets.ts'
import { fetchTwice } from './fetch.ts'
import { Furniture } from './furniture.ts'
import { freeTex, makeTex, type Look, type Tex } from './batch.ts'
import { BORROW, lookOf } from './looks.ts'
import { LivingView } from './living.ts'
import type { View } from './scene.ts'
import { Traces, WET } from './traces.ts'

/** World units per model pixel. It gives every supplied figure the height of the original courier. */
const K = 0.016
const TALL = 1.75
const SCALE = { low: 0.5, medium: 0.75, high: 1 } as const
const AMBER = 0xffcf7d
const CORAL = 0xff7866
const IVORY = 0xfff1cf
const CYAN = 0x55dfd7
const INK = 0x0e1b29
const TINTS: Record<string, number> = { pride: 0xffe08a, envy: 0x7fe0a0, wrath: 0xff7a55, sloth: 0x9fb6e8, greed: 0xffc64a, gluttony: 0xd99be0, lust: 0xff9ab8 } // prettier-ignore
const MOVES = ['rest', 'sprint', 'rise', 'apex', 'fall', 'ledge', 'wall', 'slide', 'dash', 'grapple', 'landing', 'swapIn', 'swapOut', 'hurt', 'death', 'ring', 'mantle'] // prettier-ignore
const ACTS = ['guard', 'riposte', 'execute', 'hookPull', 'dodge', 'transform', 'swapIn', 'swapOut']
const BLADES = ['open', 'launch', 'pogo', 'skill', 'super']
const NPC = [
  'idle',
  'wait',
  'scan',
  'ponder',
  'proud',
  'fidget',
  'walk',
  'stride',
  'start',
  'stop',
  'stepBack',
  'hurry',
  'approach',
  'turnAway',
  'talk',
  'explain',
  'ask',
  'listen',
  'reply',
  'warn',
  'refuse',
  'agree',
  'whisper',
  'argue',
  'thank',
  'farewell',
  'surprise',
  'relief',
  'joy',
  'laugh',
  'fear',
  'grief',
  'anger',
  'doubt',
  'shock',
  'shame',
  'hope',
  'trust',
  'work',
  'begin',
  'finish',
  'inspect',
  'practice',
  'show',
  'pause',
  'collect',
  'resume',
  'demonstrate',
  'greet',
  'accept',
  'deliver',
  'beckon',
  'point',
  'bow',
  'welcome',
  'reward',
  'wind',
  'rain',
  'cold',
  'flash',
  'rumble',
  'shelter',
  'sun',
  'watch',
  'sit',
  'rest',
  'sleep',
  'wake',
  'rise',
  'sitDown',
]
const ONCE = ['world.stamp', 'world.coin', 'world.paper', 'world.dash', 'world.hook', 'world.parry', 'world.perfect', 'world.execute', 'world.swap', 'world.grapple', 'world.rail', 'world.shatter', 'world.landing', 'world.ripple', 'world.splinter', 'world.spark', 'world.thread', 'world.ink'] // prettier-ignore
/** Original movement names without their own entry in the release catalog. */
const MORE: Record<string, string> = { kick: 'rise', airTurn: 'apex', updraft: 'rise', dive: 'fall', glide: 'apex', glideOpen: 'apex', rebound: 'rise', roll: 'slide' } // prettier-ignore
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']

interface Pop { rig: string; clip: string; x: number; y: number; vx: number; vy: number; size: number; rot: number; face: number; t: number; life: number; tint: number; a: number; add: number } // prettier-ignore
interface Act { clip: string; at: number; n: number; rig: string } // prettier-ignore

/** Pictures of the expansion. Like the original renderer it reads the simulation and never changes it. */
export class AfterView {
  private readonly v: View
  readonly packs: Atlases
  on = false
  release: Release | null = null
  private papers: Record<string, Painting> = {}
  private pops: Pop[] = []
  private act: Act | null = null
  private special: { clip: string; q: Time } | null = null
  private racer: GameState | null = null
  private wings = { x: 0, y: 0, vx: 0, face: 1, ready: false }
  private words = new Map<string, Tex>()
  readonly wood = new Furniture()
  private stage: Record<string, Sheet> = {}
  private traces = new Traces()
  /** Hair, scarf and coat of the courier, in model pixels. */
  private cloth = secondary(1)
  private lived = 0
  private beat = 0
  /** Scenery of the present room. */
  private here = ''
  /** Pictures of the living world on top of the expansion. */
  readonly quiet: LivingView
  constructor(v: View) {
    this.v = v
    this.quiet = new LivingView(v, this)
    this.packs = new Atlases(v.assets.base, () => v.assets.fresh)
  }
  async start() {
    const root = `${this.v.assets.base}afterfall/`
    const read = async <T>(f: string) => (await (await fetchTwice(root + f)).json()) as T
    const r = await read<Release>('release.json')
    this.papers = await read<Record<string, Painting>>(r.paintings)
    this.release = r
    this.on = true
  }
  reset() {
    this.packs.reset()
    this.packs.mips = this.v.assets.quality === 'high'
    for (const t of this.words.values()) freeTex(t)
    this.words.clear()
    this.wood.clear()
    this.pops = []
    this.traces.clear()
    this.quiet.reset()
  }

  // What has to be loaded

  painting(look: string) {
    const b = BORROW[look]
    return b ? this.papers[b.layers] : undefined
  }
  /** Files of a painted place, relative to the media folder. */
  files(look: string): string[] {
    const p = this.painting(look)
    if (!p) return []
    const plate = BORROW[look]!.paint ? (this.wide ? p.wide : p.plate) : null
    return [...(plate ? [plate] : []), ...p.layers.map((l) => l.file)].map((f) => `afterfall/${f}`)
  }
  get wide() {
    return this.v.vw / this.v.vh > 1.85
  }
  private rooms(C: Content, tid: string, ord: number, G: GameState): Ask[] {
    const s = SCALE[this.v.assets.quality]
    const big = this.v.assets.quality === 'low' ? 0.6 : 1
    const k = G.af!
    const R = G.run!
    const room = C.rooms[tid]
    if (!room) return []
    const out: Ask[] = []
    const obj = (key: string, clips: string[]) => out.push({ key: `obj.${key}`, rig: 'objects', clips, scale: s })
    const sig = (key: string, clips: string[]) => out.push({ key: `sig.${key}`, rig: 'signals', clips, scale: s })
    const [a, b = ''] = tid.split('/').pop()!.split('.') as [string, string?]
    if (tid === 'station') {
      const p = k.p
      obj('station', ['window.dark', 'window.lit', 'station.lock', 'station.lift', 'station.letter', 'station.gate', ...D.branches.map((v) => `lift.${v.id}`)])
      if (k.garden.length) obj('garden', k.garden.map((v) => `garden.${v}`))
      if (p.seals.length) obj('seals', p.seals.map((v) => `seal.${v}`))
      if (k.shown.length) obj('shown', k.shown.map((v) => `decor.${v}`))
      for (const v of D.branches) out.push({ key: `npc.${v.id}`, rig: `npc_${v.id}`, clips: p.letters.includes(v.id) ? NPC : ['idle'], scale: s })
      for (let i = 0; i < 10; i++) {
        out.push({ key: 'crowd.' + i, rig: 'crowd_' + i, clips: ['rest0','rest1','rest2','wave0','wave1','wave2'], scale: s })
      }
      sig('w.station', ['world.dust'])
    } else if (a === 'annex') {
      const id = b
      out.push({ key: `npc.${id}`, rig: `npc_${id}`, clips: NPC, scale: s })
      obj(`annex.${id}`, [`lift.${id}`, `garden.${id}`, 'station.letter'])
      if (id === 'bellspring') sig('w.cistern', ['world.bubble'])
    } else if (a === 'hidden') {
      const d = BOSS[b]!
      out.push({ key: `boss.${b}`, rig: `boss_${b}`, clips: ['idle', 'flinch', 'transition', 'defeat', ...d.moves], scale: big })
      sig(`boss.${b}`, d.moves.flatMap((m) => [`tell.${m}`, `danger.${m}`]))
      obj(`seal.${b}`, [`seal.${b}`])
      sig(`w.${room.world}`, [BORROW[room.world]!.mote])
    } else if (BORROW[room.world] && R.mode === 'quantum') {
      const w = room.world
      if (w !== 'station') obj(`socket.${w}`, [`socket.${w}`])
      sig(`w.${w}`, [`power.${w}`, BORROW[w]!.mote])
    } else if (room.role === 'sanctuary') obj('door', ['station.letter', 'station.gate'])
    if (b === 'vault' || b === 'lesson') {
      const v = D.branches.find((x) => x[b === 'vault' ? 'from' : 'to'] === a)
      if (v) obj(`lift.${v.id}`, [`lift.${v.id}`])
    }
    void ord
    return out
  } // prettier-ignore
  wants(G: GameState, C: Content, here: [string, number][], ahead: [string, number][]): { now: Ask[]; next: Ask[] } {
    const R = G.run!
    const a = R.af
    if (!this.on || !a || !G.af) return { now: [], next: [] }
    const s = SCALE[this.v.assets.quality]
    const now: Ask[] = [{ key: 'sig.once', rig: 'signals', clips: ONCE, scale: s }]
    const form = G.af.form
    const arm = (w: string) => {
      const rig = `iri_${w}`
      now.push({ key: `act.${w}`, rig, clips: ACTS, scale: s }, { key: `sig.${w}`, rig: 'signals', clips: isExtra(w) ? [`${w}.arc`, `${w}.hit`, `${w}.skill`, `${w}.super`] : [`${w}.arc`, `${w}.hit`], scale: s })
      if (isExtra(w) || form) now.push({ key: `move.${w}`, rig, clips: MOVES, scale: s })
      if (isExtra(w)) now.push({ key: `blade.${w}`, rig, clips: BLADES, scale: s })
      const t = this.release?.techniques[G.af!.tech]
      if (t) now.push({ key: `tech.${w}`, rig, clips: [t], scale: s })
    } // prettier-ignore
    arm(R.weapon)
    if (a.s.reserve && a.s.reserve !== R.weapon) arm(a.s.reserve)
    if (form) now.push({ key: `form.${form}`, rig: `form_${form}`, clips: ['mantle', 'head', 'torso'], scale: s })
    if (G.af.letter === 1) now.push({ key: 'moth', rig: 'moth', clips: ['fold', 'fly', 'halo'], scale: s })
    const e = a.ev
    if (e) {
      const who = ({ hunt: 'hunter', caravan: 'traveler', invasion: 'invader', silence: 'ghost' } as Record<string, string>)[e.id]
      if (who) now.push({ key: `event.${who}`, rig: `event_${who}`, clips: ['idle', 'move', 'tell', 'release', 'grounded', 'hurt', 'defeat'], scale: s })
      now.push({ key: `sig.event`, rig: 'signals', clips: D.events.map((x) => `event.${x.id}`), scale: s }, { key: `obj.event.${e.id}`, rig: 'objects', clips: [`decor.${e.id}`], scale: s })
    } // prettier-ignore
    for (const [t, o] of here) now.push(...this.rooms(C, t, o, G))
    const next: Ask[] = []
    for (const [t, o] of ahead) next.push(...this.rooms(C, t, o, G))
    const q = this.quiet.wants(G, C, here, ahead)
    return { now: [...now, ...q.now], next: [...next, ...q.next] }
  }

  // Helpers

  /** Any loaded set that holds this clip. */
  private pack(rig: string, clip: string): Pack | null {
    return this.packs.find(rig, clip)
  }
  obj(
    clip: string,
    x: number,
    y: number,
    size: number,
    q: Time = { t: this.v.time * 120 },
    o: Look = {},
    face = 1,
  ) {
    return this.mid('objects', clip, x, y, size, q, o, face)
  }
  /** Draws a frame with the middle of its visible part on a point. */
  mid(rig: string, clip: string, x: number, y: number, size: number, q: Time = { t: 0 }, o: Look = {}, face = 1) {
    const p = this.pack(rig, clip)
    const f = p?.clips[clip]?.frames[0]
    if (!p || !f) return
    const cx = f.off[0] + f.off[2] / 2
    const cy = f.off[1] + f.off[3] / 2
    sprite(this.v.b, p, clip, q, x - (cx - f.pivot[0]) * size * face, y + (cy - f.pivot[1]) * size, size, face, 1, o)
  } // prettier-ignore
  /** Draws an object with its lowest visible point on the ground. */
  private stand(clip: string, x: number, fy: number, size: number, q: Time = { t: this.v.time * 120 }, o: Look = {}) {
    const p = this.pack('objects', clip)
    const f = p?.clips[clip]?.frames[0]
    if (!p || !f) return
    sprite(this.v.b, p, clip, q, x, fy + (f.off[1] + f.off[3] - f.pivot[1]) * size, size, 1, 1, o)
  }
  private sig(clip: string, x: number, y: number, size: number, q: Time, o: Look = {}, face = 1) {
    const p = this.pack('signals', clip)
    if (p) sprite(this.v.b, p, clip, q, x, y, size, face, 1, o, 'center')
  }
  /** Size of a figure's full cell when its resting body has the given height. */
  private cellFor(p: Pack, tall: number, clip = 'idle', wide = false): number {
    const c = p.clips[clip] ?? Object.values(p.clips)[0]!
    if (wide) return tall / Math.max(...c.frames.map((f) => f.off[2]))
    return tall / c.frames[0]!.off[3]
  }
  npc(id: string, clip: string, x: number, fy: number, face: number, o: Look = {}) {
    const p = this.packs.get(`npc.${id}`)
    if (!p) return
    const cycle = Math.floor(this.v.time / 3 + D.branches.findIndex((b) => b.id === id) * 1.7)
    const choices: Record<string, string[]> = {
      idle: ['idle', 'wait', 'ponder', 'idle', 'scan', 'fidget'],
      work: ['work', 'practice', 'work', 'pause', 'resume', 'inspect', 'work', 'show'],
      talk: ['talk', 'listen', 'explain', 'ask', 'reply', 'agree'],
      relief: ['relief', 'thank', 'joy', 'trust'],
      surprise: ['surprise', 'doubt', 'warn', 'listen'],
    }
    const list = choices[clip] ?? [clip]
    const want = this.v.o.calm ? clip : list[cycle % list.length]!
    const name = p.clips[want] ? want : p.clips[clip] ? clip : 'idle'
    sprite(this.v.b, p, name, { t: this.v.time * 120 }, x, fy, this.cellFor(p, 1.85), face, 1, o)
  }
  /** Small lettering for numerals and rates, drawn once and kept. */
  text(s: string, x: number, y: number, h: number, tint = IVORY, a = 1) {
    let t = this.words.get(s)
    if (!t) {
      const c = document.createElement('canvas')
      const g = c.getContext('2d')!
      const font = '600 48px Georgia, "Times New Roman", serif'
      g.font = font
      c.width = Math.ceil(g.measureText(s).width) + 16
      c.height = 64
      g.font = font
      g.textBaseline = 'middle'
      g.lineWidth = 7
      g.strokeStyle = 'rgba(0,0,0,.75)'
      g.fillStyle = '#fff'
      g.strokeText(s, 8, 33)
      g.fillText(s, 8, 33)
      const im = g.getImageData(0, 0, c.width, c.height)
      const d = im.data
      for (let i = 0; i < d.length; i += 4) {
        const k = d[i + 3]! / 255
        d[i] = d[i]! * k
        d[i + 1] = d[i + 1]! * k
        d[i + 2] = d[i + 2]! * k
      }
      t = makeTex(im, false)
      this.words.set(s, t)
    }
    this.v.b.quad(t, 0, 0, t.w, t.h, x, y, (h * t.w) / t.h, h, { tint, a })
  }
  pop(clip: string, x: number, y: number, o: Partial<Pop> = {}) {
    if (this.pops.length >= this.v.fx.cap) this.pops.shift()
    this.pops.push({ rig: 'signals', clip, x, y, vx: 0, vy: 0, size: 3, rot: 0, face: 1, t: 0, life: 0.45, tint: 0xffffff, a: 1, add: 0, ...o })
  } // prettier-ignore
  private play(clip: string, ticks: number, rig = 'act') {
    this.act = { clip, at: this.now, n: ticks, rig }
  }
  private now = 0
  shift(dy: number) {
    for (const p of this.pops) p.y += dy
    this.wings.y += dy
    this.quiet.shift(dy)
  }
  step(dt: number) {
    for (const p of this.pops) {
      p.t += dt
      p.x += p.vx * dt
      p.y += p.vy * dt
    }
    this.pops = this.pops.filter((p) => p.t < p.life)
    this.quiet.step(dt)
  }
  ghost(G: GameState | null) {
    this.racer = G
  }

  // Events

  react(events: readonly GameEvent[], G: GameState, C: Content) {
    const R = G.run
    if (!this.on || !R?.af) return
    const w = R.weapon
    const v = this.v
    const now = context(C, G, idle())
    this.traces.react(events, now, this.here)
    this.quiet.react(events, now)
    for (const e of events) {
      if (e.kind === 'hit' && e.n > 0 && isExtra(w)) this.pop(`${w}.hit`, e.x, e.y, { size: 4.2, face: R.p.face })
      else if (e.kind === 'land' && e.n > 24) this.pop('world.landing', e.x, e.y - R.p.g * 0.7, { size: 3 })
      if (e.kind !== 'af') continue
      const [a, b = '', c = ''] = e.id.split('.')
      switch (a) {
        case 'swap':
          this.pop('world.swap', e.x, e.y, { size: 3.4, face: R.p.face })
          this.play('swapIn', 20)
          break
        case 'guard':
          if (b === 'miss') this.act = null
          break
        case 'parry':
          this.pop(b === 'perfect' ? 'world.perfect' : 'world.parry', e.x, e.y, { size: b === 'perfect' ? 5 : 3.6, add: 0.3 })
          this.play('riposte', 37)
          break
        case 'perfect':
          this.pop('world.perfect', R.p.x, R.p.y, { size: 5, add: 0.3 })
          this.play('dodge', 37)
          v.jolt(0.35, 3)
          break
        case 'brace':
          this.pop('world.parry', e.x, e.y, { size: 4 })
          break
        case 'execute':
          if (b === 'strike') {
            this.pop('world.execute', e.x, e.y, { size: 6, add: 0.3, life: 0.55 })
            v.jolt(0.7, 6)
          } else this.pop('world.splinter', e.x, e.y, { size: 3 })
          break
        case 'reel':
          if (!b) this.pop('world.grapple', e.x, e.y, { size: 3.4 })
          else if (b === 'none') this.pop('world.hook', R.p.x + R.p.face * 1.4, R.p.y + 0.8, { size: 2.4, a: 0.6 })
          break
        case 'super':
          if (b === 'pulse') {
            this.pop(`${w}.super`, e.x, e.y, { size: e.n * 2.5, life: 0.4, add: 0.35 })
            v.jolt(0.55, 5)
          }
          break
        case 'skill':
          this.pop(`${b}.skill`, e.x + (b === 'razor' ? 0 : R.p.face * 1.3), e.y, { size: 5, face: R.p.face })
          break
        case 'tech':
          if (['land', 'reply', 'caught'].includes(b)) this.pop(b === 'land' ? 'world.landing' : 'world.parry', e.x, e.y, { size: b === 'land' ? 6 : 4 })
          else {
            const clip = this.release?.techniques[G.af!.tech]
            if (clip) this.play(clip, 45, 'tech')
            this.pop('world.stamp', R.p.x, R.p.y, { size: 4, add: 0.4 })
          }
          break
        case 'form':
          if (b !== 'fail' && b !== 'end') {
            this.play('transform', 45)
            v.fx.spawn('phaseBurst', e.x, e.y, { size: 6, tint: TINTS[b] ?? AMBER, add: 0.8, life: 0.6 })
          } else if (b === 'end') v.fx.spawn('soul', e.x, e.y, { size: 4, life: 0.6 })
          break
        case 'power':
          if (b === 'fail' || b === 'none') this.pop('world.splinter', e.x, e.y, { size: 2.4, tint: 0xb9c0c8 })
          else if (this.pack('signals', `power.${b}`)) this.pop(`power.${b}`, e.x, e.y, { size: 6, life: 0.7, add: 0.3 })
          else v.fx.spawn('phaseBurst', e.x, e.y, { size: 4.5, tint: CYAN, add: 0.7, life: 0.5 })
          break
        case 'puzzle':
          if (b === 'step') this.pop('world.spark', e.x, e.y, { size: 3.4 })
          else if (BRANCH[b]) {
            this.pop('world.stamp', e.x, e.y, { size: 6, life: 0.7 })
            v.fx.spawn('bell', e.x, e.y, { size: 7, life: 1, add: 0.5 })
          } else if (b === 'reset') this.pop('world.splinter', e.x, e.y, { size: 4, tint: 0xb9c0c8 })
          break
        case 'rescue':
        case 'seal':
        case 'latch':
        case 'garden':
          this.pop('world.stamp', e.x, e.y + 0.6, { size: 6, life: 0.8, add: 0.3 })
          break
        case 'rail':
          this.pop('world.rail', e.x, e.y, { size: b === 'break' ? 5 : 3 })
          if (b === 'break') v.jolt(0.4, 4)
          break
        case 'spikes':
          this.pop('world.rail', e.x, e.y, { size: 4 })
          break
        case 'spill':
          this.pop('world.coin', e.x, e.y, { size: 4, vy: b ? 2 : -1 })
          break
        case 'cocoon':
          this.pop('world.splinter', e.x, e.y, { size: b === 'break' ? 4.5 : 2.6, tint: 0xffd27d })
          break
        case 'spine':
          this.pop('world.paper', e.x, e.y, { size: b === 'break' ? 5 : 3 })
          break
        case 'pollen':
        case 'spring':
        case 'plate':
        case 'loom':
          this.pop(a === 'loom' ? 'world.thread' : 'world.spark', e.x, e.y, { size: 3 })
          break
        case 'wrap':
          v.fx.spawn('phaseBurst', e.x, e.y, { size: 8, tint: 0xffe6b8, add: 0.7, life: 0.6 })
          break
        case 'law':
          this.pop('world.ink', e.x, e.y, { size: 4.6 })
          break
        case 'hidden':
          v.fx.spawn('bell', e.x, e.y, { size: 9, life: 1.2, add: 0.6 })
          break
        case 'event':
          if (b === 'win' || b === 'stamp') this.pop('world.stamp', e.x, e.y + 0.6, { size: 6, life: 0.8 })
          else if (!c) this.pop(`event.${b}`, e.x, e.y + 2.6, { size: 4.4, life: 1.6 })
          break
        case 'flood':
          this.pop('world.ripple', e.x, e.y, { size: 4 })
          break
        case 'hunt':
        case 'dummy':
        case 'boss':
          if (b === 'parry' || b === 'parried') this.pop('world.parry', e.x, e.y, { size: 4 })
          break
        case 'feather':
          v.fx.spawn('petals', e.x, e.y, { size: 3 })
          break
        case 'armor':
          this.pop('world.shatter', e.x, e.y, { size: 3.4 })
          break
        case 'charm':
          v.fx.spawn('phaseBurst', e.x, e.y, { size: 3.4, tint: TINTS.lust!, add: 0.6 })
          break
        case 'pride':
          this.pop('world.spark', e.x, e.y, { size: 5, tint: TINTS.pride! })
          break
        case 'envy':
          this.pop('world.spark', e.x, e.y, { size: 3.4, tint: TINTS.envy! })
          break
        case 'heal':
          v.fx.spawn('soul', e.x, e.y, { size: 2.6, life: 0.6, add: 0.8, tint: 0x9affb0 })
          break
        case 'legend':
          v.fx.spawn('phaseBurst', R.p.x, R.p.y, { size: 5, tint: AMBER, add: 1 })
          break
        default:
      }
    }
  } // prettier-ignore

  // Scenery

  backdrop(look: string, a: number, cy: number, along: number, cx: number): boolean {
    if (this.quiet.w && this.shaft?.(cx, cy)) return true
    const b = BORROW[look]
    const p = this.painting(look)
    if (!b?.paint || !p) return false
    const { v } = this
    const calm = v.o.calm
    const { vw, vh } = v
    const file = this.wide && p.wide ? p.wide : p.plate
    const pal = v.assets.scene(look)?.palette ?? []
    v.fill(cx - vw / 2 - 1, cy - vh / 2 - 1, cx + vw / 2 + 1, cy + vh / 2 + 1, parseInt((pal[1] ?? '#22304a').slice(1), 16), a)
    const t = file ? v.assets.get(`afterfall/${file}`) : null
    if (t) {
      const ratio = t.w / t.h
      const h = Math.max(vh * 1.16, (vw * 1.06) / ratio)
      const slack = Math.max(0, (h - vh) / 2 - 0.2)
      const side = Math.max(0, (h * ratio - vw) / 2 - 0.2)
      // The nested chamber shrinks behind the courier while the shelves keep their size.
      v.b.quad(t, 0, 0, t.w, t.h, cx - (calm ? 0 : clamp(cx * p.factor, -side, side)), cy + (calm ? 0 : lerp(-slack, slack, along)), h * ratio * this.zoom, h * this.zoom, { a })
      if (this.zoom < 0.99) for (const z of [1 / this.zoom, 1]) v.kit('hex', cx, cy, vh * 1.15 * this.zoom * z, vh * 1.15 * this.zoom * z, { tint: 0xcbb2f2, a: 0.5 * a })
    }
    this.cutouts(look, a, cy, cx, 0)
    // The same quiet centre as in the original circles keeps figures readable.
    v.fill(cx - vw / 2 - 1, cy - vh / 2 - 1, cx + vw / 2 + 1, cy + vh / 2 + 1, parseInt((pal[1] ?? '#22304a').slice(1), 16), a * (v.o.contrast ? 0.62 : 0.24))
    return true
  } // prettier-ignore
  /** Painted cutouts behind the shelves, then very faint ones in front of everything. */
  cutouts(look: string, a: number, cy: number, cx: number, i: 0 | 1) {
    const p = this.painting(look)
    const l = p?.layers[i]
    const b = BORROW[look]
    if (!l || !b) return
    const { v } = this
    const t = v.assets.get(`afterfall/${l.file}`)
    if (!t) return
    const par = v.o.calm ? 1 : v.o.parallax / 100
    const rate = 1 - (1 - l.factor) * par
    const size = i ? 9 : 10.5
    const gap = i ? 34 : 27
    const at = cy * (1 - (v.o.calm ? 1 : l.factor * par))
    void rate
    for (let k = Math.floor((cy - v.vh / 2 - at - size) / gap); k * gap + at < cy + v.vh / 2 + size; k++) {
      const side = (k & 1) === i ? 1 : -1
      const y = at + k * gap + (i ? 9 : 0)
      const bob = v.o.calm ? 0 : Math.sin(v.time * 1.4 + k) * 0.12
      v.b.quad(t, 0, 0, t.w, t.h, cx * (1 - l.factor) + side * (i ? 12.4 : 8.6), y + bob, (size * t.w) / t.h, size, {
        a: a * Math.min(l.alpha, i ? 0.18 : 0.86) * (i ? 1 : 0.9), flipX: side < 0, tint: i ? 0xffffff : 0xd4dbe4,
      })
    }
  } // prettier-ignore
  private zoom = 1
  /** Replaces the scenery for a place that has no walls. */
  private shaft: ((cx: number, cy: number) => boolean) | null = null
  motes(look: string, cy: number, cx: number): boolean {
    const b = BORROW[look]
    if (!b) return false
    if (!b.mote || this.v.o.calm) return !!b.paint
    const { v } = this
    const p = this.pack('signals', b.mote)
    if (!p) return !!b.paint
    const quiet = v.warning ? 0.5 : 1
    const n = Math.round(({ high: 64, medium: 36, low: 14 }[v.assets.quality] * quiet * v.o.particles) / 100)
    const h = v.vh + 4
    for (let i = 0; i < n; i++) {
      const r = (k: number) => {
        const x = Math.sin((i + k) * 127.1 + 11.7) * 43758.5453
        return x - Math.floor(x)
      }
      const deep = 0.4 + r(0) * 0.7
      const y = ((((r(0.5) * h + b.drift * v.time * (0.6 + deep) - cy * (1 - deep) * 0.5) % h) + h) % h) - h / 2
      const x = ((((r(0.25) * v.vw + Math.sin(v.time * 0.6 + i) * 1.4 + v.time * 0.3) % v.vw) + v.vw) % v.vw) - v.vw / 2
      this.sig(b.mote, cx + x, cy + y, 1.5 * deep, { t: v.time * 120 + i * 17 }, { a: 0.55 * deep })
    }
    return true
  }

  // Rooms

  /** Shelves that only the expansion adds or moves. Returns true when the ordinary list is replaced. */
  supports(S: S, g: Geo, ord: number, shelf: (p: Sup, a: number, gate: boolean) => void): boolean {
    if (!this.on || !S.R.af) return false
    const id = g.room.id
    const x = S.R.af.fx
    const own = id === 'station' || id.startsWith('annex.') || /^[a-z]+\.[0-3]$/.test(id)
    if (!own) return false
    const { v } = this
    const list = S.sups.filter((p) => p.ord === ord)
    const solid = new Set(list.map((p) => p.i))
    for (const p of g.plats) {
      if (solid.has(p.i) || !v.onView(p.y)) continue
      const st = S.R.rooms[ord]!.plat[p.i]!
      const reef = x?.ord === ord && x.q.rule === 'void' && p.i >= 2 && p.i <= 5
      if (!reef && st > -90 && st < 0) v.outline(p, 0.25 + 0.5 * (1 + st / 90))
      // The next support of the reef is outlined for ninety ticks before the change.
      if (reef) v.outline(p, x.q.time % 240 >= 150 && reefSolid(p.i, (Math.floor(x.q.time / 240) + 1) % 2) ? 0.95 : 0.3)
    }
    for (const p of list) {
      if (!v.onView(p.y)) continue
      if (p.i >= 320) {
        // Lift plates: the painted deck lies a little above the foot of the drawing.
        this.stand('station.lift', (p.x0 + p.x1) / 2, p.y - 0.42, 6.4)
        v.fill(p.x0, p.y - 0.09, p.x1, p.y, IVORY, 0.9)
      } else if (p.i >= 310) {
        const ink = p.mat === 'arch'
        v.fill(p.x0, p.y - 0.34, p.x1, p.y, ink ? 0x3a2418 : 0xbfeaff, 0.85)
        v.fill(p.x0, p.y - 0.1, p.x1, p.y, ink ? AMBER : 0xffffff, 0.95)
      } else if (p.i >= 300) this.odd(p, x)
      else {
        const leaving = x?.ord === ord && x.q.rule === 'void' && p.i >= 2 && p.i <= 5 && x.q.time % 240 >= 150
        shelf(p, leaving && !v.o.calm ? 0.55 + 0.3 * Math.sin(v.time * 14) : 1, p.mat === 'gate' || p.mat === 'iceGate')
      }
    }
    return true
  } // prettier-ignore
  private odd(p: Sup, x: FloorX | null) {
    const { v } = this
    const tint = { rail: 0xe9e6d8, life: 0xffd27d, paint: 0xf6f6f2, memory: 0xe2574c }[p.mat === 'rail' ? 'rail' : (x?.q.rule ?? '')] ?? IVORY
    if (p.mat === 'rail') {
      v.line(p.x0, p.y, p.x1, p.y, 0.12, tint, 0.9)
      for (let i = p.x0 + 1; i < p.x1; i += 2) v.line(i, p.y, i, p.y + 0.4, 0.07, tint, 0.7)
      return
    }
    v.fill(p.x0, p.y - 0.36, p.x1, p.y, INK, 0.75)
    for (let i = 0; i < 3; i++) v.line(p.x0, p.y - 0.06 - i * 0.12, p.x1, p.y - 0.06 - i * 0.12, 0.05, tint, 0.95 - i * 0.25, i ? 0.35 : 0)
  } // prettier-ignore

  /** Everything that stands in a room, behind the figures. */
  dress(S: S, g: Geo, ord: number) {
    if (!this.on || !S.R.af) return
    const { v } = this
    const id = g.room.id
    const here = ord === S.R.ord
    for (const q of g.props) if (q.kind === 'line' && v.onView(q.y)) {
      v.kit('glow', q.x, q.fy + 0.8, 2.6, 2.6, { tint: CYAN, a: 0.3, add: 1 })
      v.object('memory', q.x, q.fy + 0.12, 1.3)
    }
    this.quiet.behind(S, g, ord)
    if (id === 'station') return this.hub(S, g)
    if (!here) return
    if (id.startsWith('annex.')) this.annex(S, g)
    const x = S.R.af.fx
    if (x && x.ord === ord) this.floor(S, x)
    this.route(S)
    if (S.R.af.ev && live(S)) this.weatherBehind(S)
    const r = rail(S)
    if (r && v.onView(r.y)) {
      const at = r.side * 12.6
      if (!r.broken) for (const h of [0.5, 1.1, 1.8]) v.line(at - 0.5, r.y + h, at + 1.3, r.y + h, 0.1, AMBER, 0.9)
      if (!r.broken) v.line(at, r.y, at, r.y + 2.1, 0.16, AMBER, 0.95)
      for (let i = 0; i < 4; i++) v.kit('arrow', r.side * 13.6, r.y + 0.35 + i * 0.5, 0.55, 0.6, { rot: (-r.side * Math.PI) / 2, tint: r.broken ? IVORY : 0x9aa3ad, a: r.broken ? 1 : 0.6 })
    }
  } // prettier-ignore

  /** Brass doors for the lifts on the main route and the way to the Station. */
  private door(x: number, fy: number, branch: string, open: boolean) {
    const { v } = this
    this.wood.put(v.b, 'lift', x, fy, open ? {} : { tint: 0xb9c0c8 })
    if (open) {
      v.kit('glow', x, fy + 1.5, 4.6, 4.6, { tint: AMBER, a: 0.3, add: 1 })
      const bob = v.o.calm ? 0 : (v.time % 1) * 0.3
      for (const i of [0, 1]) v.kit('arrow', x, fy + 0.9 - i * 0.4 - bob, 0.6, 0.45, { tint: AMBER, a: 0.9 - i * 0.4 })
    } else this.wood.put(v.b, 'grille', x, fy)
    this.obj(`lift.${branch}`, x, fy + 1.9, 3.1, { t: 0 }, open ? {} : { gray: 0.7, tint: 0xb9c0c8 })
  }
  private route(S: S) {
    const { v } = this
    const l = latchAt(S)
    if (l && v.onView(l.fy)) this.door(l.x, l.fy, l.branch, latchOpen(S, l.branch))
    const r = liftAt(S)
    if (r && S.G.af!.p.doors.includes(r.branch) && v.onView(r.fy)) this.door(r.x, r.fy, r.branch, true)
    const d = inSide(S) ? null : doorAt(S)
    if (d && v.onView(d.fy)) {
      v.kit('glow', d.x, d.fy + 1.6, 5, 5, { tint: AMBER, a: 0.34, add: 1 })
      if (d.letter) this.obj('station.letter', d.x, d.fy + 1.5 + (v.o.calm ? 0 : Math.sin(v.time * 1.8) * 0.12), 3.4)
      else this.stand('station.gate', d.x, d.fy, 4.8)
    }
    const h = floorDoor(S)
    if (h && v.onView(h.y)) {
      v.object('reflection', h.x, h.y + 1.6, 3.2)
      v.kit('ring', h.x, h.y + 1.6, 3.6, 3.6, { tint: CORAL, a: 0.8 })
    }
    const s = growth(S.G.af!.p).tier >= 3 ? hiddenSign(S) : null
    const near = s ? 1 - Math.hypot(S.P.x - s.x, S.P.y - s.y - 1.6) / 9 : 0
    if (s && near > 0) {
      const a = Math.min(1, near * 2)
      v.kit('glow', s.x, s.y + 1.7, 4.4, 4.4, { tint: AMBER, a: 0.4 * a, add: 1 })
      this.obj(`seal.${s.id}`, s.x, s.y + 1.7, 2.6, { t: 0 }, { gray: 0.6, tint: AMBER, a: 0.75 * a })
    }
  } // prettier-ignore

  // The Station

  private hub(S: S, g: Geo) {
    const { v } = this
    const k = S.G.af!
    const p = k.p
    const n = growth(p)
    const top = g.top
    const floor = top - 18
    const loft = top + LOFT
    const face = (x: number) => (S.P.x < x ? -1 : 1)
    // Wall fabric of the residence colours the upper floor.
    const wall = { linen: 0x6f7f86, moss: 0x5f7d58, midnight: 0x2a3560 }[p.decor] ?? 0x6f7f86
    v.fill(-HALF, floor, HALF, top + 6, wall, 0.2)
    D.branches.forEach((b, i) => {
      const x = -18 + i * 4.5
      const lit = p.letters.includes(b.id)
      if (lit) v.kit('glow', x, loft + 5, 5, 5, { tint: AMBER, a: 0.25, add: 1 })
      this.obj(lit ? 'window.lit' : 'window.dark', x, loft + 5, 5.6, { t: v.time * 120 + i * 40 }, { a: 0.95 })
      this.quiet.pane(x, loft, i)
    })
    // Lamps, then market tables, answer the third and the sixth letter.
    if (n.tier >= 2) for (const x of [-14, -2, 6, 13]) {
      this.wood.put(v.b, 'post', x, floor)
      v.object('lantern', x, floor + 3.2, 1.3)
      v.kit('glow', x, floor + 3.2, 4, 4, { tint: AMBER, a: 0.35, add: 1 })
    }
    if (n.tier >= 3) for (const x of [-12.4, 12.2]) {
      this.wood.put(v.b, 'market', x, floor)
      v.object('shard', x - 0.7, floor + 1.25, 0.6)
      v.object('memory', x + 0.5, floor + 0.95, 0.8)
    }
    for (const s of STALLS) {
      const y = top + s.y
      const open = openStall(S, s.id)
      if (s.branch) {
        const b = BRANCH[s.branch]!
        // An empty place keeps the outline of whoever belongs there and the sign of the circle.
        if (!open) {
          this.npc(b.id, 'idle', s.x + 1.2, y, -1, { tint: 0x101824, a: 0.45 })
          this.obj(`lift.${b.id}`, s.x - 0.6, y + 2, 2.2, { t: 0 }, { a: 0.4, gray: 1 })
          continue
        }
        const near = Math.abs(S.P.x - s.x) < 3 && Math.abs(S.P.y - y - HY) < 2
        const place = D.branches.findIndex(d => d.id === b.id)
          const group = place === 0 && Math.floor(v.time / 36) % 2 ? 9 : place
          const guest = this.packs.get('crowd.' + group)
          if (guest) {
            const which = (Math.floor(v.time / 12) + place) % 3
            const anim = (near && !v.o.calm ? 'wave' : 'rest') + which
            sprite(v.b, guest, anim, { t: v.o.calm ? 0 : v.time * 120 }, s.x - 1.65, y, 1.86, 1, 1, { a: 0.72, gray: 0.2 })
          }
          this.stallArt(S, s.id, s.x, y)
        // Residents with a day of their own are drawn where they are. A card on the desk keeps the service open.
        if (this.quiet.residents) {
          if (this.quiet.away(S, b.id)) this.wood.put(v.b, 'page', s.x + 0.9, y + 0.95, {}, 0.34)
        } else this.npc(b.id, near ? 'talk' : 'work', s.x + 1.3, y, near ? face(s.x + 1.3) : -1)
        continue
      }
      if (s.id === 'bell') {
        v.kit('glow', s.x, y + 1.7, 5.6, 5.6, { tint: AMBER, a: 0.4, add: 1 })
        v.object('bell', s.x, y, p.letters.length === 9 ? 4.4 : 3.1, { rot: v.o.calm ? 0 : Math.sin(v.time * 1.3) * 0.04 })
      } else if (s.id === 'lever') {
        this.wood.put(v.b, 'arm', s.x, y + 0.25, { rot: k.lever ? 0.45 : -0.45, gray: open ? 0 : 0.85 })
        this.wood.put(v.b, 'quadrant', s.x, y)
      } else if (s.id === 'desk') {
        this.wood.put(v.b, 'desk', s.x, y)
        this.obj('station.letter', s.x, y + 1.45, 2.3, { t: 0 }, open ? {} : { gray: 0.9, a: 0.6 })
      } else {
        // The clock hides a door with nine pins, and its drawing number is the number of letters.
        this.stand('station.lock', s.x, y, 5.2, { k: (p.letters.length + 0.5) / 10 })
        v.kit('ring', s.x, y + 4.1, 1.5, 1.5, { tint: AMBER, a: 0.9 })
        const h = (v.time * 0.05) % (Math.PI * 2)
        v.line(s.x, y + 4.1, s.x + Math.sin(h) * 0.5, y + 4.1 + Math.cos(h) * 0.5, 0.07, IVORY, 1)
      }
    }
    k.shown.forEach((e, i) => this.obj(`decor.${e}`, -10.6 + i * 1.1, loft + 3.1, 2.6))
  } // prettier-ignore
  private stallArt(S: S, id: string, x: number, y: number) {
    const { v } = this
    const k = S.G.af!
    switch (id) {
      case 'workshop':
        this.wood.put(v.b, 'table', x - 0.3, y)
        this.mid('signals', 'world.spark', x - 0.3, y + 1.3, 2, { t: v.time * 120 })
        break
      case 'training':
        this.wood.put(v.b, 'target', x - 0.8, y)
        break
      case 'portal':
        this.stand('station.gate', x - 0.6, y, 5)
        break
      case 'map':
        this.wood.put(v.b, 'board', x - 0.8, y)
        D.branches.forEach((b, i) => v.kit('dot', x - 0.8 + (i & 1 ? 1 : -1) * (0.72 - i * 0.066), y + 2.4 - i * 0.15, 0.26, 0.26, { tint: k.p.doors.includes(b.id) ? 0x2d8c86 : 0x8a7a58 }))
        break
      case 'garden':
        k.garden.forEach((b, i) => {
          const at = x - 3.6 + i * 0.86 + (i > 4 ? 0.5 : 0)
          this.stand(`garden.${b}`, at, y, 2.9, undefined, { rot: this.traces.lean(S, b, at, y) })
        })
        break
      case 'residence':
        this.wood.put(v.b, 'bed', x - 0.8, y)
        break
      case 'museum':
        k.p.seals.forEach((b, i) => {
          const at = x - 3.4 + i * 0.95
          this.wood.put(v.b, 'plinth', at, y)
          this.obj(`seal.${b}`, at, y + 1.5, 2.1, { t: 0 })
        })
        break
      case 'research':
        this.wood.put(v.b, 'shelf', x - 0.8, y)
        break
      case 'music':
        this.wood.put(v.b, 'organ', x - 0.9, y)
        break
    }
  } // prettier-ignore

  // Annexes

  private annex(S: S, g: Geo) {
    const { v } = this
    const a = S.R.af!
    const id = annexOf(S)
    const q = a.puz
    const k = S.G.af!
    const b = BRANCH[id]!
    const done = k.p.letters.includes(id)
    annexLifts.forEach((l, i) => this.door(l.x, g.top + l.y, id, i === 0 || k.p.doors.includes(id)))
    const rx = RESIDENT.x
    const ry = g.top + RESIDENT.y
    const near = Math.hypot(S.P.x - rx, S.P.y - ry - HY) < 3.2
    this.npc(id, near ? (done ? 'relief' : q?.done ? 'surprise' : 'talk') : done ? 'work' : 'idle', rx, ry, S.P.x < rx ? -1 : 1)
    if (done && k.garden.includes(id)) this.stand(`garden.${id}`, rx + 2.4, ry, 3.4, undefined, { rot: this.traces.lean(S, id, rx + 2.4, ry) })
    else if (q?.done && !done) this.obj('station.letter', rx, ry + 2.8 + (v.o.calm ? 0 : Math.sin(v.time * 2) * 0.08), 2.2)
    if (!q) return
    const c = v.time
    const pick = (i: number) => (q.bits & (1 << i)) !== 0
    for (let i = 0; i < 3; i++) {
      const m = mark(S, id, i)
      if (!v.onView(m.y, 4)) continue
      const on = pick(i)
      const tint = on ? CYAN : IVORY
      switch (id) {
        case 'bellspring':
          v.line(m.x, m.y - 0.8, m.x, m.y + 0.6, 0.14, 0x9a6f3c, 1)
          this.wood.put(v.b, 'plaque', m.x, m.y + 0.38, { tint: on ? 0x3fa59d : 0xc08f43 })
          this.text(ROMAN[i]!, m.x, m.y + 0.9, 0.75)
          break
        case 'balcony':
          v.object('ribbon', m.x, m.y + 0.2, 1.9, { gray: on ? 0 : 0.5, rot: v.o.calm ? 0 : Math.sin(c * 2 + i) * 0.1 })
          v.kit('ring', m.x, m.y, 2, 2, { tint, a: on ? 0.9 : 0.5 })
          break
        case 'kitchen': {
          const low = 1 - q.low[i]! / 60
          this.wood.put(v.b, 'pot', m.x, m.y - 0.9)
          if (low > 0) v.fill(m.x - 0.95, m.y - 0.6, m.x + 0.95, m.y - 0.6 + 0.72 * low, 0x7fc8a0, 0.95)
          this.text(ROMAN[i]!, m.x, m.y + 0.8, 0.7, tint)
          break
        }
        case 'mint': {
          const at = q.pan[i]!
          if (at && q.sel !== i + 1) break
          this.wood.put(v.b, 'weight', m.x, m.y - 0.75, {}, 0.8 + i * 0.2)
          this.text(String(i + 1), m.x, m.y + 0.5 + i * 0.2, 0.7)
          if (q.sel === i + 1) for (const s of [-1, 1]) v.kit('arrow', m.x + s * 1.3, m.y, 0.7, 0.7, { rot: (s * Math.PI) / 2, tint: at === s ? AMBER : IVORY, a: at === s ? 1 : 0.5 })
          break
        }
        case 'ferry':
          v.kit('ring', m.x, m.y, 2.1, 2.1, { tint, a: on ? 1 : 0.7 })
          v.object('hook', m.x, m.y, 1.5)
          if (on && i && pick(i - 1)) v.cable(m.x, m.y, mark(S, id, i - 1).x, mark(S, id, i - 1).y)
          break
        case 'ash': {
          this.wood.put(v.b, 'page', m.x, m.y - 0.75, { tint: on ? 0xffffff : 0xe2d5b5 })
          const n = [1, 0, 2].indexOf(i)
          if (q.t > 0 || q.done) this.text(ROMAN[n]!, m.x, m.y, 0.85, on ? 0x2d8c86 : 0x8a4a2a)
          else for (let j = 0; j < 3; j++) v.fill(m.x - 0.36, m.y + 0.3 - j * 0.3, m.x + 0.36, m.y + 0.24 - j * 0.3, 0xb7a477, 0.7)
          break
        }
        case 'root': {
          const w = wearer(S, i)
          v.rig('imp', { clip: 'idle', t: c * 120 + i * 30 }, (w.x0 + w.x1) / 2, w.y0, S.P.x < m.x ? -1 : 1, 1, { gray: on ? 0 : 0.35 })
          if (!on) {
            v.kit('ring', m.x, m.y + 0.3, 1, 0.6, { tint: AMBER, a: 1 })
            v.line(m.x, m.y + 0.2, m.x + 1.6, m.y - 0.6, 0.12, 0xb9c0c8, 1, 0.25)
          } else v.kit('ring', m.x, m.y + 1.5, 0.8, 0.8, { tint: CYAN, a: 0.8 })
          break
        }
        case 'glass': {
          const e = decoy(S, i)
          const seen = exposed(S, i)
          for (const [r, real] of [[m, true], [e, false]] as const) {
            const bright = q.done || on || seen
            v.object('reflection', r.x, r.y + 0.3, 2.6, { a: on && !real ? 0.3 : 1, gray: bright && !real ? 0.8 : 0 })
            // Only the honest figure keeps a shadow once the lamp is raised.
            if (bright && real) {
              v.kit('glow', r.x + 0.5, r.y - 0.75, 2.6, 0.5, { tint: 0, a: 0.75 })
              v.kit('ring', r.x, r.y + 0.3, 2.9, 2.9, { tint: on ? CYAN : IVORY, a: 0.95 })
            } else if (bright) v.line(r.x - 0.7, r.y - 0.4, r.x + 0.7, r.y + 1, 0.12, CORAL, 0.9)
          }
          break
        }
        case 'lake': {
          // The four strokes are played back softly until the chord is held.
          const beat = Math.floor((c * 1.6) % 6)
          const hint = !q.done && q.t <= 0 && [0, 2, 1, 0][beat] === i
          const next = q.t > 0 && [0, 2, 1, 0][q.n] === i
          if (hint || next) v.kit('glow', m.x, m.y + 0.4, 3.6, 3.6, { tint: hint ? CYAN : AMBER, a: 0.5, add: 1 })
          v.object('bell', m.x, m.y - 0.75, 2.2, { rot: (hint || next) && !v.o.calm ? Math.sin(c * 9) * 0.1 : 0 })
          this.text(ROMAN[i]!, m.x, m.y + 1.9, 0.7, tint)
          break
        }
      }
    }
    if (id === 'mint') {
      const p = g.plats[4]!
      const x = (p.x0 + p.x1) / 2
      const sum = (s: number) => q.pan.reduce((n, w, i) => n + (w === s ? i + 1 : 0), 0)
      const held = a.use.t > 0 && S.P.sup === p.key
      const [l, r] = [sum(-1), sum(1)]
      const tilt = clamp((r + (held && l > r ? 3 : 0) - l - (held && l <= r ? 3 : 0)) * 0.1, -0.35, 0.35)
      this.wood.put(v.b, 'fulcrum', x, p.y)
      v.line(x - 2.6, p.y + 2.6 + tilt * 2.6, x + 2.6, p.y + 2.6 - tilt * 2.6, 0.16, 0xd2a75c, 1)
      for (const s of [-1, 1]) {
        const y = p.y + 2.6 - s * tilt * 2.6
        v.line(x + s * 2.6, y, x + s * 2.6, y - 1.2, 0.05, IVORY, 0.9)
        v.fill(x + s * 2.6 - 0.8, y - 1.35, x + s * 2.6 + 0.8, y - 1.2, 0xd2a75c, 1)
        let n = 0
        q.pan.forEach((w, i) => {
          if (w !== s) return
          this.wood.put(v.b, 'weight', x + s * 2.6 - 0.5 + n * 0.48, y - 1.2, {}, 0.45 + i * 0.12)
          n++
        })
      }
    }
    if (id === 'balcony' && !q.done) for (let y = g.bottom + 4; y < g.top - 2; y += 4) {
      const at = y + (v.o.calm ? 0 : (c * 4) % 4)
      if (v.onView(at, 1)) for (const s of [-3, 0, 3]) v.kit('arrow', s, at, 0.6, 0.8, { rot: Math.PI, tint: IVORY, a: 0.3 })
    }
    if (id === 'bellspring' || id === 'lake') {
      // The fall that turns into three steps of ice.
      const f = v.o.calm ? 0 : (c * 6) % 1.6
      for (let i = 0; i < 7; i++) for (let y = v.top + 1 - f; y > v.top - v.vh - 1; y -= 1.6) if (y < g.top && y > g.bottom) v.line(-1.8 + i * 0.6, y, -1.8 + i * 0.6, y - 0.9, 0.06, q.t > 0 ? 0xffffff : CYAN, q.t > 0 ? 0.7 : 0.34)
    }
    void b
  } // prettier-ignore

  // Floors of the small worlds

  private floor(S: S, x: FloorX) {
    const { v } = this
    const q = x.q
    const top = S.geo.top
    const c = v.time
    const left = q.freeze > q.time ? q.freeze - q.time : 0
    this.zoom = 1
    // Each floor shows its socket beside the entrance, bright while a cast is left.
    if (v.onView(top - 4)) this.obj(`socket.${x.id}`, 3.4, top - 2.2, 3.6, { t: c * 120 }, q.energy ? {} : { gray: 0.8, a: 0.6 })
    for (let i = 0; i < 2; i++) if (v.onView(top - 4)) v.kit(i < q.energy ? 'dot' : 'ring', 2.9 + i, top - 3.6, 0.32, 0.32, { tint: CYAN, a: 0.95 })
    switch (q.rule) {
      case 'fold': {
        const y = top - 49
        if (q.wraps < 2 && v.onView(y)) {
          v.line(-14, y, 14, y, 0.1, AMBER, 0.95, 0.7)
          for (const s of [-8, 0, 8]) v.kit('arrow', s, y - 1.2 - (v.o.calm ? 0 : (c % 1) * 0.4), 0.9, 0.7, { tint: AMBER, a: 0.8 })
          if (left) v.line(q.anchors[0]! > 0 ? 7 : -7, y, S.P.x, S.P.y, 0.05, CYAN, 0.6, 0.4)
        }
        for (let i = 0; i < 3; i++) {
          const y2 = S.geo.bottom + 4.2
          if (v.onView(y2)) v.kit(i <= q.wraps ? 'dot' : 'ring', -1.2 + i * 1.2, y2, 0.7, 0.7, { tint: AMBER, a: 0.95 })
        }
        if (left) this.sig('power.mobius', S.P.x, S.P.y + 1.8, 2, { k: 0.5 }, { a: 0.8 })
        break
      }
      case 'branch':
        for (let i = 0; i < 3; i++) {
          const t = target(S, i)
          if (!v.onView(top + t.y, 4)) continue
          if (x.season < 0) for (const s of [0, 1]) {
            const p = blossom(S, i, s)
            v.kit('ring', p.x, top + p.y, 1.8, 1.8, { tint: s ? CORAL : 0x9fe08a, a: 0.5 })
            this.leaf(p.x, top + p.y, s, 0.45)
          }
          else {
            const p = blossom(S, i, x.season)
            const got = (x.pollen & (1 << (i + 3 * x.season))) !== 0
            if (!got) v.kit('glow', p.x, top + p.y, 3, 3, { tint: x.season ? CORAL : 0x9fe08a, a: 0.45, add: 1 })
            this.leaf(p.x, top + p.y, x.season, got ? 0.4 : 1)
            if (x.n >= 2) {
              // The vines sleep in spring and are marked before they shoot in autumn.
              v.line(-6, top + p.y - 1.2, -6, top + p.y + 1.2, 0.14, x.season ? 0x8c3a34 : 0x5f8f4e, 0.9)
              const k = q.time % 240
              if (x.season && k >= 80 * i + 60 && k < 80 * i + 105) v.warn({ x0: -6, x1: S.P.x > -6 ? 8 : -14, y0: top + p.y - 0.4, y1: top + p.y + 0.4 }, (k - 80 * i - 60) / 45, IVORY)
            }
          }
        }
        if (x.season >= 0) v.kit('ring', -S.P.x, S.P.y, 1.9, 1.9, { tint: IVORY, a: 0.4 })
        break
      case 'scale': {
        this.zoom = [1, 0.7, 0.49][Math.min(2, q.nest)]!
        for (let i = 0; i < 2; i++) {
          const t = target(S, i)
          if (!v.onView(top + t.y, 4)) continue
          const on = x.nest.includes(i)
          for (const z of [1, 0.7, 0.49]) v.kit('hex', t.x, top + t.y + 1.3, 3 * z, 3 * z, { tint: on ? CYAN : 0xcbb2f2, a: (on ? 0.9 : 0.6) * z })
        }
        if (q.portal) {
          const y = top + q.portal.y
          if (v.onView(y)) v.kit('ring', q.portal.x, y + 0.3, 2.4, 2.4, { tint: CYAN, a: 0.9 })
          v.kit('ring', S.P.x, S.P.y, 2.2, 2.2, { tint: CYAN, a: 0.35 })
        }
        break
      }
      case 'law':
        for (let i = 0; i < 3; i++) {
          const t = target(S, i)
          const y = top + t.y + 1.2
          if (!v.onView(y, 3)) continue
          const shut = (q.bits & (1 << i)) !== 0
          v.fill(t.x - 0.85, y - 0.55, t.x + 0.85, y + 0.55, shut ? 0x6a4a34 : 0xf0dcae, 1)
          v.line(t.x, y - 0.55, t.x, y + 0.55, 0.08, 0x6a4a34, 1)
          if (!shut) {
            v.kit('glow', t.x, y, 3.4, 3.4, { tint: AMBER, a: 0.35, add: 1 })
            // Wind, falling ink and paired doors as three different signs.
            if (i === 0) for (const d of [0.2, -0.05, -0.3]) v.line(t.x - 0.6, y + d, t.x + 0.6, y + d + 0.1, 0.07, 0x3a5a78, 1)
            else if (i === 1) for (const d of [-0.4, 0.4]) v.kit('dot', t.x + d, y - 0.05, 0.42, 0.42, { tint: 0x261a30 })
            else for (const d of [-0.45, 0.45]) v.fill(t.x + d - 0.2, y - 0.4, t.x + d + 0.2, y + 0.35, 0x3a5a78, 1)
          }
        }
        if (!(q.bits & 1) && !v.o.calm) for (let i = 0; i < 9; i++) {
          const wx = ((((c * 5 + i * 3.7) % 30) + 30) % 30) - 15
          v.line(wx, v.top - ((i * 2.3) % v.vh), wx + 1.6, v.top - ((i * 2.3) % v.vh), 0.05, IVORY, 0.3)
        }
        if (!(q.bits & 2) && q.time % 240 >= 180) for (const s of [-5, 5]) v.warn({ x0: s - 0.4, x1: s + 0.4, y0: S.geo.bottom, y1: top }, (q.time % 240 - 180) / 60, CORAL)
        if (!(q.bits & 4)) {
          const y = S.geo.plats.at(-1)!.y
          if (v.onView(y)) for (const s of [-1, 1]) {
            v.fill(s * 4 - 0.9, y, s * 4 + 0.9, y + 2.7, 0x2a1c12, 1)
            v.fill(s * 4 - 0.75, y, s * 4 + 0.75, y + 2.55, 0x8c6239, 1)
            if (s === realDoor(x)) v.kit('glow', s * 4 + 0.7, y + 0.08, 3.4, 0.6, { tint: 0, a: 0.85 })
          }
        }
        if (x.mark) {
          const s = S.R.shots.find((z) => z.id === x.mark)
          if (s) v.kit('ring', s.x, s.y, 1.8, 1.8, { tint: AMBER, a: 1 })
        }
        break
      case 'void': {
        const beat = Math.floor((q.time % 240) / 60)
        for (let i = 0; i < 4; i++) v.kit(i <= beat ? 'dot' : 'ring', -1.5 + i, v.top - 1.4, 0.4, 0.4, { tint: IVORY, a: 0.9 })
        if (left) this.gauge(S, left / 180)
        break
      }
      case 'clock': {
        for (const s of [-1, 1]) {
          v.fill(s < 0 ? -14 : 5, v.top - v.vh, s < 0 ? -5 : 14, v.top, 0xffc070, 0.07)
          v.line(s * 5, v.top - v.vh, s * 5, v.top, 0.05, AMBER, 0.5, 0.8)
          this.text('I½', s * 9.5, v.top - 1.5, 0.9, AMBER, 0.8)
          if (x.cones & (s > 0 ? 2 : 1)) v.kit('ring', s * 9.5, v.top - 1.5, 1.8, 1.8, { tint: CYAN, a: 0.9 })
        }
        this.text('½', 0, v.top - 1.5, 0.9, 0xc9b3ed, 0.8)
        const held = x.mark === 'hand'
        for (const h of hands(x.n)) {
          const y = top + h.y
          if (!v.onView(y, 5)) continue
          const a = (x.hand / HAND) * Math.PI * 2
          v.kit('ring', h.x, y, 2.2, 2.2, { tint: AMBER, a: 0.9 })
          v.line(h.x, y, h.x + Math.cos(a) * 4, y + Math.sin(a) * 4, 0.7, held ? 0x9fb6e8 : 0xb87a3c, held ? 0.6 : 0.95)
          v.line(h.x, y, h.x + Math.cos(a) * 4, y + Math.sin(a) * 4, 0.18, held ? CYAN : IVORY, 1)
          if (held) v.object('hook', h.x, y, 1.5)
        }
        const f = S.R.foes.find((z) => z.id === x.mark)
        if (f) v.kit('ring', f.x, f.y, 2.4, 2.4, { tint: CYAN, a: 0.9 })
        if (left) this.gauge(S, left / 120)
        break
      }
      case 'life': {
        const phase = Math.floor(q.time / 720) % 3
        const soon = q.time % 720 >= 660
        for (let i = 0; i < 3; i++) {
          const k = cocoon(S, i)
          const y = top + k.y
          if (!v.onView(y, 3)) continue
          if (x.cocoon[i]! <= 0) {
            v.kit('ring', k.x, y, 1.2, 1.2, { tint: 0x9aa3ad, a: 0.4 })
            continue
          }
          const pulse = soon && !v.o.calm ? 0.2 * Math.sin(c * 14) : 0
          v.kit('glow', k.x, y, 3.6, 3.6, { tint: 0xffc060, a: 0.5 + pulse, add: 1 })
          v.kit('dot', k.x, y, 2.1, 2.9, { tint: 0xe9a24a, a: 0.92 })
          v.kit('dot', k.x, y + 0.1, 1.3, 2, { tint: 0xffe2a0, a: 0.9 })
          // Bud, leaf and ring name the platform, the moth and the husk.
          if (phase === 0) v.kit('hex', k.x, y, 1, 1, { tint: 0x7a4a20 })
          else if (phase === 1) this.leaf(k.x, y, 0, 1)
          else v.kit('ring', k.x, y, 1.1, 1.1, { tint: 0x7a4a20 })
          if (x.cocoon[i] === 1) v.line(k.x - 0.7, y + 0.9, k.x + 0.5, y - 0.7, 0.08, 0x7a4a20, 1)
        }
        const t = target(S, 1)
        const py = top + t.y
        if (v.onView(py)) {
          v.fill(t.x - 1, py, t.x + 1, py + (x.gate > 0 ? 0.08 : 0.2), x.gate > 0 ? CYAN : AMBER, 1)
          if (x.gate > 0) v.fill(t.x - 1, py + 0.4, t.x - 1 + (2 * x.gate) / 360, py + 0.5, CYAN, 0.9)
        }
        if (left) {
          const e = q.ghost[q.time - q.traceTick]
          if (e) this.v.rig('courier', { clip: 'idle', t: c * 60 }, e.x, top + e.y - 0.8, 1, 1, { tint: CYAN, a: 0.55, gray: 1 })
        }
        break
      }
      case 'paint': {
        const tints = [0xd9484f, 0x4a86d9, 0xf0c24a]
        for (let i = 0; i < 3; i++) {
          const t = target(S, i)
          const y = top + t.y + 1.2
          const on = (q.bits & (1 << i)) !== 0
          if (!v.onView(y, 3)) continue
          v.kit('glow', t.x, y, 3.2, 3.2, { tint: tints[i]!, a: on ? 0.6 : 0.3, add: 1 })
          v.kit('dot', t.x, y, 1.5, 1.5, { tint: tints[i]!, a: on ? 1 : 0.75 })
          // Triangle, wave and loop stay readable without colour.
          if (i === 0) v.kit('arrow', t.x, y, 0.7, 0.6, { rot: Math.PI, tint: INK })
          else if (i === 1) for (let j = 0; j < 4; j++) v.line(t.x - 0.45 + j * 0.22, y + (j & 1 ? 0.14 : -0.14), t.x - 0.23 + j * 0.22, y + (j & 1 ? -0.14 : 0.14), 0.1, INK, 1)
          else v.kit('ring', t.x, y, 0.75, 0.75, { tint: INK })
        }
        if (q.bits & 1) {
          const p = springPad(S)
          if (v.onView(p.y)) {
            v.fill(p.x - 1.1, p.y, p.x + 1.1, p.y + 0.22, tints[0]!, 1)
            v.kit('arrow', p.x, p.y + 1.1, 0.8, 0.7, { rot: Math.PI, tint: tints[0]!, a: 0.9 })
          }
        }
        if (q.bits & 2) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
          const y = v.top - v.vh + ((((c * 4 + i * 3) % 18) + 18) % 18)
          v.kit('arrow', s * 12.8, y, 0.7, 0.8, { rot: Math.PI, tint: tints[1]!, a: 0.7 })
        }
        if (left && left < 90) this.gauge(S, left / 300)
        break
      }
      case 'memory':
        for (let i = 0; i + 1 < q.trail.length; i += 8) v.kit('dot', q.trail[i]!.x, top + q.trail[i]!.y, 0.14, 0.14, { tint: 0xe2574c, a: 0.2 + (0.5 * i) / q.trail.length })
        if (S.R.af!.safe.length > 2) v.kit('ring', S.R.af!.safe[0]!, S.R.af!.safe[1]!, 1.8, 1.8, { tint: AMBER, a: 0.5 })
        break
      case 'watch': {
        const shut = q.freeze <= q.time && q.time - q.lastTurn >= 60
        const y = v.top - 1.6
        v.kit('glow', 0, y, 5, 2.6, { tint: 0xc9a94e, a: 0.5, add: 1 })
        v.kit('ring', 0, y, 3.2, shut ? 0.35 : 1.7, { tint: 0xffe9a6, a: 1 })
        if (!shut) v.kit('dot', clamp(S.P.x / 14, -1, 1) * 0.6, y, 0.8, 0.8, { tint: left ? CYAN : 0xffe9a6 })
        for (let i = 0; i < 4; i++) {
          const ay = top - 11 - 7 * i
          const ax = q.anchors[i]!
          if (v.onView(ay)) v.kit('ring', Math.sign(ax) * (Math.abs(ax) === 7 ? 4 : 7), ay, 0.9, 0.9, { tint: IVORY, a: shut ? 0.9 : 0.3 })
        }
        if (left) this.gauge(S, left / 240)
        break
      }
    }
  } // prettier-ignore
  /** Round leaves belong to spring and serrated ones to autumn. */
  private leaf(x: number, y: number, season: number, a: number) {
    const { v } = this
    for (let i = 0; i < 5; i++) {
      const t = (i * Math.PI * 2) / 5 + (v.o.calm ? 0 : Math.sin(v.time + i) * 0.05)
      const [px, py] = [x + Math.cos(t) * 0.45, y + Math.sin(t) * 0.45]
      if (season) v.kit('arrow', px, py, 0.6, 0.6, { rot: t + Math.PI / 2, tint: 0xe0503f, a })
      else v.kit('dot', px, py, 0.62, 0.62, { tint: 0x9fe08a, a })
    }
    v.kit('dot', x, y, 0.5, 0.5, { tint: AMBER, a })
  }
  /** Remaining time of an active power, drawn over the head. */
  private gauge(S: S, k: number) {
    const { v } = this
    const y = S.P.y + S.P.g * 1.7
    v.fill(S.P.x - 0.8, y, S.P.x + 0.8, y + 0.14, INK, 0.8)
    v.fill(S.P.x - 0.8, y, S.P.x - 0.8 + 1.6 * clamp(k, 0, 1), y + 0.14, CYAN, 1)
  }

  // Events of the changing descent

  private weatherBehind(S: S) {
    const { v } = this
    const e = S.R.af!.ev!
    const w = v.vw
    const c = v.time
    if (e.id === 'blood') {
      v.fill(-w, v.top - v.vh, w, v.top, 0x7a1626, 0.13)
      this.obj('decor.blood', 9, v.top - 3.2, 5)
    } else if (e.id === 'toll') {
      for (const x of [-11, -4, 4, 11]) v.line(x, v.top, x, v.top - 5 - Math.sin(x) * 2 - (v.o.calm ? 0 : Math.sin(c * 1.6 + x) * 0.4), 0.09, AMBER, 0.7)
      const l = latchAt(S)
      if (l) v.kit('ring', l.x, l.fy + 1.5, 4.4, 4.4, { tint: AMBER, a: 0.6 + 0.3 * Math.sin(c * 3) })
    } else if (e.id === 'silence') v.fill(-w, v.top - v.vh, w, v.top, 0x101a30, 0.3)
    const s = stallAt(S)
    if (s) {
      const p = this.packs.get('event.traveler')
      v.fill(s.x - 1.8, s.fy + 0.6, s.x + 0.4, s.fy + 0.85, 0x7a5532, 1)
      for (const q of [-1.6, 0.2]) v.line(s.x + q, s.fy, s.x + q, s.fy + 2.9, 0.12, 0x7a5532, 1)
      this.obj('decor.caravan', s.x - 0.7, s.fy + 2.9, 8)
      v.object('lantern', s.x - 1.2, s.fy + 1.4, 0.9)
      if (p) sprite(v.b, p, 'idle', { t: c * 120 }, s.x + 1.1, s.fy, this.cellFor(p, 1.85), S.P.x < s.x ? -1 : 1)
    }
  } // prettier-ignore
  private weatherFront(S: S) {
    const { v } = this
    const e = S.R.af!.ev!
    if (e.id === 'flood') {
      const y = Math.min(e.y, v.top)
      const low = v.top - v.vh - 1
      if (y > low) {
        v.fill(-14, low, 14, y, 0x2f9aa8, 0.34)
        for (let i = 0; i < 14; i++) this.sig('world.ripple', -13 + i * 2, y, 2.6, { t: v.time * 120 + i * 13 }, { a: 0.8 })
        v.line(-14, y, 14, y, 0.12, 0xeafcff, 0.95)
      }
      for (const c of currents(S)) {
        if (!v.onView(c.y)) continue
        const used = e.ids.includes(c.id)
        for (let i = 0; i < 3; i++) v.kit('arrow', c.x, c.y - 2 + i * 0.8 + (v.o.calm ? 0 : (v.time % 1) * 0.5), 1, 0.7, { rot: Math.PI, tint: used ? 0x9aa3ad : CYAN, a: used ? 0.4 : 0.9 })
      }
    } else if (e.id === 'silence' && e.noise > 0) v.kit('ring', S.P.x, S.P.y, 16 * (1 - e.noise / 24) + 1, 16 * (1 - e.noise / 24) + 1, { tint: CORAL, a: e.noise / 24 })
  } // prettier-ignore

  // Figures

  /** Draws actors that only exist in the expansion. Returns true when the original drawing is not wanted. */
  foe(S: S, f: Foe, x: number, y: number): boolean {
    const a = S.R.af
    if (!this.on || !a) return false
    const { v } = this
    const e = a.ev
    if (f.tag === 'hunter' || f.tag === 'feather') {
      const hunter = f.tag === 'hunter'
      const p = this.packs.get(hunter ? 'event.hunter' : 'event.invader')
      const t = f.t
      const at = hunter ? 0 : (e?.t ?? 0) % 300
      if (f.mode === 'tell') {
        const k = hunter ? t / HUNT.tell : at / 90
        if (hunter) {
          const to = clamp(f.x + f.face * 8.7, f.x0, f.x1)
          v.warn({ x0: Math.min(f.x, to), x1: Math.max(f.x, to), y0: f.sy, y1: f.sy + 1.5 }, k, IVORY)
        } else v.strip(f.x, f.y, at >= 89 ? f.lx : S.P.x, at >= 89 ? f.ly : S.P.y, 1.2, k, IVORY)
        v.glyph(true, x, y + 1.9, k)
      }
      if (!p) return false
      const clip = f.hurtT > 6 ? 'hurt' : ({ tell: 'tell', act: 'release', stagger: 'grounded', recover: 'grounded' } as Record<string, string>)[f.mode] ?? (hunter ? 'move' : 'idle')
      const q: Time = clip === 'tell' ? { k: hunter ? t / HUNT.tell : at / 90 } : clip === 'release' ? { k: hunter ? (t - HUNT.tell) / HUNT.dash : (at - 90) / 72 } : { t: v.time * 120 }
      const size = this.cellFor(p, hunter ? 1.85 : 2.7)
      sprite(v.b, p, clip, q, x, hunter ? f.sy : y - 1.1, size, f.face, 1, { flash: f.hurtT > 6 ? 0.5 : 0 })
      if (hunter) for (const i of [-1, 0, 1]) v.line(x + i * 0.35 - 0.2, y + 2.4, x + i * 0.35 + 0.1, y + 1.7, 0.09, CORAL, 0.9)
      return true
    }
    if (f.tag === 'dummy' && f.seq === 61 && f.sx >= 90 && f.sx < 162 && f.mode !== 'stagger') {
      const k = Math.min(1, (f.sx - 90) / 60)
      v.kit('ring', x, y, 5.2, 5.2, { tint: IVORY, a: 0.4 + 0.5 * k })
      v.kit('ring', x, y, 5.2 + (1 - k) * 4, 5.2 + (1 - k) * 4, { tint: IVORY, a: 0.6 })
      v.glyph(true, x, y + 1.9, k)
    }
    if (e && live(S, 'blood') && e.ids[0] === f.id) this.sig('event.blood', x, y + 2.3, 2.6, { t: v.time * 120 })
    if (a.charm?.id === f.id) {
      v.line(S.P.x, S.P.y, x, y, 0.05, TINTS.lust!, 0.7, 0.35)
      v.kit('ring', x, y, 2.4, 2.4, { tint: TINTS.lust!, a: 0.9 })
    }
    if (S.R.act < a.frozen && Math.hypot(f.x - a.stat.x, f.y - a.stat.y) <= 6) v.kit('hex', x, y, 2.4, 2.4, { tint: CYAN, a: 0.9 })
    return false
  } // prettier-ignore
  /** Extra colour for an original figure in a special state. */
  tone(S: S, f: Foe): Look {
    const a = S.R.af
    if (!this.on || !a) return {}
    if (f.tag === 'copy') return { tint: 0x8a7fb0, gray: 0.9 }
    if (a.charm?.id === f.id) return { tint: 0xffc6d6 }
    if (live(S, 'silence') && !a.ev!.ids.includes(f.id) && !f.summon && f.ord === S.R.ord)
      return { tint: 0x9fb6d8, gray: 0.4 }
    return {}
  }

  boss(S: S, b: Boss, x: number, y: number): boolean {
    const id = hiddenId(b)
    const h = S.R.af?.hb
    if (!this.on || !id || !h) return false
    const { v } = this
    const p = this.packs.get(`boss.${id}`)
    const i = D.bosses.findIndex((d) => d.id === id)
    const tall = Math.max([4.8, 7.6, 6.4, 5.6, 5.8, 6.2, 4.7, 8.4][i] ?? 5, TALL * (this.release?.arenaScale[i] ?? 2))
    const by = b.by
    v.kit('glow', x, by + 0.06, tall * 1.1, 0.5, { tint: 0, a: 0.6 })
    if (id === 'archivist') for (const j of [0, 1] as const) {
      const at = SPINES[j]
      const left = h.books[j]
      v.fill(at - 0.55, by, at + 0.55, by + 2.2, left > 0 ? 0x7a3f78 : 0x3a2a3a, left > 0 ? 1 : 0.5)
      v.fill(at - 0.4, by + 0.2, at + 0.4, by + 2, left > 0 ? 0xf0dcae : 0x55465a, left > 0 ? 1 : 0.5)
      if (left > 0 && left < 20) v.fill(at - 0.6, by + 2.4, at - 0.6 + (1.2 * left) / 20, by + 2.52, CORAL, 1)
    }
    if (id === 'distance') for (const s of [-6, 6]) {
      v.kit('ring', s, by + 6, 1.9, 1.9, { tint: IVORY, a: 0.8 })
      v.object('hook', s, by + 6, 1.5)
    }
    if (!p) return true
    const m = D.patterns.find((d) => d.id === h.key)
    const live3 = m ? [m.tell, m.active, m.recovery] : undefined
    const size = this.cellFor(p, tall)
    // A moment before release the figure holds its last warning drawing.
    const age = h.mode === 'tell' ? Math.min(h.t, h.n - 1) : h.mode === 'act' ? (m?.tell ?? 0) + h.t : (m?.tell ?? 0) + (m?.active ?? 0) + h.t
    const [clip, q]: [string, Time] =
      h.mode === 'dead' ? ['defeat', { k: b.t / 150 }]
        : h.mode === 'phase' ? ['transition', { k: h.t / h.n }]
          : h.mode === 'intro' ? ['transition', { k: h.t / h.n }]
            : h.mode === 'recover' && b.hurtT > 4 ? ['flinch', { k: 1 - b.hurtT / 8 }]
              : h.key && live3 && !(h.mode === 'recover' && h.t > h.n * 0.8) ? [h.key, { age, ticks: live3 }] : ['idle', { t: v.time * 120 }]
    const a = h.mode === 'dead' ? 1 - clamp((b.t - 120) / 50, 0, 1) : 1
    sprite(v.b, p, clip, q, x, y - b.size / 2, size, b.face, 1, { a, flash: b.hurtT > 5 ? 0.35 : 0 })
    if (id === 'unborn' && h.shell > 0 && h.mode !== 'dead') for (let j = 0; j < h.shell; j++) v.kit('hex', x, y, b.size * (1.05 + j * 0.16), b.size * (1.05 + j * 0.16), { tint: 0xffd27d, a: 0.35 })
    if (h.mode === 'dead' && b.t > 60) this.obj(`seal.${id}`, x, by + 2 + (v.o.calm ? 0 : Math.sin(v.time * 2) * 0.1), 4, { t: 0 }, { a: clamp((b.t - 60) / 40, 0, 1) })
    return true
  } // prettier-ignore

  /** Warning and live areas of a hidden guardian, sampled from the same list that deals the damage. */
  tells(S: S, b: Boss): boolean {
    const id = hiddenId(b)
    const h = S.R.af?.hb
    if (!this.on || !id || !h) return false
    const m = D.patterns.find((d) => d.id === h.key)
    if (!m || (h.mode !== 'tell' && h.mode !== 'act')) return true
    const { v } = this
    const parry = m.kind === 'parry'
    const tint = parry ? IVORY : CORAL
    const x = b.x
    const by = b.by
    if (h.mode === 'act') {
      for (const q of reachAt(b, h, h.t)) {
        if (q.x1 - q.x0 > 1.9 || q.y1 - q.y0 > 1.9) v.warn(q, 1, tint, true)
        else v.kit('dot', (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, 1.1, 1.1, { tint, a: 0.45 })
        if (h.key !== 'age') this.sig(`danger.${h.key}`, (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, clamp(Math.max(q.x1 - q.x0, q.y1 - q.y0) * 1.5, 2.6, 7), { k: h.t / m.active }, {}, b.face)
      }
      if (h.key === 'age') this.ring(b, 1 + (8 * h.t) / m.active, tint, 1)
      if (h.key === 'pull') this.drag(b, 1)
      if (h.key === 'silence') this.hush(S, 1 - h.t / 24, true)
      return true
    }
    const k = h.t / Math.max(1, h.n)
    // Aim follows the courier until the last warning tick, so the preview does too.
    const seen: Hidden = { ...h, lx: clamp(S.P.x, -13, 13), ly: S.P.y - by }
    const areas = (n: number) => Array.from({ length: n }, (_, i) => reachAt(b, seen, Math.floor(((i + 0.5) / n) * m.active)))
    switch (m.kind) {
      case 'ring':
        this.ring(b, 1.5, tint, 0.4 + 0.5 * k)
        this.ring(b, 9, tint, 0.25 + 0.4 * k)
        break
      case 'orbit':
        this.ring(b, 5, tint, 0.5 + 0.4 * k)
        for (const q of reachAt(b, seen, 0)) v.kit('ring', (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, 1.5, 1.5, { tint, a: 0.95 })
        break
      case 'path':
      case 'arc':
        for (const list of areas(m.kind === 'path' ? 24 : 12)) for (const q of list) v.kit('dot', (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, 0.3, 0.3, { tint, a: 0.4 + 0.5 * k })
        if (m.kind === 'arc') for (const q of reachAt(b, seen, m.active - 1)) v.warn({ x0: q.x0, x1: q.x1, y0: by, y1: by + 1.4 }, k, tint)
        break
      case 'force':
        this.drag(b, 0.3 + 0.5 * k)
        break
      case 'still':
        this.hush(S, 1 - k, false)
        break
      case 'summon':
        for (const s of [-6, 6]) v.kit('ring', s, by + 1, 2.4, 2.4, { tint, a: 0.4 + 0.5 * k })
        break
      case 'parry': {
        if (h.key === 'toll') {
          v.warn({ x0: -14, x1: 14, y0: by, y1: by + 14 }, k * 0.6, tint)
          const r = 1.6 + (1 - k) * 12
          v.kit('ring', S.P.x, S.P.y, r, r, { tint, a: 0.9 })
          break
        }
        const dir = seen.lx < x ? -1 : 1
        v.strip(x, b.y, x + dir * 26, by + seen.ly, 1, k, tint)
        break
      }
      default: {
        // Wide areas are the union of the whole sweep, one box for each separate lane.
        const all = areas(8)
        const n = Math.max(...all.map((l) => l.length))
        for (let i = 0; i < n; i++) {
          const list = all.map((l) => l[i]).filter((q) => !!q)
          if (!list.length) continue
          v.warn({ x0: Math.min(...list.map((q) => q.x0)), x1: Math.max(...list.map((q) => q.x1)), y0: Math.max(by, Math.min(...list.map((q) => q.y0))), y1: Math.max(...list.map((q) => q.y1)) }, k, tint)
        }
        if (h.key === 'shear') for (let i = 0; i < 4; i++) v.kit('arrow', -9 + i * 6, by + 1, 1, 1, { rot: Math.PI / 2, tint, a: 0.4 + 0.5 * k })
      }
    }
    const i = D.bosses.findIndex((d) => d.id === id)
    const tall = Math.max([4.8, 7.6, 6.4, 5.6, 5.8, 6.2, 4.7, 8.4][i] ?? 5, TALL * (this.release?.arenaScale[i] ?? 2))
    this.sig(`tell.${h.key}`, x, by + tall + 1.3, 3.2, { k })
    v.glyph(parry, x + 1.7, by + tall + 1.3, k)
    return true
  } // prettier-ignore
  private ring(b: Boss, r: number, tint: number, a: number) {
    for (let i = 0; i < 40; i++) {
      const t = (i / 40) * Math.PI * 2
      const y = b.y + Math.sin(t) * r
      if (y > b.by - 0.3) this.v.kit('dot', b.x + Math.cos(t) * r, y, 0.5, 0.5, { tint, a })
    }
  }
  private drag(b: Boss, a: number) {
    const { v } = this
    for (let i = 0; i < 8; i++) {
      const s = i & 1 ? 1 : -1
      const d = 3 + ((i >> 1) * 3 - (v.o.calm ? 0 : (v.time * 4) % 3) + 12) % 12
      v.kit('arrow', b.x + s * d, b.by + 1 + (i % 4) * 1.4, 0.8, 0.9, { rot: (-s * Math.PI) / 2, tint: IVORY, a })
    }
  } // prettier-ignore
  private hush(S: S, k: number, live: boolean) {
    const { v } = this
    v.kit('ring', S.P.x, S.P.y, 3, 3, { tint: CORAL, a: 0.9 })
    v.line(S.P.x - 1, S.P.y - 1, S.P.x + 1, S.P.y + 1, 0.12, CORAL, live ? 1 : 0.6)
    v.fill(S.P.x - 1.2, S.P.y + 1.8, S.P.x - 1.2 + 2.4 * clamp(k, 0, 1), S.P.y + 1.95, CORAL, 1)
  }

  // The courier

  /** Chooses the special pose of this frame before anything asks for it. */
  frame(S: S) {
    const R = S.R
    const a = R.af
    this.now = R.act
    this.special = null
    this.quiet.frame(S)
    if (!this.on || !a) return
    this.here = lookOf(placeOf(S.C, R, R.ord))
    this.shaft = (cx, cy) => this.quiet.scenes.shaft(S, cx, cy)
    this.beat = clamp((R.act - this.lived) / 120, 0, 0.1)
    this.lived = R.act
    this.traces.walk(S, this.here)
    this.wind = S.half
    if (this.act && (this.now - this.act.at >= this.act.n || this.now < this.act.at)) this.act = null
    if (R.over === 'dead') return
    if (a.exec) this.special = { clip: 'execute', q: { k: a.exec.t / 36 } }
    else if (a.reel) this.special = { clip: 'hookPull', q: { k: Math.min(0.99, a.reel.t / 30) } }
    else if (a.guard) this.special = { clip: 'guard', q: { k: a.guard.t / a.guard.n } }
    else if (S.P.stun > 0 || S.P.atk || S.P.sup2) this.special = null
    else if (this.act) this.special = { clip: this.act.clip, q: { k: (this.now - this.act.at) / this.act.n } }
  }
  /** Set and clip of the supplied courier for one pose, or null while the original drawing is used. */
  private suit(S: S, pose: Pose, main: boolean): { p: Pack; clip: string; q: Time } | null {
    const a = S.R.af!
    const w = S.R.weapon as string
    const extra = isExtra(w)
    if (main && this.special) {
      const { clip, q } = this.special
      const p = this.packs.get(`act.${w}`)
      if (p?.clips[clip]) return { p, clip, q }
      const t = this.packs.get(`tech.${w}`)
      if (t?.clips[clip]) return { p: t, clip, q }
    }
    const quiet = main && !this.special && !a.s.active ? this.quiet.suit(S, pose) : null
    if (quiet) return quiet
    const [who, verb] = pose.clip.split('.')
    if (verb) {
      const m = S.C.moves[pose.clip]
      const p = isExtra(who!) ? this.packs.get(`blade.${who}`) : null
      if (!p?.clips[verb] || !m) return null
      return { p, clip: verb, q: { age: pose.t ?? 0, ticks: [m.windup, m.active, m.recovery] } }
    }
    if (!extra && !(a.s.active && a.s.active === S.G.af!.form)) return null
    const p = this.packs.get(`move.${w}`)
    const clip = MORE[pose.clip] ?? this.release?.animations[pose.clip] ?? 'rest'
    if (!p?.clips[clip]) return null
    const q: Time = pose.k !== undefined && !p.clips[clip].loop ? { k: pose.k } : { t: pose.t ?? S.R.act }
    return { p, clip, q }
  }
  /** Draws the body with the present weapon and form. Returns false when the original rig should be used. */
  body(S: S, pose: Pose, x: number, feet: number, face: number, g: number, o: Look, main: boolean): boolean {
    if (!this.on || !S.R.af) return false
    const u = this.suit(S, pose, main)
    if (!u) return false
    const { v } = this
    const size = (u.p.cell / u.p.ppu) * K
    const c = u.p.clips[u.clip]!
    const f = c.frames[this.index(u.p, u.clip, u.q)]!
    const form = main ? this.packs.get(`form.${S.R.af.s.active}`) : null
    const at = (n: string) => socket(f, n, x, feet, size, face, g)
    const own = form ? (form.cell / form.ppu) * K : 0
    const t = { t: v.time * 120 }
    if (form) sprite(v.b, form, 'mantle', t, ...at('scarf'), own, face, g, o, 'attach')
    if (main) this.trail(at('head'), at('scarf'), at('hip'), face, g, o.a ?? 1)
    sprite(v.b, u.p, u.clip, u.q, x, feet, size, face, g, o)
    if (form) {
      const [ax, ay] = at('hip')
      const [bx, by] = at('scarf')
      sprite(v.b, form, 'torso', t, (ax + bx) / 2, (ay + by) / 2, own, face, g, o, 'attach')
      sprite(v.b, form, 'head', t, ...at('head'), own, face, g, o, 'attach')
    }
    return true
  }
  private index(p: Pack, clip: string, q: Time) {
    const c = p.clips[clip]!
    const n = c.frames.length
    if (q.ticks && c.phases) {
      let age = Math.max(0, q.age ?? 0)
      let from = 0
      for (let i = 0; i < q.ticks.length; i++) {
        if (age < q.ticks[i]!) return from + Math.floor((c.phases[i]! * age) / q.ticks[i]!)
        age -= q.ticks[i]!
        from += c.phases[i]!
      }
      return n - 1
    }
    if (q.k !== undefined) return clamp(Math.floor(q.k * n), 0, n - 1)
    const i = Math.floor(((q.t ?? 0) * c.fps) / 120)
    return c.loop ? ((i % n) + n) % n : clamp(i, 0, n - 1)
  }
  private wind = 14
  /** Loose hair, scarf end and coat tail behind the body. */
  private trail(head: [number, number], neck: [number, number], hip: [number, number], face: number, g: number, a: number) {
    const { v } = this
    const wall = this.wind / K
    const at = [[head[0] - face * 0.1, head[1]], neck, [hip[0] - face * 0.08, hip[1]]] as const
    const look = [[0.07, 0x5a3626], [0.15, 0xba3e2e], [0.2, 0x33415d]] as const
    this.cloth.forEach((c, i) => {
      const [x, y] = at[i]!
      c.update(this.beat, x / K, (-g * y) / K, face, (p, q) => [clamp(p, -wall, wall), q], v.o.calm)
      const [w, tint] = look[i]!
      for (let j = 1; j < c.nodes.length; j++) {
        const [p, q] = [c.nodes[j - 1]!, c.nodes[j]!]
        const wide = w * (1 - (0.7 * j) / c.nodes.length)
        v.line(p[0]! * K, -g * p[1]! * K, q[0]! * K, -g * q[1]! * K, wide, tint, a)
        v.kit('dot', q[0]! * K, -g * q[1]! * K, wide * 1.15, wide * 1.15, { tint, a })
      }
    })
  } // prettier-ignore
  /** Shadow on the nearest shelf below. It narrows with the stance and is gone at a height of six units. */
  ground(S: S, x: number, feet: number): boolean {
    if (!this.on || !S.R.af) return false
    const { P } = S
    let best = Infinity
    for (const p of S.sups) {
      const h = (feet - p.y) * P.g
      if (x > p.x0 && x < p.x1 && h > -0.1 && h < best) best = h
    }
    if (best >= 6) return true
    const k = 1 - Math.max(0, best) / 6
    const wide = P.slide || P.dash ? 2.3 : 1.5
    this.v.kit('glow', x, feet - P.g * (best + 0.02), wide * (0.55 + 0.45 * k), 0.3, { tint: 0, a: 0.56 * k })
    return true
  }
  /** Faint inverted figure where the shelf is wet. */
  mirror(S: S, draw: () => void) {
    if (!this.on || !S.R.af || S.P.sup === null || this.v.o.calm) return
    const e = S.R.af.ev
    if (WET.has(this.here) || (e?.id === 'flood' && live(S) && Math.abs(e.y - S.P.y) < 6)) draw()
  }
  /** Settled dust, prints and scars on a shelf that has just been drawn. */
  settle(S: S, p: Sup, top: number, look: string) {
    if (this.on && S.R.af) this.traces.shelf(this.v, S, p, look, top)
  }
  /** Form overlay on the original rig, whose drawings only mark the scarf. */
  over(S: S, front: boolean, x: number, feet: number, face: number, g: number, scarf: [number, number] | null) {
    const form = this.on ? this.packs.get(`form.${S.R.af?.s.active ?? ''}`) : null
    if (!scarf || !S.R.af || !this.on) return
    if (!front) this.trail([scarf[0] - face * 0.05, scarf[1] + g * 0.2], scarf, [x, feet + g * 0.62], face, g, 1)
    if (!form) return
    const { v } = this
    const own = (form.cell / form.ppu) * K
    const t = { t: v.time * 120 }
    const [sx, sy] = scarf
    if (!front) return void sprite(v.b, form, 'mantle', t, sx, sy, own, face, g, {}, 'attach')
    sprite(v.b, form, 'torso', t, (sx + x) / 2, (sy + feet + g * 0.8) / 2, own, face, g, {}, 'attach')
    sprite(v.b, form, 'head', t, sx + face * 0.1, sy + g * 0.12, own, face, g, {}, 'attach')
  }
  /** Sweep of a new weapon over its true strike area. */
  arc(S: S, key: string, k: number, cx: number, cy: number, size: number, rot: number, face: number): boolean {
    const w = S.R.weapon as string
    if (!this.on || !isExtra(w)) return false
    const verb = key.split('.')[1]
    if (verb === 'super') return true
    this.sig(verb === 'skill' ? `${w}.skill` : `${w}.arc`, cx, cy, size * 1.35, { k }, { rot, a: 0.9 }, face)
    return true
  }

  /** Threads, projectiles and marks around the courier. */
  extras(S: S, x: number, y: number) {
    const a = S.R.af
    if (!this.on || !a) return
    const { v } = this
    const { P } = S
    if (a.guard) {
      const stick = Math.hypot(a.guard.dx, a.guard.dy) > 0.45
      const t = stick ? Math.atan2(a.guard.dy, a.guard.dx) : P.face > 0 ? 0 : Math.PI
      for (let i = -2; i <= 2; i++) {
        const u = t + i * 0.24
        v.kit('white', x + Math.cos(u) * 1.35, y + Math.sin(u) * 1.35, 0.13, 0.36, { rot: u, tint: IVORY, a: 1 - Math.abs(i) * 0.12 })
      }
    }
    if (a.reel) v.cable(x, y + 0.3, a.reel.x, a.reel.y)
    if (a.pull) v.line(x, y, a.pull.x, y, 0.06, AMBER, 0.7)
    if (a.tack) {
      const q = a.tack
      v.line(x, y, q.x, q.y, 0.03, IVORY, 0.35)
      v.kit('ring', q.x, q.y, 1.3, 1.3, { tint: CYAN, a: Math.min(0.95, q.t / 60) })
      v.kit('dot', q.x, q.y, 0.34, 0.34, { tint: IVORY })
    }
    if (a.pile) {
      v.kit('glow', a.pile.x, a.pile.y, 2.6, 2.6, { tint: AMBER, a: 0.6, add: 1 })
      for (const i of [-0.35, 0, 0.35]) v.object('coin', a.pile.x + i, a.pile.y - Math.abs(i) * 0.4, 0.7)
      v.fill(a.pile.x - 0.8, a.pile.y + 0.9, a.pile.x - 0.8 + 1.6 * clamp((a.s.spillEnd - S.R.act) / 600, 0, 1), a.pile.y + 1, AMBER, 1)
    }
    if (a.ammo) v.clip('orb', v.time * 12, x + P.face * 0.6, y + P.g * 1.3, 1.1, { tint: TINTS.envy! })
    if (a.use.t > 0) v.kit('ring', x, y, 2.4 + Math.min(1, a.use.t / 40), 2.4 + Math.min(1, a.use.t / 40), { tint: CYAN, a: 0.6 })
    if (a.free) v.kit('ring', x, y, 2.6, 2.6, { tint: AMBER, a: 0.5 })
    if (S.R.act < a.frozen) v.kit('ring', a.stat.x, a.stat.y, 12, 12, { tint: CYAN, a: 0.6 })
    if (a.tech.use === 'angel' || a.tech.use === 'ninth') v.kit('hex', x, y, 2.6, 2.6, { tint: IVORY, a: 0.9 })
    if (S.G.af!.p.skills[S.R.weapon]?.includes('legend') && !v.o.calm && Math.abs(P.vx) > 7) v.kit('glow', x - Math.sign(P.vx) * 0.8, y, 2.2, 0.9, { tint: AMBER, a: 0.35, add: 1 })
    for (const q of a.bolts) this.bolt(q)
    this.quiet.around(S, x, y)
  } // prettier-ignore
  private bolt(q: Bolt) {
    const { v } = this
    const x = q.x
    const y = q.y
    if (!v.onView(y, 3)) return
    const spin = Math.atan2(q.vy, q.vx)
    switch (q.kind) {
      case 'wave':
        v.kit('ring', x, y, 2, 2, { tint: 0xd2a75c, a: 0.9 })
        return this.sig('bells.hit', x, y, 3.4, { t: q.t * 2 }, { a: 0.8 })
      case 'bird':
        return this.sig('grimoire.skill', x, y, 3.2, { k: (q.t % 30) / 30 }, {}, q.vx < 0 ? -1 : 1)
      case 'echo': {
        const k = Math.min(1, q.t / Math.max(1, q.wait))
        v.kit('hex', x, y, Math.max(q.w, q.h) * (1.4 - 0.3 * k), Math.max(q.w, q.h) * (1.4 - 0.3 * k), { tint: CYAN, a: 0.3 + 0.6 * k })
        return this.sig(`${q.src.split('.')[0]}.arc`, x, y, Math.max(q.w, q.h) * 1.5, { k: q.t < q.wait ? 0.1 : (q.t - q.wait) / 8 }, { tint: 0x9ff5f0, a: q.t < q.wait ? 0.35 : 0.9 })
      }
      case 'shock':
        return v.clip('collapse', q.t / 3, x, y, 2.2, { flipX: q.vx < 0 })
      default:
        v.kit('glow', x, y, 2, 2, { tint: q.kind === 'cast' ? TINTS.envy! : CYAN, a: 0.7, add: 1 })
        v.clip('orb', q.t / 4, x, y, 1.4, { rot: spin, tint: q.kind === 'cast' ? TINTS.envy! : 0xbff8f4 })
    }
  } // prettier-ignore

  /** Paper moth, passing effects and the racing ghost, above the figures. */
  front(S: S, x: number, y: number, dt: number, playing: boolean) {
    if (!this.on || !S.R.af) return
    const { v } = this
    if (S.R.af.ev && live(S)) this.weatherFront(S)
    if (this.quiet.w) this.quiet.front(S, x, y, playing ? dt : 0)
    else if (S.G.af!.letter === 1 && !S.R.over) this.moth(S, x, y, playing ? dt : 0)
    const r = this.racer?.run
    if (r && this.racer && r.ord === S.R.ord && r.rooms[r.ord]?.tid === S.R.rooms[S.R.ord]?.tid) {
      const p = r.p
      const gy = p.y - r.base + S.R.base
      const pose = courierPose(r, S.C, v.time)
      v.rig('courier', pose.clip.includes('.') && isExtra(pose.clip.split('.')[0]!) ? { clip: 'scythe.open', t: pose.t ?? 0 } : pose, p.x, gy - p.g * 0.8, p.face, p.g, { tint: CYAN, a: 0.4, gray: 1 })
    }
    for (const p of this.pops) this.sig(p.clip, p.x, p.y, p.size, { k: p.t / p.life }, { rot: p.rot, tint: p.tint, a: p.a, add: p.add }, p.face)
  } // prettier-ignore
  private moth(S: S, x: number, y: number, dt: number) {
    const { v } = this
    const p = this.packs.get('moth')
    if (!p) return
    const m = this.wings
    const tier = growth(S.G.af!.p).tier
    const g = S.P.g
    let tx = x - S.P.face * 1.2
    let ty = y + g * 1.7
    // From the third letter on the wings lean toward a door nobody has opened yet.
    let hint: { x: number; y: number } | null = null
    if (tier >= 2) {
      const l = latchAt(S)
      const h = floorDoor(S)
      const s = hiddenSign(S)
      const sign = s && { x: s.x, y: s.y + 1.7 }
      const c = [l && !latchOpen(S, l.branch) ? { x: l.x, y: l.fy + 1.5 } : null, h ? { x: h.x, y: h.y + 1.5 } : null, tier >= 3 ? sign : null]
      hint = c.find((q) => !!q && Math.hypot(q.x - x, q.y - y) < 8) ?? null
    }
    if (hint) {
      tx = lerp(x, hint.x, 0.45)
      ty = lerp(y + 1.6, hint.y, 0.45)
    }
    if (!m.ready || Math.hypot(m.x - tx, m.y - ty) > 12) Object.assign(m, { x: tx, y: ty, ready: true })
    const k = 1 - Math.exp(-dt * 4)
    const dx = (tx - m.x) * k
    m.x += dx
    m.y += (ty - m.y) * k
    if (Math.abs(dx) > 0.002) m.face = dx > 0 ? 1 : -1
    const size = this.cellFor(p, TALL * 0.7, 'fly', true)
    const bob = v.o.calm ? 0 : Math.sin(v.time * 3) * 0.12
    const clip = tier >= 1 && !(S.P.sup !== null && Math.abs(S.P.vx) < 0.1 && !hint && tier < 2) ? 'fly' : 'fold'
    if (tier >= 3) {
      v.kit('glow', m.x, m.y + bob, 4.6, 4.6, { tint: AMBER, a: 0.4, add: 1 })
      sprite(v.b, p, 'halo', { t: v.time * 120 }, m.x, m.y + bob - size * 0.3, size, 1)
    }
    sprite(v.b, p, clip, { t: v.o.calm ? 0 : v.time * 120 }, m.x, m.y + bob - size * 0.3, size, m.face)
    if (hint) v.line(m.x, m.y, hint.x, hint.y, 0.04, AMBER, 0.6, 0.3)
  } // prettier-ignore

  // Still pictures for the bestiary

  private pics = new Map<string, HTMLImageElement>()
  /** Draws the open viewer page, if there is one. */
  viewer() {
    const c = document.querySelector<HTMLCanvasElement>('#menu canvas.viewer')
    if (!c) {
      if (this.pics.size) this.pics.clear()
      return
    }
    const id = c.dataset.actor!
    const extra = id.startsWith('boss_')
    const dir = extra ? `painted/afterfall/${id}/` : `painted/actors/${id}/`
    const g = c.getContext('2d')!
    const s = this.stage[id]
    if (!s) {
      this.stage[id] = { cell: 0, pages: [], frames: {}, clips: {} }
      void fetch(`${this.v.assets.base}${dir}rig.json`).then((r) => r.json()).then((j: Sheet) => void (this.stage[id] = j), () => {})
      return
    }
    const names = Object.keys(s.clips).filter((k) => !k.includes('route.'))
    if (!names.length) return
    const clip = s.clips[names[Number(c.dataset.clip) % names.length]!]!
    const i = Math.floor((this.v.time * (clip.fps || 12)) % clip.frames.length)
    const f = s.frames[clip.frames[i]!]!
    const url = `${this.v.assets.base}${dir}${s.pages[f.page]}`
    let im = this.pics.get(url)
    if (!im) {
      im = new Image()
      im.src = url
      this.pics.set(url, im)
    }
    if (!im.complete || !im.naturalWidth) return
    const [sx, sy, sw, sh] = f.rect
    g.clearRect(0, 0, c.width, c.height)
    const k = extra ? 1.5 : 1
    const h = c.height * k
    g.drawImage(im, sx, sy, sw, sh, c.width / 2 - h / 2, c.height * 0.94 - h * f.pivot[1], h, h)
    if (!c.classList.contains('dark')) return
    g.globalCompositeOperation = 'source-in'
    g.fillStyle = '#0b1420'
    g.fillRect(0, 0, c.width, c.height)
    g.globalCompositeOperation = 'source-over'
  } // prettier-ignore
}
