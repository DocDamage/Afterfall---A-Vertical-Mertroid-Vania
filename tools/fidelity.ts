/**
 * Measures how faithfully the running game shows its figures.
 *   node tools/fidelity.ts [OUT folder] [--size 1920x1080]
 * The same moments are drawn at the chosen size and at twice that size. The larger picture, reduced with a good filter,
 * is the reference. The report gives the difference around the courier for every quality setting, once for a still
 * picture and once for a figure that moves by parts of a pixel, where missing filtering shows as shimmer.
 */
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { free, ord } from '../tests/unbound/util.ts'
import type { GameState } from '../src/sim/types.ts'
import { copy } from './photo.ts'
import { launch, onlyPainted } from './lane.ts'

interface Img { resize(w: number, h: number, o: object): Img; extract(o: object): Img; removeAlpha(): Img; raw(): Img; jpeg(o: object): Img; toBuffer(): Promise<Buffer>; toFile(f: string): Promise<unknown> } // prettier-ignore
const sharp = createRequire(new URL('../../ArtTools/package.json', import.meta.url))('sharp') as (b: Buffer, o?: object) => Img // prettier-ignore
const args = process.argv.slice(2)
const out = args[0]?.startsWith('--') ? '' : (args[0] ?? '')
const [w, h] = (args.includes('--size') ? args[args.indexOf('--size') + 1]! : '1920x1080').split('x').map(Number) as [number, number] // prettier-ignore
if (out) mkdirSync(out, { recursive: true })
const stand = () => free(ord('limbo.lesson'), { weapon: 'scythe' }).stand(0, 1).go(30)
/** The base drawing and one of the packed weapon drawings. */
const STATES = { standing: stand().G, striking: stand().swing(5, 0.45).G }
const { browser, close, url } = await launch('', false)
const errors = new Set<string>()
const STEPS = 6
/** Side of the measured square in pixels of the chosen size. */
const size = Math.round(160 * (h / 1080))

async function shots(G: GameState, k: number, set: object): Promise<Buffer[]> {
  const ctx = await browser.newContext({ viewport: { width: w * k, height: h * k } })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.add(String(e)))
  onlyPainted(page, (t) => errors.add(t))
  await page.goto(url)
  await page.waitForFunction(`globalThis.app?.phase === 'title'`, undefined, { timeout: 60000 })
  await page.evaluate(
    async ([G, set]) => {
      const app = (globalThis as any).app
      app.after.quiet()
      app.apply({ ...app.settings, shake: 0, motes: false, calm: true, scale: 100, ...set })
      app.G = G
      app.ghost = null
      app.resume()
      await app.view.prepare(app.G)
      app.nav.reset()
      app.busy = 1
      app.hud.arriveLeft = 0
    },
    [copy(G), set] as const,
  )
  await page.waitForFunction(`app.view.ready(app.G)`, undefined, { timeout: 25000 })
  await page.waitForTimeout(900)
  const x0 = (await page.evaluate(`app.G.run.p.x`)) as number
  const list: Buffer[] = []
  for (let i = 0; i < STEPS; i++) {
    // A sixth of a pixel further each time.
    await page.evaluate(
      `Object.assign(app.G.run.p, { x: ${x0 + (i / STEPS) * (18 / h)}, px: ${x0 + (i / STEPS) * (18 / h)} })`,
    )
    await page.waitForTimeout(140)
    const [ax, ay] = (await page.evaluate(`app.view.project(${x0}, app.G.run.p.y)`)) as [number, number]
    const s = size * k
    const box = { x: Math.round(ax * w - size / 2) * k, y: Math.round(ay * h - size * 0.6) * k, width: s, height: s }
    list.push(await page.screenshot({ clip: box }))
  }
  await ctx.close()
  return list
}
/** Only the figure counts: the moth and the light above it have a clock of their own. */
const part = { left: Math.round(size * 0.24), top: Math.round(size * 0.26), width: Math.round(size * 0.56), height: Math.round(size * 0.63) } // prettier-ignore
const small = (b: Buffer) => sharp(b).resize(size, size, { kernel: 'lanczos3' })
const raw = async (b: Buffer) =>
  sharp(await small(b).toBuffer())
    .extract(part)
    .removeAlpha()
    .raw()
    .toBuffer()
const rms = (a: Buffer, b: Buffer) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]!) ** 2, 0) / a.length)

const cases = [
  ['high', { quality: 'high' }],
  ['medium', { quality: 'medium' }],
  ['low', { quality: 'low' }],
  ['medium, locked', { quality: 'medium', crisp: true }],
  ['low, locked', { quality: 'low', crisp: true }],
] as const
for (const [state, G] of Object.entries(STATES)) {
  const big = await shots(G, 2, { quality: 'high' })
  const ref = await Promise.all(big.map(raw))
  const results = await Promise.all(cases.map(async ([name, set]) => [name, await shots(G, 1, set)] as const))
  for (const [name, list] of [...results, ['reference', big] as const]) {
    const own = await Promise.all(list.map(raw))
    const still = own.reduce((s, b, i) => s + rms(b, ref[i]!), 0) / STEPS
    // Change from step to step beyond the change that the reference shows.
    let swim = 0
    for (let i = 1; i < STEPS; i++) swim += rms(own[i]!, own[i - 1]!) / Math.max(0.01, rms(ref[i]!, ref[i - 1]!)) / (STEPS - 1) // prettier-ignore
    console.log(`${state} ${name.padEnd(16)} difference ${still.toFixed(2)} of 255   shimmer ${swim.toFixed(2)} times the reference`) // prettier-ignore
    if (out) await sharp(await small(list[0]!).toBuffer()).resize(640, 640, { kernel: 'nearest' }).jpeg({ quality: 92 }).toFile(`${out}/${state}-${name.replaceAll(/\W+/g, '-')}.jpg`) // prettier-ignore
  }
}
if (errors.size) console.log([...errors].join('\n'))
await close()
