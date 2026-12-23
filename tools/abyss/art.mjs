// Repacks the painted atlases of the Abyss kit for the game. The pictures stay as supplied: nothing is redrawn. Only the
// pale paper rim around the organs, which the preview shows as white boxes, is made transparent.
//   node tools/abyss/art.mjs <folder with the sharp package>
// Every circle gets one sheet with its own scenes, and the figures that appear everywhere share five sheets. The soft
// cut-outs receive their finished transparency here once, with the same arithmetic that the kit runs at every start.
import { createRequire } from 'node:module'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const sharp = createRequire(join(process.cwd(), process.argv[2] ?? '../ArtTools', 'package.json'))('sharp')
const from = '../Abyss/art'
const to = 'public/abyss'
rmSync(to, { recursive: true, force: true })
mkdirSync(to, { recursive: true })
const W = 512
const H = 341
/** One sheet per circle, in the order of the painter: src/abyss/cells.ts. */
const OWN = ['epics', 'vision0', 'vision1', 'vision2', 'vision3', 'vision4', 'vision5', 'chapels']
const SHARED = [
  'viscera',
  'organic',
  'relicArt',
  'flesh',
  'angel',
  'spirits',
  'wild',
  'beasts',
  'idols',
  'relics',
  'ledges',
]
const COLS = 4
const ROWS = 6
/** Passes of the kit that make a cut-out crisp: how often its alpha is multiplied, then laid over itself. */
const CRISP = { viscera: [3, 0], organic: [3, 0], relicArt: [3, 0], flesh: [3, 0], angel: [23, 2], spirits: [13, 2] }

/** How much of a pixel is the light, grey and half transparent rim of the cut-out. Bones and moths are opaque and stay. */
const ramp = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)))
function paper(r, g, b, a) {
  const lo = Math.min(r, g, b)
  return ramp(lo, 110, 165) * (1 - ramp(Math.max(r, g, b) - lo, 34, 70)) * (1 - ramp(a, 236, 250))
}

async function read(key) {
  const { data, info } = await sharp(`${from}/${key}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  if (info.width !== 1536 || info.height !== 1024) throw Error(`${key} is ${info.width}x${info.height}`)
  const c = CRISP[key]
  if (c) {
    const map = Uint8Array.from({ length: 256 }, (_, v) => {
      let a = (v / 255) ** c[0]
      for (let i = 0; i < c[1]; i++) a = 1 - (1 - a) ** 2
      return Math.round(a * 255)
    })
    for (let i = 3; i < data.length; i += 4) {
      if (key === 'viscera') data[i] = Math.round(data[i] * (1 - paper(data[i - 3], data[i - 2], data[i - 1], data[i])))
      data[i] = map[data[i]]
    }
  }
  return data
}
const cell = (data, i) => {
  const out = Buffer.alloc(W * H * 4)
  const x = (i % 3) * W
  const y = Math.floor(i / 3) * H
  for (let r = 0; r < H; r++) data.copy(out, r * W * 4, ((y + r) * 1536 + x) * 4, ((y + r) * 1536 + x + W) * 4)
  return out
}
async function sheet(name, cells, cols, rows, alpha) {
  const composite = cells.map((input, i) => ({
    input, raw: { width: W, height: H, channels: 4 }, left: (i % cols) * W, top: Math.floor(i / cols) * H,
  })) // prettier-ignore
  const base = sharp({
    create: { width: cols * W, height: rows * H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    limitInputPixels: false,
  })
  const img = base.composite(composite)
  await img
    .webp({ quality: 88, alphaQuality: 96, effort: 6, smartSubsample: true, exact: !alpha })
    .toFile(`${to}/${name}.webp`)
}
const own = await Promise.all(OWN.map(read))
for (let i = 0; i < 9; i++)
  await sheet(
    `circle-${i}`,
    own.map((d) => cell(d, i)),
    4,
    2,
    false,
  )
const all = []
for (const key of SHARED) {
  const d = await read(key)
  for (let i = 0; i < 9; i++) all.push(cell(d, i))
}
for (let p = 0; p * COLS * ROWS < all.length; p++)
  await sheet(`common-${p}`, all.slice(p * COLS * ROWS, (p + 1) * COLS * ROWS), COLS, ROWS, true)

// Two small drawings of every creature for the great migrations, which show hundreds of them at the size of a hand.
await import('../../src/abyss/kit/cast.js')
const S = 64
const swarm = []
for (const c of globalThis.Cast)
  for (const f of [0, 1]) {
    const [x, y, w, h] = c.frames[f].rect.map(Math.round)
    const input = await sharp(`${from}/${c.sheet}.webp`)
      .extract({ left: x, top: y, width: w, height: h })
      .resize(S, S, { fit: 'fill' })
      .png()
      .toBuffer()
    swarm.push({ input, left: ((c.id * 2 + f) % 16) * S, top: Math.floor((c.id * 2 + f) / 16) * S })
  }
await sharp({ create: { width: 16 * S, height: 7 * S, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(swarm)
  .webp({ quality: 86, alphaQuality: 92, effort: 6 })
  .toFile(`${to}/swarm.webp`)
for (const f of ['bell', 'crunch', 'splash', 'heartbeat', 'echoes']) copyFileSync(`${from}/${f}.wav`, `${to}/${f}.wav`)
writeFileSync(
  `${to}/sheets.json`,
  JSON.stringify({ own: OWN, shared: SHARED, cell: [W, H], cols: COLS, rows: ROWS }) + '\n',
)
console.log(readFileSync(`${to}/sheets.json`, 'utf8'))
