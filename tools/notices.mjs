// Collects license texts of everything shipped in the web bundle. Run after changing dependencies.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const ship = ['three', '@dimforge/rapier2d-compat', 'zod', '@tauri-apps/api']
const packages = ship.map((name) => {
  const dir = new URL(`../node_modules/${name}/`, import.meta.url)
  const p = JSON.parse(readFileSync(new URL('package.json', dir), 'utf8'))
  const file = ['LICENSE', 'LICENSE.md', 'LICENSE-MIT', 'LICENSE_MIT'].find((f) => existsSync(new URL(f, dir)))
  if (!file) throw new Error(`${name} has no license file`)
  return {
    name,
    version: p.version,
    license: p.license,
    text: readFileSync(new URL(file, dir), 'utf8').replace(/\r/g, '').trim(),
  }
})
// The title letters are a file of their own, not a package.
packages.push({
  name: 'Cinzel',
  version: 'SemiBold',
  license: 'OFL-1.1',
  text: readFileSync(new URL('../src/ui/fonts/Cinzel-OFL.txt', import.meta.url), 'utf8')
    .replace(/\r/g, '')
    .trim(),
})
const roles = [
  ['Design, story and game direction', 'Contributor names have not been supplied with this build'],
  ['Artwork and animation', 'Supplied Vertical Vania art pack'],
  ['Score and sound', 'Supplied Vertical Vania audio pack'],
  ['Sound effects', 'Epic Stock Media — Metroidvania Game'],
  ['Pixel effects and weather', 'Pozac — Combat Effects 1–7, 11 and 20'],
  ['Programming and testing', 'Built with Claude Code'],
]
writeFileSync(
  new URL('../src/content/notices.json', import.meta.url),
  JSON.stringify({ roles, packages }, null, 1) + '\n',
)
/** Crates linked into the desktop shell, for every supported system. */
const crates = []
if (existsSync(new URL('../src-tauri/Cargo.lock', import.meta.url))) {
  const meta = JSON.parse(
    execFileSync('cargo', ['metadata', '--format-version', '1', '--locked', '--manifest-path', 'src-tauri/Cargo.toml'], { encoding: 'utf8', maxBuffer: 1 << 28, cwd: new URL('..', import.meta.url), stdio: ['ignore', 'pipe', 'ignore'] }),
  ) // prettier-ignore
  const node = new Map(meta.resolve.nodes.map((n) => [n.id, n]))
  const seen = new Set()
  const walk = (id) => {
    if (seen.has(id)) return
    seen.add(id)
    // Build and test helpers are not part of the program.
    for (const d of node.get(id).deps) if (d.dep_kinds.some((k) => k.kind === null)) walk(d.pkg)
  }
  walk(meta.resolve.root)
  for (const p of meta.packages) {
    if (!seen.has(p.id) || p.id === meta.resolve.root) continue
    const dir = dirname(p.manifest_path)
    const texts = readdirSync(dir)
      .filter((f) => /^(licen[cs]e|copying|notice)/i.test(f) && statSync(`${dir}/${f}`).isFile())
      .map((f) => readFileSync(`${dir}/${f}`, 'utf8').replace(/\r/g, '').trim())
    crates.push({ name: p.name, version: p.version, license: p.license ?? 'see text', texts })
  }
}
// Many packages carry the same words, so each distinct text is printed once with everything it covers.
const texts = new Map()
for (const p of [...packages.map((p) => ({ ...p, texts: [p.text] })), ...crates])
  for (const t of p.texts) texts.set(t, [...(texts.get(t) ?? []), `${p.name} ${p.version}`])
const line = '-'.repeat(72)
writeFileSync(
  new URL('../THIRD_PARTY_NOTICES.txt', import.meta.url),
  [
    'Game assets licensed separately\nEpic Stock Media — Metroidvania Game (https://epicstockmedia.itch.io/metroidvania-game)\nPozac — Combat Effects 1–7, 11 and 20 (https://pozac.itch.io/)',
    'Vertical Vania uses the following open source packages.',
    'The game itself:\n' + packages.map((p) => `  ${p.name} ${p.version}  ${p.license}`).join('\n'),
    'The desktop window (Windows, macOS and Linux together):\n' +
      crates.map((p) => `  ${p.name} ${p.version}  ${p.license}`).join('\n'),
    'A package without a licence file of its own is covered by the licence named beside it. The standard texts are among those below.',
    ...[...texts].map(([t, who]) => `${line}\n${who.join(', ')}\n${line}\n\n${t}`),
  ].join('\n\n') + '\n',
)
console.log(
  `${crates.length} crates, ${crates.filter((c) => !c.texts.length).length} without a bundled licence file, ${texts.size} distinct texts`,
)
console.log(packages.map((p) => `${p.name} ${p.version} ${p.license}`).join('\n'))
