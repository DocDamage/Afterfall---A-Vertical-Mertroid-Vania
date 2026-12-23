/** Private media snapshot. The checked-in lock is the entire file index. */
import { createHash } from 'node:crypto'
import { openSync, readSync, closeSync, readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from 'node:fs'
import { resolve, dirname, sep } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createWriteStream } from 'node:fs'
import { tmpdir } from 'node:os'

const rows = JSON.parse(readFileSync('tools/assets.lock.json', 'utf8'))
const id = createHash('sha256').update(JSON.stringify(rows)).digest('hex').slice(0, 16)
const [action, arg] = process.argv.slice(2)
const root = resolve('public')
const remote = process.env.VV_MEDIA_URL
const file = resolve(arg || '../Vertical-Vania-private-' + id + '.vvmedia')
const digest = (data) => createHash('sha256').update(data).digest('hex')
if (!['save', 'restore'].includes(action)) throw Error('Use save or restore')
const save = action === 'save'
let source = file
if (!save && !existsSync(file) && !arg && remote) {
  if (new URL(remote).protocol !== 'https:') throw Error('Use HTTPS for private media')
  const response = await fetch(remote)
  if (!response.ok) throw Error('Private media request failed: ' + response.status)
  source = resolve(tmpdir(), 'vv-' + id + '-' + process.pid + '.vvmedia')
  await pipeline(Readable.fromWeb(response.body), createWriteStream(source, { flags: 'wx' }))
}
if (!save && !existsSync(source))
  throw Error('Provide the private snapshot ' + file + ' or run npm run media:restore -- <snapshot>')
if (save && existsSync(file)) throw Error('Snapshot exists, choose a new path')
const fd = openSync(save ? file + '.partial' : source, save ? 'wx' : 'r')
try {
  for (const row of rows) {
    const path = resolve(root, row.path)
    if (!path.startsWith(root + sep)) throw Error('Invalid media path')
    const data = save ? readFileSync(path) : Buffer.allocUnsafe(row.bytes)
    if (!save)
      for (let n = 0; n < data.length;) {
        const count = readSync(fd, data, n, data.length - n, null)
        if (!count) throw Error('Incomplete snapshot at ' + row.path)
        n += count
      }
    if (data.length !== row.bytes || digest(data) !== row.sha256)
      throw Error('Wrong snapshot or modified file: ' + row.path)
    if (save) writeFileSync(fd, data)
    else if (existsSync(path)) {
      if (digest(readFileSync(path)) !== row.sha256) throw Error('Refusing to overwrite ' + row.path)
    } else {
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, data, { flag: 'wx' })
    }
  }
  if (!save && readSync(fd, Buffer.alloc(1), 0, 1, null)) throw Error('Unexpected trailing media')
} finally {
  closeSync(fd)
}
if (save) renameSync(file + '.partial', file)
console.log(rows.length + ' files verified: ' + source)
