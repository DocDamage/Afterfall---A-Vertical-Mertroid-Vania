/**
 * Brings the soundtrack into the game: forty pieces from OST/ beside this checkout, copied without a new encoding and
 * without the notes of the program that made them.
 *   node tools/ost.mjs
 * The names say the album and the number: c01 to c20 are “Crimson Nocturne”, m01 to m20 “The Haunted Manor”.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const from = fileURLToPath(new URL('../../OST/', import.meta.url))
const to = fileURLToPath(new URL('../public/ost/', import.meta.url))
if (!existsSync(from)) throw Error('The folder OST is not beside this checkout.')
mkdirSync(to, { recursive: true })
const files = []
for (const [letter, album] of [
  ['c', 'Crimson'],
  ['m', 'The Haunted'],
]) {
  const dir = readdirSync(from).find((d) => d.startsWith(album))
  if (!dir) throw Error(`${album} is missing.`)
  for (const f of readdirSync(from + dir).filter((f) => f.endsWith('.mp3'))) {
    const n = /^(\d+)\./.exec(f)?.[1]
    if (!n) throw Error(`${f} has no number.`)
    const name = `${letter}${n.padStart(2, '0')}.mp3`
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${from}${dir}/${f}`, '-map', '0:a:0', '-c', 'copy', '-map_metadata', '-1', '-fflags', '+bitexact', to + name]) // prettier-ignore
    files.push(name)
  }
}
files.sort()
writeFileSync(`${to}index.json`, `${JSON.stringify({ files })}\n`)
console.log(`${files.length} pieces in public/ost`)
