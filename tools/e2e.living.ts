/** Play-test lanes of the Living World. Each one uses the real page, the real loop and real key presses. */
import { copyFileSync, readFileSync } from 'node:fs'
import { play, type Trace } from '../src/input/trace.ts'
import { planOf } from '../src/living/places.ts'
import { begin } from '../src/living/scene.ts'
import type { GameState } from '../src/sim/types.ts'
import { D, L, Life, living, ord } from '../tests/living/util.ts'
import type { Lane } from './lane.ts'

const route = (id: string) => JSON.parse(readFileSync(new URL(`./fixtures/living/${id}.json`, import.meta.url), 'utf8')) as Trace // prettier-ignore
/** Stands beside a planned spot of a room. */
function beside(s: Life, k: 'tell' | 'rare' | 'meet' | 'odd', dx = 0) {
  const p = planOf(s.ctx())[k]!
  const q = s.geo().plats[p.plat]!
  return s.stand(Math.max(q.x0 + 0.5, Math.min(q.x1 - 0.5, p.x + dx)), p.plat)
}
const text = `document.querySelector('#menu').innerText`
const line = `(document.querySelector('#hud .line')?.innerText ?? '')`
/** Types into the field with the focus, as a player does. */
const type = (t: Lane, words: string) => t.page.keyboard.type(words, { delay: 8 })
/** Opens the journal of the running descent through the pause page. */
async function journal(t: Lane) {
  await t.pause()
  await t.press('journal')
  await t.until(`app.nav.top?.id === 'journal'`, 'the journal')
}

export const LIVING: Record<string, (t: Lane) => Promise<void>> = {
  /** Comfort that only the page can show: the shake preview, numbers, health bars, the victory picture and the ghost. */
  async lwcomfort(t) {
    await t.open()
    await t.press('settings')
    await t.until(`app.nav.top?.id === 'settings'`, 'the settings')
    const there = () => t.ev<boolean>(`!!document.querySelector('[data-key="shake"]')`)
    for (let i = 0; i < 9 && !(await there()); i++) await t.key('PageDown')
    await t.to('shake')
    const moves = () => t.ev<number>(`document.querySelector('[data-key="shake"]').getAnimations().filter((a) => !(a instanceof CSSTransition)).length`) // prettier-ignore
    const was = await t.ev<number>(`app.settings.shake`)
    await t.key('ArrowLeft')
    t.ok((await t.ev<number>(`app.settings.shake`)) < was, 'the slider follows its key')
    t.ok((await moves()) > 0, 'the row shakes')
    await t.page.waitForTimeout(400)
    await t.ev(`(app.settings.calm = true)`)
    await t.key('ArrowLeft')
    t.same(await moves(), 0, 'reduced motion keeps it still')
    await t.ev(`(app.settings.calm = false)`)

    // One creature, one blow, three settings of the numbers.
    const fight = async (numbers: string, bars: string) => {
      const s = living(ord('limbo.lesson')).stand(0, 1)
      s.R.foes = [s.foe(1.4)]
      await t.load(s.G)
      await t.ev(`(app.settings.living.numbers = '${numbers}', app.settings.living.bars = '${bars}', app.settings.living.odd = [], app.apply(app.settings))`) // prettier-ignore
      await t.page.waitForTimeout(800)
      await t.ev(`(window.most = 0, window.watchNumbers = setInterval(() => { most = Math.max(most, app.view.after.quiet.nums.length) }, 8))`)
      await t.tap('KeyJ', `app.G.run.foes[0].hp < 400`, 'a blow that lands')
      await t.page.waitForTimeout(150)
      await t.shot(`numbers-${numbers}`)
      return t.ev<number>(`(clearInterval(watchNumbers), most)`)
    }
    t.ok((await fight('all', 'all')) > 0, 'a number for every blow')
    t.same(await fight('off', 'off'), 0, 'no number')
    const kinds = await t.ev<boolean[]>(`(() => {
      const f = app.G.run.foes[0], q = app.view.after.quiet, S = { G: app.G, R: app.G.run, P: app.G.run.p, C: app.C }
      return ['off', 'hurt', 'all'].map((k) => { app.settings.living.bars = k; app.apply(app.settings); return q.bar(S, f) })
    })()`)
    t.same(kinds, [false, true, true], 'the health bar of a wounded creature')

    // The picture of a first victory, saved from the pause page.
    await t.ev(`(app.settings.living.capture = true, app.apply(app.settings))`)
    const b = living(ord('limbo.boss'))
    b.go(900, {}, 0, (r) => !!r.R.boss && r.R.boss.mode !== 'intro' && r.P.sup !== null)
    b.R.boss!.hp = 1
    b.P.x = b.R.boss!.x - 2
    b.P.face = 1
    await t.load(b.G)
    for (let i = 0; i < 60 && !(await t.ev<boolean>(`!!app.world.shot`)); i++) {
      await t.ev(`(app.G.run.hp = Math.max(app.G.run.hp, 6))`)
      const dx = await t.ev<number>(`app.G.run.boss && app.G.run.boss.hp > 0 ? app.G.run.boss.x - app.G.run.p.x : 0`)
      if (!dx) {
        await t.page.waitForTimeout(150)
        continue
      }
      const k = dx > 0 ? 'KeyD' : 'KeyA'
      await t.page.keyboard.press(k, { delay: Math.min(400, 20 + Math.abs(dx) * 60) })
      await t.key('KeyJ')
      await t.page.waitForTimeout(120)
    }
    t.ok(await t.ev(`!!app.world.shot`), 'a picture is kept')
    await t.until(`app.phase === 'playing' && !app.busy`, 'play after the victory', 20000)
    await t.pause()
    const file = t.page.waitForEvent('download', { timeout: 15000 })
    await t.press('shot')
    const path = await (await file).path()
    const png = readFileSync(path)
    t.ok(png.length > 100000 && png.subarray(1, 4).toString() === 'PNG', `a picture of ${png.length} bytes`)
    copyFileSync(path, 'reports/e2e/lwcomfort-victory.png')
    t.same(await t.ev(`app.world.shot`), null, 'it is offered once')

    // A finished attempt runs beside the next one.
    await t.open()
    await t.ev(`app.after.startMode('flight')`)
    await t.until(`app.where === 'flight' && app.view.ready(app.G)`, 'the first attempt', 30000)
    await t.hold(['KeyD'], `app.G.run.act > 150`, 'a run')
    await t.ev(`app.after.keepGhost('flight')`)
    await t.ev(`app.after.suspend()`)
    await t.until(`app.phase === 'title' && !app.busy`, 'the title', 20000)
    await t.ev(`((app.settings.ghost = true), app.after.startMode('flight'))`)
    await t.until(`app.where === 'flight' && app.view.ready(app.G) && !!app.after.racer`, 'the ghost', 30000)
    await t.until(`app.G.run.act > 60`, 'a moment')
    t.ok(await t.ev(`app.after.racer.G.run.p.x > app.G.run.p.x + 1`), 'the ghost runs ahead alone')
    await t.shot('ghost')
  },

  /** Surface and all of Limbo from an empty profile, then the shops, a restart of the page and the way on. */
  async lwroute(t) {
    t.before = true
    await t.open()
    const tr = route('route')
    const end = play(L, tr)
    await t.load(tr.state!, false)
    t.ok(await t.ev(`!!app.G.run.af.lw && app.C === app.living`), 'the descent runs under the living rules')
    await t.ev(`(window.exact = true)`)
    await t.auto(tr, 0, 300)
    await t.until(`app.G.profile.bossClears.includes('limbo')`, 'the end of the Bellwarden', 90000)
    await t.shot('bellwarden')
    await t.until(`left() === 0`, 'the end of the recording', 60000)
    const now = await t.ev<GameState>(`JSON.parse(JSON.stringify(app.G))`)
    await t.ev(`(stopAuto(), window.exact = false)`)
    t.ok(now.run!.ord >= 6, 'the courier has left Limbo')
    t.same(now.profile.bossClears, end.profile.bossClears, 'guardians')
    t.same(now.run!.hp, end.run!.hp, 'health as in the recording')
    t.same(now.af!.lw!.p.kills, end.af!.lw!.p.kills, 'counted enemies')
    t.same(now.af!.lw!.flags, end.af!.lw!.flags, 'finds')
    await t.until(`app.view.ready(app.G)`, 'the next circle', 30000)
    await t.page.waitForTimeout(500)
    await t.shot('lust')
    await t.ev(`app.commit()`)
    const env = await t.ev<any>(`app.store.exportSlot(app.slot).then(JSON.parse)`)
    t.same(env.schema, 4, 'the save has the new format')
    await t.open()
    t.same(await t.ev(`app.G.af.lw.p.kills`), now.af!.lw!.p.kills, 'counted enemies after a restart')
    t.same(await t.ev(`app.G.run.ord`), now.run!.ord, 'the place after a restart')
  },

  /** A pause in Limbo, a rung bell, a soft step, the quiet menu, a chair on the ground and a note, all with keys. */
  async lwquiet(t) {
    await t.open()
    const s = living(ord('limbo.lesson'))
    const bell = s.geo().props.find((q) => q.kind === 'bell')!
    s.stand(bell.x - 1.4, s.geo().plats.findIndex((p) => Math.abs(p.y - bell.fy) < 0.2))
    await t.load(s.G)
    await t.until(`app.G.af.lw.flags.includes('living.limbo.tell')`, 'the answer of the place to three quiet seconds', 9000)
    await t.shot('tell')
    if (await t.ev(`app.G.run.p.face < 0`)) await t.hold(['KeyD'], `app.G.run.p.face > 0`, 'turning to the bell')
    const rung = await t.ev<number>(`app.G.af.lw.p.bells.length`)
    await t.tap('KeyJ', `app.G.af.lw.p.bells.length > ${rung}`, 'a struck bell')
    await t.page.waitForTimeout(500)
    // Held: soft steps with a fixed view. Tapped: the menu.
    // The view is read while both keys are down. They come up one after the other, and the last one alone turns the courier.
    await t.hold(['KeyB', 'KeyA'], `app.G.run.af.lw.hush > 40 && (window.view = app.G.run.p.face)`, 'soft steps')
    t.ok(await t.ev(`window.view > 0`), 'a soft step back keeps the view')
    await t.until(`Math.abs(app.G.run.p.vx) < 0.1`, 'a standstill')
    await t.tap('KeyB', `app.nav.top?.id === 'leisure'`, 'the quiet menu')
    await t.shot('menu')
    await t.press('sit')
    await t.until(`!app.nav.open && app.G.run.af.lw.pose === 'sit'`, 'sitting')
    await t.page.waitForTimeout(700)
    await t.shot('sit')
    await t.hold(['KeyD'], `app.G.run.af.lw.pose !== 'sit'`, 'getting up')
    // A note from the map, with letters that are also controls.
    await t.pause()
    await t.press('map')
    await t.press('notes')
    await t.press('add')
    await t.until(`document.activeElement.dataset.key === 'text'`, 'the field')
    await type(t, 'Jump west <b>here</b> & look')
    await t.shot('write')
    await t.key('Enter')
    await t.press('ok')
    await t.until(`app.nav.top?.id === 'notes' && /Jump west <b>here/.test(${text})`, 'the note as plain text')
    await t.shot('notes')
    await t.key('Escape')
    await t.until(`app.nav.top?.id === 'map'`, 'the map')
    await t.press('quietly')
    await t.until(`app.nav.top?.id === 'leisure'`, 'the quiet menu from the map')
    await t.key('Escape')
    await t.until(`!app.nav.open`, 'play')
    await t.page.waitForTimeout(300)
    await t.shot('pinned')
    await t.ev(`app.commit()`)
    await t.open()
    t.same(await t.ev(`app.G.af.lw.marks.map((m) => m.note)`), ['Jump west <b>here</b> & look'], 'the note after a restart')
  },

  /** The rare letters of Limbo and the giant behind its tower: found, entered, left and written down. */
  async lwsecret(t) {
    await t.open()
    const s = living(ord('limbo.vault'), (G) => void (G.af!.lw!.rare.limbo = 4))
    s.ctx()
    beside(s, 'rare', 0.4)
    t.same(s.lw.rare, 'limbo', 'the fifth visit is certain')
    await t.load(s.G)
    await t.until(`/glint/i.test(${line})`, 'the prompt of the rare moment', 6000)
    await t.shot('rare')
    await t.tap('KeyE', `app.nav.top?.id === 'door'`, 'the door')
    await t.shot('door')
    await t.press('go')
    await t.until(`app.G.run.af.lw.scene?.id === 'letters' && !app.nav.open && app.view.ready(app.G)`, 'the quiet place', 20000)
    await t.page.waitForTimeout(900)
    await t.shot('inside')
    await t.pause()
    await t.press('leaveScene')
    await t.until(`!app.G.run.af.lw.scene && !app.nav.open`, 'the way back')
    t.same(await t.ev(`app.G.run.ord`), ord('limbo.vault'), 'the same room')

    const g = living(ord('limbo.lesson'), (G) => void (G.af!.lw!.q.eligibleVisits.giant = 2))
    beside(g, 'meet')
    g.lw.wait = 700
    await t.load(g.G)
    await t.until(`app.G.af.lw.p.seen.includes('giant')`, 'the third chance is certain', 8000)
    await t.until(`!!${line}`, 'its prompt')
    await t.tap('KeyE', `app.nav.top?.id === 'door'`, 'the door of the giant')
    await t.press('go')
    await t.until(`app.G.run.af.lw.scene?.id === 'giant' && !app.nav.open && app.view.ready(app.G)`, 'the giant', 20000)
    await t.page.waitForTimeout(2500)
    await t.shot('giant')
    await t.pause()
    await t.press('leaveScene')
    await t.until(`!app.G.run.af.lw.scene && !app.nav.open`, 'the way back')
    await journal(t)
    await t.press('book')
    await t.until(`app.nav.top?.id === 'book'`, 'the book')
    await t.key('PageDown')
    await t.shot('observations')
    await t.key('PageDown')
    await t.key('PageDown')
    await t.until(`/Bronze|Limbo/i.test(${text})`, 'the finds')
    await t.shot('finds')
  },

  /** Every new score and effect opens and can be heard, each place has its own mix, and the silent descent is silent. */
  async lwsound(t) {
    await t.listen()
    await t.open()
    // The forty new pieces have a check of their own (tools/ost-check.ts).
    await t.ev(`app.apply({ ...app.settings, ost: false })`)
    await t.key('ArrowDown')
    await t.until(`app.audio.living?.ready && app.audio.living.now === 'title'`, 'the new title music', 30000)
    // The score fades in, and a busy machine decodes it late. It has eight seconds to be heard.
    let loud = 0
    for (let i = 0; i < 8 && loud <= 0.004; i++) loud = await t.ev<number>(`level(1000)`)
    t.ok(loud > 0.004, 'the title is audible')
    const mute = await t.ev<string[]>(`(async () => {
      const a = app.audio.living, bad = []
      for (const id of Object.keys(a.bank.manifest.audio.effects)) {
        const b = await a.clip(id).catch(() => null)
        const d = b?.getChannelData(0)
        if (!d || !d.some((v) => Math.abs(v) > 0.01)) bad.push(id)
      }
      return bad
    })()`)
    t.same(mute, [], 'every effect opens and holds sound')
    for (const id of ['letters', 'orchestra', 'names', 'descent', 'sunrise', 'train', 'dream', 'recursive', 'chamber']) {
      await t.ev(`app.audio.living.show('${id}', [1, 1, 1, 1])`)
      await t.page.waitForTimeout(700)
      const top = await t.ev<number>(`level(1100)`)
      t.ok(top > 0.004 && top <= 1, `${id} peaks at ${top.toFixed(3)}`)
    }
    await t.ev(`app.audio.living.show('')`)
    const inside = async (id: string, edit: (s: Life) => void = () => {}) => {
      const s = living(1)
      begin(s.ctx(), s.life, s.lw, id, true)
      s.R.hold = 0
      s.go(20)
      edit(s)
      await t.load(s.G)
      await t.page.waitForTimeout(1500)
      return t.ev<[string, string, number]>(`(async () => { const a = app.audio.living; return [a.now, a.mixed, await level(1500)] })()`)
    } // prettier-ignore
    const rain = await inside('letters')
    t.same(rain.slice(0, 2), ['letters', '1,0.4,0.45,0'], 'the mix of the letters')
    t.ok(rain[2] > 0.004, 'the letters are audible')
    const full = await inside('orchestra', (s) => void (s.lw.scene!.bits = 0b111))
    t.same(full.slice(0, 2), ['orchestra', '1,1,0,0'], 'three musicians give two voices')
    const fall = await inside('descent')
    t.same(fall[0], '', 'the descent has no score')
    t.ok(fall[2] < 0.003, `the descent is silent, ${fall[2].toFixed(4)}`)
    const st = living(1, (G) => void (G.af!.lw!.p.passengers = 6), { side: 'station' })
    st.R.hold = 0
    st.go(40)
    st.lw.train = 1200
    await t.load(st.G)
    await t.until(`app.audio.living.now === 'train' && app.audio.living.mixed === '0.55,0.4,0.55,0.6'`, 'the train with its last voice', 15000)
    await t.until(`app.G.run.af.lw.train <= 0`, 'the departure', 30000)
    await t.until(`app.audio.living.now === ''`, 'the Station has its own music back', 8000)
  },

  /** Every page that is only read, searched or watched. */
  async lwbook(t) {
    await t.open()
    const s = living(ord('limbo.lesson'), (G) => {
      const k = G.af!.lw!
      k.p.heat = { 'limbo.lesson/2/-3': 4, 'limbo.lesson/2/-4': 1, 'limbo.lesson/-3/-6': 9, 'lust.vault/0/-5': 2, 'greed.trial/1/-4': 3 }
      k.p.letters = [D.letters[0]!]
      k.p.achievements = [D.achievements[0]!]
      k.queue = ['living.01']
      k.finds = [{ id: 'living.limbo.tell', at: 'limbo.lesson', n: 3 }, { id: 'tone.1', at: 'limbo.lesson', n: 2 }]
      k.flags = ['living.limbo.tell', 'tone.1', 'living.lust.rare']
      k.cards = ['clue.garden']
      k.q.eligibleVisits.coin = 2
    }).stand(0, 1) // prettier-ignore
    await t.load(s.G)
    await journal(t)
    await t.shot('journal')
    await t.press('book')
    for (const n of ['letters', 'observations', 'goals', 'finds', 'circles', 'falls']) {
      await t.page.waitForTimeout(120)
      await t.shot(n)
      t.ok(!/undefined|NaN|\[object/.test(await t.ev(text)), `${n} has no broken words`)
      if (n !== 'falls') await t.key('PageDown')
    }
    t.same(await t.ev(`document.querySelectorAll('.plans figure').length`), 3, 'three rooms with falls')
    await t.press('clear')
    await t.press('yes')
    await t.until(`Object.keys(app.G.af.lw.p.heat).length === 0 && app.nav.top?.id === 'book'`, 'an empty page')
    await t.key('Escape')
    await t.press('moves')
    await t.to('find')
    await type(t, 'slide')
    await t.shot('moves')
    const n = await t.ev<number>(`document.querySelectorAll('.s-moves .scroll .row').length`)
    t.ok(n > 0 && n < 12, `the search leaves ${n} moves`)
    await t.press('wipe')
    t.ok((await t.ev<number>(`document.querySelectorAll('.s-moves .scroll .row').length`)) > 20, 'all moves again')
    await t.press('previews')
    await t.press('p-1')
    await t.until(`app.nav.top?.id === 'preview' && !!app.world.show`, 'a running preview', 30000)
    const act = await t.ev(`app.G.run.act`)
    await t.until(`app.world.show.past.some((m) => m)`, 'pressed keys')
    await t.page.waitForTimeout(500)
    await t.shot('preview')
    await t.press('half')
    t.same(await t.ev(`app.world.show.rate`), 0.5, 'half speed')
    await t.press('run')
    const at = await t.ev<number>(`app.world.show.G.run.tick`)
    await t.press('step')
    t.ok([1, at + 1].includes(await t.ev(`app.world.show.G.run.tick`)), 'one step')
    await t.press('again')
    t.ok(await t.ev(`app.world.show.running`), 'from the start')
    t.same(await t.ev(`app.G.run.act`), act, 'the descent stood still')
    await t.key('Escape')
    await t.until(`app.nav.top?.id === 'previews' && !app.world.show`, 'the list')
    await t.page.waitForTimeout(200)
    await t.shot('after-preview')
    await t.key('Escape')
    await t.key('Escape')
    await t.until(`app.nav.top?.id === 'journal'`, 'the journal')
    await t.key('Escape')
    // Settings
    await t.press('settings')
    await t.until(`app.nav.top?.id === 'settings'`, 'the settings')
    for (let i = 0; i < 3 && !(await t.ev(`/Search this page/.test(document.querySelector('#menu').innerHTML)`)); i++) await t.key('PageUp') // prettier-ignore
    await t.until(`/Search this page/.test(document.querySelector('#menu').innerHTML)`, 'the page of the living world')
    await t.shot('settings')
    await t.to('find')
    await type(t, 'colour')
    t.same(await t.ev(`[...document.querySelectorAll('.s-settings .btn[data-adjust]')].filter((b) => !b.hidden).length`), 3, 'three colours')
    await t.shot('search')
    await t.press('guard')
    await t.to('reset')
    await t.key('ArrowLeft')
    t.same(await t.focus(), 'wipe', 'the button beside it')
    await t.key('Enter')
    t.ok(await t.ev(`app.settings.living.guard !== 'ivory'`), 'another colour')
    await t.press('reset')
    t.same(await t.ev(`app.settings.living.guard`), 'ivory', 'the page is reset')
    await t.press('part-hp')
    t.ok(await t.ev(`document.body.classList.contains('no-hp') || !!document.querySelector('.no-hp')`), 'health is hidden')
    await t.shot('hidden')
  },

  /** From a preview to the practice hall, where the pressed keys and the cancel window are shown. */
  async lwdrill(t) {
    await t.open()
    const s = living(ord('limbo.lesson')).stand(0, 1)
    await t.load(s.G)
    await journal(t)
    await t.press('moves')
    await t.press('previews')
    await t.press('p-0')
    await t.until(`app.nav.top?.id === 'preview'`, 'a preview', 30000)
    await t.press('try')
    await t.until(`app.where === 'drill' && app.view.ready(app.G) && app.after.guide?.name === 'Ground chain'`, 'the practice hall with this route', 30000)
    await t.pause('practice')
    if (!(await t.ev(`app.inputs`))) await t.press('inputs')
    await t.press('resume')
    await t.until(`!app.nav.open`, 'practice')
    await t.hold(['KeyD'], `/D/.test(document.querySelector('.reel.strip .keys')?.innerText ?? '')`, 'the pressed key on the strip')
    await t.tap('KeyJ', `app.G.run.p.atk`, 'a strike')
    await t.until(`/\\d+–\\d+/.test(document.querySelector('.reel.strip > small')?.innerText ?? '')`, 'the cancel window')
    await t.shot('strip')
    t.ok(!(await t.ev(`app.G.run.af.lw`)), 'practice keeps the plain rules')
    await t.pause('practice')
    await t.press('inputs')
    await t.press('resume')
    await t.until(`document.querySelector('.reel.strip').hidden`, 'no strip')
    t.ok(await t.ev(`!JSON.stringify(app.main).includes('"history":[{')`), 'no pressed key is stored')
  },

  /** A guardian: begun again from the pause page, lost three times, a hint in two steps, and the shops with their comparison. */
  async lwfight(t) {
    await t.open()
    const s = living(ord('limbo.boss')).go(60)
    await t.load(s.G)
    await t.until(`app.G.run.boss && app.G.run.act > 200`, 'the fight')
    await t.ev(`(app.G.run.hp = Math.max(1, app.G.run.hp - 1), app.G.run.pouch += 25)`)
    const before = await t.ev<number>(`app.G.run.act`)
    await t.pause()
    await t.shot('pause')
    await t.press('restart')
    await t.until(`app.nav.top?.id === 'restart'`, 'the comparison')
    await t.shot('restart')
    await t.key('Escape')
    t.same(await t.ev(`app.nav.top?.id`), 'pause', 'nothing happened yet')
    await t.press('restart')
    await t.press('yes')
    await t.until(`!app.nav.open && app.G.run.act < ${before}`, 'the door of the guardian', 20000)
    t.same(await t.ev(`app.G.run.hp`), s.R.hp, 'health of the door')
    for (let i = 0; i < 3; i++) {
      await t.until(`!app.nav.open && !app.busy && app.G.run.boss`, `try ${i + 1}`)
      await t.ev(`(app.G.run.hp = 1, app.clock.rate = 500)`)
      await t.until(`app.phase === 'dying'`, 'the last hit', 30000)
      await t.ev(`app.clock.rate = 100`)
      await t.until(`app.nav.top?.id === 'phase'`, 'the choice after a defeat', 15000)
      if (i === 2) break
      await t.press('retry')
      await t.until(`!app.G.run.over`, 'another try')
    }
    await t.shot('defeat')
    await t.press('hint')
    await t.shot('hint')
    const gentle = await t.ev<string>(text)
    await t.press('more')
    t.ok((await t.ev<string>(text)) !== gentle, 'the second answer is exact')
    await t.shot('exact')
    await t.key('Escape')
    await t.press('retry')
    await t.until(`!app.nav.open && !app.G.run.over`, 'another try')

    const r = living(ord('limbo.rest'))
    r.G.profile.secured = 900
    const b = r.geo().props.find((p) => p.kind === 'broker')!
    r.stand(b.x, 0)
    await t.load(r.G)
    await t.tap('KeyE', `app.nav.top?.id === 'broker'`, 'the broker')
    await t.press('u0')
    await t.until(`app.nav.top?.id === 'compare'`, 'the comparison before a purchase')
    await t.shot('compare')
    t.same(await t.ev(`app.G.profile.secured`), 900, 'nothing is paid yet')
    await t.key('Escape')
    t.same(await t.ev(`app.G.profile.secured`), 900, 'a cancelled purchase costs nothing')
    await t.press('u0')
    await t.press('yes')
    await t.until(`app.G.profile.secured < 900 && !app.busy`, 'the purchase')
    t.same(await t.ev(`app.G.profile.ranks[0]`), 1, 'one rank')
  },

  /** The title with each sign of progress on its own, and the station from arrival to a chair. */
  async lwhome(t) {
    await t.open()
    const states: [string, string][] = [
      ['new', ``], ['bell', `p.bossClears = ['limbo']`], ['train', `k.letter = 1`], ['three', `k.p.letters = ids.slice(0, 3)`], ['six', `k.p.letters = ids.slice(0, 6)`],
      ['nine', `k.p.letters = ids`], ['quantum', `p.quantum = true`], ['end', `k.p.endings = ['return']`], ['open', `k.p.endings = ['return', 'rest']`],
    ] // prettier-ignore
    for (const [name, code] of states) {
      await t.ev(`(() => { const p = app.main.profile, k = app.main.af, ids = ['bellspring','balcony','kitchen','mint','lake','ash','glass','ferry','root']; ${code} })()`)
      await t.page.waitForTimeout(1900)
      await t.shot(name)
    }
    const s = living(1, (G) => void G.af!.lw!.p.seen.push('chamber'), { side: 'station' })
    s.R.hold = 0
    s.go(20)
    await t.load(s.G)
    await t.page.waitForTimeout(900)
    await t.shot('station')
    await t.tap('KeyB', `app.nav.top?.id === 'leisure'`, 'the quiet menu')
    await t.shot('actions')
    await t.key('Escape')
    await t.hold(['KeyD'], `app.G.run.p.x > 3`, 'a walk through the station')
    await t.until(`app.G.run.p.sup !== null`, 'solid ground')
    t.ok(await t.ev(`app.G.run.af.lw.hub > 0`), 'the hours of the station pass')
  },
} // prettier-ignore
