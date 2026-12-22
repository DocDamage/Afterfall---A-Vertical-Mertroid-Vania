/**
 * Replays recordings and compares the final state.
 *   node tools/replay.ts               all stored recordings, in parallel
 *   node tools/replay.ts FILE          one recording, for example one exported from a bug report
 *   node tools/replay.ts A B           two recordings of the same descent, reporting the first tick that differs
 */
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { baseContent } from '../src/content/base.ts'
import { play, stateDigest, type Trace } from '../src/input/trace.ts'
import { DIR, jobs } from './witness.ts'

const files = process.argv.slice(2)
const load = (f: string) => JSON.parse(readFileSync(f, 'utf8')) as Trace
if (files.length === 1) {
  const C = baseContent()
  const t = load(files[0]!)
  if (t.rev !== C.revision) console.log(`note recorded with content ${t.rev}, this is ${C.revision}`)
  let ticks = 0
  const G = play(C, t, () => void ticks++)
  const ok = stateDigest(G) === t.digest
  console.log(
    `${ok ? 'ok  ' : 'FAIL'} ${files[0]!.replace(/.*[\\/]/, '')}  ${ticks} ticks  ${stateDigest(G).slice(0, 16)}`,
  )
  process.exit(ok ? 0 : 1)
} else if (files.length === 2) {
  const C = baseContent()
  const marks = files.map((f) => {
    const out: string[] = []
    play(C, load(f), (G) => void out.push(stateDigest(G)))
    return out
  }) as [string[], string[]]
  const i = marks[0].findIndex((d, k) => d !== marks[1][k])
  console.log(
    i < 0 && marks[0].length === marks[1].length
      ? 'Both recordings agree on every tick.'
      : `First difference at step ${i < 0 ? Math.min(marks[0].length, marks[1].length) : i}.`,
  )
  process.exit(i < 0 ? 0 : 1)
} else {
  const queue = jobs().map((j) => `${DIR}${j.id}.json`)
  let bad = 0
  const work = async () => {
    for (let f = queue.shift(); f; f = queue.shift()) {
      const file = f
      await new Promise<void>((done) =>
        spawn(process.execPath, [fileURLToPath(import.meta.url), file], { stdio: 'inherit' }).on('close', (c) => {
          if (c) bad++
          done()
        }),
      )
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(6, availableParallelism() - 2)) }, work))
  console.log(bad ? `${bad} recordings differ` : 'Every recording ends in its stored state.')
  process.exit(bad ? 1 : 0)
}
