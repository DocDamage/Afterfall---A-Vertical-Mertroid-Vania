// Builds the full-size rigs of Iri. The painted sets of Afterfall and the Living World hold every pose at half the
// size of the base rig. The same drawings exist at full size on the Unbound pages, so these rigs keep every clip name,
// length and phase and only point at the larger pictures. Each frame is fitted to the head of the base rig.
// The page with the everyday poses is cut from the original artwork. Run: node tools/unbound/hero.mjs [sharp folder]
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const lib = createRequire(join(process.cwd(), process.argv[2] ?? '../ArtTools', 'package.json'))
const sharp = lib('sharp')
const { pose, weapons } = createRequire(import.meta.url)('../../../Character Overhaul/tools/motion.cjs')
const from = '../Character Overhaul/cuts/hero_life'
const to = 'public/painted/sharp'
const read = (p) => JSON.parse(readFileSync(p, 'utf8'))
const r4 = (x) => Math.round(x * 1e4) / 1e4
/** World size of one game pixel in the expansion rigs, as in src/view/after.ts. */
const K = 0.016

rmSync(to, { recursive: true, force: true })
mkdirSync(to, { recursive: true })

// Everyday poses, unscaled.
const CELL = 344
/** World units per pixel: the standing figure is 327 pixels and 1.66 units tall. */
const UNIT = 1.66 / 327
/** Middle of the head on each cut, in parts of its width and height. */
const HEAD = [[0.56, 0.1], [0.66, 0.1], [0.68, 0.17], [0.62, 0.1], [0.67, 0.1], [0.7, 0.1], [0.88, 0.1], [0.72, 0.1], [0.74, 0.1], [0.73, 0.1], [0.62, 0.1], [0.62, 0.1]] // prettier-ignore
const life = {}
const parts = []
for (let n = 0; n < 12; n++) {
  const file = `${from}/${n}.png`
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let cx = 0
  let cy = 0
  let coat = 0
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]]
    if (a < 180 || !(r < 105 && g < 105 && b > r - 4 && b > 34 && b < 135 && Math.abs(r - g) < 24)) continue
    coat++
    cx += (i / 4) % info.width
    cy += Math.floor(i / 4 / info.width)
  }
  const left = Math.round((CELL - info.width) / 2)
  const top = CELL - info.height - 6
  const X = (n % 4) * CELL
  const Y = Math.floor(n / 4) * CELL
  parts.push({ input: file, left: X + left, top: Y + top })
  const body = [r4((left + cx / coat) / CELL), r4((top + cy / coat) / CELL)]
  life[n] = {
    rect: [X, Y, CELL, CELL], pivot: [body[0], r4((top + info.height) / CELL)], size: r4(CELL * UNIT),
    sockets: { body, head: [r4((left + HEAD[n][0] * info.width) / CELL), r4((top + HEAD[n][1] * info.height) / CELL)] },
  } // prettier-ignore
}
await sharp({ create: { width: CELL * 4, height: CELL * 3, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(parts).webp({ quality: 95, alphaQuality: 100, effort: 5 }).toFile(`${to}/life.webp`) // prettier-ignore

const sets = new Map([['hero_life', { page: '../../life.webp', frames: life }]])
/** One drawing of a source sheet. */
function drawing([sheet, n]) {
  const id = sheet.startsWith('iri_') ? `old${weapons.indexOf(sheet.slice(4))}` : sheet
  if (!sets.has(id)) sets.set(id, { page: `../../../../unbound/art/${id}.webp`, frames: read(`public/unbound/sets/${id}/rig.json`).frames }) // prettier-ignore
  const s = sets.get(id)
  const f = s.frames[n]
  if (!f) throw new Error(`${sheet} has no drawing ${n}`)
  const { head, body } = f.sockets
  const on = (t) => [r4(head[0] + (body[0] - head[0]) * t), r4(head[1] + (body[1] - head[1]) * t)]
  return { page: s.page, name: `${id}.${n}`, rect: f.rect, pivot: f.pivot, size: f.size, sockets: { head, body, scarf: on(0.28), hip: on(1.25) } } // prettier-ignore
}
/** Quiet poses that are held for long. They breathe slowly instead of changing eight times a second. */
const SLOW = {
  sit: [1, [['hero_quiet', 4], ['hero_quiet', 4], ['hero_quiet', 4], ['hero_quiet', 5]]], sleep: [1, [['hero_quiet', 6]]], dream: [1, [['hero_quiet', 6]]],
  journal: [1, [['hero_quiet', 1], ['hero_quiet', 1], ['hero_quiet', 0]]], read: [1, [['hero_quiet', 0], ['hero_quiet', 0], ['hero_quiet', 0], ['hero_quiet', 1]]],
  wind: [2, [['hero_life', 7], ['hero_life', 7], ['hero_life', 7], ['hero_life', 5]]], reflection: [1, [['hero_move', 0], ['hero_move', 2]]], breath: [2, [['hero_move', 1], ['hero_move', 0]]],
  brink: [2, [['hero_move', 3], ['hero_move', 3], ['hero_move', 0]]], piano: [2, [['hero_life', 3]]], climb: [6, [['hero_wall', 5], ['hero_wall', 6]]], telescope: [8, [['hero_life', 5], ['hero_life', 0], ['hero_life', 0], ['hero_life', 0], ['hero_life', 5]]],
} // prettier-ignore
let count = 0
for (const [group, ids] of [['living', ['iri_quiet', ...weapons.map((w) => `iri_${w}`)]]])
  for (const id of ids) {
    const old = read(`public/painted/${group}/${id}/rig.json`)
    const pages = []
    const frames = {}
    const clips = {}
    for (const [name, c] of Object.entries(old.clips)) {
      const slow = id === 'iri_quiet' ? SLOW[name] : undefined
      const list = slow ? slow[1] : c.frames.map((_, i) => pose(id, name, c, i))
      const keep = { ...c, ...(slow ? { fps: slow[0] } : {}), frames: list.map((q) => {
        const { page, name: key, ...f } = drawing(q)
        if (!pages.includes(page)) pages.push(page)
        frames[key] ??= { page: pages.indexOf(page), ...f }
        return key
      }) } // prettier-ignore
      clips[name] = keep
    }
    const dir = `${to}/${group}/${id}`
    mkdirSync(dir, { recursive: true })
    const cell = 304
    writeFileSync(`${dir}/rig.json`, JSON.stringify({ schema: 1, id, cell, clean: true, pixelsPerUnit: cell * K, facing: 'right', pages, frames, clips })) // prettier-ignore
    for (const p of pages) if (!existsSync(join(dir, p))) throw new Error(`${dir}: ${p}`)
    count += Object.keys(clips).length
  }
console.log('rigs', 13, 'clips', count)
