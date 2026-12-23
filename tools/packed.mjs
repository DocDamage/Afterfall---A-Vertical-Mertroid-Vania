// Packs the sound of the desktop package without loss into src-tauri/packed. Files that are up to date are skipped.
//   node tools/packed.mjs
// The supplied wave files in public/ are only read. The web build keeps using them as they are.
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const cargo = (args) => {
  const r = spawnSync('cargo', args, { stdio: 'inherit', env: { ...process.env, CARGO_TARGET_DIR: 'src-tauri/target/packer' } }) // prettier-ignore
  if (r.status !== 0) process.exit(r.status ?? 1)
}
if (process.argv.includes('--test')) cargo(['test', '--release', '--manifest-path', 'tools/packer/Cargo.toml'])
for (const [from, to] of [
  ['public/audio', 'src-tauri/packed/audio'],
  ['public/afterfall/audio', 'src-tauri/packed/afterfall-audio'],
  ['public/living/audio', 'src-tauri/packed/living-audio'],
]) {
  mkdirSync(to, { recursive: true })
  cargo(['run', '--release', '--quiet', '--manifest-path', 'tools/packer/Cargo.toml', '--', from, to])
}
