/** Photographs prepared states in the running game and joins the pictures to contact sheets. */
import { mkdirSync, readFileSync } from 'node:fs'
import type { GameState } from '../src/sim/types.ts'
import { launch, onlyPainted } from './lane.ts'

export interface Shot { name: string; G: GameState; /** Runs once in the page after loading. */ code?: string; wait?: number; /** World units around the courier that are shown, or the whole picture. */ near?: number } // prettier-ignore
export interface PhotoOptions { out: string; size: [number, number]; set?: object; sheet?: string; cols?: number; quality?: number; url?: string; lanes?: number } // prettier-ignore
export const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T

export async function photograph(list: Shot[], o: PhotoOptions): Promise<string[]> {
  mkdirSync(o.out, { recursive: true })
  const { browser, close, url } = await launch(o.url ?? '', false)
  const errors = new Set<string>()
  const lanes = Math.min(o.lanes ?? 3, Math.ceil(list.length / 4))
  const each = Math.ceil(list.length / lanes)
  await Promise.all(
    Array.from({ length: lanes }, async (_, lane) => {
      const ctx = await browser.newContext({ viewport: { width: o.size[0], height: o.size[1] } })
      const page = await ctx.newPage()
      page.on('pageerror', (e) => errors.add(String(e.stack ?? e)))
      onlyPainted(page, (t) => errors.add(t))
      page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.add(m.text()))
      page.on('response', (r) => r.status() >= 400 && errors.add(`${r.status()} ${r.url()}`))
      await page.goto(url)
      await page.waitForFunction(`globalThis.app?.phase === 'title'`, undefined, { timeout: 60000 })
      for (const s of list.slice(lane * each, (lane + 1) * each)) {
        await page.evaluate(
          async ([G, set]) => {
            const app = (globalThis as any).app
            app.after.quiet()
            app.apply({ ...app.settings, ...(set as object) })
            app.G = G
            app.ghost = null
            app.resume()
            await app.view.prepare(app.G)
            app.nav.reset()
            app.busy = 1
            app.hud.arriveLeft = 0
          },
          [s.G, o.set ?? {}] as const,
        )
        await page
          .waitForFunction(`app.view.ready(app.G)`, undefined, { timeout: 25000 })
          .catch(() => errors.add(`${s.name} never became ready`))
        if (s.code) await page.evaluate((c) => void new Function('app', c)((globalThis as any).app), s.code)
        await page.waitForTimeout(s.wait ?? 450)
        const clip = s.near
          ? await page.evaluate((near) => {
              const { view, G } = (globalThis as any).app
              const { x, y } = G.run.p
              const at = (a: number, b: number) => {
                const q = view.project(a, b)
                return [q[0] * innerWidth, q[1] * innerHeight]
              }
              const [cx, cy] = at(x + near * 0.14, y + near * 0.06) as [number, number]
              const k = at(x + 1, y)[0]! - at(x, y)[0]!
              const w = Math.min(innerWidth, near * k)
              const h = Math.min(innerHeight, w * 0.75)
              return {
                x: Math.max(0, Math.min(innerWidth - w, cx - w / 2)),
                y: Math.max(0, Math.min(innerHeight - h, cy - h / 2)),
                width: w,
                height: h,
              }
            }, s.near)
          : undefined
        await page.screenshot({
          path: `${o.out}/${s.name}.jpg`,
          type: 'jpeg',
          quality: o.quality ?? 86,
          ...(clip ? { clip } : {}),
        })
      }
      await ctx.close()
    }),
  )
  if (o.sheet) await contact(browser, list, o)
  await close()
  return [...errors]
}
type Browser = Awaited<ReturnType<typeof launch>>['browser']
async function contact(browser: Browser, list: Shot[], o: PhotoOptions) {
  const cols = o.cols ?? 3
  const per = cols * 4
  const page = await browser.newPage({ viewport: { width: cols * 500, height: 1000 } })
  for (let i = 0; i < list.length; i += per) {
    const cells = list.slice(i, i + per).map((s) => `<figure><img src="data:image/jpeg;base64,${readFileSync(`${o.out}/${s.name}.jpg`).toString('base64')}"><figcaption>${s.name}</figcaption></figure>`) // prettier-ignore
    await page.setContent(`<style>body{margin:0;background:#111;color:#eee;font:13px sans-serif;display:grid;grid-template-columns:repeat(${cols},1fr);gap:4px}figure{margin:0}img{width:100%;display:block}</style>${cells.join('')}`) // prettier-ignore
    await page.screenshot({ path: `${o.out}/sheet-${o.sheet}-${i / per}.jpg`, type: 'jpeg', quality: 82, fullPage: true })
  } // prettier-ignore
}
