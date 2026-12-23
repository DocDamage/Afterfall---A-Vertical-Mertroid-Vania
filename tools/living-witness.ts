/**
 * Finds or checks playable input recordings under the rules of the Living World, movement additions included.
 *   node tools/living-witness.ts [part...]   search in parallel and write tools/fixtures/living
 *   node tools/living-witness.ts --only id   search one job
 *   node tools/living-witness.ts --check     replay the stored recordings and compare the final state
 *   node tools/living-witness.ts --refresh   keep every recording that still reaches its goal and store its new final state
 * The first job begins like a new player, on the surface and with an empty profile. The others begin at a tether.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { newKeep } from '../src/afterfall/state.ts'
import { play, stateDigest, type Trace } from '../src/input/trace.ts'
import { livingContent } from '../src/living/registry.ts'
import { newLife } from '../src/living/state.ts'
import { newProfile, startRun } from '../src/meta/profile.ts'
import type { GameState } from '../src/sim/types.ts'
import { prove } from '../src/world/prover.ts'

const C = livingContent()
export const HOME = fileURLToPath(new URL('./fixtures/living/', import.meta.url))
const SEED = 20261222
interface Job { id: string; start: number; stop: number; plain?: boolean } // prettier-ignore
const FULL: Job[] = [
  { id: 'route', start: 0, stop: 6 },
  ...Array.from({ length: 8 }, (_, i) => ({ id: C.rooms[C.campaign[6 + i * 5]!]!.world, start: 6 + i * 5, stop: 11 + i * 5 })),
  { id: 'nadir', start: 46, stop: 47 },
] // prettier-ignore
/** Every section twice: with the ten movement additions and without them. */
export const JOBS: Job[] = [...FULL, ...FULL.map((j) => ({ ...j, id: `plain-${j.id}`, plain: true }))]
function first(j: Job): GameState {
  const G: GameState = { profile: newProfile(), run: null, af: newKeep() }
  G.af!.lw = newLife()
  G.af!.lw.moves = !j.plain
  startRun(C, G, { id: 'proof', seed: SEED, mode: 'campaign', start: j.start })
  return G
}
const reached = (G: GameState, j: Job) => G.run!.hp > 0 && (G.run!.ord >= j.stop || String(G.run!.over) === 'won')

const args = process.argv.slice(2)
if (process.argv[1]?.endsWith('living-witness.ts')) {
  mkdirSync(HOME, { recursive: true })
  if (args.includes('--check') || args.includes('--refresh')) {
    let bad = 0
    for (const j of JOBS) {
      const f = `${HOME}${j.id}.json`
      const t = existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as Trace) : null
      const G = t && play(C, t)
      const ok = !!G && reached(G, j) && (args.includes('--refresh') || stateDigest(G) === t.digest)
      if (!ok) bad++
      else if (args.includes('--refresh')) writeFileSync(f, JSON.stringify({ ...t, rev: C.revision, digest: stateDigest(G) }) + '\n') // prettier-ignore
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${j.id.padEnd(12)} ${t?.ticks ?? 0} ticks`)
    }
    console.log(`${JOBS.length} recordings, ${bad} problems`)
    process.exit(bad ? 1 : 0)
  } else if (args.includes('--only')) {
    const j = JOBS.find((x) => x.id === args[args.indexOf('--only') + 1])
    if (!j) throw new Error('Unknown job')
    const p = prove(C, { seed: SEED, mode: 'campaign', start: j.start, stop: j.stop, state: first(j) })
    for (const l of p.legs) console.log(`  ${l.name.padEnd(28)} ${(l.ticks / 120).toFixed(1).padStart(6)} s  health lost ${l.lost}  search ${(l.ms / 1000).toFixed(1)} s`) // prettier-ignore
    if (p.fail) {
      console.log(`FAILED ${j.id} at ${p.fail}`)
      process.exit(1)
    }
    writeFileSync(`${HOME}${j.id}.json`, JSON.stringify(p.trace) + '\n')
    console.log(`ok ${j.id} ${p.trace.ticks} ticks`)
  } else {
    const queue = JOBS.filter((j) => !args.length || args.some((a) => j.id.startsWith(a)))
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
    await Promise.all(Array.from({ length: Math.max(1, Math.min(5, availableParallelism() - 3)) }, work))
    process.exit(bad ? 1 : 0)
  }
}
