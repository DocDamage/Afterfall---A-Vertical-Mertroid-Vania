/**
 * Every automatic check, with independent parts running side by side.
 *   node tools/verify.mjs            source, content, recordings, assets, web build and a browser smoke test
 *   node tools/verify.mjs --release  also the whole play test, the soak, release asset rules, versions and package files
 */
import { spawn } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'

const release = process.argv.includes('--release')
const t0 = Date.now()
const results = []
const run = (name, args) =>
  new Promise((done) => {
    const at = Date.now()
    let text = ''
    const p = spawn(process.execPath, args)
    p.stdout.on('data', (d) => (text += d))
    p.stderr.on('data', (d) => (text += d))
    p.on('close', (code) => {
      const ok = code === 0
      results.push({ name, ok })
      const tail = text.trim().split('\n').slice(ok ? -1 : -80).join('\n     ') // prettier-ignore
      console.log(
        `${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(18)} ${((Date.now() - at) / 1000).toFixed(1).padStart(6)} s  ${tail}`,
      )
      done(ok)
    })
  })
const check = (name, bad) => {
  results.push({ name, ok: !bad.length })
  console.log(`${bad.length ? 'FAIL' : 'ok  '} ${name.padEnd(18)}            ${bad.join('; ') || 'nothing to report'}`)
}
const json = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'))
const bin = (n) => `node_modules/${n}`

// These use the processor only and do not depend on each other.
await Promise.all([
  run('types', [bin('typescript/bin/tsc'), '--noEmit', '-p', '.']),
  run('lint', ['tools/lint.mjs']),
  run('content', ['tools/validate.ts']),
  run('assets', ['tools/assets.ts', ...(release ? ['--release'] : [])]),
])
await run('unit tests', [bin('vitest/vitest.mjs'), 'run', '--reporter=dot'])
await Promise.all([
  run('recordings', ['tools/replay.ts']),
  run('new recordings', ['tools/after-witness.ts', '--check']),
  run('living recordings', ['tools/living-witness.ts', '--check']),
  run('random play', ['tools/after-fuzz.ts', release ? '900' : '300']),
  run('unbound play', ['tools/unbound-fuzz.ts', 'all', release ? '7' : '1']),
  run('texts', ['tools/strings.ts']),
])
// Each leg of the shaft has a process of its own.
await run('shaft recordings', ['tools/abyss/witness.ts', '--check'])
await run('shaft play', ['tools/abyss/fuzz.ts', release ? '7' : '1'])
await Promise.all([
  run('road descents', ['tools/road/campaign.ts', '--check']),
  run('road play', ['tools/road/fuzz.ts', release ? '7' : '1', release ? '3000' : '1200']),
])
const built =
  (await run('web build', [bin('vite/bin/vite.js'), 'build'])) && (await run('media copy', ['tools/media.mjs']))
// Browser checks measure real time, so they never share the machine with the work above.
if (built) {
  const e2e = ['tools/e2e.ts', '--built']
  if (release) {
    await run('play test', e2e)
    await run('road pages', ['tools/road/ui.ts', 'built'])
    await run('road strain', ['tools/road/strain.ts', 'built'])
    await run('soak', ['tools/soak.ts', '--built'])
  } else await run('browser smoke', [...e2e, 'first', 'sound'])
}
if (release) {
  const v = json('package.json').version
  const bad = []
  if (json('src-tauri/tauri.conf.json').version !== v) bad.push('tauri.conf.json has another version')
  if (!readFileSync(new URL('../src-tauri/Cargo.toml', import.meta.url), 'utf8').includes(`version = "${v}"`))
    bad.push('Cargo.toml has another version')
  if (!existsSync('CHANGELOG.md') || !readFileSync('CHANGELOG.md', 'utf8').includes(`## ${v}`))
    bad.push(`CHANGELOG.md has no entry for ${v}`)
  check('versions', bad)
  const dir = 'src-tauri/target/release/bundle/nsis'
  const prefix = `${json('src-tauri/tauri.conf.json').productName}_${v}_`
  const setup = existsSync(dir) ? readdirSync(dir).filter((f) => f.startsWith(prefix) && f.endsWith('-setup.exe')) : []
  // A package built before the latest source change would be checked and shipped by mistake.
  const newest = (d) =>
    Math.max(
      ...readdirSync(d, { withFileTypes: true, recursive: true })
        .filter((e) => e.isFile())
        .map((e) => statSync(`${e.parentPath}/${e.name}`).mtimeMs),
    )
  const source = Math.max(newest('src'), newest('src-tauri/src'), statSync('src-tauri/tauri.conf.json').mtimeMs)
  const old = setup.filter((f) => statSync(`${dir}/${f}`).mtimeMs < source)
  check('Windows package', [
    ...(setup.length ? [] : [`no installer for ${v}, run npm run desktop:build`]),
    ...old.map((f) => `${f} is older than the source`),
  ])
  if (process.platform === 'win32' && setup.length) await run('desktop play', ['tools/desktop.ts'])
  for (const f of setup) console.log(`     ${f}  ${(statSync(`${dir}/${f}`).size / 1e6).toFixed(0)} MB`)
  console.log(
    'note Packages for macOS and Linux, signing and human playtests are not checked here. See TEST_RESULTS.md.',
  )
}
const bad = results.filter((r) => !r.ok)
console.log(
  `\n${bad.length ? `${bad.length} failed: ${bad.map((r) => r.name).join(', ')}` : `All ${results.length} checks passed`} in ${((Date.now() - t0) / 1000).toFixed(0)} s`,
)
process.exit(bad.length ? 1 : 0)
