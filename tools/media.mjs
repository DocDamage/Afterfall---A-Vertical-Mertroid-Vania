// Mirrors public/ into dist/. Files that are already identical are skipped, so repeated builds do not copy 1.4 GB again.
// Copies are real copies: a tool that edits dist can never alter the supplied originals.
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmdirSync, rmSync, statSync, utimesSync } from 'node:fs'
import { dirname } from 'node:path'
import { IDLE } from './idle.mjs'
import { fileURLToPath } from 'node:url'

const from = fileURLToPath(new URL('../public/', import.meta.url))
const to = fileURLToPath(new URL('../dist/', import.meta.url))
const list = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((d) => d.isFile())
        .map((d) => `${d.parentPath}/${d.name}`.replaceAll('\\', '/').slice(dir.length))
    : []
const all = list(from)
const src = all.filter((f) => !IDLE.test(f))
// Every folder of public/ counts, also one that is left out as a whole, so its files from an older build go too.
const tops = new Set(all.filter((f) => f.includes('/')).map((f) => f.split('/')[0]))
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
// Folders that are empty now, the deepest first.
const dirs = readdirSync(to, { recursive: true, withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => `${d.parentPath}/${d.name}`)
  .sort((a, b) => b.length - a.length)
for (const d of dirs) if (!readdirSync(d).length) rmdirSync(d)
console.log(`${src.length} media files in dist, ${copied} copied, ${dropped} removed`)
