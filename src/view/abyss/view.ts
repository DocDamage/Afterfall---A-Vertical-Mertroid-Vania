/* Painted cast */
import { sideId } from '../../afterfall/pocket.ts'
import { SIDE } from '../../afterfall/state.ts'
import { kit, type Row, type World } from '../../abyss/kit.ts'
import { anchors, chapel } from '../../abyss/hooks.ts'
import { RELIC_X } from '../../abyss/rooms.ts'
import { depthOf, holds, pose } from '../../abyss/rows.ts'
import { after, circleAt, circleOrd, endOf, isShaft, on, shaftRun, starts, STEP } from '../../abyss/state.ts'
import type { Dive } from '../../abyss/types.ts'
import type { S } from '../../sim/kit.ts'
import type { GameEvent, GameState } from '../../sim/types.ts'
import { put } from '../hero.ts'
import type { View } from '../scene.ts'
import { filesOf, Sheets } from './art.ts'
import { painters, type Art, type Look } from './kit.ts'
import { colorOf, glow, line, Painter } from './paint.ts'
import { Pen } from './pen.ts'

const { Descent, Journey } = kit
const CIRCLES: readonly string[] = Descent.worlds.map((w) => w[0]!)
const { Spectacle, Theatre, Viscera, Pools, Spirits } = painters
const AMBER = 0xffcf7d
const CORAL = 0xff7866
const CYAN = 0x55dfd7
const IVORY = 0xfff1cf
const hex = (s: string) => parseInt(s.slice(1), 16)
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
/** Light of the six zones of a circle, at the top and at the bottom of the picture. */
const HAZE: readonly [string, string][] = [
  ['#ffd18e20', '#00182430'], ['#76284a55', '#38154845'], ['#13465260', '#1b52375a'],
  ['#27091c90', '#140f2870'], ['#66031875', '#b3301b45'], ['#040718aa', '#17263e55'],
] // prettier-ignore
/** Colour that a pool leaves on the coat. */
const STAIN: Record<string, number> = { blood: 0xff9a9a, slime: 0xd3f29a, mud: 0xd9b48e }

/**
 * Pictures of the shaft. The kit paints its scenes, substances and spirits through one pen, and this class says when,
 * where and how much. Like the other renderers it only reads the simulation.
 */
export class AbyssView {
  private readonly v: View
  private readonly pen = new Pen()
  private readonly sheets: Sheets
  private readonly paint: Painter
  private readonly art: Art
  /** This descent takes the shaft. */
  live = false
  private a: Dive | null = null
  private s: Look | null = null
  /** Height of the feet between two ticks. */
  private feet = 0
  /** Seconds of ambient motion. They stand still when the player asked for less movement. */
  private t = 0
  constructor(v: View) {
    this.v = v
    this.sheets = new Sheets(v.assets)
    this.paint = new Painter(this.sheets)
    this.art = {
      images: this.sheets.images,
      tile: this.sheets.tile,
      glow,
      line,
      // Words are written by the interface, in the language and with the controls of the player.
      text: () => {},
      beast: this.paint.beast,
      wild: this.paint.wild,
      ledge: this.paint.ledge,
      px: (x) => 720 + 42 * x,
      screen: (y) => 390 + (y - (this.s?.y ?? 0)) * 42,
    }
    // Doubles of the courier wear what the courier wears.
    Viscera.courier = (c) => this.double(c)
  }
  reset() {
    this.pen.drop()
  }
  /** Reads which descent this is, before anybody asks for files. */
  tell(G: GameState) {
    this.live = shaftRun(G.run)
  }
  files(look: string): string[] {
    const c = CIRCLES.indexOf(look)
    return this.live && c >= 0 ? filesOf(c) : []
  }
  /** The place whose artwork comes next. */
  next(ord: number): number {
    return this.live ? after(ord) : ord + 1
  }
  /** The guardian below, asked for from four stretches above. A free fall passes one of them in about a second. */
  below(ord: number): number[] {
    if (!this.live || !isShaft(ord)) return []
    for (let i = 0, o = ord; i < 4; i++) if (!isShaft((o = after(o)))) return [o]
    return []
  }
  /** Creatures that a stretch can send at any moment. */
  cast(ord: number): string[] {
    return this.live && isShaft(ord) ? Array.from({ length: 6 }, (_, j) => `ub${circleOrd(ord) * 6 + j}`) : []
  }
  /** The whole height of a circle, so its sky moves evenly from the first row to the last. */
  span(ord: number): [number, number] | null {
    if (!isShaft(ord)) return null
    const c = circleOrd(ord)
    return [-STEP * starts[c]!, -STEP * endOf(c)]
  }

  // Once per frame

  private al = 1
  frame(S: S, al: number) {
    this.al = al
    const w = on(S)
    this.a = w?.a ?? null
    this.s = null
    this.pen.dim = 1
    if (!w) return
    const { P } = S
    const calm = this.v.o.calm
    const s = w.a.s
    const y = lerp(P.py, P.y, al)
    this.feet = -depthOf(y)
    const tick = Math.max(0, s.tick - 1 + al)
    this.s = {
      ...s, tick, x: lerp(P.px, P.x, al), y: depthOf(y), vx: P.vx, face: P.face, foes: [], secret: false, noGhosts: calm,
      on: isShaft(S.R.ord) ? s.on : null,
    } as Look // prettier-ignore
    this.t = calm ? 0 : tick / 120
  }
  private get inside() {
    return !!this.s
  }
  /** The courier walks a plane in front of or behind the main one. */
  private get depth() {
    return this.s ? Journey.scale(this.s as World) : 1
  }
  private view(k = 1): [number, number, number, number] {
    const { x, y, vw, vh } = this.v
    const w = vw / 2 / k + 1
    const h = vh / 2 / k + 1
    return [x - w, y - h, x + w, y + h]
  }
  /** The picture of the kit laid over the whole screen. */
  private flat() {
    const { v, pen } = this
    pen.begin(v.b, this.view())
    pen.aim(720, 405, v.x, v.y, Math.max(v.vw / 1440, v.vh / 810))
    return pen
  }
  /** The picture of the kit laid over the world, one pixel of it for a forty-second of a metre. */
  private world() {
    const { v, pen } = this
    pen.begin(v.b, this.view(Math.min(1, this.depth)))
    pen.aim(720, 390, 0, this.feet, 1 / 42)
    return pen
  }
  /** Everything that stands on the plane of the courier moves back with it. */
  lens(on: boolean) {
    const k = this.depth
    this.v.b.lens = on && k !== 1 ? [k, 0, 0, k, 0, (1 - k) * this.feet] : null
  }
  private circle(S: S): number {
    const { ord } = S.R
    if (isShaft(ord)) return circleOrd(ord)
    if (chapel(S)) return Number(sideId(S).split('.')[2])
    if (ord > 0 && ord < 46) return Math.floor((ord - 1) / 5)
    return ord >= SIDE ? CIRCLES.indexOf(S.geo.room.world) : -1
  }

  // Behind the walls

  /** Scenes, spirits and giants of the circle. */
  far(S: S, k: number) {
    const { s, a, v } = this
    if (!s || !a) return
    const c = this.flat()
    c.dim = k
    if (chapel(S)) return this.nave(S, c, a)
    if (!isShaft(S.R.ord)) return
    const calm = v.o.calm
    const n = Math.max(0, Math.min(5999, Math.floor(s.y / STEP)))
    const i = circleOrd(S.R.ord)
    const { zone } = Descent.rowAt(n).region
    const event = Journey.epic(n)
    const near = Math.abs(event.offset) <= 10
    const lane = Journey.lane(s)
    const haze = c.createLinearGradient(0, 0, 0, 810)
    haze.addColorStop(0, HAZE[zone]![0])
    haze.addColorStop(1, HAZE[zone]![1])
    c.fillStyle = haze
    c.fillRect(-400, -300, 2240, 1410)
    c.fillStyle = v.o.contrast ? '#05091c9c' : '#05091c60'
    c.fillRect(-400, -300, 2240, 1410)
    const garden = Descent.rowAt(n).feature === 'garden'
    const ghost = Spirits.sample(s)
    if (!garden && !near && !lane) {
      this.giant(c, i, zone, s)
      if (!calm) this.procession(c, i, n)
    }
    if (!near) Spirits.draw(c, ghost, this.art, 0)
    if (!calm) {
      const many = Math.round(85 * (v.o.particles / 100))
      for (let j = 0; j < many; j++) {
        const f = (j * 137 + this.t * (40 + i * 6) + s.y * 18) % 930
        c.glow((j * 179 + 80 * Math.sin(this.t + j) + 1440) % 1440, i % 2 ? 900 - f : f - 50, 2 + (j % 6), colorOf(i))
      }
    }
    // The long approach with its thousand wings is pure motion. The scene itself also shows its dangers, so it stays.
    if (!calm || near || lane) Spectacle.background(c, s, n, this.art)
    if (near) Spirits.draw(c, ghost, this.art, 0)
    Spirits.draw(c, ghost, this.art, 1)
    if (v.o.contrast && (near || lane)) {
      c.fillStyle = '#05091c70'
      c.fillRect(-400, -300, 2240, 1410)
    }
  }
  private giant(c: Pen, i: number, zone: number, s: Look) {
    const grand = Descent.rowAt(s.gate).grand && s.gate * STEP - s.y < 7
    const { t } = this
    c.save()
    c.translate(720 + Math.sin(t * 0.36 + i) * (grand ? 125 : 420), 245 + 65 * Math.sin(t * 0.76 + s.y * 0.05))
    const k = grand ? 2.3 : 1.12
    c.scale(k, k)
    c.globalAlpha = grand ? 0.8 : 0.5
    if (grand || zone === 4) this.paint.summon(c, i, t * 1.7)
    else if (zone % 2) this.paint.wild(c, i, t * 1.7)
    else this.paint.beast(c, i, t * 1.7)
    c.restore()
  }
  /** Processions seen through the shaft. Each circle has its own material and trajectory. */
  private procession(c: Pen, i: number, n: number) {
    const { t } = this
    const event = (t + Math.floor(n / 100) * 3) % 18
    if (event >= 8) return
    c.save()
    for (let j = 0; j < 10; j++) {
      const f = event / 8 - j * 0.025
      c.save()
      c.globalAlpha = 0.45
      c.translate(150 + j * 132 + Math.sin(f * 7 + j) * 80, (i === 5 || i === 6 ? f : 1 - f) * 1300 - 300)
      c.rotate(Math.sin(j + t) * 0.5)
      if (i === 1 || i === 7 || i === 8) {
        c.scale(0.26, 0.26)
        this.paint.wild(c, i, t * 2 + j)
      } else if (i === 0 || i === 2 || i === 4) this.paint.ledge(c, i, t + j, 190)
      else {
        c.line(0, -180, 0, 0, colorOf(i), 3)
        c.glow(0, 0, 36, colorOf(i))
        this.paint.mark(c, i, 0, 0, 26, colorOf(i))
      }
      c.restore()
    }
    c.restore()
  }
  /** Inside a chapel. */
  private nave(S: S, c: Pen, a: Dive) {
    const s = { ...this.s!, on: a.door >= 0 ? a.door : starts[this.circle(S)]! }
    if (this.v.o.calm) s.tick = 0
    Theatre.room(c, s, this.sheets.tile, this.circle(S))
    c.fillStyle = this.v.o.contrast ? '#080b1c80' : '#080b1c30'
    c.fillRect(-400, -300, 2240, 1410)
  }
  /** Ledges of the circle along both walls, in the shaft, its arenas and its side rooms. */
  edges(S: S, half: number) {
    const { v, s } = this
    const i = this.circle(S)
    if (!s || i < 0) return
    const c = this.pen
    c.begin(v.b, this.view())
    c.dim = v.o.contrast ? 0.45 : 0.8
    const H = 500 / 42
    const k0 = Math.floor((v.y - v.vh / 2) / H) - 1
    for (const side of [-1, 1])
      for (let k = k0; k <= k0 + Math.ceil(v.vh / H) + 2; k++) {
        c.save()
        c.aim(0, 0, side * (half + 2.35), k * H, 1 / 42)
        c.scale(-side, 1)
        this.paint.ledge(c, i, this.t + k, 320)
        c.restore()
      }
    c.dim = 1
  }

  // The plane of the courier

  /** Shelves with their substances, machines and marks. Everything here lies behind the figures. */
  near(S: S) {
    const { s, v } = this
    if (!s) return
    if (chapel(S)) return this.relic(S)
    if (!S.near.some((n) => isShaft(n.s.ord))) return
    const c = this.world()
    const at = Math.max(0, Math.min(5999, Math.floor(s.y / STEP)))
    const i = isShaft(S.R.ord) ? circleOrd(S.R.ord) : 0
    const from = Math.max(starts[i]!, at - 4)
    const to = Math.min(endOf(i) - 1, at + 4)
    const inside = isShaft(S.R.ord)
    for (let n = from; n <= to; n++) {
      const r = pose(s, n, s.tick)
      const site = s.sites[n]
      if (!s.back && site?.hidden) {
        this.sheets.tile(c, 'relicArt', 8, this.art.px(r.x) - 120, this.art.screen(r.y) - 146, 240, 160)
        c.glow(this.art.px(r.x), this.art.screen(r.y) - 38, 82, '#afffb8')
      }
      if (s.back || !s.broken.includes(n)) this.floor(S, c, r)
    }
    if (inside && !s.back) Viscera.actors(c, s, this.art.px, this.art.screen, this.art.images, glow, line, this.art.text)
    if (inside) {
      Spectacle.middle(c, s, at, this.art)
      Theatre.front(c, s, at, this.art)
      if (!v.warning) Spirits.draw(this.flat(), Spirits.sample(s), this.art, 2)
      for (const q of anchors(S)) {
        const close = Math.hypot(S.P.x - q.x, S.P.y - q.y) < 9
        v.kit('ring', q.x, q.y, 1.9, 1.9, { tint: close ? CYAN : IVORY, a: close ? 0.9 : 0.4 })
        v.object('hook', q.x, q.y, 1.5)
      }
    }
    // One continuous pale line always marks real support. Nothing that only decorates the shaft covers it.
    const thick = v.o.contrast ? 0.14 : 0.075
    for (const [x0, x1, y, tint] of this.rims) v.fill(x0, y - thick, x1, y, tint, 0.92)
    this.rims.length = 0
    if (inside) this.stage(S)
  } // prettier-ignore
  private rims: [number, number, number, number][] = []
  /** A quiet ground behind every figure, so it stands out from the busiest picture. */
  private stage(S: S) {
    const { v } = this
    const { P, R } = S
    const al = this.al
    const k = v.o.contrast ? 1.5 : 1
    const spot = (x: number, y: number, w: number, a: number) => v.kit('glow', x, y, w, w, { tint: 0x060814, a: Math.min(1, a * k) })
    for (const f of R.foes) if (f.hp > 0 && Math.abs(f.y - v.y) < v.vh / 2 + 2) spot(lerp(f.px, f.x, al), lerp(f.py, f.y, al), 4.4, 0.5)
    const x = lerp(P.px, P.x, al)
    const y = lerp(P.py, P.y, al) + 0.85
    spot(x, y, 5.4, 0.66)
    v.kit('glow', x, y, 3.4, 3.4, { tint: 0xffe6b8, a: 0.24 * k, add: 1 })
  } // prettier-ignore
  private floor(S: S, c: Pen, r: Row) {
    const s = this.s!
    const { v, art } = this
    const color = colorOf(r.i)
    const w = 42 * r.w
    const gate = r.kind === 'trial'
    const scene = v.assets.scene(CIRCLES[r.i]!)
    c.save()
    c.translate(art.px(r.x), art.screen(r.y))
    const x0 = Math.max(-S.half, r.x - r.w / 2)
    const x1 = Math.min(S.half, r.x + r.w / 2)
    this.paint.row(c, r, Descent.rowAt(r.n).x, this.t, w, gate ? Number(Descent.phase(s) < 160) : undefined, () => {
      if (scene) v.shelf(scene, { key: '', i: r.n % 97, x0, x1, y: 0 - r.y, mat: 'stone' }, 1, 1, 0)
    })
    if (!s.back) Viscera.terrain(c, s, r, w, art.images, art.tile, glow, line)
    Spectacle.surface(c, s, r, w, art)
    if (r.kind === 'fang') {
      const p = s.tick % 300
      c.line(0, 0, 0, -Math.min(90, Math.max(0, p - 220) * 2), '#ff7356', 10)
      if (p > 190) v.warn({ x0: r.x - 1, x1: r.x + 1, y0: 0 - r.y, y1: 2.1 - r.y }, Math.min(1, (p - 190) / 60), CORAL, p > 250)
    }
    if (r.kind === 'wind')
      for (let k = 0; k < 4; k++) {
        const x = ((this.t * 240 + k * 80) % w) - w / 2
        c.line(x, -18 - k * 12, x + 42, -24 - k * 12, color)
      }
    this.door(c, r, color)
    if (gate && !s.cleared.includes(r.n)) this.trial(c, r, color)
    c.restore()
    if (x1 - x0 < 0.2 || !holds(s, r.n)) return
    const cold = r.i === 8 || (s.flow?.basins[r.n]?.ice ?? 0) > s.tick
    this.rims.push([x0, x1, 0 - r.y, cold ? 0xc4f2ff : scene ? hex(scene.palette[4]!) : IVORY])
  } // prettier-ignore
  /** Places that answer an interaction or a blow. */
  private door(c: Pen, r: Row, color: string) {
    if (r.kind !== 'chapel' && r.kind !== 'mirror' && r.kind !== 'return' && r.kind !== 'fracture') return
    c.glow(0, -48, 63, color)
    if (r.kind === 'chapel') this.sheets.tile(c, 'relicArt', 8, -130, -168, 260, 172)
    else if (r.kind === 'mirror' || r.kind === 'return') {
      this.sheets.tile(c, 'angel', 7, -85, -145, 170, 113)
      c.strokeStyle = color
      c.lineWidth = 3
      c.beginPath()
      c.ellipse(0, -72, 34, 66)
      c.stroke()
    } else
      for (let j = -2; j <= 2; j++) {
        c.line(j * 26, 0, j * 34 + 9, 22, '#0b0f1a', 7)
        c.line(j * 26, 0, j * 34 + 9, 22, color, 3)
        c.line(j * 34 + 9, 22, j * 30, 44, color, 3)
      }
  }
  /** What the closed seal wants. */
  private trial(c: Pen, r: Row, color: string) {
    const s = this.s!
    const { v } = this
    const { i } = r
    const own = r.n === s.gate
    const p = Descent.phase(s)
    const at = Descent.targets(i, r.n)
    c.line(-580, 2, 580, 2, color, 4)
    const good = i !== 2 && i !== 6 ? true : i === 2 ? p < 160 : p >= 220 && p < 305
    at.forEach((x, j) => {
      if (own && ((i === 0 && s.progress & (1 << j)) || (i === 5 && j < s.progress))) return
      c.glow(x * 42, -53, 52, color)
      if (i === 7) return
      // The order of the three stars is part of the question.
      this.paint.mark(c, i, x * 42, -53, good ? 26 : 18, good ? color : '#8d93a6')
      if (i === 5) for (let k = 0; k <= j; k++) c.glow(x * 42 + (k - j / 2) * 18, -92, 8, '#ffeec6')
    })
    if (i === 1) {
      const x = s.ride ? s.x * 42 : 0
      const y = s.ride ? (s.y - r.y) * 42 - 40 : -40
      c.line(0, -340, x, y, '#ffcb98', 5)
      c.glow(x, y, 20, '#ffcb98')
    }
    if (i === 3)
      for (const sign of [-1, 1]) {
        const y = -90 + sign * Math.sign(at[0]!) * (own ? s.progress : 0) * 0.65
        c.line(0, -240, sign * 210, y, '#eebb71', 5)
        c.line(sign * 210 - 55, y, sign * 210 + 55, y, '#ffdb82', 12)
      }
    if (i === 4) {
      const x = Descent.wave(s)
      c.glow(x * 42, -20, 57, '#ff3412')
      if (own) v.warn({ x0: x - 0.65, x1: x + 0.65, y0: 0 - r.y, y1: 1 - r.y }, 1, CORAL, true)
    }
    if (i === 6) {
      const down = p >= 305
      c.line(0, 0, 0, down ? -128 : -24, p >= 220 ? '#ff5132' : '#ffc17b', 14)
      if (own && p >= 250) v.warn({ x0: -2, x1: 2, y0: 0 - r.y, y1: 3 - r.y }, Math.min(1, (p - 250) / 55), CORAL, down)
    }
    if (i === 7) {
      this.paint.mark(c, 7, 0, -53, 26, color)
      // The true image stands where the false one does not.
      if (s.back) this.paint.mark(c, 1, at[0]! * 42, -53, 26, '#ffeec6')
      else c.glow(-at[0]! * 42, -53, 40, '#8d93a6')
    }
    if (i === 8 && own && s.progress)
      for (let k = 0; k < (180 - s.progress) / 8; k++) {
        const x = -300 + 25 * k
        c.line(x, 0, x + 12, 40, color)
        c.line(x + 12, 40, x - 3, 70, color)
      }
  } // prettier-ignore
  private relic(S: S) {
    const { a, v } = this
    if (!a || a.s.found.includes(a.door)) return
    const y = S.geo.plats[0]!.y
    const bob = v.o.calm ? 0 : Math.sin(v.time * 2) * 0.1
    v.kit('glow', RELIC_X, y + 1.4, 4, 4, { tint: AMBER, a: 0.5, add: 1 })
    const c = this.pen
    c.begin(v.b, this.view())
    c.aim(0, 0, RELIC_X, y + 1.5 + bob, 1 / 42)
    this.sheets.tile(c, 'relicArt', 6, -62, -41, 124, 82)
  }

  // In front of the courier

  over(S: S) {
    const { s, v } = this
    if (!s || !isShaft(S.R.ord)) return
    const c = this.world()
    Pools.contact(c, s, this.art.px, this.art.screen)
    const at = Math.max(0, Math.min(5999, Math.floor(s.y / STEP)))
    if (s.back) {
      // Outlines of the plane that waits on the other side.
      for (let n = Math.max(0, at - 2); n <= at + 2; n++) {
        const r = Descent.rowAt(n)
        if (n % 2 || r.kind === 'trial') continue
        const p = pose(s, n, s.tick)
        v.line(p.x - p.w / 2, 0 - p.y, p.x + p.w / 2, 0 - p.y, 0.06, IVORY, 0.25, 0.5)
      }
    }
  }
  /** Closest layer: a creature or a spirit that passes in front. It gives way to every warning. */
  veil(S: S) {
    const { s, v } = this
    if (!s || !isShaft(S.R.ord) || v.o.calm || v.warning) return
    const i = circleOrd(S.R.ord)
    const c = this.flat()
    c.dim = 0.4
    const fly = (this.t + 5 * i) % 23
    if (fly < 4 && Descent.rowAt(Math.max(0, Math.min(5999, Math.floor(s.y / STEP)))).feature !== 'garden') {
      c.save()
      c.translate(fly * 550 - 370, 690 + 90 * Math.sin(fly))
      c.scale(1.45, 1.45)
      this.paint.wild(c, i, this.t * 4)
      c.restore()
    }
    Spirits.draw(c, Spirits.sample(s), this.art, 3)
    c.dim = 1
  }
  /** Depth to which the courier sinks into a pool, and what it left on the coat. */
  sink(S: S): number {
    const { s } = this
    if (!s || s.on === null || !isShaft(S.R.ord) || s.crossing) return 0
    return kit.Fluid.depth(s, kit.Flow.wet(s, pose(s, s.on)), s.x)
  }
  stain(S: S): number {
    const { a } = this
    return a && isShaft(S.R.ord) ? (STAIN[a.s.stain ?? ''] ?? 0xffffff) : 0xffffff
  }
  /** Another courier: a mirror image, a memory or somebody who only looks like one. */
  private double(c: Pen) {
    const { v } = this
    const outer = v.b.lens
    const m = c.stand
    v.b.lens = outer
      ? [
          outer[0]! * m[0]! + outer[2]! * m[1]!, outer[1]! * m[0]! + outer[3]! * m[1]!,
          outer[0]! * m[2]! + outer[2]! * m[3]!, outer[1]! * m[2]! + outer[3]! * m[3]!,
          outer[0]! * m[4]! + outer[2]! * m[5]! + outer[4]!, outer[1]! * m[4]! + outer[3]! * m[5]! + outer[5]!,
        ]
      : m // prettier-ignore
    const o = { a: c.globalAlpha * c.dim * 0.8, tint: 0xbfdcff }
    const last = v.after.free.last
    if (!last || !put(v.b, v.after.packs, last, 0, 0, 1, 1, o))
      v.rig('courier', Math.abs(this.s?.vx ?? 0) > 1 ? { clip: 'run', t: v.time * 120 } : { clip: 'idle', t: v.time * 120 }, 0, 0, 1, 1, o) // prettier-ignore
    v.b.lens = outer
  }

  // Events

  react(events: readonly GameEvent[]) {
    const { v } = this
    const { fx } = v
    const calm = v.o.calm
    for (const e of events) {
      if (e.kind !== 'af' || !e.id.startsWith('abyss.')) continue
      const what = e.id.slice(6).split(':')[0]
      if (what === 'break') {
        v.debris.burst(e.x, e.y, 8, calm ? 6 : 18)
        fx.spawn('shatter', e.x, e.y, { size: 5 })
        v.jolt(0.7, 6)
      } else if (what === 'seal' || what === 'grand') {
        const k = what === 'grand' ? 1.6 : 1
        fx.spawn('bell', e.x, e.y + 0.6, { size: 7 * k, life: 0.9, add: 0.6 })
        fx.spawn('phaseBurst', e.x, e.y + 0.6, { size: 9 * k, life: 0.8, tint: AMBER, add: 0.6 })
        v.debris.burst(e.x, e.y, 12, calm ? 6 : 16)
        v.jolt(0.5 * k, 6)
      } else if (what === 'answer') fx.spawn('phaseBurst', e.x, e.y + 0.6, { size: 3, tint: AMBER, add: 0.7 })
      else if (what === 'heal') fx.spawn('soul', e.x, e.y, { size: 2.6, vy: 1.5, add: 0.8 })
      else if (what === 'armor' || what === 'plate') fx.spawn('parry', e.x, e.y, { size: 2.6, life: 0.35 })
      else if (what === 'scene' || what === 'relic' || what === 'lock' || what === 'found')
        fx.spawn('phaseBurst', e.x, e.y, { size: 5, life: 0.7, tint: AMBER, add: 0.6 })
      else if (what === 'omen.new') fx.spawn('echo', e.x, e.y, { size: 5, life: 0.8, add: 0.6 })
    }
  }
  /** Depth that the interface shows, or null outside the shaft. */
  get here(): number | null {
    return this.inside ? circleAt(Math.max(0, Math.min(5999, Math.floor(this.s!.y / STEP)))) : null
  }
}
