/**
 * Measures live play on this computer.
 *   node tools/perf.ts [--minutes 1] [--quality high|medium|low] [--size 1920x1080] [--built | --url ...] [--headed] [--only lust,wrath] [--living | --unbound | --abyss | --road] [--slow 4]
 * With --living the recordings of the Living World are used, with its places, moth, effects and music.
 * With --unbound every circle is fought through with new weapons, techniques, powers and creatures, and each guardian once.
 * With --abyss parts of 20 seconds from the proof of the shaft are played, four from every circle.
 * With --road every recorded way of the four-hour descent and every fight with a giant is played, 25 seconds of each.
 * With --slow 4 the page gets a quarter of the processor. That stands in for a slower processor, not for slower graphics.
 * With --threads 2 the whole browser, with its drawing and sound, may only use that many processor threads (Windows).
 * Recorded routes run at normal speed through the real loop. The report keeps the worst frames instead of averaging them away.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { cpus, totalmem } from 'node:os'
import { gunzipSync } from 'node:zlib'
import { abyssContent } from '../src/abyss/registry.ts'
import { openTrace, play, type Trace } from '../src/input/trace.ts'
import { livingContent } from '../src/living/registry.ts'
import type { GameState } from '../src/sim/types.ts'
import { FAMILY } from '../src/unbound/state.ts'
import { B, free, ord, routeStart } from '../tests/unbound/util.ts'
import { C, Lane, launch, trace } from './lane.ts'
import { JOBS } from './living-witness.ts'
import { jobs } from './witness.ts'

const args = process.argv.slice(2)
const opt = (n: string, d: string) => (args.includes(n) ? args[args.indexOf(n) + 1]! : d)
const minutes = Number(opt('--minutes', '1'))
const quality = opt('--quality', 'medium')
const [width, height] = opt('--size', '1920x1080').split('x').map(Number) as [number, number]
const only = opt('--only', '')
const slowed = Number(opt('--slow', '1'))
const threads = Number(opt('--threads', '0'))
const living = args.includes('--living')
const unbound = args.includes('--unbound')
const road = args.includes('--road')
const abyss = args.includes('--abyss') || road
const L = living ? livingContent() : C
const CIRCLES = ['limbo', 'lust', 'gluttony', 'greed', 'wrath', 'heresy', 'violence', 'fraud', 'treachery']
const rec = (id: string): Trace => living ? JSON.parse(readFileSync(new URL(`./fixtures/living/${id}.json`, import.meta.url), 'utf8')) as Trace : trace(id) // prettier-ignore
/** A fight with pressed buttons that never repeats itself for long: strings, charges, exchanges, techniques and powers. */
function brawl(c: number, boss: boolean): { state: GameState; items: Trace['items'] } {
  const w = 12 + ((c * 2 + (boss ? 1 : 0)) % 12)
  const s = free(ord(`${CIRCLES[c]}.${boss ? 'boss' : 'lesson'}`), { weapon: FAMILY[w]!, reserve: FAMILY[c]! })
  s.R.foes = []
  if (!boss) {
    s.stand(0, 0)
    s.R.foes = [0, 1, 2, 3, 4, 5].map((i) => s.creature((c * 8 + i) % 72, [-3, -2, 2, 3, 4, -4][i]!))
  }
  // Invented creatures have high numbers. A file cannot hold a list with holes, so the list is filled up to them.
  for (const m of Object.values(s.R.rooms)) while (m.spawn.length < 99) m.spawn.push(0)
  let r = 7 + c * 31 + (boss ? 5 : 0)
  const next = () => (r = (r * 48271) % 2147483647) / 2147483647
  const acts = [32, 32, 32, B.heavy, B.heavy, B.art, B.travel, B.cycle, B.power, B.overdrive, B.finish, 64, 16]
  const items: [number, number][] = []
  for (let n = 0; n < 9 * 120;) {
    const way = next() < 0.5 ? 1 : 2
    const act = acts[Math.floor(next() * acts.length)]!
    const long = act === B.heavy && next() < 0.4 ? 80 : 6
    items.push([act | (next() < 0.4 ? way : 0), long], [next() < 0.7 ? way : 0, 14])
    n += long + 14
  }
  return { state: s.G, items }
}
/** Parts of the recorded descent through the shaft. A part begins where no button is held and holds no menu command. */
function shaft(c: number): Map<string, { state: GameState; items: Trace['items'] }> {
  const file = new URL(`./fixtures/abyss/leg-${c}.json.gz`, import.meta.url)
  const tr = JSON.parse(gunzipSync(readFileSync(file)).toString()) as Trace
  const long = (it: Trace['items'][number]) => (Array.isArray(it) ? it[1] : 0)
  const total = tr.items.reduce((n, it) => n + long(it), 0)
  const out = new Map<string, { state: GameState; items: Trace['items'] }>()
  let state = tr.state!
  let from = 0
  let at = 0
  for (let k = 0; k < 4; k++) {
    let to = from
    for (; at < (total * k) / 4 || (to && ((tr.items[to - 1] as number[])[0] || !Array.isArray(tr.items[to]))); to++) at += long(tr.items[to]!) // prettier-ignore
    state = play(abyssContent(), { ...tr, state, items: tr.items.slice(from, to) })
    from = to
    const items: Trace['items'] = []
    for (let i = to, n = 0; n < 20 * 120 && Array.isArray(tr.items[i]); i++) {
      items.push(tr.items[i]!)
      n += long(tr.items[i]!)
    }
    out.set(`${CIRCLES[c]}.${k + 1}`, { state: JSON.parse(JSON.stringify(state)) as GameState, items })
  }
  return out
}
/** Recorded ways of the four-hour road, from the middle of each where the machines run. */
async function ways(): Promise<Map<string, { state: GameState; items: Trace['items'] }>> {
  const { above, C, kept } = await import('./road/pilot.ts')
  const { beside } = await import('./road/hunt.ts')
  const { stages } = await import('../src/abyss/road/stages.ts')
  const { giants } = await import('../src/abyss/road/giants.ts')
  const out = new Map<string, { state: GameState; items: Trace['items'] }>()
  const list = [
    ...stages.map((q) => ({ id: q.id, c: q.c, file: `${q.id}-0`, G: () => above(q) })),
    ...giants.map((q) => ({ id: `${CIRCLES[q.c]}.giant${q.row}`, c: q.c, file: `giant-${q.row}-scythe`, G: () => beside(q.row) })), // prettier-ignore
  ].sort((a, b) => a.c - b.c)
  for (const q of list) {
    const items = kept(q.file)
    if (!items || (only && !only.split(',').some((o) => q.id.startsWith(o)))) continue
    out.set(q.id, { state: { ...q.G() }, items: items.filter((it) => Array.isArray(it)) as Trace['items'] })
  }
  if (!out.size) throw Error(`No recorded way under ${C.revision}`)
  return out
}
const parts = road
  ? await ways()
  : new Map(abyss ? CIRCLES.flatMap((n, c) => (!only || only.includes(n) ? [...shaft(c)] : [])) : [])
interface Sample { dt: number; cpu: number; sim: number; draw: number; draws: number; quads: number; mib: number; foes: number; shots: number; voices: number; at: string } // prettier-ignore

const { browser, close, url } = await launch(
  args.includes('--built') ? 'built' : opt('--url', ''),
  args.includes('--headed'),
)
/** Holds every process of this browser on the first threads. Processes that it starts later inherit the limit. */
if (threads)
  console.log(
    execFileSync('powershell.exe', ['-NoProfile', '-Command', `$n = 0; Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -match 'playwright_chromiumdev_profile' } | ForEach-Object { (Get-Process -Id $_.ProcessId).ProcessorAffinity = ${2 ** threads - 1}; $n++ }; "$n processes on ${threads} threads"`]).toString().trim(),
  ) // prettier-ignore
const ctx = await browser.newContext({ viewport: { width, height } })
const page = await ctx.newPage()
if (slowed > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: slowed })
const t = new Lane('perf', page, ctx, url)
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
  // Gaps that paused play, with their length and the time since the tool jumped to this place.
  w.gaps = []
  w.began = performance.now()
  let stalls = app.stalls
  let prior = 0
  const loop = (now: number) => {
    requestAnimationFrame(loop)
    if (app.stalls > stalls) w.gaps.push({ gap: now - prior, since: now - w.began })
    stalls = app.stalls
    prior = now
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
const legs = (abyss ? [...parts.keys()] : unbound ? CIRCLES.flatMap((n, c) => [`${n}.fight`, `${n}.guardian`, ...(c < 9 ? [`${n}.route`] : [])]) : (living ? JOBS.filter((j) => !j.plain) : jobs()).map((j) => j.id)).filter((id) => !only || only.split(',').some((o) => id.startsWith(o))) // prettier-ignore
const end = Date.now() + minutes * 60000
let i = 0
let pauses = 0
const gaps: { gap: number; since: number; leg: string }[] = []
while (Date.now() < end) {
  const id = legs[i++ % legs.length]!
  await t.ev(`(window.began = performance.now())`)
  if (abyss) {
    const part = parts.get(id)!
    await t.load(part.state, false)
    await t.auto({ items: part.items } as Trace, 0, 100)
  } else if (unbound) {
    const [name, kind] = id.split('.') as [string, string]
    const c = CIRCLES.indexOf(name)
    const own = kind === 'route' ? { state: routeStart(c), items: (JSON.parse(readFileSync(new URL(`../tests/unbound/routes/${c}.json`, import.meta.url), 'utf8')) as Trace).items } : brawl(c, kind === 'guardian') // prettier-ignore
    await t.load(own.state, false)
    await t.auto({ items: own.items } as Trace, 0, 100)
    // Nobody falls before the time is over, so that every leg stays a fight.
    if (kind !== 'route')
      await t.ev(`(window.keep = setInterval(() => {
        const R = app.G.run
        if (!R || R.over) return
        R.hp = Math.max(R.hp, 6)
        R.soul = Math.max(R.soul, 80)
        for (const f of R.foes) f.hp = Math.max(f.hp, f.max * 0.6)
        if (R.boss) R.boss.hp = Math.max(R.boss.hp, R.boss.max * 0.4)
      }, 100))`)
  } else {
    await t.load(openTrace(L, rec(id)), false)
    await t.auto(rec(id), 0, 100)
  }
  await t.page.waitForFunction(`left() === 0 || app.phase !== 'playing' || Date.now() > ${end}`, undefined, {
    timeout: 120000,
    polling: 200,
  })
  await t.ev(`(stopAuto(), clearInterval(window.keep))`)
  all.push(...(await t.ev<Sample[]>(`samples.splice(0)`)).map((s) => ({ ...s, leg: id })))
  gaps.push(...(await t.ev<typeof gaps>(`gaps.splice(0)`)).map((g) => ({ ...g, leg: id })))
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
/** Textures that arrived since three frames before. */
const grown = (s: Sample) => s.mib - (all[Math.max(0, all.indexOf(s as (typeof all)[number]) - 3)]?.mib ?? s.mib)
const slow = [...all].sort((a, b) => b.dt - a.dt).slice(0, 12)
const text = `# Performance capture

- Processor: ${cpus()[0]?.model.trim()} (${cpus().length} threads)${slowed > 1 ? `, slowed ${slowed} times for the page` : ''}${threads ? `, the browser on ${threads} threads` : ''}, ${Math.round(totalmem() / 2 ** 30)} GiB memory
- Graphics: ${gpu}
- ${width}×${height}, ${quality} quality, ${args.includes('--headed') ? 'visible window' : 'headless window'}, ${all.length} frames over ${minutes} minutes of recorded play in ${new Set(all.map((s) => s.leg)).size} areas
- Pauses caused by a gap over 250 ms: ${pauses}, ${gaps.filter((g) => g.since > 4000).length} of them more than four seconds after the tool jumped to a place. Script memory at the end: ${heap} MiB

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

The measuring browser keeps a copy of every download for its inspector. Four music stems of up to 19 MB then stop the page for 30 to 40 ms each. The same files in an Edge without inspector cause no long frame (measured 2026-12-23, 12 of 12 rounds at 17 to 19 ms).

Longest frames: ${slow.map((s) => `${s.dt.toFixed(0)} ms in ${s.leg} at ${s.at} (processor ${s.cpu.toFixed(1)} ms, textures ${grown(s) >= 0 ? '+' : ''}${grown(s).toFixed(0)} MiB)`).join('; ')}
${
  gaps.length
    ? `
Pauses: ${gaps.map((g) => `${g.leg} after ${(g.since / 1000).toFixed(1)} s, ${g.gap.toFixed(0)} ms`).join('; ')}
`
    : ''
}`
mkdirSync('reports', { recursive: true })
writeFileSync(
  `reports/performance-${road ? 'road-' : abyss ? 'abyss-' : unbound ? 'unbound-' : living ? 'living-' : ''}${quality}${slowed > 1 ? `-slow${slowed}` : ''}${threads ? `-threads${threads}` : ''}.md`,
  text,
)
console.log(text)
if (t.problems.length) console.log([...new Set(t.problems)].join('\n'))
