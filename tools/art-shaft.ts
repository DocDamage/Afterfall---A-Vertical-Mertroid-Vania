/** Exercise the underlying descent separately from the stages superimposed on it. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { C, above } from './road/pilot.ts'
import { tempered } from '../src/content/feel.ts'
import { stages } from '../src/abyss/road/stages.ts'
import { ordAt, PER, LAST, STEP, gateFrom, newWorld } from '../src/abyss/state.ts'
import { kit } from '../src/abyss/kit.ts'
import { context, HY } from '../src/sim/kit.ts'
import { idle } from '../src/input/frame.ts'
import { enterRoom } from '../src/sim/rooms.ts'
import { launch, onlyPainted } from './lane.ts'
const rules = tempered(C)
const dir = 'reports/atlas/shaft'
mkdirSync(dir, { recursive: true })
const { browser, close, url } = await launch('', false)
const errors: string[] = []
try {
  const p = await browser.newPage({ viewport: { width: 480, height: 270 } })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  p.on('pageerror', (e) => errors.push(e.message))
  onlyPainted(p, (s) => errors.push(s))
  await p.goto(url)
  await p.waitForFunction("globalThis.app?.phase==='title'", undefined, { timeout: 60000 })
  const records = []
  for (let n = 0; n < LAST; n += PER) {
    const G = above(stages[0]!, 7, undefined, rules)
    const r = G.run!,
      d = r.af!.ab!
    delete d.sin!.road
    d.from = n
    d.s = newWorld(n, r.seed)
    enterRoom(context(rules, G, idle()), ordAt(n), true)
    r.hold = 0
    r.foes = []
    const rows = Array.from({ length: PER }, (_, i) => {
      const j = n + i,
        q = kit.Descent.rowAt(j)
      return {
        j,
        gate: gateFrom(j),
        x: q.x,
        up: HY - j * STEP,
        kind: q.kind,
        feature: q.feature,
        vision: q.vision,
        circle: q.i,
      }
    })
    const info = await p.evaluate(
      async ({ G, rows }) => {
        const app = (globalThis as any).app,
          v = app.view
        app.after.quiet()
        app.G = G
        app.ghost = null
        app.resume()
        app.nav.reset()
        app.busy = 1
        const r = G.run!,
          world = r.af!.ab!.s
        const wait = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()))
        if (rows[0]!.j % 100 === 0) v.tidy(G)
        await v.prepare(G)
        const start = performance.now()
        while (!v.ready(G) && performance.now() - start < 25000) await wait()
        if (!v.ready(G)) throw Error('unready ' + r.ord)
        for (const row of rows) {
          const { j, up, gate } = row
          world.gate = gate
          world.on = j
          world.tick = 260 + j * 7
          world.x = r.p.x = r.p.px = row.x
          r.p.y = r.p.py = up
          world.y = 5 * j
          r.cam = r.pcam = up - 1
          r.p.sup = 'ab:' + j
          v.render(G, 1, 1 / 60, false)
          if (v.lost || Math.abs(v.abyss.s?.y - j * 5) > 0.01 || !v.abyss.s) throw Error('depth mismatch ' + j)
        }
        return { missing: [...v.assets.missing], room: r.rooms[r.ord]?.tid }
      },
      { G, rows },
    )
    if (info.missing.length) errors.push(n + ' ' + info.missing.join(','))
    records.push({ ord: r.ord, ...info, rows })
    if (n % 100 === 0) {
      console.log(n, info.room, errors.length)
      await p.screenshot({ path: dir + '/' + n + '.jpg', type: 'jpeg', quality: 85 })
    }
  }
  writeFileSync(dir + '/index.json', JSON.stringify({ records, errors }, null, 1))
  console.log('Rows', records.length * PER, 'Errors', errors.length, errors.slice(0, 5))
  if (errors.length) process.exitCode = 1
} finally {
  await close()
}
