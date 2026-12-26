/**
 * Setup, first start, update and uninstall on a clean Windows.
 *   node tools/clean.mjs
 * It opens Windows Sandbox, a throwaway Windows that forgets everything when it is closed, and runs tools/clean.ps1 in it.
 * The sandbox reads this checkout and writes only to reports/clean. It needs Windows Pro with the feature "Windows
 * Sandbox" switched on, and the installer from `npm run desktop:build -- --bundles nsis`.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const game = resolve(fileURLToPath(new URL('..', import.meta.url)))
const out = join(game, 'reports', 'clean')
const box = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsSandbox.exe')
const bundle = join(game, 'src-tauri', 'target', 'release', 'bundle', 'nsis')
const stop = (why) => {
  console.error(why)
  process.exit(1)
}

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
const xml = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
const folder = (host, inside, read) =>
  `<MappedFolder><HostFolder>${xml(host)}</HostFolder><SandboxFolder>${inside}</SandboxFolder><ReadOnly>${read}</ReadOnly></MappedFolder>`
const plan = join(out, 'clean.wsb')
writeFileSync(
  plan,
  `<Configuration>
  <VGpu>Enable</VGpu>
  <MemoryInMB>8192</MemoryInMB>
  <MappedFolders>
    ${folder(game, 'C:\\game', true)}
    ${folder(dirname(process.execPath), 'C:\\node', true)}
    ${folder(out, 'C:\\out', false)}
  </MappedFolders>
  <LogonCommand><Command>powershell.exe -NoProfile -ExecutionPolicy Bypass -File C:\\game\\tools\\clean.ps1</Command></LogonCommand>
</Configuration>
`,
)
if (!existsSync(bundle) || !readdirSync(bundle).some((f) => f.endsWith('-setup.exe')))
  stop('There is no installer. Run npm run desktop:build -- --bundles nsis first.')
if (!existsSync(box))
  stop('Windows Sandbox is not switched on. Turn it on under “Turn Windows features on or off” and restart.')

spawn(box, [plan], { detached: true, stdio: 'ignore' }).unref()
console.log('The sandbox is open. The test takes about ten minutes and must not be closed before it ends.')
const result = join(out, 'result.json')
const t0 = Date.now()
while (!existsSync(result)) {
  if (Date.now() - t0 > 30 * 60000) stop(`No result after half an hour. See ${join(out, 'log.txt')}.`)
  await new Promise((r) => setTimeout(r, 2000))
}
const list = JSON.parse(readFileSync(result, 'utf8').replace(/^\uFEFF/, ''))
for (const c of list) console.log(`${c.ok ? 'ok  ' : 'FAIL'} ${c.what}  ${c.note}`)
const bad = list.filter((c) => !c.ok).length
console.log(`${list.length} checks, ${bad} failures. The sandbox can be closed.`)
process.exit(bad ? 1 : 0)
