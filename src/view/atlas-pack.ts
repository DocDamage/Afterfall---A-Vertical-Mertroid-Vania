/* Painted cast */
import { fetchTwice } from './fetch.ts'
import { painted } from './painted.ts'
export interface Order { base: string; rig: string; clips: string[]; scale: number; /** Leaves room around every drawing, so smaller copies of the picture never mix neighbours. */ mips?: boolean } // prettier-ignore
/** One trimmed drawing. `at` is its place in the packed picture, `off` its place in the original cell from 0 to 1. */
export interface Trim { at: [number, number, number, number]; off: [number, number, number, number]; pivot: [number, number]; sockets: Record<string, [number, number]>; /** World size of the full cell, for sets whose drawings were fitted one by one. */ size?: number; /** Empty packed pixels around the drawing that are drawn with it, for a soft edge. */ rim?: number } // prettier-ignore
export interface Strip { frames: Trim[]; fps: number; loop: boolean; phases?: number[]; ticks?: number[] } // prettier-ignore
export interface Packed { bitmap: ImageBitmap; clips: Record<string, Strip>; cell: number; ppu: number } // prettier-ignore

interface Rig {
  cell: number
  /** Asks for the removal of pale remnants of the painted ground. */
  clean?: boolean
  pages: string[]
  pixelsPerUnit: number
  frames: Record<string, { page: number; rect: [number, number, number, number]; pivot: [number, number]; sockets?: Record<string, [number, number]>; size?: number }>
  clips: Record<string, { frames: string[]; fps: number; loop: boolean; phases?: number[]; ticks?: number[] }>
} // prettier-ignore
const EMPTY = 6
/** Empty border that is drawn with a figure, and the space between two borders. */
const RIM = 2
const GAP = 6
/** Rigs that hold effects and things. All others are people, creatures and guardians. */
export const figure = (rig: string) => !/^(objects|signals|wonder|ub:(fx\d+|home|relic|arsenal|mantles))$/.test(rig)
/** Folder of a supplied rig below the media folder. */
export const folder = (rig: string) =>
  rig === 'wonder'
    ? 'living/motion/wonder'
    : rig.startsWith('living:')
      ? `painted/sharp/living/${rig.slice(7)}`
      : rig.startsWith('ub:')
        ? `unbound/sets/${rig.slice(3)}`
        : `${['objects', 'signals'].includes(rig) ? `afterfall/motion/${rig}` : painted(`afterfall/${rig}`)}`

/**
 * Cuts the empty margins from the drawings of some clips and packs what remains into one small picture. The supplied
 * sheets give every drawing a full square cell, which would need several times the graphics memory.
 */
export async function pack(o: Order, load: (url: string) => Promise<Response> = fetchTwice): Promise<Packed> {
  const dir = `${o.base}${folder(o.rig)}/`
  const res = await load(`${dir}rig.json`)
  if (!res.ok) throw new Error(`${o.rig} (${res.status})`)
  const rig = (await res.json()) as Rig
  const names = [...new Set(o.clips.flatMap((c) => rig.clips[c]?.frames ?? []))]
  if (!names.length) throw new Error(`${o.rig} has none of ${o.clips.join(', ')}`)
  const pages = new Map<number, ImageBitmap>()
  const box = new Map<string, [number, number, number, number]>()
  await Promise.all(
    [...new Set(names.map((n) => rig.frames[n]!.page))].map(async (i) => {
      const r = await load(dir + rig.pages[i])
      if (!r.ok) throw new Error(`${o.rig} page ${i} (${r.status})`)
      const im = await createImageBitmap(await r.blob())
      pages.set(i, im)
      const c = new OffscreenCanvas(im.width, im.height)
      const g = c.getContext('2d', { willReadFrequently: true })!
      g.drawImage(im, 0, 0)
      for (const n of names) {
        const f = rig.frames[n]!
        if (f.page !== i) continue
        const [x, y, w, h] = f.rect
        box.set(n, bounds(g.getImageData(x, y, w, h).data, w, h))
      }
    }),
  )
  const k = o.scale
  const items = names
    .map((n) => {
      const b = box.get(n)!
      return { n, b, w: Math.max(1, Math.ceil(b[2] * k)), h: Math.max(1, Math.ceil(b[3] * k)), x: 0, y: 0 }
    })
    .sort((a, b) => b.h - a.h || (a.n < b.n ? -1 : 1))
  const m = o.mips ? RIM * 2 + GAP : 2
  const area = items.reduce((s, i) => s + (i.w + m) * (i.h + m), 0)
  const widest = Math.max(...items.map((i) => i.w + m))
  const width = Math.min(4096, Math.max(widest, Math.ceil(Math.sqrt(area * 1.12) / 64) * 64))
  let x = 0
  let y = 0
  let row = 0
  for (const i of items) {
    if (x + i.w + m > width) {
      x = 0
      y += row
      row = 0
    }
    i.x = x + m / 2
    i.y = y + m / 2
    x += i.w + m
    row = Math.max(row, i.h + m)
  }
  const out = new OffscreenCanvas(width, y + row)
  const g = out.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  const trims = new Map<string, Trim>()
  for (const i of items) {
    const f = rig.frames[i.n]!
    g.drawImage(pages.get(f.page)!, f.rect[0] + i.b[0], f.rect[1] + i.b[1], i.b[2], i.b[3], i.x, i.y, i.w, i.h)
    trims.set(i.n, {
      at: [i.x, i.y, i.w, i.h],
      off: [i.b[0] / f.rect[2], i.b[1] / f.rect[3], i.b[2] / f.rect[2], i.b[3] / f.rect[3]],
      pivot: f.pivot,
      sockets: f.sockets ?? {},
      ...(f.size ? { size: f.size } : {}),
      ...(o.mips ? { rim: RIM } : {}),
    })
  }
  if (rig.clean) {
    const im = g.getImageData(0, 0, out.width, out.height)
    defringe(im.data)
    g.putImageData(im, 0, 0)
  }
  for (const p of pages.values()) p.close()
  const clips: Packed['clips'] = {}
  for (const c of o.clips) {
    const d = rig.clips[c]
    if (!d) continue
    clips[c] = {
      frames: d.frames.map((n) => trims.get(n)!), fps: d.fps, loop: d.loop,
      ...(d.phases ? { phases: d.phases } : {}), ...(d.ticks ? { ticks: d.ticks } : {}),
    } // prettier-ignore
  }
  const bitmap = await createImageBitmap(out, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' })
  return { bitmap, clips, cell: rig.cell, ppu: rig.pixelsPerUnit }
}
/** Takes the pale haze between painted parts away. Solid paint and coloured light stay as they are. */
export function defringe(d: Uint8ClampedArray) {
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3]!
    if (a === 0 || a > 214) continue
    const hi = Math.max(d[i]!, d[i + 1]!, d[i + 2]!)
    const lo = Math.min(d[i]!, d[i + 1]!, d[i + 2]!)
    if (hi < 96 || (hi - lo) * 5 > hi) continue
    d[i + 3] = Math.round((a * a * a) / 45796)
  }
}
/** Smallest rectangle that holds every visible pixel. */
export function bounds(d: Uint8ClampedArray, w: number, h: number): [number, number, number, number] {
  let x0 = w
  let y0 = h
  let x1 = -1
  let y1 = -1
  for (let y = 0, i = 3; y < h; y++)
    for (let x = 0; x < w; x++, i += 4)
      if (d[i]! > EMPTY) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        y1 = y
      }
  return x1 < 0 ? [0, 0, 1, 1] : [x0, y0, x1 - x0 + 1, y1 - y0 + 1]
}
