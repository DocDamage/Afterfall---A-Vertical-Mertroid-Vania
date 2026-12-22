/**
 * Checks the shipped content against the plan, every room, the pack fixtures and the stored route recordings.
 *   node tools/validate.ts [--write-schema]
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { toJSONSchema } from 'zod'
import { baseContent } from '../src/content/base.ts'
import { canonical } from '../src/content/hash.ts'
import { checkPack } from '../src/content/load.ts'
import { packSchema } from '../src/content/schema.ts'
import type { Trace } from '../src/input/trace.ts'
import { DIR, jobs } from './witness.ts'

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url))
const read = (p: string) => JSON.parse(readFileSync(here(p), 'utf8')) as unknown
let bad = 0
const say = (ok: boolean, what: string) => {
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
}

const C = baseContent()
for (const f of ['catalog', 'rooms']) {
  const plan = `../../Plan/${f}.json`
  if (!existsSync(here(plan))) console.log(`note the plan is not beside this checkout, so ${f}.json was not compared`)
  else say(canonical(read(plan)) === canonical(read(`../src/content/base/${f}.json`)), `${f}.json matches the plan`)
}
say(
  Object.keys(C.rooms).length === 66 && C.campaign.length === 47 && C.quantum.flat().length === 18,
  '66 rooms: 47 campaign, 18 Quantum, 1 optional',
)
say(Object.keys(C.worlds).length === 15 && Object.keys(C.bosses).length === 14, '15 places and 14 guardians')
say(
  Object.keys(C.attacks).length === 36 && Object.keys(C.moves).length === 60 && C.routes.length === 48,
  '36 patterns, 60 techniques and 48 chains',
)
say(!C.reports.some((r) => r.level === 'error'), `room rules, ${C.reports.length} reports`)
for (const r of C.reports) console.log(`     ${r.level} ${r.path}: ${r.message}`)

const text = JSON.stringify(toJSONSchema(packSchema, { io: 'input' }), null, 2) + '\n'
const schema = here('./room-pack.schema.json')
if (process.argv.includes('--write-schema')) writeFileSync(schema, text)
say(existsSync(schema) && readFileSync(schema, 'utf8').replace(/\r/g, '') === text, 'room-pack.schema.json is current')

const packs = here('./fixtures/packs/')
for (const f of readdirSync(packs)) {
  const raw = readFileSync(packs + f, 'utf8')
  const r = checkPack(JSON.parse(raw), C, raw.length)
  const want = !f.startsWith('bad-')
  say(!!r.pack === want, `pack ${f} is ${want ? 'accepted' : 'refused'}`)
  if (!want) for (const x of r.reports.slice(0, 2)) console.log(`     ${x.path}: ${x.message}`)
}

const missing = jobs().filter(
  (j) =>
    !existsSync(`${DIR}${j.id}.json`) ||
    (JSON.parse(readFileSync(`${DIR}${j.id}.json`, 'utf8')) as Trace).rev !== C.revision,
)
say(
  !missing.length,
  `${jobs().length} route recordings belong to this content${missing.length ? `, except ${missing.map((j) => j.id).join(', ')}` : ''}`,
)
console.log(`content revision ${C.revision}`)
process.exit(bad ? 1 : 0)
