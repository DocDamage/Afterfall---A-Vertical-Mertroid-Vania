/** Compare the optional Aseprite reference and inspect actual layer positions in the running game. */
import { existsSync, readFileSync } from 'node:fs'
import { C, above } from './pilot.ts'
import { tempered } from '../../src/content/feel.ts'
import { halls } from '../../src/abyss/road/passages.ts'
import { travel } from '../../src/view/depth.ts'
import { launch } from '../lane.ts'
import { idle } from '../../src/input/frame.ts'
import { step } from '../../src/sim/step.ts'
const ref = 'reports/atlas/reference.txt'
if (existsSync(ref)) {
  const lines = readFileSync(ref, 'utf8').trim().split(/\r?\n/)
  if (lines.length !== 6) throw Error('Invalid reference')
  for (const line of lines) {
    const [dist, list] = line.split('\t')
    const frames = list!.split(',').map(Number)
    const err = Math.max(...frames.map((v, i) => Math.abs(v - travel(i, Number(dist) / 240, 3000, 1))))
    console.log('Aseprite', dist, 'pixels over 240 steps. Max error', err)
    if (frames.length !== 241 || !(err <= 1.00001)) throw Error(line)
  }
}
const rules = tempered(C)
const g = above(halls[2]!, 7, undefined, rules)
g.run!.hold = 0
for (let i = 0; i < 14; i++) step(g, idle(), rules)
const { browser, close, url } = await launch('', false)
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  await page.goto(url)
  await page.waitForFunction("globalThis.app?.phase==='title'")
  const results = await page.evaluate(async (G) => {
    const app = (globalThis as any).app
    app.after.quiet()
    app.G = G
    app.resume()
    app.busy = 1
    const v = app.view
    v.tidy(G)
    await v.prepare(G)
    const end = performance.now() + 15000
    while (!v.ready(G) && performance.now() < end) await new Promise((r) => requestAnimationFrame(r))
    if (!v.ready(G)) throw Error('Could not prepare the overlook')
    const rates = {
      'art/limbo/sky.webp': 0.03,
      'art/limbo/landmark.webp': 0.08,
      'art/limbo/middle.webp': 0.14,
      'road/mural.png': 0.08,
    }
    const paths = new Map(Object.keys(rates).map((k) => [v.assets.get(k), k] as const))
    const layers = new Map<string, { dx: number; margin: number }>()
    const draw = v.b.quad
    const old = v.o
    const results = []
    try {
      v.b.quad = function (tex: unknown, ...p: number[]) {
        const key = paths.get(tex)
        if (key) layers.set(key, { dx: v.x - p[4]!, margin: (p[6]! - v.vw) / 2 })
        return draw.call(this, tex, ...p)
      }
      for (const [parallax, calm] of [
        [100, false],
        [50, false],
        [0, false],
        [100, true],
      ] as const) {
        v.o = { ...old, parallax, calm }
        const path = new Map<number, string>()
        for (const x of [-12, -6, 0, 6, 12, 6, 0, -6, -12]) {
          layers.clear()
          G.run!.p.x = G.run!.p.px = v.across = x
          G.run!.p.vx = 0
          v.render(G, 1, 0, false)
          const offsets = []
          for (const [key, rate] of Object.entries(rates)) {
            const layer = layers.get(key)
            if (!layer) throw Error('Missing ' + key)
            const { dx, margin } = layer
            const want = calm ? 0 : (x * rate * parallax) / 100
            if (Math.abs(v.x - x) > 1e-5 || Math.abs(dx - want) > 1e-5 || Math.abs(dx) > margin)
              throw Error(JSON.stringify({ key, x, actual: v.x, dx, want, margin }))
            offsets.push(+dx.toFixed(6))
          }
          if (path.has(x) && path.get(x) !== offsets.join()) throw Error('reversal drift')
          path.set(x, offsets.join())
        }
        results.push({ parallax, calm, at12: path.get(12), steps: 9 })
      }
    } finally {
      v.o = old
      v.b.quad = draw
    }
    return results
  }, g)
  console.log(results)
} finally {
  await close()
}
