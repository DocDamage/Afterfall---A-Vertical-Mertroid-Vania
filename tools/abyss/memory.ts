/** Replay every leg in one process and measure retained simulation memory at each guardian. */
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { abyssContent } from '../../src/abyss/registry.ts'
import { play, stateDigest, type Trace } from '../../src/input/trace.ts'
import type { GameState } from '../../src/sim/types.ts'

const C = abyssContent()
if (!global.gc) throw Error('Run with node --expose-gc')
function leg(k: number, previous?: GameState) {
  const bytes = readFileSync(new URL('../fixtures/abyss/leg-' + k + '.json.gz', import.meta.url))
  const trace = JSON.parse(gunzipSync(bytes).toString()) as Trace
  if (previous) {
    if (stateDigest(previous) !== stateDigest(trace.state!)) throw Error('Discontinuity before leg ' + k)
    trace.state = previous
  }
  const next = play(C, trace)
  if (stateDigest(next) !== trace.digest) throw Error('Different ending on leg ' + k)
  return next
}
let state: GameState | undefined
for (let k = 0; k < 10; k++) {
  const start = performance.now()
  state = leg(k, state)
  const seconds = (performance.now() - start) / 1000
  global.gc()
  console.log(
    'leg',
    k,
    'tick',
    state.run!.tick,
    'seconds',
    seconds.toFixed(2),
    'heap MiB',
    (process.memoryUsage().heapUsed / 1048576).toFixed(2),
    'save KiB',
    (Buffer.byteLength(JSON.stringify(state)) / 1024).toFixed(1),
  )
}
