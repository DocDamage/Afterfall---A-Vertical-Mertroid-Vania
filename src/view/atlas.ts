import { frameIndex, type MotionClip } from './animation.js'
import { figure, pack, type Order, type Packed, type Strip, type Trim } from './atlas-pack.ts'
import { freeTex, makeTex, type Batch, type Look, type Tex } from './batch.ts'

/** A set of clips of one supplied rig that is loaded and dropped together. */
export interface Ask { key: string; rig: string; clips: string[]; scale: number } // prettier-ignore
export interface Pack { key: string; rig: string; tex: Tex | null; clips: Record<string, Strip>; cell: number; ppu: number; bytes: number; used: number; error: string; ask: Ask } // prettier-ignore
const KEEP = 6000

/** Frame of a clip. `k` runs 0–1, `t` counts ticks of a loop, `ticks` are the live phase lengths of an attack. */
export interface Time { k?: number; t?: number; age?: number; ticks?: number[] } // prettier-ignore
export function frameAt(c: Strip, q: Time): number {
  const n = c.frames.length
  if (q.ticks && c.phases) return frameIndex(c as unknown as MotionClip, q.age ?? 0, q.ticks)
  if (q.k !== undefined) return Math.max(0, Math.min(n - 1, Math.floor(q.k * n)))
  const i = Math.floor(((q.t ?? 0) * c.fps) / 120)
  return c.loop ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i))
}

/** Loads trimmed clip sets on a worker, so decoding never interrupts play. */
export class Atlases {
  private readonly base: string
  private readonly fresh: () => Tex[]
  private all = new Map<string, Pack>()
  private worker: Worker | null = null
  private waits = new Map<number, (r: { p?: Packed; why?: string }) => void>()
  private n = 0
  private readonly high: () => boolean
  constructor(base: string, fresh: () => Tex[], high: () => boolean) {
    this.high = high

    // The worker resolves paths against its own file, so it needs the full address.
    this.base = new URL(base, location.href).href
    this.fresh = fresh
  }
  private run(o: Order): Promise<Packed> {
    if (!this.worker && typeof Worker !== 'undefined')
      try {
        this.worker = new Worker(new URL('./atlas.worker.ts', import.meta.url), { type: 'module' })
        this.worker.onmessage = (e: MessageEvent<{ id: number; p?: Packed; why?: string }>) => {
          this.waits.get(e.data.id)?.(e.data)
          this.waits.delete(e.data.id)
        }
        this.worker.onerror = () => {
          for (const f of this.waits.values()) f({ why: 'worker' })
          this.waits.clear()
        }
      } catch {
        this.worker = null
      }
    const w = this.worker
    if (!w) return pack(o)
    return new Promise((ok, no) => {
      const id = ++this.n
      this.waits.set(id, (r) => {
        if (r.p) ok(r.p)
        else if (r.why === 'worker') pack(o).then(ok, no)
        else no(new Error(r.why))
      })
      w.postMessage({ id, ...o })
    })
  }
  /** Starts loading a set, or keeps it alive. A set with other clips or another scale replaces the old one. */
  want(a: Ask): Pack {
    const had = this.all.get(a.key)
    if (had && had.ask.rig === a.rig && had.ask.scale === a.scale && a.clips.every((c) => had.ask.clips.includes(c))) {
      had.used = performance.now()
      return had
    }
    const p: Pack = { key: a.key, rig: a.rig, tex: null, clips: had?.clips ?? {}, cell: had?.cell ?? 1, ppu: had?.ppu ?? 1, bytes: 0, used: performance.now(), error: '', ask: a } // prettier-ignore
    this.all.set(a.key, p)
    // Figures are drawn at about a third of their size. Without smaller copies their fine lines would shimmer.
    const mips = figure(a.rig) || this.high()
    void this.run({ base: this.base, rig: a.rig, clips: a.clips, scale: a.scale, mips }).then(
      (r) => {
        if (this.all.get(a.key) !== p) return r.bitmap.close()
        const { width, height } = r.bitmap
        p.tex = makeTex(r.bitmap, mips)
        p.clips = r.clips
        p.cell = r.cell
        p.ppu = r.ppu
        p.bytes = width * height * 4 * (mips ? 1.333 : 1)
        this.fresh().push(p.tex)
        if (had?.tex) this.drop(had)
      },
      (e: unknown) => {
        p.error = e instanceof Error ? e.message : String(e)
        console.warn(`Artwork missing: ${a.key} (${p.error})`)
      },
    )
    return p
  }
  get(key: string): Pack | null {
    const p = this.all.get(key)
    if (!p) return null
    p.used = performance.now()
    return p.tex ? p : null
  }
  /** First loaded set of a rig that contains a clip. */
  find(rig: string, clip: string): Pack | null {
    for (const p of this.all.values())
      if (p.rig === rig && p.tex && p.clips[clip]) {
        p.used = performance.now()
        return p
      }
    return null
  }
  ready(list: Ask[]): boolean {
    const wait = this.fresh()
    return list.map((a) => this.want(a)).every((p) => !!p.error || (!!p.tex && !wait.includes(p.tex)))
  }
  private drop(p: Pack) {
    if (!p.tex) return
    const wait = this.fresh()
    const i = wait.indexOf(p.tex)
    if (i >= 0) wait.splice(i, 1)
    freeTex(p.tex)
    p.tex = null
  }
  sweep(keep: Set<string>) {
    const now = performance.now()
    for (const [k, p] of this.all)
      if (!keep.has(k) && now - p.used > KEEP && (p.tex || p.error)) {
        this.drop(p)
        this.all.delete(k)
      }
  }
  reset() {
    for (const p of this.all.values()) this.drop(p)
    this.all.clear()
  }
  get bytes() {
    let n = 0
    for (const p of this.all.values()) n += p.bytes
    return n
  }
  get count() {
    return this.all.size
  }
  get broken() {
    return [...this.all.values()].filter((p) => p.error).map((p) => p.key)
  }
}

/** Draws one trimmed frame. `size` is the world size of its full cell and `attach` names the point placed at x, y. */
export function sprite(b: Batch, p: Pack | null, clip: string, q: Time, x: number, y: number, size: number, face = 1, g = 1, o: Look = {}, attach = '', frame?: Trim): Trim | null {
  const c = p?.clips[clip]
  if (!p?.tex || !c) return null
  const f = frame ?? c.frames[frameAt(c, q)]
  if (!f) return null
  const [px, py] = (attach && f.sockets[attach]) || f.pivot
  if (f.size) size *= f.size
  let dx = (f.off[0] + f.off[2] / 2 - px) * size * face
  let dy = -(f.off[1] + f.off[3] / 2 - py) * size * g
  if (o.rot) {
    const s = Math.sin(o.rot)
    const k = Math.cos(o.rot)
    ;[dx, dy] = [dx * k - dy * s, dx * s + dy * k]
  }
  const m = f.rim ?? 0
  const [w, h] = [f.at[2] + 2 * m, f.at[3] + 2 * m]
  b.quad(p.tex, f.at[0] - m, f.at[1] - m, w, h, x + dx, y + dy, (f.off[2] * size * w) / f.at[2], (f.off[3] * size * h) / f.at[3], {
    ...o, flipX: face < 0, flipY: g < 0,
  })
  return f
} // prettier-ignore
/** World position of a named point of a drawn frame. */
export const socket = (f: Trim, name: string, x: number, y: number, size: number, face: number, g: number): [number, number] => {
  const s = f.sockets[name] ?? f.pivot
  return [x + (s[0] - f.pivot[0]) * size * face, y - (s[1] - f.pivot[1]) * size * g]
} // prettier-ignore
