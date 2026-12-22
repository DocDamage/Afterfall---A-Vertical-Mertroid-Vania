/**
 * Photographs the running game at chosen moments of the recorded routes.
 *   node tools/capture.ts OUT [--url http://127.0.0.1:5188] [--size 1280x720] [--only lust,wrath] [--at role[:ticks],...] [--set '{"calm":true}']
 * Needs a development server. Uses the installed Edge or Chrome without opening a window.
 */
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium, type Page } from 'playwright-core'
import { baseContent } from '../src/content/base.ts'
import { play, type Trace } from '../src/input/trace.ts'
import type { GameState } from '../src/sim/types.ts'
import { DIR } from './witness.ts'

const args = process.argv.slice(2)
const opt = (n: string, d: string) => (args.includes(n) ? args[args.indexOf(n) + 1]! : d)
const out = args[0] ?? 'captures'
const url = opt('--url', 'http://127.0.0.1:5188')
const [w, h] = opt('--size', '1280x720').split('x').map(Number) as [number, number]
const set = JSON.parse(opt('--set', '{}')) as object
const only = opt('--only', 'surface,limbo').split(',')
const at = opt('--at', 'shaft:300,combat:200,vault:200,boss:60,sanctuary:60').split(',')

export interface Shot { name: string; G: GameState } // prettier-ignore
/** Collects states where a guardian warns, a room has run for a while, or a shot is in flight. */
export function moments(id: string): Shot[] {
  const C = baseContent()
  const t = JSON.parse(readFileSync(`${DIR}${id}.json`, 'utf8')) as Trace
  const shots: Shot[] = []
  const seen = new Set<string>()
  const take = (name: string, G: GameState) => {
    if (seen.has(name)) return
    seen.add(name)
    shots.push({ name: `${id}-${name}`, G: JSON.parse(JSON.stringify(G)) as GameState })
  }
  play(C, t, (G) => {
    const R = G.run
    if (!R || R.over) return
    const s = R.rooms[R.ord]!
    const room = C.rooms[s.tid]!
    const kind = room.id.includes('vault') || room.props.some((p) => p.kind === 'crack') ? 'vault' : room.role
    for (const a of at) {
      const [k, n] = a.split(':')
      if (k === kind && s.t === Number(n ?? 60)) take(`${String(R.ord).padStart(2, '0')}-${kind}-${n}`, G)
      if (k === 'tell' && R.boss?.mode === 'tell' && R.boss.t === Math.floor(R.boss.n * 0.75))
        take(`tell-${R.boss.key}`, G)
      if (k === 'act' && R.boss?.mode === 'act' && R.boss.t === Math.min(12, R.boss.n - 1)) take(`act-${R.boss.key}`, G)
      if (k === 'foe')
        for (const f of R.foes)
          if (f.mode === 'tell' && f.t === 40 && Math.abs(f.y - R.cam) < 8) take(`foe-${f.kind}`, G)
    }
  })
  return shots
}
export async function show(page: Page, G: GameState, set: object = {}) {
  await page.evaluate(
    async ([G, set]) => {
      const app = (window as unknown as { app: any }).app
      app.apply({ ...app.settings, ...(set as object) })
      app.G = G
      app.ghost = null
      app.view.world = ''
      app.resume()
      await app.view.prepare(app.G)
      app.nav.reset()
      app.busy = 1
      app.hud.arriveLeft = 0
    },
    [G, set] as const,
  )
  await page.waitForTimeout(550)
}
export async function open(size: [number, number], where = url) {
  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  })
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(m.text()))
  await page.goto(where)
  await page.waitForFunction(
    () => (window as unknown as { app?: { phase: string } }).app?.phase === 'title',
    undefined,
    { timeout: 60000 },
  )
  return { browser, page, errors }
}

if (process.argv[1]?.endsWith('capture.ts')) {
  mkdirSync(out, { recursive: true })
  const all = only.flatMap(moments)
  const { browser, page, errors } = await open([w, h])
  for (const s of all) {
    await show(page, s.G, set)
    await page.screenshot({ path: `${out}/${s.name}.jpg`, type: 'jpeg', quality: 82 })
    console.log(s.name)
  }
  const gpu = await page.evaluate(() => {
    const g = document.createElement('canvas').getContext('webgl2')!
    return String(g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER))
  })
  console.log('renderer', gpu)
  if (errors.length) console.log('page problems:\n' + [...new Set(errors)].join('\n'))
  await browser.close()
}
