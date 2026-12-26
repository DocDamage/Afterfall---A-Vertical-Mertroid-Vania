/**
 * Goes through the couriers' school in the real game: the question before the first descent, the first exercises with
 * real keys, the pause page, all nine halls with the recorded presses, and the descent behind the last bell.
 *   node tools/road/school.ts [--headed]
 */
import { mkdirSync } from 'node:fs'
import { HALLS } from '../../src/abyss/road/pupil.ts'
import { stageOf } from '../../src/abyss/road/road.ts'
import { Lane, launch } from '../lane.ts'
import { exitOf } from './exits.ts'
import { above } from './pilot.ts'

const { browser, url, close } = await launch('', process.argv.includes('--headed'))
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
const l = new Lane('school', await ctx.newPage(), ctx, url)
l.out = 'reports/road/school'
mkdirSync(l.out, { recursive: true })
const click = (key: string) => l.page.locator(`[data-key="${key}"]:visible`).last().click()
const top = (id: string) => l.until(`app.nav.top?.id === '${id}'`, `the page ${id}`)
const playing = () => l.until(`app.phase === 'playing' && !app.nav.open && !app.busy && app.view.ready(app.G)`, 'play', 30000) // prettier-ignore
const hold = async (key: string, ms: number) => {
  await l.page.keyboard.down(key)
  await l.page.waitForTimeout(ms)
  await l.page.keyboard.up(key)
}
const card = <T>(what: string) => l.ev<T>(`app.after.card?.${what}`)
const done = async (id: string) => l.ok(await l.ev(`app.G.run.af.ab.sin.road.live.v[${stageOf('school.yard')!.lessons!.find((q) => q.id === id)!.ch}] >= 0.99`), `${id} is learned`) // prettier-ignore
try {
  await l.open()
  await click('begin')
  await top('welcome')
  await l.page.waitForTimeout(400)
  await l.shot('welcome')
  await click('school')
  await playing()
  await l.until(`app.after.card?.id === 'run'`, 'the first exercise')
  await l.page.waitForTimeout(900)
  await l.shot('first')
  await hold('KeyD', 1100)
  await done('run')
  await l.page.waitForTimeout(700)
  await hold('Space', 120)
  await l.page.waitForTimeout(900)
  l.same(await card('n'), 0, 'nothing is counted twice')
  await l.shot('second')
  await l.key('Escape')
  await top('school')
  await l.page.waitForTimeout(300)
  await l.shot('pause')
  const before = await card<number>('done')
  const asked = await card<string>('id')
  if (asked) {
    await click('skip')
    await playing()
    await l.page.waitForTimeout(200)
    l.same(await card('done'), before + 1, 'a skipped exercise counts as done')
    await l.key('Escape')
    await top('school')
  }
  await click('halls')
  await top('halls')
  await l.page.waitForTimeout(300)
  await l.shot('halls')
  // Pages of the game are exercises too, and are opened with their own keys.
  await click('school.tower')
  await playing()
  await l.until(`app.after.card?.id === 'map'`, 'the first exercise of the tower')
  await l.page.waitForTimeout(300)
  await l.key('KeyM')
  await top('map')
  await l.key('Escape')
  await playing()
  await l.page.waitForTimeout(300)
  l.same(await card('id'), 'sit', 'the map is ticked off')
  await l.key('KeyB')
  await top('leisure')
  await l.key('Escape')
  await playing()
  await l.page.waitForTimeout(300)
  l.same(await card('done'), 2, 'the quiet actions are ticked off')

  // Every hall with the presses that solve it, as fast as the browser can.
  for (const h of HALLS) {
    const st = stageOf(h.id)!
    await l.ev(`app.after.startSchool('${h.id}')`)
    await playing()
    await l.ev(`(async () => {
      const { Player } = await import('/src/input/trace.ts')
      app.apart = ${JSON.stringify(above(st))}
      app.record()
      app.after.tape = new Player(${JSON.stringify(exitOf(st))})
    })()`)
    let pictures = 0
    const last = h.id === HALLS.at(-1)!.id
    for (let i = 0; i < 400; i++) {
      // Pages that open on the way are closed at once, like in the recording.
      const at = await l.ev<{ hall: string; done: number; over: boolean; tape: boolean; page: string }>(`(() => {
        for (let i = 0; i < 60 && app.after.tape && app.phase === 'playing' && !app.G.run.ask; i++) app.tick()
        if (app.G.run.ask === 'living.leisure') app.quick({ type: 'close' })
        if (app.nav.open && app.nav.top.id !== 'graduate') app.nav.reset()
        return { hall: app.after.card?.hall ?? '', done: app.after.card?.done ?? 0, over: !!app.after.card?.over, tape: !!app.after.tape, page: app.nav.top?.id ?? '' }
      })()`)
      if (at.done > pictures && pictures < 3) {
        pictures = at.done
        await l.page.waitForTimeout(120)
        await l.shot(`${h.id}-${pictures}`)
      }
      if (at.over || !at.tape || at.hall !== h.id) break
      await l.page.waitForTimeout(8)
    }
    l.ok(await l.ev(`app.main.profile.hints.includes('${h.id}')`), `${h.name} is remembered`)
    // The open floor leads on.
    const to = HALLS[HALLS.indexOf(h) + 1]?.id
    for (let i = 0; i < 200 && (await l.ev(`!!app.after.tape && !app.nav.open`)); i++)
      await l.ev(`(() => { for (let i = 0; i < 60 && app.after.tape && !app.nav.open; i++) app.tick() })()`)
    if (last) await top('graduate')
    else l.same(await card('hall'), to, `${h.name} leads on`)
  }
  await l.page.waitForTimeout(400)
  await l.shot('graduate')
  l.ok(await l.ev(`!app.main.run`), 'the save has no descent yet')
  await click('go')
  await l.until(`app.phase === 'opening' || app.phase === 'playing'`, 'the opening', 30000)
  for (let i = 0; i < 20 && (await l.ev(`app.phase === 'opening'`)); i++) {
    await l.page.waitForTimeout(400)
    await l.key('Enter')
  }
  await playing()
  l.same(await l.ev(`app.where`), '', 'the descent is the real one')
  l.same(await l.ev(`app.G.run.pouch + app.G.profile.secured`), 0, 'nothing was brought along')
  l.same(await l.ev(`app.after.card`), null, 'the card of the school is gone')
  await l.page.waitForTimeout(500)
  await l.shot('bridge')
} catch (e) {
  l.failures.push(String(e))
  await l.shot('failed')
} finally {
  await close()
}
for (const p of new Set([...l.failures, ...l.problems])) console.log('  ', p)
console.log(`${l.checks} checks, ${l.failures.length} failures, ${l.problems.length} problems`)
process.exit(l.failures.length || l.problems.length ? 1 : 0)
