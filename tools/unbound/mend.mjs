// The supplied pages were cut along straight lines, so a scarf or a blade that reached into the next drawing was cut off
// there and left behind in its neighbour. The original sheets still hold every figure whole. This tool finds the affected
// drawings of Iri, separates the figures by their shape instead of by lines, and writes them to one extra page at the
// same scale. Only the drawing tables of these cells change. The supplied pages and originals stay as they are.
//   node tools/unbound/mend.mjs        run after art.mjs
import { createRequire } from 'node:module'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const sharp = createRequire(join(process.cwd(), process.argv[2] ?? '../ArtTools', 'package.json'))('sharp')
const PAINT = '../Unbound/paint/'
const PAGE = 304
const CELL = 400
const SHEETS = [...Array(12).keys()].map((i) => `w${i}`).concat([...Array(6).keys()].map((i) => `t${i}`))
/** The fox of these two drawings stands apart from Iri, so its tail would go to the nearer figure. The supplied cut is right. */
const KEEP = ['t5.8', 't5.9']
const r4 = (x) => Math.round(x * 1e4) / 1e4

/** The same transparency and cutting lines as the supplied tool, with the place of every cut in the sheet. */
async function sheet(id) {
  const { data: p, info } = await sharp(`${PAINT}${id}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: W, height: H } = info
  const top = Array.from({ length: W }, (_, x) => p[x * 4 + 3]).sort((a, b) => a - b)[W >> 1]
  const strong = top > 90
  const orig = Uint8Array.from({ length: W * H }, (_, i) => p[i * 4 + 3])
  const A = new Uint8Array(W * H)
  const clamp = (v) => Math.max(0, Math.min(255, v))
  for (let i = 0; i < A.length; i++) {
    const j = i * 4
    const lo = Math.min(p[j], p[j + 1], p[j + 2])
    const hi = Math.max(p[j], p[j + 1], p[j + 2])
    let v = p[j + 3]
    const b = Math.max(22, top + 16)
    v = strong ? clamp(Math.min((v - 219) * 7.2, (238 - lo + hi - lo) * 10)) : clamp(((v - b) * 255) / (255 - b))
    if (top > 6 && top < 91) v = clamp((v - 155) * 3)
    if (['t5', 'w5', 'w7', 't3'].includes(id)) v = clamp((v - 195) * 4.3)
    A[i] = p[j + 3] = v
  }
  if (strong) {
    const seen = new Uint8Array(W * H)
    const q = []
    const visit = (i) => {
      if (i >= 0 && i < A.length && !seen[i] && A[i] < 150) {
        seen[i] = 1
        q.push(i)
      }
    }
    for (let x = 0; x < W; x++) for (const i of [x, x + W * (H - 1)]) visit(i)
    for (let y = 0; y < H; y++) for (const i of [y * W, y * W + W - 1]) visit(i)
    for (let j = 0; j < q.length; j++) for (const d of [1, -1, W, -W]) visit(q[j] + d)
    for (let i = 0; i < A.length; i++) if (!seen[i] && orig[i] > 225) A[i] = p[i * 4 + 3] = 255
  }
  const lines = (N, L, step, start, end, inc) => {
    const out = [0]
    for (let k = 1; k < N; k++) {
      let best = Infinity
      let v = 0
      for (let i = Math.floor(((k - 0.31) * L) / N); i < ((k + 0.31) * L) / N; i++) {
        let s = Math.abs(i - (k * L) / N) * 0.045
        for (let j = start; j < end; j += inc) s += A[i * step + j] > 115 ? 1 : 0
        if (s < best) [best, v] = [s, i]
      }
      out.push(v)
    }
    return [...out, L]
  }
  const ys = lines(3, H, W, 0, W, 1)
  const cells = []
  for (let r = 0; r < 3; r++) {
    let xs = lines(4, W, 1, ys[r] * W, ys[r + 1] * W, W)
    if (id === 't1') xs = [0, Math.round(W * 0.23), Math.round(W * 0.49), Math.round(W * 0.75), W]
    for (let c = 0; c < 4; c++) cells.push([xs[c], ys[r], xs[c + 1], ys[r + 1]])
  }
  return { p, A, W, H, cells }
}
/** Connected shapes above a transparency limit. */
function shapes(A, W, H, min) {
  const id = new Int32Array(W * H).fill(-1)
  const list = []
  for (let s = 0; s < A.length; s++) {
    if (id[s] >= 0 || A[s] < min) continue
    const q = [s]
    id[s] = list.length
    for (let j = 0; j < q.length; j++) {
      const i = q[j]
      const x = i % W
      for (const [k, ok] of [
        [i - 1, x > 0],
        [i + 1, x < W - 1],
        [i - W, i >= W],
        [i + W, i < W * (H - 1)],
      ])
        if (ok && id[k] < 0 && A[k] >= min) {
          id[k] = list.length
          q.push(k)
        }
    }
    list.push(q)
  }
  return { id, list }
}
/** Gives every pixel to the figure it hangs on. Paint is a short way, empty ground a long one. */
function owners({ A, W, H, cells }) {
  let seeds
  for (const min of [110, 150, 190, 225, 250]) {
    const { list } = shapes(A, W, H, min)
    seeds = cells.map(([x0, y0, x1, y1]) => {
      let best = 0
      let at = -1
      list.forEach((q, k) => {
        if (q.length < 2000) return
        let n = 0
        for (const i of q) if (i % W >= x0 && i % W < x1 && i >= y0 * W && i < y1 * W) n++
        if (n > best) [best, at] = [n, k]
      })
      return at
    })
    if (!seeds.includes(-1) && new Set(seeds).size === 12) {
      const own = new Int8Array(W * H).fill(-1)
      const rings = [[]]
      seeds.forEach((k, f) => {
        for (const i of list[k]) {
          own[i] = f
          rings[0].push(i)
        }
      })
      for (let d = 0; d < rings.length; d++)
        for (const i of rings[d] ?? []) {
          const x = i % W
          for (const [k, ok] of [
            [i - 1, x > 0],
            [i + 1, x < W - 1],
            [i - W, i >= W],
            [i + W, i < W * (H - 1)],
          ])
            if (ok && own[k] < 0) {
              own[k] = own[i]
              ;(rings[d + (A[k] >= 90 ? 1 : A[k] >= 34 ? 2 : 6)] ??= []).push(k)
            }
        }
      return own
    }
  }
  return null
}
const jobs = []
for (const id of SHEETS) {
  const s = await sheet(id)
  const own = owners(s)
  if (!own) {
    console.log(id, 'figures touch and were left as supplied')
    continue
  }
  const { A, W, cells } = s
  for (let n = 0; n < 12; n++) {
    const [x0, y0, x1, y1] = cells[n]
    const meta = await sharp(`../Unbound/cuts/${id}/${n}.png`).metadata()
    let lost = 0
    let alien = 0
    for (let i = 0; i < A.length; i++) {
      if (A[i] < 115) continue
      const inside = i % W >= x0 && i % W < x1 && i >= y0 * W && i < y1 * W
      if (own[i] === n && !inside) lost++
      if (own[i] !== n && inside) alien++
    }
    if (lost + alien > 60 && !KEEP.includes(`${id}.${n}`))
      jobs.push({ id, n, lost, alien, s, own, cut: [meta.width, meta.height] })
  }
}
console.log(jobs.map((j) => `${j.id}.${j.n} lost ${j.lost} foreign ${j.alien}`).join('\n'))
const cols = 5
const rows = Math.ceil(jobs.length / cols)
const layers = []
for (const [k, { id, n, s, own, cut }] of jobs.entries()) {
  const { p, A, W, H, cells } = s
  // The supplied cut: its shapes, its box and so its scale on the page.
  const [x0, y0, x1, y1] = cells[n]
  const w = x1 - x0
  const h = y1 - y0
  const sub = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sub[y * w + x] = A[(y + y0) * W + x + x0]
  const groups = shapes(sub, w, h, 34)
    .list.filter((q) => q.length > 30)
    .map((q) => {
      const xs = q.map((i) => i % w)
      const ys = q.map((i) => (i / w) | 0)
      const lim = (a, f) => a.reduce((m, v) => f(m, v))
      return { n: q.length, l: lim(xs, Math.min), b: lim(xs, Math.max), u: lim(ys, Math.min), e: lim(ys, Math.max) }
    })
    .sort((a, b) => b.n - a.n)
  const kept = groups.filter(
    (g, i) =>
      !i || !(g.l > w * 0.88 || g.b < w * 0.12 || g.e < h * 0.09 || g.u > h * 0.91 || g.n < groups[0].n * 0.0015),
  )
  const l = Math.min(...kept.map((g) => g.l))
  const u = Math.min(...kept.map((g) => g.u))
  const cw = Math.max(...kept.map((g) => g.b)) - l + 1
  const ch = Math.max(...kept.map((g) => g.e)) - u + 1
  if (cw !== cut[0] || ch !== cut[1]) throw new Error(`${id}.${n} is ${cw}x${ch}, the supplied cut ${cut.join('x')}`)
  const scale = (PAGE - 8) / Math.max(cw, ch)
  // Place of the sheet's origin on the old page cell.
  const ox = PAGE / 2 - (cw * scale) / 2 - (x0 + l) * scale
  const oy = PAGE - 4 - ch * scale - (y0 + u) * scale
  // The whole figure. In one drawing the glow of the next blade reaches past the end of the scarf.
  if (id === 'w1' && n === 9) {
    let edge = W
    for (let i = 0; i < A.length; i++) if (own[i] === n && A[i] >= 200) edge = Math.min(edge, i % W)
    for (let i = 0; i < A.length; i++) if (own[i] === n && i % W < edge) own[i] = -1
  }
  const small = shapes(
    Uint8Array.from(A, (a, i) => (own[i] === n ? a : 0)),
    W,
    H,
    34,
  ).list.filter((q) => q.length > 30 && q.some((i) => A[i] > 140))
  let [a0, b0, a1, b1] = [W, H, 0, 0]
  for (const q of small)
    for (const i of q) {
      a0 = Math.min(a0, i % W)
      a1 = Math.max(a1, i % W)
      b0 = Math.min(b0, (i / W) | 0)
      b1 = Math.max(b1, (i / W) | 0)
    }
  const fw = a1 - a0 + 1
  const fh = b1 - b0 + 1
  const out = Buffer.alloc(fw * fh * 4)
  for (const q of small)
    for (const i of q) p.copy(out, (((i / W) | 0) - b0) * fw * 4 + ((i % W) - a0) * 4, i * 4, i * 4 + 4)
  const tw = Math.round(fw * scale)
  const th = Math.round(fh * scale)
  if (tw > CELL - 4 || th > CELL - 4) throw new Error(`${id}.${n} needs ${tw}x${th}`)
  const left = Math.round((CELL - tw) / 2)
  const up = CELL - 4 - th
  layers.push({
    input: await sharp(out, { raw: { width: fw, height: fh, channels: 4 } })
      .resize(tw, th, { fit: 'fill' })
      .png()
      .toBuffer(),
    left: (k % cols) * CELL + left,
    top: Math.floor(k / cols) * CELL + up,
  })
  // The same points of the body in the new cell.
  const file = `public/unbound/sets/${id}/rig.json`
  const rig = JSON.parse(readFileSync(file, 'utf8'))
  const f = rig.frames[n]
  const move = ([x, y]) => [
    r4((x * PAGE - ox - a0 * scale + left) / CELL),
    r4((y * PAGE - oy - b0 * scale + up) / CELL),
  ]
  if (f.page) throw new Error(`${id}.${n} is mended already. Run art.mjs first.`)
  rig.pages[1] = '../../art/mend.webp'
  rig.frames[n] = {
    page: 1,
    rect: [(k % cols) * CELL, Math.floor(k / cols) * CELL, CELL, CELL],
    pivot: move(f.pivot),
    size: r4((f.size * CELL) / PAGE),
    sockets: Object.fromEntries(Object.entries(f.sockets).map(([a, v]) => [a, move(v)])),
  }
  jobs[k].write = () => writeFileSync(file, JSON.stringify(rig))
  // Several drawings of one page share a table.
  jobs[k].write()
}
await sharp({
  create: { width: cols * CELL, height: rows * CELL, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
})
  .composite(layers)
  .webp({ quality: 93, alphaQuality: 100, effort: 5 })
  .toFile('public/unbound/art/mend.webp')
console.log(`${jobs.length} drawings mended`, existsSync('public/unbound/art/mend.webp'))
