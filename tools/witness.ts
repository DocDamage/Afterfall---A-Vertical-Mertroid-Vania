/**
 * Finds or checks playable input recordings for every room, guardian and layout.
 *   node tools/witness.ts            search all jobs in parallel and write tools/fixtures/witness
 *   node tools/witness.ts --only id  search one job
 *   node tools/witness.ts --refresh  replay, confirm the goal is still reached and store the new final state
 *   node tools/witness.ts --check    replay the stored recordings and compare the final state
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { baseContent } from '../src/content/base.ts'
import { play, stateDigest, type Trace } from '../src/input/trace.ts'
import { loopWorld, mirrored } from '../src/world/route.ts'
import { prove } from '../src/world/prover.ts'

export interface Job { id: string; mode: 'campaign' | 'quantum'; seed: number; start: number; stop: number; duel?: boolean } // prettier-ignore
const SEED = 20261222
export const DIR = fileURLToPath(new URL('./fixtures/witness/', import.meta.url))

/** Campaign sections by tether, then the smallest set of seeds that shows every mirrored and plain Quantum floor. */
export function jobs(): Job[] {
  const C = baseContent()
  const out: Job[] = [{ id: 'surface', mode: 'campaign', seed: SEED, start: 0, stop: 1 }]
  for (let i = 0; i < 9; i++) {
    const start = 1 + i * 5
    out.push({ id: C.rooms[C.campaign[start]!]!.world, mode: 'campaign', seed: SEED, start, stop: start + 5 })
  }
  out.push({ id: 'nadir', mode: 'campaign', seed: SEED, start: 46, stop: 47 })
  out.push({ id: 'reaper', mode: 'campaign', seed: SEED, start: 45, stop: 46, duel: true })
  const need = new Set<string>()
  const cells = (seed: number) => [0, 1, 2, 3].map((f) => `${loopWorld(seed, 0)}.${f}.${mirrored(seed, f)}`)
  for (let w = 0; w < 3; w++) for (let f = 0; f < 4; f++) for (const m of [true, false]) need.add(`${w}.${f}.${m}`)
  while (need.size) {
    let best = 0
    let gain = -1
    for (let s = 1; s < 400; s++) {
      const n = cells(s).filter((c) => need.has(c)).length
      if (n > gain) {
        gain = n
        best = s
      }
    }
    cells(best).forEach((c) => need.delete(c))
    out.push({
      id: `quantum-${C.rooms[C.quantum[loopWorld(best, 0)]![0]!]!.world}-${best}`,
      mode: 'quantum',
      seed: best,
      start: 0,
      stop: 6,
    })
  }
  return out
}

const args = process.argv.slice(2)
if (process.argv[1]?.endsWith('witness.ts')) {
  const C = baseContent()
  const all = jobs()
  mkdirSync(DIR, { recursive: true })
  if (args.includes('--refresh')) {
    let bad = 0
    for (const j of all) {
      const f = `${DIR}${j.id}.json`
      const t = JSON.parse(readFileSync(f, 'utf8')) as Trace
      const G = play(C, t)
      const r = G.run!
      const ok = r.hp > 0 && (r.ord >= j.stop || String(r.over) === 'won')
      if (!ok) bad++
      else writeFileSync(f, JSON.stringify({ ...t, rev: C.revision, digest: stateDigest(G) }) + '\n')
      console.log(`${ok ? 'ok  ' : 'needs a new search'} ${j.id}`)
    }
    process.exit(bad ? 1 : 0)
  } else if (args.includes('--check')) {
    let bad = 0
    for (const j of all) {
      const f = `${DIR}${j.id}.json`
      if (!existsSync(f)) {
        console.log(`missing ${j.id}`)
        bad++
        continue
      }
      const t = JSON.parse(readFileSync(f, 'utf8')) as Trace
      const G = play(C, t)
      const ok = stateDigest(G) === t.digest
      if (!ok) bad++
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${j.id.padEnd(22)} ${t.ticks} ticks`)
    }
    console.log(`${readdirSync(DIR).length} recordings, ${bad} problems`)
    process.exit(bad ? 1 : 0)
  } else if (args.includes('--only')) {
    const j = all.find((x) => x.id === args[args.indexOf('--only') + 1])
    if (!j) throw new Error('Unknown job')
    const p = prove(C, j)
    for (const l of p.legs)
      console.log(
        `  ${l.name.padEnd(28)} ${(l.ticks / 120).toFixed(1).padStart(6)} s  health lost ${l.lost}  search ${(l.ms / 1000).toFixed(1)} s`,
      )
    if (p.fail) {
      console.log(`FAILED ${j.id} at ${p.fail}`)
      process.exit(1)
    }
    writeFileSync(`${DIR}${j.id}.json`, JSON.stringify(p.trace) + '\n')
    console.log(`ok ${j.id} ${p.trace.ticks} ticks`)
  } else {
    const queue = all.filter((j) => !args.length || args.some((a) => j.id.startsWith(a)))
    const width = Math.max(1, Math.min(6, availableParallelism() - 2))
    let bad = 0
    const work = async () => {
      for (let j = queue.shift(); j; j = queue.shift()) {
        const id = j.id
        await new Promise<void>((done) => {
          let text = ''
          const c = spawn(process.execPath, [fileURLToPath(import.meta.url), '--only', id])
          c.stdout.on('data', (d) => (text += d))
          c.stderr.on('data', (d) => (text += d))
          c.on('close', (code) => {
            if (code) bad++
            console.log(`${id}\n${text.trimEnd()}`)
            done()
          })
        })
      }
    }
    await Promise.all(Array.from({ length: width }, work))
    process.exit(bad ? 1 : 0)
  }
}
