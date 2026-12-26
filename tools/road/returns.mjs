/** Repack the project owner's Aseprite and PNG animation packs. Run from game with
 * 7-Zip and Aseprite on PATH. Originals stay outside the public asset directory.
 * Use --verify for a byte comparison with the installed WebP and frame data. */
import { execFileSync } from 'node:child_process'
import sources from './return-sources.json' with { type: 'json' }
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const sharp = createRequire(resolve('../ArtTools/package.json'))('sharp')
sharp.cache(false)

const base = 'reports/atlas/repack/'
const inputRoot = resolve('../pixel and glitch enemies')
fs.mkdirSync(base, { recursive: true })
const actors = {}
for (const [k, { zip, file, scale }] of Object.entries(sources)) {
  const from = base + k + (file.endsWith('.png') ? '.png' : '.aseprite')
  if (!fs.existsSync(from))
    fs.writeFileSync(
      from,
      execFileSync('7z', ['e', '-so', resolve(inputRoot, zip), file.replaceAll('/', '\\')], {
        maxBuffer: 150 * 1024 * 1024,
        windowsHide: true,
      }),
    )
  if (file.endsWith('.png')) {
    const { width } = await sharp(from).metadata()
    actors[k] = { from, n: width / 64, strip: true }
  } else {
    const p = base + k
    if (!fs.existsSync(p + '.json') || !fs.existsSync(p + '.png')) {
      const scaleArgs = scale === 1 ? [] : ['--scale', String(scale)]
      execFileSync(
        'aseprite',
        [
          '-b',
          resolve(from),
          ...scaleArgs,
          '--sheet-columns',
          '12',
          '--sheet',
          resolve(p + '.png'),
          '--format',
          'json-array',
          '--data',
          resolve(p + '.json'),
        ],
        { windowsHide: true },
      )
    }
    const { frames } = JSON.parse(fs.readFileSync(p + '.json', 'utf8'))
    const spans = JSON.parse(fs.readFileSync('tools/road/return-ranges.json', 'utf8'))[k]
    actors[k] = {
      frames: frames.map(({ frame: { x, y, w, h } }) => ({ left: x, top: y, width: w, height: h })),
      tags: spans,
      dur: frames.map((f) => f.duration),
      from: p + '.png',
    }
  }
}
function src(k) {
  const a = actors[k]
  return [
    a.from,
    a.strip ? Array.from({ length: a.n }, (_, i) => ({ left: i * 64, top: 0, width: 64, height: 64 })) : a.frames,
  ]
}
const verify = process.argv.includes('--verify')
function output(name, data) {
  if (verify) {
    if (!fs.readFileSync(name).equals(Buffer.from(data))) throw Error('Packed data differs from ' + name)
  } else fs.writeFileSync(name, data)
}
// Each numbered range refers to an original Aseprite frame tag or a strip on an authored sheet.
const cast = [
  ['2-0', 1, 8, 20, 19],
  ['20-0', 5, 15, 21, 12],
  ['4-0', 5, 12, 26, 17],
  ['5-0', 5, 9, 25, 12],
  ['1-0', 1, 9, 21, 14],
  ['18-1', 1, 2, 1, 3],
  ['19-0', 1, 3, 1, 5],
  ['21-0', 5, 11, 23, 14],
  ['3-0', 1, 13, 21, 16],
  ['18-0', 1, 2, 1, 3],
  ['18-2', 1, 3, 1, 2],
  ['24-0', 0, 2, 7, 14],
  ['23-0', 0, 2, 3, 4],
  ['25-1', [0, 9]],
  ['26-0', [0, 15], [47, 66], [0, 4], [70, 84]],
  ['9-0', 0, 1, 4],
  ['9-1', 0, 1, 4],
  ['9-2', 0, 1, 2],
  ['9-3', 0, 3, 5],
  ['10-9', 0, 1, 2],
  ['8-3', [0, 7], [20, 27]],
  ['8-6', [0, 7], [20, 29]],
  ['8-12', [0, 7], [10, 17]],
  ['7-4', [0, 13], [18, 27]],
  ['23-1', 0, 2, 3],
  ['10-0', 0, 1],
  ['10-2', 0, 1],
  ['10-7', 0, 1],
  ['12-7'],
  ['12-1'],
  ...[
    '16-36',
    '16-2',
    '16-3',
    '17-4',
    '16-15',
    '16-4',
    '16-18',
    '17-32',
    '16-7',
    '17-26',
    '16-17',
    '16-19',
    '16-26',
    '17-7',
    '17-30',
    '16-14',
    '17-0',
    '17-40',
    '0-1',
    '0-5',
    '0-9',
    '0-13',
    '16-9',
    '17-39',
    '17-2',
    '16-28',
    '16-37',
  ].map((k) => [k]),
  ...Array.from({ length: 9 }, (_, i) => ['east-' + i]),
]
const book = [],
  ins = [],
  limit = 2048
let x = 2,
  y = 2,
  bottom = 2,
  page = 0
async function flush() {
  const out = 'public/road/returns-' + page + '.webp'
  const image = await sharp({ create: { width: limit, height: bottom, channels: 4, background: '#00000000' } })
    .composite(ins)
    .webp({ lossless: true, effort: 4 })
    .toBuffer()
  output(out, image)
  console.log(out, limit, bottom)
  page++
  x = y = bottom = 2
  ins.length = 0
}
for (const [id, [k, idle, attack, hurt, heavy]] of cast.entries()) {
  // Leave all previous frames on their original pages for existing media installations.
  if (k === 'east-0') await flush()
  const [file, frames] = src(k),
    v = actors[k],
    raw = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height, channels } = raw.info
  const cache = new Map()
  const pose = async (i) => {
    if (cache.has(i)) return cache.get(i)
    const r = frames[i]
    let l = r.width,
      t = r.height,
      u = -1,
      b = -1
    for (let z = 0; z < r.height; z++)
      for (let a = 0; a < r.width; a++) {
        if (raw.data[((z + r.top) * width + r.left + a) * 4 + 3] < 4) continue
        l = Math.min(a, l)
        t = Math.min(z, t)
        u = Math.max(a, u)
        b = Math.max(b, z)
      }
    if (u < 0 || b < 0) {
      console.log('empty', id, i)
      cache.set(i, null)
      return null
    }
    const w = u - l + 1,
      h = b - t + 1
    if (x + w + 2 > limit) {
      x = 2
      y = bottom
    }
    if (y + h + 2 > limit) await flush()
    const input = await sharp(raw.data, { raw: { width, height, channels } })
      .extract({ left: r.left + l, top: r.top + t, width: w, height: h })
      .png()
      .toBuffer()
    ins.push({ input, left: x, top: y })
    const a = [page, x, y, w, h, l, t, v.dur?.[i] ?? 115]
    x += w + 3
    bottom = Math.max(bottom, y + h + 3)
    cache.set(i, a)
    return a
  }
  const clips = []
  for (const sel of [idle, attack, hurt, heavy]) {
    if (sel == null && clips.length) {
      clips.push([])
      continue
    }
    const [start, end] = sel == null ? [0, frames.length - 1] : typeof sel === 'number' ? v.tags[sel].slice(1) : sel
    const list = []
    for (let f = start; f <= end; f++) {
      const p = await pose(f)
      if (p) list.push(p)
    }
    clips.push(list)
  }
  const mid = clips[0],
    mean = (f) => Math.round(mid.reduce((s, v) => s + f(v), 0) / mid.length)
  const ox = mean((a) => a[5] + a[3] / 2),
    oy = Math.max(...mid.map((a) => a[6] + a[4])),
    high = mean((a) => a[4])
  console.log(id, k, ox, oy, mean((a) => a[3]) + 'x' + high, clips.map((a) => a.length).join('/'))
  if (!high) throw Error('empty ' + k)
  book.push([ox, oy, high, clips])
}
await flush()
output('src/view/returns.json', JSON.stringify(book) + '\n')
