/** Drives the real application in the installed Edge with real key presses. Shared by the play test and the performance run. */
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium, type BrowserContext, type Page } from 'playwright-core'
import { createServer, preview } from 'vite'
import { baseContent } from '../src/content/base.ts'
import { play, type Trace } from '../src/input/trace.ts'
import type { GameState } from '../src/sim/types.ts'
import { DIR } from './witness.ts'

export const C = baseContent()
export const trace = (id: string) => JSON.parse(readFileSync(`${DIR}${id}.json`, 'utf8')) as Trace
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T
/** First state of a recording that satisfies a test. */
export function when(id: string, test: (G: GameState) => boolean): GameState {
  let hit: GameState | null = null
  play(C, trace(id), (G) => {
    if (G.run && !G.run.over && test(G)) hit = copy(G)
    return !!hit
  })
  if (!hit) throw new Error(`No such moment in ${id}`)
  return hit
}
export const role = (G: GameState) => C.rooms[G.run!.rooms[G.run!.ord]!.tid]!.role

/** Opens the browser and a server: development by default, the finished build for "built", none for an address. */
export async function launch(url: string, headed: boolean) {
  const built =
    url === 'built' ? await preview({ preview: { port: 5191, strictPort: false }, logLevel: 'error' }) : null
  const server = url
    ? null
    : await createServer({ server: { port: 5190, strictPort: false, hmr: false }, logLevel: 'error' })
  if (server) await server.listen()
  const browser = await chromium.launch({
    channel: 'msedge', headless: !headed,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
  }) // prettier-ignore
  const close = async () => {
    await browser.close()
    await server?.close()
    await built?.close()
  }
  return { browser, close, url: built?.resolvedUrls!.local[0] ?? (url || server!.resolvedUrls!.local[0]!) }
}

export class Lane {
  checks = 0
  out = 'reports/e2e'
  failures: string[] = []
  problems: string[] = []
  name: string
  page: Page
  ctx: BrowserContext
  url: string
  /** Console text this lane provokes on purpose. */
  expected: RegExp | null = null
  constructor(name: string, page: Page, ctx: BrowserContext, url: string) {
    this.name = name
    this.page = page
    this.ctx = ctx
    this.url = url
    mkdirSync(this.out, { recursive: true })
    page.on('pageerror', (e) => this.problem(String(e)))
    page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && this.problem(m.text()))
  }
  private problem(t: string) {
    if (!this.expected?.test(t)) this.problems.push(t)
  }
  ok(v: unknown, what: string) {
    this.checks++
    if (!v) this.failures.push(what)
    return !!v
  }
  same(a: unknown, b: unknown, what: string) {
    return this.ok(
      JSON.stringify(a) === JSON.stringify(b),
      `${what}: got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`,
    )
  }
  ev<T = any>(js: string): Promise<T> {
    return this.page.evaluate(js) as Promise<T>
  }
  async until(js: string, what: string, ms = 15000) {
    this.checks++
    const end = Date.now() + ms
    let why = ''
    while (Date.now() < end) {
      // The condition is part of the evaluated text because the desktop page forbids code made from strings.
      const r = await this.page
        .evaluate<{ v: boolean; why: string }>(
          `new Promise((ok) => {
            const end = performance.now() + ${end - Date.now()}
            const look = () => {
              let v = false, why = ''
              try { v = !!(${js}) } catch (e) { why = String(e) }
              if (v || performance.now() > end) ok({ v, why })
              else setTimeout(look, 30)
            }
            look()
          })`,
        )
        .catch((e: unknown) => ({ v: false, why: String(e).split('\n')[0]! }))
      if (r.v) return
      why = r.why
      // A page that is just being replaced drops the question, so it is asked again.
      await new Promise((ok) => setTimeout(ok, 50))
    }
    throw new Error(`Timed out waiting for ${what}${why ? ` (${why})` : ''}`)
  }
  async open(query = '') {
    await this.page.goto(`${this.url}?test${query}`)
    await this.until(`window.app && app.phase === 'title' && app.nav.open`, 'the title', 45000)
    // Screenshots and a busy test machine can cause gaps that pause play by design. Those pauses are counted and closed.
    await this.ev(
      `(() => { let n = app.stalls; setInterval(() => { if (app.stalls > n && ['pause', 'practice'].includes(app.nav.top?.id)) { n = app.stalls; app.unpause() } }, 10) })()`,
    )
  }
  key(k: string) { return this.page.keyboard.press(k, { delay: 20 }) } // prettier-ignore
  screen() { return this.ev<string>(`app.nav.top?.id ?? ''`) } // prettier-ignore
  focus() { return this.ev<string>(`document.activeElement?.dataset?.key ?? ''`) } // prettier-ignore
  /** Reaches a control with arrow keys only, sweeping each row it passes. */
  async to(key: string) {
    const go = async (k: string) => {
      const before = await this.focus()
      await this.key(k)
      return (await this.focus()) !== before
    }
    for (const way of ['ArrowDown', 'ArrowUp'])
      for (let i = 0; i < 40; i++) {
        if ((await this.focus()) === key) return
        const [row, slide] = await this.ev<[boolean, boolean]>(`(() => {
          const a = document.activeElement, e = document.querySelector('#menu .screen:last-child [data-key="${key}"]')
          if (!a || !e) return [false, false]
          const p = a.getBoundingClientRect(), q = e.getBoundingClientRect()
          return [Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 4, a.dataset.adjust !== undefined]
        })()`)
        if (row && !slide) {
          for (const side of ['ArrowRight', 'ArrowLeft'])
            for (let j = 0; j < 4; j++) if ((await this.focus()) === key || !(await go(side))) break
          if ((await this.focus()) === key) return
        }
        if (!(await go(way))) break
      }
    if ((await this.focus()) !== key)
      throw new Error(
        `Could not reach "${key}" with the arrow keys on ${await this.screen()}, stuck at "${await this.focus()}"`,
      )
  }
  async press(key: string) {
    await this.to(key)
    await this.key('Enter')
  }
  /** Puts a state in play exactly as a suspended descent would be. */
  async load(G: GameState, live = true) {
    await this.page.evaluate((G) => {
      const app = (window as any).app
      app.G = G
      app.resume()
    }, G)
    await this.until(`app.view.ready(app.G) && app.nav.top?.id === 'pause'`, 'the pause menu after resuming', 30000)
    if (live) {
      await this.key('Enter')
      await this.until(`!app.nav.open`, 'play to continue')
    }
  }
  /** Feeds a recording through the live loop, answering its menu commands through the app. */
  async auto(id: string | Trace, from = 0, speed = 600) {
    const t = typeof id === 'string' ? trace(id) : id
    await this.page.evaluate(
      ([items, speed]) => {
        const app = (window as any).app
        const q = (items as any[]).slice()
        let prior = 0
        let used = 0
        const s = app.sampler
        const real = s.sample.bind(s)
        app.clock.rate = speed
        const w = window as any
        w.left = () => q.length
        w.stopAuto = () => {
          clearInterval(pump)
          s.sample = real
          app.clock.rate = 100
        }
        s.sample = (tick: number) => {
          const it = q[0]
          if (!Array.isArray(it)) return { tick, x: 0, y: 0, held: prior, pressed: 0, released: 0 }
          const [m, n, x, y] = it
          if (++used >= n) {
            q.shift()
            used = 0
          }
          const f = {
            tick,
            x: x ?? (m & 2 ? 127 : 0) - (m & 1 ? 127 : 0),
            y: y ?? (m & 4 ? 127 : 0) - (m & 8 ? 127 : 0),
            held: m,
            pressed: m & ~prior,
            released: prior & ~m,
          }
          prior = m
          return f
        }
        let busy = false
        const pump = setInterval(async () => {
          // The simulation ignores input while a page is open, so ticks recorded there have no effect.
          while (app.G.run?.ask && Array.isArray(q[0]) && q.some((i) => !Array.isArray(i))) {
            prior = q.shift()[0]
            used = 0
          }
          // A long gap pauses the game by design. The driver plays on and the lane reports how often it happened.
          if (['pause', 'practice'].includes(app.nav.top?.id) && !app.busy) app.unpause()
          const it = q[0]
          if (busy || !it || Array.isArray(it) || app.busy) return
          if (it.type === 'exit') {
            if (app.G.run?.ask !== 'exit') q.shift()
            return
          }
          if (!app.nav.open) return
          busy = true
          q.shift()
          const r = await app.act(it)
          if (!r.ok) console.error('Recorded command refused: ' + r.why)
          app.nav.reset()
          app.clock.reset()
          app.dip()
          busy = false
        }, 20)
      },
      [t.items.slice(from), speed] as const,
    )
    await this.key('Enter')
    await this.until(`!app.nav.open || left() < 5`, 'the recording to start')
    return t
  }
  async shot(n: string) {
    await this.page.screenshot({ path: `${this.out}/${this.name}-${n}.jpg`, type: 'jpeg', quality: 80 })
    await this.page.waitForTimeout(80)
  }
  /** Holds keys until a condition is true. */
  async hold(keys: string[], js: string, what: string, ms = 8000) {
    const all = async (way: 'down' | 'up') => {
      for (const k of keys) await this.page.keyboard[way](k)
    }
    const stalls = () => this.ev<number>(`app.stalls`)
    const end = Date.now() + ms
    let seen = await stalls()
    await all('down')
    try {
      // A pause after a stall lets go of every key by design, so the keys are pressed again as a player would.
      for (;;) {
        await this.until(`(window.hit = !!(${js})) || app.stalls > ${seen}`, what, Math.max(1, end - Date.now()))
        // Let go first: every further question to the page is time in which the courier keeps running.
        await all('up')
        if (await this.ev<boolean>(`window.hit`)) return
        seen = await stalls()
        await this.until(`!app.nav.open`, 'play after a stall')
        await all('down')
      }
    } finally {
      await all('up')
    }
  }
}
