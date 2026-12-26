/* Painted cast */
import type { Content } from '../content/load.ts'
import { freeTex, makeTex, type Tex } from './batch.ts'
import { fetchTwice } from './fetch.ts'

import { BORROW } from './looks.ts'
import { painted } from './painted.ts'

export type Rect = [number, number, number, number]
export interface FrameDef { page: number; rect: Rect; pivot: [number, number]; sockets?: Record<string, [number, number]> } // prettier-ignore
export interface ClipDef { frames: string[]; fps: number; loop: boolean; exposures?: number[]; durationTicks?: number } // prettier-ignore
export interface Sheet { cell: number; pages: string[]; frames: Record<string, FrameDef>; clips: Record<string, ClipDef>; facing?: string } // prettier-ignore
export interface SceneDef {
  /** Folder that supplies the pictures. */
  world: string
  palette: string[]
  gray: number
  tint: number
  layers: { file: string; rate: number; repeatY: boolean }[]
  trim: { file: string; supportY: number; caps: Rect[]; faces: Rect[] }
  props: { file: string; frames: Record<'local' | 'hanging' | 'arch' | 'landmark', Rect> }
}
interface Entry { tex: Tex | null; bytes: number; used: number; job: Promise<void> | null; error: string } // prettier-ignore

export type Quality = 'low' | 'medium' | 'high'
const SHARED = ['objects', 'materials', 'particles', 'hud'] as const
export type SharedName = (typeof SHARED)[number]
/**
 * Upload scale. Large cells that are always shown small are halved everywhere. Medium matches one texel to one pixel at
 * 1080p, which keeps two whole circles and their guardians inside 256 MiB.
 */
function scaleOf(path: string, q: Quality, crisp: boolean): number {
  if (path.startsWith('road/watch/') || path.startsWith('road/returns-') || path === 'road/ember.webp') return 1
  if (crisp && path.startsWith('actors/')) return 1
  // The drawn effects are small already. Soft edges let them sit in the painted world.
  if (path.startsWith('pack/')) return 1
  // Painted plates of the Unbound update are drawn close to their own size.
  if (path.startsWith('unbound/')) return q === 'low' ? 0.6 : 1
  if (path.startsWith('abyss/')) return { low: 0.5, medium: 0.75, high: 1 }[q]
  if (/objects-|materials-|art\/[a-z]+\/props/.test(path)) return 0.5
  if (q === 'high' || path.startsWith('actors/courier')) return 1
  if (/particles-|\/sky|actors\/nadir/.test(path)) return 0.5
  if (q === 'low') return 0.5
  // Small enemies and joined ledge tiles stay sharp. Paintings, walls and guardians have detail to spare.
  return /\/trim|actors\/(?!limbo|lust|gluttony|greed|wrath|heresy|violence|fraud|treachery|reaper|echo|refraction|tidal)/.test(
    path,
  )
    ? 1
    : 0.75
}
const KEEP = 6000

/** Loads, shares and retires textures. Missing files are reported and never stop play. */
export class Assets {
  readonly base: string
  quality: Quality
  /** Every figure keeps all of its painted pixels. */
  crisp = true
  get kit() {
    return this.get('road/works.webp')
  }
  json = new Map<string, unknown>()
  private tex = new Map<string, Entry>()
  private dimensions = new Map<string, [number, number]>()
  missing = new Set<string>()
  /** Decoded pictures that have not reached the graphics card yet. */
  fresh: Tex[] = []
  /** Painted files that the expansion adds to a place. */
  extra: (look: string) => string[] = () => []
  private scenes = new Map<string, SceneDef>()
  private palettes: Record<string, { palette: readonly string[] }> = {}
  /** Set when a required file failed, so the game can stop at a safe place. */
  failed = ''
  constructor(base: string, quality: Quality) {
    this.base = base
    this.quality = quality
  }
  async data<T>(path: string): Promise<T> {
    if (!this.json.has(path)) {
      const r = await fetchTwice(this.base + (path.startsWith('actors/') ? painted(path) : path))
      if (!r.ok) throw new Error(`${path} (${r.status})`)
      this.json.set(path, await r.json())
    }
    return this.json.get(path) as T
  }
  sheet(path: string) {
    return this.json.get(path) as Sheet | undefined
  }
  setWorlds(C: Content) {
    this.palettes = C.worlds
    this.scenes.clear()
  }
  /** Scenery by name. Places of the expansion borrow the walls and shelves of an original circle. */
  scene(look: string): SceneDef | undefined {
    const had = this.scenes.get(look)
    if (had) return had
    const b = BORROW[look]
    const def = this.json.get(`art/${b?.kit ?? look}/scene.json`) as SceneDef | undefined
    if (!def) return undefined
    const palette = (b && this.palettes[look]?.palette) || def.palette
    const s: SceneDef = { ...def, palette: [...palette], gray: b?.gray ?? 0, tint: b?.tint ?? 0xffffff }
    this.scenes.set(look, s)
    return s
  }

  /** Returns a texture when ready and starts loading it otherwise. */
  get(path: string): Tex | null {
    const e = this.tex.get(path)
    if (e) {
      e.used = performance.now()
      return e.tex
    }
    void this.load(path)
    return null
  }
  load(path: string): Promise<void> {
    let e = this.tex.get(path)
    if (e?.tex) {
      e.used = performance.now()
      return Promise.resolve()
    }
    if (e?.job) return e.job
    e = { tex: null, bytes: 0, used: performance.now(), job: null, error: '' }
    this.tex.set(path, e)
    const me = e
    me.job = (async () => {
      try {
        const r = await fetchTwice(
          path.startsWith(location.origin + '/')
            ? path
            : this.base + (path.startsWith('actors/') ? painted(path) : path),
        )
        if (!r.ok) throw new Error(String(r.status))
        const blob = await r.blob()
        const opt: ImageBitmapOptions = { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' }
        const k = scaleOf(path, this.quality, this.crisp)
        const used = this.used(path)
        const small = (w: number, h: number): ImageBitmapOptions =>
          k === 1
            ? opt
            : { ...opt, resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k), resizeQuality: 'high' }
        let bmp: ImageBitmap
        let full: [number, number]
        if (used) {
          full = used
          bmp = await createImageBitmap(blob, 0, 0, used[0], used[1], small(...used))
        } else {
          const prior = this.dimensions.get(path)
          bmp = await createImageBitmap(blob, prior ? small(...prior) : opt)
          full = prior ?? [bmp.width, bmp.height]
          this.dimensions.set(path, full)
          if (!prior && k !== 1) {
            bmp.close()
            bmp = await createImageBitmap(blob, small(...full))
          }
        }
        if (this.tex.get(path) !== me) return bmp.close()
        // Figures keep smaller copies at every quality, so fine lines stay calm in motion.
        const mips =
          path.startsWith('actors/') || (this.quality === 'high' && !path.includes('/sky') && !path.startsWith('pack/'))
        me.tex = makeTex(
          bmp,
          mips,
          full,
          path.startsWith('road/watch/') || path.startsWith('road/returns-') || path === 'road/ember.webp',
        )
        me.bytes = bmp.width * bmp.height * 4 * (mips ? 1.333 : 1)
        this.fresh.push(me.tex)
        this.missing.delete(path)
      } catch (err) {
        me.error = err instanceof Error ? err.message : String(err)
        this.missing.add(path)
        console.warn(`Artwork missing: ${path}`)
      } finally {
        me.job = null
      }
    })()
    return me.job
  }

  /** Extent of the drawings on an atlas page. The empty rest of the page is never uploaded. */
  private used(path: string): [number, number] | null {
    const cut = path.lastIndexOf('/')
    const s = path.startsWith('actors/')
      ? this.sheet(`${path.slice(0, cut)}/rig.json`)
      : path.startsWith('art/shared/')
        ? this.sheet(path.replace(/-\d+\.(?:webp|png)$/, '.json'))
        : undefined
    const i = s?.pages.indexOf(path.slice(cut + 1)) ?? -1
    if (!s || i < 0 || !s.frames) return null
    let w = 0
    let h = 0
    for (const f of Object.values(s.frames))
      if (f.page === i) {
        w = Math.max(w, f.rect[0] + f.rect[2])
        h = Math.max(h, f.rect[1] + f.rect[3])
      }
    return w && h ? [w, h] : null
  }

  worldFiles(world: string): string[] {
    const s = this.scene(world)
    if (!s) return []
    // A painted plate replaces the distant layers, so only the walls of the borrowed circle are needed.
    const layers = s.layers.map((l) => l.file).filter((f) => !BORROW[world]?.paint || f.startsWith('wall'))
    return [...[...layers, s.trim.file, s.props.file].map((f) => `art/${s.world}/${f}`), ...this.extra(world)]
  }
  actorFiles(id: string): string[] {
    const s = this.sheet(`actors/${id}/rig.json`)
    if (!s) return []
    // The second courier page holds only whip drawings.
    return s.pages.filter((_, i) => id !== 'courier' || i !== 1).map((f) => `actors/${id}/${f}`)
  }
  async shared() {
    await this.load('road/works.webp')
    await Promise.all(
      SHARED.map(async (n) => {
        const s = await this.data<Sheet>(`art/shared/${n}.json`)
        await Promise.all(s.pages.map((f) => this.load(`art/shared/${f}`)))
      }),
    )
  }
  async world(id: string) {
    await this.data(`art/${BORROW[id]?.kit ?? id}/scene.json`)
    await Promise.all(this.worldFiles(id).map((f) => this.load(f)))
  }
  async actor(id: string) {
    await this.data(`actors/${id}/rig.json`)
    await Promise.all(this.actorFiles(id).map((f) => this.load(f)))
  }
  /** Loads a figure that turned up unannounced. */
  summon(id: string) {
    const path = `actors/${id}/rig.json`
    if (this.called.has(path)) return
    this.called.add(path)
    void this.actor(id).catch(() => this.missing.add(path))
  }
  private called = new Set<string>()
  /** Rooms further on may fail quietly. They are asked for again when their turn comes, and only then stop play. */
  async bundle(worlds: string[], actors: string[], ahead = false): Promise<boolean> {
    // What began before the player asked for another try no longer counts.
    const turn = this.turn
    try {
      await Promise.all([this.shared(), ...worlds.map((w) => this.world(w)), ...actors.map((a) => this.actor(a))])
      if (!ahead) this.failed = ''
    } catch (e) {
      if (!ahead && turn === this.turn) this.failed = e instanceof Error ? e.message : String(e)
      return false
    }
    return true
  }
  /** True when everything a location needs is on the graphics card. */
  ready(worlds: string[], actors: string[]): boolean {
    const have = (f: string) => {
      const e = this.tex.get(f)
      if (e) e.used = performance.now()
      return !!e && ((!!e.tex && !this.fresh.includes(e.tex)) || !!e.error)
    }
    return (
      have('road/works.webp') &&
      worlds.every((w) => this.scene(w) && this.worldFiles(w).every(have)) &&
      actors.every((a) => this.sheet(`actors/${a}/rig.json`) && this.actorFiles(a).every(have))
    )
  }
  /** Drops textures nobody has drawn for a while. */
  sweep(keep: (path: string) => boolean) {
    const now = performance.now()
    for (const [k, e] of this.tex)
      if (!e.job && now - e.used > KEEP && !keep(k)) {
        if (e.tex) {
          this.fresh = this.fresh.filter((t) => t !== e.tex)
          freeTex(e.tex)
        }
        this.tex.delete(k)
      }
  }
  /** Large world sheets have no consumer on the title screen. Release the native
   * bitmaps as well as the GL objects even when the play clock has stopped. */
  leaveWorld() {
    for (const [path, entry] of this.tex) {
      if (!/^(art\/(?!shared)|art\/shared\/opening-|actors\/(?!courier)|road\/(?!works))/.test(path)) continue
      if (entry.tex) {
        this.fresh = this.fresh.filter((t) => t !== entry.tex)
        freeTex(entry.tex)
      }
      this.tex.delete(path)
    }
  }
  /** Forgets every upload, for a lost graphics context or a quality change. */
  reset() {
    for (const e of this.tex.values()) if (e.tex) freeTex(e.tex)
    this.tex.clear()
    this.fresh = []
  }
  private turn = 0
  retry() {
    this.turn++
    this.failed = ''
    this.called.clear()
    for (const [k, e] of this.tex) if (e.error) this.tex.delete(k)
  }
  get bytes() {
    let n = 0
    for (const e of this.tex.values()) n += e.bytes
    return n
  }
  get count() {
    return this.tex.size
  }
}

const HELP: Record<string, string> = { brood: 'leech', imps: 'imp', choir: 'acolyte', twins: 'duelist', wings: 'valkyrie' } // prettier-ignore
/** Figures a room can show, including its guardian and helpers. `swap` applies the changes of a mode. */
export function needs(
  C: Content,
  tid: string,
  swap?: { kind(kind: string, i: number): string; boss(world: string): string },
): string[] {
  const actors = new Set<string>(['courier'])
  const r = C.rooms[tid]
  if (!r) return []
  const id = tid.slice(tid.indexOf('/') + 1)
  // Hidden guardians have their own artwork. Their books can call any original creature.
  const hidden = id.startsWith('hidden.')
  const boss = r.role === 'boss' && !hidden ? (swap?.boss(r.world) ?? r.world) : ''
  if (boss) actors.add(boss)
  r.spawns.forEach((s, i) => {
    if (s.kind !== 'boss') actors.add(swap?.kind(s.kind, i) ?? s.kind)
  })
  for (const p of r.props) {
    if (p.kind === 'broker' || p.kind === 'forge') actors.add(p.kind)
    if (p.kind === 'flyPoint') actors.add('fly')
  }
  if (id === 'annex.root') actors.add('imp')
  for (const ph of C.bosses[boss]?.phases ?? []) for (const k of ph) if (HELP[k]) actors.add(HELP[k])
  return [...actors]
}
