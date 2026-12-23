// Mirrors public/ into dist/. Files that are already identical are skipped, so repeated builds do not copy 1.4 GB again.
// Copies are real copies: a tool that edits dist can never alter the supplied originals.
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, utimesSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const from = fileURLToPath(new URL('../public/', import.meta.url))
const to = fileURLToPath(new URL('../dist/', import.meta.url))
const list = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((d) => d.isFile())
        .map((d) => `${d.parentPath}/${d.name}`.replaceAll('\\', '/').slice(dir.length))
    : []
// The early studies are reference artwork, and the modules are compiled into the game (Afterfall/docs/07).
const IDLE = /^(afterfall\/(actors\/|manifest\.json$|[^/]+\.mjs$)|living\/[^/]+\.mjs$)/
const src = list(from).filter((f) => !IDLE.test(f))
const tops = new Set(src.map((f) => f.split('/')[0]))
const want = new Set(src)
let copied = 0
for (const f of src) {
  const a = statSync(from + f)
  const b = existsSync(to + f) ? statSync(to + f) : null
  if (b && b.size === a.size && Math.abs(b.mtimeMs - a.mtimeMs) < 2) continue
  mkdirSync(dirname(to + f), { recursive: true })
  copyFileSync(from + f, to + f)
  utimesSync(to + f, a.atime, a.mtime)
  copied++
}
// Only folders this script fills are cleaned.
let dropped = 0
for (const f of list(to))
  if (tops.has(f.split('/')[0]) && !want.has(f)) {
    rmSync(to + f)
    dropped++
  }
console.log(`${src.length} media files in dist, ${copied} copied, ${dropped} removed`)
