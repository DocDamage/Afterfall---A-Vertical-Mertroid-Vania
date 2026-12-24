/**
 * The road under strain, in a real browser with a save of its own.
 *   node tools/road/strain.ts [built] comfort   less motion, strong contrast and large text in every kind of room
 *   node tools/road/strain.ts [built] pad       a controller alone: talk, throw a lever, travel, leave a trial
 *   node tools/road/strain.ts [built] memory    twelve journeys between the first and the last sanctuary
 * Without a name all three run.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { annexes } from '../../src/abyss/road/annex.ts'
import { giants } from '../../src/abyss/road/giants.ts'
import { baseOf } from '../../src/abyss/road/engine.ts'
import { stageOf } from '../../src/abyss/road/road.ts'
import { stages } from '../../src/abyss/road/stages.ts'
import { frameFrom, idle } from '../../src/input/frame.ts'
import { context } from '../../src/sim/kit.ts'
import { enterRoom } from '../../src/sim/rooms.ts'
import { step } from '../../src/sim/step.ts'
import type { GameState } from '../../src/sim/types.ts'
import { Lane, launch } from '../lane.ts'
import { weigh } from '../soak.view.ts'
import { beside } from './hunt.ts'
import { above, C, kept } from './pilot.ts'

const args = process.argv.slice(2)
const parts = ['comfort', 'pad', 'memory'].filter((p) => !args.some((a) => ['comfort', 'pad', 'memory'].includes(a)) || args.includes(p)) // prettier-ignore
const { browser, url, close } = await launch(args.includes('built') ? 'built' : '', args.includes('--headed'))
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
const l = new Lane('strain', await ctx.newPage(), ctx, url)
l.out = 'reports/road/strain'
mkdirSync(l.out, { recursive: true })
const rest = (G: GameState, n = 1) => {
  for (let i = 0; i < n; i++) step(G, idle(G.run!.tick + 1), C)
  return G
}
/** A recorded way, stopped after a share of its presses. */
function along(name: string, share: number, G: GameState): GameState {
  const items = kept(name)!
  const all = items.reduce((n, it) => n + (Array.isArray(it) ? it[1] : 0), 0)
  let prior = 0
  let n = 0
  for (const it of items)
    if (Array.isArray(it))
      for (let i = 0; i < it[1] && n < all * share; i++, n++) {
        step(G, frameFrom(G.run!.tick + 1, it[0], prior), C)
        prior = it[0]
      }
  return G
}
const click = (key: string) => l.page.locator(`[data-key="${key}"]:visible`).last().click()

async function comfort() {
  await l.ev(`app.apply({ ...app.settings, calm: true, contrast: true, shake: 0, flash: 0, text: 150 })`)
  let quads = 0
  const look = async (G: GameState, name: string) => {
    await l.load(G)
    await l.page.waitForTimeout(500)
    quads = Math.max(quads, await l.ev<number>(`app.view.stats.quads`))
    await l.shot(`calm-${name}`)
  }
  const firsts = stages.filter((q) => stages.find((o) => o.c === q.c) === q)
  for (const st of [...firsts, ...annexes.filter((q) => q.id.startsWith('nadir.') || q.id === 'hidden.limbo')])
    if (kept(`${st.id}-0`)) await look(along(`${st.id}-0`, 0.45, above(st)), st.id)
  for (const g of [giants[0]!, giants[10]!, giants[17]!, giants[26]!])
    await look(along(`giant-${g.row}-scythe`, 0.5, beside(g.row)), `giant-${g.row}`)
  l.ok(quads < 16384, `every picture fits its buffer (${quads} quads)`)
  console.log(`comfort: at most ${quads} quads`)
  await l.ev(`app.apply({ ...app.settings, calm: false, contrast: false, shake: 100, flash: 100, text: 100 })`)
}

async function pad() {
  const push = async (i: number, ms = 90) => {
    await l.ev(`push(${i}, true)`)
    await l.page.waitForTimeout(ms)
    await l.ev(`push(${i}, false)`)
    await l.page.waitForTimeout(110)
  }
  const focus = async (key: string) => {
    for (const way of [13, 12, 15, 14])
      for (let i = 0; i < 24; i++) {
        if ((await l.focus()) === key) return
        await push(way, 60)
      }
    throw Error(`The controller never reaches ${key}, last at ${await l.focus()}`)
  }
  const A = 0, B = 1, X = 2, Y = 3, RB = 5, START = 9 // prettier-ignore
  const talk = stages.find((s) => s.folk.some((f) => f.id === 'limbo.pilgrim'))!
  const G = above(talk)
  const f = talk.folk.find((q) => q.id === 'limbo.pilgrim')!
  const P = G.run!.p
  Object.assign(P, { x: f.x - 0.6, px: f.x - 0.6, y: baseOf(talk) + f.y + 1, py: baseOf(talk) + f.y + 1, vx: 0, vy: 0 })
  await l.load(rest(G, 40))
  await l.ev(`(padOn = true, dispatchEvent(Object.assign(new Event('gamepadconnected'), { gamepad: pad })))`)
  await l.page.waitForTimeout(300)
  await push(Y)
  await l.until(`app.nav.top?.id === 'tale'`, 'the story from the controller')
  await l.shot('pad-tale')
  await focus('b')
  await push(A)
  await l.until(`app.G.af.ab.atlas.picks['limbo.pilgrim'] === 2`, 'the answer from the controller')
  await push(B)
  await l.until(`!app.nav.open`, 'play after the story')

  // A lever answers to a blow and to the interact button.
  const st = stageOf('limbo.bell')!
  const H = above(st)
  const s = st.switches[0]!
  const Q = H.run!.p
  const y = baseOf(st) + st.pieces.reduce((best, p) => (Math.abs(p.x - s.x) < p.w / 2 && p.y <= s.y && p.y > best ? p.y : best), 0) + 0.8 // prettier-ignore
  Object.assign(Q, { x: s.x - 1, px: s.x - 1, y, py: y, vx: 0, vy: 0, face: 1 })
  await l.load(rest(H, 30))
  await l.page.waitForTimeout(200)
  await push(X)
  await l.until(`app.G.run.af.ab.sin.road.live.sw[0] > 0`, 'the lever from the controller')
  await l.page.waitForTimeout(200)
  await l.shot('pad-lever')
  l.ok(!/\{\w+\}/.test(await l.ev<string>(`document.querySelector('#hud').innerText`)), 'labels for the controller')

  // The book: pages with the shoulder buttons, a journey, a trial and the way out.
  const T = above(stages[0]!)
  T.run!.af!.ab!.sin!.road!.beaten = [0, 1, 2]
  T.af!.ab!.atlas!.stops = [0, 1, 2]
  enterRoom(context(C, T, idle(T.run!.tick)), 15, true)
  await l.load(rest(T, 30))
  await push(START)
  await l.until(`app.nav.top?.id === 'pause'`, 'the pause page from the controller')
  await focus('road')
  await push(A)
  await l.until(`app.nav.top?.id === 'road'`, 'the book from the controller')
  await focus('t0')
  await push(A)
  await l.until(`!app.nav.open && app.G.run.ord === 5`, 'the journey from the controller', 30000)
  await l.until(`app.view.ready(app.G)`, 'the first sanctuary', 30000)
  await push(START)
  await l.until(`app.nav.top?.id === 'pause'`, 'the pause page again')
  await focus('road')
  await push(A)
  await l.until(`app.nav.top?.id === 'road'`, 'the book again')
  for (let i = 0; i < 3; i++) await push(RB)
  await focus('r0')
  await l.shot('pad-book')
  await push(A)
  await l.until(`!app.nav.open && app.G.run.af.side.startsWith('rd.trial.')`, 'the trial from the controller', 30000)
  await l.until(`app.view.ready(app.G)`, 'the pictures of the trial', 30000)
  await push(START)
  await l.until(`app.nav.top?.id === 'pause'`, 'the pause page of the trial')
  await focus('leave')
  await push(A)
  await l.until(`!app.nav.open && app.G.run.ord === 5`, 'the sanctuary after the trial', 30000)
  await l.ev(`(padOn = false, dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: pad })))`)
}

async function memory() {
  const cdp = await ctx.newCDPSession(l.page)
  const root = await browser.newBrowserCDPSession()
  const G = above(stages[0]!)
  G.run!.af!.ab!.sin!.road!.beaten = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  G.af!.ab!.atlas!.stops = [0, 8]
  enterRoom(context(C, G, idle(G.run!.tick)), 45, true)
  await l.load(rest(G, 30))
  const rows: { all: number; heap: number; nodes: number; gpu: number }[] = []
  for (let i = 0; i < 12; i++) {
    for (const [n, ord] of [
      [0, 5],
      [8, 45],
    ] as const) {
      // prettier-ignore
      await l.pause()
      await click('road')
      await click(`t${n}`)
      await l.until(`!app.nav.open && app.G.run.ord === ${ord}`, `journey ${i}`, 30000)
      await l.until(`app.view.ready(app.G)`, 'its pictures', 30000)
      await l.page.waitForTimeout(500)
    }
    // A stretch of the first and of the last circle, so that the page of machines and both halls are used.
    for (const id of ['limbo.bell', 'treachery.lake', 'nadir.crossing']) {
      await l.load(along(`${id}-0`, 0.4, above(stageOf(id)!)))
      await l.page.waitForTimeout(400)
    }
    const back = above(stages[0]!)
    back.run!.af!.ab!.sin!.road!.beaten = [0, 1, 2, 3, 4, 5, 6, 7, 8]
    back.af!.ab!.atlas!.stops = [0, 8]
    enterRoom(context(C, back, idle(back.run!.tick)), 45, true)
    await l.load(rest(back, 30))
    await l.page.waitForTimeout(6000)
    await cdp.send('HeapProfiler.collectGarbage')
    const m = await cdp.send('Runtime.getHeapUsage')
    const d = await cdp.send('Memory.getDOMCounters')
    rows.push({ all: await weigh(root), heap: m.usedSize, nodes: d.nodes, gpu: await l.ev(`app.view.stats.bytes`) })
  }
  const mb = (n: number) => (n / 1048576).toFixed(1)
  const a = rows[2]!
  const z = rows.at(-1)!
  l.ok(z.heap < a.heap * 1.1, `script memory ${mb(a.heap)} → ${mb(z.heap)} MiB`)
  l.ok(z.gpu < a.gpu * 1.1, `textures ${mb(a.gpu)} → ${mb(z.gpu)} MiB`)
  l.ok(z.nodes < a.nodes * 1.1, `page nodes ${a.nodes} → ${z.nodes}`)
  l.ok(z.all < a.all * 1.1, `process ${mb(a.all)} → ${mb(z.all)} MiB`)
  writeFileSync(`${l.out}/memory.md`, ['| Round | Process MiB | Script MiB | Page nodes | Texture MiB |', '|---|---|---|---|---|', ...rows.map((r, i) => `| ${i + 1} | ${mb(r.all)} | ${mb(r.heap)} | ${r.nodes} | ${mb(r.gpu)} |`)].join('\n') + '\n') // prettier-ignore
  console.log(`memory: round 3 → 12, process ${mb(a.all)} → ${mb(z.all)}, script ${mb(a.heap)} → ${mb(z.heap)}, textures ${mb(a.gpu)} → ${mb(z.gpu)} MiB, nodes ${a.nodes} → ${z.nodes}`) // prettier-ignore
}

try {
  await l.page.addInitScript(() => {
    const w = window as any
    const p = { id: 'Test Pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], timestamp: 0, buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) } // prettier-ignore
    w.pad = p
    w.padOn = false
    navigator.getGamepads = () => (w.padOn ? [p] : []) as any
    w.push = (i: number, on: boolean) => {
      p.buttons[i] = { pressed: on, touched: on, value: on ? 1 : 0 }
      p.timestamp++
    }
  })
  await l.open()
  for (const p of parts) await { comfort, pad, memory }[p as 'pad']()
} catch (e) {
  l.failures.push(String(e))
  await l.shot('failed')
} finally {
  await close()
}
for (const p of new Set([...l.failures, ...l.problems])) console.log('  ', p)
console.log(`${l.checks} checks, ${l.failures.length} failures, ${l.problems.length} problems`)
process.exit(l.failures.length || l.problems.length ? 1 : 0)
