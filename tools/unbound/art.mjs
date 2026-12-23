// Describes the painted Unbound pages for the game: one rig file per set with trimmed, equally large drawings.
// The pages stay as supplied. Run: node tools/unbound/art.mjs <folder with the sharp package>
import { createRequire } from 'node:module'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { enemies } from '../../src/unbound/kit/content.mjs'

const lib = process.argv[2] ?? '../ArtTools'
const sharp = createRequire(join(process.cwd(), lib, 'package.json'))('sharp')
const from = '../Unbound/public/unbound'
const to = 'public/unbound'
const heads = JSON.parse(readFileSync('tools/unbound/heads.json', 'utf8'))
/** World units per pixel of the painted courier rig. Every drawing of Iri is measured against its head. */
const COURIER = 2.06 / 256
const CELL = [2.15, 4.2, 2.7, 3.9]
/** Species that are drawn larger or smaller than their rank. */
const LARGE = {
  17: 1.3,
  23: 1.35,
  25: 1.2,
  40: 1.12,
  41: 1.15,
  53: 1.4,
  56: 1.15,
  60: 1.2,
  68: 1.25,
  77: 1.4,
  11: 0.8,
  13: 0.95,
  20: 0.85,
  47: 1.05,
  54: 0.95,
  58: 0.9,
  61: 0.75,
  64: 0.95,
  65: 0.9,
  67: 0.75,
  72: 0.8,
  73: 0.8,
}

mkdirSync(to, { recursive: true })
if (!existsSync(`${to}/art`)) mkdirSync(`${to}/art`)
for (const f of readdirSync(`${from}/art`)) copyFileSync(`${from}/art/${f}`, `${to}/art/${f}`)
rmSync(`${to}/sets`, { recursive: true, force: true })

const pages = new Map()
async function page(id) {
  if (!pages.has(id)) {
    const { data, info } = await sharp(`${to}/art/${id}.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    pages.set(id, { data, w: info.width, h: info.height })
  }
  return pages.get(id)
}
/** Measures one cell: solid mass, coat centre and visible box. */
async function look(id, n, cols = 4) {
  const p = await page(id)
  const c = Math.floor(p.w / cols)
  const X = (n % cols) * c
  const Y = Math.floor(n / cols) * c
  let solid = 0
  let coat = 0
  let cx = 0
  let cy = 0
  const xs = new Uint32Array(c)
  const ys = new Uint32Array(c)
  for (let y = 0; y < c; y++)
    for (let x = 0; x < c; x++) {
      const i = ((Y + y) * p.w + X + x) * 4
      const [r, g, b, a] = [p.data[i], p.data[i + 1], p.data[i + 2], p.data[i + 3]]
      if (a < 180) continue
      solid++
      xs[x]++
      ys[y]++
      if (r < 105 && g < 105 && b > r - 4 && b > 34 && b < 135 && Math.abs(r - g) < 24) {
        coat++
        cx += x
        cy += y
      }
    }
  const at = (v, k) => {
    let s = 0
    for (let i = 0; i < c; i++) if ((s += v[i]) >= solid * k) return i
    return c - 1
  }
  return {
    c,
    rect: [X, Y, c, c],
    solid,
    coat: coat > 60 ? [cx / coat / c, cy / coat / c] : [0.5, 0.55],
    x0: at(xs, 0.1),
    x1: at(xs, 0.9),
    y0: at(ys, 0.06),
    y1: at(ys, 0.999),
  }
}
const r4 = (x) => Math.round(x * 1e4) / 1e4
function save(id, page, cell, frames, clips) {
  mkdirSync(`${to}/sets/${id}`, { recursive: true })
  writeFileSync(
    `${to}/sets/${id}/rig.json`,
    JSON.stringify({
      schema: 1,
      cell,
      clean: true,
      pixelsPerUnit: 1,
      pages: [`../../art/${page}.webp`],
      frames,
      clips,
    }),
  )
}
const strip = (names, fps = 8, loop = true) => ({ frames: names, fps, loop })

// Iri: every pose at the size of the painted courier.
const hero = [...Array(12).keys()]
  .flatMap((i) => [`old${i}`, `w${i}`])
  .concat(['t0', 't1', 't2', 't3', 't4', 't5', 'hero_move', 'hero_air', 'hero_quiet', 'hero_wall'])
await Promise.all(hero.map(page))
for (const id of hero) {
  const frames = {}
  const clips = {}
  for (let n = 0; n < 12; n++) {
    const q = await look(id, n)
    const k = heads[id][n].k
    frames[n] = {
      page: 0,
      rect: q.rect,
      pivot: [r4(q.coat[0]), r4((q.y1 + 1) / q.c)],
      size: r4((q.c * COURIER) / k),
      sockets: { body: [r4(q.coat[0]), r4(q.coat[1])], head: [r4(heads[id][n].x / q.c), r4(heads[id][n].y / q.c)] },
    }
    clips[n] = strip([String(n)])
  }
  save(id, id, frames[0].rect[2], frames, clips)
}

// Creatures: four drawings with the same body mass.
const bodies = {}
for (const e of enemies) {
  const id = `e${Math.floor(e.id / 3)}`
  const cell = CELL[e.rank] * (LARGE[e.id] ?? 1)
  const frames = {}
  let rest = 0
  for (let n = 0; n < 4; n++) {
    const q = await look(id, (e.id % 3) * 4 + n)
    if (!n) {
      rest = q.solid
      bodies[e.id] = [
        Math.max(0.8, r4(((q.x1 - q.x0) / q.c) * cell)),
        Math.max(0.8, r4(((q.y1 - q.y0) / q.c) * cell)),
        r4(cell),
      ]
    }
    const k = Math.min(1.32, Math.max(0.92, Math.sqrt(rest / q.solid)))
    frames[n] = {
      page: 0,
      rect: q.rect,
      pivot: [r4((q.x0 + q.x1) / 2 / q.c), r4((q.y1 + 1) / q.c)],
      size: r4(cell * k),
      sockets: {},
    }
  }
  save(`c${e.id}`, id, frames[0].rect[2], frames, {
    idle: strip(['0']),
    move: strip(['0', '1'], 6),
    tell: strip(['2']),
    attack: strip(['3']),
  })
}
writeFileSync('src/unbound/bodies.json', JSON.stringify(bodies) + '\n')

// Guardians: twelve drawings, and four of the last form.
for (let i = 0; i < 22; i++) {
  for (const [set, page0, first, count] of [
    [`b${i}`, `b${i}`, 0, 12],
    [`v${i}`, `evolve${Math.floor(i / 3)}`, (i % 3) * 4, 4],
  ]) {
    const frames = {}
    let rest = 0
    for (let n = 0; n < count; n++) {
      const q = await look(page0, first + n)
      rest ||= q.solid
      const k = Math.min(1.25, Math.max(0.94, Math.sqrt(rest / q.solid)))
      frames[n] = {
        page: 0,
        rect: q.rect,
        pivot: [r4((q.x0 + q.x1) / 2 / q.c), r4((q.y1 + 1) / q.c)],
        size: r4(k),
        sockets: {},
      }
    }
    const n = Object.keys(frames)
    save(set, page0, frames[0].rect[2], frames, {
      all: strip(n, 6, false),
      ...Object.fromEntries(n.map((x) => [x, strip([x])])),
    })
  }
}
// Effects, furnishings, relics and icons keep their cells.
for (const [id, rows, cols] of [...Array(11).keys()]
  .map((i) => [`fx${i}`, 3, 4])
  .concat([
    ['home', 3, 4],
    ['relic', 3, 4],
    ['arsenal', 3, 4],
    ['moth', 3, 4],
    ['visitors', 3, 3],
    ['mantles', 7, 4],
  ])) {
  const frames = {}
  for (let n = 0; n < rows * cols; n++) {
    const q = await look(id, n, cols)
    frames[n] = {
      page: 0,
      rect: q.rect,
      pivot: [0.5, id === 'home' || id === 'visitors' ? r4((q.y1 + 1) / q.c) : 0.5],
      sockets: {},
    }
  }
  const n = Object.keys(frames)
  save(
    id,
    id,
    frames[0].rect[2],
    frames,
    id.startsWith('fx')
      ? Object.fromEntries([0, 1, 2].map((r) => [String(r), strip(n.slice(r * 4, r * 4 + 4), 12, false)]))
      : id === 'mantles'
        ? Object.fromEntries([...Array(7).keys()].map((r) => [String(r), strip(n.slice(r * 4, r * 4 + 4), 9)]))
        : Object.fromEntries(n.map((x) => [x, strip([x])])),
  )
}
console.log('sets', readdirSync(`${to}/sets`).length, 'bodies', Object.values(bodies).slice(0, 6).join(' | '))
