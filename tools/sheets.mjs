// Preview sheets of every painted figure, cut from the same files and tables that the game draws from.
// They replace LivingWorld/review/Motion.jpg and Afterfall/review/Motion.jpg, which show the first, flat drawings.
//   node tools/sheets.mjs [name …]
import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative } from 'node:path'
import { bosses, enemies, travel } from '../src/unbound/kit/content.mjs'

const sharp = createRequire(new URL('../../ArtTools/package.json', import.meta.url))('sharp')
const OUT = 'docs/previews'
const only = process.argv.slice(2)
const BG = '#24313f'
const FAMILY = ['Scythe', 'Fangs', 'Cleaver', 'Whip', 'Greatsword', 'Spear', 'Bells', 'Grimoire', 'Gauntlets', 'Thread', 'Hourglass', 'Razor', 'Unwritten', 'Serpent', 'Devourer', 'Midas', 'Leviathan', 'Prophet', 'Labyrinth', 'Double', 'Zero', 'Paradox', 'Letter', 'Scarf'] // prettier-ignore
const xml = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])

const tables = new Map()
const table = (rig) => {
  if (!tables.has(rig)) tables.set(rig, JSON.parse(readFileSync(`public/${rig}/rig.json`, 'utf8')))
  return tables.get(rig)
}
const used = new Set()
const pixels = new Map()
const raw = (file) => {
  if (!pixels.has(file)) pixels.set(file, sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }))
  return pixels.get(file)
}
/** The painted part of a cell, as shares of the cell. */
async function filled(rig, name) {
  const f = table(rig).frames[name]
  if (!f) throw new Error(`${rig} has no ${name}`)
  const { data, info } = await raw(join('public', rig, table(rig).pages[f.page]))
  const [x, y, w, h] = f.rect
  let [a, b, c, d] = [w, h, 0, 0]
  for (let v = 0; v < h; v += 2)
    for (let u = 0; u < w; u += 2)
      if (data[((y + v) * info.width + x + u) * 4 + 3] > 24) [a, b, c, d] = [Math.min(a, u), Math.min(b, v), Math.max(c, u + 2), Math.max(d, v + 2)] // prettier-ignore
  return a < c ? [a / w, b / h, Math.min(1, c / w), Math.min(1, d / h)] : [0, 0, 1, 1]
}
/** One drawing, cut to `box` so that all drawings of a row keep the same scale and foot line. */
async function tile(rig, name, size, box) {
  const t = table(rig)
  const f = t.frames[name]
  const file = join('public', rig, t.pages[f.page])
  used.add(relative('public', file).replaceAll('\\', '/'))
  const [x, y, w, h] = f.rect
  const [l, u] = [Math.floor(box[0] * w), Math.floor(box[1] * h)]
  const [W0, H0] = [Math.min(w, Math.ceil(box[2] * w)) - l, Math.min(h, Math.ceil(box[3] * h)) - u]
  const k = (size - 6) / Math.max(W0, H0)
  const [W, H] = [Math.max(1, Math.round(W0 * k)), Math.max(1, Math.round(H0 * k))]
  const buf = await sharp(file).extract({ left: x + l, top: y + u, width: W0, height: H0 }).resize(W, H, { kernel: 'lanczos3' }).png().toBuffer() // prettier-ignore
  return { buf, W, H, dy: size - H }
}
/** Frames of a clip without repeats, evenly spread. */
function pick(rig, clip, n) {
  const t = table(rig)
  const c = t.clips?.[clip]
  if (!c) throw new Error(`${rig} has no clip ${clip}`)
  const list = (c.frames ?? c).map((q) => (typeof q === 'string' ? q : (q.frame ?? q.f ?? q[0])))
  const seen = new Set()
  const own = list.filter((q) => {
    const f = t.frames[q]
    const k = `${f.page}/${f.rect}`
    return !seen.has(k) && seen.add(k)
  })
  return own.length <= n ? own : Array.from({ length: n }, (_, i) => own[Math.round((i * (own.length - 1)) / (n - 1))])
}
/** Rows of `[label, [[rig, frame], …]]`. Several short rows share one line. */
async function sheet(name, title, rows, { size = 150, width = 2100 } = {}) {
  if (only.length && !only.includes(name)) return
  const parts = []
  const text = []
  let [x, y] = [16, 64]
  for (const [label, cells] of rows) {
    const w = cells.length * size
    if (x > 16 && x + w > width) {
      x = 16
      y += size + 34
    }
    let [cx, cy] = [x, y]
    const fill = await Promise.all(cells.map(([rig, f]) => filled(rig, f)))
    const box = [0, 1, 2, 3].map((i) => Math[i < 2 ? 'min' : 'max'](...fill.map((b) => b[i])))
    for (const [rig, frame] of cells) {
      if (cx + size > width) {
        cx = 16
        cy += size + 6
      }
      const q = await tile(rig, frame, size, box)
      parts.push({ input: q.buf, left: cx + Math.floor((size - q.W) / 2), top: cy + q.dy })
      cx += size
    }
    text.push(`<text x="${x + 4}" y="${cy + size + 18}" font-size="15" fill="#f1dfae" font-family="Segoe UI, Arial">${xml(label)}</text>`) // prettier-ignore
    y = cy
    x = cx + 22
  }
  const height = y + size + 40
  text.push(`<text x="18" y="40" font-size="26" fill="#fff" font-family="Georgia, serif">${xml(title)}</text>`)
  parts.push({ input: Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">${text.join('')}</svg>`) }) // prettier-ignore
  const to = `${OUT}/${name}.jpg`
  mkdirSync(dirname(to), { recursive: true })
  await sharp({ create: { width, height, channels: 3, background: BG } }).composite(parts).jpeg({ quality: 88 }).toFile(to) // prettier-ignore
  console.log(to, `${width}x${height}`, `${parts.length - 1} drawings`)
}
const range = (n, from = 0) => Array.from({ length: n }, (_, i) => String(from + i))
const clips = (rig, list, n) => list.map((c) => [c, pick(rig, c, n).map((f) => [rig, f])])
const folders = (p, re) => readdirSync(`public/${p}`).filter((f) => re.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })) // prettier-ignore

const { CLEAN, painted } = await import('../src/view/painted.ts')
const actor = (id) => painted(`actors/${id}`)
const after = (id) => painted(`afterfall/${id}`)
const live = (id) => `painted/sharp/living/${id}`
const cut = (rig, list) => list.map((f) => [rig, f])

const courier = actor('courier')
await sheet('Courier', 'Iri: standing, moving, reacting and the four first weapons', clips(courier, Object.keys(table(courier).clips), 4), { size: 120, width: 2600 }) // prettier-ignore
const weapons = folders('painted/sharp/living', /^iri_/).filter((f) => f !== 'iri_quiet')
await sheet('Motion', 'Living World: weapon gestures and movement (replaces LivingWorld/review/Motion.jpg)', weapons.map((f) => [f.slice(4), ['draw', 'victory', 'phantom', 'surf', 'vault'].map((c) => [live(f), pick(live(f), c, 3)[1] ?? pick(live(f), c, 3)[0]])]), { size: 170 }) // prettier-ignore
const quiet = live('iri_quiet')
await sheet('Quiet', 'Living World: quiet gestures and reactions', clips(quiet, Object.keys(table(quiet).clips), 4))
const poses = (from, to) => FAMILY.slice(from, to).map((w, k) => { const i = k + from; const rig = `unbound/sets/${i < 12 ? `old${i}` : `w${i - 12}`}`; return [w, cut(rig, Object.keys(table(rig).frames).slice(0, 12))] }) // prettier-ignore
await sheet('Afterfall', 'Afterfall: rest, strikes, techniques and supers of the eight later weapons (replaces Afterfall/review/Motion.jpg)', poses(4, 12), { size: 172 }) // prettier-ignore
await sheet('Weapons', 'Unbound: twelve poses for each of the 24 weapon families', poses(0, 24), { size: 172 })
await sheet('Techniques', 'Unbound: body poses and the sixteen traversal techniques', [...['hero_quiet', 'hero_move', 'hero_air', 'hero_wall'].map((s) => [s.slice(5), cut(`unbound/sets/${s}`, range(12).filter((f) => table(`unbound/sets/${s}`).frames[f] && !(s === 'hero_wall' && f === '9')))]), ...travel.map((n, i) => [n, cut(`unbound/sets/t${Math.floor(i / 3)}`, range(4, (i % 3) * 4))])], { size: 172 }) // prettier-ignore
const FORMS = folders('painted/afterfall', /^form_/)
await sheet('Forms', 'Transformations: mantle, head and body of the seven forms', FORMS.map((f) => [f.slice(5), ['mantle', 'head', 'torso'].flatMap((c) => pick(after(f), c, 3).map((q) => [after(f), q]))])) // prettier-ignore
await sheet('Cast', 'Residents, travellers and visitors', [...folders('painted/afterfall', /^npc_/).map((f) => [f.slice(4), Object.keys(table(after(f)).frames).filter((_, i) => i % 4 === 0).map((q) => [after(f), q])]), ...folders('painted/afterfall', /^event_/).map((f) => [f.slice(6), pick(after(f), Object.keys(table(after(f)).clips)[0], 3).map((q) => [after(f), q])]), ...folders('painted/afterfall', /^crowd_/).map((f) => [f, Object.keys(table(after(f)).frames).filter((_, i) => i % 4 === 0).map((q) => [after(f), q])]), ['visitors', range(9).map((f) => ['unbound/sets/visitors', f])]]) // prettier-ignore
const LORDS = ['limbo', 'lust', 'gluttony', 'greed', 'wrath', 'heresy', 'violence', 'fraud', 'treachery', 'nadir', 'refraction', 'tidal', 'echo', 'reaper', 'courier'] // prettier-ignore
const BASE = folders('painted/actors', /./).filter((b) => !LORDS.includes(b))
await sheet('Enemies', 'Enemies, residents and first weapons of the nine circles', BASE.map((b) => [b, [...new Set(Object.keys(table(actor(b)).clips).slice(0, 6).flatMap((c) => pick(actor(b), c, 2)))].slice(0, 6).map((f) => [actor(b), f])])) // prettier-ignore
await sheet('Creatures', 'Unbound: 114 creatures, standing and striking', enemies.map((e, i) => [e.name, ['idle', 'attack'].map((c) => [`unbound/sets/c${i}`, pick(`unbound/sets/c${i}`, c, 1)[0]])]), { size: 132 }) // prettier-ignore
await sheet('Guardians', 'Guardians: poses and last forms', bosses.map((b, i) => [b.name, [...[0, 4, 8].map((f) => [`unbound/sets/b${i}`, String(f)]), ...[0, 2].map((f) => [`unbound/sets/v${i}`, String(f)])]]), { size: 200 }) // prettier-ignore
if (!CLEAN.actors.every((id) => LORDS.includes(id)))
  throw new Error('An enemy has a finished copy: check the list of guardians')
const old = [...used].filter((f) => !/^(painted|unbound)\//.test(f))
if (old.length) throw new Error(`Not painted: ${old.join(', ')}`)
console.log(`${used.size} painted pages were read, none from the replaced folders.`)
