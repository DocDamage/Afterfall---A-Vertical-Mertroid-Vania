import { Falls, fragments } from './falls.ts'
import { watchFiles } from './watch.ts'
/* Painted cast */
import { art, illustrations as paintings } from './illustrations.ts'
import { part as paintedPart, strip as paintedStrip } from './road-works.ts'
import { warden, wardens, sentry, returnFilesFor } from './returns.ts'
import { guardianFallTicks, returnOf } from '../abyss/road/returns.ts'
import { travel, depthOf } from './depth.ts'
import * as THREE from 'three'
import type { Content } from '../content/load.ts'
import { idle } from '../input/frame.ts'
import { bodyMarks, plan } from '../sim/boss.ts'
import { drawWhip } from './whip.ts'
import { ember, EMBER } from './ember.ts'
import { recoil } from './hero.ts'
import { strikeBox } from '../sim/combat.ts'
import { archPhase, context, WALL, type Box, type S } from '../sim/kit.ts'
import { bilePhase, flamePhase, GUST, replayAt, replayPhase, unlocked, windPhase } from '../sim/rooms.ts'
import { shadePos } from '../sim/shade.ts'
import { shotAt } from '../sim/shots.ts'
import type { Boss, Foe, GameEvent, GameState, Shot } from '../sim/types.ts'
import { placeOf } from '../afterfall/looks.ts'
import { stageOf } from '../abyss/road/road.ts'
import { keeper, dangerOf } from '../abyss/road/keepers.ts'
import { warnOf } from '../unbound/foes.ts'
import { isOwn } from '../unbound/state.ts'
import { inSide, SIDE } from '../afterfall/state.ts'
import { HALF } from '../afterfall/station.ts'
import { REAPER_ORD, refAt } from '../world/route.ts'
import { isShaft } from '../abyss/state.ts'
import { imitation } from '../abyss/sin.ts'
import { Flood } from './flood.ts'
import { arenaView, fallen, serpent } from './arena.ts'
import { accents, passage } from './gravity.ts'
import { AbyssView } from './abyss/view.ts'
import { cavern } from './road.ts'
import { PackView } from './pack.ts'
import { AfterView } from './after.ts'
import { geoOf, type Geo, type GeoPlat, type GeoProp } from '../world/geo.ts'
import { COURIER_SCALE, bossPose, courierPose, foePose, type Pose } from './anim.ts'
import { Assets, needs, type Quality, type Rect, type SceneDef, type Sheet } from './assets.ts'
import { Batch, type Look, type Tex, texOf } from './batch.ts'
import { Debris } from './debris.ts'
import { Effects } from './fx.ts'
import { KIT, type KitName } from './kit.ts'
import { BORROW, lookOf } from './looks.ts'
import { QUIET, type QuietOptions } from './living.ts'
import { skyOf } from './unbound.ts'

// Visual scale only. Feet, physics and the attack arc stay in world coordinates.
/** The courier is drawn larger than the body that touches things. Common enemies follow, so nobody looks like a toy. */
export { COURIER_SCALE }
export const FOE_SCALE = 1.78
// Only the short silhouettes need help. The same scale locates their tells and health bars.
const stature: Record<string, number> = { imp: 1.23, leech: 1.44, wisp: 1.36, acolyte: 1.25 }
const foeScale = (kind: string) => (kind === 'fly' ? 1 : FOE_SCALE * (stature[kind] ?? 1))

export interface ViewOptions {
  quality: Quality
  calm: boolean
  contrast: boolean
  /** 0–100 */
  shake: number
  flash: number
  parallax: number
  particles: number
  /** Preferences of the living world. */
  quiet?: QuietOptions
  /** Characters keep their full painted detail, whatever happens to the scenery. */
  crisp?: boolean
}
/** World size of a full atlas cell. Chosen so painted feet and heads match the collision bodies. */
const CELL: Record<string, number> = {
  courier: 2.06, broker: 2.4, forge: 2.5, gargoyle: 2.45, wisp: 1.7, sentinel: 2.95, leech: 1.7, imp: 1.95, acolyte: 1.85, duelist: 2.25,
  valkyrie: 2.2, fly: 1.5, nadir: 10.1, limbo: 7.6, lust: 7.8, gluttony: 8.2, greed: 7.9, wrath: 8.1, heresy: 8.3, violence: 8.6, fraud: 8.5, treachery: 11.45, refraction: 8.2, tidal: 8.7, echo: 7.9, reaper: 8.5,
} // prettier-ignore
const expeditionArt = ['road/mural.png', 'road/keepers.png', 'road/unwritten.png', EMBER, ...watchFiles]
const expeditionFiles = (g: GameState) => [...expeditionArt, ...returnFilesFor(g.run?.af?.side ?? '')]

const FLOAT = new Set(['wisp', 'acolyte', 'valkyrie', 'fly', 'nadir', 'echo', 'refraction', 'tidal'])
const AMBER = 0xffcf7d
const CORAL = 0xff7866
const IVORY = 0xfff1cf
const CYAN = 0x55dfd7
const MOTE: Record<string, [string, number, number]> = {
  surface: ['petal', 0xffffff, -1], limbo: ['petal', 0xffffff, -1], lust: ['petal', 0xffc0c8, -1], gluttony: ['petal', 0xc8e69a, -1],
  greed: ['ash', 0xffe08a, -1], wrath: ['ash', 0xff9a60, 1], heresy: ['ash', 0xc99cff, 1], violence: ['ash', 0xffa060, 1],
  fraud: ['snow', 0xd8ecff, -1], treachery: ['snow', 0xffffff, -1], nadir: ['ash', 0xffcf7d, 1], refraction: ['petal', 0xc9b3ed, -1],
  tidal: ['snow', 0x9de2ce, 1], echo: ['petal', 0xf1afba, 1], reaper: ['ash', 0xc5a5bd, -1],
} // prettier-ignore
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}
const hex = (s: string) => parseInt(s.slice(1), 16)
const mix = (a: number, b: number, k: number) => {
  const c = (s: number) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s
  return c(16) | c(8) | c(0)
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k

export interface FrameStats { quads: number; draws: number; bytes: number; textures: number } // prettier-ignore

/** Draws the simulation. It reads state and events and changes neither. */
export class View {
  readonly canvas: HTMLCanvasElement
  readonly assets: Assets
  readonly fx = new Effects()
  private falls = new Falls()
  private coil?: { boss: Boss; tick: number }
  readonly debris = new Debris()
  /** Pictures of the expansion. It stays switched off until its catalog has loaded. */
  readonly after: AfterView
  /** Pictures of the thirty kilometres. They rest unless a descent takes the shaft. */
  readonly abyss: AbyssView
  /** Supplied pixel effects and weather. */
  readonly pack: PackView
  private gl: THREE.WebGLRenderer
  private cam = new THREE.OrthographicCamera(-16, 16, 9, -9, -1, 1)
  private scene = new THREE.Scene()
  b = new Batch()
  C: Content
  o: ViewOptions
  /** World units visible, at least 32 by 18. */
  vw = 32
  vh = 18
  private world = ''
  private prev = ''
  private blend = 1
  private trauma = 0
  private traumaMax = 4
  private white = 0
  private clock = 0
  private pullback = 1
  /** Sideways place of the picture. */
  private across = 0
  private deadAt = -1
  private base = 0
  private scale = 1
  hitboxes = false
  lost = false
  onLost: (lost: boolean) => void = () => {}
  /** Camera of the photo page, or null for the ordinary one. */
  lens: { zoom: number; x: number; y: number } | null = null
  /** Clock value of the last drawn warning. */
  private alarm = -9
  private combatShade = 0
  /** Middle of the picture in the world. */
  x = 0
  y = 0
  private wide = [32, 18]

  constructor(canvas: HTMLCanvasElement, C: Content, base: string, o: ViewOptions) {
    this.canvas = canvas
    this.C = C
    this.o = o
    this.gl = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
      depth: false,
    })
    this.gl.sortObjects = false
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace
    this.gl.setClearColor(0x0e1b29)
    this.assets = new Assets(base, o.quality)
    this.after = new AfterView(this)
    this.abyss = new AbyssView(this)
    this.pack = new PackView(this)
    void this.pack.load()
    this.assets.extra = (look) => [...this.after.files(look), ...this.abyss.files(look)]
    this.assets.setWorlds(C)
    this.scene.add(this.b.mesh)
    this.scene.matrixAutoUpdate = false
    canvas.addEventListener('webglcontextlost', this.lose)
    canvas.addEventListener('webglcontextrestored', this.restore)
    void this.debris.load()
    this.resize()
    this.flood.warm(this.gl, this.scene, this.cam, this.b.geometry)
  }
  private lose = (e: Event) => {
    e.preventDefault()
    this.lost = true
    this.onLost(true)
  }
  private restore = () => {
    this.lost = false
    this.pack.clear()
    this.abyss.reset()
    const far = this.far
    this.setScenery(1)
    this.setScenery(far)
    this.after.reset()
    this.assets.reset()
    this.fx.clear()
    this.flood.warm(this.gl, this.scene, this.cam, this.b.geometry)
    this.onLost(false)
  }
  setContent(C: Content) {
    this.C = C
    this.assets.setWorlds(C)
  }
  setOptions(o: ViewOptions) {
    const q = o.quality !== this.o.quality || (o.crisp ?? true) !== this.assets.crisp
    this.assets.crisp = this.after.free.crisp = o.crisp ?? true
    this.o = { ...o }
    this.after.quiet.o = o.quiet ?? QUIET
    this.fx.cap = { high: 160, medium: 80, low: 32 }[o.quality]
    if (q) {
      this.assets.quality = o.quality
      this.after.reset()
      this.assets.reset()
    }
    this.resize()
  }
  /**
   * Resolution of the painted distance alone. Characters, enemies, warnings and platforms keep the full picture, so a slow
   * computer gives up detail where nobody stands. Below full size the distance is drawn once into a smaller picture.
   */
  setScenery(k: number) {
    this.far = k
    if (k === 1) {
      this.farTex?.map.dispose()
      this.farTarget?.dispose()
      this.farTex = this.farTarget = null
    }
  }
  get scenery() {
    return this.far
  }
  private far = 1
  private farTarget: THREE.WebGLRenderTarget | null = null
  private farTex: Tex | null = null
  private farBatch: Batch | null = null
  private readonly farScene = new THREE.Scene()
  /** Draws the distance into its own smaller picture and lays that under everything else. */
  private distance(draw: () => void) {
    if (this.far === 1) return draw()
    const front = this.b
    if (!this.farBatch) {
      this.farBatch = new Batch()
      this.farScene.add(this.farBatch.mesh)
      this.farScene.matrixAutoUpdate = false
    }
    const w = Math.max(1, Math.round(this.canvas.width * this.far))
    const h = Math.max(1, Math.round(this.canvas.height * this.far))
    this.farTarget ??= new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, stencilBuffer: false })
    if (this.farTarget.width !== w || this.farTarget.height !== h) this.farTarget.setSize(w, h)
    this.farTex ??= texOf(this.farTarget.texture, w, h)
    const far = Object.assign(this.farTex, { w, h })
    this.b = this.farBatch
    this.b.begin()
    draw()
    this.b.end()
    this.b = front
    this.gl.setRenderTarget(this.farTarget)
    this.gl.render(this.farScene, this.cam)
    this.gl.setRenderTarget(null)
    const { x, y } = this.cam.position
    this.b.quad(far, 0, 0, w, h, x, y, this.vw, this.vh, { flipY: true })
  }
  /** Render scale from the performance governor. */
  setScale(k: number) {
    if (k === this.scale) return
    this.scale = k
    this.resize()
  }
  get renderScale() {
    return this.scale
  }
  resize() {
    const w = Math.max(1, this.canvas.clientWidth || innerWidth)
    const h = Math.max(1, this.canvas.clientHeight || innerHeight)
    const cap = { high: 2, medium: 1.5, low: 1 }[this.o.quality]
    this.gl.setPixelRatio(Math.min(devicePixelRatio || 1, cap) * this.scale)
    this.gl.setSize(w, h, false)
    const a = w / h
    this.wide = [a >= 16 / 9 ? 18 * a : 32, a >= 16 / 9 ? 18 : 32 / a]
    this.frame(1)
  }
  private frame(zoom: number) {
    const [w, h] = this.wide as [number, number]
    if (this.vw === w / zoom && this.vh === h / zoom && this.cam.right === this.vw / 2) return
    this.vw = w / zoom
    this.vh = h / zoom
    Object.assign(this.cam, { left: -this.vw / 2, right: this.vw / 2, top: this.vh / 2, bottom: -this.vh / 2 })
    this.cam.updateProjectionMatrix()
  }
  get stats(): FrameStats {
    return {
      quads: this.b.quads,
      draws: this.b.draws + (this.far === 1 ? 0 : (this.farBatch?.draws ?? 0)),
      bytes: this.assets.bytes + this.after.packs.bytes,
      textures: this.assets.count + this.after.packs.count,
    }
  }
  /** Seconds of presentation time. */
  get time() {
    return this.clock
  }
  get top() {
    return this.y + this.vh / 2
  }
  /** Horizontal middle of the picture. Only the Station is wider than one screen. */
  get mid() {
    return this.x
  }
  /** A warning was drawn within the last moments. Decoration steps back while it is. */
  get warning() {
    return this.clock - this.alarm < 0.12
  }
  jolt(k: number, max: number) {
    this.shake(k, max)
  }
  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this.lose)
    this.canvas.removeEventListener('webglcontextrestored', this.restore)
    this.after.reset()
    this.abyss.reset()
    this.assets.reset()
    this.debris.dispose()
    this.flood.dispose()
    this.b.dispose()
    this.gl.dispose()
  }

  /** Name of the scenery of a room. Original rooms use their own world. */
  private look(G: GameState, ord: number): string {
    const tid =
      ord >= SIDE
        ? (G.run!.rooms[ord]?.tid ?? refAt(this.C, G.run!.mode, G.run!.seed, G.run!.route, ord)?.tid ?? '')
        : ''
    return (tid && skyOf(tid)) || lookOf(placeOf(this.C, G.run!, ord))
  }
  /** Kinds and guardians that a room can really show, after the rules of a mode have changed them. */
  private swap(G: GameState, tid: string, ord: number) {
    const x = this.C.x
    const R = G.run!
    if (!x || !R.af) return undefined
    const S = { C: this.C, G, R, P: R.p, geo: geoOf(this.C, tid, 0, false, ord) } as unknown as S
    return {
      kind: (kind: string, i: number) => x.squad(S, kind, i),
      boss: (world: string) => x.donor(S, world),
    }
  }
  /** Rooms whose artwork must be present before play continues, then the ones worth warming. */
  wants(G: GameState) {
    const R = G.run!
    this.abyss.tell(G)
    const tid = (o: number) => R.rooms[o]?.tid ?? refAt(this.C, R.mode, R.seed, R.route, o)?.tid ?? ''
    const alone = R.ord === REAPER_ORD || R.ord >= SIDE
    const role = this.C.rooms[tid(R.ord)]?.role
    const shut = role === 'boss' || role === 'sanctuary'
    const back = R.af?.stack.at(-1)?.ord
    const next = (o: number, n = 1): number => (n ? next(this.abyss.next(o), n - 1) : o)
    const here = alone ? [R.ord] : [R.ord, next(R.ord)]
    const ahead = alone
      ? back === undefined
        ? []
        : [back]
      : [next(R.ord, 2), ...(shut ? [next(R.ord, 3)] : []), ...this.abyss.below(R.ord)]
    // A locked guardian room needs only itself before the doors open.
    const now = shut ? [R.ord] : here
    const list = (ords: number[]) => {
      const worlds = new Set<string>()
      const actors = new Set<string>()
      for (const o of ords) {
        const id = tid(o)
        if (!id) continue
        worlds.add(this.look(G, o))
        for (const a of needs(this.C, id, this.swap(G, id, o))) actors.add(a)
        for (const a of this.after.quiet.cast(G, id)) actors.add(a)
        for (const a of this.abyss.cast(o, id)) actors.add(a)
      }
      return { worlds: [...worlds], actors: [...actors].filter((k) => !isOwn(k)), own: [...actors].filter(isOwn) }
    }
    const a = list(now)
    // The heart of a giant borrows the body of a creature and is painted by its own hall.
    for (const f of R.foes) if (f.tag !== 'titan' && !isOwn(f.kind) && !a.actors.includes(f.kind)) a.actors.push(f.kind)
    const rooms = (ords: number[]) => ords.map((o): [string, number] => [tid(o), o]).filter(([t]) => t)
    const later = list([...here, ...ahead])
    const extra = this.after.wants(G, this.C, rooms(now), rooms([...here, ...ahead]))
    const free = this.after.free.wants(G, this.C, rooms(now), rooms([...here, ...ahead]), a.own, later.own)
    return { now: { ...a, packs: [...extra.now, ...free.now] }, next: { ...later, packs: [...extra.next, ...free.next] }, whip: R.weapon === 'whip' || R.af?.s.reserve === 'whip' } // prettier-ignore
  }
  ready(G: GameState): boolean {
    const w = this.wants(G)
    if (G.run && paintings.some((p) => !this.assets.get(p) && !this.assets.missing.has(p))) return false
    if (
      G.run?.af?.ab?.sin?.road?.bounty !== undefined &&
      expeditionFiles(G).some((p) => !this.assets.get(p) && !this.assets.missing.has(p))
    )
      return false
    const actor =
      (G.af?.ab?.atlas?.ledger?.hero !== 'ember' && G.run?.af?.side !== 'rd.verse.7') ||
      !!this.assets.get(EMBER) ||
      this.assets.missing.has(EMBER)
    const whip =
      !w.whip ||
      !!this.assets.get('actors/courier/page-1.webp') ||
      this.assets.missing.has('actors/courier/page-1.webp')
    // Both lists are asked for every time, so neither waits for the other.
    const packs = this.after.packs.ready(w.now.packs)
    return this.assets.ready(w.now.worlds, w.now.actors) && actor && whip && packs
  }
  async prepare(G: GameState): Promise<boolean> {
    const w = this.wants(G)
    for (const a of w.now.packs) this.after.packs.want(a)
    if (G.run) await Promise.all(paintings.map((p) => this.assets.load(p)))
    if (G.run?.af?.ab?.sin?.road?.bounty !== undefined)
      await Promise.all(expeditionFiles(G).map((path) => this.assets.load(path)))
    if (G.af?.ab?.atlas?.ledger?.hero === 'ember' || G.run?.af?.side === 'rd.verse.7') await this.assets.load(EMBER)
    if (w.whip) await this.assets.load('actors/courier/page-1.webp')
    const ok = await this.assets.bundle(w.now.worlds, w.now.actors)
    if (ok)
      void this.assets.bundle(w.next.worlds, w.next.actors, true).then(() => {
        for (const a of w.next.packs) this.after.packs.want(a)
      })
    return ok
  }
  tidy(G: GameState | null) {
    const w = G?.run ? this.wants(G) : null
    const keep = new Set<string>()
    if (G?.run) paintings.forEach((p) => keep.add(p))
    if (G?.run?.af?.ab?.sin?.road?.bounty !== undefined) expeditionFiles(G).forEach((p) => keep.add(p))
    if (w) {
      for (const k of [...w.now.worlds, ...w.next.worlds]) this.assets.worldFiles(k).forEach((f) => keep.add(f))
      for (const k of [...w.now.actors, ...w.next.actors]) this.assets.actorFiles(k).forEach((f) => keep.add(f))
      this.after.packs.sweep(new Set([...w.now.packs, ...w.next.packs].map((p) => p.key)))
    }
    this.assets.sweep(
      (p) =>
        keep.has(p) ||
        this.pack.keep(p) ||
        /art\/shared\/(objects|materials|particles)/.test(p) ||
        (p.startsWith('actors/courier') && !p.includes('page-1')),
    )
  }

  // Events

  /** Turns simulation events into short decorative effects. */
  react(events: readonly GameEvent[], G: GameState) {
    const R = G.run
    const fx = this.fx
    const calm = this.o.calm
    this.abyss.react(events)
    this.pack.react(events, G)
    for (const e of events) {
      const g = R?.p.g ?? 1
      switch (e.kind) {
        case 'hit':
          if (e.id === 'guard') {
            fx.spawn('shatter', e.x, e.y, { size: 2.4, tint: 0xa5e6ff, life: 0.18 })
            this.shake(0.55, 5)
          } else {
            fx.spawn('hit', e.x, e.y, { size: e.id === 'boss' ? 3.2 : 2.5, rot: hash(e.seq) * 6 })
            this.shake(R?.p.atk?.impact ? R.p.atk.impact.weight * 0.68 : 0.35, 6)
          }
          break
        case 'kill':
          if (R) this.falls.add(e, R)
          if (['sentinel', 'gargoyle', 'duelist'].includes(e.id))
            fx.spawn('shatter', e.x, e.y, { size: 4.6, life: 0.55, tint: 0xffdea8 })
          else if (['wisp', 'acolyte'].includes(e.id))
            fx.spawn('phaseBurst', e.x, e.y, { size: 4.5, life: 0.82, tint: 0xb5ccff, vy: 2 })
          else fx.spawn('dissolve', e.x, e.y, { size: 3, life: 0.6 })
          if (e.n) fx.spawn('soul', e.x, e.y, { size: 1.6, life: 0.5, add: 1, a: 0.7, vy: 2 })
          break
        case 'bounce':
          fx.spawn('pogo', e.x, e.y, { size: 2.6 })
          break
        case 'parry':
          fx.spawn('parry', e.x, e.y, { size: 2.6, life: 0.35 })
          fx.spawn('phaseBurst', R?.p.x ?? e.x, R?.p.y ?? e.y, { size: 3.4, add: 1, a: 0.8 })
          this.shake(0.5, 4)
          this.bright(0.5)
          break
        case 'hurt':
          fx.spawn(e.n ? 'shatter' : 'phaseBurst', e.x, e.y, { size: 3, tint: e.n ? CORAL : CYAN })
          this.shake(1, R?.boss ? 7 : 4)
          this.bright(0.35)
          break
        case 'land':
          if (e.n > 9) {
            for (const s of [-1, 1])
              fx.spawn('collapse', e.x + s * 0.5, e.y - g * 0.7, {
                size: 1.5,
                vx: s * 2.4,
                a: 0.7,
                flip: s < 0,
                minor: true,
              })
            if (e.n > 24) this.shake(0.25, 3)
          }
          break
        case 'jump':
          fx.spawn('collapse', e.x, e.y - g * 0.7, { size: 1.2, a: 0.6, minor: true })
          break
        case 'dash':
          fx.spawn('dash', e.x, e.y, { size: 3, flip: (R?.p.dash?.dir ?? 1) < 0, tint: 0xffe5d0, a: 0.8 })
          break
        case 'shard':
          if (e.n >= 9)
            for (let i = 0; i < Math.min(5, e.n / 9); i++)
              fx.spawn('orb', e.x, e.y, {
                size: 0.9,
                vx: (hash(e.seq + i) - 0.5) * 6,
                vy: hash(e.seq - i) * 5,
                life: 0.5,
                a: 0.8,
                add: 0.6,
                minor: true,
              })
          else fx.spawn('orb', e.x, e.y, { size: 1.1, life: 0.3, add: 0.6, minor: true })
          break
        case 'crumble':
          if (e.id === 'fall') this.debris.burst(e.x, e.y, e.n, calm ? 5 : 10)
          else fx.spawn('collapse', e.x, e.y - 0.4, { size: 2, minor: true })
          break
        case 'break':
          if (e.id === 'shot') fx.spawn('shatter', e.x, e.y, { size: 1.4, minor: true })
          else if (e.id === 'cache') fx.spawn('phaseBurst', e.x, e.y, { size: 3, tint: AMBER, add: 0.6 })
          else {
            this.debris.burst(e.x, e.y + 1.5, 3, calm ? 5 : 12)
            fx.spawn('shatter', e.x, e.y + 1, { size: 3.4 })
            this.shake(0.4, 4)
          }
          break
        case 'bell':
          fx.spawn('bell', e.x, e.y + 0.4, { size: 6, life: 0.9, add: 0.5 })
          fx.spawn('bell', e.x, e.y + 0.4, { size: 9, life: 1.3, add: 0.5, a: 0.5 })
          break
        case 'phase':
          fx.spawn('phaseBurst', e.x, e.y, { size: 9, life: 0.8, add: 0.8 })
          this.shake(0.9, 7)
          break
        case 'shatter':
          fx.spawn('shatter', e.x, e.y, { size: 6, life: 0.6 })
          this.shake(0.6, 7)
          break
        case 'victory':
          fx.spawn('eclipse', e.x, e.y, { size: 9, life: 1, add: 0.7 })
          this.shake(1, 7)
          break
        case 'refund':
          fx.spawn('echo', e.x, e.y, { size: 5, life: 0.8, add: 0.8 })
          break
        case 'spawn':
          fx.spawn('phaseBurst', e.x, e.y, { size: 2.6, minor: true })
          break
        case 'super':
          if (e.id.endsWith('.pulse')) {
            fx.spawn(e.id.startsWith('scythe') ? 'eclipse' : e.id.split('.')[0]!, e.x, e.y, {
              size: e.n * 2.1,
              life: 0.35,
              add: 0.5,
              rot: hash(e.seq) * 6,
            })
            this.shake(0.5, 5)
          } else {
            fx.spawn('phaseBurst', e.x, e.y, { size: 6, add: 1 })
            this.bright(0.4)
          }
          break
        case 'hazard':
          if (e.id === 'impact' || e.id === 'wave') {
            fx.spawn('collapse', e.x, e.y + 0.5, { size: 4 })
            this.shake(0.7, 7)
          } else if (e.id === 'bile') fx.spawn('shatter', e.x, e.y, { size: 2, tint: 0xc8e69a })
          break
        case 'full':
          fx.spawn('soul', e.x, e.y, { size: 4, life: 0.6, add: 1 })
          break
        case 'unlock':
        case 'draft':
          fx.spawn('phaseBurst', e.x, e.y, { size: 5, life: 0.7, tint: AMBER, add: 0.6 })
          break
        case 'death':
          this.deadAt = this.clock
          break
        default:
      }
    }
  }
  private shake(k: number, max: number) {
    if (this.o.calm) return
    this.traumaMax = Math.max(max, this.trauma > 0.05 ? this.traumaMax : 0)
    this.trauma = Math.min(1, Math.max(this.trauma, k))
  }
  private bright(k: number) {
    if (!this.o.calm) this.white = Math.max(this.white, k * (this.o.flash / 100))
  }

  // Low-level drawing

  kit(n: KitName, x: number, y: number, w: number, h: number, o: Look) {
    const r = KIT[n]
    this.b.quad(this.assets.kit, r[0], r[1], r[2], r[3], x, y, w, h, n === 'glow' ? { ...o, a: (o.a ?? 1) * 0.68 } : o)
  }
  fill(x0: number, y0: number, x1: number, y1: number, tint: number, a: number, add = 0) {
    this.kit('white', (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, { tint, a, add })
  }
  line(ax: number, ay: number, bx: number, by: number, w: number, tint: number, a: number, dash = 0, add = 0) {
    const l = Math.hypot(bx - ax, by - ay)
    if (l < 0.01) return
    const rot = Math.atan2(by - ay, bx - ax)
    if (!dash)
      return this.kit(w > 0.25 ? 'shock' : 'trim', (ax + bx) / 2, (ay + by) / 2, l, w * 1.55, { rot, tint, a, add })
    const n = Math.max(1, Math.round(l / dash))
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n
      this.kit('trim', ax + (bx - ax) * k, ay + (by - ay) * k, (l / n) * 0.58, w, { rot, tint, a, add })
    }
  }
  private cell(path: string, name: string, x: number, y: number, size: number, o: Look = {}, sizeY = size) {
    const s = this.assets.sheet(`art/shared/${path}.json`)
    const f = s?.frames[name]
    if (!s || !f) return
    const [sx, sy, sw, sh] = f.rect
    this.b.quad(this.assets.get(`art/shared/${s.pages[f.page]}`), sx, sy, sw, sh, x, y, size, sizeY, o)
  }
  /** Object standing on a foot point or floating at its centre. */
  object(name: string, x: number, y: number, size: number, o: Look = {}, g = 1) {
    const f = this.assets.sheet('art/shared/objects.json')?.frames[name]
    const foot = f?.pivot[1] === 1
    this.cell('objects', name, x, y + (foot ? g * size * 0.465 : 0), size, g < 0 ? { ...o, flipY: true } : o)
  }
  clip(name: string, i: number, x: number, y: number, size: number, o: Look = {}, sizeY = size) {
    const s = this.assets.sheet('art/shared/particles.json')
    const c = s?.clips[name]
    if (!s || !c) return
    const n = c.frames.length
    this.cell('particles', c.frames[((Math.floor(i) % n) + n) % n]!, x, y, size, o, sizeY)
  }

  /** Draws one rig frame with its pivot on the body. `by` is the feet for walkers and the centre for flyers. */
  rig(id: string, pose: Pose, x: number, y: number, face: number, g: number, o: Look = {}, scale = 1) {
    const s = this.assets.sheet(`actors/${id}/rig.json`)
    if (!s) return this.assets.summon(id)
    const c = s.clips[pose.clip] ?? s.clips.idle
    if (!c) return
    const f = s.frames[c.frames[frameOf(c, pose)]!]!
    const [sx, sy, sw, sh] = f.rect
    const size = (CELL[id] ?? 4.3) * scale
    // Feet pivots sit 0.4 of a cell below the cell centre.
    const up = (f.pivot[1] - 0.5) * size * g
    this.b.quad(this.assets.get(`actors/${id}/${s.pages[f.page]}`), sx, sy, sw, sh, x, y + up, size, size, {
      ...o, flipX: face < 0, flipY: g < 0,
    }) // prettier-ignore
  }

  /** Exact danger area with hatching and a boundary that closes as time runs out. */
  warn(q: Box, k: number, tone: number, live = false) {
    const tint = this.swatch(tone)
    const x0 = Math.max(q.x0, this.x - this.vw / 2 - 1)
    const x1 = Math.min(q.x1, this.x + this.vw / 2 + 1)
    const { y0, y1 } = q
    if (x1 <= x0 || y1 <= y0) return
    this.alarm = this.clock
    // Keep the high contrast and custom cue modes geometrically exact.
    // Painted fire traces the two actual limits in ordinary play.
    if (!this.o.contrast && tint === tone) {
      const x = (x0 + x1) / 2,
        y = (y0 + y1) / 2,
        w = x1 - x0,
        h = y1 - y0
      const a = live ? 0.94 : 0.6 + 0.35 * k
      const height = Math.min(h, Math.min(2, w * 0.6))
      this.kit('glow', x, y, w * 1.35, h * 1.45, { a: live ? 0.57 : 0.25 + 0.22 * k, tint, add: 0.45 })
      art(this, 'edge', x, y0 + height * 0.19, w, height, { a, tint, add: 0.55 })
      art(this, 'edge', x, y1 - height * 0.19, w, height, { a: a * 0.82, tint, flipY: true, add: 0.55 })
      if (h > 1.2) {
        const size = Math.min(w, 0.4 + h * 0.15)
        for (const side of [-1, 1])
          art(this, 'edge', x + side * (w / 2 - size * 0.19), y, h, size, {
            rot: (side * Math.PI) / 2,
            a: a * 0.75,
            tint,
            add: 0.55,
          })
      }
      if (!live) {
        const m = this.o.calm ? 1 : 1.72 - 0.72 * Math.min(1, k)
        const size = Math.min(2.5, w, h) * m
        art(this, 'seal', x, y, size, size, { tint, a, add: 0.48 })
      }
      return
    }
    this.fill(x0, y0, x1, y1, tint, live ? 0.34 : 0.1 + 0.1 * k)
    const r = KIT.hatch
    const px = r[2]
    for (let y = y0; y < y1 - 1e-4; y += 1)
      for (let x = x0; x < x1 - 1e-4; x += 1) {
        const w = Math.min(1, x1 - x)
        const h = Math.min(1, y1 - y)
        this.b.quad(this.assets.kit, r[0], r[1] + (1 - h) * r[3], w * px, h * r[3], x + w / 2, y + h / 2, w, h, {
          tint,
          a: 0.2 + 0.18 * k,
        })
      }
    const t = this.o.contrast ? 0.13 : 0.08
    const m = live ? 0 : Math.max(0, 1 - k) * Math.min(0.9, Math.min(x1 - x0, y1 - y0) * 0.4)
    const box = (a: number, b: number, c: number, d: number, al: number) => {
      this.fill(a, b, c, b + t, tint, al)
      this.fill(a, d - t, c, d, tint, al)
      this.fill(a, b, a + t, d, tint, al)
      this.fill(c - t, b, c, d, tint, al)
    }
    // Dark keyline keeps the colored boundary readable on bright paintings.
    const ink = 0.04
    this.fill(x0 - ink, y0 - ink, x1 + ink, y0, 0x100913, 0.85)
    this.fill(x0 - ink, y1, x1 + ink, y1 + ink, 0x100913, 0.85)
    this.fill(x0 - ink, y0, x0, y1, 0x100913, 0.85)
    this.fill(x1, y0, x1 + ink, y1, 0x100913, 0.85)
    box(x0, y0, x1, y1, 0.95)
    if (m > 0.02) box(x0 - m, y0 - m, x1 + m, y1 + m, 0.5)
  }
  /** A warning in the player's own colour. The shapes and icons stay the same. */
  private swatch(tint: number): number {
    const q = this.o.quiet
    if (!q) return tint
    return (tint === IVORY ? q.guard : tint === CORAL ? q.avoid : q.special) || tint
  }
  strip(ax: number, ay: number, bx: number, by: number, w: number, k: number, tone: number) {
    const tint = this.swatch(tone)
    this.line(ax, ay, bx, by, w, tint, 0.1 + 0.1 * k)
    const l = Math.hypot(bx - ax, by - ay) || 1
    const nx = (-(by - ay) / l) * (w / 2)
    const ny = ((bx - ax) / l) * (w / 2)
    for (const s of [-1, 1]) this.line(ax + nx * s, ay + ny * s, bx + nx * s, by + ny * s, 0.07, tint, 0.85, 0.7)
  }
  glyph(parry: boolean, x: number, y: number, k: number) {
    this.alarm = this.clock
    // Open ivory diamond answers to a parry. A crossed coral triangle must be avoided.
    const tint = this.swatch(parry ? IVORY : CORAL)
    this.clip(
      parry ? 'parry' : 'danger',
      Math.min(7, k * 8),
      x,
      y,
      parry ? 1.7 : 1.8,
      tint === IVORY || tint === CORAL ? {} : { tint, gray: 0.7 },
    )
  }

  // Frame

  render(G: GameState, alpha: number, dt: number, playing: boolean) {
    if (this.lost) return
    const R = G.run!
    this.clock += dt
    if (playing) {
      this.fx.step(dt)
      this.pack.step(dt)
      this.debris.step(dt)
      this.after.step(dt)
    }
    if (R.over !== 'dead') this.deadAt = -1
    else if (this.deadAt < 0) this.deadAt = this.clock
    if (R.base !== this.base) {
      this.fx.shift(R.base - this.base)
      this.pack.shift(R.base - this.base)
      this.after.shift(R.base - this.base)
      this.debris.clear()
      this.base = R.base
    }
    const S = context(this.C, G, idle())
    this.abyss.frame(S, alpha)
    const w = this.look(G, R.ord)
    const side = inSide(S)
    if (w !== this.world) {
      // A lift or a door cuts to its room. Only a walk between circles dissolves.
      this.prev = this.world && this.assets.scene(this.world) && side === this.side ? this.world : ''
      this.world = w
      this.blend = this.prev ? 0 : 1
    }
    this.side = side
    this.blend = Math.min(1, this.blend + dt / (this.o.calm ? 0.4 : 1.1))
    this.trauma = Math.max(0, this.trauma - dt * 10)
    this.white = Math.max(0, this.white - dt * 5)
    const sin = R.af?.ab?.sin
    const chamber = sin?.road?.live?.id ?? ''
    const vista = /^(walk\.\d\.2|cloister\.\d|verse\.\d|redpost)$/.test(chamber)
    const wideRoom = sin?.road?.bounty !== undefined && cavern(S) > 38
    const moonRoom = chamber === 'vault.2'
    const zoom = moonRoom
      ? 0.76
      : !sin || this.o.calm
        ? 1
        : sin.course
          ? 1
          : wideRoom
            ? vista
              ? 0.72
              : 0.82
            : R.boss?.mode && R.boss.mode !== 'dead'
              ? 0.91
              : Math.max(
                  0.79,
                  1 -
                    Math.max(
                      sin.peek / 420,
                      (sin.distance - 6) / 100,
                      R.foes.filter((f) => Math.abs(f.y - R.p.y) < 9).length >= 4 ? 0.09 : 0,
                    ),
                )
    this.pullback = sin ? this.pullback + (zoom - this.pullback) * (1 - Math.exp(-dt * 6)) : 1
    this.frame(this.lens?.zoom ?? this.pullback)
    const hall = S.geo.room.id === 'station' || S.geo.room.id === 'living.mothcity'
    this.after.quiet.dead = R.over === 'dead' ? this.clock - this.deadAt : 0
    const cave = cavern(S)
    const broad = hall ? HALF : cave
    // A cavern beside the shaft is followed sideways. The picture slides over instead of jumping.
    const reach = broad ? Math.max(0, broad + 1.4 - this.vw / 2) : 0
    const lead = cave && !this.o.calm ? Math.max(-2.8, Math.min(2.8, R.p.vx * 0.28)) : 0
    const want = Math.max(-reach, Math.min(reach, broad ? lerp(R.p.px, R.p.x, alpha) + lead : 0))
    this.across =
      hall || (!!sin?.road?.threshold && !!R.hold) || Math.abs(want - this.across) > 30
        ? want
        : this.across + (want - this.across) * (1 - Math.exp(-dt * (cave ? 9 : 5)))
    const cx = this.across + (this.lens?.x ?? 0)
    const cy = lerp(R.pcam, R.cam, alpha) + (this.lens?.y ?? (moonRoom ? 2.4 : 0))
    this.x = cx
    this.y = cy
    const amp = (this.trauma * this.traumaMax * (this.o.shake / 40)) / 60
    this.cam.position.set(cx + amp * Math.sin(this.clock * 91), cy + amp * Math.cos(this.clock * 77), 0)
    this.cam.updateMatrixWorld()
    this.b.begin()
    const [top, bottom] = this.span(G)
    const along = Math.max(0, Math.min(1, (top - cy) / Math.max(20, top - bottom)))
    this.after.frame(S)
    this.distance(() => {
      if (this.blend < 1) this.backdrop(this.prev, 1, cy, along, WALL)
      this.backdrop(w, this.blend, cy, along, broad || WALL, () => this.abyss.far(S, this.blend))
    })
    if (vista) {
      const index = chamber === 'redpost' ? 7 : Number(chamber.split('.')[1])
      const restored =
        chamber.startsWith('verse.') ||
        (chamber === 'walk.' + index + '.2' && G.af?.ab?.atlas?.ledger?.feats.includes('freed.' + index))
      const plate = this.assets.get(restored ? 'road/unwritten.png' : 'road/mural.png')
      const left = (restored ? [0, 511, 1024] : [0, 513, 1026])[index % 3]! + 3,
        top = [0, 342, 683][Math.floor(index / 3)]! + 3
      const width = Math.max(this.vw + 6, (this.vh + 3) * 1.51)
      const drift = travel(cx, 0.08, (width - this.vw) / 2, depthOf(this.o))
      this.b.quad(plate, left, top, 503, 333, cx - drift, cy, width, width / 1.51, {
        a: 0.97,
        tint: chamber.startsWith('verse.') ? 0xb4a2ed : 0xe0dbe3,
      })
    }
    // Keep the backdrop behind the action without darkening ledges or telegraphs.
    const danger =
      R.boss || this.warning || R.foes.some((f) => f.ord === R.ord && (f.mode === 'tell' || f.mode === 'act'))
    const target = danger ? 0.18 : 0
    const shade = this.o.contrast ? 0.46 : hall ? 0.12 : 0.29
    if (playing) this.combatShade += (target - this.combatShade) * (1 - Math.exp(-dt * (danger ? 9 : 3)))
    this.abyss.edges(S, broad || WALL)
    this.fill(cx - this.vw, cy - this.vh, cx + this.vw, cy + this.vh, 0x070c1c, shade + this.combatShade)
    this.abyss.lens(true)
    const seen = S.near.filter((n) => this.look(G, n.s.ord) === w || Math.abs(n.g.top - cy) < 30)
    if (this.coil && this.coil.boss !== R.boss) this.coil = undefined
    if (sin?.arena && R.boss) {
      if (sin.arena.c === 0) this.coil = { boss: R.boss, tick: sin.arena.t }
      arenaView(this, S, sin.arena, w)
    } else {
      for (const n of seen) this.structure(S, n.g, n.s.ord)
      for (const n of seen) this.after.dress(S, n.g, n.s.ord)
      for (const n of seen) this.dressing(S, n.g, n.s.ord)
      for (const n of seen) this.dangers(S, n.g, n.s.ord)
    }
    this.abyss.near(S)
    if (sin) accents(this, S, sin)
    this.after.free.dim(S, cx, cy)
    if (!isShaft(R.ord)) this.pack.weather(S, playing ? dt : 0, false)
    if (playing) this.pack.feet(S, dt)

    this.falls.draw(this, R, playing ? dt : 0)
    for (const f of R.foes) {
      if (f.tag === 'titan') continue
      this.foe(S, f, alpha)
      this.pack.dizzy(f, lerp(f.px, f.x, alpha), lerp(f.py, f.y, alpha))
    }
    if (R.boss && !sin?.arena) {
      this.guardian(S, R.boss, alpha)
      this.pack.dizzy(R.boss, lerp(R.boss.px, R.boss.x, alpha), lerp(R.boss.py, R.boss.y, alpha))
      this.tells(S, R.boss)
    }
    this.shade(S)
    for (const p of R.posts)
      this.object('spear', p.x, p.y + 0.9, 2.1, { rot: -Math.PI * 0.75, a: Math.min(1, (400 - p.t) / 30) })
    // Impact bursts stay behind the courier and the original projectile silhouettes.
    this.pack.draw()
    this.pack.courier(S, lerp(R.p.px, R.p.x, alpha), lerp(R.p.py, R.p.y, alpha))
    this.courier(S, alpha)
    if (R.boss && this.wading) this.flood.draw(this, this.wading[0], 2, this.wading[1], lerp(S.P.px, S.P.x, alpha))
    this.abyss.over(S)
    for (const q of R.shots) {
      const y = lerp(q.py, q.y, alpha)
      if (this.onView(y, 4)) this.pack.shot(q, lerp(q.px, q.x, alpha), y)
      this.shot(q, alpha, R.boss)
    }
    this.fx.draw(this.b, this.assets.sheet('art/shared/particles.json'), (i) =>
      this.assets.get(`art/shared/particles-${i}.webp`),
    )
    this.after.front(S, lerp(R.p.px, R.p.x, alpha), lerp(R.p.py, R.p.y, alpha), dt, playing)
    this.abyss.lens(false)
    this.abyss.veil(S)
    this.rubble(w)
    this.motes(w, cy)
    if (!isShaft(R.ord)) this.pack.weather(S, 0, true)
    this.after.cutouts(w, this.blend, cy, cx, 1)
    this.thread(S)
    if (R.hp <= 1 && !R.over) {
      const a = this.o.calm ? 0.16 : 0.12 + 0.06 * Math.sin(this.clock * 4)
      for (const s of [-1, 1])
        this.kit('fade', cx + s * (this.vw / 2 - 1.5), cy, this.vh, 3, { rot: (s * Math.PI) / 2, tint: CORAL, a })
    }
    if (this.white > 0.01)
      this.fill(cx - this.vw, cy - this.vh, cx + this.vw, cy + this.vh, 0xffffff, this.white * 0.5, 1)
    if (sin?.course) passage(this, S, sin)
    if (this.hitboxes) this.debug(S)
    this.b.end()
    this.gl.render(this.scene, this.cam)
    this.upload(playing ? 1 : 4)
  }
  /** The present picture as a lossless file, with the vignette of the photo page. */
  snapshot(G: GameState, vignette: number): Promise<Blob> {
    this.trauma = this.white = 0
    this.render(G, 1, 0, false)
    // The drawing buffer is only valid until this task ends, so it is copied at once.
    const c = document.createElement('canvas')
    c.width = this.canvas.width
    c.height = this.canvas.height
    const g = c.getContext('2d')!
    g.drawImage(this.canvas, 0, 0)
    if (vignette > 0) {
      const r = Math.hypot(c.width, c.height) / 2
      const v = g.createRadialGradient(c.width / 2, c.height / 2, r * 0.45, c.width / 2, c.height / 2, r)
      v.addColorStop(0, 'rgba(5,10,18,0)')
      v.addColorStop(1, `rgba(5,10,18,${Math.min(0.95, (vignette / 50) * 0.95)})`)
      g.fillStyle = v
      g.fillRect(0, 0, c.width, c.height)
    }
    return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The picture is empty.'))), 'image/png'))
  }
  /** Moves finished pictures to the graphics card a few at a time, ahead of their first use. */
  upload(n: number) {
    while (n-- > 0) {
      const t = this.assets.fresh.shift()
      if (!t) return
      this.gl.initTexture(t.map)
      // The card has its own copy now. A lost device reloads from the file.
      ;(t.map.image as ImageBitmap | null)?.close?.()
    }
  }
  /** Extent of the connected rooms that share the present world. */
  private side = false
  private spanKey = ''
  private spanVal: [number, number] = [0, -200]
  private span(G: GameState): [number, number] {
    const R = G.run!
    const key = `${R.id}/${R.mode}/${R.ord}/${R.base}`
    if (key === this.spanKey) return this.spanVal
    const at = (o: number) => refAt(this.C, R.mode, R.seed, R.route, o)
    let a = R.ord
    let z = R.ord
    const own = this.abyss.live && this.abyss.span(R.ord)
    if (own) {
      this.spanKey = key
      return (this.spanVal = own)
    }
    const w = at(a) && this.C.rooms[at(a)!.tid]!.world
    if (R.ord !== REAPER_ORD && R.ord < SIDE) {
      while (at(a - 1) && this.C.rooms[at(a - 1)!.tid]!.world === w && R.ord - a < 6) a--
      while (at(z + 1) && this.C.rooms[at(z + 1)!.tid]!.world === w && z - R.ord < 6) z++
    }
    const lo = at(z)!
    this.spanKey = key
    this.spanVal = [at(a)!.top + R.base, lo.top + R.base - this.C.rooms[lo.tid]!.height]
    return this.spanVal
  }

  /** `mid` draws between the distance and the walls. */
  private backdrop(look: string, a: number, cy: number, along: number, half: number, mid?: () => void) {
    const s = this.assets.scene(look)
    if (!s || a <= 0) return
    if (this.after.backdrop(look, a, cy, along, this.x)) {
      mid?.()
      return this.walls(s, a, cy, half)
    }
    const calm = this.o.calm
    const world = s.world
    const par = depthOf(this.o)
    const { vw, vh } = this
    const pal = s.palette.map(hex)
    const file = (n: string) => this.assets.get(`art/${world}/${n}`)
    // Only a cavern moves the picture sideways here. Its distance goes along.
    const ox = this.across
    this.fill(ox - vw / 2 - 1, cy - vh / 2 - 1, ox + vw / 2 + 1, cy + vh / 2 + 1, pal[1]!, a)
    const sky = file('sky.webp')
    if (sky) {
      const h = Math.max(vh * 1.24, (vw * 1.05 * sky.h) / sky.w)
      const slack = (h - vh) / 2 - 0.4
      const off = par * lerp(-slack, slack, along)
      const dx = travel(ox, 0.03, ((h * sky.w) / sky.h - vw) / 2, par)
      this.b.quad(sky, 0, 0, sky.w, sky.h, ox - dx, cy + off, (h * sky.w) / sky.h, h, { a })
    }
    const tile = (n: string, rate: number, width: number, al: number, tint = 0xffffff) => {
      const t = file(n)
      if (!t) return
      const h = (width * t.h) / t.w
      const dx = travel(ox, rate === 0.18 ? 0.08 : 0.14, (width - vw) / 2, par)
      const at = calm ? cy : cy * (1 - rate * par)
      const k0 = Math.floor((cy - vh / 2 - at) / h - 0.5)
      for (let k = k0; k <= k0 + Math.ceil(vh / h) + 2; k++) {
        const y = at + k * h
        if (Math.abs(y - cy) < (h + vh) / 2) this.b.quad(t, 0, 0, t.w, t.h, ox - dx, y, width, h, { a: a * al, tint })
      }
    }
    const wide = Math.max(34, vw * 1.02, half > 15 ? vw + 6 : 0)
    // Each layer is solid, with thin air between them for distance.
    const haze = (k: number) =>
      this.fill(ox - vw / 2 - 1, cy - vh / 2 - 1, ox + vw / 2 + 1, cy + vh / 2 + 1, mix(pal[2]!, pal[1]!, 0.35), a * k)
    haze(0.1)
    tile('landmark.webp', 0.18, wide, 1)
    haze(0.2)
    tile('middle.webp', 0.44, wide * 1.06, 1)
    // Haze and a quiet centre keep the courier readable against busy paintings.
    this.fill(
      ox - vw / 2 - 1,
      cy - vh / 2 - 1,
      ox + vw / 2 + 1,
      cy + vh / 2 + 1,
      mix(pal[1]!, pal[2]!, 0.4),
      a * (this.o.contrast ? 0.62 : 0.26),
    )
    this.after.cutouts(look, a, cy, this.x, 0)
    mid?.()
    this.walls(s, a, cy, half)
  }
  private walls(s: SceneDef, a: number, cy: number, half: number) {
    const { vw, vh } = this
    const calm = this.o.calm
    const pal = s.palette.map(hex)
    const { gray, tint } = s
    for (const side of [-1, 1]) {
      const t = this.assets.get(`art/${s.world}/${side < 0 ? 'wallL' : 'wallR'}.webp`)
      if (!t) continue
      const wd = 5.6
      const h = wd * 2
      // The lit inner face of the painted wall sits just outside the collision plane.
      const x = side * (half + wd * 0.2)
      const at = calm ? 0 : cy * 0.25 * (this.o.parallax / 100)
      const k0 = Math.floor((cy - vh / 2 - at) / h)
      for (let k = k0; k <= k0 + Math.ceil(vh / h) + 1; k++)
        this.b.quad(t, 0, 0, t.w, t.h, x, at + (k + 0.5) * h, wd, h, { a, gray, tint })
      const edge = Math.abs(x) + wd / 2 - 0.1
      if (vw / 2 + Math.abs(this.x) > edge)
        this.fill(
          side < 0 ? this.x - vw / 2 - 1 : edge,
          cy - vh / 2 - 1,
          side < 0 ? -edge : this.x + vw / 2 + 1,
          cy + vh / 2 + 1,
          mix(pal[0]!, 0, 0.35),
          a,
        )
    }
  }

  // Structure

  onView(y: number, pad = 6) {
    return Math.abs(y - this.y) < this.vh / 2 + pad
  }
  private structure(S: S, g: Geo, ord: number) {
    // The shelves of the shaft move and break. Their own painter draws them.
    if (isShaft(ord)) return
    const s = S.R.rooms[ord]!
    const scene = this.assets.scene(this.look(S.G, ord))
    if (!scene) return
    const own = this.after.supports(S, g, ord, (p, a, gate) => {
      const st = s.plat[p.i] ?? 0
      const jig = st > 0 && !this.o.calm ? Math.sin(this.clock * 90) * 0.05 * (0.4 + st / 54) : 0
      this.shelf(scene, p, g.g, a, jig, gate)
    })
    if (own) {
      for (const p of S.sups)
        if (p.ord === ord && p.i < 200 && this.onView(p.y)) this.after.settle(S, p, g.top, this.look(S.G, ord))
      return
    }
    for (const p of g.plats) {
      if (!this.onView(p.y)) continue
      const st = s.plat[p.i]!
      if (st < 0) {
        // The outline returns shortly before the slab does.
        if (st > -90) this.outline(p, 0.25 + 0.5 * (1 + st / 90))
        continue
      }
      const jig = st > 0 && !this.o.calm ? Math.sin(this.clock * 90) * 0.05 * (0.4 + st / 54) : 0
      const gate = p.mat === 'gate' || p.mat === 'iceGate'
      const cut = S.R.boss?.grate === 1 && S.R.boss.ord === ord ? 6 : 99
      if (gate && s.lock === 2) {
        if (p.x0 < -3) this.shelf(scene, { ...p, x1: Math.min(p.x1, -3) }, g.g, 1, jig)
        if (p.x1 > 3) this.shelf(scene, { ...p, x0: Math.max(p.x0, 3) }, g.g, 1, jig)
        const bob = this.o.calm ? 0 : (this.clock * 1.2) % 1
        for (const i of [0, 1, 2])
          this.kit('arrow', 0, p.y + 1.3 - i * 0.8 - bob * 0.4, 0.9, 0.7, { tint: AMBER, a: 0.95 - i * 0.22 })
      } else if (cut < 99) {
        this.shelf(scene, { ...p, x0: Math.max(p.x0, -cut), x1: Math.min(p.x1, cut) }, g.g, 1, jig)
        for (const k of [-1, 1])
          this.warn({ x0: k < 0 ? -14 : cut, x1: k < 0 ? -cut : 14, y0: p.y - 0.4, y1: p.y }, 1, CORAL)
      } else this.shelf(scene, p, g.g, 1, jig, gate)
    }
    for (const p of S.sups)
      if (p.ord === ord && p.i < 200 && this.onView(p.y)) this.after.settle(S, p, g.top, this.look(S.G, ord))
    if (S.R.net === ord) paintedStrip(this, 'net', -14, g.bottom + 1.4, 14, g.bottom + 1.4, 0.016, { a: 0.92 })
    if (g.g < 0) this.shelf(scene, { key: '', i: 0, x0: -14, x1: 14, y: g.top, mat: 'stone' }, 1, 0.9, 0)
  }
  outline(p: GeoPlat, a: number) {
    this.line(p.x0, p.y, p.x1, p.y, 0.09, IVORY, a, 0.5)
    this.line(p.x0, p.y - 0.55, p.x1, p.y - 0.55, 0.05, IVORY, a * 0.6, 0.5)
  }
  /** Painted caps are cropped and repeated, never stretched. */
  shelf(sc: SceneDef, p: GeoPlat, g: number, a: number, jig: number, gate = false) {
    const t = this.assets.get(`art/${sc.world}/${sc.trim.file}`)
    const U = 5 / 512
    const w = p.x1 - p.x0
    const lift = sc.trim.supportY * U
    const rows = 300
    const h = rows * U
    const x0 = p.x0 + jig
    const yc = p.y + g * (lift - h / 2)
    const tint = p.mat === 'crumble' ? 0xe4d2c2 : sc.tint
    const gray = sc.gray
    const put = (tex: Tex | null, r: Rect, sx: number, sw: number, x: number, wd: number) =>
      this.b.quad(tex, r[0] + sx, r[1], sw, rows, x + wd / 2, yc, wd, h, { a, tint, gray, flipY: g < 0 })
    // Painted tiles have a soft transparent rim, so joined edges are taken from inside it.
    const rim = 8
    const span = 512 - rim * 2
    if (w >= 26 && p.mat !== 'crumble' && !gate && g > 0) {
      const each = span * U
      for (let i = 0, x = 0; x < w - 0.01; i++, x += each) {
        const r = sc.trim.faces[i % 4]!
        const wd = Math.min(each, w - x)
        // Solid under the floor, then dissolving in thin courses so no straight edge crosses the room below.
        const solid = 150
        const face = (from: number, n: number, k: number) =>
          this.b.quad(
            t,
            r[0] + rim,
            r[1] + rim + from,
            wd / U,
            n,
            x0 + x + wd / 2,
            p.y - 0.35 - (from + n / 2) * U,
            wd,
            n * U,
            { a: a * k, tint: 0x8a93a0, gray },
          )
        face(0, solid, 1)
        const step = 14
        for (let v = solid; v < span; v += step) {
          const n = Math.min(step, span - v)
          const k = 1 - (v + n / 2 - solid) / (span - solid)
          face(v, n, k * k * (3 - 2 * k))
        }
      }
    }
    const caps = sc.trim.caps
    const px = w / U
    const pick = Math.floor(hash(p.i + p.y) * 2)
    if (px <= 512) {
      put(t, caps[pick]!, 0, px / 2, x0, w / 2)
      put(t, caps[pick]!, 512 - px / 2, px / 2, x0 + w / 2, w / 2)
    } else {
      put(t, caps[0]!, 0, 256, x0, 2.5)
      put(t, caps[1]!, 256, 256, x0 + w - 2.5, 2.5)
      let left = px - 512
      let x = x0 + 2.5
      for (let i = pick; left > 0.5; i++) {
        const n = Math.min(span, left)
        put(t, caps[2 + (i % 2)]!, rim, n, x, n * U)
        x += n * U
        left -= n
      }
    }
    const over =
      p.mat === 'gate' || p.mat === 'iceGate' || p.mat === 'ice' || p.mat === 'crumble' || p.mat === 'rest' ? p.mat : ''
    const mats = this.assets.sheet('art/shared/materials.json')
    if (over && mats) {
      const f = mats.frames[over]!
      const tex = this.assets.get(`art/shared/${mats.pages[f.page]}`)
      for (let x = 0; x < w - 0.01; x += span * U) {
        const wd = Math.min(span * U, w - x)
        this.b.quad(
          tex,
          f.rect[0] + rim,
          f.rect[1],
          wd / U,
          200,
          x0 + x + wd / 2,
          p.y + g * (78 * U - 100 * U),
          wd,
          200 * U,
          { a, flipY: g < 0 },
        )
      }
    }
    // One continuous pale line always marks real support.
    const thick = this.o.contrast ? 0.14 : 0.075
    const edge = p.mat === 'ice' || p.mat === 'iceGate' ? 0xc4f2ff : p.mat === 'crumble' ? AMBER : hex(sc.palette[4]!)
    this.fill(x0, p.y - (g > 0 ? thick : 0), x0 + w, p.y + (g > 0 ? 0 : thick), edge, a * 0.92)
    if (gate)
      for (let x = p.x0 + 1; x < p.x1; x += 2) this.kit('hex', x, p.y - g * 0.38, 0.5, 0.5, { tint: AMBER, a: 0.8 })
  }

  private dressing(S: S, g: Geo, ord: number) {
    const s = S.R.rooms[ord]!
    const clock = this.o.calm ? 0 : this.clock
    const scene = this.assets.scene(this.look(S.G, ord))
    g.loz.forEach(([x, y], i) => {
      if (s.loz & (1 << i) || !this.onView(y, 1)) return
      this.kit('glow', x, y, 1.5, 1.5, { tint: AMBER, a: 0.4, add: 1 })
      this.object('shard', x, y + Math.sin(clock * 3 + i) * 0.08, 0.72)
    })
    const crack = g.props.find((p) => p.kind === 'crack')
    for (const q of g.props) {
      if (!this.onView(q.y, 5)) continue
      const st = s.prop[q.i]!
      const cd = s.propT[q.i]!
      const spent = st > 0 ? 0.85 : 0
      switch (q.kind) {
        case 'bell': {
          const used = S.R.banked.includes(`${S.R.mode}:${ord}:${q.i}`)
          if (!used) this.kit('glow', q.x, q.fy + 1.3, 4.4, 4.4, { tint: AMBER, a: 0.3, add: 1 })
          this.object('bell', q.x, q.fy, 2.7, { rot: used ? 0 : Math.sin(clock * 1.7) * 0.05, gray: used ? 0.6 : 0 })
          break
        }
        case 'lantern':
        case 'observer': {
          const seen = q.kind === 'observer'
          const solid = !seen || st === 0
          const wait = q.kind === 'lantern' && cd > 0
          const tint = seen ? 0xc9b3ed : AMBER
          if (solid) {
            this.kit('glow', q.x, q.y, 3.4, 3.4, { tint, a: wait ? 0.12 : 0.42, add: 1 })
            this.kit('hex', q.x, q.y, 1.95, 1.95, { tint, a: wait ? 0.3 : 0.95 })
          } else
            for (let i = 0; i < 12; i++)
              this.kit('dot', q.x + Math.cos(i * 0.524) * 0.85, q.y + Math.sin(i * 0.524) * 0.85, 0.16, 0.16, {
                tint,
                a: 0.8,
              })
          this.object('lantern', q.x, q.y, 1.65, {
            a: solid ? 1 : 0.22,
            gray: wait ? 0.5 : 0,
            tint: seen ? 0xd9c8ff : 0xffffff,
          })
          break
        }
        case 'hook': {
          const near = Math.hypot(S.P.x - q.x, S.P.y - q.y) < 9
          this.kit('ring', q.x, q.y, 1.9, 1.9, { tint: near ? CYAN : IVORY, a: near ? 0.9 : 0.4 })
          this.object('hook', q.x, q.y, 1.5)
          break
        }
        case 'cache': {
          const ok = unlocked(S.geo.key === g.key ? S : { ...S, geo: g, room: s }, q, crack)
          if (!st && ok) this.kit('glow', q.x, q.fy + 0.7, 3.2, 3.2, { tint: AMBER, a: 0.3, add: 1 })
          this.object('cache', q.x, q.fy, 1.8, { gray: spent, a: st ? 0.7 : 1 })
          if (!st && !ok) this.cell('hud', 'lock', q.x, q.fy + 1.9, 1.3)
          break
        }
        case 'memory':
          if (st) this.object('memory', q.x, q.fy, 1.3, { gray: 0.9, a: 0.5 })
          else {
            this.kit('glow', q.x, q.fy + 0.8, 2.8, 2.8, { tint: CYAN, a: 0.34, add: 1 })
            this.object('memory', q.x, q.fy + 0.12 + Math.sin(clock * 2) * 0.07, 1.4)
          }
          break
        case 'altar':
          if (!st) this.kit('glow', q.x, q.fy + 1.5, 4, 4, { tint: CORAL, a: 0.32, add: 1 })
          this.object('altar', q.x, q.fy, 2.7, { gray: spent })
          break
        case 'letter':
          this.object('letter', q.x, q.y, 1)
          break
        case 'ribbon':
          this.object('ribbon', q.x, q.fy + 1, 1.7, { rot: Math.sin(clock * 2) * 0.08 })
          break
        case 'shrine':
          if (st < 2) this.object('bellShell', q.x, q.fy + 1.35, 2.7, { gray: 0.3, rot: st ? 0.12 : 0 })
          else this.gateway(q, S.R.reaper === 'won' || S.R.reaper === 'fighting')
          break
        case 'reaperGate':
          this.gateway(q, !!S.R.reaper && S.R.reaper !== 'ready')
          break
        case 'exit':
        case 'inverter':
          this.kit('glow', q.x, q.fy + 1.2, 4.6, 4.6, { tint: AMBER, a: 0.42, add: 1 })
          this.object('seed', q.x, q.fy + 1.25 + Math.sin(clock * 1.5) * 0.08, 2.2)
          for (const i of [0, 1])
            this.kit('arrow', q.x, q.fy + 3 - i * 0.5 - (clock % 1) * 0.3, 0.7, 0.5, { tint: IVORY, a: 0.8 - i * 0.3 })
          break
        case 'broker':
        case 'forge':
          this.rig(
            q.kind,
            { clip: (this.clock + q.x) % 6 < 2 ? 'talk' : 'idle', t: this.clock * 120 },
            q.x,
            q.fy,
            S.P.x < q.x ? -1 : 1,
            1,
          )
          break
        case 'seal':
          this.cell('materials', 'seal', q.x, q.fy + 0.7, 2.6, { a: st ? 0.3 : 1, gray: spent })
          break
        case 'phase':
          this.cell('materials', 'phase', q.x, q.y, 2.9, { a: st ? 0.3 : 1, gray: spent, rot: clock * 0.4 })
          break
        case 'crack':
          if (st < 2) this.vault(q, st, scene)
          break
        case 'ghost': {
          // A false edge is always broken and never casts a shadow.
          const w = Number(q.p ?? 5)
          this.line(q.x - w / 2, q.y, q.x + w / 2, q.y, 0.08, IVORY, 0.55, 0.55)
          this.line(q.x - w / 2, q.y - 0.5, q.x + w / 2, q.y - 0.5, 0.05, IVORY, 0.28, 0.55)
          break
        }
        case 'arch':
          this.arch(S, q, s, st, scene)
          break
        case 'flyPoint': {
          const b = S.R.boss
          if (!b) break
          const f = b.flies.find((x) => Math.sign(x.x) === Math.sign(q.x))
          if (!f) break
          const x = f.alive ? f.x : Math.sign(f.x) * (b.half - 1.2)
          this.kit('hex', x, f.y, 1.9, 1.9, { tint: IVORY, a: f.alive || f.cd <= 0 ? 0.95 : 0.3 })
          if (f.alive) this.rig('fly', { clip: 'idle', t: this.clock * 120 }, x, f.y + Math.sin(clock * 4) * 0.1, 1, 1)
          else this.object('lantern', x, f.y, 1.6, { gray: f.cd > 0 ? 0.6 : 0 })
          break
        }
        default:
      }
    }
  }
  private gateway(q: GeoProp, spent: boolean) {
    if (!spent) this.kit('glow', q.x, q.fy + 1.6, 5, 5, { tint: 0xc5a5ff, a: 0.4, add: 1 })
    this.object('reflection', q.x, q.fy + 1.6, 3.1, { gray: spent ? 0.9 : 0, a: spent ? 0.5 : 1 })
  }
  /** Opaque door over the outer five units of the vault shelf. */
  private vault(q: GeoProp, st: number, scene: SceneDef | undefined) {
    if (!scene) return
    const world = scene.world
    const side = q.x < 0 ? -1 : 1
    const inner = q.x
    const outer = side * 14
    const cx = (inner + outer) / 2
    const w = Math.abs(outer - inner)
    const t = this.assets.get(`art/${world}/${scene.trim.file}`)
    const r = scene.trim.faces[1]!
    this.b.quad(t, r[0], r[1] + 40, (w / 5) * 512, 307, cx, q.fy + 1.5, w, 3, { tint: 0xb9c0c8 })
    this.fill(Math.min(inner, inner - side * 0.09), q.fy, Math.max(inner, inner - side * 0.09), q.fy + 3, IVORY, 0.7)
    this.object('crack', inner + side * 1.1, q.fy + 0.1, 2.5, { a: 0.95 })
    if (st) art(this, 'claws', inner + side * 1.3, q.fy + 1.4, 2.25, 2.5, { flipX: side < 0, a: 0.96 })
  }
  private arch(S: S, q: GeoProp, s: S['room'], st: number, scene: ReturnType<Assets['scene']>) {
    const w = Number(q.p ?? 5)
    const ph = archPhase(s, q.i)
    if (st === 1 && scene) {
      this.shelf(scene, { key: '', i: q.i, x0: q.x - w / 2, x1: q.x + w / 2, y: q.y, mat: 'stone' }, 1, 1, 0)
      if (ph.t > 290) this.line(q.x - w / 2, q.y + 0.25, q.x + w / 2, q.y + 0.25, 0.1, CORAL, 0.95, 0.4)
      return
    }
    // Far, near and arrival differ in size, line weight and dash length, not only in colour.
    const k = ph.state === 'far' ? 0.5 + ph.t / 480 : ph.state === 'near' ? 0.75 + (ph.t - 120) / 240 : 0.5
    const a = ph.state === 'near' ? 0.9 : ph.state === 'far' ? 0.42 : 0.2
    const hw = (w / 2) * (this.o.calm ? 1 : k)
    this.line(
      q.x - hw,
      q.y,
      q.x + hw,
      q.y,
      ph.state === 'near' ? 0.12 : 0.06,
      IVORY,
      a,
      ph.state === 'near' ? 0.4 : 0.8,
    )
    if (scene) {
      const r = scene.props.frames.arch
      this.b.quad(
        this.assets.get(`art/${scene.world}/${scene.props.file}`),
        r[0],
        r[1],
        r[2],
        r[3],
        q.x,
        q.y - hw * 0.9,
        hw * 2.1,
        hw * 2.1,
        { a: a * 0.4, tint: 0x9de2ce },
      )
    }
    void S
  }

  // Dangers

  private dangers(S: S, g: Geo, ord: number) {
    const s = S.R.rooms[ord]!
    const clock = this.clock
    for (const h of g.hazards) {
      if (!this.onView(h.y, h.h / 2 + 2)) continue
      const q: Box = { x0: h.x - h.w / 2, x1: h.x + h.w / 2, y0: h.y - h.h / 2, y1: h.y + h.h / 2 }
      if (h.kind === 'bile') {
        const ph = bilePhase(s.t)
        const area = { ...q, y0: h.y, y1: h.y + 0.6 }
        const k = ((s.t % 360) - 156) / 84
        if (ph === 'warn') {
          this.warn(area, k, CORAL)
          for (let i = 0; i < h.w / 2; i++)
            this.object('bile', q.x0 + 1 + i * 2, h.y + 9 * (1 - k * k) + 0.6, 0.7, { a: 0.9 })
        } else if (ph === 'live') {
          this.pack.danger('bile', q.x0, q.x1, h.y)
          this.warn(area, 1, 0xc8e69a, true)
          for (let i = 0; i < h.w; i++)
            this.object('bile', q.x0 + 0.5 + i, h.y + 0.35 + Math.sin(clock * 5 + i) * 0.05, 1.15)
        } else for (let i = 0; i < h.w / 2; i++) this.object('bile', q.x0 + 1 + i * 2, h.y + 0.1, 0.45, { a: 0.55 })
      } else if (h.kind === 'flame') {
        const ph = flamePhase(s.t)
        if (ph === 'warn') this.warn(q, ((s.t % 360) - 174) / 90, CORAL)
        else if (ph === 'live') {
          this.warn(q, 1, CORAL, true)
          const n = Math.ceil(h.w / 1.3)
          for (let i = 0; i < n; i++)
            for (let y = 0; y < h.h; y += 1.8)
              this.clip('fire', clock * 14 + i * 3 + y, q.x0 + ((i + 0.5) * h.w) / n, q.y0 + y + 0.9, 1.9, {
                add: 0.35,
                a: 0.95,
              })
          this.pack.danger('flame', q.x0, q.x1, q.y0)
        } else
          for (let x = q.x0 + 0.5; x < q.x1; x += 1.4)
            this.kit('dot', x, q.y0 + 0.15, 0.24, 0.24, { tint: 0xff9a60, a: 0.7 })
      } else if (h.kind === 'wind') this.wind(q, h.dir, s.t)
      else if (h.kind === 'current') this.current(q)
      else if (h.kind === 'replay' && s.ord === S.R.ord) this.replay(S, s)
    }
    // Two seconds of marks precede an arrival in a trial.
    if (g.room.role === 'combat' && s.lock === 1)
      for (const e of g.spawns) {
        if (e.tag !== 'required' || s.spawn[e.i] !== 0 || !s.spawnX[e.i]) continue
        this.kit('ring', s.spawnX[e.i]!, e.y + 0.9, 2.2, 2.2, { tint: CORAL, a: 0.6 + 0.3 * Math.sin(clock * 9) })
        this.glyph(false, s.spawnX[e.i]!, e.y + 0.9, 0.3)
      }
  }
  private wind(q: Box, dir: number, t: number) {
    const ph = windPhase(t)
    const f = this.assets.sheet('art/shared/materials.json')?.frames.wind
    const a = ph === 'live' ? 0.75 : ph === 'warn' ? 0.38 : 0.07
    if (f && a > 0) {
      const tex = this.assets.get('art/shared/materials-0.webp')
      const speed = this.o.calm ? 0 : ph === 'live' ? 9 : 2.5
      const off = (((this.clock * speed * dir) % 4) + 4) % 4
      for (let y = q.y0; y < q.y1; y += 4)
        for (let x = q.x0 - 4 + off; x < q.x1; x += 4) {
          const x0 = Math.max(x, q.x0)
          const x1 = Math.min(x + 4, q.x1)
          const y1 = Math.min(y + 4, q.y1)
          if (x1 - x0 < 0.05) continue
          const u0 = dir > 0 ? (x0 - x) / 4 : (x + 4 - x1) / 4
          this.b.quad(
            tex,
            f.rect[0] + u0 * 512,
            f.rect[1],
            ((x1 - x0) / 4) * 512,
            ((y1 - y) / 4) * 512,
            (x0 + x1) / 2,
            (y + y1) / 2,
            x1 - x0,
            y1 - y,
            { a, flipX: dir < 0 },
          )
        }
    }
    if (ph === 'warn') {
      const k = ((t % GUST) - 216) / 78
      for (let i = 0; i < 3; i++)
        this.kit('arrow', dir * (-6 + i * 6), Math.min(q.y1 - 1.5, Math.max(q.y0 + 1.5, this.y)), 1.6, 1.8, {
          rot: (dir * Math.PI) / 2,
          tint: IVORY,
          a: k * 3 > i ? 0.75 : 0.22,
        })
    }
  }
  private current(q: Box) {
    const f = this.assets.sheet('art/shared/materials.json')?.frames.current
    this.fill(q.x0, q.y0, q.x1, q.y1, CYAN, 0.08, 1)
    if (!f) return
    const tex = this.assets.get('art/shared/materials-0.webp')
    const off = this.o.calm ? 0 : (this.clock * 5) % 4
    const n = Math.max(1, Math.round((q.x1 - q.x0) / 3))
    const w = (q.x1 - q.x0) / n
    for (let y = q.y1 + 4 - off; y > q.y0; y -= 4) {
      const y1 = Math.min(y, q.y1)
      const y0 = Math.max(y - 4, q.y0)
      if (y1 - y0 < 0.05) continue
      for (let i = 0; i < n; i++)
        this.b.quad(
          tex,
          f.rect[0],
          f.rect[1] + ((y - y1) / 4) * 512,
          512,
          ((y1 - y0) / 4) * 512,
          q.x0 + (i + 0.5) * w,
          (y0 + y1) / 2,
          w,
          y1 - y0,
          { tint: CYAN, a: 0.8 },
        )
    }
    for (const x of [q.x0, q.x1])
      this.line(x, Math.max(q.y0, this.y - 12), x, Math.min(q.y1, this.y + 12), 0.06, CYAN, 0.6, 0.8)
  }
  private replay(S: S, s: S['room']) {
    const ph = replayPhase(s.t)
    if (ph === 'rest') return
    const n = s.rec.length / 2
    const step = this.o.calm ? 3 : 1
    for (let i = 0; i < n; i += step)
      this.kit('dot', s.rec[i * 2]!, s.rec[i * 2 + 1]!, 0.2, 0.2, { tint: CYAN, a: ph === 'rec' ? 0.35 : 0.85 })
    if (ph === 'rec' || !n) return
    if (ph === 'warn') {
      const k = ((s.t % 480) - 120) / 120
      this.kit('ring', s.rec[0]!, s.rec[1]!, 1.4 + (1 - k) * 1.6, 1.4 + (1 - k) * 1.6, { tint: AMBER, a: 0.9 })
      this.glyph(false, s.rec[0]!, s.rec[1]! + 1.6, k)
      return
    }
    const at = replayAt(s, s.t)
    if (!at) return
    const safe = Math.abs(at[0]) <= 1.25
    this.kit('ring', at[0], at[1], 1.5, 1.5, { tint: AMBER, a: safe ? 0.3 : 1 })
    this.rig('courier', { clip: 'fall', t: 0 }, at[0], at[1] - S.P.g * 0.8, 1, S.P.g, {
      tint: AMBER,
      a: safe ? 0.3 : 0.8,
      gray: 1,
    })
  }

  // Actors

  private foe(S: S, f: Foe, al: number) {
    const x = lerp(f.px, f.x, al) + this.after.quiet.offset(S, f)
    const y = lerp(f.py, f.y, al)
    const who = returnOf(S, f)
    if (who !== undefined && wardens[who] && warden(this, S.R.act, f, who, x))
      return this.bar(S, f, x, f.sy + wardens[who]![3] + 0.38, true)
    const foe = keeper(S, f)
    if (foe !== undefined) {
      const duel = S.R.af!.ab!.sin!.road!.duel
      if (duel && (f.mode === 'tell' || f.mode === 'act')) {
        const rage = f.hp <= f.max / 2,
          { w, h, y: dy } = dangerOf(foe, duel.high > duel.low, rage)
        for (const aim of foe === 5 && rage ? [duel.aim, -duel.aim] : [duel.aim]) {
          this.kit('ring', aim, f.sy + dy, w, h, {
            a: f.mode === 'act' ? 1 : 0.7,
            tint: f.mode === 'act' ? IVORY : CORAL,
          })
          if (f.mode === 'act') this.kit('shock', aim, f.sy + dy, w, h, { a: 0.84, tint: CORAL })
        }
      }
      const frame = f.hurtT || f.mode === 'stagger' ? 3 : f.mode === 'tell' ? 1 : f.mode === 'act' ? 2 : 0
      if (foe === 4)
        this.rig(
          'courier',
          courierPose(S.R, this.C, this.clock),
          x,
          f.sy + 1,
          f.face,
          1,
          { tint: 0x9880e6, flash: 0.17 },
          COURIER_SCALE * 1.16,
        )
      else {
        const row = foe === 5 ? 3 : foe
        const left = [
          [12, 322, 599, 950],
          [35, 330, 607, 968],
          [42, 320, 600, 972],
          [8, 311, 550, 959],
        ][row]![frame]!
        const right = [
          [294, 599, 938, 1230],
          [297, 603, 944, 1235],
          [280, 585, 943, 1217],
          [295, 550, 937, 1218],
        ][row]![frame]!
        const top = [2, 317, 633, 941][row]!,
          height = [304, 296, 294, 303][row]!
        const tall = foe === 5 ? 5.1 : 4.35
        this.b.quad(
          this.assets.get('road/keepers.png'),
          left,
          top,
          right - left,
          height,
          x,
          f.sy + tall / 2,
          (tall * (right - left)) / height,
          tall,
          { flipX: f.face === 1, flash: f.hurtT > 6 ? 0.32 : 0, tint: foe === 5 ? 0xbf93ff : 0xffffff },
        )
      }
      this.bar(S, f, x, f.sy + (foe === 5 ? 5.5 : foe === 4 ? 4.15 : 4.7), true)
      return
    }
    if (f.tag === 'fallen') {
      const move = imitation(S.G.af!.ab!.memory!)
      const left = move.period - (S.R.act % move.period)
      fallen(
        this,
        x,
        y,
        f.face,
        f.mode === 'stagger'
          ? 8
          : left < 12
            ? move.clip === 'pogo'
              ? 7
              : 4
            : left < 38
              ? 3
              : left > move.period - 15
                ? 5
                : 1 + (Math.floor(S.R.act / 15) % 2),
      )
      if (left < 45) this.kit('ring', x, y, move.radius * 2, 3, { tint: CORAL, a: 0.9 })
      this.fill(-5, this.y + this.vh / 2 - 2.5, 5, this.y + this.vh / 2 - 2.28, 0x10121d, 0.9)
      this.fill(-5, this.y + this.vh / 2 - 2.5, -5 + (10 * f.hp) / f.max, this.y + this.vh / 2 - 2.28, CORAL, 1)
      return
    }
    const d = this.C.enemies[f.kind]!
    const own = isOwn(f.kind)
    const wait = own ? warnOf(S, f) : Math.max(12, Math.round(d.tell * S.st.q.tell))
    if (!this.onView(y, -0.5) && f.mode === 'tell' && Math.abs(y - S.P.y) < 14) {
      // An attack from outside the picture is announced at its edge.
      const up = y > this.y
      const left = Math.max(0, 1 - f.t / wait)
      const ey = this.y + (up ? 1 : -1) * (this.vh / 2 - (up ? 2.6 : 0.9))
      this.kit('arrow', x, ey, 1.1, 0.9, { rot: up ? Math.PI : 0, tint: d.attack === 'slam' ? CORAL : IVORY, a: 0.95 })
      this.fill(x - 0.8, ey - 0.75, x - 0.8 + 1.6 * left, ey - 0.62, d.attack === 'slam' ? CORAL : IVORY, 0.9)
    }
    if (!this.onView(y, own ? 5 : 3)) return
    if (own && this.after.free.foe(S, f, x, y)) {
      this.after.foe(S, f, x, y)
      if (!this.after.free.bar(S, f, x, y) && f.tag !== 'perch') this.bar(S, f, x, y)
      return
    }
    const g = S.near.find((n) => n.s.ord === f.ord)?.g.g ?? 1
    const float = FLOAT.has(f.kind)
    const k = f.mode === 'tell' ? f.t / wait : 0
    if (f.mode === 'tell') {
      // Aim previews use the same locked point as the release.
      if (d.attack === 'slam')
        this.warn(
          { x0: f.x - 2.5, x1: f.x + 2.5, y0: Math.min(f.sy, f.sy + g * 1.4), y1: Math.max(f.sy, f.sy + g * 1.4) },
          k,
          CORAL,
        )
      else if (d.attack === 'rush') {
        const reach = (15 * S.st.q.lunge * d.active) / 120
        const to = Math.max(f.x0, Math.min(f.x1, f.x + f.face * (reach + 0.7)))
        const x0 = Math.min(f.x, to),
          x1 = Math.max(f.x, to)
        if (this.o.contrast) {
          this.warn({ x0, x1, y0: Math.min(f.sy, f.sy + g * 1.3), y1: Math.max(f.sy, f.sy + g * 1.3) }, k, IVORY)
        } else {
          // A charge runs along the ground. Leave both silhouettes clear above it.
          const tint = this.swatch(IVORY)
          const foot = f.sy + g * 0.12
          this.kit('glow', (x0 + x1) / 2, foot, (x1 - x0) * 1.35, 0.85, { tint, add: 1, a: 0.45 + 0.5 * k })
          this.line(x0, foot, x1, foot, 0.08, tint, 0.95, 0.45)
          this.clip('wind', k * 7, lerp(f.x, to, k), foot + 0.3 * g, 2.2, { flipX: f.face < 0, tint, add: 0.55 }, 0.7)
        }
      } else if (d.attack === 'leap') {
        const tx = Math.max(f.x0 + 0.7, Math.min(f.x1 - 0.7, f.lx))
        this.warn(
          { x0: tx - 0.7, x1: tx + 0.7, y0: Math.min(f.sy, f.sy + g * 1.4), y1: Math.max(f.sy, f.sy + g * 1.4) },
          k,
          IVORY,
        )
      } else if (d.attack === 'dive') this.strip(f.x, f.y, f.lx, f.ly, 1.1, k, IVORY)
      else {
        const a = Math.atan2(f.ly - f.y, f.lx - f.x)
        for (const o of d.attack === 'fan' ? [-0.314, 0, 0.314] : [0])
          this.line(f.x, f.y, f.x + Math.cos(a + o) * 14, f.y + Math.sin(a + o) * 14, 0.08, IVORY, 0.35 + 0.5 * k, 0.8)
      }
    }
    if (who !== undefined && sentry(this, S, f, who, x, y, wait)) return this.bar(S, f, x, y + 2.56, true)
    const lift = float ? 0 : -g * ((f.kind === 'sentinel' ? 2.2 : 1.4) / 2)
    if (this.after.foe(S, f, x, y)) return this.bar(S, f, x, y)
    const recoil = this.o.calm || f.tag !== 'road' ? 0 : Math.max(0, f.hurtT / 10)
    const jit = recoil * Math.sign(f.vx) * 0.16
    const lean = recoil * Math.sign(f.vx) * (f.lofted ? 0.39 : 0.16)
    if (f.kind === 'fly') this.kit('hex', x, y, 1.9, 1.9, { tint: IVORY, a: 0.95 })
    const pose = foePose(f, this.C, this.clock)
    const scale = foeScale(f.kind)
    if (f.kind !== 'fly' && f.tag !== 'dummy' && S.R.af?.charm?.id !== f.id) {
      this.rig(
        f.kind,
        pose,
        x + jit,
        y + lift + 0.035 * g,
        f.face,
        g,
        {
          flash: 1,
          rot: lean,
          tint: f.mode === 'tell' ? 0xffcd8a : 0xff6647,
          a: this.o.contrast ? 1 : 0.86,
        },
        scale * 1.04,
      )
    }
    this.rig(
      f.kind,
      pose,
      x + jit,
      y + lift,
      f.face,
      g,
      {
        ...this.after.tone(S, f),
        rot: lean,
        flash: f.hurtT > 6 ? (this.o.calm ? 0.27 : 0.4 + this.o.flash * 0.006) : 0,
      },
      scale,
    )
    if (f.mode === 'tell') this.glyph(d.attack !== 'slam', x, this.foeTop(f, y, g) + g * 0.75, k)
    this.after.quiet.foe(S, f, x, y)
    this.bar(S, f, x, y)
  }
  private foeTop(f: Foe, y: number, g: number) {
    const h = (CELL[f.kind] ?? 2.3) * foeScale(f.kind)
    const room = f.kind === 'leech' ? 0.54 : 0
    return y + g * (FLOAT.has(f.kind) ? h * 0.46 : h * 0.82 - (f.kind === 'sentinel' ? 1.1 : 0.7) + room)
  }
  private bar(S: S, f: Foe, x: number, y: number, anchored = false) {
    if (f.kind === 'fly' || S.R.af?.charm?.id === f.id || !this.after.quiet.bar(S, f)) return
    const top = anchored ? y : this.foeTop(f, y, S.geo.g)
    this.fill(x - 0.97, top - 0.05, x + 0.97, top + 0.18, 0x100a15, 0.98)
    this.fill(x - 0.92, top, x - 0.92 + (1.84 * Math.max(0, f.hp)) / f.max, top + 0.13, CORAL, 1)
  }
  readonly flood = new Flood()
  /** Floor and strength of the river the courier stands in. */
  private wading: [number, number] | null = null
  private guardian(S: S, b: Boss, al: number) {
    const x = lerp(b.px, b.x, al)
    const y = lerp(b.py, b.y, al)
    if (b.mode === 'dead' && b.ord <= 46 && S.R.af?.ab?.sin?.road?.spine) {
      this.wading = null
      const t = Math.min(1, b.t / guardianFallTicks),
        floor = b.y - b.size / 2,
        drop = this.o.calm ? 0 : t * t
      if (t >= 1) return
      const cy = floor + (FLOAT.has(b.id) ? b.size / 2 : 0) - drop * 1.42
      const a = Math.min(1, (1 - t) * 3.5)
      if (!this.coil || !serpent(this, b, this.coil.tick, t))
        this.rig(b.id, bossPose(b, this.clock), x, cy, b.face, 1, {
          a,
          rot: drop * b.face * 0.44,
          flash: this.o.calm ? 0 : Math.max(0, 1 - t * 6) * 0.42,
          gray: t * 0.85,
        })
      const tone = b.id === 'treachery' ? 0xb7ebff : 0xffdb91
      const k = Math.max(0, (t - 0.25) / 0.75)
      if (!this.o.calm) {
        for (let j = 0; j < 11; j++) {
          const q = j * 2.4,
            r = k * (4 + (j % 4))
          this.line(
            x + Math.cos(q) * r * 0.25,
            y + Math.sin(q) * r * 0.25,
            x + Math.cos(q) * r,
            y + Math.sin(q) * r,
            0.11 * (1 - k),
            tone,
            Math.sin(k * Math.PI) * 0.85,
            0.72,
          )
        }
      }
      if (t > 0.28) fragments(this, x, y, 6.7, (t - 0.28) / 0.72, b.ord)
      if (!this.o.calm && t > 0.45) {
        const u = (t - 0.45) / 0.55
        this.kit('glow', x, y, 12 * u, 16 * u, { tint: tone, add: 0.85, a: Math.sin(u * Math.PI) * 0.92 })
        this.kit('ring', x, y, 13 * u, 9 * u, { tint: tone, add: 0.84, a: Math.sin(u * Math.PI) })
        for (let j = 0; j < 28; j++) {
          const theta = j * 2.4,
            r = u * (3 + (j % 6))
          const size = 0.19 + 0.09 * (j % 5)
          this.kit('dot', x + Math.cos(theta) * r, y + Math.sin(theta) * r + 3 * u * u, size, size * 3, {
            tint: tone,
            add: 0.85,
            rot: theta + u * 3,
            a: 1 - u,
          })
        }
      }
      return
    }
    if (this.after.boss(S, b, x, y)) return this.after.free.parts(S, b, x)
    const float = FLOAT.has(b.id)
    // Contact shadow. Only a real body casts one.
    if (b.y - b.size / 2 < b.by + 8) this.kit('glow', x, b.by + 0.06, b.size * 1.3, 0.5, { tint: 0, a: 0.6 })
    const a = b.mode === 'dead' ? Math.max(0, 1 - Math.max(0, b.t - 110) / 40) : 1
    const boat = b.id === 'limbo' || b.id === 'wrath'
    const feet = y - b.size / 2
    // The ferryman brings the river with him. It fills the arena, carries the boat and runs off when he falls.
    const lies = boat ? this.flood.steer(this, b.id, x, b.face, a) : null
    const bob = lies?.lift ?? 0
    const wet = !!lies && S.P.g > 0 && Math.abs(S.P.y - 0.8 - b.by) < 1.2
    if (lies) {
      this.flood.wade(lerp(S.P.px, S.P.x, al), wet)
      this.flood.draw(this, b.by, 0, a)
    }
    this.wading = wet ? [b.by, a] : null
    if (!this.after.free.boss(S, b, x, y + bob))
      this.rig(b.id, bossPose(b, this.clock), x, float ? y : feet + bob - (b.id === 'gluttony' ? 0.13 : 0), b.face, 1, {
        a,
        flash: b.hurtT > 4 ? 0.4 : 0,
        rot: lies?.tilt ?? 0,
      })
    if (lies) {
      this.flood.spray(this, x, b.by, b.face, a)
      this.flood.draw(this, b.by, 1, a)
    }
    if (b.mode === 'stagger') {
      this.kit('ring', x, y, 6, 6, { tint: CYAN, a: 0.5 + 0.3 * Math.sin(this.clock * 6) })
      if (b.id === 'nadir' && !b.shell) this.object('bellShell', x, y + b.size / 2 + 1, 1.7)
    }
    if (b.half < 13.9)
      for (const s of [-1, 1]) {
        const inner = s * b.half
        this.fill(Math.min(inner, s * 14.2), b.by - 2, Math.max(inner, s * 14.2), b.by + 18, 0x100e1b, 0.82)
        this.line(inner, b.by - 1, inner, b.by + 18, 0.14, AMBER, 0.95)
      }
    this.after.free.parts(S, b, x)
  }
  private tells(S: S, b: Boss) {
    if (this.after.tells(S, b)) return
    if (b.mode !== 'tell') return
    const a = this.C.attacks[b.key]!
    const k = b.t / Math.max(1, b.n)
    const tint = a.parry ? IVORY : CORAL
    const A = b.half
    for (const q of bodyMarks(b, b.key, S.st.q)) this.warn(q, k, tint)
    for (const q of plan(b, b.key, S.st.q, a.damage)) this.preview(q, b, A, k, tint)
    if (b.key === 'toll') {
      const r = 1.6 + (1 - k) * 12
      this.kit('ring', S.P.x, S.P.y, r, r, { tint: IVORY, a: 0.9 })
    } else if (b.key === 'mass') this.line(-A, b.by + 0.4, A, b.by + 0.4, 0.2, CORAL, 0.4 + k * 0.5, 0.8)
    else if (['brood', 'imps', 'choir', 'twins', 'wings'].includes(b.key)) {
      const [x, lift] = (
        { brood: [7, 0.8], imps: [8, 0.8], choir: [7, 5], twins: [8, 1], wings: [8, 7] } as Record<
          string,
          [number, number]
        >
      )[b.key]!
      for (const s of [-1, 1])
        if (x < A - 1) this.kit('ring', s * x, b.by + lift, 2.4, 2.4, { tint: CORAL, a: 0.4 + k * 0.5 })
    } else if (b.key === 'swap') this.kit('ring', -b.x, b.y, 3.4, 3.4, { tint: CYAN, a: 0.4 + k * 0.5 })
    const extent = (CELL[b.id] ?? 4.3) * (FLOAT.has(b.id) ? 0.43 : 0.81)
    const crest = b.y + extent - (FLOAT.has(b.id) ? 0 : b.size / 2)
    this.glyph(a.parry, b.x, Math.max(crest + 0.75, b.y + b.size / 2 + 1.5), k)
  }
  /** Path of a future projectile, from the same description the simulation releases. */
  private preview(q: ReturnType<typeof plan>[number], b: Boss, A: number, k: number, tint: number) {
    const life = (q.life ?? 60) / 120
    const vx = q.vx ?? 0
    const vy = q.vy ?? 0
    const w = q.w ?? 0.64
    const h = q.h ?? 0.64
    const m = q.move
    if (m?.k === 'arc') {
      this.warn({ x0: m.x1 - 1, x1: m.x1 + 1, y0: m.y1, y1: m.y1 + 0.6 }, k, tint)
      for (let i = 1; i < 12; i++) {
        const [x, y] = shotAt(q as Shot, (i / 12) * m.n)
        this.kit('dot', x, y, 0.2, 0.2, { tint, a: 0.6 })
      }
    } else if (m?.k === 'boom')
      this.warn({ x0: m.x0 - w / 2, x1: m.x1 + w / 2, y0: q.y - h / 2, y1: q.y + h / 2 }, k, tint)
    else if (m?.k === 'grow') this.warn({ x0: q.x - w / 2, x1: q.x + w / 2, y0: q.y, y1: q.y + m.h }, k, tint)
    else if (m?.k === 'path') {
      for (let i = 0; i + 1 < m.pts.length; i += 2) {
        const x = Math.max(m.x0, Math.min(m.x1, m.pts[i]! + m.dx))
        this.kit('dot', x, m.pts[i + 1]!, 0.26, 0.26, { tint: CYAN, a: 0.9 })
      }
      const x = Math.max(m.x0, Math.min(m.x1, m.pts[0]! + m.dx))
      this.kit('ring', x, m.pts[1]!, 1.3, 1.3, { tint: AMBER, a: 0.4 + k * 0.5 })
    } else if (q.form === 'line') {
      if (vx || vy) this.strip(q.x, q.y, q.x + vx * life, q.y + vy * life, w, k, tint)
      else this.strip(q.x, q.y, q.x2!, q.y2!, w, k, tint)
    } else if (q.form === 'box') {
      const x0 = Math.min(q.x, q.x + vx * life) - w / 2
      const x1 = Math.max(q.x, q.x + vx * life) + w / 2
      const y0 = Math.min(q.y, q.y + vy * life) - h / 2
      const y1 = Math.max(q.y, q.y + vy * life) + h / 2
      this.warn(
        { x0: Math.max(-A, x0), x1: Math.min(A, x1), y0: Math.max(b.by, y0), y1: Math.min(b.by + 16, y1) },
        k,
        tint,
      )
    } else {
      // Fly until the first wall, the floor or the ceiling.
      const tx = vx ? ((vx > 0 ? A : -A) - q.x) / vx : Infinity
      const ty = vy ? ((vy > 0 ? b.by + 17 : b.by) - q.y) / vy : Infinity
      const t = Math.min(life, tx, ty)
      if (t > 0) this.strip(q.x, q.y, q.x + vx * t, q.y + vy * t, w * 0.8, k, tint)
    }
  }

  private shot(q: Shot, al: number, b: Boss | null) {
    if (q.spent) return
    const x = lerp(q.px, q.x, al)
    const y = lerp(q.py, q.y, al)
    if (!this.onView(y, 4)) return
    if (this.after.free.shot(q, x, y)) return
    if (q.wait > 0) {
      if (q.art === 'dart' || q.art === 'bile') this.kit('ring', x, y, 0.9, 0.9, { tint: CORAL, a: 0.6 })
      return
    }
    const t = this.o.calm ? 0 : this.clock
    const spin = Math.atan2(q.vy, q.vx)
    switch (q.art) {
      case 'feather':
        return this.object('feather', x, y, 1.25, { rot: spin - Math.PI / 4 })
      case 'page':
      case 'flame':
      case 'ember':
        this.kit('glow', x, y, 1.8, 1.8, { tint: q.art === 'ember' ? 0xff9a60 : 0xc99cff, a: 0.6, add: 1 })
        return this.object('flame', x, y, 1.1, { rot: t * 4, tint: q.art === 'ember' ? 0xffc890 : 0xffffff })
      case 'coin':
        return this.object('coin', x, y, 0.95, { rot: t * 7 })
      case 'dart':
        return this.object('dart', x, y, 1.35, { rot: spin - Math.PI / 2 })
      case 'bile':
        return this.object('bile', x, y, 1.2)
      case 'puddle':
        this.warn({ x0: x - q.w / 2, x1: x + q.w / 2, y0: y - q.h / 2, y1: y + q.h / 2 }, 1, 0xc8e69a, true)
        return this.object('bile', x, y, 1.1, { a: Math.min(1, (q.life - q.t) / 20) })
      case 'spear':
        if (q.form === 'line') {
          this.line(q.x, q.y, q.x2, q.y2, 0.3, CORAL, 0.5, 0, 1)
          return this.object('spear', (q.x + q.x2) / 2, (q.y + q.y2) / 2, 2.8, { rot: spin - Math.PI / 4 })
        }
        return this.object('spear', x, y, 2.8, { rot: -Math.PI * 0.75 })
      case 'rime':
        return this.clip('ice', q.t / 4, x, y, 1.6, {}, Math.max(0.2, q.h * 1.15))
      case 'crescent':
        this.kit('glow', x, y, 2.6, 2.6, { tint: 0xc5a5ff, a: 0.5, add: 1 })
        return this.object('crescent', x, y, 1.8, { rot: (q.t <= 72 ? -1 : 1) * t * 12 })
      case 'swarm':
        for (let i = 0; i < 4; i++) this.object('swarm', x - 1.5 + i, y + Math.sin(t * 9 + i * 2) * 0.12, 1.5)
        return this.warn(
          { x0: Math.max(-14, x - q.w / 2), x1: Math.min(14, x + q.w / 2), y0: y - q.h / 2, y1: y + q.h / 2 },
          1,
          CORAL,
          true,
        )
      case 'claw':
      case 'harvest':
        this.warn({ x0: x - q.w / 2, x1: x + q.w / 2, y0: y - q.h / 2, y1: y + q.h / 2 }, 1, IVORY, true)
        return this.clip(q.art === 'claw' ? 'cleaver' : 'eclipse', 3, x, y, 3.4, { flipX: q.vx < 0 })
      case 'bite':
        this.warn({ x0: x - q.w / 2, x1: x + q.w / 2, y0: y - q.h / 2, y1: y + q.h / 2 }, 1, IVORY, true)
        return this.clip('hit', q.t / 3, x, y, 3.4)
      case 'rib':
        this.warn({ x0: x - q.w / 2, x1: x + q.w / 2, y0: y - q.h / 2, y1: y + q.h / 2 }, 1, CORAL, true)
        for (let i = 0; i < 4; i++) this.cell('materials', 'rib', x, y - 6 + i * 4, 4)
        return
      case 'beam': {
        this.line(q.x, q.y, q.x2, q.y2, q.w * 2, 0xffb060, 0.3, 0, 1)
        this.line(q.x, q.y, q.x2, q.y2, q.w, 0xff9a50, 0.95)
        return this.line(q.x, q.y, q.x2, q.y2, q.w * 0.35, 0xffffff, 0.95)
      }
      case 'ghost':
        this.kit('ring', x, y, q.w * 1.2, q.w * 1.2, { tint: AMBER, a: 1 })
        return this.rig('courier', { clip: 'fall', t: 0 }, x, y - 0.8, 1, 1, { tint: AMBER, a: 0.8, gray: 1 })
      case 'wave':
        this.warn({ x0: x - q.w / 2, x1: x + q.w / 2, y0: y - q.h / 2, y1: y + q.h / 2 }, 1, CORAL, true)
        return this.clip(b?.id === 'treachery' ? 'ice' : 'collapse', q.t / 4, x, y + 0.4, 1.7, { flipX: q.vx < 0 })
      case 'slam':
        this.warn({ x0: x - q.w / 2, x1: x + q.w / 2, y0: y - q.h / 2, y1: y + q.h / 2 }, 1, CORAL, true)
        return this.clip('collapse', q.t / 3, x, y, 3.6)
      default:
        return this.clip('orb', t * 12, x, y, Math.max(q.w, 0.8) * 1.6)
    }
  }

  private shade(S: S) {
    const h = S.R.shade
    if (!h || h.gone || Math.abs(h.ord - S.R.ord) > 1) return
    const [x, y] = shadePos(h)
    if (!this.onView(y, 3)) return
    const cut = h.cuts.find((c) => h.t >= c - 36 && h.t < c + 8)
    this.kit('glow', x, y, 4, 4, { tint: CYAN, a: 0.35, add: 1 })
    if (cut !== undefined && h.t < cut) {
      const k = 1 - (cut - h.t) / 36
      this.kit('ring', x, y, 3, 3, { tint: IVORY, a: 0.5 + k * 0.5 })
      this.glyph(true, x, y + h.g * 1.8, k)
    }
    const pose: Pose =
      cut !== undefined
        ? { clip: 'scythe.open', k: Math.max(0, (h.t - cut + 36) / 44) }
        : { clip: 'idle', t: this.clock * 60 }
    for (const d of [0.07, -0.07])
      this.rig('courier', pose, x + d, y - h.g * 0.8, S.P.x < x ? -1 : 1, h.g, { tint: CYAN, a: 0.5, gray: 1, add: 1 })
    this.rig('courier', pose, x, y - h.g * 0.8, S.P.x < x ? -1 : 1, h.g, { tint: 0x9ff5f0, a: 0.65, gray: 0.8 })
    // A broken thread replaces the scarf.
    paintedPart(this, 'cloth0', x - 0.6, y + h.g * 0.8, 0.24, 1.38, { rot: 1.22 * h.g, tint: CYAN, a: 0.86 })
  }

  private courier(S: S, al: number) {
    const { P, R } = S
    const x = lerp(P.px, P.x, al)
    const y = lerp(P.py, P.y, al) - this.abyss.sink(S)
    const calm = this.o.calm
    const pose = courierPose(R, this.C, R.over === 'dead' ? this.clock - this.deadAt : this.clock)
    const feet = y - P.g * 0.8
    const road = R.af?.ab?.sin?.road
    if (
      road?.spine &&
      road.beaten.includes(8) &&
      !(R.boss?.id === 'treachery' && R.boss.mode === 'dead' && R.boss.t < guardianFallTicks)
    ) {
      // After the ice breaks the inactive traveller walks half a step behind.
      const bx = x - 1.32 * P.face,
        idle = P.sup !== null && Math.abs(P.vx) < 0.5
      const follow = { clip: idle ? 'idle' : P.sup === null ? 'fall' : 'run', t: this.clock * 120 }
      this.b.scaled(bx, feet, COURIER_SCALE, () => {
        const look = { a: 0.83 }
        if (S.G.af?.ab?.atlas?.ledger?.hero === 'ember') this.rig('courier', follow, bx, feet, P.face, P.g, look)
        else ember(this.b, this.assets.get(EMBER), S, follow, bx, feet, P.face, P.g, look, calm, true)
      })
    } else if (R.af?.side === 'rd.verse.7') {
      const by = R.af.ab?.sin?.road?.live
      if (by && by.id === 'verse.7') {
        const floor = stageOf('verse.7')!.by! + 12
        this.b.scaled(0, floor, COURIER_SCALE, () => {
          const idle = { clip: 'idle', t: this.clock * 120 }
          if (S.G.af?.ab?.atlas?.ledger?.hero === 'ember') this.rig('courier', idle, 0, floor, x < 0 ? -1 : 1, 1, {})
          else ember(this.b, this.assets.get(EMBER), S, idle, 0, floor, x < 0 ? -1 : 1, 1, {}, calm, true)
        })
      }
    }
    const own = this.after
    const dye = own.free.dye(S.G)
    if (!own.ground(S, x, feet) && P.sup !== null)
      this.kit('glow', x, feet - P.g * 0.02, 1.5, 0.3, { tint: 0, a: 0.55 })
    // The expansion draws the body when the present weapon, form or action has its own artwork.
    let emberHand: ReturnType<typeof ember>
    const body = (p: Pose, bx: number, dir: number, q: Look, main = false, g = P.g, base = feet) =>
      this.b.scaled(bx, base, COURIER_SCALE, () => {
        const o = dye ? { ...q, dye } : q
        if (S.G.af?.ab?.atlas?.ledger?.hero === 'ember' && R.af?.ab?.sin?.road) {
          if (main) own.free.last = null
          const hand = ember(this.b, this.assets.get(EMBER), S, p, bx, base, dir, g, o, calm, main)
          if (main) emberHand = hand
          return
        }
        if (own.body(S, p, bx, base, dir, g, o, main)) return
        const scarf = main ? this.scarf(p, bx, feet, dir, g) : null
        if (main) own.over(S, false, bx, feet, dir, g, scarf)
        this.rig('courier', p, bx, feet, dir, g, o)
        if (main) own.over(S, true, bx, feet, dir, g, scarf)
      })
    if (P.hook && !P.hook.whip) {
      // Slack hangs in a bow. A rope that has just gone taut swings once and is still after a fifth of a second.
      const slack = own.quiet.w ? Math.max(0, P.hook.r - Math.hypot(P.hook.x - x, P.hook.y - y)) : 0
      const hum =
        own.quiet.w && P.hook.t < 24 && !this.o.calm ? 0.16 * Math.sin(P.hook.t * 0.8) * (1 - P.hook.t / 24) : 0
      this.cable(
        x + P.face * 0.34 * COURIER_SCALE,
        feet + P.g * 1.52 * COURIER_SCALE,
        P.hook.x,
        P.hook.y,
        Math.min(0.8, slack / 2) * P.g,
        hum,
      )
    }
    for (const d of R.decoys)
      this.b.scaled(d.x, d.y - P.g * 0.8, COURIER_SCALE, () =>
        this.rig('courier', { clip: 'dash', k: 0.5 }, d.x, d.y - P.g * 0.8, P.face, P.g, {
          tint: CYAN,
          a: Math.min(0.5, d.t / 120),
          gray: 1,
        }),
      )
    if (P.dash && !calm)
      for (let i = 1; i <= 3; i++)
        body(
          pose,
          x - P.dash.dir * i * 0.55,
          P.face,
          {
            tint: 0xffb8a0,
            a: 0.35 - i * 0.07,
            add: 0.5,
          },
          false,
          P.g,
          feet - (P.dash.dy ?? 0) * i * 0.55,
        )
    const safe = P.inv > 0 && !P.dash && !P.sup2 && R.over !== 'dead'
    const a = safe ? (calm ? 0.85 : 0.78 + 0.22 * Math.abs(Math.sin(this.clock * 16))) : 1
    const face = pose.clip === 'wallSlide' ? (x < 0 ? -1 : 1) : (P.atk?.face ?? P.sup2?.face ?? P.face)
    if (P.charge > 0 || P.charged > 0)
      this.kit('glow', x, y, 2.6, 2.6, { tint: AMBER, a: P.charged > 0 ? 0.6 : Math.min(0.4, P.charge / 60), add: 1 })
    if (R.aegis > 0) this.kit('ring', x, y, 2.5, 2.5, { tint: CYAN, a: 0.6 })
    own.mirror(S, () => body(pose, x, face, { a: 0.3 }, false, P.g < 0 ? 1 : -1))
    // Light of a blow lies behind the figure, so the painted pose always stays readable.
    if (P.atk && !P.atk.lash) {
      const m = this.C.moves[P.atk.key]!
      const t = P.atk.t - m.windup
      const len = m.active + 6
      if (t >= 0 && t < len) {
        const q = strikeBox(S, m)
        const kick = recoil(S, calm)
        const cx = (q.x0 + q.x1) / 2 + (x - P.x) - P.atk.ax * kick * 0.48
        const cy = (q.y0 + q.y1) / 2 + (y - P.y) + (P.atk.ay ? -P.atk.ay * kick * 0.44 : P.g * (0.5 + kick * 0.35))
        const size = Math.max(q.x1 - q.x0, q.y1 - q.y0) * (1.07 - kick * 0.1)
        const rot = P.atk.ay ? (P.atk.ay * Math.PI) / 2 : P.atk.ax * P.g * kick * 0.36
        const back = !P.atk.ay && P.atk.ax < 0
        if (!own.arc(S, P.atk.key, t / len, cx, cy, size, rot, back ? -1 : 1))
          this.clip(R.weapon, (t / len) * 7.9, cx, cy, size, { rot, flipX: back, a: 0.95, add: 0.25 })
      }
    }
    // A narrow lit edge on the silhouette opposite the scarf.
    const edge = this.o.contrast ? 0.055 : 0.035
    body(pose, x + face * edge, face, { a: a * (this.o.contrast ? 0.9 : 0.52), flash: 1 })
    body(pose, x, face, { a, tint: this.abyss.stain(S) }, true)
    if (P.atk?.lash || P.hook?.whip)
      drawWhip(this.b, own.packs.get('ub.old3'), S, x, y, recoil(S, calm), calm, emberHand)
    // A brief painted impact frame on top of both silhouettes, even when optional particles are off.
    const hit = P.atk?.impact
    if (hit && P.atk) {
      const age = P.atk.t - hit.at - 1
      if (age < 8) {
        const strength = (1 - age / 8) * (calm ? 0.65 : 1)
        this.clip(hit.guard ? 'parry' : 'hit', 2 + age / 2, hit.x, hit.y, 1.95 + 0.9 * hit.weight, {
          a: strength,
          flipX: face < 0,
          rot: P.atk.ay * 1.57,
          add: 0.45,
          tint: hit.guard ? 0xbceaff : 0xffe1b3,
        })
      }
    }
    if (P.parryT > 0 && P.atk && !hit) this.kit('ring', x, y, 2.2, 2.2, { tint: IVORY, a: 0.9 })
    if (P.glide > 0 && !calm && R.act % 3 === 0 && Math.random() < 0.4)
      this.fx.spawn('wind', x + (Math.random() - 0.5) * 2, y + 1, {
        size: 1.6,
        rot: Math.PI / 2,
        a: 0.35,
        vy: P.g * 3,
        minor: true,
      })
    own.extras(S, x, y)
  }
  /** Neck of the original drawing, where scarf and form overlays are fastened. */
  scarf(pose: Pose, x: number, feet: number, face: number, g: number, scale = 1): [number, number] | null {
    const s = this.assets.sheet('actors/courier/rig.json')
    const c = s?.clips[pose.clip] ?? s?.clips.idle
    const f = c && s!.frames[c.frames[frameOf(c, pose)]!]
    const at = f?.sockets?.scarf
    const size = CELL.courier! * scale
    return at ? [x + (at[0] - f.pivot[0]) * size * face, feet - (at[1] - f.pivot[1]) * size * g] : null
  }
  cable(ax: number, ay: number, bx: number, by: number, sag = 0, hum = 0) {
    if (Math.abs(sag) > 0.02 || Math.abs(hum) > 0.01) {
      const l = Math.hypot(bx - ax, by - ay) || 1
      const at = (k: number) => {
        const b = 4 * k * (1 - k)
        return [
          ax + (bx - ax) * k - ((by - ay) / l) * hum * b,
          ay + (by - ay) * k + ((bx - ax) / l) * hum * b - sag * b,
        ] as const
      }
      for (let i = 0; i < 6; i++) this.cable(...at(i / 6), ...at((i + 1) / 6))
      return
    }
    const f = this.assets.sheet('art/shared/materials.json')?.frames.rope
    const tex = this.assets.get('art/shared/materials-0.webp')
    const l = Math.hypot(bx - ax, by - ay)
    if (!f || !tex || l < 0.05) return
    const rot = Math.atan2(by - ay, bx - ax) - Math.PI / 2
    const n = Math.ceil(l / 3)
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n
      this.b.quad(tex, f.rect[0] + 206, f.rect[1], 100, 512, ax + (bx - ax) * k, ay + (by - ay) * k, 0.45, l / n, {
        rot,
      })
    }
  }

  /** With no footing in sight, a thread hangs above the nearest one and a chevron points to it. */
  private thread(S: S) {
    const { P, R } = S
    if (P.sup !== null || R.over || R.boss) return
    const foot = this.y - this.vh / 2
    let best: { x: number; y: number } | null = null
    for (const p of S.sups) {
      if (p.y > P.y) continue
      if (p.y > foot + 0.5) return
      const x = Math.max(p.x0 + 0.8, Math.min(p.x1 - 0.8, P.x))
      if (!best || p.y > best.y + 0.01 || (Math.abs(p.y - best.y) < 0.01 && Math.abs(x - P.x) < Math.abs(best.x - P.x)))
        best = { x, y: p.y }
    }
    if (!best || P.g < 0) return
    this.line(best.x, foot, best.x, foot + 4.5, 0.045, 0xd9484f, 0.55, 0.45)
    this.kit('arrow', best.x, foot + 1.1, 0.95, 0.75, { tint: IVORY, a: 0.85 })
  }
  private rubble(world: string) {
    const s = this.assets.scene(world)
    const t = s && this.assets.get(`art/${s.world}/${s.trim.file}`)
    if (!t || !s) return
    for (const c of this.debris.chips) {
      const p = c.body.translation()
      const r = s.trim.caps[c.tile]!
      this.b.quad(t, r[0] + 180, r[1] + 80, 64, 64, p.x, p.y, c.size, c.size, {
        rot: c.body.rotation(),
        a: Math.min(1, c.life * 2),
      })
    }
  }
  private motes(world: string, cy: number) {
    if (this.after.motes(world, cy, this.x)) return
    const m = MOTE[BORROW[world]?.kit ?? world]
    if (!m || this.o.calm) return
    const n =
      { high: 160, medium: 80, low: 32 }[this.o.quality] * 0.45 * (this.o.particles / 100) * (this.far < 0.5 ? 0.5 : 1)
    const { vw, vh } = this
    for (let i = 0; i < n; i++) {
      const depth = 0.4 + hash(i) * 0.7
      const h = vh + 4
      const y =
        ((((hash(i + 0.5) * h + m[2] * this.clock * (0.6 + depth) - cy * (1 - depth) * 0.5) % h) + h) % h) - h / 2
      const x =
        ((((hash(i + 0.25) * vw + Math.sin(this.clock * 0.6 + i) * 1.4 + this.clock * 0.35) % vw) + vw) % vw) - vw / 2
      this.clip(m[0], this.clock * 5 + i, x, cy + y, 0.55 * depth, { tint: m[1], a: 0.5 * depth })
    }
  }

  private debug(S: S) {
    const { P, R } = S
    const box = (q: Box, c: number) => {
      this.fill(q.x0, q.y0, q.x1, q.y1, c, 0.2)
      this.line(q.x0, q.y0, q.x1, q.y0, 0.04, c, 1)
      this.line(q.x0, q.y1, q.x1, q.y1, 0.04, c, 1)
    }
    const h = P.small ? 1 : 1.6
    const feet = P.y - P.g * 0.8
    box(
      { x0: P.x - 0.4, x1: P.x + 0.4, y0: Math.min(feet, feet + P.g * h), y1: Math.max(feet, feet + P.g * h) },
      0x66ff88,
    )
    for (const p of S.sups) this.line(p.x0, p.y, p.x1, p.y, 0.06, 0x66ff88, 1)
    for (const f of R.foes) box({ x0: f.x - 0.7, x1: f.x + 0.7, y0: f.y - 0.7, y1: f.y + 0.7 }, 0xff5555)
    if (R.boss)
      box(
        {
          x0: R.boss.x - R.boss.size / 2,
          x1: R.boss.x + R.boss.size / 2,
          y0: R.boss.y - R.boss.size / 2,
          y1: R.boss.y + R.boss.size / 2,
        },
        0xff5555,
      )
    for (const q of R.shots)
      if (q.wait <= 0 && q.form !== 'line')
        box({ x0: q.x - q.w / 2, x1: q.x + q.w / 2, y0: q.y - q.h / 2, y1: q.y + q.h / 2 }, 0xffaa33)
    if (P.atk) box(strikeBox(S, this.C.moves[P.atk.key]!), 0x55aaff)
  }

  /** Full-frame painting with timed layers, for the title and story beats. */
  painting(name: string, tick: number, dt: number, dim = 0) {
    if (this.lost) return
    this.clock += dt
    this.x = this.y = 0
    this.frame(1)
    const s = this.assets.sheet(`art/shared/${name}.json`) as (Sheet & { timeline: Story }) | undefined
    this.cam.position.set(0, 0, 0)
    this.cam.updateMatrixWorld()
    this.b.begin()
    this.fill(-this.vw, -this.vh, this.vw, this.vh, 0x0e1b29, 1)
    if (s)
      for (const l of s.timeline.layers) {
        const [t0, t1] = l.ticks
        const k = Math.max(0, Math.min(1, (tick - t0) / Math.max(1, t1 - t0)))
        if (tick < t0 || (tick > t1 && l.opacity[1] === 0)) continue
        const a = lerp(l.opacity[0], l.opacity[1], k)
        if (l.atlas) {
          const size = this.vh * (l.size ?? 0.3)
          this.cell(l.atlas, l.frame, ((l.anchor?.[0] ?? 0.5) - 0.5) * 32, (0.5 - (l.anchor?.[1] ?? 0.5)) * 18, size, {
            a,
          })
        } else {
          // Story layers can cut to a second full painting. Keep the first underneath until the next is ready.
          const page = s.pages[s.frames[l.frame]?.page ?? 0]
          if (!page) continue
          const t = this.assets.get(`art/shared/${page}`)
          if (!t) continue
          const zoom = this.o.calm ? 1.02 : 1.02 + 0.03 * Math.sin(this.clock * 0.08)
          const w = Math.max(this.vw, (this.vh * 16) / 9) * zoom
          this.b.quad(t, 0, 0, t.w, t.h, 0, 0, w, (w * 9) / 16, { a })
        }
      }
    if (name === 'title') this.motes('surface', 0)
    this.upload(4)
    if (dim) this.fill(-this.vw, -this.vh, this.vw, this.vh, 0x0e1b29, dim)
    this.b.end()
    this.gl.render(this.scene, this.cam)
  }
  /** The title above the village. Every sign of progress has its own place. Returns false until its painting is here. */
  facade(on: readonly boolean[], dt: number): boolean {
    if (this.lost) return true
    const ready = this.after.quiet.scenes.facade(on, dt, true)
    if (!ready) return false
    this.clock += dt
    this.x = this.y = 0
    this.frame(1)
    this.cam.position.set(0, 0, 0)
    this.cam.updateMatrixWorld()
    this.b.begin()
    this.fill(-this.vw, -this.vh, this.vw, this.vh, 0x0e1b29, 1)
    this.after.quiet.scenes.facade(on, dt, false)
    this.upload(4)
    this.b.end()
    this.gl.render(this.scene, this.cam)
    return true
  }
  /** Screen position from 0 to 1 of a world point, for prompts. */
  project(x: number, y: number): [number, number] {
    return [0.5 + (x - this.x) / this.vw, 0.5 - (y - this.y) / this.vh]
  }
}
export interface Story { hz: number; duration: number; loop: boolean; layers: { atlas?: string; frame: string; ticks: [number, number]; opacity: [number, number]; anchor?: [number, number]; size?: number }[]; events: [string, number][] } // prettier-ignore

function frameOf(c: { frames: string[]; fps: number; loop: boolean; exposures?: number[] }, p: Pose): number {
  const n = c.frames.length
  if (c.exposures && p.t !== undefined) {
    let i = 0
    while (i + 1 < n && p.t >= c.exposures[i + 1]!) i++
    return i
  }
  if (p.k !== undefined) return Math.max(0, Math.min(n - 1, Math.floor(p.k * n)))
  const i = Math.floor(((p.t ?? 0) * c.fps) / 120)
  return c.loop || p.t !== undefined ? ((i % n) + n) % n : Math.min(n - 1, i)
}
