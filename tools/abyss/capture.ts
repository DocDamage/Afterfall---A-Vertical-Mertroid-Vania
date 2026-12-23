/**
 * Photographs moments of the recorded fall in the running game.
 *   node tools/abyss/capture.ts OUT [--legs 0,4] [--only seal,scene] [--each 40] [--set '{"calm":true}'] [--size 1280x720]
 * `--each N` adds one picture for every N rows, whatever stands there.
 */
import { existsSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { abyssContent } from '../../src/abyss/registry.ts'
import { kit } from '../../src/abyss/kit.ts'
import { circleOrd, isShaft } from '../../src/abyss/state.ts'
import { play, type Trace } from '../../src/input/trace.ts'
import type { GameState } from '../../src/sim/types.ts'
import { copy, photograph, type Shot } from '../photo.ts'

const args = process.argv.slice(2)
const opt = (n: string, d: string) => (args.includes(n) ? args[args.indexOf(n) + 1]! : d)
const legs = opt('--legs', '0').split(',').map(Number)
const only = opt('--only', '').split(',').filter(Boolean)
const each = Number(opt('--each', '0'))
const C = abyssContent()
const { Descent, Journey } = kit

/** What there is to see at this moment, most telling first. */
function what(G: GameState): string {
  const R = G.run!
  if (!isShaft(R.ord)) return `room.${R.rooms[R.ord]?.tid}`
  const c = circleOrd(R.ord)
  const s = R.af!.ab!.s
  if (s.crossing) return `${c}.cross.${s.crossing.link}`
  if (s.on === null) return R.p.vy < -18 ? `${c}.fall` : ''
  const r = Descent.rowAt(s.on)
  const lane = Journey.lane(s)
  if (r.kind === 'trial' && s.gate === s.on) return `${c}.seal`
  if (r.vision >= 0) return `${c}.scene.${r.vision}`
  if (lane) return `${c}.lane.${lane}`
  if (each && s.on % each === 0) return `${c}.row.${s.on}`
  return `${c}.${r.kind}`
}
const list: Shot[] = []
for (const k of legs) {
  const file = new URL(`../fixtures/abyss/leg-${k}.json.gz`, import.meta.url)
  if (!existsSync(file)) continue
  const tr = JSON.parse(gunzipSync(readFileSync(file)).toString()) as Trace
  const seen = new Map<string, number>()
  play(C, tr, (G) => {
    if (!G.run || G.run.over || G.run.ask) return false
    const w = what(G)
    if (!w || (only.length && !only.some((o) => w.includes(o)))) return false
    const n = (seen.get(w) ?? 0) + 1
    seen.set(w, n)
    if (n === (w.endsWith('fall') ? 10 : 24)) list.push({ name: `${k}-${w}`, G: copy(G), wait: 350 })
    return false
  })
}
console.log(`${list.length} pictures`)
const [w, h] = opt('--size', '1280x720').split('x').map(Number) as [number, number]
const errors = await photograph(list, { out: args[0] ?? 'reports/abyss', size: [w, h], set: JSON.parse(opt('--set', '{}')) as object, sheet: `legs${legs.join('')}`, cols: 3 }) // prettier-ignore
for (const e of errors) console.log(`! ${e}`)
