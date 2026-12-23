/**
 * Photographs the living world in the running game and joins the pictures to contact sheets.
 *   node tools/living-capture.ts OUT [--only tell,rare,meet,space,near,odd,hub,iri,move,foe,death,page,flourish,weather] [--ids a,b] [--set '{}'] [--big]
 */
import { mkdirSync, readFileSync } from 'node:fs'
import { mindOf } from '../src/living/foes.ts'
import { STAGE } from '../src/living/hub.ts'
import { planOf, SCENE_OF, SHOW } from '../src/living/places.ts'
import { begin, isScene } from '../src/living/scene.ts'
import { openArena, onward } from '../src/living/bosses.ts'
import type { GameState } from '../src/sim/types.ts'
import { contest, D, Life, living, ord } from '../tests/living/util.ts'
import { launch, onlyPainted } from './lane.ts'

const args = process.argv.slice(2)
const opt = (n: string, d: string) => (args.includes(n) ? args[args.indexOf(n) + 1]! : d)
const out = args[0] ?? 'reports/living'
const only = opt('--only', '').split(',').filter(Boolean)
const ids = opt('--ids', '').split(',').filter(Boolean)
const set = JSON.parse(opt('--set', '{}')) as object
const big = args.includes('--big')
const [w, h] = big ? [1280, 720] : [640, 360]

interface Shot { name: string; G: GameState; code?: string; wait?: number } // prettier-ignore
const copy = (G: GameState) => JSON.parse(JSON.stringify(G)) as GameState
const shot = (name: string, s: Life, more: Partial<Shot> = {}): Shot => {
  s.R.hp = Math.max(s.R.hp, 5)
  return { name, G: copy(s.G), ...more }
}
const at = (tid: string, edit?: (G: GameState) => void) => living(ord(tid), edit)
const near = (s: Life, k: 'tell' | 'rare' | 'meet' | 'odd', dx = 1.2) => {
  const p = planOf(s.ctx())[k]!
  const q = s.geo().plats[p.plat]!
  return s.stand(Math.max(q.x0 + 0.5, Math.min(q.x1 - 0.5, p.x + dx)), p.plat)
}
const SHOTS: Record<string, () => Shot[]> = {
  tell: () => {
    const list = D.circles.map((c) => c[0]!).filter((c) => !['nadir', 'quantum'].includes(c))
    return list.map((c) => {
      const s = at(`${c}.lesson`)
      s.R.pouch = 5
      near(s, 'tell', c === 'heresy' || c === 'violence' ? 2 : 1.4)
      s.go(20)
      if (c === 'violence') s.lw.bare = 60
      if (c === 'limbo') s.lw.tell = 'limbo'
      if (c === 'wrath') s.ctx().room.t = 545
      return shot(`tell-${c}`, s, { wait: c === 'wrath' ? 120 : 400 })
    })
  },
  rare: () =>
    Object.keys(SHOW).map((c) => {
      const s = at(`${c}.vault`)
      near(s, 'rare', 2)
      s.go(20)
      s.lw.show = { id: c, t: Math.floor(SHOW[c]! * 0.55), n: SHOW[c]! }
      return shot(`rare-${c}`, s, { wait: 60 })
    }),
  meet: () =>
    D.rare.filter((r) => r[2] !== 'quantum').map((r) => {
      const s = at(`${r[2]}.${r[3]}`)
      near(s, 'meet', 1.4)
      s.go(20)
      s.lw.offer = r[0]!
      return shot(`meet-${r[0]}`, s)
    }), // prettier-ignore
  space: () => {
    const all: [string, number][] = [['letters', 700], ['orchestra', 60], ['names', 60], ['descent', 1300], ['sunrise', 1700], ['recursive', 60], ['giant', 380], ['coin', 60], ['scarves', 60], ['truce', 260], ['bed', 60], ['fisher', 980], ['stairs', 260], ['again', 60], ['sleeper', 700], ['mothcity', 300], ['chamber', 60]] // prettier-ignore
    return all.map(([id, n]) => {
      const s = living(1)
      begin(s.ctx(), s.life, s.lw, id, true)
      s.R.hold = 0
      s.go(n)
      const a = s.lw.scene!
      if (id === 'orchestra') a.bits = 0b10110
      if (id === 'recursive') a.st.level = 2
      if (id === 'names') a.bits = 3
      if (id === 'bed') a.bits = 1
      if (!['descent', 'mothcity', 'stairs'].includes(id)) s.stand(-3)
      return shot(`space-${id}`, s, { wait: 900 })
    })
  },
  near: () =>
    D.bosses.flatMap((b) =>
      [0, 1].map((n) => {
        const s = living(1, (G) => void (G.af!.lw!.felled = ['wisp', 'duelist']))
        openArena(s.ctx(), s.life, s.lw, b[0]!)
        s.go(30)
        if (n) onward(s.ctx(), s.life, s.lw)
        s.R.hold = 0
        s.go(60)
        s.stand(-2)
        return shot(`near-${b[0]}-${n}`, s, { wait: 900 })
      }),
    ),
  odd: () =>
    D.anomalies.map((a) => {
      const s = living(1, undefined, { mode: 'quantum' })
      s.G.af!.lw!.prior = Array.from({ length: 120 }, (_, i) => (i % 2 ? -i * 3 : i * 5))
      const at = s.R.rooms[s.R.ord]!
      at.tid = `${a[0]}.1`
      return { s, a: a[0]! }
    }).map(({ s, a }) => {
      const p = planOf(s.ctx()).odd
      if (p) near(s, 'odd', 2)
      s.go(30)
      return shot(`odd-${a}`, s, { wait: 700 })
    }), // prettier-ignore
  hub: () =>
    [0, 1, 2, 3, 4, 5].map((i) => {
      const s = living(1, (G) => void G.af!.lw!.p.seen.push('chamber'), { side: 'station' })
      s.R.hold = 0
      s.go(40)
      s.lw.hub = STAGE * i + 3000
      s.lw.train = i === 1 ? 900 : 0
      s.life.p.passengers = 9
      s.life.p.arrivals = 9
      const x = [-16, 7, -4, 4, 16, 12][i]!
      const P = s.P
      P.x = P.px = x
      if (i === 4 || i === 0) s.stand(x, 1)
      s.go(10)
      return shot(`hub-${i}`, s, { wait: 900 })
    }),
  iri: () =>
    ['look', 'adjust', 'inspect', 'play', 'sit', 'journal', 'sleep', 'draw', 'sheathe', 'read', 'keys', 'feed'].map((p) => {
      const s = at('limbo.lesson').stand(0, 1)
      s.go(30)
      s.lw.pose = p
      s.lw.leis = 1
      if (p === 'sit' || p === 'sleep') s.lw.seat = { key: 'here', x: s.P.x }
      return shot(`iri-${p}`, s, { wait: 260, code: `app.G.run.af.lw.pose='${p}'` })
    }), // prettier-ignore
  flourish: () =>
    ['scythe', 'fangs', 'cleaver', 'whip', 'greatsword', 'spear', 'bells', 'gauntlets', 'grimoire', 'thread', 'hourglass', 'razor'].map((id) => {
      const s = at('limbo.lesson').stand(0, 1)
      s.R.weapon = id as never
      s.go(30)
      s.lw.pose = 'inspect'
      s.lw.leis = 1
      return shot(`flourish-${id}`, s, { wait: 90, code: `const a = app.G.run.af.lw; a.pose = 'inspect'; a.leis = 1; a.quiet = 72` })
    }), // prettier-ignore
  weather: () =>
    [0, 2, 4].map((i) => {
      const s = living(1, undefined, { side: 'station' })
      s.R.hold = 0
      s.go(40)
      s.lw.hub = STAGE * i + 600
      s.stand(-14, i === 2 ? 0 : 1)
      return shot(`weather-${i / 2}`, s, { wait: 900 })
    }),
  terrain: () =>
    ['limbo.lesson', 'lust.lesson', 'wrath.lesson', 'limbo.vault', 'wrath.vault', 'greed.lesson'].map((t) => {
      const s = at(t).stand(0, 1)
      return shot(`terrain-${t}`, s.go(40))
    }),
  foe: () =>
    (['yield', 'feint', 'counter', 'sleep', 'investigate', 'hesitate', 'protect', 'neutral'] as const).map((m) => {
      const s = at('violence.trial').go(220)
      const f = s.R.foes[0]
      if (f) {
        s.put(f.x - 4, f.y)
        s.lw.minds[f.id] = { as: m, t: 5, n: 9000, x: f.x, y: f.y, k: '' }
        f.hp = Math.ceil(f.max * 0.3)
        for (const q of s.R.foes) s.life.p.scars[`${s.R.rooms[s.R.ord]!.tid}/e${q.seq}`] = 3
      }
      void mindOf
      return shot(`foe-${m}`, s, { wait: 200 })
    }), // prettier-ignore
  death: () =>
    [0.15, 0.5, 0.9, 1.3].map((t, i) => {
      const s = at('limbo.lesson').stand(0, 1).go(40)
      return shot(`death-${i}`, s, { code: `app.busy = 1; app.G.run.hp = 0; app.G.run.over = 'dead'`, wait: 200 + t * 1000 })
    }), // prettier-ignore
  ghost: () => {
    const s = at('limbo.lesson').stand(0, 1).go(60)
    const top = s.geo().top
    s.life.p.ghost = Array.from({ length: 90 }, (_, i) => [
      i * 4,
      Math.round((s.P.x - 6 + i * 0.05) * 100),
      Math.round(s.P.y * 100),
    ])
    s.life.last = {
      tid: 'limbo.lesson',
      seed: s.R.seed,
      top,
      mir: false,
      weapon: 'scythe',
      cause: 'foe',
      x: s.P.x - 2,
      y: s.P.y - top,
      run: 'old',
    }
    return [shot('ghost', s)]
  },
}
void contest
void SCENE_OF
void isScene

if (process.argv[1]?.endsWith('living-capture.ts')) {
  mkdirSync(out, { recursive: true })
  const list = Object.entries(SHOTS)
    .filter(([k]) => !only.length || only.includes(k))
    .flatMap(([, make]) => make())
    .filter((s) => !ids.length || ids.some((i) => s.name.includes(i)))
  const { browser, close, url } = await launch('', false)
  const errors = new Set<string>()
  const lanes = Math.min(4, Math.ceil(list.length / 4))
  const size = Math.ceil(list.length / lanes)
  await Promise.all(
    Array.from({ length: lanes }, async (_, lane) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } })
      const page = await ctx.newPage()
      page.on('pageerror', (e) => errors.add(String(e.stack ?? e)))
      onlyPainted(page, (t) => errors.add(t))
      page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.add(m.text()))
      page.on('response', (r) => r.status() >= 400 && errors.add(`${r.status()} ${r.url()}`))
      await page.goto(url)
      await page.waitForFunction(`globalThis.app?.phase === 'title'`, undefined, { timeout: 60000 })
      for (const { name, G, code, wait } of list.slice(lane * size, (lane + 1) * size)) {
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
          [G, set] as const,
        )
        await page
          .waitForFunction(`app.view.ready(app.G)`, undefined, { timeout: 20000 })
          .catch(() => errors.add(`${name} never became ready`))
        if (code) await page.evaluate((c) => void new Function('app', c)((globalThis as any).app), code)
        await page.waitForTimeout(wait ?? 500)
        await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 84 })
      }
      await ctx.close()
    }),
  )
  // Contact sheets, twelve pictures each.
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } })
  for (let i = 0; i < list.length; i += 12) {
    const cells = list.slice(i, i + 12).map((s) => `<figure><img src="data:image/jpeg;base64,${readFileSync(`${out}/${s.name}.jpg`).toString('base64')}"><figcaption>${s.name}</figcaption></figure>`) // prettier-ignore
    await page.setContent(`<style>body{margin:0;background:#111;color:#eee;font:13px sans-serif;display:grid;grid-template-columns:repeat(3,1fr);gap:4px}figure{margin:0}img{width:100%;display:block}</style>${cells.join('')}`)
    await page.screenshot({ path: `${out}/sheet-${only.join('-') || 'all'}-${i / 12}.jpg`, type: 'jpeg', quality: 80, fullPage: true })
  } // prettier-ignore
  await close()
  console.log(`${list.length} pictures. ${errors.size ? [...errors].slice(0, 20).join('\n') : 'No browser errors.'}`)
}
