/**
 * Packs the supplied pixel effects into sheets.
 *   node tools/pack/vfx.mjs ../ArtTools ["../VFX/vfx packs"]
 * Takes sharp from the given folder. Every frame is cut to its drawing. An effect is named by its pack and number, for
 * example 1.27, and weather keeps its full tile in a sheet of its own. The supplied files stay untouched.
 */
import { createRequire } from 'node:module'
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const [tools = '../ArtTools', given] = process.argv.slice(2)
const sharp = createRequire(resolve(tools, 'package.json'))('sharp')
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const from = given ?? here('../../../VFX/vfx packs')
const out = here('../../public/pack/vfx')
const SIDE = 2048
const GAP = 2

const effects = new Map()
for (const d of readdirSync(from)) {
  const pack = /Pack ?(\d*)$/.exec(d)?.[1] || '1'
  for (const f of readdirSync(`${from}/${d}/PNG`)) {
    // Two effects of the fourth pack carry a second number or a name of their own.
    const m = /^(Effects?|flame)\s*\((\d+)\)( 2 )?\s*(\d+)\.png$/i.exec(f)
    if (!m) continue
    const id = `${pack}.${m[1] === 'flame' ? 'flame' : m[2] + (m[3] ? 'b' : '')}`
    if (!effects.has(id)) effects.set(id, [])
    effects.get(id).push([Number(m[4]), `${from}/${d}/PNG/${f}`])
  }
}
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
const table = { pages: [], clips: {}, tiles: {} }

/** Smallest rectangle that holds every visible pixel, or null for an empty frame. */
async function frame(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  let [x0, y0, x1, y1] = [w, h, -1, -1]
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (data[(y * w + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        y1 = y
      }
  return { data, w, h, box: x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1] }
}
/** Drifting mist is drawn with hard rims. It is softened here, and its opposite edges still meet. */
const MIST = new Set(['1', '2', '3', '4', '5', '6', '7'])
function soften(data, w, h) {
  let from = Float32Array.from(data, (v, i) => ((i & 3) === 3 ? v : (v * data[i | 3]) / 255))
  // Three plain averages along each axis come close to a round fall-off.
  for (const [n, rx, ry] of [[3, 5, 0], [3, 0, 3]]) for (let k = 0; k < n; k++) {
    const to = new Float32Array(from.length)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) {
      let sum = 0
      for (let d = -(rx + ry); d <= rx + ry; d++) sum += from[(((y + (ry && d) + h) % h) * w + ((x + (rx && d) + w) % w)) * 4 + c]
      to[(y * w + x) * 4 + c] = sum / (2 * (rx + ry) + 1)
    }
    from = to
  } // prettier-ignore
  // Spread thin, the mist would vanish. Its density is brought back up.
  return Buffer.from(
    Uint8Array.from(from, (v, i) =>
      (i & 3) === 3 ? Math.min(235, v * 2.4) : from[i | 3] ? (v * 255) / from[i | 3] : 0,
    ),
  )
}
const cells = []
await Promise.all(
  [...effects].map(async ([id, list]) => {
    list.sort((a, b) => a[0] - b[0])
    const frames = await Promise.all(list.map(([, f]) => frame(f)))
    const { w, h } = frames[0]
    if (id.startsWith('20.') && w === 256) {
      const mist = MIST.has(id.slice(3))
      if (mist) for (const f of frames) f.data = soften(f.data, w, h)
      const cols = Math.ceil(Math.sqrt(frames.length * 1.5))
      const rows = Math.ceil(frames.length / cols)
      await sharp({ create: { width: cols * w, height: rows * h, channels: 4, background: '#0000' } })
        .composite(frames.map((f, i) => ({ input: f.data, raw: { width: w, height: h, channels: 4 }, left: (i % cols) * w, top: Math.floor(i / cols) * h })))
        .webp(mist ? { quality: 82, alphaQuality: 90, effort: 5 } : { lossless: true, effort: 5 })
        .toFile(`${out}/tile-${id.slice(3)}.webp`) // prettier-ignore
      table.tiles[id.slice(3)] = [cols, rows, frames.length]
      return
    }
    const seen = frames.filter((f) => f.box)
    const x0 = Math.min(...seen.map((f) => f.box[0]))
    const y0 = Math.min(...seen.map((f) => f.box[1]))
    const x1 = Math.max(...seen.map((f) => f.box[0] + f.box[2]))
    const y1 = Math.max(...seen.map((f) => f.box[1] + f.box[3]))
    table.clips[id] = { w: x1 - x0, h: y1 - y0, f: [] }
    frames.forEach((f, i) => cells.push({ id, i, f, x0, y0 }))
  }),
)
// Tall frames first, in shelves. An empty frame of an effect keeps its moment but takes no room.
cells.sort((a, b) => (b.f.box?.[3] ?? 0) - (a.f.box?.[3] ?? 0) || (a.id < b.id ? -1 : 1) || a.i - b.i)
const pages = []
let [px, py, row] = [0, 0, 0]
for (const c of cells) {
  const to = table.clips[c.id].f
  if (!c.f.box) {
    to[c.i] = 0
    continue
  }
  const [bx, by, bw, bh] = c.f.box
  if (px + bw > SIDE) [px, py, row] = [0, py + row + GAP, 0]
  if (!pages.length || py + bh > SIDE) {
    pages.push([])
    ;[px, py, row] = [0, 0, 0]
  }
  pages.at(-1).push({ c, left: px, top: py })
  to[c.i] = [pages.length - 1, px, py, bw, bh, bx - c.x0, by - c.y0]
  px += bw + GAP
  row = Math.max(row, bh)
}
for (const [n, list] of pages.entries()) {
  const width = Math.max(...list.map((q) => q.left + q.c.f.box[2]))
  const height = Math.max(...list.map((q) => q.top + q.c.f.box[3]))
  const page = Buffer.alloc(width * height * 4)
  for (const { c, left, top } of list) {
    const [bx, by, bw, bh] = c.f.box
    for (let y = 0; y < bh; y++) {
      const at = ((by + y) * c.f.w + bx) * 4
      c.f.data.copy(page, ((top + y) * width + left) * 4, at, at + bw * 4)
    }
  }
  await sharp(page, { raw: { width, height, channels: 4 } }).webp({ lossless: true, effort: 6 }).toFile(`${out}/fx-${n}.webp`) // prettier-ignore
  table.pages.push([`fx-${n}.webp`, width, height])
}
writeFileSync(here('../../public/pack/vfx.json'), JSON.stringify(table) + '\n')
console.log(
  `${effects.size} effects, ${cells.length} frames on ${pages.length} pages, ${Object.keys(table.tiles).length} kinds of weather.`,
)
