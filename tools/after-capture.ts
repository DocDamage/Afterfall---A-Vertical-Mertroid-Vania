/**
 * Photographs expansion places, guardians, weapons and forms in the running game.
 *   node tools/after-capture.ts OUT [--size 1280x720] [--only station,annex,world,boss,arms,form,mode] [--set '{"calm":true}'] [--ids mobius,garden]
 * Starts its own development server and uses the installed Edge without opening a window.
 */
import { mkdirSync } from 'node:fs'
import { D } from '../src/afterfall/kit/rules.ts'
import { newAttempt, newDrill } from '../src/afterfall/modes.ts'
import { fullContent } from '../src/afterfall/registry.ts'
import { BIT, frameFrom } from '../src/input/frame.ts'
import { step } from '../src/sim/step.ts'
import type { GameState } from '../src/sim/types.ts'
import { climb, into, rich } from './after-fuzz.ts'
import { launch } from './lane.ts'

const args = process.argv.slice(2)
const opt = (n: string, d: string) => (args.includes(n) ? args[args.indexOf(n) + 1]! : d)
const out = args[0] ?? 'reports/after'
const [w, h] = opt('--size', '1280x720').split('x').map(Number) as [number, number]
const set = JSON.parse(opt('--set', '{}')) as object
const only = opt('--only', '').split(',').filter(Boolean)
const ids = opt('--ids', '').split(',').filter(Boolean)
const C = fullContent()
const copy = (G: GameState) => JSON.parse(JSON.stringify(G)) as GameState
const EXTRA = D.weapons.map((q) => q.id)

/** Advances with held controls. A function may end it early. */
export function run(G: GameState, ticks: number, held: number | ((i: number) => number) = 0, until?: (G: GameState) => boolean) {
  let prior = 0
  for (let i = 0; i < ticks && G.run && !G.run.over; i++) {
    const k = typeof held === 'number' ? held : held(i)
    G.run.hp = Math.max(G.run.hp, 6)
    if (G.run.ask) G.run.ask = ''
    step(G, frameFrom(G.run.tick + 1, k, prior), C)
    prior = k
    if (until?.(G)) return true
  }
  return !until
} // prettier-ignore
const drill = (kind: 'training' | 'boss' | 'world' | 'room', id: string, edit?: (G: GameState) => void) => {
  const M = rich()
  edit?.(M)
  const G = newDrill(C, M, { kind, id, run: `shot.${id}`, seed: 11 })
  if (typeof G === 'string') throw new Error(`${id}: ${G}`)
  return G
}
interface Shot { name: string; G: GameState } // prettier-ignore
const SHOTS: Record<string, () => Shot[]> = {
  station: () =>
    [-20, -12, -4, 4, 12, 20].map((x, i) => {
      const G = into(3, 'station', 0)
      run(G, 60)
      const P = G.run!.p
      P.x = P.px = x
      run(G, 30)
      return { name: `station-${i}`, G }
    }),
  annex: () =>
    D.branches.map((b, i) => {
      const G = into(3 + 5 * i, `annex.${b.id}`, i, false)
      run(G, 90)
      return { name: `annex-${b.id}`, G }
    }),
  climb: () =>
    D.branches.map((b) => {
      const G = climb(b.id)
      run(G, 90)
      return { name: `climb-${b.id}`, G }
    }),
  world: () =>
    D.quantum.map((q) => {
      const G = drill('world', q.id)
      run(G, 120)
      return { name: `world-${q.id}`, G }
    }),
  boss: () =>
    D.bosses.flatMap((b) => {
      const G = drill('boss', `hidden.${b.id}`)
      const got = new Map<string, Shot>()
      run(G, 6000, 0, (g) => {
        const hb = g.run!.af!.hb
        if (!hb) return false
        if (hb.mode === 'tell' && hb.t === Math.floor(hb.n * 0.75) && !got.has(`t${hb.key}`)) got.set(`t${hb.key}`, { name: `boss-${b.id}-${hb.key}-1tell`, G: copy(g) }) // prettier-ignore
        if (hb.mode === 'act' && hb.t === Math.min(14, hb.n - 1) && !got.has(`a${hb.key}`)) got.set(`a${hb.key}`, { name: `boss-${b.id}-${hb.key}-2act`, G: copy(g) }) // prettier-ignore
        return got.size >= b.moves.length * 2
      })
      return [...got.values()]
    }),
  arms: () =>
    EXTRA.flatMap((id) => {
      const start = () => {
        const G = drill('training', 'training', (M) => {
          M.af!.primary = id as never
          M.af!.reserve = 'scythe'
          M.af!.form = 'pride'
        })
        run(G, 60)
        return G
      }
      const a = start()
      run(a, 200, (i) => (i > 1 && i < 6 ? BIT.strike : 0), (g) => !!g.run!.p.atk && g.run!.p.atk.t >= C.moves[g.run!.p.atk.key]!.windup + 4) // prettier-ignore
      const b = start()
      b.run!.soul = 100
      run(b, 200, (i) => (i > 1 && i < 6 ? BIT.hook | BIT.strike : 0), (g) => !!g.run!.p.atk && g.run!.p.atk.t >= C.moves[g.run!.p.atk.key]!.windup + 4) // prettier-ignore
      return [
        { name: `arms-${id}-1open`, G: a },
        { name: `arms-${id}-2skill`, G: b },
      ]
    }),
  form: () =>
    D.forms.map((f) => {
      const G = drill('training', 'training', (M) => void (M.af!.form = f.id))
      run(G, 60)
      G.run!.af!.s.charge = 100
      run(G, 60, (i) => (i < 4 ? BIT.transform : BIT.right))
      return { name: `form-${f.id}`, G }
    }),
  mode: () =>
    D.modes.map((m) => {
      const G = newAttempt(C, rich(), { mode: m.id, id: 'm', seed: 41, day: '2026-12-22' })
      if (typeof G === 'string') throw new Error(`${m.id}: ${G}`)
      run(G, 120)
      return { name: `mode-${m.id}`, G }
    }),
}

if (process.argv[1]?.endsWith('after-capture.ts')) {
  mkdirSync(out, { recursive: true })
  const { browser, close, url } = await launch('', false)
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  const errors = new Set<string>()
  page.on('pageerror', (e) => errors.add(String(e.stack ?? e)))
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.add(m.text()))
  page.on('requestfailed', (r) => errors.add(`failed ${r.url()}`))
  page.on('response', (r) => r.status() >= 400 && errors.add(`${r.status()} ${r.url()}`))
  await page.goto(url)
  await page.waitForFunction(`globalThis.app?.phase === 'title'`, undefined, { timeout: 60000 })
  for (const [kind, make] of Object.entries(SHOTS)) {
    if (only.length && !only.includes(kind)) continue
    for (const { name, G } of make()) {
      if (ids.length && !ids.some((i) => name.includes(i))) continue
      await page.evaluate(
        async ([G, set]) => {
          const app = (globalThis as any).app
          app.apply({ ...app.settings, ...(set as object) })
          app.G = G
          app.ghost = null
          app.resume()
          await app.view.prepare(app.G)
          app.nav.reset()
          app.busy = 1
          app.hud.arriveLeft = 0
        },
        [G, set] as const,
      )
      await page.waitForTimeout(700)
      await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82 })
    }
  }
  await close()
  console.log(errors.size ? [...errors].slice(0, 20).join('\n') : 'No browser errors.')
}
