// Gathers the packages built on this computer into release/ with SHA-256 checksums and the documents that go with them.
//   node tools/release.mjs
// Nothing is uploaded. Packages are unsigned unless signing was configured for the build, and the notes say so.
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { execFileSync } from 'node:child_process'

const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const { productName } = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'))
const dir = `release/${version}`
mkdirSync(dir, { recursive: true })
const bundle = 'src-tauri/target/release/bundle'
const found = ['nsis', 'appimage', 'macos', 'dmg'].flatMap((k) =>
  existsSync(`${bundle}/${k}`)
    ? readdirSync(`${bundle}/${k}`).filter((f) => /\.(exe|AppImage|dmg|zip)$/.test(f) && f.includes(version) && (k !== 'nsis' || f.startsWith(`${productName}_`))).map((f) => `${bundle}/${k}/${f}`)
    : [],
) // prettier-ignore
if (!found.length) {
  console.error(`No package for ${version}. Run npm run desktop:build first.`)
  process.exit(1)
}
const signed = (f) => {
  if (!f.endsWith('.exe') || process.platform !== 'win32') return 'not checked here'
  // PowerShell treats typographic apostrophes in the product name as quote marks.
  const env = { ...process.env, INSTALLER_PATH: f }
  // Windows PowerShell needs its own Security module even when called from PowerShell 7.
  for (const key of Object.keys(env)) if (key.toLowerCase() === 'psmodulepath') delete env[key]
  return execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      '(Get-AuthenticodeSignature -LiteralPath $env:INSTALLER_PATH -ErrorAction Stop).Status',
    ],
    { encoding: 'utf8', env },
  ).trim() === 'Valid'
    ? 'signed'
    : 'UNSIGNED test build'
}
const sum = (f) =>
  new Promise((ok, no) => {
    const h = createHash('sha256')
    createReadStream(f, { highWaterMark: 1 << 20 })
      .on('data', (b) => h.update(b))
      .on('end', () => ok(h.digest('hex')))
      .on('error', no)
  })
for (const f of ['CHANGELOG.md', 'THIRD_PARTY_NOTICES.txt', 'RELEASE_NOTES.md']) copyFileSync(f, `${dir}/${f}`)
copyFileSync('tools/assets.lock.json', `${dir}/asset-inventory.json`)
const lines = []
for (const f of found) {
  const name = f.split('/').at(-1)
  copyFileSync(f, `${dir}/${name}`)
  lines.push(`${await sum(`${dir}/${name}`)}  ${name}`)
  console.log(`${name}  ${(statSync(f).size / 1e6).toFixed(0)} MB  ${signed(f)}`)
}
writeFileSync(`${dir}/SHA256SUMS`, lines.join('\n') + '\n')
console.log(`Collected in ${dir}. Nothing was uploaded.`)
