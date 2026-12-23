/** Photographs pages of the interface and reports text that leaves its box, buttons outside the picture and pages without a focused control. */
import { mkdirSync } from 'node:fs'
import type { GameState } from '../src/sim/types.ts'
import { launch, onlyPainted } from './lane.ts'

export interface PageOptions { out: string; size: [number, number]; set: object; G: GameState; /** Expression for the object that opens the pages, `ui` in their code. */ ui?: string } // prettier-ignore
export async function photographPages(
  list: [string, string][],
  { out, size: [w, h], set, G, ui = 'app.after.ui' }: PageOptions,
) {
  mkdirSync(out, { recursive: true })
  const { browser, close, url } = await launch('', false)
  const errors = new Set<string>()
  // Four tabs share the work. Each one has its own copy of the state.
  const lanes = 4
  await Promise.all(
    Array.from({ length: Math.min(lanes, list.length) }, async (_, lane) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } })
      const page = await ctx.newPage()
      page.on('pageerror', (e) => errors.add(String(e.stack ?? e)))
      onlyPainted(page, (t) => errors.add(t))
      page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.add(m.text()))
      page.on('response', (r) => r.status() >= 400 && errors.add(`${r.status()} ${r.url()}`))
      await page.goto(url)
      await page.waitForFunction(`globalThis.app?.phase === 'title'`, undefined, { timeout: 90000 })
      for (let i = lane; i < list.length; i += lanes) {
        const [name, code] = list[i]!
        const bad = await page.evaluate(
        async ([G, set, code, name, ui]) => {
          const app = (globalThis as any).app
          const face = /^(talk|task|chat)-(.*)/.exec(name as string)?.[2]
          // The game loads these when a conversation opens.
          if (face) await Promise.all([app.after.cinema.faces(face), app.after.cinema.panels([`${face}.0`, `${face}.1`])])
          app.apply({ ...app.settings, ...(set as object) })
          app.G = G
          app.ghost = null
          app.where = ''
          app.apart = null
          app.resume()
          await app.view.prepare(app.G)
          app.nav.reset()
          app.busy = 1
          app.hud.arriveLeft = 0
          app.phase = 'playing'
          try {
            new Function('app', 'nav', 'ui', 's', code as string)(app, app.nav, new Function('app', `return ${ui}`)(app), app.screens)
          } catch (e) {
            return [`failed: ${(e as Error).stack}`]
          }
          for (let i = 0; i < 200 && app.phase === 'playing' && !app.view.ready(app.G); i++) await new Promise((r) => setTimeout(r, 50))
          await new Promise((r) => setTimeout(r, 700))
          const bad: string[] = []
          const W = innerWidth
          const H = innerHeight
          const top = [...document.querySelectorAll('.screen, [data-screen]')].at(-1) ?? document.querySelector('#ui') ?? document.body
          for (const el of top.querySelectorAll<HTMLElement>('button, h2, h3, p, dt, dd, li, small, .lab, .note')) {
            if (!el.offsetParent) continue
            const r = el.getBoundingClientRect()
            const text = (el.textContent ?? '').trim().slice(0, 40)
            if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).display !== 'inline') bad.push(`cut sideways: ${el.className || el.tagName} "${text}"`)
            const scroller = el.closest('.scroll, [data-pane]')
            if (!scroller && (r.right > W + 1 || r.left < -1 || r.bottom > H + 1 || r.top < -1)) bad.push(`outside: ${el.className || el.tagName} "${text}"`)
            if (scroller && (r.right > scroller.getBoundingClientRect().right + 2)) bad.push(`past its column: ${el.className || el.tagName} "${text}"`)
          }
          if (app.nav.top && !document.activeElement?.closest('button, input, select, [tabindex]')) bad.push('nothing has the focus')
          return bad
        },
        [G, set, code, name, ui] as const,
      ) // prettier-ignore
        await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82 })
        if (bad.length)
          console.log(`${name}: ${bad.slice(0, 6).join(' | ')}${bad.length > 6 ? ` (+${bad.length - 6})` : ''}`)
      }
      await ctx.close()
    }),
  )
  await close()
  console.log(`${list.length} pages. ${errors.size ? [...errors].slice(0, 20).join('\n') : 'No browser errors.'}`)
}
