import { returned } from '../src/abyss/road/returns.ts'
/** Exercise registered rooms through the normal app and record artwork actually drawn.
 * Run node tools/art-walk.ts [--check] [--filter=regexp]. No player save is read. */
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { openArena, onward } from '../src/living/bosses.ts'
import { above } from './road/pilot.ts'
import { abyssContent } from '../src/abyss/registry.ts'
import { lessonPack } from '../src/afterfall/registry.ts'
import { tempered } from '../src/content/feel.ts'
import { stages } from '../src/abyss/road/stages.ts'
import { galleries } from '../src/abyss/road/galleries.ts'
import { wings } from '../src/abyss/road/wings.ts'
import { annexes } from '../src/abyss/road/annex.ts'
import { rooms } from '../src/abyss/road/passages.ts'
import { stageHere } from '../src/abyss/road/road.ts'
import { visitor } from '../src/abyss/road/visitors.ts'
import { baseOf } from '../src/abyss/road/engine.ts'
import { rich } from '../tests/unbound/util.ts'
import { enterSide } from '../src/afterfall/pocket.ts'
import { newDrill } from '../src/afterfall/modes.ts'
import { context } from '../src/sim/kit.ts'
import { place } from '../src/sim/player.ts'
import { idle } from '../src/input/frame.ts'
import { step } from '../src/sim/step.ts'
import { newChart } from '../src/abyss/state.ts'
import { startRun } from '../src/meta/profile.ts'
import { launch, onlyPainted } from './lane.ts'
import type { GameState } from '../src/sim/types.ts'
const C = tempered(abyssContent([lessonPack]))
const lessonPrefix = lessonPack.id + '/'
const out = 'reports/atlas/walk'
mkdirSync(out, { recursive: true })
const filter = new RegExp(process.argv.find((a) => a.startsWith('--filter='))?.slice(9) ?? '.')
const jobs = new Map<string, () => GameState>()
const go = (g: GameState, n: number) => {
  const r = g.run!
  r.hold = 0
  r.p.inv = 240
  for (let i = 0; i < n; i++) step(g, idle(), C)
  return g
}
for (const id of Object.keys(C.rooms)) {
  if (id.startsWith('rd.') || id.endsWith('.shaft')) continue
  const name = id.startsWith(lessonPrefix) ? 'lesson.' + id.slice(lessonPrefix.length) : id
  jobs.set(name, () => {
    let g = rich()
    g.af!.ab = newChart(true)
    if (id.startsWith('hidden.') || id === 'training') {
      g = newDrill(C, g, { kind: id === 'training' ? 'training' : 'boss', id, run: 'walk', seed: 7 })
    } else if (!id.startsWith('ub.l.') && /^(ub|living|approach|ab|annex)\.|^station$/.test(id)) {
      startRun(C, g, { id: 'walk', mode: 'campaign', seed: 7, start: 3 })
      const ctx = context(C, g, idle())
      if (id.startsWith('approach.')) {
        openArena(ctx, g.af!.lw!, g.run!.af!.lw!, id.split('.')[1]!)
        if (id.endsWith('.1')) onward(ctx, g.af!.lw!, g.run!.af!.lw!)
      } else if (!enterSide(ctx, id)) throw Error('entry')
    } else {
      startRun(C, g, { id: 'walk', mode: 'campaign', seed: 7, start: 0, af: { route: [id] } })
    }
    return go(g, 8)
  })
}
jobs.set('overlook', () => {
  const g = rich()
  g.af!.ab = newChart(true)
  startRun(C, g, {
    id: 'overlook',
    mode: 'campaign',
    seed: 7,
    start: 0,
    af: { gravity: true, tuning: 3, giants: true, road: true },
  })
  return go(g, 8)
})
for (const s of [...stages, ...galleries, ...wings, ...annexes, ...rooms]) {
  const id = s.by === undefined ? 'shaft.' + s.id : 'rd.' + s.id
  function start(x?: number, y = 0) {
    const g = above(s, 7, undefined, C),
      r = g.run!
    if (x !== undefined) {
      place(r.p, x, baseOf(s) + y + 0.9, 1)
      r.cam = r.pcam = r.p.y + 1.8
      r.p.face = x < 0 ? 1 : -1
    } else if (s.by === undefined) {
      const p = s.pieces.find((q) => q.cp && q.y < s.top - 1) ?? s.pieces[0]!
      place(r.p, p.x, baseOf(s) + p.y + 0.9, 1)
      r.cam = r.pcam = r.p.y + 1.5
    }
    go(g, 14)
    if (stageHere(context(C, g, idle()))?.id !== s.id)
      throw Error('wrong stage ' + stageHere(context(C, g, idle()))?.id)
    return g
  }
  jobs.set(id, () =>
    s.id.startsWith('walk.') ? start(-12) : /^(cloister|vault|verse|redpost)/.test(s.id) ? start(-5) : start(),
  )
  if (returned(s.id, 0) !== undefined && /^(cloister|vault)\./.test(s.id)) {
    for (const [phase, second] of [
      ['tell', false],
      ['act', false],
      ['act', true],
    ] as const) {
      jobs.set('move.' + s.id + '.' + phase + (second ? 2 : 1), () => {
        const g = start(-4),
          r = g.run!
        for (let j = 0; j < 600; j++) {
          const f = r.foes.find((f) => f.tag === 'road' && f.seq === 0)
          if (f && f.mode === phase && f.t === (phase === 'act' ? 8 : 50) && f.seen % 2 === +second) return g
          r.p.inv = 240
          step(g, idle(), C)
        }
        throw Error('no attack ' + s.id)
      })
    }
  }
  const guest = visitor(s)
  if (guest) jobs.set('visitor.' + s.id, () => start(guest.x - 3, 10))
  if (s.id.startsWith('walk.')) jobs.set('east.' + s.id, () => start(20))
}
const registered = new Set<string>()
const records: { name: string; tid: string }[] = []
const errors: string[] = []
for (const [name, make] of jobs) {
  if (!filter.test(name)) continue
  try {
    const g = make(),
      S = context(C, g, idle()),
      tid = S.geo.room.id
    if (
      !name.startsWith('move.') &&
      !name.startsWith('shaft.') &&
      !name.startsWith('east.') &&
      !name.startsWith('visitor.') &&
      (name === 'overlook' ? 'bridge' : name.startsWith('lesson.') ? lessonPrefix + name.slice(7) : name) !== tid
    )
      throw Error('expected ' + name + ' got ' + tid)
    registered.add(tid)
    records.push({ name, tid })
  } catch (e) {
    errors.push(name + ' ' + String(e))
  }
}
const missing = Object.keys(C.rooms).filter((id) => !registered.has(id))
console.log(
  records.length,
  'views',
  registered.size,
  'rooms',
  errors.length,
  'errors',
  errors.slice(0, 6),
  'missing',
  missing.slice(0, 5),
)
const save = (name: string, v: unknown) => writeFileSync(out + '/' + name + '.json', JSON.stringify(v, null, 2))
if (filter.source === '.') {
  save('index', records)
  save('issues', { errors, missing })
}
if (process.argv.includes('--check'))
  process.exitCode = errors.length || (filter.source === '.' && missing.length) ? 1 : 0

if (!process.argv.includes('--check')) {
  const { browser, close, url } = await launch('', false)
  try {
    const left = records.filter((s) => !process.argv.includes('--resume') || !existsSync(out + '/' + s.name + '.json'))
    const lanes = Math.min(left.length, Number(process.env.ART_LANES ?? 2))
    await Promise.all(
      Array.from({ length: lanes }, async (_, i) => {
        const batch = left.slice(Math.floor((left.length * i) / lanes), Math.floor((left.length * (i + 1)) / lanes))
        for (let offset = 0; offset < batch.length; offset += 36) {
          const ctx = await browser.newContext({ viewport: { width: 768, height: 432 } })
          const page = await ctx.newPage()
          const problems: string[] = []
          page.on('pageerror', (e) => problems.push(e.message))
          page.on('response', (r) => {
            if (r.status() >= 400) problems.push(r.status() + ' ' + r.url())
          })
          onlyPainted(page, (t) => problems.push(t))
          await page.goto(url)
          await page.waitForFunction("globalThis.app?.phase==='title'", undefined, { timeout: 60000 })
          await page.evaluate((packId) => {
            const app = (globalThis as any).app
            const v = app.view
            app.useLibrary(app.packs.filter((p: { id: string }) => p.id === packId))
            app.apply({ ...app.settings, quality: 'medium' })
            const batch = v.b
            app.paintLog = new Set()
            for (const name of ['quad', 'free']) {
              const fn = batch[name]
              batch[name] = function (tex: unknown, ...params: unknown[]) {
                if (tex) app.paintLog.add(tex)
                return fn.call(this, tex, ...params)
              }
            }
          }, lessonPack.id)
          for (const s of batch.slice(offset, offset + 36)) {
            try {
              const g = jobs.get(s.name)!()
              const result = await page.evaluate(async (G) => {
                const app = (globalThis as any).app
                app.after.quiet()
                app.G = G
                app.ghost = null
                app.resume()
                app.nav.reset()
                app.busy = 1
                app.hud.arriveLeft = 0
                app.view.tidy(G)
                await app.view.prepare(G)
                const wait = () => new Promise<void>((r) => requestAnimationFrame(() => r()))
                const time = performance.now()
                while (!app.view.ready(G) && performance.now() - time < 15000) await wait()
                if (!app.view.ready(G))
                  throw Error(
                    'scene not ready ' + JSON.stringify([app.phase, [...app.view.assets.missing], app.view.lost]),
                  )
                app.view.across = G.run!.p.x
                await wait()
                for (let n = 0; n < 5; n++) {
                  const jobs = Array.from(app.view.assets.tex.values(), (a: any) => a.job).filter(Boolean)
                  if (!jobs.length) break
                  await Promise.all(jobs)
                  await wait()
                }
                app.paintLog.clear()
                await wait()
                await wait()
                const seen: string[] = []
                app.view.assets.tex.forEach((a: any, k: string) => {
                  if (a.tex && app.paintLog.has(a.tex)) seen.push(k)
                })
                app.view.after.packs.all.forEach((a: any, k: string) => {
                  if (a.error) throw Error(k + ' ' + a.error)
                  if (a.tex && app.paintLog.has(a.tex)) seen.push('clip/' + k)
                })
                const r = app.G.run
                return {
                  seen,
                  missing: [...app.view.assets.missing],
                  phase: app.phase,
                  room: r.rooms[r.ord]?.tid,
                  live: r.af?.ab?.sin?.road?.live?.id,
                  x: r.p.x,
                  y: r.p.y,
                }
              }, g)
              await page.screenshot({ path: out + '/' + s.name + '.jpg', type: 'jpeg', quality: 87, timeout: 15000 })
              save(s.name, { ...s, ...result, problems: [...problems] })
              if (
                result.seen.length < 4 ||
                result.missing.length ||
                result.phase !== 'playing' ||
                s.tid !== result.room ||
                problems.length
              )
                errors.push(s.name + ' bad frame')
              problems.length = 0
              console.log(s.name, result.seen.length, result.phase, result.room, result.missing.length)
            } catch (e) {
              console.error(s.name, String(e))
              errors.push(s.name + ' ' + String(e))
              if (String(e).includes('not ready')) break
            }
          }
          await ctx.close()
        }
      }),
    )
  } finally {
    await close()
  }
  if (errors.length) process.exitCode = 1
}
