/**
 * Photographs expansion places, guardians, weapons and forms in the running game.
 *   node tools/after-capture.ts OUT [--size 1280x720] [--only station,annex,world,boss,climb,arms,form,mode,event,scene] [--set '{"calm":true}'] [--ids mobius,garden]
 * Starts its own development server and uses the installed Edge without opening a window.
 */
import { mkdirSync } from 'node:fs'
import { D, eventAt } from '../src/afterfall/kit/rules.ts'
import { newAttempt, newDrill } from '../src/afterfall/modes.ts'
import { fullContent } from '../src/afterfall/registry.ts'
import { BIT, frameFrom, idle } from '../src/input/frame.ts'
import { startRun } from '../src/meta/profile.ts'
import { context } from '../src/sim/kit.ts'
import { enterRoom } from '../src/sim/rooms.ts'
import { step } from '../src/sim/step.ts'
import type { GameState } from '../src/sim/types.ts'
import { climb, into, rich } from './after-fuzz.ts'
import { launch, onlyPainted } from './lane.ts'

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
/** `code` runs in the page after the place is ready. `wait` is the time before the picture. */
interface Shot { name: string; G: GameState; code?: string; wait?: number } // prettier-ignore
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
  event: () =>
    D.events.map((e) => {
      const M = rich()
      let leg = 1
      while (eventAt(70, leg)?.id !== e.id) leg += 2
      Object.assign(M.af!, { lever: true, leg: leg - 1, cycle: 70, legs: [] })
      startRun(C, M, { id: `e${e.id}`, seed: 5, mode: 'campaign', start: 6 })
      const to = { invasion: 8, blood: 7, toll: 6 }[e.id as string] ?? 6
      if (to > 6) enterRoom(context(C, M, idle()), to, true)
      run(M, e.id === 'hunt' ? 70 : 150)
      return { name: `event-${e.id}`, G: M }
    }),
  scene: () => {
    const G = () => {
      const g = into(43, 'station', 0)
      run(g, 60)
      return g
    }
    const at = (what: string, age: number) =>
      `${what}; const s = app.after.scene; const w = setInterval(() => { if (s.ready && s.seq.every((id) => app.after.cinema.picture(id))) { s.age = ${age}; clearInterval(w); app.shotReady = 1 } }, 10)`
    const open = 'app.after.opening(() => app.play())'
    const end = (id: string) => `app.after.ending('${id}', () => app.play())`
    return [
      ...[60, 300, 540, 860, 930].map((age, i): Shot => ({
        name: `scene-opening-${i}`,
        G: G(),
        code: at(open, age),
        wait: 600,
      })),
      ...['letter', 'chorus', 'rest'].flatMap((id): Shot[] => [
        { name: `scene-${id}-1`, G: G(), code: at(end(id), 200), wait: 600 },
        { name: `scene-${id}-2`, G: G(), code: at(end(id), 9 * 144 + 260), wait: 600 },
      ]),
      { name: 'photo', G: G(), code: 'app.nav.push(app.after.ui.photo())', wait: 700 },
    ]
  },
}

if (process.argv[1]?.endsWith('after-capture.ts')) {
  mkdirSync(out, { recursive: true })
  const { browser, close, url } = await launch('', false)
  const errors = new Set<string>()
  const list = Object.entries(SHOTS)
    .filter(([kind]) => !only.length || only.includes(kind))
    .flatMap(([, make]) => make())
    .filter((s) => !ids.length || ids.some((i) => s.name.includes(i)))
  // Neighbours share their artwork, so every tab takes one stretch of the list.
  const lanes = Math.min(4, Math.ceil(list.length / 3))
  const size = Math.ceil(list.length / lanes)
  await Promise.all(
    Array.from({ length: lanes }, async (_, lane) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } })
      const page = await ctx.newPage()
      page.on('pageerror', (e) => errors.add(String(e.stack ?? e)))
      onlyPainted(page, (t) => errors.add(t))
      page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.add(m.text()))
      page.on('requestfailed', (r) => errors.add(`failed ${r.url()}`))
      page.on('response', (r) => r.status() >= 400 && errors.add(`${r.status()} ${r.url()}`))
      await page.goto(url)
      await page.waitForFunction(`globalThis.app?.phase === 'title'`, undefined, { timeout: 60000 })
      for (const { name, G, code, wait } of list.slice(lane * size, (lane + 1) * size)) {
        await page.evaluate(
          async ([G, set, code]) => {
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
            app.shotReady = code?.includes('shotReady') ? 0 : 1
            if (code) new Function('app', code as string)(app)
          },
          [G, set, code ?? ''] as const,
        )
        await page.waitForFunction(`app.phase !== 'playing' || app.view.ready(app.G)`, undefined, { timeout: 20000 })
        await page.waitForFunction(`app.shotReady`, undefined, { timeout: 20000 })
        await page.waitForTimeout(wait ?? 700)
        await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82 })
      }
      await ctx.close()
    }),
  )
  await close()
  console.log(`${list.length} pictures. ${errors.size ? [...errors].slice(0, 20).join('\n') : 'No browser errors.'}`)
}
