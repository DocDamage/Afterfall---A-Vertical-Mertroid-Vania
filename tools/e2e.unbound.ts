/** Play-test lanes of the Unbound update. Each one uses the real page, the real loop and real key presses. */
import { readFileSync } from 'node:fs'
import type { Trace } from '../src/input/trace.ts'
import type { GameState } from '../src/sim/types.ts'
import { MODES } from '../src/unbound/list.ts'
import { spots } from '../src/unbound/places.ts'
import { TRACKS } from '../src/unbound/rooms.ts'
import { free, ord, plainStart, range, rich, routeStart } from '../tests/unbound/util.ts'
import type { Lane } from './lane.ts'

const text = `document.querySelector('#menu').innerText`
const clean = async (t: Lane, what: string) =>
  t.ok(!/undefined|NaN|\[object|null/.test(await t.ev<string>(text)), `${what} has no broken words`)
/** Puts a rich profile in the slot, as if it had been played, and returns to the title. */
async function own(t: Lane, G: GameState) {
  await t.page.evaluate(async (G) => {
    const app = (globalThis as any).app
    app.G = G
    await app.commit()
    app.toTitle()
  }, G)
  await t.until(`app.phase === 'title' && app.nav.open && !app.busy`, 'the title')
}
/** Notes every attack that begins, frame by frame, so that a busy machine cannot hide a short one. */
const recorder = `(() => {
  window.begun = []
  let last = null
  const look = () => {
    const a = app.G.run?.p.atk
    if (a && a !== last && (!last || a.key !== last.key || a.t < last.t)) begun.push(a.key)
    last = a ? { key: a.key, t: a.t } : null
    requestAnimationFrame(look)
  }
  look()
})()`

export const UNBOUND: Record<string, (t: Lane) => Promise<void>> = {
  /** Every attack input by hand: strings, heavy string, charge, launcher, plunge, art, exchange, overdrive, form skills. */
  async ubarms(t) {
    await t.open()
    const L = free(ord('limbo.lesson'), { weapon: 'scythe', reserve: 'serpent' }).stand(-4, 0)
    L.R.soul = 100
    L.R.foes = []
    await t.load(L.G)
    await t.ev(recorder)
    const fresh = () => t.until(`!app.G.run.p.atk && app.G.run.p.sup !== null`, 'rest between two attacks')
    const seen: string[] = []
    /** Does something and returns the attack that came of it. */
    const comes = async (what: string, act: () => Promise<unknown>, pic = '') => {
      await fresh()
      await t.ev(`(begun.length = 0, app.G.run.soul = 100)`)
      await act()
      await t.until(`begun.length`, what)
      if (pic) await t.shot(pic)
      seen.push(await t.ev<string>(`begun[0]`))
    }
    await comes('the light attack', () => t.key('KeyJ'))
    await comes('the heavy attack', () => t.key('KeyU'))
    await fresh()
    await t.page.keyboard.down('KeyU')
    await t.until(`app.G.run.af.ub.hold >= 70`, 'a charge')
    await comes('the charged attack', () => t.page.keyboard.up('KeyU'), 'charge')
    await t.page.keyboard.down('KeyW')
    await comes('the launcher', () => t.key('KeyJ'))
    await t.page.keyboard.up('KeyW')
    await comes('the weapon art', () => t.key('KeyX'), 'art')
    t.ok(new Set(seen).size === 5, `five different attacks: ${seen.join(', ')}`)
    await fresh()
    await t.tap(await t.ev<string>(`app.settings.game.swap[0]`), `app.G.run.weapon === 'serpent'`, 'the exchange')
    await comes('an attack of the relic', () => t.key('KeyJ'))
    t.ok(/^serpent/.test(seen.at(-1)!), 'it belongs to the relic')
    await t.shot('relic')
    await fresh()
    await t.ev(`(app.G.run.soul = 100)`)
    await t.tap('KeyN', `app.G.run.af.ub.boost > 0`, 'overdrive')
    await t.shot('overdrive')
    await t.ev(`(app.G.run.soul = 100)`)
    const cast = await t.ev<number>(`app.G.af.ub.cast`)
    t.ok(cast >= 0, 'a guardian power is chosen')
    await t.tap('KeyP', `app.G.run.soul < 100`, 'the guardian power')
    await t.shot('power')
  },

  /** Each of the sixteen techniques answers its key in the real loop. The first route is run to its marker from recorded presses. */
  async ubmoves(t) {
    t.before = true
    await t.open()
    await own(t, rich())
    await t.ev(`app.after.startDrill({ kind: 'training', id: 'training' })`)
    await t.until(`app.where === 'drill' && app.view.ready(app.G)`, 'the practice hall', 30000)
    await t.until(
      `!app.nav.open && app.phase === 'playing' && !app.G.run.hold && app.G.run.act > 60`,
      'control over Iri',
    )
    const quiet = [1, 5, 8, 9]
    const began: number[] = []
    await t.ev(`(() => {
      window.moved = []
      const react = app.free.react.bind(app.free)
      app.free.react = (ev) => { for (const e of ev) moved.push(e.id ?? ''); react(ev) }
    })()`)
    for (const m of range(16)) {
      await t.page.evaluate(
        ([m, up]) => {
          const app = (globalThis as any).app
          const { run, af } = app.G
          af.ub.move = m
          Object.assign(run.af.ub, { st: 100, move: -1, mt: 0, rope: null, wait: 0 })
          run.foes = []
          Object.assign(run.p, { x: m === 3 ? -8 : m === 2 || m === 7 ? 13.6 : 0, vx: 0, vy: 0 })
          if (up) Object.assign(run.p, { y: run.p.y + 3, sup: null })
          ;(globalThis as any).moved.length = 0
        },
        [m, !quiet.includes(m)] as const,
      )
      if (m === 2 || m === 7) await t.page.keyboard.down('KeyD')
      // A few need a creature, a wall or a weapon stroke. Those say so when it is missing.
      await t.tap('KeyI', `moved.some((x) => x === 'ub.move:${m}' || x.startsWith('ub.travel.no'))`, `an answer to technique ${m}`, 5000) // prettier-ignore
      if (await t.ev(`moved.includes('ub.move:${m}')`)) began.push(m)
      if (m === 2 || m === 7) await t.page.keyboard.up('KeyD')
      await t.page.waitForTimeout(500)
      if ([0, 4, 10, 14].includes(m)) await t.shot(`move-${m}`)
    }
    t.ok(began.length >= 10, `${began.length} techniques began without a partner: ${began.join(', ')}`)
    await t.ev(`app.after.leaveDrill?.()`)
    const tr = JSON.parse(readFileSync(new URL('../tests/unbound/routes/0.json', import.meta.url), 'utf8')) as {
      items: Trace['items']
    }
    await t.load(routeStart(0), false)
    await t.auto({ items: tr.items } as Trace, 0, 100)
    await t.until(`app.G.af.ub.routes.includes(0)`, `the marker of ${TRACKS[0]!.name}`, 60000)
    await t.ev(`stopAuto()`)
    await t.shot('route')
  },

  /** A mural teaches, the wall breaks, three seals open the undercroft, a parcel gives a relic, and a restart keeps it all. */
  async ubsecret(t) {
    await t.open()
    const L = free(ord('limbo.trial'), { G: plainStart() })
    const at = (kind: string) => spots(L.ctx()).find((q) => q.kind === kind)
    // The mural stands in one of the rooms of the first circle.
    for (const id of ['limbo.lesson', 'limbo.trial', 'limbo.vault']) {
      L.jump(ord(id))
      if (at('ub.mural')) break
    }
    const m = at('ub.mural')!
    t.ok(m, 'a mural in the first circle')
    const shelf = (y: number, x = 0) => L.geo().plats.findIndex((p) => Math.abs(p.y - y) < 0.005 && x >= p.x0 && x <= p.x1) // prettier-ignore
    L.R.foes = []
    L.stand(m.x, shelf(m.fy, m.x))
    await t.load(L.G)
    await t.tap('KeyE', `app.nav.top?.id === 'mural'`, 'the mural')
    await clean(t, 'the mural')
    await t.shot('mural')
    t.ok((await t.ev<number>(`app.G.af.ub.moves.length`)) > 0, 'it teaches techniques')
    await t.key('Escape')
    await t.until(`!app.nav.open`, 'play')
    /** Takes over what the page has done, puts the courier beside a place and gives the state back. */
    const beside = async (tid: string, kind: string, dx = 0, p?: number) => {
      L.G = JSON.parse(await t.ev<string>(`JSON.stringify(app.G)`)) as GameState
      if (tid.startsWith('ub.') && L.ctx().geo.room.id !== tid) L.visit(tid)
      else if (!tid.startsWith('ub.')) L.jump(ord(tid))
      L.R.foes = []
      const q = spots(L.ctx()).find((s) => s.kind === kind && (p === undefined || s.p === p))
      if (!q) throw new Error(`No ${kind} in ${tid}`)
      L.stand(q.x + dx, shelf(q.fy, q.x))
      L.P.face = dx > 0 ? -1 : 1
      await t.load(L.G)
    }
    await beside('limbo.vault', 'ub.wall', -1.4)
    await t.shot('wall')
    for (let i = 0; i < 6 && !(await t.ev<boolean>(`app.G.af.ub.walls.includes(0)`)); i++) {
      await t.key('KeyU')
      await t.page.waitForTimeout(900)
    }
    t.ok(await t.ev(`app.G.af.ub.walls.includes(0)`), 'the brass wall breaks under heavy blows')
    await beside('limbo.vault', 'ub.wall')
    await t.tap('KeyE', `app.view.world && app.G.run.ord >= 2000000`, 'the stair down')
    await t.until(`app.view.ready(app.G)`, 'the undercroft', 30000)
    await t.page.waitForTimeout(400)
    await t.shot('undercroft')
    for (const i of [0, 1, 2]) {
      await beside('ub.0.under', 'ub.seal', 0, i)
      await t.tap('KeyE', `app.G.run.af.ub.runes.length === ${i + 1}`, `seal ${i + 1}`)
    }
    t.ok(await t.ev(`app.G.af.ub.solved.includes(0)`), 'the order opens the parcel')
    await beside('ub.0.under', 'ub.parcel')
    await t.tap('KeyE', `app.nav.top?.id === 'parcel'`, 'the parcel')
    await clean(t, 'the parcel')
    await t.shot('parcel')
    t.same(await t.ev(`app.G.af.ub.keys.includes(12)`), true, 'the first relic is kept')
    await t.press('take')
    await t.until(`app.G.run.af.s.reserve === 'unwritten'`, 'the relic in the second hand')
    await t.ev(`app.commit()`)
    await t.open()
    t.same(await t.ev(`app.main.af.ub.keys.includes(12)`), true, 'the relic after a restart')
    const env = await t.ev<any>(`app.store.exportSlot(app.slot).then(JSON.parse)`)
    t.same(env.schema, 5, 'the save has the new format')
  },

  /** All pages of the layer with arrow keys alone. */
  async ubpages(t) {
    await t.open()
    const L = free(ord('limbo.rest')).go(30)
    await t.load(L.G)
    const visit = async (path: string[], top: string, name: string) => {
      for (const k of path) await t.press(k)
      await t.until(`app.nav.top?.id === '${top}'`, name)
      await t.page.waitForTimeout(150)
      await clean(t, name)
      await t.shot(name)
    }
    await t.pause()
    await visit(['codex'], 'codex', 'codex')
    for (let i = 0; i < 4; i++) {
      await t.key('PageDown')
      await t.page.waitForTimeout(120)
      await clean(t, `part ${i} of the codex`)
      await t.shot(`codex-${i}`)
    }
    await visit(['arms'], 'arsenal', 'arsenal')
    const tabs = await t.ev<number>(`document.querySelectorAll('.screen:last-child .tabs [data-key], .screen:last-child [role=tab]').length`) // prettier-ignore
    t.ok(tabs >= 4, `the arsenal has ${tabs} parts`)
    for (let i = 0; i < tabs; i++) {
      await t.key('PageDown')
      await t.page.waitForTimeout(120)
      await clean(t, `part ${i} of the arsenal`)
    }
    await t.key('Escape')
    await t.until(`app.nav.top?.id === 'codex'`, 'the codex again')
    await t.key('Escape')
    await t.until(`app.nav.top?.id === 'pause'`, 'the pause page')
    await t.press('settings')
    await t.until(`app.nav.top?.id === 'settings'`, 'the settings')
    const there = () => t.ev<boolean>(`!!document.querySelector('[data-key="u-crisp"]')`)
    for (let i = 0; i < 9 && !(await there()); i++) await t.key('PageUp')
    if (await there()) {
      const was = await t.ev<boolean>(`app.settings.crisp`)
      await t.press('u-crisp')
      t.same(await t.ev(`app.settings.crisp`), !was, 'the character lock follows its key')
      t.same(await t.ev(`app.view.assets.crisp`), !was, 'the picture follows it')
      await t.press('u-crisp')
    } else t.ok(false, 'the page of this layer in the settings')
    await t.shot('settings')
  },

  /** A guardian loses its last strength to real presses: defeat scene, power, seal, journal. */
  async ubboss(t) {
    await t.open()
    const G = rich((g) => Object.assign(g.af!.ub!, { power: [], cast: -1 }))
    const L = free(ord('limbo.boss'), { G, weapon: 'scythe' })
    L.go(900, {}, 0, (r) => !!r.R.boss && r.R.boss.mode !== 'intro' && r.P.sup !== null)
    const b = L.R.boss!
    b.hp = 1
    Object.assign(L.P, { x: b.x - 2, face: 1 })
    await t.load(L.G)
    await t.shot('guardian')
    const end = Date.now() + 25000
    while (Date.now() < end && !(await t.ev<boolean>(`app.G.af.ub.power.includes(0)`))) {
      await t.ev(`(app.G.run.hp = app.G.run.hp > 0 ? 6 : 0)`)
      const dx = await t.ev<number>(`(app.G.run.boss?.x ?? 0) - app.G.run.p.x`)
      const k = dx > 0 ? 'KeyD' : 'KeyA'
      await t.page.keyboard.down(k)
      await t.page.waitForTimeout(Math.min(400, Math.abs(dx) * 60))
      await t.key('KeyJ')
      await t.page.keyboard.up(k)
      await t.page.waitForTimeout(80)
    }
    t.ok(await t.ev(`app.G.af.ub.power.includes(0)`), 'its power is won')
    t.ok(await t.ev(`app.G.profile.bossClears.includes('limbo')`), 'and the circle is cleared')
    await t.page.waitForTimeout(900)
    await t.shot('defeat')
  },

  /** The own modes from their pages: begun, put down, taken up again, and the story stays as it was. */
  async ubmodes(t) {
    await t.open()
    const G = rich((g) => Object.assign(g.af!.ub!, { clears: 1 }))
    await own(t, G)
    const main = await t.ev<string>(`JSON.stringify([app.main.profile, app.main.af.p, app.main.run])`)
    for (const id of ['survival', 'flight', 'forge', 'flawless', 'eclipse', 'letters']) {
      await t.ev(`app.nav.push(app.free.ui.mode('${id}'))`)
      await t.until(`app.nav.top?.id === 'mode'`, `the page of ${id}`)
      await clean(t, id)
      await t.press((await t.ev<boolean>(`!!document.querySelector('[data-key=start]')`)) ? 'start' : 'resume')
      await t.until(`app.where === '${id}' && app.G.run && app.view.ready(app.G)`, `${id} to begin`, 40000)
      await t.page.waitForTimeout(700)
      await t.shot(id)
      await t.hold(['KeyD'], `app.G.run.act > 60`, 'some steps')
      await t.ev(`app.after.suspend()`)
      await t.until(`app.phase === 'title' && app.where !== '${id}' && !app.busy`, 'the title', 20000)
    }
    t.same(await t.ev<string>(`JSON.stringify([app.main.profile, app.main.af.p, app.main.run])`), main, 'the story is untouched') // prettier-ignore
    t.ok(MODES.length >= 7, 'the list of modes')
  },

  /** Practice plays its own inputs back to the same end, gives the controls back and lists every blow. */
  async ubtape(t) {
    await t.open()
    await own(t, rich())
    await t.ev(`app.after.startDrill({ kind: 'training', id: 'training' })`)
    await t.until(`app.where === 'drill' && app.view.ready(app.G)`, 'the practice hall', 30000)
    await t.ev(`(() => {
      const say = app.hud.toast.bind(app.hud)
      app.hud.toast = (s, ...a) => { if (s.startsWith('Playback is over')) { window.ended = JSON.stringify(app.G.run); window.struck = JSON.stringify(app.after.blows) }; say(s, ...a) }
    })()`)
    // A run may carry the courier past the dummy, so every round walks back to it and turns towards it first.
    for (let round = 0; round < 4 && !(await t.ev<boolean>(`app.after.blows.length > 2`)); round++) {
      const foe = await t.ev<number>(`app.G.run.foes[0].x - app.G.run.p.x`)
      const way = foe > 0 ? 'KeyD' : 'KeyA'
      if (Math.abs(foe) > 1.6)
        await t.hold([way], `Math.abs(app.G.run.foes[0].x - app.G.run.p.x) < 1.6`, 'the way to a dummy')
      else await t.page.keyboard.press(way, { delay: 30 })
      for (let i = 0; i < 8; i++) {
        await t.page.keyboard.press('KeyJ', { delay: 40 })
        await t.page.waitForTimeout(170)
      }
    }
    await t.until(`app.after.blows.length > 2`, 'blows on the dummy')
    await t.pause('practice')
    const live = await t.ev<string>(`JSON.stringify(app.G.run)`)
    const blows = await t.ev<string>(`JSON.stringify(app.after.blows)`)
    await clean(t, 'practice')
    await t.shot('practice')
    await t.press('blows')
    await t.until(`app.nav.top?.id === 'blows'`, 'the damage list')
    await clean(t, 'blows')
    await t.shot('blows')
    await t.key('Escape')
    await t.press('playback')
    await t.until(`app.after.replaying && app.G.run.act > 60`, 'the playback')
    await t.shot('playback')
    await t.until(`window.ended`, 'the end of the playback', 30000)
    t.same(await t.ev<string>(`window.ended`), live, 'the playback ends exactly where the player stopped')
    // The world goes on at once, and a stroke that was under way may still land.
    t.same(await t.ev<string>(`window.struck`), blows, 'with the same blows')
    const at = await t.ev<number>(`app.G.run.p.x`)
    await t.hold([at > 0 ? 'KeyA' : 'KeyD'], `Math.abs(app.G.run.p.x - ${at}) > 2`, 'the controls to answer again')
    await t.pause('practice')
    await t.press('playback')
    await t.until(`app.after.replaying`, 'a second playback')
    await t.pause('practice')
    await t.press('mark')
    await t.until(`!app.after.replaying && !app.nav.open`, 'the playback to stop')
    t.ok(await t.ev(`app.recorded < 1`), 'and a new recording begins there')
  },

  /** Home: the way there from a Sanctuary, a chair that is moved, the fox, the mirror, and back to the same bell. */
  async ubhome(t) {
    await t.open()
    const G = rich()
    G.af!.ub!.home = { 7: [4, 0], 3: [-3, 0], 4: [0, 0] }
    const L = free(ord('limbo.rest'), { G }).go(30)
    const from = L.R.ord
    L.visit('ub.home').go(30)
    await t.load(L.G)
    await t.until(`app.view.ready(app.G)`, 'the room')
    await t.page.waitForTimeout(600)
    await t.shot('home')
    const list = spots(L.ctx())
    const fox = list.find((q) => q.kind === 'ub.item7')
    t.ok(fox, 'Kite is at home')
    const go = async (x: number) => {
      const px = await t.ev<number>(`app.G.run.p.x`)
      await t.hold([x > px ? 'KeyD' : 'KeyA'], `Math.abs(app.G.run.p.x - ${x}) < 1.6`, 'a walk through the room')
      // Short steps correct the end of a run on a slow machine.
      for (let i = 0; i < 12; i++) {
        await t.page.waitForTimeout(120)
        const dx = x - (await t.ev<number>(`app.G.run.p.x`))
        if (Math.abs(dx) < 0.8) break
        await t.page.keyboard.press(dx > 0 ? 'KeyD' : 'KeyA', { delay: 50 })
      }
    }
    if (fox) {
      await go(fox.x)
      const pets = await t.ev<number>(`app.G.af.ub.pet`)
      await t.tap('KeyE', `app.G.af.ub.pet > ${pets}`, 'a hand for the fox')
      await t.shot('fox')
    }
    await t.until(`!app.nav.open`, 'play')
    const door = list.find((q) => q.kind === 'ub.exit')
    if (door) {
      await go(door.x)
      await t.tap('KeyE', `app.G.run.ord === ${from}`, 'the way back')
    }
  },
}
