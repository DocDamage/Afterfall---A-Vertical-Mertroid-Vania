/**
 * Plays the built Windows program: real window, real save files, packaged media.
 *   node tools/desktop.ts [path to the program]
 * It uses a throwaway data folder, so the player's own saves are never touched, and it stops only the copies it starts.
 */
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { chromium, type Browser } from 'playwright-core'
import { isShaft } from '../src/abyss/state.ts'
import { play, type Trace } from '../src/input/trace.ts'
import { digest } from '../src/content/hash.ts'
import type { GameState } from '../src/sim/types.ts'
import { open as unseal } from '../src/save/envelope.ts'
import { fullContent } from '../src/afterfall/registry.ts'
import { livingContent } from '../src/living/registry.ts'
import { unboundContent } from '../src/unbound/registry.ts'
import { abyssContent } from '../src/abyss/registry.ts'
import { climb, into } from './after-fuzz.ts'
import { C, Lane, role, when } from './lane.ts'
import { beside } from './road/hunt.ts'
import { above } from './road/pilot.ts'
import { stageOf } from '../src/abyss/road/road.ts'

const LIB = { plain: C, full: fullContent(), living: livingContent(), unbound: unboundContent(), abyss: abyssContent() }

/** The fifth circle in the middle of the recorded descent. */
function shaft(): GameState {
  const file = new URL('./fixtures/abyss/leg-4.json.gz', import.meta.url)
  const tr = JSON.parse(gunzipSync(readFileSync(file)).toString()) as Trace
  return play(LIB.abyss, { ...tr, items: tr.items.slice(0, 700) })
}

const exe = resolve(process.argv[2] ?? 'src-tauri/target/release/vertical-vania.exe')
if (!existsSync(exe)) {
  console.error(`No program at ${exe}. Run npm run desktop:build first.`)
  process.exit(1)
}
const home = mkdtempSync(join(tmpdir(), 'vertical-vania-'))
const data = join(home, 'data')
const saves = join(data, 'saves')
mkdirSync(data)
const PORT = 9337
const live = new Set<ChildProcess>()
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const gone = (p: ChildProcess, ms = 15000) =>
  p.exitCode !== null || p.signalCode !== null
    ? Promise.resolve(true)
    : Promise.race([new Promise<boolean>((ok) => p.once('exit', () => ok(true))), sleep(ms).then(() => false)])

function start(port = PORT) {
  const p = spawn(exe, [], {
    env: {
      ...process.env,
      VERTICAL_VANIA_DATA: data,
      WEBVIEW2_USER_DATA_FOLDER: join(home, `web-${port}`),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port} --autoplay-policy=no-user-gesture-required`,
    },
    stdio: 'ignore',
  })
  live.add(p)
  p.once('exit', () => live.delete(p))
  return p
}
const outside: string[] = []
/** What the first page of the last start showed. */
let first = ''
const media = { ok: 0, bad: [] as string[] }
const arrived = new Set<string>()
const lane = { checks: 0, failures: [] as string[], problems: [] as string[] }
/** The window whose checks are not counted yet. A step that never ends must not hide the failures before it. */
let pending: Lane | null = null
/** Starts the program, attaches to its window and waits for the title. */
async function open(): Promise<{ t: Lane; p: ChildProcess; b: Browser }> {
  // The web view of a stopped copy takes a moment to end, and must not be mistaken for the new one.
  for (
    let i = 0;
    i < 100 &&
    (await fetch(`http://127.0.0.1:${PORT}/json/version`).then(
      () => true,
      () => false,
    ));
    i++
  )
    await sleep(100)
  const p = start()
  let b: Browser | null = null
  for (let i = 0; i < 100 && !b; i++)
    b = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`).catch(() => sleep(200).then(() => null))
  if (!b) throw new Error('The window did not open')
  const ctx = b.contexts()[0]!
  while (!ctx.pages().length) await sleep(50)
  const page = ctx.pages()[0]!
  // The program loads its own page first. Only then can the test ask for the same page with its flag.
  await page.waitForURL(/tauri\.localhost/, { waitUntil: 'load', timeout: 20000 })
  page.on('request', (r) => {
    if (!/^(https?:\/\/(tauri|media|ipc)\.localhost\/|data:|blob:|http:\/\/tauri\.localhost)/.test(r.url()))
      outside.push(r.url())
  })
  page.on('response', (r) => {
    if (!r.url().includes('media.localhost')) return
    if (r.ok()) {
      media.ok++
      arrived.add(new URL(r.url()).pathname)
    } else media.bad.push(r.url())
  })
  const t = new Lane('desktop', page, ctx, 'http://tauri.localhost/')
  // Reloading interrupts whatever the first page was fetching. Only what the second page reports counts.
  await t.until(`document.querySelector('#menu [data-key]')`, 'the first page', 30000)
  await page.waitForLoadState('networkidle')
  first = await page.evaluate<string>(`document.querySelector('#menu').innerText`)
  if (first.includes('restored')) await t.shot('recovered')
  page.once('framenavigated', () => void (t.problems.length = 0))
  t.checks = 0
  pending = t
  await t.open()
  return { t, p, b }
}
const keep = (t: Lane) => {
  lane.checks += t.checks
  lane.failures.push(...t.failures)
  lane.problems.push(...t.problems)
  pending = null
}
/** The window may be gone before the key is let go. Whether the program ended is checked afterwards. */
const quit = async (t: Lane) => {
  await t.to('quit')
  await t.key('Enter').catch((e: unknown) => {
    if (!/closed/.test(String(e))) throw e
  })
}
const disk = (name = 'slot-1.json') => readFileSync(join(saves, name), 'utf8')
const run = `(({hint,...r})=>r)(app.G.run)`

const t0 = Date.now()
try {
  // First start: title, artwork, a new descent, and a save on disk.
  let { t, p, b } = await open()
  t.same(await t.ev(`app.store.backend.kind`), 'desktop', 'saves go to files')
  t.ok(media.ok > 5, `${media.ok} packaged files arrived`)
  t.same(await t.focus(), 'begin', 'a new slot starts on Begin descent')
  await t.key('Enter')
  await t.until(`app.nav.top?.id === 'welcome'`, 'the question about the school')
  await t.press('school')
  await t.until(`app.where === 'drill' && app.phase === 'playing' && app.view.ready(app.G) && app.after.card`, "the couriers' school", 30000) // prettier-ignore
  await t.hold(['KeyD'], `app.G.run.tick > 60`, 'the first steps in the yard')
  await t.shot('school')
  await t.ev(`app.after.leaveDrill()`)
  await t.until(`app.phase === 'title' && !app.busy && app.nav.top?.id === 'title'`, 'the title after the school', 20000) // prettier-ignore
  t.ok(await t.ev(`!app.main.run`), 'the school leaves no descent behind')
  // The question is asked only once.
  await t.press('begin')
  await t.until(`app.phase === 'opening' && app.canSkip()`, 'the opening letter')
  await t.key('Enter')
  await t.until(`app.phase === 'playing' && !app.waited && app.G.run.tick > 20`, 'play on the bridge', 30000)
  await t.until(`app.audio.audio?.context.state === 'running'`, 'the audio device', 20000)
  await t.until(`app.audio.audio.status().world === 'surface'`, 'packaged music', 30000)
  await t.hold(['KeyD'], `app.G.run.p.x > 1`, 'running right')
  await t.shot('bridge')
  t.ok(await t.ev(`!!app.G.run.af?.ab?.sin?.road`), 'a new campaign takes the long road')
  await t.load(when('limbo', (G) => role(G) === 'boss' && !!G.run!.boss && G.run!.boss.mode === 'tell'))
  await t.until(`app.G.run.boss && app.G.run.tick % 60 < 2`, 'a guardian fight')
  await t.shot('guardian')
  await t.key('Escape')
  await t.until(`app.nav.top?.id === 'pause'`, 'pause')
  await t.press('suspend')
  await t.until(`app.phase === 'title' && !app.busy`, 'the title')
  t.ok(await t.ev(`!!app.audio.ost?.found`), 'the soundtrack is packed')
  await t.until(`app.audio.ost.now && app.audio.ost.sounding.some((s) => s.level > 0.05)`, 'a piece of it at the title', 30000) // prettier-ignore
  const kept = await t.ev<GameState['run']>(run)
  const file = await unseal(disk(), LIB, 1)
  t.ok(file.ok, 'the save file passes its own checks')
  t.ok(!existsSync(join(saves, 'slot-1.json.tmp')), 'no temporary file is left behind')
  t.ok(existsSync(join(saves, 'slot-1.json.bak')), 'a backup exists')
  await t.ev(`app.platform.fullscreen(true)`)
  await t.until(`innerWidth >= screen.width - 2 && innerHeight >= screen.height - 2`, 'full screen')
  await t.ev(`app.platform.fullscreen(false)`)
  await t.until(`innerHeight < screen.height - 2`, 'the window again')

  // A second copy must refuse to run beside the first. It shows a notice, and is stopped here.
  const before = disk()
  const twin = start(PORT + 1)
  await sleep(2500)
  const answered = await fetch(`http://127.0.0.1:${PORT + 1}/json/list`).then((r) => r.json(), () => []) // prettier-ignore
  t.ok(!(answered as { url: string }[]).some((x) => x.url.includes('tauri.localhost')), 'a second copy opens no game')
  twin.kill()
  await gone(twin)
  t.same(disk(), before, 'a second copy leaves the save alone')

  // A hard stop in the middle of play loses nothing that was confirmed.
  await t.key('Enter')
  await t.until(`app.nav.top?.id === 'pause'`, 'pause on return')
  await t.key('Enter')
  await t.until(`!app.nav.open && app.G.run.tick > ${kept!.tick + 30}`, 'play to go on')
  keep(t)
  p.kill()
  await gone(p)
  await b.close().catch(() => {})
  ;({ t, p, b } = await open())
  t.same(await t.focus(), 'resume', 'Resume is offered after a hard stop')
  t.same(digest(await t.ev(run)), digest(kept), 'the descent after a hard stop')

  // Closing the window during play suspends the descent first.
  await t.key('Enter')
  await t.until(`app.nav.top?.id === 'pause'`, 'pause on return')
  await t.key('Enter')
  await t.until(`!app.nav.open && app.G.run.tick > ${kept!.tick + 60}`, 'play to go on')
  keep(t)
  execFileSync('powershell', ['-NoProfile', '-Command', `[void](Get-Process -Id ${p.pid}).CloseMainWindow()`])
  lane.checks++
  if (!(await gone(p))) lane.failures.push('the program did not end after its window was closed')
  await b.close().catch(() => {})
  const closed = await unseal(disk(), LIB, 1)
  lane.checks++
  if (!closed.ok || (closed.env.payload.run?.tick ?? 0) <= kept!.tick + 60)
    lane.failures.push('closing did not keep the latest moment of the descent')

  // A damaged save is set aside and the backup is used, with a notice.
  writeFileSync(join(saves, 'slot-1.json'), disk().slice(0, 900))
  ;({ t, p, b } = await open())
  t.ok(
    readdirSync(saves).some((f) => f.startsWith('slot-1.broken-')),
    'the damaged file is kept',
  )
  t.ok(first.includes('The previous one was restored'), 'the player is told')
  t.same(await t.focus(), 'resume', 'the backup still offers Resume')
  // Quit from the menu.
  await quit(t)
  keep(t)
  lane.checks++
  if (!(await gone(p))) lane.failures.push('Quit did not end the program')
  await b.close().catch(() => {})

  // A save of version 1.0.0 becomes a save of the expansion, and the original stays on the disk.
  rmSync(saves, { recursive: true, force: true })
  mkdirSync(saves)
  const old = readFileSync(new URL('./fixtures/saves/base-1.0.0-rest.json', import.meta.url), 'utf8')
  writeFileSync(join(saves, 'slot-1.json'), old)
  ;({ t, p, b } = await open())
  t.ok(
    first.includes('from before Afterfall. An exact copy of it is kept.'),
    'the player is told about the kept original',
  )
  // The same page appears again until the first new save.
  if ((await t.focus()) === 'ok') await t.key('Enter')
  t.same(await t.focus(), 'resume', 'the older descent can go on')
  await t.ev(`app.commit()`)
  await t.until(`!app.busy`, 'the first save of the expansion')
  const grown = await unseal(disk(), LIB, 1)
  const keepNow = grown.ok ? grown.env.payload.after?.keep : undefined
  t.ok(
    grown.ok && grown.env.schema === 6 && keepNow?.lw && keepNow.ub && keepNow.ab,
    'the save has the format of this version',
  )
  const before1 = JSON.parse(old) as { payload: { profile: GameState['profile']; run: GameState['run'] } }
  t.ok(grown.ok && grown.env.payload.run?.id === before1.payload.run?.id, 'the unfinished descent is the same one')
  t.ok(
    grown.ok && grown.env.payload.profile.bestDepth === before1.payload.profile.bestDepth,
    'the deepest descent is the same',
  )
  t.ok((await t.ev<string>(`app.store.original(1)`)) === old, 'the original file is kept, byte for byte')
  // Rooms of the expansion with their packed music, on the way down and on the way up.
  const seen = media.ok
  for (const [name, G, music] of [
    ['station', into(8, 'station', 0), 'station'],
    ['annex', into(3, 'annex.bellspring', 0), ''],
    ['climb', climb('lake'), ''],
    // A stretch, a giant and the ruins of the long road.
    ['road', above(stageOf('gluttony.teeth')!), ''],
    ['giant', beside(1061), ''],
    ['camps', above(stageOf('nadir.camps')!), ''],
    ['shaft', shaft(), ''],
  ] as const) {
    await t.load(G)
    await t.until(`app.view.ready(app.G) && app.G.run.tick % 60 < 2`, name, 30000)
    if (music) await t.until(`app.audio.after.bank?.current?.cue.id === '${music}'`, `the music of ${name}`, 30000)
    await t.shot(name)
    await t.key('Escape')
    await t.until(`app.nav.top?.id === 'pause'`, 'pause')
    await t.press('suspend')
    await t.until(`app.phase === 'title' && !app.busy`, 'the title')
  }
  // The last of them hangs in the shaft. Its ledges, liquids and creatures are in the file as they were on the screen.
  const deep = await unseal(disk(), LIB, 1)
  t.ok(deep.ok && isShaft(deep.env.payload.run?.ord ?? 0), 'the save file holds a descent in the shaft')
  t.same(digest(deep.ok && deep.env.payload.run?.af?.ab), digest(await t.ev(`app.G.run.af.ab`)), 'with the same world')
  t.ok(
    [...arrived].some((f) => f.endsWith('/road/works.webp')),
    'the machines of the long road are packaged',
  )
  t.ok(media.ok > seen + 20, `${media.ok - seen} packaged files of the expansion arrived`)
  await quit(t)
  keep(t)
  lane.checks++
  if (!(await gone(p))) lane.failures.push('Quit did not end the program after the expansion')
  await b.close().catch(() => {})
} catch (e) {
  const last = pending as Lane | null
  if (last)
    console.log(
      await last
        .ev(
          `JSON.stringify({ focus: document.hasFocus(), phase: app.phase, page: app.nav.top?.id, tick: app.G.run?.tick, ready: app.view.ready(app.G) })`,
        )
        .catch(String),
    )
  if (pending) keep(pending)
  lane.failures.push(e instanceof Error ? e.message : String(e))
} finally {
  for (const p of live) p.kill()
  await sleep(800)
  rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
}
if (media.bad.length) lane.failures.push(`packaged files missing: ${media.bad.slice(0, 5).join(' ')}`)
if (outside.length) lane.failures.push(`requests left the program: ${[...new Set(outside)].slice(0, 5).join(' ')}`)
const bad = [...lane.failures, ...new Set(lane.problems)]
for (const f of bad) console.log(`FAIL ${f}`)
console.log(
  `${bad.length ? 'FAIL' : 'ok  '} desktop  ${lane.checks} checks  ${((Date.now() - t0) / 1000).toFixed(0)} s`,
)
process.exit(bad.length ? 1 : 0)
