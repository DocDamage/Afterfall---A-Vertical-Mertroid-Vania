/**
 * Walks through every page of the long road in a real browser, with a save of its own.
 *   node tools/road/ui.ts [built] [--headed]
 */
import { mkdirSync } from 'node:fs'
import { CRAFT_COST } from '../../src/abyss/road/tales.ts'
import { enterStage, stageOf } from '../../src/abyss/road/road.ts'
import { stages } from '../../src/abyss/road/stages.ts'
import { baseOf } from '../../src/abyss/road/engine.ts'
import { context } from '../../src/sim/kit.ts'
import { enterRoom } from '../../src/sim/rooms.ts'
import { idle } from '../../src/input/frame.ts'
import { step } from '../../src/sim/step.ts'
import type { GameState } from '../../src/sim/types.ts'
import { Lane, launch } from '../lane.ts'
import { giants } from '../../src/abyss/road/giants.ts'
import { beside as facing } from './hunt.ts'
import { above, C } from './pilot.ts'

const at = process.argv.slice(2).find((a) => !a.startsWith('-')) ?? ''
const { browser, url, close } = await launch(at, process.argv.includes('--headed'))
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
const l = new Lane('road', await ctx.newPage(), ctx, url)
l.out = 'reports/road/ui'
mkdirSync(l.out, { recursive: true })
const rest = (G: GameState, n = 1) => {
  for (let i = 0; i < n; i++) step(G, idle(G.run!.tick + 1), C)
  return G
}
/** Beside somebody of a stage. */
function beside(id: string, who: string): GameState {
  const st = stageOf(id)!
  const G = above(st)
  const f = st.folk.find((q) => q.id === who)!
  const P = G.run!.p
  P.x = P.px = f.x - 0.6
  P.y = P.py = baseOf(st) + f.y + 1
  P.vx = P.vy = 0
  rest(G, 40)
  return G
}
const click = (key: string) => l.page.locator(`[data-key="${key}"]:visible`).last().click()
try {
  await l.open()
  // A new campaign takes the long road by itself.
  await click('begin')
  await click('bridge')
  await l.until(`app.phase === 'opening' || app.phase === 'playing'`, 'the opening', 30000)
  for (let i = 0; i < 20 && (await l.ev(`app.phase === 'opening'`)); i++) {
    await l.page.waitForTimeout(400)
    await l.key('Enter')
  }
  await l.until(`app.phase === 'playing' && !app.busy && app.view.ready(app.G)`, 'play', 30000)
  l.ok(await l.ev(`!!app.G.run.af.ab.sin.road`), 'a new campaign is on the road')
  await l.page.waitForTimeout(700)
  await l.shot('bridge')

  // A beating heart needs no picture of its own. Waiting for one stopped the picture when a giant won.
  for (const g of giants.filter((q) => q.role === 'terrain')) {
    await l.load(facing(g.row))
    await l.until(`app.G.run.foes.some((f) => f.tag === 'titan')`, `the heart of ${g.st.name}`, 20000)
    await l.until(`app.view.ready(app.G)`, `the pictures of ${g.st.name}`, 5000)
    await l.key('Escape')
    await l.until(`app.nav.top?.id === 'pause'`, 'pause')
    await l.press('suspend')
    await l.until(`app.phase === 'title' && !app.busy`, 'the title')
  }

  // A pilgrim: talk, answer, read again.
  const pilgrim = stages.find((s) => s.folk.some((f) => f.id === 'limbo.pilgrim'))!
  await l.load(beside(pilgrim.id, 'limbo.pilgrim'))
  await l.page.waitForTimeout(600)
  await l.shot('pilgrim')
  l.ok(await l.ev(`/story|speak|talk|listen/i.test(document.body.innerText)`), 'the prompt names the pilgrim')
  await l.tap('KeyE', `app.nav.top?.id === 'tale'`, 'the story to open')
  await l.shot('tale')
  await click('a')
  await l.until(`app.G.af.ab.atlas.picks['limbo.pilgrim'] === 1`, 'the answer')
  await l.page.waitForTimeout(200)
  await l.shot('tale-answer')
  await click('back')
  await l.until(`!app.nav.open`, 'play after the story')
  await l.until(`app.G.af.ab.atlas.diaries.some((d) => d.scenes > 0)`, 'the time of the story in the diary')

  // The book in a sanctuary.
  const G = above(stages[0]!)
  G.run!.af!.ab!.sin!.road!.beaten = [0, 1, 2]
  G.af!.ab!.atlas!.stops = [0, 1, 2, 10]
  G.af!.ab!.atlas!.tales = ['limbo.pilgrim', 'lust.pilgrim']
  G.run!.af!.ab!.sin!.road!.far = { ord: 100010, row: 1500 }
  enterRoom(context(C, G, idle(G.run!.tick)), 15, true)
  G.run!.pouch = CRAFT_COST * 2
  rest(G, 30)
  await l.load(G)
  await l.pause()
  await l.shot('pause')
  await l.press('road')
  await l.until(`app.nav.top?.id === 'road'`, 'the book of the road')
  const names = ['travel', 'workshop', 'paths', 'challenges', 'stories']
  for (const [i, n] of names.entries()) {
    if (i) {
      await l.ev(`app.nav.top.tab(1)`)
      await l.page.waitForTimeout(120)
    }
    await l.shot(`book-${n}`)
    if (n === 'workshop') {
      await click('g0')
      await l.until(`app.G.af.ab.atlas.gift === 'shock'`, 'the gift')
      await click('c0')
      await l.until(`app.G.af.ab.atlas.craft === 'rend'`, 'the craft')
      await l.shot('book-workshop-worn')
    }
  }
  await click('back')
  await click('map')
  await l.page.waitForTimeout(300)
  await l.shot('map')
  await l.key('Escape')
  await l.until(`app.nav.top?.id === 'pause'`, 'the pause page')

  // Travel, then a trial, then a hunt.
  await click('road')
  await click('t0')
  await l.until(`!app.nav.open && app.G.run.ord === 5`, 'the first sanctuary', 30000)
  await l.until(`app.view.ready(app.G)`, 'its pictures', 30000)
  await l.pause()
  await click('road')
  for (let i = 0; i < 3; i++) await l.ev(`app.nav.top.tab(1)`)
  await click('r0')
  await l.until(`!app.nav.open && app.G.run.af.side.startsWith('rd.trial.')`, 'the trial', 30000)
  await l.until(`app.view.ready(app.G)`, 'the pictures of the trial', 30000)
  await l.page.waitForTimeout(900)
  await l.shot('trial')
  await l.pause()
  await click('leave')
  await l.until(`!app.nav.open && app.G.run.ord === 5`, 'the sanctuary after the trial', 30000)
  await l.pause()
  await click('road')
  for (let i = 0; i < 3; i++) await l.ev(`app.nav.top.tab(1)`)
  await click('h0')
  await l.until(`!app.nav.open && app.G.run.af.side.startsWith('hidden.')`, 'the hunt', 30000)
  await l.until(`app.view.ready(app.G)`, 'the pictures of the hunt', 30000)
  await l.page.waitForTimeout(1500)
  await l.shot('hunt')

  // The end of the road, and the way back into the world.
  const H = above(stages[0]!)
  const road = H.run!.af!.ab!.sin!.road!
  road.beaten = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  road.solved.push('nadir.camps', 'nadir.crossing', 'nadir.deep', 'nadir.memory1', 'nadir.memory2', 'nadir.memory3')
  road.far = { ord: 100066, row: 5999 }
  H.af!.ab!.atlas!.picks = { 'limbo.pilgrim': 1, 'lust.pilgrim': 1, 'greed.pilgrim': 2 }
  enterRoom(context(C, H, idle(H.run!.tick)), 46, true)
  H.run!.boss = null
  enterStage(context(C, H, idle(H.run!.tick)), 'nadir.home')
  rest(H, 30)
  await l.load(H)
  await l.page.waitForTimeout(900)
  await l.shot('home')
  // The bell at the village gate is rung by hand.
  const P = H.run!.p
  P.x = P.px = 25.6
  P.y = P.py = baseOf(stageOf('nadir.home')!) + 7 + 0.8
  P.face = 1
  rest(H, 30)
  await l.load(H)
  const before = await l.ev<string>(`app.G.run.id`)
  for (let i = 0; i < 12 && !(await l.ev(`!!app.G.run.over`)); i++) {
    await l.key('KeyJ')
    await l.page.waitForTimeout(250)
  }
  await l.until(`app.phase === 'ending' || app.nav.top?.id === 'victory'`, 'the ending', 20000)
  await l.page.waitForTimeout(3000)
  await l.shot('ending')
  for (let i = 0; i < 40 && (await l.screen()) !== 'victory'; i++) {
    await l.key('Enter')
    await l.page.waitForTimeout(500)
  }
  await l.until(`app.nav.top?.id === 'victory'`, 'the last page', 30000)
  await l.page.waitForTimeout(300)
  await l.shot('victory')
  await click('world')
  await l.until(`app.phase === 'opening' || app.phase === 'playing'`, 'the open world', 30000)
  for (let i = 0; i < 20 && (await l.ev(`app.phase === 'opening'`)); i++) {
    await l.page.waitForTimeout(400)
    await l.key('Enter')
  }
  await l.until(
    `app.phase === 'playing' && !app.busy && app.G.run.af.ab.sin.road.beaten.length === 9`,
    'the world again',
    30000,
  )
  l.ok((await l.ev<string>(`app.G.run.id`)) !== before, 'the open world is a descent of its own')
  l.same(await l.ev(`app.G.profile.quantum`), true, 'Quantum stays open')
  await l.page.waitForTimeout(500)
  await l.shot('world')
} catch (e) {
  l.failures.push(String(e))
  await l.shot('failed')
} finally {
  await close()
}
for (const p of new Set([...l.failures, ...l.problems])) console.log('  ', p)
console.log(`${l.checks} checks, ${l.failures.length} failures, ${l.problems.length} problems`)
process.exit(l.failures.length || l.problems.length ? 1 : 0)
