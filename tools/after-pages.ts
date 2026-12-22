/**
 * Photographs the expansion's pages, conversations and scenes in the running game and measures them.
 *   node tools/after-pages.ts OUT [--size 1280x720] [--ids board,chat] [--set '{"locale":"pseudo"}']
 * Reports text that leaves its box, buttons outside the picture and pages without a focused control.
 */
import { mkdirSync } from 'node:fs'
import { D } from '../src/afterfall/kit/rules.ts'
import { newDrill } from '../src/afterfall/modes.ts'
import { fullContent } from '../src/afterfall/registry.ts'
import { into, rich } from './after-fuzz.ts'
import { launch } from './lane.ts'

const args = process.argv.slice(2)
const opt = (n: string, d: string) => (args.includes(n) ? args[args.indexOf(n) + 1]! : d)
const out = args[0] ?? 'reports/pages'
const [w, h] = opt('--size', '1280x720').split('x').map(Number) as [number, number]
const set = JSON.parse(opt('--set', '{}')) as object
const ids = opt('--ids', '').split(',').filter(Boolean)

const coming = () => {
  const G = into(5, '', 0)
  Object.assign(G.af!, { lever: true, leg: 0, cycle: 70, legs: ['limbo'] })
  return G
}
const floor = () => {
  const G = newDrill(fullContent(), rich(), { kind: 'world', id: 'clock', run: 'p' })
  G.run!.af!.ch = null
  return G
}
/** Every page by name and the expression that opens it. `ui`, `s`, `app` and `nav` are in reach. */
const PAGES: [string, string][] = [
  ...['bell', 'lever', 'desk', 'workshop', 'training', 'portal', 'map', 'garden', 'clock', 'residence', 'museum', 'research'].map(
    (id): [string, string] => [`place-${id}`, `nav.push(ui.place('${id}', () => {}))`],
  ),
  ['place-music', `(app.audio.start().then(() => (nav.push(ui.place('music', () => {})), app.audio.jukebox.play('station'))).then(() => nav.refresh()))`],
  ['letter', 'nav.push(ui.letter(() => {}))'],
  ['controls', 'nav.push(ui.controls(() => {}))'],
  ['arsenal', 'nav.push(ui.arsenal(() => {}))'],
  ['board', 'nav.push(ui.board(() => {}))'],
  ...D.modes.map((m): [string, string] => [`mode-${m.id}`, `nav.push(ui.mode('${m.id}'))`]),
  ['stats', 'nav.push(ui.stats())'],
  ['archive', 'nav.push(ui.archive(() => {}))'],
  ['pictures', `app.G.af.p.seen = ['mobius', 'garden', 'clock']; app.G.af.notes.push('mobius.0', 'mobius.3', 'garden.1'); nav.push(ui.archive(() => {})); nav.top.tab(2)`],
  ['bestiary', 'nav.push(ui.bestiary(() => {}))'],
  ['stall', 'nav.push(ui.stall())'],
  ...D.bosses.slice(0, 2).map((b): [string, string] => [`hidden-${b.id}`, `nav.push(ui.hidden('${b.id}'))`]),
  ...D.branches.flatMap((b): [string, string][] => [
    [`task-${b.id}`, `nav.push(ui.task('${b.id}'))`],
    [`talk-${b.id}`, `nav.push(ui.talk('${b.id}'))`],
    [`chat-${b.id}`, `nav.push(ui.chat('${b.id}'))`],
    [`memory-${b.id}`, `nav.push(ui.memory('${b.id}'))`],
  ]),
  ['result', `nav.push(ui.result({ mode: 'rush', over: 'won', title: ${JSON.stringify(D.modes.find((m) => m.id === 'rush')!.title)}, ticks: 81234, wall: 700000, hits: 3, split: [9000, 21000, 40000, 60000, 81234], score: [], seed: 5, day: '2026-12-22', official: false, assisted: false, best: true, loop: 0, marathon: false }))`],
  ...[0, 1, 2, 3, 4].map((i): [string, string] => [`settings-${i}`, `nav.push(s.settings(${i}))`]),
  ['pause', 'nav.push(s.pause())'],
  ['forge', 'nav.push(s.forge())'],
  ['loadout', 'nav.push(s.loadout(() => {}))'],
  ['journal', 'nav.push(s.journal())'],
  ['prepare', `nav.push(s.prepare('campaign'))`],
  ['prepare-quantum', `nav.push(s.prepare('quantum'))`],
  ['slots', 'nav.push(s.slots())'],
  ['copies', 'nav.push(s.copies(1))'],
  ['cloud', 'nav.push(s.cloud())'],
  // In a Sanctuary with an event on its way, in a floor with a law, and in practice.
  ['pause-event', `(app.G = ${JSON.stringify(coming())}, nav.push(s.pause()))`],
  ['bell-event', `(app.G = ${JSON.stringify(coming())}, nav.push(s.bell()))`],
  ['pause-floor', `(app.G = ${JSON.stringify(floor())}, nav.push(s.pause()))`],
  ['practice', `(app.apart = ${JSON.stringify(newDrill(fullContent(), rich(), { kind: 'boss', id: 'hidden.cathedral', run: 'p' }))}, app.where = 'drill', nav.push(s.pause()))`],
  ['title', 'app.toTitle()'],
] // prettier-ignore

mkdirSync(out, { recursive: true })
const { browser, close, url } = await launch('', false)
const errors = new Set<string>()
const G = into(8, 'station', 0)
const base = rich()
G.profile = { ...G.profile, bestDepth: Math.max(G.profile.bestDepth, 1200), quantum: true }
void base
const list = PAGES.filter(([n]) => !ids.length || ids.some((i) => n.includes(i)))
// Four tabs share the work. Each one has its own copy of the state.
const lanes = 4
await Promise.all(
  Array.from({ length: Math.min(lanes, list.length) }, async (_, lane) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => errors.add(String(e.stack ?? e)))
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.add(m.text()))
    page.on('response', (r) => r.status() >= 400 && errors.add(`${r.status()} ${r.url()}`))
    await page.goto(url)
    await page.waitForFunction(`globalThis.app?.phase === 'title'`, undefined, { timeout: 90000 })
    for (let i = lane; i < list.length; i += lanes) {
      const [name, code] = list[i]!
      const bad = await page.evaluate(
        async ([G, set, code, name]) => {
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
            new Function('app', 'nav', 'ui', 's', code as string)(app, app.nav, app.after.ui, app.screens)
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
            const scroller = el.closest('.scroll')
            if (!scroller && (r.right > W + 1 || r.left < -1 || r.bottom > H + 1 || r.top < -1)) bad.push(`outside: ${el.className || el.tagName} "${text}"`)
            if (scroller && (r.right > scroller.getBoundingClientRect().right + 2)) bad.push(`past its column: ${el.className || el.tagName} "${text}"`)
          }
          if (app.nav.top && !document.activeElement?.closest('button, input, select, [tabindex]')) bad.push('nothing has the focus')
          return bad
        },
        [G, set, code, name] as const,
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
