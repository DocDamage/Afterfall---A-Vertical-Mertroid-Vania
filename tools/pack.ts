/**
 * Room pack tools.
 *   node tools/pack.ts scaffold ROOM OUT.json [--id my-pack]    start a pack from a built-in lesson or trial
 *   node tools/pack.ts export ROOM OUT.json                     write one built-in room, unchanged, as a pack
 *   node tools/pack.ts validate FILE.json [--quick]             check the format, then complete every room
 *   node tools/pack.ts list                                     rooms that may be replaced
 * Existing files are never overwritten.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { baseContent } from '../src/content/base.ts'
import { checkPack } from '../src/content/load.ts'
import { roomsSchema, type Pack } from '../src/content/schema.ts'
import { provePack } from '../src/world/packs.ts'

const [verb, a, b] = process.argv.slice(2)
const opt = (n: string) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : undefined)
const stop = (why: string): never => {
  console.error(why)
  process.exit(1)
}
const C = baseContent()
const raw = roomsSchema.parse(
  JSON.parse(readFileSync(new URL('../src/content/base/rooms.json', import.meta.url), 'utf8')),
)
const free = raw.rooms.filter(
  (r) => ['lesson', 'trial'].includes(r.id.split('.')[1] ?? '') && !['limbo', 'surface', 'nadir'].includes(r.world),
)

/** One platform, prop, enemy or hazard per line. */
const tidy = (p: Pack) =>
  JSON.stringify(p, null, 2).replace(/\[\s+([^[\]{}]*?)\s+\]/g, (_, x: string) => `[${x.replace(/\s*\n\s*/g, ' ')}]`) +
  '\n'

if (verb === 'list') for (const r of free) console.log(`${r.id.padEnd(20)} ${r.role.padEnd(8)} ${r.height} m`)
else if (verb === 'scaffold' || verb === 'export') {
  if (!a || !b) stop(`Usage: pack ${verb} ROOM OUT.json`)
  const room = free.find((r) => r.id === a) ?? stop(`${a} cannot be replaced. Run "pack list" for the rooms that can.`)
  if (existsSync(b!)) stop(`${b} already exists. Choose another name.`)
  const id = opt('--id') ?? (verb === 'scaffold' ? 'my-pack' : `copy-of-${a!.replace('.', '-')}`)
  const pack: Pack = { schema: 1, id, version: '1.0.0', rooms: [room] }
  const r = checkPack(pack, C)
  if (!r.pack) stop(r.reports.map((x) => `${x.path}: ${x.message}`).join('\n'))
  writeFileSync(b!, tidy(pack), { flag: 'wx' })
  console.log(`Wrote ${b}. Edit it, then run: npm run pack -- validate ${b}`)
} else if (verb === 'validate') {
  if (!a) stop('Usage: pack validate FILE.json')
  const text = readFileSync(a!, 'utf8')
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (e) {
    stop(`Not valid JSON: ${e instanceof Error ? e.message : String(e)}`)
  }
  const r = checkPack(data, C, text.length)
  for (const x of r.reports) console.log(`${x.level.padEnd(7)} ${x.path}: ${x.message}`)
  if (!r.pack) stop('The pack was refused.')
  if (!process.argv.includes('--quick')) {
    let ok = true
    provePack(r.pack!, (p) => {
      ok &&= p.ok
      console.log(
        `${p.ok ? 'ok     ' : 'FAIL   '} ${p.room}${p.ok ? ' can be completed with starter equipment' : `: ${p.why}`}`,
      )
    })
    if (!ok) stop('Every room must be completable before the pack can be used.')
  }
  console.log(`${r.pack!.id} ${r.pack!.version} is valid.`)
} else stop('Usage: pack list | scaffold ROOM OUT.json | export ROOM OUT.json | validate FILE.json')
