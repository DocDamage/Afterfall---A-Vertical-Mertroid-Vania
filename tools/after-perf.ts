/**
 * Long measurements of the expansion in the real browser build.
 *   node tools/after-perf.ts frames  [--minutes 2] [--size 1280x800] [--quality medium] [--built] [--headed]
 *   node tools/after-perf.ts memory  [--play 30] [--rate 400]   thirty minutes of Infinite, played four times as fast
 *   node tools/after-perf.ts station [--trips 50]               fifty visits, which is a hundred changes of place
 * The walker in after-pilot.ts plays Infinite. Frame times are only honest in "frames", which runs at normal speed.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { idle } from '../src/input/frame.ts'
import { context } from '../src/sim/kit.ts'
import { fullContent } from '../src/afterfall/registry.ts'
import { standAt } from '../src/afterfall/pocket.ts'
import { startRun } from '../src/meta/profile.ts'
import { rich } from './after-fuzz.ts'
import { Lane, launch } from './lane.ts'
import { weigh } from './soak.view.ts'

const args = process.argv.slice(2)
const kind = args[0] ?? 'frames'
const opt = (n: string, d: string) => (args.includes(n) ? args[args.indexOf(n) + 1]! : d)
const [width, height] = opt('--size', '1280x800').split('x').map(Number) as [number, number]
const quality = opt('--quality', 'medium')
/** Growth after the warm-up may not pass five parts in a hundred. */
const LIMIT = 1.05
const mb = (n: number) => (n / 1048576).toFixed(0)

/** The walker and the room geometry as one plain script, so the finished build can be measured too. */
async function script(): Promise<string> {
  const r = await build({
    configFile: false,
    logLevel: 'error',
    build: {
      write: false,
      minify: false,
      lib: { entry: fileURLToPath(new URL('./after-pilot.entry.ts', import.meta.url)), name: 'PILOT', formats: ['iife'] },
    },
  }) // prettier-ignore
  const out = (Array.isArray(r) ? r[0]! : r) as { output: { code?: string }[] }
  return out.output[0]!.code!
}

const code = kind === 'station' ? '' : await script()
const { browser, close, url } = await launch(args.includes('--built') ? 'built' : '', args.includes('--headed'))
const ctx = await browser.newContext({ viewport: { width, height } })
const t = new Lane('after-perf', await ctx.newPage(), ctx, url)
const cdp = await ctx.newCDPSession(t.page)
const root = await browser.newBrowserCDPSession()
await t.open()
await t.ev(`app.apply({ ...app.settings, quality: '${quality}' })`)
// The first key press lets the page play sound.
await t.key('ArrowDown')
const main = rich()
await t.page.evaluate((G) => {
  const app = (window as any).app
  app.G = G
  app.toTitle()
}, main)

interface Held { at: string; all: number; heap: number; nodes: number; gpu: number; textures: number; listeners: number } // prettier-ignore
async function held(at: string): Promise<Held> {
  await cdp.send('HeapProfiler.collectGarbage')
  const m = await cdp.send('Runtime.getHeapUsage')
  const d = await cdp.send('Memory.getDOMCounters')
  const g = await t.ev<{ b: number; n: number }>(`({ b: app.view.stats.bytes, n: app.view.gl.info.memory.textures })`)
  return { at, all: await weigh(root), heap: m.usedSize, nodes: d.nodes, listeners: d.jsEventListeners, gpu: g.b, textures: g.n } // prettier-ignore
}
const table = (rows: Held[]) =>
  [
    '| Point | Process MiB | Script MiB | Page nodes | Listeners | Textures | Texture MiB |',
    '|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.at} | ${mb(r.all)} | ${(r.heap / 1048576).toFixed(1)} | ${r.nodes} | ${r.listeners} | ${r.textures} | ${mb(r.gpu)} |`),
  ].join('\n') // prettier-ignore
const median = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1]!
/** Compares the settled first part with the last part. Rooms differ in size, so medians are compared. */
function growth(rows: Held[]) {
  const settled = rows.slice(Math.ceil(rows.length * 0.2))
  const half = settled.length >> 1
  const keys = ['all', 'heap', 'nodes', 'listeners', 'gpu'] as const
  return Object.fromEntries(keys.map((k) => [k, median(settled.slice(half).map((r) => r[k])) / median(settled.slice(0, half).map((r) => r[k]))])) as Record<(typeof keys)[number], number>
} // prettier-ignore

/** Starts Infinite and hands its controls to the walker. */
async function wander(rate: number) {
  await t.page.addScriptTag({ content: code })
  await t.page.evaluate(() => (window as any).app.after.startMode('infinite', { seed: 5 }))
  await t.until(`app.where === 'infinite' && app.phase === 'playing' && !app.waited`, 'Infinite', 30000)
  await t.page.evaluate((rate) => {
    const w = window as any
    const app = w.app
    const p = w.PILOT.make()
    w.walked = p.rooms
    app.clock.rate = rate
    let prior = 0
    app.sampler.sample = (tick: number) => {
      const held = p.press(app.G, app.C)
      const f = { tick, x: (held & 2 ? 127 : 0) - (held & 1 ? 127 : 0), y: (held & 4 ? 127 : 0) - (held & 8 ? 127 : 0), held, pressed: held & ~prior, released: prior & ~held } // prettier-ignore
      prior = held
      return f
    }
    let busy = false
    setInterval(async () => {
      const ask = app.G.run?.ask
      if (app.nav.top?.id === 'pause' && !app.busy) return app.unpause()
      if (busy || !ask || app.busy) return
      busy = true
      const cmd = ask === 'draft' ? { type: 'draft', i: 0 } : ask === 'exit' ? { type: 'exit' } : { type: 'close' }
      const r = await app.act(cmd)
      if (!r.ok) await app.act({ type: 'close' })
      app.nav.reset()
      app.clock.reset()
      busy = false
    }, 50)
  }, rate)
}

let text = ''
let good = true
if (kind === 'frames') {
  const minutes = Number(opt('--minutes', '2'))
  await wander(100)
  await t.page.evaluate(() => {
    const w = window as any
    const app = w.app
    w.samples = []
    const spent: Record<string, number> = { sim: 0, cpu: 0 }
    const wrap = (o: any, k: string, into: string) => {
      const f = o[k]
      o[k] = function (...a: unknown[]) {
        const t0 = performance.now()
        try {
          return f.apply(this, a)
        } finally {
          spent[into]! += performance.now() - t0
        }
      }
    }
    wrap(app, 'tick', 'sim')
    wrap(app, 'run', 'cpu')
    let last = 0
    const loop = (now: number) => {
      requestAnimationFrame(loop)
      const R = app.G.run
      if (last && app.phase === 'playing' && !app.nav.open && !app.busy && R)
        w.samples.push([now - last, spent.cpu, spent.sim, app.view.stats.draws, app.view.stats.quads, app.view.stats.bytes / 1048576, R.rooms[R.ord].tid]) // prettier-ignore
      last = app.nav.open || app.busy ? 0 : now
      spent.sim = spent.cpu = 0
    }
    requestAnimationFrame(loop)
  })
  await t.page.waitForTimeout(minutes * 60000)
  const all = await t.ev<[number, number, number, number, number, number, string][]>(`samples`)
  const gpu = await t.ev<string>(
    `(() => { const g = app.view.gl.getContext(); return String(g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER)) })()`,
  )
  const stalls = await t.ev<number>(`app.stalls`)
  const col = (i: number) => all.map((s) => s[i] as number).sort((a, b) => a - b)
  const row = (n: string, i: number, d = 1) => {
    const v = col(i)
    return `| ${n} | ${[0.5, 0.95, 0.99, 1].map((p) => v[Math.min(v.length - 1, Math.floor(v.length * p))]!.toFixed(d)).join(' | ')} |`
  }
  const slow = [...all].sort((a, b) => b[0] - a[0]).slice(0, 10)
  const late = all.filter((s) => s[0] > 20).length
  text = [
    `# Infinite at normal speed`,
    '',
    `- ${cpus()[0]?.model.trim()}, ${gpu}`,
    `- ${width}×${height}, ${quality} quality, ${args.includes('--built') ? 'finished build' : 'development build'}, ${all.length} frames in ${new Set(all.map((s) => s[6])).size} rooms over ${minutes} minutes`,
    `- Frames later than 20 ms: ${late} (${((late / all.length) * 100).toFixed(2)}%). Pauses caused by a gap over 250 ms: ${stalls}`,
    '',
    '| Measure | p50 | p95 | p99 | Worst |',
    '|---|---|---|---|---|',
    row('Frame interval, ms', 0),
    row('Processor time, ms', 1, 2),
    row('Simulation, ms', 2, 2),
    row('Draw calls', 3, 0),
    row('Quads', 4, 0),
    row('Textures, MiB', 5, 0),
    '',
    `Longest frames: ${slow.map((s) => `${s[0].toFixed(0)} ms in ${s[6]} (processor ${s[1].toFixed(1)} ms)`).join('; ')}`,
  ].join('\n')
} else {
  const rows: Held[] = []
  if (kind === 'memory') {
    const play = Number(opt('--play', '30'))
    const rate = Number(opt('--rate', '400'))
    await wander(rate)
    for (let m = 1; m <= play; m++) {
      await t.until(`app.G.run.tick >= ${m * 7200} || app.G.run.over`, `minute ${m} of play`, (60000 / rate) * 100 * 6)
      rows.push(await held(`minute ${m}`))
      if (await t.ev<string>(`app.G.run.over`)) {
        t.failures.push('The walker was defeated')
        break
      }
    }
    const [n, deep, kinds] = await t.ev<[number, number, number]>(
      `[walked.length, app.G.run.loops, new Set(walked).size]`,
    )
    text = `# Memory over ${play} minutes of Infinite\n\n${n} rooms, ${kinds} of them different, down to loop ${deep}, at ${rate}% speed, ${width}×${height}, ${quality} quality.\n\n`
  } else {
    const trips = Number(opt('--trips', '50'))
    const C = fullContent()
    startRun(C, main, { id: 'trips', seed: 78, mode: 'campaign', start: 5 })
    main.run!.hold = 0
    const S = context(C, main, idle())
    standAt(S, 0, S.geo.plats[0]!.y)
    await t.load(main)
    const times: number[] = []
    for (let i = 0; i < trips; i++) {
      for (const go of ['station', 'leave'] as const) {
        const ms = await t.page.evaluate(async (go) => {
          const app = (window as any).app
          const t0 = performance.now()
          if (go === 'station') app.G.run.ask = 'af.door'
          await app.after.simple({ type: 'af', do: go })
          while (app.busy || app.waited || !app.view.ready(app.G) || app.nav.open)
            await new Promise((ok) => setTimeout(ok, 5))
          return performance.now() - t0
        }, go)
        times.push(ms)
        t.ok(
          ((await t.ev<string>(`app.G.run.rooms[app.G.run.ord].tid`)) === 'station') === (go === 'station'),
          `${go} ${i}`,
        )
        await t.page.waitForTimeout(400)
      }
      if (i % 2) rows.push(await held(`visit ${i + 1}`))
    }
    times.sort((a, b) => a - b)
    text = `# ${trips} visits to the Station\n\nA change of place took ${times[times.length >> 1]!.toFixed(0)} ms at the median and ${times.at(-1)!.toFixed(0)} ms at most.\n\n`
  }
  const g = growth(rows)
  good = Object.values(g).every((v) => v <= LIMIT)
  text += `${table(rows)}\n\nLast part against the settled first part: ${Object.entries(g).map(([k, v]) => `${k} ${((v - 1) * 100).toFixed(1)}%`).join(', ')}. ${good ? 'No sustained growth over 5%.' : 'GROWTH OVER 5%.'}` // prettier-ignore
}
await close()
const bad = [...new Set([...t.failures, ...t.problems])]
mkdirSync('reports', { recursive: true })
writeFileSync(`reports/after-${kind}${kind === 'frames' ? `-${width}x${height}-${quality}` : ''}.md`, text + '\n')
console.log(text)
if (bad.length) console.log('Problems:\n' + bad.slice(0, 8).join('\n'))
process.exit(good && !bad.length ? 0 : 1)
