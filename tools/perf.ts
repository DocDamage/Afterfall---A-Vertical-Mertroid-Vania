/**
 * Measures live play on this computer.
 *   node tools/perf.ts [--minutes 1] [--quality high|medium|low] [--size 1920x1080] [--built | --url ...] [--headed] [--only lust,wrath] [--living]
 * With --living the recordings of the Living World are used, with its places, moth, effects and music.
 * Recorded routes run at normal speed through the real loop. The report keeps the worst frames instead of averaging them away.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { cpus, totalmem } from 'node:os'
import { openTrace, type Trace } from '../src/input/trace.ts'
import { livingContent } from '../src/living/registry.ts'
import { C, Lane, launch, trace } from './lane.ts'
import { JOBS } from './living-witness.ts'
import { jobs } from './witness.ts'

const args = process.argv.slice(2)
const opt = (n: string, d: string) => (args.includes(n) ? args[args.indexOf(n) + 1]! : d)
const minutes = Number(opt('--minutes', '1'))
const quality = opt('--quality', 'medium')
const [width, height] = opt('--size', '1920x1080').split('x').map(Number) as [number, number]
const only = opt('--only', '')
const living = args.includes('--living')
const L = living ? livingContent() : C
const rec = (id: string): Trace => living ? JSON.parse(readFileSync(new URL(`./fixtures/living/${id}.json`, import.meta.url), 'utf8')) as Trace : trace(id) // prettier-ignore
interface Sample { dt: number; cpu: number; sim: number; draw: number; draws: number; quads: number; mib: number; foes: number; shots: number; voices: number; at: string } // prettier-ignore

const { browser, close, url } = await launch(
  args.includes('--built') ? 'built' : opt('--url', ''),
  args.includes('--headed'),
)
const ctx = await browser.newContext({ viewport: { width, height } })
const t = new Lane('perf', await ctx.newPage(), ctx, url)
await t.open()
await t.ev(`app.apply({ ...app.settings, quality: '${quality}' })`)
await t.key('ArrowDown')
await t.page.evaluate(() => {
  const w = window as any
  const app = w.app
  w.samples = []
  let sim = 0
  let draw = 0
  let cpu = 0
  const wrap = (o: any, k: string, add: (ms: number) => void) => {
    const f = o[k]
    o[k] = function (...a: unknown[]) {
      const t0 = performance.now()
      try {
        return f.apply(this, a)
      } finally {
        add(performance.now() - t0)
      }
    }
  }
  wrap(app, 'tick', (ms) => (sim += ms))
  wrap(app.view, 'render', (ms) => (draw += ms))
  wrap(app, 'run', (ms) => (cpu += ms))
  let last = 0
  const loop = (now: number) => {
    requestAnimationFrame(loop)
    const R = app.G.run
    const s = app.view.stats
    if (last && app.phase === 'playing' && !app.nav.open && !app.busy && R)
      w.samples.push({
        dt: now - last,
        cpu,
        sim,
        draw,
        draws: s.draws,
        quads: s.quads,
        mib: s.bytes / 1048576,
        foes: R.foes.length,
        shots: R.shots.length,
        voices: app.audio.audio?.status().voices ?? 0,
        at: `${R.ord}:${R.tick}`,
      })
    last = app.nav.open || app.busy ? 0 : now
    sim = draw = cpu = 0
  }
  requestAnimationFrame(loop)
})
const all: (Sample & { leg: string })[] = []
const legs = (living ? JOBS.filter((j) => !j.plain) : jobs()).map((j) => j.id).filter((id) => !only || only.split(',').some((o) => id.startsWith(o))) // prettier-ignore
const end = Date.now() + minutes * 60000
let i = 0
let pauses = 0
while (Date.now() < end) {
  const id = legs[i++ % legs.length]!
  await t.load(openTrace(L, rec(id)), false)
  await t.auto(rec(id), 0, 100)
  await t.page.waitForFunction(`left() === 0 || app.phase !== 'playing' || Date.now() > ${end}`, undefined, {
    timeout: 120000,
    polling: 200,
  })
  await t.ev(`stopAuto()`)
  all.push(...(await t.ev<Sample[]>(`samples.splice(0)`)).map((s) => ({ ...s, leg: id })))
  await t.until(`!app.busy`, 'the last save')
}
pauses = await t.ev<number>(`app.stalls`)
const heap = await t.ev<number>(`Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576)`)
const gpu = await t.ev<string>(
  `(() => { const g = app.view.gl.getContext(); return String(g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER)) })()`,
)
await close()

const pct = (k: keyof Sample, p: number) => {
  const v = all.map((s) => s[k] as number).sort((a, b) => a - b)
  return v[Math.min(v.length - 1, Math.floor(v.length * p))] ?? 0
}
const row = (n: string, k: keyof Sample, d = 1) =>
  `| ${n} | ${[0.5, 0.95, 0.99, 1].map((p) => pct(k, p).toFixed(d)).join(' | ')} |`
const slow = [...all].sort((a, b) => b.dt - a.dt).slice(0, 12)
const text = `# Performance capture

- Processor: ${cpus()[0]?.model.trim()} (${cpus().length} threads), ${Math.round(totalmem() / 2 ** 30)} GiB memory
- Graphics: ${gpu}
- ${width}×${height}, ${quality} quality, ${args.includes('--headed') ? 'visible window' : 'headless window'}, ${all.length} frames over ${minutes} minutes of recorded play in ${new Set(all.map((s) => s.leg)).size} areas
- Pauses caused by a gap over 250 ms: ${pauses}. Script memory at the end: ${heap} MiB

| Measure | p50 | p95 | p99 | Worst |
|---|---|---|---|---|
${row('Frame interval, ms', 'dt')}
${row('Processor time, ms', 'cpu', 2)}
${row('Simulation, ms', 'sim', 2)}
${row('Drawing, ms', 'draw', 2)}
${row('Draw calls', 'draws', 0)}
${row('Quads', 'quads', 0)}
${row('Textures, MiB', 'mib', 0)}
${row('Enemies', 'foes', 0)}
${row('Projectiles', 'shots', 0)}
${row('Voices', 'voices', 0)}

Longest frames: ${slow.map((s) => `${s.dt.toFixed(0)} ms in ${s.leg} at ${s.at} (processor ${s.cpu.toFixed(1)} ms)`).join('; ')}
`
mkdirSync('reports', { recursive: true })
writeFileSync(`reports/performance-${living ? 'living-' : ''}${quality}.md`, text)
console.log(text)
if (t.problems.length) console.log([...new Set(t.problems)].join('\n'))
