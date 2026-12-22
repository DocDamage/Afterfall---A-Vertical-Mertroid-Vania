import type { Content } from '../content/load.ts'
import { freeTex, makeTex, type Tex } from './batch.ts'
import { makeKit } from './kit.ts'

export type Rect = [number, number, number, number]
export interface FrameDef { page: number; rect: Rect; pivot: [number, number]; sockets?: Record<string, [number, number]> } // prettier-ignore
export interface ClipDef { frames: string[]; fps: number; loop: boolean; exposures?: number[]; durationTicks?: number } // prettier-ignore
export interface Sheet { cell: number; pages: string[]; frames: Record<string, FrameDef>; clips: Record<string, ClipDef>; facing?: string } // prettier-ignore
export interface SceneDef {
  world: string
  palette: string[]
  layers: { file: string; rate: number; repeatY: boolean }[]
  trim: { file: string; supportY: number; caps: Rect[]; faces: Rect[] }
  props: { file: string; frames: Record<'local' | 'hanging' | 'arch' | 'landmark', Rect> }
}
interface Entry { tex: Tex | null; bytes: number; used: number; job: Promise<void> | null; error: string } // prettier-ignore

export type Quality = 'low' | 'medium' | 'high'
const SHARED = ['objects', 'materials', 'particles'] as const
export type SharedName = (typeof SHARED)[number]
/**
 * Upload scale. Large cells that are always shown small are halved everywhere. Medium matches one texel to one pixel at
 * 1080p, which keeps two whole circles and their guardians inside 256 MiB.
 */
function scaleOf(path: string, q: Quality): number {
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
  kit: Tex
  json = new Map<string, unknown>()
  private tex = new Map<string, Entry>()
  missing = new Set<string>()
  /** Decoded pictures that have not reached the graphics card yet. */
  fresh: Tex[] = []
  /** Set when a required file failed, so the game can stop at a safe place. */
  failed = ''
  constructor(base: string, quality: Quality) {
    this.base = base
    this.quality = quality
    this.kit = makeKit()
  }
  async data<T>(path: string): Promise<T> {
    if (!this.json.has(path)) {
      const r = await fetch(this.base + path)
      if (!r.ok) throw new Error(`${path} (${r.status})`)
      this.json.set(path, await r.json())
    }
    return this.json.get(path) as T
  }
  sheet(path: string) {
    return this.json.get(path) as Sheet | undefined
  }
  scene(world: string) {
    return this.json.get(`art/${world}/scene.json`) as SceneDef | undefined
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
        const r = await fetch(this.base + path)
        if (!r.ok) throw new Error(String(r.status))
        const blob = await r.blob()
        const opt: ImageBitmapOptions = { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' }
        const k = scaleOf(path, this.quality)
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
          bmp = await createImageBitmap(blob, opt)
          full = [bmp.width, bmp.height]
          if (k !== 1) {
            bmp.close()
            bmp = await createImageBitmap(blob, small(...full))
          }
        }
        if (this.tex.get(path) !== me) return bmp.close()
        const mips = this.quality === 'high' && !path.includes('/sky')
        me.tex = makeTex(bmp, mips, full)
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
        ? this.sheet(path.replace(/-\d+\.webp$/, '.json'))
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
    return [...s.layers.map((l) => l.file), s.trim.file, s.props.file].map((f) => `art/${world}/${f}`)
  }
  actorFiles(id: string): string[] {
    const s = this.sheet(`actors/${id}/rig.json`)
    if (!s) return []
    // The second courier page holds only whip drawings.
    return s.pages.filter((_, i) => id !== 'courier' || i !== 1).map((f) => `actors/${id}/${f}`)
  }
  async shared() {
    await Promise.all(
      SHARED.map(async (n) => {
        const s = await this.data<Sheet>(`art/shared/${n}.json`)
        await Promise.all(s.pages.map((f) => this.load(`art/shared/${f}`)))
      }),
    )
  }
  async world(id: string) {
    await this.data(`art/${id}/scene.json`)
    await Promise.all(this.worldFiles(id).map((f) => this.load(f)))
  }
  async actor(id: string) {
    await this.data(`actors/${id}/rig.json`)
    await Promise.all(this.actorFiles(id).map((f) => this.load(f)))
  }
  async bundle(worlds: string[], actors: string[]): Promise<boolean> {
    try {
      await Promise.all([this.shared(), ...worlds.map((w) => this.world(w)), ...actors.map((a) => this.actor(a))])
      this.failed = ''
    } catch (e) {
      this.failed = e instanceof Error ? e.message : String(e)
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
  /** Forgets every upload, for a lost graphics context or a quality change. */
  reset() {
    for (const e of this.tex.values()) if (e.tex) freeTex(e.tex)
    this.tex.clear()
    this.fresh = []
    freeTex(this.kit)
    this.kit = makeKit()
  }
  retry() {
    this.failed = ''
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

/** Worlds and actors a room can show, including its guardian and helpers. */
export function needs(C: Content, tids: string[], whip: boolean): { worlds: string[]; actors: string[] } {
  const worlds = new Set<string>()
  const actors = new Set<string>(['courier'])
  void whip
  for (const t of tids) {
    const r = C.rooms[t]
    if (!r) continue
    worlds.add(r.world)
    for (const s of r.spawns) actors.add(s.kind === 'boss' ? r.world : s.kind)
    for (const p of r.props) {
      if (p.kind === 'broker' || p.kind === 'forge') actors.add(p.kind)
      if (p.kind === 'flyPoint') actors.add('fly')
    }
    if (r.role === 'boss')
      for (const ph of C.bosses[r.world]?.phases ?? [])
        for (const k of ph) {
          const sm = (
            { brood: 'leech', imps: 'imp', choir: 'acolyte', twins: 'duelist', wings: 'valkyrie' } as Record<
              string,
              string
            >
          )[k]
          if (sm) actors.add(sm)
        }
  }
  return { worlds: [...worlds], actors: [...actors] }
}
