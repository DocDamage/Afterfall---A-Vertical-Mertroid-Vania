// Finishes painted cut-outs whose supplied transparency is faulty. The drawings themselves are not repainted.
//   node tools/unbound/clean.mjs [--try OUT] [name …]
// Three faults are repaired: bodies that are only three quarters opaque, white paper that stayed between limbs, and white
// that is mixed into the outline. Run it after art.mjs and mend.mjs. Supplied files are read from ../Unbound and
// public/painted. Results go to public/unbound/art (a derived folder) and to the new folder public/painted/clean.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname } from 'node:path'

const sharp = createRequire(new URL('../../../ArtTools/package.json', import.meta.url))('sharp')
/**
 * `solid`: share of the body that may stay translucent before the alpha curve ends. `lo` and `sat`: from which brightness and
 * up to which colourfulness a patch counts as paper. `area`: size from which an enclosed patch is removed. `rim`: outline
 * in pixels from which white is taken out. `zones`: other limits for a part of the page. `haze`: brightness from which a pale, half transparent veil is dropped; `veil`: up to
 * which colourfulness. `line`: removes a frame line around the cell.
 */
const JOBS = {
  // The golden blast of the second super drawing is paint; the glow around the first one hides more paper.
  old1: { lo: 226, sat: 18, area: 14, rim: 2, again: true, zones: [{ box: [512, 512, 768, 768], lo: 222, sat: 70 }, { box: [908, 512, 1024, 768], lo: 256, sat: 0 }] }, // prettier-ignore
  b2: { solid: 0.18, lo: 178, sat: 46, area: 40, rim: 3 },
  b3: { solid: 0.18, lo: 178, sat: 46, area: 40, rim: 3 },
  b5: { solid: 0.18, lo: 200, sat: 30, area: 60, rim: 2 },
  b6: { solid: 0.18, lo: 200, sat: 30, area: 60, rim: 2 },
  b7: { solid: 0.18, lo: 200, sat: 30, area: 60, rim: 2 },
  b8: { solid: 0.18, lo: 236, sat: 12, area: 60, rim: 1 },
  e0: { solid: 0.18, lo: 205, sat: 26, area: 30, rim: 2 },
  e13: { lo: 214, sat: 26, area: 40, rim: 2 },
}
const PAPER = { haze: 165, lo: 232, sat: 14, area: 40, rim: 2 }
for (const k of [
  'e18',
  'e35',
  'e9',
  'e37',
  'e25',
  'e14',
  'b16',
  'b15',
  'b10',
  'b11',
  'b12',
  'b13',
  'b17',
  'b19',
  'visitors',
])
  JOBS[k] = { ...PAPER }
for (const k of ['b20', 't3', 'w5']) JOBS[k] = { solid: 0.12 }
JOBS.e13 = { ...JOBS.e13, haze: 165 }
JOBS.e14 = { haze: 165, veil: 22, lo: 214, sat: 24, area: 40, rim: 2 }
JOBS.b13 = { ...PAPER, haze: 175, veil: 12 }
const ACTORS = {
  b10: 'refraction',
  b11: 'tidal',
  b12: 'echo',
  b13: 'reaper',
  b2: 'gluttony',
  b3: 'greed',
  b5: 'heresy',
  b6: 'violence',
  b7: 'fraud',
  b8: 'treachery',
}
for (const [k, a] of Object.entries(ACTORS)) JOBS[`actors/${a}`] = { ...JOBS[k], k: 1.68 }
for (const [k, a] of Object.entries({ b15: 'cathedral', b16: 'angel', b17: 'distance', b19: 'archivist', b20: 'ninth' })) JOBS[`afterfall/boss_${a}`] = { ...JOBS[k], k: 1.68 } // prettier-ignore
JOBS['afterfall/event_ghost'] = { line: true }
JOBS['afterfall/boss_unborn'] = { line: true }
JOBS['afterfall/npc_bellspring'] = { ...PAPER, line: true }
for (const k of ['npc_balcony', 'npc_root', 'form_wrath', 'form_envy']) JOBS[`afterfall/${k}`] = { ...PAPER }
JOBS.b18 = { line: true }
JOBS.old5 = { haze: 150, veil: 60, lo: 238, sat: 10, area: 60, rim: 1 }
JOBS.old6 = {
  haze: 150,
  veil: 48,
  lo: 238,
  sat: 10,
  area: 60,
  rim: 2,
  zones: [
    { box: [627, 512, 768, 768], lo: 256, sat: 0 },
    { box: [896, 512, 1024, 768], lo: 256, sat: 0 },
  ],
}
JOBS.e7 = { haze: 150, veil: 60, lo: 232, sat: 14, area: 40, rim: 2 }
JOBS['afterfall/event_invader'] = { haze: 165, lo: 214, sat: 26, area: 20, rim: 2 }

const args = process.argv.slice(2)
const test = args[0] === '--try' ? args.splice(0, 2)[1] : ''
const names = args.length ? args : Object.keys(JOBS)

export async function finish(file, o) {
  const { data: p, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: W, height: H } = info
  const n = W * H
  const lo = (i) => Math.min(p[i * 4], p[i * 4 + 1], p[i * 4 + 2])
  const hi = (i) => Math.max(p[i * 4], p[i * 4 + 1], p[i * 4 + 2])
  const near = (i) => [i % W ? i - 1 : -1, (i + 1) % W ? i + 1 : -1, i - W, i + W].filter((k) => k >= 0 && k < n)
  const done = { haze: 0, solid: 0, paper: 0, outline: 0, line: 0 }
  if (o.line) {
    // A thin line with nothing on either side, longer than any stroke of a drawing.
    const alpha = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : p[(y * W + x) * 4 + 3])
    const gone = []
    for (const [w, h, at] of [
      [W, H, (x, y) => [x, y]],
      [H, W, (y, x) => [x, y]],
    ])
      // prettier-ignore
      for (let v = 0; v < h; v++)
        for (let u = 0, run = []; u <= w; u++) {
          const [x, y] = at(u, v)
          const side = w === W && at(1, 0)[0] === 1 ? alpha(x, y - 3) + alpha(x, y + 3) : alpha(x - 3, y) + alpha(x + 3, y)
          if (u < w && alpha(x, y) > 3 && alpha(x, y) < 200 && side < 24) run.push(y * W + x)
          else {
            if (run.length > 36) gone.push(...run)
            run = []
          }
        }
    for (const i of gone) {
      p[i * 4 + 3] = 0
      done.line++
    }
  }
  if (o.solid) {
    const count = new Uint32Array(256)
    let sum = 0
    for (let i = 0; i < n; i++)
      if (p[i * 4 + 3] >= 100) {
        count[p[i * 4 + 3]]++
        sum++
      }
    let top = 100
    for (let t = 0; top < 255 && (t += count[top]) < sum * o.solid;) top++
    for (let i = 0; i < n; i++) {
      const a = p[i * 4 + 3]
      if (!a) continue
      p[i * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, (a - 34) / (top - 34))))
      if (a < 250 && p[i * 4 + 3] === 255) done.solid++
    }
  }
  const zone = (i) => o.zones?.find(({ box: [a, b, c, d] }) => i % W >= a && i % W < c && i >= b * W && i < d * W)
  if (o.haze)
    for (let i = 0; i < n; i++)
      if (
        !(zone(i)?.lo > 255) &&
        p[i * 4 + 3] > 0 &&
        p[i * 4 + 3] < 236 &&
        lo(i) >= o.haze &&
        hi(i) - lo(i) <= (o.veil ?? 34)
      ) {
        p[i * 4 + 3] = 0
        done.haze++
      }
  const paper = () => {
    const seen = new Uint8Array(n)
    const is = (i) => {
      const z = zone(i) ?? o
      return lo(i) >= z.lo && hi(i) - lo(i) <= z.sat
    }
    for (let s = 0; s < n; s++) {
      if (seen[s] || p[s * 4 + 3] < 16 || !is(s)) continue
      const q = [s]
      seen[s] = 1
      let edge = 0
      for (let j = 0; j < q.length; j++)
        for (const k of near(q[j])) {
          if (p[k * 4 + 3] < 40) edge++
          if (!seen[k] && p[k * 4 + 3] >= 16 && is(k)) {
            seen[k] = 1
            q.push(k)
          }
        }
      if ((edge && q.length > 1) || q.length >= o.area * (o.k ?? 1) ** 2) {
        for (const i of q) p[i * 4 + 3] = 0
        done.paper += q.length
      }
    }
  }
  const outline = () => {
    const rim = Math.round(o.rim * (o.k ?? 1))
    const dist = new Uint8Array(n).fill(255)
    let ring = []
    for (let i = 0; i < n; i++)
      if (p[i * 4 + 3] < 40) {
        dist[i] = 0
        ring.push(i)
      }
    const src = Buffer.from(p)
    const rings = []
    for (let d = 1; d <= rim; d++) {
      const next = []
      for (const i of ring)
        for (const k of near(i))
          if (dist[k] === 255) {
            dist[k] = d
            next.push(k)
          }
      rings.push(next)
      ring = next
    }
    const R = rim + 2
    for (const i of rings.flat()) {
      if (zone(i)?.lo > 255) continue
      const x = i % W
      const y = (i - x) / W
      const m = [0, 0, 0]
      let c = 0
      for (let v = -R; v <= R; v++)
        for (let u = -R; u <= R; u++) {
          const [X, Y] = [x + u, y + v]
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue
          const k = Y * W + X
          if (dist[k] !== 255 || src[k * 4 + 3] < 200) continue
          const w = 1 / (1 + u * u + v * v)
          c += w
          for (let z = 0; z < 3; z++) m[z] += w * src[k * 4 + z]
        }
      if (!c) continue
      let a = 0
      let b = 0
      for (let z = 0; z < 3; z++) {
        m[z] /= c
        a += (255 - src[i * 4 + z]) * (255 - m[z])
        b += (255 - m[z]) ** 2
      }
      // Beside a pale part of the figure white cannot be told from paint.
      if (b < 3600) continue
      const t = Math.min(1, Math.max(0, a / b))
      if (t > 0.9) continue
      p[i * 4 + 3] = Math.round(src[i * 4 + 3] * t)
      for (let z = 0; z < 3; z++) p[i * 4 + z] = t > 0.05 ? Math.min(255, Math.max(0, Math.round((src[i * 4 + z] - (1 - t) * 255) / t))) : Math.round(m[z]) // prettier-ignore
      done.outline++
    }
  }
  if (o.lo) {
    paper()
    outline()
    if (o.again) {
      paper()
      outline()
    }
  }
  return { img: sharp(p, { raw: { width: W, height: H, channels: 4 } }), done, W, H }
}

for (const id of names) {
  const o = JOBS[id]
  if (!o) throw new Error(`No job ${id}`)
  const own = !id.includes('/')
  const from = own ? `../Unbound/public/unbound/art/${id}.webp` : `public/painted/${id}/page-0.webp`
  const to = own ? `public/unbound/art/${id}.webp` : `public/painted/clean/${id}/page-0.webp`
  const { img, done, W, H } = await finish(from, o)
  console.log(id, JSON.stringify(done))
  if (test) {
    const after = await img.png().toBuffer()
    const box = { left: 0, top: 0, width: Math.min(W, own ? 912 : 1536), height: Math.min(H, own ? 304 : 512) }
    const on = async (b, background) => sharp({ create: { width: box.width, height: box.height, channels: 3, background } }).composite([{ input: await sharp(b).extract(box).png().toBuffer() }]).png().toBuffer() // prettier-ignore
    const parts = []
    for (const [x, bg] of ['#24313f', '#b5a26a'].entries()) for (const [y, f] of [from, after].entries()) parts.push({ input: await on(f, bg), left: x * box.width, top: y * box.height }) // prettier-ignore
    mkdirSync(test, { recursive: true })
    await sharp({ create: { width: box.width * 2, height: box.height * 2, channels: 3, background: '#000' } }).composite(parts).png().toFile(`${test}/${id.replace('/', '-')}.png`) // prettier-ignore
    continue
  }
  mkdirSync(dirname(to), { recursive: true })
  await img.webp({ quality: 94, alphaQuality: 100, smartSubsample: true, effort: 5 }).toFile(to)
  const rig = from.replace('page-0.webp', 'rig.json')
  if (!own && existsSync(rig)) copyFileSync(rig, to.replace('page-0.webp', 'rig.json'))
}
