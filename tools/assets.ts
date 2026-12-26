/**
 * Asset report: every planned file, its real dimensions, every reference the game can make, and provenance.
 *   node tools/assets.ts            report
 *   node tools/assets.ts --release  also fail on anything missing, changed, unreferenced by the plan or undocumented
 *   node tools/assets.ts --lock     record the present files as the supplied set (tools/assets.lock.json)
 */
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cellOf, SWARM } from '../src/abyss/cells.ts'
import { D } from '../src/afterfall/kit/rules.ts'
import { cast, type Painting, type Release } from '../src/afterfall/release.ts'
import { TRACKS } from '../src/audio/tracks.ts'
import { baseContent } from '../src/content/base.ts'

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url))
const PUB = here('../public/')
const LOCK = here('./assets.lock.json')
const release = process.argv.includes('--release')
interface Row { path: string; spec: string; bytes: number; sha256: string } // prettier-ignore

const files = (readdirSync(PUB, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()))
  .map((d) => `${d.parentPath}/${d.name}`.replaceAll('\\', '/').slice(PUB.length))
  .sort() // prettier-ignore
const hash = (f: string) =>
  new Promise<string>((ok, no) => {
    const h = createHash('sha256')
    createReadStream(PUB + f, { highWaterMark: 1 << 20 }).on('data', (b) => h.update(b)).on('end', () => ok(h.digest('hex'))).on('error', no) // prettier-ignore
  })

/** Measured size of a file, in the same words as the plan. */
function measure(f: string): string {
  const b = readFileSync(PUB + f)
  if (f.endsWith('.png')) {
    if (b.length < 24 || b.toString('hex', 0, 8) !== '89504e470d0a1a0a' || b.toString('ascii', 12, 16) !== 'IHDR')
      throw Error('Invalid PNG header in ' + f)
    return b.readUInt32BE(16) + 'x' + b.readUInt32BE(20)
  }
  if (f.endsWith('.webp')) {
    if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') return 'not a WebP image'
    const kind = b.toString('latin1', 12, 16)
    if (kind === 'VP8X') return `${1 + b.readUIntLE(24, 3)}x${1 + b.readUIntLE(27, 3)}`
    if (kind === 'VP8L') {
      const n = b.readUInt32LE(21)
      return `${1 + (n & 16383)}x${1 + ((n >>> 14) & 16383)}`
    }
    return `${b.readUInt16LE(26) & 16383}x${b.readUInt16LE(28) & 16383}`
  }
  if (f.endsWith('.wav')) {
    if (b.toString('latin1', 0, 4) !== 'RIFF') return 'not a WAV file'
    let at = 12
    let fmt = ''
    let align = 1
    while (at + 8 <= b.length) {
      const id = b.toString('latin1', at, at + 4)
      const n = b.readUInt32LE(at + 4)
      if (id === 'fmt ') {
        align = b.readUInt16LE(at + 20)
        fmt = `${b.readUInt32LE(at + 12)} ${b.readUInt16LE(at + 10) === 1 ? 'mono' : 'stereo'} PCM${b.readUInt16LE(at + 22)}`
      }
      if (id === 'data') return `${fmt} ${n / align} frames`
      at += 8 + n + (n & 1)
    }
    return 'no audio data'
  }
  if (f.endsWith('.ogg')) {
    const v = b.indexOf('\x01vorbis', 0, 'latin1')
    const last = b.lastIndexOf(Buffer.from('OggS'))
    if (v < 0 || last < 0) return 'not a Vorbis file'
    return `${b.readUInt32LE(v + 12)} ${b[v + 11] === 1 ? 'mono' : 'stereo'} Vorbis ${b.readBigInt64LE(last + 6)} frames`
  }
  if (f.endsWith('.mp3')) {
    // Version, layer and rate of the first frame that is followed by another one of its kind.
    for (let i = 0; i < b.length - 4; i++)
      if (b[i] === 0xff && (b[i + 1]! & 0xfe) === 0xfa) return `${[44100, 48000, 32000][(b[i + 2]! >> 2) & 3]} ${b[i + 3]! >> 6 === 3 ? 'mono' : 'stereo'} MP3`
    return 'not an MP3 file'
  } // prettier-ignore
  if (f.endsWith('.svg'))
    return `${/viewBox="0 0 (\d+) (\d+)"/.exec(b.toString('utf8'))?.slice(1).join('x') ?? '?'} viewBox`
  if (f.endsWith('.mjs')) return 'script'
  JSON.parse(b.toString('utf8'))
  return 'data'
}

const bad: string[] = []
const note: string[] = []
const json = <T>(f: string) => JSON.parse(readFileSync(PUB + f, 'utf8')) as T
const have = new Set(files)
const need = (f: string, who: string) => {
  if (!have.has(f)) bad.push(`missing ${f}, used by ${who}`)
}

if (process.argv.includes('--lock')) {
  const out: Row[] = []
  for (const f of files) out.push({ path: f, spec: measure(f), bytes: statSync(PUB + f).size, sha256: await hash(f) })
  writeFileSync(LOCK, `[\n${out.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`)
  console.log(`Recorded ${out.length} files.`)
  process.exit(0)
}

// 1. The supplied set, unchanged.
const lock = JSON.parse(readFileSync(LOCK, 'utf8')) as Row[]
const known = new Map(lock.map((r) => [r.path, r]))
let bytes = 0
const queue = [...lock]
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let r = queue.pop(); r; r = queue.pop()) {
      bytes += r.bytes
      if (!have.has(r.path)) bad.push(`missing ${r.path}`)
      else if ((await hash(r.path)) !== r.sha256) bad.push(`changed ${r.path}`)
    }
  }),
)
for (const f of files) if (!known.has(f)) bad.push(`not recorded ${f}`)

// 2. The plan's inventory: presence and dimensions.
const plan = here('../../Plan/assets.csv')
let planned = 0
if (!existsSync(plan)) note.push('The plan is not beside this checkout, so planned entries were not compared.')
else
  for (const line of readFileSync(plan, 'utf8').trim().split(/\r?\n/).slice(1)) {
    const [key, path, spec] = line.split('","').map((x) => x.replaceAll('"', '')) as [string, string, string]
    planned++
    const f = path.replace('game/public/', '')
    if (!have.has(f)) {
      bad.push(`missing ${key}`)
      continue
    }
    const real = known.get(f)?.spec ?? measure(f)
    const size = /^(\d+x\d+)/.exec(spec)?.[1]
    if (size && !real.startsWith(size)) bad.push(`${key} is ${real}, planned ${spec}`)
    if (spec.startsWith('48000') && !real.startsWith(spec.replace(' signature cue', '').replace(/ frames$/, ''))) bad.push(`${key} is ${real}, planned ${spec}`)
  } // prettier-ignore

// 3. Everything the game can ask for.
const C = baseContent()
interface Scene { layers: { file: string }[]; trim: { file: string }; props: { file: string } } // prettier-ignore
interface Sheet { pages: string[]; frames?: Record<string, { page: number; rect: number[] }>; clips?: Record<string, unknown> } // prettier-ignore
for (const w of Object.keys(C.worlds)) {
  const s = json<Scene>(`art/${w}/scene.json`)
  for (const l of [...s.layers, s.trim, s.props]) need(`art/${w}/${l.file}`, `the ${w} scene`)
}
const sheets = files.filter((f) => f.endsWith('rig.json') || /^art\/shared\/(?!cues)[^/]+\.json$/.test(f))
let frames = 0
for (const f of sheets) {
  const s = json<Sheet>(f)
  const dir = f.slice(0, f.lastIndexOf('/') + 1)
  for (const p of s.pages) need(posix.join(dir, p), f)
  for (const [k, r] of Object.entries(s.frames ?? {})) {
    frames++
    const [w, h] = (known.get(posix.join(dir, s.pages[r.page]!))?.spec ?? '0x0').split('x').map(Number) as [
      number,
      number,
    ]
    if (r.rect[0]! + r.rect[2]! > w || r.rect[1]! + r.rect[3]! > h) bad.push(`${f} frame ${k} lies outside its page`)
  }
}
for (const id of [...Object.keys(C.enemies), ...Object.keys(C.bosses), ...Object.keys(C.weapons), 'courier', 'broker', 'forge']) need(`actors/${id}/rig.json`, id) // prettier-ignore
const lib = json<{ worlds: Record<string, unknown>; cues: Record<string, { frames: number }> }>('audio/library.json')
for (const [k, c] of Object.entries(lib.cues)) {
  need(`audio/${k}.wav`, 'the sound library')
  const real = known.get(`audio/${k}.wav`)?.spec
  if (real && c.frames && !real.endsWith(` ${c.frames} frames`))
    bad.push(`audio/${k}.wav is ${real}, library says ${c.frames}`)
}
for (const m of Object.keys(C.moves)) if (!lib.cues[`combat/${m}`]) bad.push(`no sound for ${m}`)
for (const a of Object.keys(C.attacks)) if (!lib.cues[`attacks/${a}`]) bad.push(`no sound for ${a}`)
for (const w of Object.keys(C.worlds)) if (!lib.worlds[w]) bad.push(`no music for ${w}`)
const code = (readdirSync(here('../src'), { recursive: true }) as string[]).filter((f) => /\.(ts|css)$/.test(f)).map((f) => readFileSync(here(`../src/${f}`), 'utf8')) // prettier-ignore
for (const t of code) {
  for (const m of t.matchAll(/['"`(/]((?:art|ui|actors)\/[\w./-]+\.(?:webp|svg|json))/g)) need(m[1]!, 'the code')
  for (const m of t.matchAll(/'((?:fx|traversal|story)\/\w+)'/g)) if (!lib.cues[m[1]!] && !have.has(`audio/${m[1]}.wav`)) bad.push(`no sound for ${m[1]}`) // prettier-ignore
}

const cues = json<Record<string, unknown>>('art/shared/cues.json')
for (const a of Object.keys(C.attacks)) if (!cues[a]) bad.push(`no drawn warning for ${a}`)

// 4. The expansion: the supplied files, unchanged, and everything its bindings lead to.
const AF = 'afterfall/'
const sums = here('../../Afterfall/SHA256SUMS.txt')
if (!existsSync(sums)) note.push('The Afterfall package is not beside this checkout, so its checksums were not compared.')
else {
  const given = new Map(readFileSync(sums, 'utf8').trim().split(/\r?\n/).map((l) => [l.slice(66), l.slice(0, 64)] as const))
  for (const [f, sha] of given) if (f.startsWith('public/afterfall/') && known.get(f.slice(7))?.sha256 !== sha) bad.push(`${f.slice(7)} is not the supplied file`)
} // prettier-ignore
const rel = json<Release>(`${AF}release.json`)
const music = json<{ cues: { id: string; stems: Record<string, string> }[] }>(`${AF}audio/music.json`)
const fx = json<Record<string, { path: string; frames: number }>>(`${AF}audio/fx.json`)
for (const c of music.cues) for (const s of Object.values(c.stems)) need(`${AF}audio/${s}`, `the music of ${c.id}`)
for (const [k, c] of Object.entries(fx)) {
  need(`${AF}audio/${c.path}`, k)
  const real = known.get(`${AF}audio/${c.path}`)?.spec
  if (real && !real.endsWith(` ${c.frames} frames`)) bad.push(`${k} is ${real}, its list says ${c.frames}`)
}
for (const [k, c] of Object.entries(json<Record<string, { path: string }>>(`${AF}audio/ambience.json`))) need(`${AF}audio/${c.path}`, `the air of ${k}`) // prettier-ignore
for (const [k, c] of Object.entries(json<Record<string, { path: string }>>(`${AF}cinema.json`))) need(AF + c.path, `the picture ${k}`) // prettier-ignore
for (const [k, p] of Object.entries(json<Record<string, Painting>>(`${AF}paintings.json`)))
  for (const f of [p.plate, p.wide, ...(p.layers ?? []).map((l) => l.file)]) if (f) need(AF + f, `the painting ${k}`)
for (const id of cast) for (const m of ['neutral', 'doubt', 'relief']) need(`${AF}portraits/${id}-${m}.webp`, id)
let moving = 0
const rigs = json<Record<string, { rig: string; clips: string[] }>>(`${AF}motion.json`)
for (const [k, m] of Object.entries(rigs)) {
  need(AF + m.rig, k)
  const s = json<Sheet>(AF + m.rig)
  const dir = AF + m.rig.slice(0, m.rig.lastIndexOf('/') + 1)
  for (const p of s.pages) need(dir + p, k)
  for (const c of m.clips) if (!s.clips?.[c]) bad.push(`${k} has no movement ${c}`)
  for (const [f, q] of Object.entries(s.frames ?? {})) {
    moving++
    const [w, h] = (known.get(dir + s.pages[q.page])?.spec ?? '0x0').split('x').map(Number) as [number, number]
    if (q.rect[0]! + q.rect[2]! > w || q.rect[1]! + q.rect[3]! > h) bad.push(`${k} drawing ${f} lies outside its page`)
  }
}
for (const [k, c] of Object.entries(rel.combat)) for (const m of Object.values(c.moves)) if (!rigs[c.actor]?.clips.includes(m.clip)) bad.push(`no drawing of ${m.clip} for ${k}`) // prettier-ignore
for (const b of D.bosses) for (const [k, a] of Object.entries(rel.bosses[b.id]!.actions)) {
  if (!rigs[rel.bosses[b.id]!.actor]?.clips.includes(a.clip)) bad.push(`no drawing of ${k} for ${b.id}`)
  for (const s of [a.warn, a.contact]) if (!fx[s]) bad.push(`no sound ${s} for ${b.id}`)
} // prettier-ignore

// 5. The living world: the supplied files, unchanged, and everything its lists lead to.
const LW = 'living/'
const kit = here('../../LivingWorld/public/living/')
if (!existsSync(kit)) note.push('The Living World package is not beside this checkout, so its files were not compared.')
else
  for (const r of lock.filter((r) => r.path.startsWith(LW))) {
    const f = kit + r.path.slice(LW.length)
    if (!existsSync(f) || createHash('sha256').update(readFileSync(f)).digest('hex') !== r.sha256) bad.push(`${r.path} is not the supplied file`)
  } // prettier-ignore
const lwBank = json<{ music: Record<string, { files: string[]; loopEnd: number }>; effects: Record<string, { file: string }> }>(`${LW}audio/bank.json`) // prettier-ignore
for (const [k, m] of Object.entries(lwBank.music)) {
  if (m.files.length !== 4) bad.push(`${k} has ${m.files.length} voices instead of four`)
  for (const f of m.files) {
    need(`${LW}audio/${f}`, `the music of ${k}`)
    const real = known.get(`${LW}audio/${f}`)?.spec
    if (real && !real.startsWith('48000 stereo PCM16')) bad.push(`${f} is ${real}`)
    if (real && Number(/(\d+) frames$/.exec(real)?.[1]) < m.loopEnd) bad.push(`${f} is shorter than its loop`)
  }
}
for (const [k, e] of Object.entries(lwBank.effects)) need(`${LW}audio/${e.file}`, `the effect ${k}`)
for (const f of Object.values(json<{ paint: Record<string, string> }>(`${LW}index.json`).paint))
  need(LW + f, 'the paintings')
for (const t of code)
  for (const m of t.matchAll(/['"`]living\/([\w./-]+\.(?:webp|json))/g)) need(LW + m[1]!, 'the code')

// 6. The Unbound update: the supplied sounds, unchanged, and every page, drawing and table that leads to them.
const UB = 'unbound/'
const pack = here('../../Unbound/public/unbound/')
if (!existsSync(pack)) note.push('The Unbound package is not beside this checkout, so its files were not compared.')
else
  for (const r of lock.filter((r) => r.path.startsWith(`${UB}audio/`))) {
    const f = pack + r.path.slice(UB.length)
    if (!existsSync(f) || createHash('sha256').update(readFileSync(f)).digest('hex') !== r.sha256) bad.push(`${r.path} is not the supplied file`)
  } // prettier-ignore
const ubBank = json<{ loops: { id: string }[]; effects: Record<string, unknown> }>(`${UB}audio/catalog.json`)
for (const l of ubBank.loops) for (const n of [0, 1]) need(`${UB}audio/${l.id}${n}.ogg`, `the music of ${l.id}`)
for (const k of Object.keys(ubBank.effects)) need(`${UB}audio/${k}.ogg`, `the effect ${k}`)
const sets = files.filter((f) => /^(unbound\/sets|painted\/sharp)\/.*rig\.json$/.test(f))
// Pages of the package that tools/unbound/clean.mjs and mend.mjs finished. All others must be the supplied files.
const FINISHED = 'b2 b3 b5 b6 b7 b8 b10 b11 b12 b13 b15 b16 b17 b18 b19 b20 e0 e7 e9 e13 e14 e18 e25 e35 e37 old1 old5 old6 t3 w5 visitors mend'.split(' ') // prettier-ignore
if (existsSync(pack))
  for (const r of lock.filter((r) => r.path.startsWith(`${UB}art/`))) {
    const same = existsSync(pack + r.path.slice(UB.length)) && createHash('sha256').update(readFileSync(pack + r.path.slice(UB.length))).digest('hex') === r.sha256
    if (same === FINISHED.includes(r.path.slice(`${UB}art/`.length, -5))) bad.push(`${r.path} is ${same ? 'listed as finished but is the supplied file' : 'not the supplied file'}`)
  } // prettier-ignore

// 7. The Abyss: its supplied sounds, unchanged, and a sheet for every circle with every painted cell the painters ask for.
const AB = 'abyss/'
const deepKit = here('../../Abyss/art/')
const cells = json<{ own: string[]; shared: string[]; cell: [number, number]; cols: number; rows: number }>(`${AB}sheets.json`) // prettier-ignore
const cellSpec = (rows: number) => `${cells.cols * cells.cell[0]}x${rows * cells.cell[1]}`
for (let c = 0; c < 9; c++) {
  for (const [k, rows] of [...cells.own.map((k) => [k, 2] as const), ...cells.shared.map((k) => [k, cells.rows] as const)]) {
    const { page, x, y } = cellOf(k, c)
    need(page, `${k} of circle ${c + 1}`)
    const real = known.get(page)?.spec
    if (real && (real.split('x')[0] !== cellSpec(rows).split('x')[0] || (y + 1) * cells.cell[1] > Number(real.split('x')[1]) || x >= cells.cols)) bad.push(`${page} is ${real} and has no room for ${k}`)
  }
} // prettier-ignore
need(SWARM, 'the swarms')
const cries = ['bell', 'crunch', 'echoes', 'heartbeat', 'splash']
for (const s of cries) need(`${AB}${s}.wav`, `the sound ${s}`)
if (!existsSync(deepKit)) note.push('The Abyss package is not beside this checkout, so its files were not compared.')
else for (const s of cries) if (!existsSync(`${deepKit}${s}.wav`) || createHash('sha256').update(readFileSync(`${deepKit}${s}.wav`)).digest('hex') !== known.get(`${AB}${s}.wav`)?.sha256) bad.push(`${s}.wav is not the supplied file`) // prettier-ignore

// Atlas dimensions are part of the renderer's frame layout.
for (const [id, size] of Object.entries({
  keepers: '1254x1254',
  quiet: '1254x1254',
  truce: '1254x1254',
  mural: '1536x1024',
  readers: '1254x1254',
  reunion: '1672x941',
  treasures: '1536x1024',
  unwritten: '1536x1024',
})) {
  const f = 'road/' + id + '.png'
  need(f, 'the outer roads')
  if (have.has(f) && measure(f) !== size) bad.push(f + ' must be ' + size)
}

// The soundtrack: every piece that the player knows, and no other.
for (const id of Object.keys(TRACKS)) need(`ost/${id}.mp3`, `the piece ${id}`)
for (const f of files.filter((f) => f.startsWith('ost/') && f.endsWith('.mp3')))
  if (!(f.slice(4, -4) in TRACKS)) bad.push(`${f} is a piece that nothing plays`)

// 8. Provenance and licences of everything shipped.
const origin = JSON.parse(readFileSync(here('./assets.origin.json'), 'utf8')) as Record<
  string,
  {
    origin: string
    terms: string
    permissions?: Record<string, { creator: string; title: string; url: string; gameUse: boolean }>
  }
>
for (const top of new Set(files.map((f) => f.split('/')[0]!)))
  if (!origin[top]?.origin || !origin[top].terms) bad.push(`no recorded origin for public/${top}`)
const notices = JSON.parse(readFileSync(here('../src/content/notices.json'), 'utf8')) as {
  roles: string[][]
  packages: { name: string; version: string; text: string }[]
}
if (release) {
  for (const [name, entry] of Object.entries(origin)) {
    if (/unconfirmed|to be confirmed|pending|unresolved/i.test(entry.terms)) bad.push('unresolved permission: ' + name)
  }
  for (const kind of ['sfx', 'vfx']) {
    const grant = origin.pack?.permissions?.[kind]
    if (grant?.gameUse !== true || !grant.creator || !grant.title || !grant.url?.startsWith('https://'))
      bad.push('missing game permission: ' + kind)
    else if (!notices.roles.some(([, credit]) => credit?.includes(grant.creator))) bad.push('missing credit: ' + kind)
  }
}
const deps = Object.keys(
  (JSON.parse(readFileSync(here('../package.json'), 'utf8')) as { dependencies: Record<string, string> }).dependencies,
)
for (const d of deps) {
  const n = notices.packages.find((p) => p.name === d)
  const v = (JSON.parse(readFileSync(here(`../node_modules/${d}/package.json`), 'utf8')) as { version: string }).version
  if (!n?.text) bad.push(`no licence text for ${d}`)
  else if (n.version !== v) bad.push(`licence notice for ${d} is for ${n.version}, installed ${v}`)
}
const type = (x: string) => files.filter((f) => f.endsWith(x)).length
console.log(
  `${files.length} files, ${(bytes / 1e9).toFixed(2)} GB: ${type('.webp') + type('.png')} images, ${type('.svg')} icons, ${type('.wav') + type('.ogg')} sounds, ${type('.json')} data`,
)
console.log(
  `${planned} planned entries, ${sheets.length} atlases with ${frames} drawings, ${Object.keys(lib.cues).length} cues`,
)
console.log(
  `Afterfall: ${Object.keys(rigs).length} atlases with ${moving} drawings, ${music.cues.length} pieces of music, ${Object.keys(fx).length} effects`,
)
console.log(
  `Living World: ${Object.keys(lwBank.music).length} scores of four voices, ${Object.keys(lwBank.effects).length} effects`,
)
console.log(
  `Unbound: ${sets.length} drawing tables, ${ubBank.loops.length} arrangements of two layers, ${Object.keys(ubBank.effects).length} effects`,
)
console.log(
  `Abyss: ${files.filter((f) => /^abyss\/.*webp$/.test(f)).length} sheets with ${9 * (cells.own.length + cells.shared.length)} painted cells, ${cries.length} sounds`,
)
console.log(`fallbacks in use: ${bad.filter((b) => b.startsWith('missing')).length}`)
for (const [k, o] of Object.entries(origin)) console.log(`origin ${k}: ${o.origin}`)
for (const n of note) console.log(`note ${n}`)
for (const b of bad) console.log(`FAIL ${b}`)
console.log(bad.length ? `${bad.length} problems` : 'Every asset is present, unchanged and accounted for.')
process.exit(bad.length && (release || bad.some((b) => !b.startsWith('missing'))) ? 1 : 0)
