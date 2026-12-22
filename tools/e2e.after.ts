/** Play-test lanes of the expansion. Each one uses the real page, the real loop and real key presses. */
import { readFileSync } from 'node:fs'
import { D } from '../src/afterfall/kit/rules.ts'
import { fullContent } from '../src/afterfall/registry.ts'
import { play, type Trace } from '../src/input/trace.ts'
import type { GameState } from '../src/sim/types.ts'
import { standAt } from '../src/afterfall/pocket.ts'
import { STALLS } from '../src/afterfall/station.ts'
import { startRun } from '../src/meta/profile.ts'
import { idle } from '../src/input/frame.ts'
import { context } from '../src/sim/kit.ts'
import { into, rich } from './after-fuzz.ts'
import type { Lane } from './lane.ts'

const F = fullContent()
const read = (id: string) =>
  JSON.parse(readFileSync(new URL(`./fixtures/after/${id}.json`, import.meta.url), 'utf8')) as Trace
const old = (id: string) => readFileSync(new URL(`./fixtures/saves/base-1.0.0-${id}.json`, import.meta.url), 'utf8')
/** Puts a text into slot 1 of the browser storage exactly as version 1.0.0 left it. */
const plant = (t: Lane, text: string) =>
  t.page.evaluate(async (text) => {
    const b = (window as any).app.store.backend
    await b.replace(1, text)
  }, text)
const stored = (t: Lane) => t.ev<any>(`app.store.exportSlot(app.slot).then(JSON.parse)`)

/** Runs a recording of an isolated room through the live loop and returns the state it leaves. */
async function practice(t: Lane, id: string, o: object) {
  const tr = read(id)
  await t.page.evaluate(async (o) => {
    const app = (window as any).app
    app.settings.rate = 100
    await app.after.startDrill(o)
  }, o)
  await t.until(`app.where === 'drill' && app.view.ready(app.G)`, `${id} artwork`, 30000)
  await t.page.evaluate((G) => {
    const app = (window as any).app
    app.apart = G
    app.redraw()
    // Paused, so that the first recorded press meets the first tick.
    app.play(true)
  }, tr.state)
  await t.until(`app.nav.top?.id === 'practice'`, `${id} on hold`)
  await t.auto(tr, 0, 300)
  await t.until(`left() === 0`, `the end of ${id}`, 60000)
  await t.ev(`stopAuto()`)
  return t.ev<GameState>(`app.G`)
}

/** Every hidden guardian is fought to its end by recorded presses in the live game. Two lanes share the eight. */
const arenas = (list: typeof D.bosses) => async (t: Lane) => {
  await t.open()
  await t.page.evaluate((G) => {
    const app = (window as any).app
    app.G = G
    app.toTitle()
  }, rich())
  for (const b of list) {
    const tr = read(`arena-${b.id}`)
    const end = await practice(t, `arena-${b.id}`, { kind: 'boss', id: `hidden.${b.id}` })
    t.same(end.run!.boss?.mode, 'dead', `${b.name} falls`)
    // The live loop runs on for a few ticks after the last recorded press.
    const want = play(F, tr).run!
    t.same(end.run!.hp, want.hp, `${b.name} leaves the recorded health`)
    t.ok(end.run!.act - want.act < 60, `${b.name} takes the recorded time`)
    if (b.id === 'courier' || b.id === 'god') await t.shot(b.id)
  }
  t.same(await t.ev(`app.main.af.p.seals.length`), 8, 'practice leaves the seals alone')
}

export const AFTER: Record<string, (t: Lane) => Promise<void>> = {
  /** A save of version 1.0.0 opens, says so, keeps an exact copy, plays on and survives a restart. */
  async older(t) {
    await t.open()
    const text = old('rest')
    await plant(t, text)
    await t.page.reload()
    await t.until(`window.app && app.phase === 'title' && app.nav.open`, 'the title', 45000)
    await t.until(`app.nav.top?.id === 'note' && /before Afterfall/.test(document.querySelector('#menu').innerText)`, 'the note about the older save')
    await t.shot('note')
    await t.key('Enter')
    await t.until(`app.nav.top?.id === 'title'`, 'the title')
    const was = JSON.parse(text).payload
    t.same(await t.ev(`app.G.profile`), was.profile, 'the profile')
    t.same(await t.ev(`app.G.run.act`), was.run.act, 'the descent')
    await t.press('resume')
    await t.until(`app.phase === 'playing'`, 'play', 30000)
    await t.until(`app.view.ready(app.G)`, 'artwork', 30000)
    if (await t.ev(`app.nav.open`)) await t.key('Enter')
    await t.until(`!app.nav.open`, 'play')
    t.same(await t.ev(`app.G.run.af ?? null`), null, 'the old descent keeps its rules')
    await t.hold(['KeyA'], `app.G.run.p.face < 0`, 'moving')
    await t.ev(`app.commit()`)
    t.same((await stored(t)).schema, 3, 'the new format')
    t.ok((await t.ev<string>(`app.store.original(1)`)) === text, 'the older save is kept byte for byte')
    await t.open()
    t.same(await t.ev(`app.G.profile.bossClears`), was.profile.bossClears, 'progress after a restart')
    await t.press('slots')
    await t.press('old1')
    await t.until(`app.nav.top?.id === 'copies'`, 'the older copies')
    await t.shot('copies')
  },

  /** A letter: puzzle, conversation, answer, picture, new help, and all of it after a restart. */
  async letter(t) {
    await t.open()
    const tr = read('annex-bellspring')
    await t.load(tr.state!, false)
    await t.auto(tr, 0, 400)
    await t.until(`left() === 0`, 'the end of the puzzle', 60000)
    await t.ev(`stopAuto()`)
    const end = play(F, tr)
    t.same(await t.ev(`app.G.run.af.puz?.done ?? null`), end.run!.af!.puz?.done ?? null, 'the puzzle')
    if (!(await t.ev(`app.G.af.p.letters.includes('bellspring')`))) {
      if (!(await t.ev(`app.nav.open`))) await t.key('KeyE')
      await t.until(`app.nav.top?.id === 'talk'`, 'Mira')
      await t.page.waitForTimeout(500)
      await t.shot('talk')
      await t.key('Enter')
      await t.key('Enter')
      await t.until(`document.querySelector('[data-key="a0"]')`, 'both answers')
      await t.shot('choice')
      await t.press('a1')
      await t.press('yes')
      await t.until(`app.phase === 'cinema'`, 'the picture of the answer')
      await t.page.waitForTimeout(900)
      await t.shot('picture')
      await t.until(`app.phase === 'playing' && !app.busy`, 'play', 20000)
    }
    t.same(await t.ev(`app.G.af.p.letters`), ['bellspring'], 'one letter')
    const choice = await t.ev(`app.G.af.p.choices.bellspring`)
    await t.ev(`app.commit()`)
    await t.open()
    t.same(await t.ev(`[app.G.af.p.letters, app.G.af.p.choices.bellspring]`), [['bellspring'], choice], 'the letter after a restart')
  },

  /** Two weapons, a form, a rule of a floor, an execution prompt and new keys, all pressed for real. */
  async arms(t) {
    await t.open()
    const G = rich()
    Object.assign(G.af!, { primary: 'greatsword', reserve: 'razor', form: 'wrath' })
    startRun(F, G, { id: 'arms', seed: 5, mode: 'campaign', start: 6 })
    G.run!.weapon = 'greatsword' as never
    G.run!.af!.s.reserve = 'razor' as never
    G.run!.af!.s.charge = 100
    await t.load(G)
    await t.until(`app.G.run.p.sup !== null && app.G.run.hold === 0`, 'solid ground')
    await t.key(await t.ev(`app.settings.game.swap[0]`))
    await t.until(`app.G.run.weapon === 'razor'`, 'the second weapon')
    await t.key(await t.ev(`app.settings.game.strike[0]`))
    await t.until(`app.G.run.p.atk?.key.startsWith('razor')`, 'a cut with it')
    await t.until(`!app.G.run.p.atk`, 'its end')
    await t.key(await t.ev(`app.settings.game.transform[0]`))
    await t.until(`app.G.run.af.s.until > app.G.run.act`, 'Wrath')
    await t.page.waitForTimeout(400)
    await t.shot('form')
    await t.key('Tab')
    await t.until(`app.nav.top?.id === 'loadout'`, 'the loadout')
    await t.press('arsenal')
    await t.until(`app.nav.top?.id === 'arsenal'`, 'weapons and forms')
    await t.shot('arsenal')
    await t.key('Escape')
    await t.key('Escape')
    await t.until(`!app.nav.open`, 'play')
  },

  /** Expanded Quantum from the title, then recorded discoveries on ten floors. */
  async floors(t) {
    await t.open()
    const G = rich()
    await t.page.evaluate((G) => {
      const app = (window as any).app
      app.G = G
      app.toTitle()
    }, G)
    await t.press('quantum')
    await t.until(`app.nav.top?.id === 'prepare'`, 'the preparation')
    await t.shot('prepare')
    await t.ev(`app.nav.back()`)
    for (const [i, w] of D.quantum.entries()) {
      const n = i % 4
      const end = await practice(t, `floor-${w.id}-${n}`, { kind: 'world', id: w.id })
      t.ok(end.af!.notes.includes(`${w.id}.${n}`), `the discovery of ${w.id} ${n}`)
      if (i % 3 === 0) await t.shot(w.id)
    }
    t.same(await t.ev(`app.main.af.notes`), G.af!.notes, 'practice writes nothing')
  },

  arenas: arenas(D.bosses.slice(0, 4)),
  arenas2: arenas(D.bosses.slice(4)),

  /** A challenge from the title by keyboard, put down, picked up, ended and counted. */
  async modes(t) {
    await t.open()
    const G = into(8, 'station', 0)
    await t.page.evaluate((G) => {
      const app = (window as any).app
      app.G = G
      app.toTitle()
      return app.commit()
    }, G)
    const story = await t.ev<string>(`JSON.stringify(app.main.run)`)
    await t.press('board')
    await t.until(`app.nav.top?.id === 'board'`, 'the board')
    await t.shot('board')
    const keys = await t.ev<string[]>(`[...document.querySelectorAll('#menu .screen:last-child [data-key]')].map(e => e.dataset.key)`)
    const rush = keys.find((k) => /rush/.test(k))!
    await t.press(rush)
    await t.until(`app.nav.top?.id === 'mode'`, 'the challenge')
    await t.press('start')
    await t.until(`app.where === 'rush' && app.phase === 'playing' && !app.waited`, 'the rush', 30000)
    await t.until(`app.G.run.act > 60`, 'its clock', 30000)
    await t.shot('rush')
    await t.key('Escape')
    await t.until(`app.nav.top?.id === 'pause'`, 'pause')
    await t.press('suspend')
    await t.until(`app.phase === 'title'`, 'the title')
    t.same(await t.ev(`JSON.stringify(app.main.run)`), story, 'the story descent is untouched')
    await t.open()
    t.same(await t.ev(`app.after.open`), ['rush'], 'the attempt after a restart')
    await t.ev(`app.after.resumeMode('rush')`)
    await t.until(`app.where === 'rush' && app.view.ready(app.G)`, 'the attempt again', 30000)
    await t.ev(`app.after.leave()`)
    await t.until(`app.nav.top?.id === 'result'`, 'the result')
    await t.shot('result')
    t.same(await t.ev(`[app.main.af.best.rush.runs, app.main.af.best.rush.clears]`), [1, 0], 'one attempt, no victory')
  },

  /** Photo mode, a race against the best attempt, and language and assistance settings. */
  async extras(t) {
    await t.open()
    await t.load(into(8, 'station', 0))
    await t.until(`app.view.ready(app.G) && app.G.run.tick > 30`, 'the Station')
    await t.until(`app.audio.after.bank?.current?.cue.id === 'station'`, 'the Station has its music at once', 20000)
    await t.key('F8')
    await t.until(`app.nav.top?.id === 'photo'`, 'photo mode')
    const tick = await t.ev<number>(`app.G.run.tick`)
    for (let i = 0; i < 4; i++) await t.key('ArrowRight')
    t.ok((await t.ev<string>(`document.querySelector('#menu .photo .num').textContent`)).includes('1.50'), 'the zoom answers the arrow keys')
    const got = t.page.waitForEvent('download')
    await t.press('save')
    const file = await (await got).path()
    const png = readFileSync(file)
    const size = await t.ev<number[]>(`[app.view.canvas.width, app.view.canvas.height]`)
    t.same([png.toString('latin1', 1, 4), png.readUInt32BE(16), png.readUInt32BE(20)], ['PNG', ...size], 'the saved picture')
    t.ok(png.length > 100000, `the picture shows something (${png.length} bytes)`)
    t.same(await t.ev(`app.G.run.tick`), tick, 'time stands still for a photo')
    await t.key('Escape')
    await t.until(`app.nav.top?.id !== 'photo'`, 'the end of photo mode')
    // The music room plays a piece, one layer alone, and gives the Station its score back.
    await t.ev(`app.nav.reset(app.after.ui.place('music', () => app.unpause()))`)
    await t.press('c-station')
    await t.until(`app.audio.jukebox.layers.length === 4 && app.audio.after.bank.current`, 'the piece', 20000)
    await t.ev(`app.nav.refresh()`)
    await t.press('z-2')
    t.same(await t.ev(`app.audio.jukebox.alone`), 2, 'one layer alone')
    await t.shot('music')
    await t.key('Escape')
    await t.until(`!app.nav.open && app.audio.after.bank.current?.cue.id === 'station'`, 'the score of the Station again', 20000)
    // Practice stands still between single steps and hands over other weapons.
    await t.ev(`app.after.startDrill({ kind: 'boss', id: 'hidden.courier' })`)
    await t.until(`app.where === 'drill' && app.view.ready(app.G) && app.G.run.act > 60`, 'a practice fight', 30000)
    await t.key('Escape')
    await t.until(`app.nav.top?.id === 'practice'`, 'the practice page')
    const from = await t.ev<number>(`app.G.run.act`)
    await t.press('step')
    await t.press('step')
    t.same(await t.ev(`app.G.run.act`), from + 2, 'two single steps')
    await t.press('soul')
    await t.shot('practice')
    // A route is chosen from the list and shown while it is played.
    await t.press('route')
    await t.until(`app.nav.top?.id === 'routes'`, 'the list of routes')
    await t.shot('routes')
    await t.press('r-0')
    await t.until(`!app.nav.open && app.G.run.p.sup !== null`, 'play with a route')
    await t.key('KeyJ')
    await t.until(`app.after.guide.at === 1`, 'the first step of the route')
    await t.shot('route')
    await t.key('Escape')
    await t.until(`app.nav.top?.id === 'practice'`, 'the practice page after the route')
    const first = await t.ev<string>(`app.G.run.weapon`)
    await t.press('first')
    await t.until(`app.G.run.weapon !== '${first}' && !app.nav.open && app.view.ready(app.G)`, 'the fight again with another weapon', 30000)
    await t.key('Escape')
    await t.until(`app.nav.top?.id === 'practice'`, 'the practice page again')
    await t.press('leave')
    await t.until(`app.where === '' && app.G.run.rooms[app.G.run.ord].tid === 'station'`, 'the Station after practice', 30000)
    // A language that is written from right to left turns the pages around, and back again.
    await t.ev(`app.apply({ ...app.settings, locale: 'mirror' })`)
    t.same(await t.ev(`document.body.dir`), 'rtl', 'the direction of the page')
    await t.ev(`app.apply({ ...app.settings, locale: 'en', ghost: true, dmg: 50 })`)
    t.same(await t.ev(`document.body.dir`), 'ltr', 'the direction afterwards')
    // The best attempt is kept as a recording and runs beside the next one.
    await t.ev(`(app.apply({ ...app.settings, dmg: 100 }), app.G = ${JSON.stringify(rich())}, app.toTitle(), app.commit())`)
    const enter = async () => {
      await t.ev(`app.after.startMode('infinite', { seed: 5 })`)
      await t.until(`app.where === 'infinite' && app.phase === 'playing' && !app.waited && app.G.run.act > 5`, 'Infinite', 30000)
    }
    await enter()
    t.same(await t.ev(`app.after.racer`), null, 'nobody to race at first')
    await t.hold(['KeyD'], `app.G.run.p.x > 6.5 || app.G.run.ord > 0`, 'walking off the first shelf')
    await t.until(`app.G.run.act > 240`, 'two seconds')
    const end = await t.ev<number[]>(`[app.G.run.tick, app.G.run.p.x]`)
    await t.ev(`app.after.leave()`)
    await t.until(`app.nav.top?.id === 'result'`, 'the result')
    t.ok(await t.ev(`app.after.outcome.best`), 'a first attempt is a best attempt')
    await t.ev(`app.toTitle()`)
    await enter()
    t.ok(await t.ev(`!!app.after.racer`), 'the earlier attempt races')
    await t.until(`!app.after.racer || app.after.racer.G.run.p.x > 5`, 'the racer to walk its own way')
    t.ok(await t.ev(`app.after.racer && app.G.run.p.x < 5`), `the racer moves alone (${end})`)
    await t.shot('race')
  },

  /** The last choice, its pictures and the credits. */
  async endings(t) {
    await t.open()
    for (const id of ['letter', 'chorus', 'rest'] as const) {
      const G = into(43, 'station', 0)
      G.af!.p.endings = []
      const desk = STALLS.find((s) => s.id === 'desk')!
      const S = context(F, G, idle())
      standAt(S, desk.x, S.geo.top + desk.y)
      await t.load(G)
      await t.until(`app.G.run.p.sup !== null && app.G.run.hold === 0`, 'the desk')
      await t.key('KeyE')
      await t.until(`app.nav.top?.id === 'desk'`, 'the pages on the desk')
      if (id === 'letter') await t.shot('desk')
      await t.press(id)
      await t.until(`app.phase === 'cinema'`, `${id} begins`)
      await t.page.waitForTimeout(1200)
      if (id === 'chorus') await t.shot('chorus')
      // Holding Confirm moves on without waiting for every picture.
      const end = Date.now() + 40000
      while (Date.now() < end && (await t.ev(`app.nav.top?.id !== 'credits'`))) {
        await t.page.keyboard.down('Enter')
        await t.page.waitForTimeout(800)
        await t.page.keyboard.up('Enter')
      }
      await t.until(`app.nav.top?.id === 'credits'`, `credits after ${id}`)
      await t.shot(`credits-${id}`)
      await t.ev(`app.toTitle()`)
      await t.until(`app.phase === 'title'`, 'the title')
    }
  },
} // prettier-ignore
