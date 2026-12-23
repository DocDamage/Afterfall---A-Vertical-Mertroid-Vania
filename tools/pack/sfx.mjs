/**
 * Turns the supplied one-shot recordings into the effects of the game.
 *   node tools/pack/sfx.mjs [../SFX/One_Shots]
 * Needs ffmpeg on the path. Every take is cut to its sound, brought to one common loudness and written as Vorbis to
 * public/pack/sfx. Takes of the same sound form a family, listed in public/pack/sfx.json. The recordings stay untouched.
 */
import { execFile } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const from = process.argv[2] ?? here('../../../SFX/One_Shots')
const out = here('../../public/pack/sfx')
/** Loudest quarter second of every take, and the highest peak it may reach. */
const LOUD = -17
const PEAK = -1.5

/** Words of a file name without the pack's own prefixes. */
const words = (f) =>
  f
    .replace(/\.wav$/i, '')
    .replace(/^ESM_MVG_/, '')
    .replace(/one_shot_/, '')
    .replace(/^(cinematic_)?fx_/, '')
    .replace(/^_+|[_.-]+$/g, '')
    .replace(/__+/g, '_')
    .toLowerCase()
const takes = []
for (const d of readdirSync(from, { withFileTypes: true }))
  if (d.isDirectory())
    for (const f of readdirSync(`${from}/${d.name}`))
      if (/\.wav$/i.test(f))
        takes.push({ file: `${from}/${d.name}/${f}`, group: d.name.toLowerCase(), words: words(f) })
/** A take with a number names its family by the words before that number. The others join by the words after it. */
const parted = (w) => /^(.*?)_?(\d+)(?:_(.*))?$/.exec(w)
const heads = new Map()
for (const t of takes) {
  const m = parted(t.words)
  if (m) {
    t.name = m[1]
    const all = `${t.group}/${[m[1], m[3]].filter(Boolean).join('_')}`
    if (!heads.has(all)) heads.set(all, m[1])
  }
}
for (const t of takes) t.name ??= heads.get(`${t.group}/${t.words}`) ?? t.words
/** Takes whose names differ only by remarks of the recordist belong together. */
const SAME = [
  [/^chain-element.*/, 'small'], [/^(bird-scream(-reverb)?)-chatter.*/, '$1'], [/^hit-cruch-enemy.*/, 'hit-crunch-enemy'], [/^hit-short-hard-thic.*/, 'hit-thick'],
  [/^short-blood-wet.*/, 'blood'], [/^(short|enemy-fight-short|hit-fight-short)-hard$/, 'hit'], [/^(update-map-[a-z]+)-paper.*/, '$1'], [/largg$/, 'large'],
  [/^open-chest.*/, 'open-chest'], [/^option-chained.*/, 'option-chained'], [/^(laser-)?blast-gun-fire.*/, 'laser-blast'], [/^laser-gun-shot.*/, 'laser-gun-shot'],
  [/^laser-gun-triple.*/, 'laser-triple'], [/^bow-pulling-([a-z]+).*/, 'bow-pull-$1'], [/^(metal|wood)-(?=[a-z])/, ''], [/^cracky-hit$/, 'cracky'], [/^hammer-on$/, 'hammer'],
  [/^fency$/, 'metal-fence'], [/^ligh-saber$/, 'light-saber'], [/^toung-/, 'tongue-'], [/^hiss-sound$/, 'hiss'], [/^boos-/, 'boss-'],
] // prettier-ignore
const clean = (t) => {
  let n = t.name
    .replace(/^(impact|ui|effect|object|item|door|weapon|creature|movement|element|break)_/, '')
    .replace(/^(interactive_(object_)?|fight_|hit_(?=cruch|enemy|hard|tough))/, '')
    .replaceAll('_', '-')
    .replace(/[-.]+$/, '')
  if (t.group === 'fight' && !n.startsWith('hit')) n = `hit-${n}`
  for (const [a, b] of SAME) n = n.replace(a, b)
  return `${t.group}.${n}`
}
const families = {}
for (const t of takes) (families[clean(t)] ??= []).push(t)

async function measure(file) {
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'silenceremove=start_periods=1:start_threshold=-60dB,astats=length=0.25', '-f', 'null', '-'], { maxBuffer: 1 << 24 }) // prettier-ignore
  const all = stderr.slice(stderr.lastIndexOf('Overall'))
  const read = (k) => Number(new RegExp(`${k}: (-?[\\d.]+|-inf)`).exec(all)?.[1] ?? -99)
  return { rms: read('RMS peak dB'), mean: read('RMS level dB'), peak: read('Peak level dB') }
}
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
const index = {}
const queue = Object.entries(families)
  .sort(([a], [b]) => (a < b ? -1 : 1))
  .flatMap(([name, list]) => {
    list.sort((a, b) => (a.words < b.words ? -1 : 1))
    index[name] = []
    return list.map((t, i) => ({ ...t, id: name, i }))
  })
await Promise.all(
  Array.from({ length: Math.min(8, availableParallelism()) }, async () => {
    for (let t = queue.shift(); t; t = queue.shift()) {
      const m = await measure(t.file)
      const loud = m.rms > -90 ? m.rms : m.mean
      const gain = Math.max(-24, Math.min(24, LOUD - loud))
      const to = `${out}/${t.id}-${t.i}.ogg`
      await run('ffmpeg', [
        '-hide_banner', '-loglevel', 'error', '-y', '-i', t.file,
        '-af', `silenceremove=start_periods=1:start_threshold=-60dB,areverse,silenceremove=start_periods=1:start_threshold=-62dB,areverse,volume=${gain.toFixed(2)}dB,alimiter=limit=${(10 ** (PEAK / 20)).toFixed(3)}:level=disabled:attack=1:release=40,aresample=48000`,
        '-c:a', 'libvorbis', '-q:a', '3', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', to,
      ]) // prettier-ignore
      const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', to])
      index[t.id][t.i] = Math.round(Number(stdout) * 100) / 100
    }
  }),
)
writeFileSync(here('../../public/pack/sfx.json'), JSON.stringify(index) + '\n')
console.log(`${takes.length} takes in ${Object.keys(index).length} families.`)
