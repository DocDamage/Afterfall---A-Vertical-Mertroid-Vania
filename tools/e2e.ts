/**
 * Plays the real application in a real browser with real key presses, controller input and files.
 *   node tools/e2e.ts [lane ...] [--built | --url http://127.0.0.1:5189/] [--headed]
 * It starts its own server: development by default, the finished web build with --built. Lanes run at the same time, each with its own storage.
 * Long routes replay recorded input through the live loop at up to six times normal speed.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { digest } from '../src/content/hash.ts'
import { fullContent } from '../src/afterfall/registry.ts'
import { livingContent } from '../src/living/registry.ts'
import { unboundContent } from '../src/unbound/registry.ts'
import { abyssContent } from '../src/abyss/registry.ts'
import { contentOf, openTrace, play, type Trace } from '../src/input/trace.ts'
import { geoFor } from '../src/sim/kit.ts'
import type { GameState } from '../src/sim/types.ts'
import { ABYSS } from './e2e.abyss.ts'
import { AFTER } from './e2e.after.ts'
import { LIVING } from './e2e.living.ts'
import { UNBOUND } from './e2e.unbound.ts'
import { C, Lane, launch, role, trace, when } from './lane.ts'

const args = process.argv.slice(2)
const at = args.indexOf('--url')
const lanes = args.filter((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1))
const OUT = 'reports/e2e'
const run = `(({hint,...r})=>r)(app.G.run)`

const LANES: Record<string, (t: Lane) => Promise<void>> = {
  ...AFTER,
  ...LIVING,
  ...UNBOUND,
  ...ABYSS,
  /** Fresh slot, opening, movement, pause pages, remapping, focus loss, suspend, reload and resume. */
  async first(t) {
    await t.open()
    t.same(await t.focus(), 'begin', 'a new slot starts on Begin descent')
    await t.key('Enter')
    await t.until(`app.nav.top?.id === 'welcome'`, 'the question about the school')
    await t.press('bridge')
    await t.until(`app.phase === 'opening'`, 'the opening letter')
    await t.until(`app.canSkip()`, 'the skip prompt')
    await t.key('Enter')
    await t.until(`app.phase === 'playing' && !app.waited && app.G.run.tick > 20`, 'play on the bridge', 30000)
    const x = await t.ev<number>(`app.G.run.p.x`)
    await t.hold(['KeyD'], `app.G.run.p.x > ${x} + 1.5`, 'running right')
    await t.hold(['Space'], `app.G.run.p.sup === null`, 'a jump')
    await t.hold(['KeyA'], `app.G.run.p.face < 0`, 'turning left')
    // Pages opened from play return to play.
    for (const [k, id] of [
      ['KeyM', 'map'],
      ['KeyI', 'loadout'],
    ] as const) {
      const bind = await t.ev<string>(`app.settings.game.${id}[0]`)
      await t.key(bind || k)
      await t.until(`app.nav.top?.id === '${id}'`, id)
      const tick = await t.ev<number>(`app.G.run.tick`)
      await t.page.waitForTimeout(200)
      t.same(await t.ev(`app.G.run.tick`), tick, `time stands still behind the ${id}`)
      await t.key('Escape')
      await t.until(`!app.nav.open`, `play after the ${id}`)
    }
    await t.pause()
    await t.press('journal')
    await t.until(`app.nav.top?.id === 'journal'`, 'the journal')
    await t.key('PageDown')
    await t.key('Escape')
    // Remap dash to V, keep it, and use it.
    await t.press('controls')
    await t.until(`app.nav.top?.id === 'settings'`, 'settings')
    await t.shot('controls')
    const keys = await t.ev<string[]>(
      `[...document.querySelectorAll('.s-settings [data-key]')].map(e => e.dataset.key)`,
    )
    const dash = keys.find((k) => /dash/.test(k) && /0$/.test(k))
    if (t.ok(dash, `a dash control exists among ${keys.join(' ')}`)) {
      await t.press(dash!)
      await t.key('KeyV')
      // The key already belongs to the skill of the expansion. Nothing changes until the player decides.
      await t.until(`app.nav.top?.id === 'clash'`, 'the question about a used key')
      await t.press('swap')
      await t.until(`app.nav.top?.id === 'settings'`, 'settings after the choice')
      await t.press('save')
      await t.until(`app.settings.game.dash[0] === 'KeyV'`, 'the new dash key')
      await t.until(`!app.busy`, 'the save')
    }
    for (let i = 0; i < 3 && (await t.ev(`app.nav.open`)); i++) await t.key('Escape')
    await t.until(`!app.nav.open`, 'play')
    await t.page.waitForTimeout(150)
    await t.tap('KeyV', `app.G.run.p.dash > 0 || app.G.run.p.dashCd > 0`, 'a dash on the new key', 3000)
    // Losing focus pauses and releases every key.
    await t.page.keyboard.down('KeyD')
    await t.ev(`dispatchEvent(new Event('blur'))`)
    await t.until(`app.nav.top?.id === 'pause'`, 'pause after losing focus')
    await t.page.keyboard.up('KeyD')
    await t.key('Enter')
    await t.until(`!app.nav.open`, 'play')
    await t.until(`app.G.run.p.vx === 0`, 'the courier to stop, with nothing held after focus returns', 3000)
    // The session recording reproduces the exact state outside the browser.
    await t.pause()
    const rec = await t.ev<{ tr: Trace; d: GameState }>(`({tr: app.trace(), d: app.G})`)
    const again = play(
      contentOf(
        { plain: C, full: fullContent(), living: livingContent(), unbound: unboundContent(), abyss: abyssContent() },
        rec.tr,
      ),
      rec.tr,
    )
    t.same(digest(again.run), digest(rec.d.run), 'the session recording replays to the same descent')
    t.ok(rec.tr.ticks > 100, `the recording holds ${rec.tr.ticks} ticks`)
    // Suspend, restart and continue.
    await t.press('suspend')
    await t.until(`app.phase === 'title'`, 'the title')
    const kept = await t.ev(`${run}`)
    await t.open()
    t.same(await t.focus(), 'resume', 'Resume is offered first')
    t.same(await t.ev(`${run}`), kept, 'the descent after a restart')
    t.same(await t.ev(`app.settings.game.dash[0]`), 'KeyV', 'the remapped key after a restart')
    await t.key('Enter')
    await t.until(`app.nav.top?.id === 'pause'`, 'pause on return')
    await t.key('Enter')
    await t.until(`!app.nav.open && app.G.run.tick > ${(kept as { tick: number }).tick}`, 'play to go on')
    // Leaving the bridge the real way.
    const depth = await t.ev<number>(`app.G.run.p.y`)
    await t.hold(['KeyD'], `app.G.run.p.y < ${depth} - 6`, 'a fall from the bridge', 12000)
    await t.shot('fall')
  },

  /** Bell, death rules, summary, Echo and retry. */
  async death(t) {
    await t.open()
    const G = when(
      'limbo',
      (G) =>
        G.run!.p.sup !== null &&
        !G.run!.ask &&
        geoFor(C, G.run!, G.run!.ord)!.props.some(
          (p) => p.kind === 'bell' && Math.abs(p.x - G.run!.p.x) < 8 && Math.abs(p.y - G.run!.p.y) < 2,
        ),
    )
    const bellX = geoFor(C, G.run!, G.run!.ord)!.props.find((p) => p.kind === 'bell')!.x
    G.run!.pouch = 101
    await t.load(G)
    await t.hold(
      [(await t.ev<number>(`app.G.run.p.x`)) > bellX ? 'KeyA' : 'KeyD'],
      `/bell/i.test(document.querySelector('#hud').innerText)`,
      'the bell prompt',
    )
    await t.shot('bell')
    await t.tap('KeyE', `app.nav.top?.id === 'bell'`, 'the bell page')
    await t.press('ring')
    await t.until(`!app.nav.open && !app.busy`, 'the bell to ring')
    t.same(
      await t.ev(`[app.G.run.pouch, app.G.profile.secured]`),
      [36, 65],
      '101 shards split into carried and secured',
    )
    // A second visit cannot charge again.
    await t.tap('KeyE', `app.nav.top?.id === 'map'`, 'the map at a rung bell')
    await t.key('Escape')
    await t.until(`!app.nav.open`, 'play')
    // Stand before a guardian with one health.
    const B = when('limbo', (G) => role(G) === 'boss' && !!G.run!.boss && G.run!.boss.t > 20)
    B.run!.hp = 1
    B.run!.pouch = 80
    B.profile.secured = 65
    B.profile.tethers = ['surface', 'limbo']
    await t.load(B)
    await t.until(`app.phase === 'dying'`, 'the last hit', 30000)
    await t.ev(`app.stall = -1e9`)
    // Closing the game now must not lose or repeat the ledger.
    await t.until(`!app.busy`, 'the death to be stored')
    const over = () => t.ev<string>(`app.store.exportSlot(app.slot).then((s) => JSON.parse(s).payload?.run?.over ?? '', () => '')`) // prettier-ignore
    for (let i = 0; i < 100 && !(await over()); i++) await t.page.waitForTimeout(50)
    await t.again()
    await t.key('Enter')
    await t.until(`app.phase === 'ledger' && app.nav.top?.id === 'summary'`, 'the summary', 20000)
    await t.shot('summary')
    const s = await t.ev<{ secured: number; echo: { pouch: number } | null }>(
      `({secured: app.G.profile.secured, echo: app.G.profile.echo})`,
    )
    t.same(s.secured + (s.echo?.pouch ?? 0), 145, 'every shard is either secured or in the Echo')
    t.ok((s.echo?.pouch ?? 0) > 0, 'an Echo keeps the lost shards')
    await t.open()
    t.same(
      await t.ev(`[app.G.profile.secured, app.G.profile.echo?.pouch, app.G.run]`),
      [s.secured, s.echo?.pouch, null],
      'the ledger after a restart',
    )
    // Reach the Echo again through Prepare.
    await t.press('begin')
    await t.until(`app.nav.top?.id === 'prepare'`, 'Prepare')
    await t.shot('prepare')
    await t.press('start')
    await t.until(`app.phase === 'playing' && app.G.run.tick > 5`, 'a new descent', 30000)
    t.ok(await t.ev(`app.G.run.startOrd === 1 && app.G.run.ord === 100000`), 'the descent starts at the Limbo tether')
  },

  /** Limbo from its tether to the next circle, with every Sanctuary counter used by keyboard. */
  async limbo(t) {
    t.before = true
    await t.open()
    const tr = trace('limbo')
    await t.load(openTrace(C, tr), false)
    await t.auto('limbo')
    await t.until(
      // Stopped in the same moment, or a busy machine plays on into the next circle.
      `C = app.C, app.G.run && app.C.rooms[app.G.run.rooms[app.G.run.ord].tid].role === 'sanctuary' && (stopAuto(), true)`,
      'the Sanctuary',
      60000,
    )
    t.ok(await t.ev(`app.G.profile.bossClears.includes('limbo')`), 'the Bellwarden is recorded as defeated')
    await t.until(`app.G.run.p.sup !== null && !app.busy`, 'solid ground')
    await t.ev(`app.G.profile.secured = 900; app.G.run.pouch = 300`)
    await t.shot('sanctuary')
    const visit = async (word: string, id: string) => {
      const prompt = `new RegExp(${JSON.stringify(word)}, 'i').test(document.querySelector('#hud .line')?.innerText ?? '')`
      const G = await t.ev<GameState>(`app.G`)
      const goal = geoFor(C, G.run!, G.run!.ord)!.props.find((p) => p.kind === id)!.x
      const right = goal > G.run!.p.x
      await t.hold(
        [right ? 'KeyD' : 'KeyA'],
        `app.G.run.p.x ${right ? '>' : '<'} ${goal} ${right ? '- 0.7' : '+ 0.7'}`,
        `walking to the ${id}`,
      )
      // On a busy computer the key comes up late and the courier runs past. A player then takes a step back.
      for (let i = 0; i < 3; i++) {
        await t.page.waitForTimeout(400)
        const off = goal - (await t.ev<number>(`app.G.run.p.x`))
        if (Math.abs(off) < 1) break
        await t.hold(
          [off > 0 ? 'KeyD' : 'KeyA'],
          `(app.G.run.p.x - ${goal}) * ${Math.sign(off)} > -0.7`,
          `a step back to the ${id}`,
        )
      }
      await t.until(prompt, `the ${id} prompt`, 3000)
      await t.tap('KeyE', `app.nav.top?.id === '${id}'`, `the ${id} page`, 4000)
    }
    await visit('broker', 'broker')
    const rows = await t.ev<string[]>(`[...document.querySelectorAll('.s-broker [data-key]')].map(e => e.dataset.key)`)
    const before = await t.ev<number>(`app.G.profile.secured`)
    await t.press(rows[0]!)
    await t.until(`app.G.profile.secured < ${before} && !app.busy`, 'an upgrade')
    t.same(await t.ev(`app.G.profile.ranks.filter(Boolean).length`), 1, 'one rank was bought')
    await t.key('PageDown')
    await t.shot('blessings')
    const bl = (
      await t.ev<string[]>(
        `[...document.querySelectorAll('.s-broker [data-key]:not([aria-disabled])')].map(e => e.dataset.key)`,
      )
    ).filter((k) => !/back/.test(k))
    if (t.ok(bl.length, 'a blessing is offered')) {
      const pouch = await t.ev<number>(`app.G.run.pouch`)
      await t.press(bl[0]!)
      await t.until(`app.G.run.pouch < ${pouch} && app.G.run.blessings.length > 0 && !app.busy`, 'a blessing')
    }
    await t.key('Escape')
    await t.until(`!app.nav.open`, 'play')
    await visit('forge', 'forge')
    const w = (
      await t.ev<string[]>(`[...document.querySelectorAll('.s-forge [data-key]')].map(e => e.dataset.key)`)
    )[1]!
    await t.press(w)
    await t.until(`app.G.run.weapon !== 'ashen' && app.G.run.weapon !== 'scythe' && !app.busy`, 'a second weapon')
    await t.key('Escape')
    await t.until(`!app.nav.open`, 'play')
    await t.page.waitForTimeout(700)
    await t.shot('armed')
    const spent = await t.ev(`[app.G.profile.secured, app.G.profile.weapons, app.G.run.weapon]`)
    await t.again()
    t.same(
      await t.ev(`[app.G.profile.secured, app.G.profile.weapons, app.G.run.weapon]`),
      spent,
      'purchases after a restart',
    )
    await t.key('Enter')
    await t.until(`app.view.ready(app.G)`, 'the Sanctuary artwork', 30000)
    await t.key('Enter')
    // The purchase was the last durable moment, so its page is where the descent continues.
    await t.until(`app.nav.top?.id === 'forge'`, 'the forge page after a restart')
    await t.key('Escape')
    await t.until(`!app.nav.open`, 'play')
    // Down to Lust through the real exit.
    const near = `/descend|continue|leave|below/i.test(document.querySelector('#hud').innerText)`
    await t.hold(['KeyD'], `app.G.run.ord >= 6 || app.G.run.ask === 'exit' || ${near}`, 'the way down')
    // On a slow machine the courier can run past the seed before the key is released.
    for (let i = 0; i < 4 && !(await t.ev(near)); i++)
      await t.hold([i % 2 ? 'KeyD' : 'KeyA'], near, 'the way down again')
    if ((await t.ev(`app.G.run.ord`)) < 6)
      await t.tap('KeyE', `app.G.run.ord >= 6 && app.phase === 'playing' && !app.busy`, 'Lust', 20000)
    await t.until(`app.view.ready(app.G) && app.G.run.tick > 0`, 'the next circle')
    await t.page.waitForTimeout(700)
    await t.shot('lust')
  },

  /** The last guardian, the ending, credits, the seed and the first Quantum floor. */
  async nadir(t) {
    t.before = true
    await t.open()
    await t.load(openTrace(C, trace('nadir')), false)
    await t.auto('nadir')
    await t.until(`app.phase === 'ending'`, 'the ending', 90000)
    await t.ev(`stopAuto()`)
    t.ok(await t.ev(`app.G.profile.clears === 1 && app.G.profile.quantum`), 'the clear is stored and Quantum is open')
    await t.page.waitForTimeout(400)
    await t.key('Enter')
    t.same(await t.ev(`app.phase + app.nav.open`), 'endingfalse', 'the silent beat cannot be skipped the first time')
    await t.until(`app.seq > 420`, 'the ending to play')
    await t.shot('ending')
    await t.key('Enter')
    await t.until(`app.nav.top?.id === 'victory'`, 'the victory page')
    await t.shot('victory')
    await t.press('credits')
    await t.until(`app.nav.top?.id === 'credits'`, 'the credits')
    await t.key('Escape')
    await t.until(`app.nav.top?.id === 'victory'`, 'the victory page again')
    // Closing here keeps the clear and offers the same page again.
    await t.again()
    t.same(await t.ev(`app.G.profile.clears`), 1, 'clears after a restart')
    await t.key('Enter')
    await t.until(`app.phase === 'ending'`, 'the ending again', 20000)
    await t.key('Enter')
    await t.until(`app.canSkip()`, 'the skip prompt')
    await t.key('Enter')
    await t.until(`app.nav.top?.id === 'victory'`, 'the victory page')
    t.same(await t.ev(`app.G.profile.clears`), 1, 'the clear is not counted twice')
    await t.press('seed')
    await t.until(`app.phase === 'transfer'`, 'the seed')
    await t.until(
      `app.phase === 'playing' && app.G.run.mode === 'quantum' && app.G.run.tick > 0 && app.view.ready(app.G)`,
      'the first Quantum floor',
      30000,
    )
    await t.page.waitForTimeout(600)
    await t.shot('quantum')
    await t.pause()
    await t.press('retire')
    await t.until(`app.nav.top?.id === 'confirm'`, 'the warning')
    t.same(await t.focus(), 'no', 'the safe answer has focus')
    await t.press('yes')
    await t.until(`app.nav.top?.id === 'summary'`, 'the summary')
    await t.press('title')
    await t.until(`app.phase === 'title'`, 'the title')
    t.ok(
      (await t.ev<string[]>(`[...document.querySelectorAll('[data-key]')].map(e => e.dataset.key)`)).includes(
        'quantum',
      ),
      'the title offers Quantum',
    )
  },

  /** The optional duel and its reward pages. */
  async reaper(t) {
    t.before = true
    await t.open()
    await t.load(openTrace(C, trace('reaper')), false)
    await t.auto('reaper')
    await t.until(`app.nav.has('boon') || app.G.run?.ord === 46 || left() === 0`, 'the Reaper to yield', 90000)
    await t.until(`left() === 0`, 'the end of the recording', 60000)
    t.ok(
      await t.ev(`app.G.profile.bossClears.includes('reaper') || app.G.profile.titles.length > 0`),
      'the duel is recorded',
    )
    t.ok(await t.ev(`app.G.run.reaper !== 0`), 'the gate is spent')
  },

  /** One full Quantum loop and its draft. */
  async quantum(t) {
    t.before = true
    await t.open()
    const tr = trace('quantum-tidal-32')
    await t.load(openTrace(C, tr), false)
    await t.auto('quantum-tidal-32')
    await t.until(`left() === 0`, 'the end of the loop', 100000)
    await t.ev(`stopAuto()`)
    await t.until(`!app.busy`, 'the last save')
    const end = play(C, tr)
    const got = await t.ev<GameState>(`app.G`)
    t.same(
      [got.run!.ord, got.run!.loops ?? null, got.profile.bestFloor],
      [end.run!.ord, end.run!.loops ?? null, end.profile.bestFloor],
      'floor, loop and record',
    )
    await t.shot('next')
  },

  /** Export, import, damaged files and reset, one slot never touching another. */
  async slots(t) {
    await t.open()
    const G = when('limbo', (G) => G.run!.act > 300)
    G.profile.secured = 77
    await t.load(G, false)
    await t.press('suspend')
    await t.until(`app.phase === 'title'`, 'the title')
    await t.press('slots')
    const [dl] = await Promise.all([t.page.waitForEvent('download'), t.press('out1')])
    const file = `${OUT}/slot.json`
    await dl.saveAs(file)
    t.ok(readFileSync(file, 'utf8').includes('"checksum"'), 'the export carries a checksum')
    const pick = async (key: string, path: string) => {
      const [fc] = await Promise.all([t.page.waitForEvent('filechooser'), t.press(key)])
      await fc.setFiles(path)
    }
    await pick('in2', file)
    await t.until(`app.nav.top?.id === 'confirm'`, 'the import preview')
    await t.shot('preview')
    await t.press('yes')
    await t.until(`app.slots[2]?.status === 'ok'`, 'slot 2')
    t.same(
      await t.ev(`[app.slots[2].env.payload.profile.secured, app.slots[1].env.payload.profile.secured, app.slot]`),
      [77, 77, 1],
      'the copy',
    )
    const bad = `${OUT}/bad.json`
    writeFileSync(bad, readFileSync(file, 'utf8').replace(/"secured":77/, '"secured":99999'))
    await pick('in3', bad)
    await t.until(`app.nav.top?.id === 'note'`, 'the refusal of an edited file')
    t.ok(await t.ev(`app.slots[3].status === 'empty'`), 'an edited file changes nothing')
    await t.key('Enter')
    writeFileSync(bad, '{ not json')
    await pick('in3', bad)
    await t.until(`app.nav.top?.id === 'note'`, 'the refusal of a broken file')
    await t.key('Enter')
    await t.press('reset1')
    await t.until(`app.nav.top?.id === 'confirm'`, 'the erase warning')
    t.same(await t.focus(), 'no', 'the safe answer has focus')
    await t.press('yes')
    await t.until(
      `app.slots[1].status !== 'ok' || app.slots[1].env.payload.profile.secured === 0`,
      'slot 1 to be erased',
    )
    t.same(await t.ev(`app.slots[2].env.payload.profile.secured`), 77, 'slot 2 after erasing slot 1')
    // A damaged main copy falls back to the previous commit after a restart.
    await t.press('slot2')
    await t.until(`app.slot === 2`, 'slot 2')
    await t.ev(
      `(async () => { app.G.profile.secured = 88; await app.commit(); app.G.profile.secured = 99; await app.commit() })()`,
    )
    await t.ev(
      `(async () => { const b = app.store.backend; const c = await b.read(2); await b.tx('readwrite', async (s) => { s.put(c.primary.slice(0, -40), '2.primary') }) })()`,
    )
    await t.open()
    t.same(
      await t.ev(`[app.slots[2].status, app.slots[2].env?.payload.profile.secured]`),
      ['ok', 88],
      'the backup after the main copy was damaged',
    )
    t.same(await t.screen(), 'note', 'the recovery is explained')
    await t.shot('damaged')
  },

  /** No storage, refused writes, missing artwork and a lost graphics device. */
  async faults(t) {
    t.expected = /quota|disk|Failed to load|art\/|ERR_FAILED|WebGL|context/i
    await t.page.goto(`${t.url}?test&storage=off`)
    await t.until(`window.app?.nav.top?.id === 'noStorage'`, 'the storage warning', 45000)
    await t.press('play')
    await t.until(`app.phase === 'title'`, 'the title without storage', 30000)
    t.ok(await t.ev(`/not being saved/i.test(document.body.innerText)`), 'the volatile session is labelled')
    await t.open()
    const G = when('limbo', (G) => G.run!.p.sup !== null && G.run!.act > 200)
    await t.load(G)
    const good = await t.ev<number>(`app.store.stamp(1)?.commit ?? 0`)
    await t.ev(
      `app._w = app.store.backend.write; app.store.backend.write = async () => { throw new Error('The disk is full.') }`,
    )
    await t.ev(`app.commit()`)
    await t.until(`app.nav.top?.id === 'saveError'`, 'the save failure page')
    const tick = await t.ev<number>(`app.G.run.tick`)
    await t.page.waitForTimeout(250)
    t.same(await t.ev(`app.G.run.tick`), tick, 'play waits while a save fails')
    await t.shot('save')
    await t.ev(`app.store.backend.write = app._w`)
    await t.press('retry')
    await t.until(`app.nav.top?.id !== 'saveError' && (app.store.stamp(1)?.commit ?? 0) > ${good}`, 'the retry')
    for (let i = 0; i < 2 && (await t.ev(`app.nav.open`)); i++) await t.key('Escape')
    // Lost graphics device.
    await t.ev(`app._x = app.view.gl.getContext().getExtension('WEBGL_lose_context'); app._x.loseContext()`)
    await t.until(`app.nav.top?.id === 'pause'`, 'pause when the picture is lost')
    await t.ev(`app._x.restoreContext()`)
    await t.page.waitForTimeout(500)
    await t.key('Escape')
    await t.until(
      `!app.nav.open && app.view.ready(app.G) && app.G.run.tick > ${tick}`,
      'play after the picture returns',
      30000,
    )
    await t.page.waitForTimeout(400)
    await t.shot('restored')
    // Artwork for the next circle cannot be read.
    await t.page.route('**/art/lust/**', (r) => r.abort())
    const L = openTrace(C, trace('lust'))
    await t.page.evaluate((G) => {
      const app = (window as any).app
      app.G = G
      app.resume()
      app.nav.reset()
    }, L)
    await t.until(`app.nav.top?.id === 'artError'`, 'the artwork failure page', 30000)
    await t.page.unroute('**/art/lust/**')
    await t.press('retry')
    await t.until(`!app.nav.has('artError') && app.view.ready(app.G)`, 'the artwork after a retry', 30000)
  },

  /** The whole menu tree and basic play with a controller. */
  async pad(t) {
    await t.page.addInitScript(() => {
      const b = Array.from({ length: 16 }, () => ({ pressed: false, value: 0, touched: false }))
      const p = {
        id: 'Test pad',
        index: 0,
        connected: true,
        mapping: 'standard',
        axes: [0, 0, 0, 0],
        buttons: b,
        timestamp: 0,
      }
      const w = window as any
      w.pad = p
      w.padOn = true
      navigator.getGamepads = () => (w.padOn ? [p] : []) as any
    })
    await t.open()
    const frames = `new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))`
    const tap = async (i: number) => {
      await t.ev(`(pad.buttons[${i}].pressed = true, pad.buttons[${i}].value = 1)`)
      await t.ev(frames)
      await t.ev(`(pad.buttons[${i}].pressed = false, pad.buttons[${i}].value = 0)`)
      await t.ev(frames)
    }
    const [A, B, X, LB, RB, START, UP, DOWN] = [0, 1, 2, 4, 5, 9, 12, 13] as const
    const go = async (key: string) => {
      for (const d of [DOWN, UP]) for (let i = 0; i < 14 && (await t.focus()) !== key; i++) await tap(d)
      t.same(await t.focus(), key, 'the controller reaches')
    }
    await go('settings')
    await tap(A)
    await t.until(`app.nav.top?.id === 'settings'`, 'settings')
    const seen = new Set<string>()
    for (let i = 0; i < 6; i++) {
      seen.add(
        await t.ev(
          `document.querySelector('.s-settings [aria-selected=true], .s-settings .tab.on, .s-settings .tabs .on')?.textContent ?? ''`,
        ),
      )
      await tap(RB)
    }
    t.same(seen.size, 6, 'six settings pages by shoulder button')
    await tap(LB)
    await tap(B)
    await t.until(`app.nav.top?.id === 'title'`, 'the title')
    await go('begin')
    await tap(A)
    // A new save is asked about the school first.
    await t.until(`app.nav.top?.id === 'welcome'`, 'the question about the school')
    await go('bridge')
    await tap(A)
    await t.until(`app.phase === 'opening' && app.canSkip()`, 'the opening')
    await tap(A)
    await t.until(`app.phase === 'playing' && !app.waited && app.G.run.tick > 10`, 'play', 30000)
    const x = await t.ev<number>(`app.G.run.p.x`)
    await t.ev(`pad.axes[0] = 1`)
    await t.until(`app.G.run.p.x > ${x} + 1`, 'running with the stick')
    await t.ev(`pad.axes[0] = 0`)
    // A gap pauses play by design and drops the press that falls into it. Only then may the press be repeated.
    const press = async (i: number, js: string, what: string) => {
      for (let n = 0; n < 4; n++) {
        await t.until(`!app.nav.open`, `play before ${what}`)
        const seen = await t.ev<number>(`app.stalls`)
        await t.ev(`(pad.buttons[${i}].pressed = true, pad.buttons[${i}].value = 1)`)
        await t.until(`(window.hit = !!(${js})) || app.stalls > ${seen}`, what)
        await t.ev(`(pad.buttons[${i}].pressed = false, pad.buttons[${i}].value = 0)`)
        await t.ev(frames)
        if (await t.ev<boolean>(`window.hit`)) return
      }
      t.ok(false, what)
    }
    await press(A, `app.G.run.p.sup === null`, 'a jump')
    await t.until(`app.G.run.p.sup !== null`, 'the ground after the jump')
    await press(X, `app.G.run.p.atk`, 'a slash')
    t.same(await t.ev(`app.sampler.device`), 'pad', 'prompts follow the controller')
    await t.shot('play')
    await tap(START)
    await t.until(`app.nav.top?.id === 'pause'`, 'pause')
    await tap(B)
    await t.until(`!app.nav.open`, 'play')
    await t.ev(
      `pad.axes[0] = 1; padOn = false; dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: pad }))`,
    )
    await t.until(`app.nav.top?.id === 'pause'`, 'pause after the controller is unplugged')
  },

  /** Every page at every text size: nothing cut off sideways, and every control reachable with the arrow keys. */
  async pages(t) {
    await t.open()
    const G = when('limbo', (G) => role(G) === 'sanctuary' && G.run!.p.sup !== null)
    Object.assign(G.profile, {
      secured: 900,
      relics: [1, 2, 3, 4, 7, 11],
      tainted: true,
      tethers: ['surface', 'limbo', 'lust'],
      quantum: true,
    })
    G.run!.pouch = 260
    await t.load(G, false)
    await t.ev(
      `app.busy = 1; app.summary = {runId:'x',how:'dead',mode:'campaign',seed:1,depth:412,place:'Lust · Palace of the Crosswind',ticks:91000,kills:14,peak:2.61,secured:120,lost:91,recovery:'Lust · Palace of the Crosswind',retry:{mode:'campaign',start:6}}`,
    )
    const calls = [
      'title()',
      'slots()',
      ...[0, 1, 2, 3, 4, 5].map((i) => `settings(${i})`),
      'pause()',
      'loadout(()=>{})',
      'map(()=>{})',
      'journal(0)',
      'journal(1)',
      'journal(2)',
      'bell()',
      'broker()',
      'forge()',
      'gate()',
      "prepare('campaign')",
      "prepare('quantum')",
      'draft()',
      'boon()',
      'phaseChoice()',
      'summary(app.summary)',
      'victory()',
      "saveError('The disk is full.')",
      'noStorage()',
      "artError('art/lust/sky.webp')",
      "fault('x')",
    ]
    const V = when('violence', (G) => geoFor(C, G.run!, G.run!.ord)!.props.some((p) => p.kind === 'altar'))
    const altar = geoFor(C, V.run!, V.run!.ord)!.props.find((p) => p.kind === 'altar')!
    V.run!.askAt = `${V.run!.ord}:${altar.i}`
    for (const [text, contrast] of [
      [100, false],
      [125, true],
      [150, false],
    ] as const) {
      await t.ev(`app.apply({...app.settings, text: ${text}, contrast: ${contrast}})`)
      for (const c of [...calls, 'altar()']) {
        await t.page.evaluate((G) => ((window as any).app.G = G), c === 'altar()' ? V : G)
        const r = await t.ev<{ cut: string[]; lost: string[] } | null>(`(async () => {
          app.G.run.offer = ${c.startsWith('boon') ? `[{kind:'relic',id:3,taint:true},{kind:'relic',id:7,taint:false}]` : `[{kind:'effect',id:2},{kind:'relic',id:3},{kind:'relic',id:7}]`}
          app.nav.reset(app.screens.${c})
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
          const root = document.querySelector('#menu .screen:last-child')
          const f = document.querySelector('#frame').getBoundingClientRect()
          const cut = []
          for (const e of root.querySelectorAll('*')) {
            if (!e.offsetParent || e.closest('.roll')) continue
            const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
            const b = e.getBoundingClientRect()
            if (own && (b.left < f.left - 1 || b.right > f.right + 1)) cut.push('off screen: ' + e.textContent.slice(0, 40))
            if (own && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') cut.push('cut: ' + e.textContent.slice(0, 40))
            if (e.matches('.btn') && e.scrollHeight > e.clientHeight + 3) cut.push('tall: ' + e.textContent.slice(0, 40))
          }
          const all = [...root.querySelectorAll('[data-key]')].filter(e => e.offsetParent)
          const got = new Set([document.activeElement?.dataset.key])
          const open = [document.activeElement?.dataset.key]
          const slide = e => e?.dataset.adjust !== undefined
          const tab = app.nav.top.tab; app.nav.top.tab = undefined
          const sound = app.nav.sound; app.nav.sound = () => {}
          while (open.length) {
            const k = open.pop()
            for (const d of ['up', 'down', 'left', 'right']) {
              const e = all.find(x => x.dataset.key === k); if (!e) continue
              e.focus({preventScroll: true}); e.scrollIntoView({block: 'nearest'})
              if (slide(e) && (d === 'left' || d === 'right')) continue
              app.nav.move(d)
              const n = document.activeElement?.dataset.key
              if (n && !got.has(n)) { got.add(n); open.push(n) }
            }
          }
          app.nav.top.tab = tab; app.nav.sound = sound
          return { cut: [...new Set(cut)], lost: all.map(e => e.dataset.key).filter(k => !got.has(k)) }
        })()`)
        t.same(r?.cut, [], `${c} at ${text}%: text fits`)
        t.same(r?.lost, [], `${c} at ${text}%: controls reachable`)
      }
    }
  },

  /** Room packs: a broken file is explained, a good one is tested, switched on, used, and switched off again. */
  async packs(t) {
    await t.open()
    const page = async () => {
      await t.press('settings')
      for (
        let i = 0;
        i < 8 && !(await t.ev<boolean>(`!!document.querySelector('#menu .screen:last-child [data-key=pack-add]')`));
        i++
      )
        await t.key('PageDown')
      t.ok(await t.ev(`!!document.querySelector('[data-key=pack-add]')`), 'the pack page is on the Settings tabs')
    }
    const said = () =>
      t.ev<string>(`document.querySelector('#menu .screen:last-child [role=status]')?.textContent ?? ''`)
    const bring = async (file: string) => {
      const [chooser] = await Promise.all([t.page.waitForEvent('filechooser'), t.press('pack-add')])
      await chooser.setFiles(`tools/fixtures/packs/${file}.json`)
    }
    await page()
    await bring('bad-shaft')
    await t.until(
      `document.querySelector('[role=status]')?.textContent.includes('outside the shaft')`,
      'the reason for a refusal',
    )
    t.ok((await said()).includes('platforms[0]'), 'the refusal names the place in the file')
    await bring('side-streets')
    await t.until(
      `document.querySelector('[role=status]')?.textContent.includes('is installed')`,
      'the test descent',
      60000,
    )
    await t.press('pack-side-streets')
    await t.shot('on')
    await t.press('save')
    await t.until(`!app.busy && app.nav.top.id === 'title'`, 'the settings to be stored')
    await t.page.reload()
    await t.until(`window.app && app.phase === 'title' && app.nav.open`, 'the title', 45000)
    t.same(await t.ev(`app.settings.packs`), ['side-streets'], 'the choice survives a restart')
    // A descent through the pack room, then the pack is switched off while its room is open and again further down.
    await t.page.evaluate(() => {
      const app = (window as any).app
      app.G.profile.tethers = ['surface', 'lust']
      // On the older route the room of the pack is the first one. In the shaft it lies behind a chapel.
      app.G.af.ab.on = false
    })
    await t.ev(`app.begin({ mode: 'campaign', start: 6 })`)
    await t.until(`app.phase === 'playing' && !app.nav.open && !app.busy`, 'the descent', 30000)
    t.same(await t.ev(`app.G.run.rooms[6].tid`), 'side-streets/lust.lesson', 'the first room comes from the pack')
    await t.pause()
    await page()
    await t.press('pack-side-streets')
    await t.press('yes')
    await t.until(
      `document.querySelector('#menu .screen:last-child [role=status]')?.textContent.includes('belongs to that pack')`,
      'the refusal',
    )
    t.same(await t.ev(`app.settings.packs`), ['side-streets'], 'the open room keeps its pack')
  },

  /** Sound starts on the first key, follows the volume controls and is actually audible. */
  async sound(t) {
    await t.listen()
    await t.open()
    await t.key('ArrowDown')
    await t.until(`app.audio.audio?.context.state === 'running'`, 'the audio device', 20000)
    // The title has a score of its own since the Living World.
    await t.until(`app.audio.living?.now === 'title' || app.audio.ost?.now`, 'the title music', 30000)
    let loud = 0
    for (let i = 0; i < 8 && loud <= 0.005; i++) loud = await t.ev<number>(`level(1000)`)
    t.ok(loud > 0.005, 'the title is audible')
    await t.ev(`app.apply({...app.settings, mute: true})`)
    await t.page.waitForTimeout(500)
    t.ok((await t.ev<number>(`level(500)`)) < 0.002, 'mute is silent')
    await t.ev(`app.apply({...app.settings, mute: false})`)
    await t.load(when('limbo', (G) => role(G) === 'boss' && !!G.run!.boss && G.run!.boss.mode === 'tell'))
    await t.until(
      `app.audio.audio.status().world === 'limbo' && app.audio.audio.status().mode === 'boss'`,
      'the guardian theme',
      30000,
    )
    const top = await t.ev<number>(`level(2500)`)
    t.ok(top > 0.02 && top <= 1.0, `combat peaks at ${top.toFixed(3)} without clipping`)
    t.ok(await t.ev(`document.querySelector('#hud').innerText.length > 0`), 'the HUD is present')
  },
}

// Runner

const { browser, close, url } = await launch(
  args.includes('--built') ? 'built' : at >= 0 ? args[at + 1]! : '',
  args.includes('--headed'),
)
const queue = Object.keys(LANES).filter((n) => !lanes.length || lanes.includes(n))
let bad = 0
let total = 0
const t0 = Date.now()
const work = async () => {
  for (let n = queue.shift(); n; n = queue.shift()) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true })
    const t = new Lane(n, await ctx.newPage(), ctx, url)
    const start = Date.now()
    try {
      await LANES[n]!(t)
    } catch (e) {
      t.failures.push(e instanceof Error ? e.message.split('\n')[0]! : String(e))
      await t.shot('failure').catch(() => {})
      t.failures.push(
        `  state: ${await t.ev(`JSON.stringify({phase: app.phase, screen: app.nav.top?.id, busy: app.busy, ord: app.G.run?.ord, tick: app.G.run?.tick, x: app.G.run?.p.x, hud: document.querySelector('#hud').innerText.slice(0, 200)})`).catch(() => 'page gone')}`,
      )
    }
    const [stalls, worst] = await t.ev<[number, number]>(`[app.stalls, Math.round(app.worst)]`).catch(() => [0, 0])
    if (t.problems.length)
      t.failures.push(...[...new Set(t.problems)].slice(0, 5).map((p) => `page reported: ${p.slice(0, 300)}`))
    total += t.checks
    if (t.failures.length) bad++
    console.log(
      `${t.failures.length ? 'FAIL' : 'ok  '} ${n.padEnd(9)} ${String(t.checks).padStart(4)} checks  ${((Date.now() - start) / 1000).toFixed(1)} s  longest frame ${worst} ms, ${stalls} stalls${t.failures.map((f) => `\n       ${f}`).join('')}`,
    )
    await ctx.close()
  }
}
await Promise.all(Array.from({ length: Math.min(4, queue.length) }, work))
await close()
console.log(`${total} checks, ${bad} lanes with failures, ${((Date.now() - t0) / 1000).toFixed(0)} s`)
process.exit(bad ? 1 : 0)
