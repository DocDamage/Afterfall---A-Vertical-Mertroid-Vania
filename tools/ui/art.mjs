// Cuts the pictures of the interface out of the supplied menu and display designs.
//   node tools/ui/art.mjs <folder with the sharp package> <unpacked design folder>
// The designs hold their pictures inside code.html. Sample captions that were painted into some of them are covered: the left
// part of a scene always lies under the ink of the page, and the two marks on the right are filled from the same painting.
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const sharp = createRequire(join(process.cwd(), process.argv[2] ?? '../ArtTools', 'package.json'))('sharp')
const from = process.argv[3]
if (!from) throw Error('Name the folder with the unpacked designs')
const to = 'public/ui'
for (const d of ['scene', 'hud']) {
  rmSync(`${to}/${d}`, { recursive: true, force: true })
  mkdirSync(`${to}/${d}`, { recursive: true })
}

/** Every embedded picture by the first eight digits of its hash. */
const found = new Map()
let sheet = null
for (const d of readdirSync(from)) {
  if (d.startsWith('01_')) sheet = readFileSync(join(from, d, 'images/image_1.png'))
  const f = join(from, d, 'code.html')
  if (!existsSync(f)) continue
  for (const m of readFileSync(f, 'utf8').matchAll(/data:image\/[\w+.-]+;base64,([A-Za-z0-9+/=]+)/g))
    found.set(createHash('md5').update(m[0]).digest('hex').slice(0, 8), Buffer.from(m[1], 'base64'))
}
const INK = [8, 21, 28]
const ease = (v, a, b) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Scene: hash, and where the ink of the page ends, from fully covered to clear. */
const SCENES = {
  gate: ['d1ecaea2', 0, 0],
  nadir: ['0a969749', 0, 0],
  ferry: ['4265826f', 0, 0],
  mirror: ['575e5cc2', 0.3, 0.48],
  archive: ['6540f84b', 0.24, 0.42],
  tower: ['0c8747e7', 0.31, 0.44],
  foundry: ['e8861936', 0.38, 0.52],
  satchel: ['030e1143', 0.5, 0.68],
  cistern: ['22eccb1f', 0.425, 0.56],
  lake: ['5846e809', 0.18, 0.36],
  machine: ['099ad572', 0.36, 0.48],
  masks: ['e6fbcfca', 0.38, 0.54],
}
for (const [name, [id, a, b]] of Object.entries(SCENES)) {
  const { data, info } = await sharp(found.get(id)).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  const old = Buffer.from(data)
  const at = (x, y) => (y * w + x) * 3
  /** Lays another place of the same painting over a rectangle with a soft edge. */
  const fill = (x0, y0, x1, y1, soft, lead, src) => {
    for (let y = Math.max(0, y0 - soft); y < Math.min(h, y1 + soft); y++)
      for (let x = Math.max(0, x0 - lead); x < Math.min(w, x1 + soft); x++) {
        const k = ease(x, x0 - lead, x0) * (1 - ease(x, x1, x1 + soft)) * ease(y, y0 - soft, y0) * (1 - ease(y, y1, y1 + soft))
        const [sx, sy] = src(x, y)
        for (let c = 0; c < 3; c++) data[at(x, y) + c] = data[at(x, y) + c] * (1 - k) + old[at(sx, sy) + c] * k
      }
  } // prettier-ignore
  if (name === 'ferry') fill(1062, -99, 1475, 262, 46, 190, (x, y) => [w - 1 - x, y])
  if (name === 'cistern') fill(1326, -30, 1420, 34, 10, 10, (x, y) => [x - 62, y])
  if (b)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const k = ease(x / w, a, b)
        for (let c = 0; c < 3; c++) data[at(x, y) + c] = INK[c] * (1 - k) + data[at(x, y) + c] * k
      }
  await sharp(data, { raw: { width: w, height: h, channels: 3 } }).webp({ quality: 84, effort: 6 }).toFile(`${to}/scene/${name}.webp`)
} // prettier-ignore

// The display: the sheet of skin with its hearts, an empty channel, and the fluid that is laid into it.
const [X0, X1, Y0, Y1] = [86, 746, 201, 227]
const FLUID = [203, 223]
{
  const { data, info } = await sharp(sheet).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const w = info.width
  const lit = Buffer.alloc((500 - 90) * (FLUID[1] - FLUID[0]) * 4)
  for (let y = FLUID[0]; y < FLUID[1]; y++)
    data.copy(lit, (y - FLUID[0]) * 410 * 4, (y * w + 90) * 4, (y * w + 500) * 4)
  for (let y = Y0 - 7; y < Y1 + 3; y++)
    for (let x = X0; x < X1; x++) {
      const i = (y * w + x) * 4
      const k = 0.985 * Math.min(ease(y, Y0 - 7, Y0 - 2), 1 - ease(y, Y1 - 2, Y1 + 3), ease(x, X0 - 1, X0 + 4), 1 - ease(x, X1 - 5, X1))
      for (let c = 0; c < 3; c++) data[i + c] = data[i + c] * (1 - k) + [23, 16, 15][c] * k
    } // prettier-ignore
  await sharp(data, { raw: { width: w, height: info.height, channels: 4 } }).webp({ quality: 88, alphaQuality: 92, effort: 6 }).toFile(`${to}/hud/vellum.webp`) // prettier-ignore
  await sharp(lit, { raw: { width: 410, height: FLUID[1] - FLUID[0], channels: 4 } }).removeAlpha().resize(660, 26, { fit: 'fill' }).webp({ quality: 86, effort: 6 }).toFile(`${to}/hud/soul.webp`) // prettier-ignore
}
for (const [name, id] of [
  ['bell', '64856bda'],
  ['dash', 'd8656c2f'],
  ['hook', '50b67ed8'],
  ['socket', '7ab6329e'],
])
  await sharp(found.get(id)).webp({ quality: 92, alphaQuality: 100, effort: 6 }).toFile(`${to}/hud/${name}.webp`)
console.log('Wrote', readdirSync(`${to}/scene`).length + readdirSync(`${to}/hud`).length, 'pictures')
