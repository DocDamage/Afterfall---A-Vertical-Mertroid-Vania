import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import type { CDPSession } from 'playwright-core'
import { Lane, launch, trace } from './lane.ts'
import { openTrace } from '../src/input/trace.ts'
import { C } from './lane.ts'

const mb = (n: number) => (n / 1048576).toFixed(1)
/** Private memory of the page's own process, which includes decoded sound and driver copies of textures. */
export async function weigh(root: CDPSession): Promise<number> {
  const { processInfo } = await root.send('SystemInfo.getProcessInfo')
  const ids = processInfo.filter((p) => p.type === 'renderer').map((p) => p.id)
  if (!ids.length) return 0
  if (process.platform !== 'win32') {
    const kb = execFileSync('ps', ['-o', 'rss=', '-p', ids.join(',')], { encoding: 'utf8' })
      .trim()
      .split(/\s+/)
      .map(Number)
    return Math.max(...kb) * 1024
  }
  const out = execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      `(Get-Process -Id ${ids.join(',')} -ErrorAction SilentlyContinue | Measure-Object PrivateMemorySize64 -Maximum).Maximum`,
    ],
    { encoding: 'utf8' },
  )
  return Number(out.trim())
}
/** Plays the same recorded Quantum loop again and again through the live loop and measures what stays behind. */
export async function view(loops: number, url: string): Promise<boolean> {
  const { browser, close, url: at } = await launch(url, false)
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await ctx.newPage()
  const t = new Lane('soak', page, ctx, at)
  const cdp = await ctx.newCDPSession(page)
  const root = await browser.newBrowserCDPSession()
  const rows: { all: number; heap: number; nodes: number; gpu: number; textures: number; listeners: number }[] = []
  try {
    // This witness was recorded with the original rules. Under current combat
    // timing it can miss the guardian and wait forever at its draft command.
    t.before = true
    await t.open()
    for (let i = 0; i < loops; i++) {
      await t.load(openTrace(C, trace('quantum-refraction-272')), false)
      await t.auto('quantum-refraction-272', 0, 1600)
      // Hold the replay rate requested above across the game's time-dilation updates.
      await t.ev("Object.defineProperty(app.clock, 'rate', {configurable:true,get:()=>1600,set:()=>{}})")
      await t.page.waitForFunction(`left() === 0 || app.phase !== 'playing'`, undefined, {
        // The game's time dilation now reapplies the player's clock rate each frame.
        timeout: 120000,
        polling: 100,
      })
      await t.ev(`delete app.clock.rate;stopAuto()`)
      await t.until(`!app.busy`, 'the last save')
      await t.ev(`app.toTitle()`)
      // Textures leave a few seconds after their last use, so every loop is measured at the same quiet point.
      await t.page.waitForTimeout(i ? 300 : 1500)
      await cdp.send('HeapProfiler.collectGarbage')
      const m = await cdp.send('Runtime.getHeapUsage')
      const d = await cdp.send('Memory.getDOMCounters')
      const g = await t.ev<{ b: number; n: number }>(
        `({ b: app.view.stats.bytes, n: app.view.gl.info.memory.textures })`,
      )
      rows.push({
        all: await weigh(root),
        heap: m.usedSize,
        nodes: d.nodes,
        listeners: d.jsEventListeners,
        gpu: g.b,
        textures: g.n,
      })
    }
  } catch (e) {
    rows.length || rows.push({ all: 0, heap: 0, nodes: 0, listeners: 0, gpu: 0, textures: 0 })
    t.failures.push(String(e))
  }
  await close()
  const a = rows[1]
  const z = rows.at(-1)
  const ok = !!a && !!z && !t.failures.length && !t.problems.length && z.all < a.all * 1.1 && z.heap < a.heap * 1.1 && z.nodes < a.nodes * 1.1 && z.listeners < a.listeners * 1.1 && z.gpu <= a.gpu * 1.1 // prettier-ignore
  writeFileSync('reports/soak.md', ['| Loop | Process MiB | Script MiB | Page nodes | Listeners | Textures | Texture MiB |', '|---|---|---|---|---|---|---|', ...rows.map((r, i) => `| ${i + 1} | ${mb(r.all)} | ${mb(r.heap)} | ${r.nodes} | ${r.listeners} | ${r.textures} | ${mb(r.gpu)} |`)].join('\n') + '\n') // prettier-ignore
  if (a && z) console.log(`${ok ? 'ok  ' : 'FAIL'} on screen: ${rows.length} loops, process ${mb(a.all)} → ${mb(z.all)} MiB, script memory ${mb(a.heap)} → ${mb(z.heap)} MiB, page nodes ${a.nodes} → ${z.nodes}, listeners ${a.listeners} → ${z.listeners}, textures ${mb(a.gpu)} → ${mb(z.gpu)} MiB`) // prettier-ignore
  for (const f of [...t.failures, ...t.problems].slice(0, 5)) console.log(`     ${f}`)
  return ok
}
