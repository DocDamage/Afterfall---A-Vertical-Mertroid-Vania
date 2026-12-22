// @vitest-environment jsdom
import { beforeEach, expect, test } from 'vitest'
import { D } from '../../src/afterfall/kit/rules.ts'
import type { App } from '../../src/app/app.ts'
import { MemoryBackend } from '../../src/save/backend.ts'
import type { GameState } from '../../src/sim/types.ts'
import type { Screen } from '../../src/ui/nav.ts'
import { drill, full, story } from './util.ts'

Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
  get(this: HTMLElement) {
    return this.closest('[hidden]') ? null : this.parentElement
  },
})
HTMLElement.prototype.scrollIntoView = () => {}
HTMLCanvasElement.prototype.getContext = () => null
Object.assign(globalThis, {
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: () => {},
})
const { App: AppClass } = await import('../../src/app/app.ts')
const blank = (): never =>
  new Proxy(function () {}, {
    get: (_, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : blank()),
    apply: () => Promise.resolve(true),
  }) as never

let app: App
const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0))
}
beforeEach(async () => {
  document.body.innerHTML = '<div id="stage"><canvas id="view"></canvas><div id="frame"></div><div id="veil"></div></div>'
  const q = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!
  const store = new MemoryBackend()
  const platform = {
    media: './', desktop: false, onClose() {}, quit: async () => {}, storage: async () => store, isFull: () => false,
    fullscreen: async () => {}, saveText: async () => true, pickText: async () => null,
  } // prettier-ignore
  app = new AppClass(platform as never, '1.1.0', { canvas: q<HTMLCanvasElement>('#view'), frame: q('#frame'), veil: q('#veil') })
  app.view = blank()
  await app.useStorage(store)
}) // prettier-ignore
const top = () => [...document.querySelectorAll<HTMLElement>('#menu > .screen')].at(-1)!
const keys = () => [...top().querySelectorAll<HTMLElement>('[data-key]')].map((e) => e.dataset.key!)
const words = () => top().textContent.replace(/\s+/g, ' ')
const click = async (k: string) => {
  const e = top().querySelector<HTMLElement>(`[data-key="${k}"]`)
  if (!e) throw new Error(`No ${k} among ${keys().join(', ')}`)
  e.focus()
  e.click()
  await flush()
}
function audit(name: string) {
  const el = top()
  expect(el, name).toBeDefined()
  expect(el.getAttribute('role'), name).toBe('dialog')
  expect(el.getAttribute('aria-label')?.length, `${name} has a name`).toBeGreaterThan(0)
  const rows = [...el.querySelectorAll<HTMLElement>('[data-key]')]
  expect(new Set(keys()).size, `${name} has unique rows: ${keys().join(' ')}`).toBe(rows.length)
  for (const r of rows) {
    expect((r.getAttribute('aria-label') ?? r.textContent).trim().length, `${name}/${r.dataset.key} can be read aloud`).toBeGreaterThan(0)
    if (r.getAttribute('aria-disabled') === 'true') expect(r.textContent.length, `${name}/${r.dataset.key} says why`).toBeGreaterThan(3)
  }
  for (const i of el.querySelectorAll('img')) expect(i.hasAttribute('alt'), `${name} image`).toBe(true)
  expect(el.textContent, name).not.toMatch(/undefined|NaN|\[object|Infinity/)
  if (rows.length) expect(el.contains(document.activeElement), `${name} takes the focus`).toBe(true)
} // prettier-ignore
const at = (G: GameState) => {
  app.G = JSON.parse(JSON.stringify(G)) as GameState
  app.main = app.G
}
const open = (s: Screen) => app.nav.reset(s)

test('U every expansion page names its rows, explains refusals and takes the focus', () => {
  const ui = app.after.ui
  const s = app.screens
  at(story(0, 'station').G)
  const none = () => {}
  const places = [
    'bell',
    'lever',
    'desk',
    'workshop',
    'training',
    'portal',
    'map',
    'garden',
    'clock',
    'residence',
    'museum',
    'research',
    'music',
  ]
  const pages: [string, () => Screen][] = [
    ...places.map((id): [string, () => Screen] => [id, () => ui.place(id, none)]),
    ['letter', () => ui.letter(none)], ['controls', () => ui.controls(none)], ['arsenal', () => ui.arsenal(none)], ['board', () => ui.board(none)],
    ...D.modes.map((m): [string, () => Screen] => [`mode ${m.id}`, () => ui.mode(m.id)]),
    ['stats', () => ui.stats()], ['archive', () => ui.archive(none)], ['bestiary', () => ui.bestiary(none)],
    ...D.bosses.map((b): [string, () => Screen] => [`hidden ${b.id}`, () => ui.hidden(b.id)]),
    ...D.branches.flatMap((b): [string, () => Screen][] => [[`task ${b.id}`, () => ui.task(b.id)], [`talk ${b.id}`, () => ui.talk(b.id)], [`chat ${b.id}`, () => ui.chat(b.id)], [`memory ${b.id}`, () => ui.memory(b.id)]]),
    ['title', () => s.title()], ['pause', () => s.pause()], ['prepare', () => s.prepare('campaign')], ['prepare quantum', () => s.prepare('quantum')], ['forge', () => s.forge()],
    ['loadout', () => s.loadout(none)], ['slots', () => s.slots()], ...[0, 1, 2, 3, 4].map((i): [string, () => Screen] => [`settings ${i}`, () => s.settings(i)]),
  ] // prettier-ignore
  for (const [name, make] of pages) {
    open(make())
    audit(name)
  }
}, 20000)
test('U a side reward uncovers its quarter of the picture of that world', () => {
  const k = app.G.af!
  const old = [...k.notes]
  k.notes = ['garden.1', 'garden.3', 'memory.wind']
  k.p.seen = ['mobius', 'garden', 'library']
  open(app.after.ui.archive(() => {}))
  app.nav.top!.tab!(1)
  app.nav.top!.tab!(1)
  audit('pictures')
  const q = [...document.querySelectorAll('.quarters')]
  expect(q).toHaveLength(3)
  expect(
    q.filter((e) => e.querySelector('img')),
    'a picture is only loaded once a piece is found',
  ).toHaveLength(1)
  const garden = q.find((e) => e.querySelector('img'))!
  expect(garden.querySelector('img')!.getAttribute('src')).toMatch(/scenes\/garden\.webp$/)
  expect([...garden.querySelectorAll('i')].map((i) => i.className === 'got')).toEqual([false, true, false, true])
  expect(document.body.textContent).toContain('2 of 40')
  k.notes = old
})
test('U the same pages work for a save that has only begun', () => {
  const ui = app.after.ui
  for (const make of [() => ui.board(() => {}), () => ui.archive(() => {}), () => ui.bestiary(() => {}), () => ui.arsenal(() => {}), ...D.modes.map((m) => () => ui.mode(m.id))]) {
    open(make())
    audit(String(make))
  }
  app.toTitle()
  audit('title')
  expect(keys()).not.toContain('letter')
}) // prettier-ignore
test('U a finished story shows challenges and the station, and older copies open', async () => {
  at({ ...full(), run: null })
  app.toTitle()
  audit('title')
  expect(keys()).toContain('board')
  await app.commit()
  await click('slots')
  await click('old1')
  audit('copies')
  expect(words()).toMatch(/exact copy of a save from before Afterfall/)
  app.nav.back()
  await click('cloud')
  audit('cloud')
  expect(words()).toMatch(/no cloud provider/)
})
test('U a challenge starts beside the story and the story waits untouched', async () => {
  const G = story(6).G
  at(G)
  const before = JSON.stringify(app.main)
  open(app.after.ui.mode('rush'))
  const start = keys().find((k) => /^(go|start|begin)/.test(k))!
  await click(start)
  expect(app.G.run!.af!.ch!.mode).toBe('rush')
  expect(app.main.run).not.toBeNull()
  expect(JSON.stringify({ profile: app.main.profile, run: app.main.run })).toBe(JSON.stringify((({ profile, run }) => ({ profile, run }))(JSON.parse(before) as GameState)))
}) // prettier-ignore
test('U names from a file are shown as text, never as markup', () => {
  at(story(0, 'station').G)
  app.after.ui.board(() => {})
  open(app.screens.journal())
  expect(keys()).toContain('archive')
  open(app.screens.note('About your saves', ['<img src=x onerror=alert(1)>']))
  expect(top().querySelector('img')).toBeNull()
  expect(words()).toContain('<img src=x')
})

test('U an event that is on its way can be let pass from the Sanctuary, once', async () => {
  const S = story(5, '', (G) => Object.assign(G.af!, { lever: true, leg: 0, cycle: 70, legs: ['limbo'] }))
  at(S.G)
  app.phase = 'playing'
  open(app.screens.pause())
  audit('pause')
  expect(words()).toMatch(/Let .+ pass/)
  await click('pass')
  expect(app.G.af!.skip).toBe(1)
  expect(keys()).not.toContain('pass')
  expect((await app.act({ type: 'af', do: 'skipEvent' })).ok).toBe(false)
}) // prettier-ignore
test('U practice has its own pause page: single steps, Soul, weapons, and nothing reaches the save', async () => {
  const S = story(6)
  at(S.G)
  app.phase = 'playing'
  const before = JSON.parse(JSON.stringify(app.main)) as GameState
  await app.after.startDrill({ kind: 'training', id: 'training' })
  await flush()
  app.pause()
  audit('practice')
  const R = () => app.G.run!
  // The room holds for a moment after an arrival, so the first steps only count that down.
  for (let i = 0; i < 40; i++) app.nudge()
  const act = R().act
  const x = R().p.x
  app.sampler.keyDown('KeyD')
  app.sampler.keyDown('Enter')
  await click('step')
  expect(R().act).toBe(act + 1)
  for (let i = 0; i < 20; i++) app.nudge()
  expect(R().p.x).toBeGreaterThan(x)
  expect(top().className).toContain('s-practice')
  await click('soul')
  expect(R().af!.ch!.endless).toBe(true)
  const { primary, reserve } = R().af!.s
  app.nav.top!.back!()
  app.pause()
  await click('first')
  expect(app.where).toBe('drill')
  expect(R().af!.s.primary).not.toBe(primary)
  expect(R().af!.s.reserve).toBe(reserve)
  // A route that ends with another weapon brings that weapon along.
  await app.after.startDrill({ kind: 'training', id: 'training', arms: ['greatsword', 'scythe'] })
  await flush()
  app.pause()
  await click('route')
  audit('routes')
  expect(keys().filter((k) => k.startsWith('r-'))).toHaveLength(2)
  await click('r-0')
  await flush()
  expect(app.after.guide?.name).toMatch(/into/)
  expect([R().af!.s.primary, R().af!.s.reserve]).toEqual(['greatsword', 'spear'])
  app.pause()
  await click('leave')
  expect(app.after.guide).toBeNull()
  expect(app.where).toBe('')
  expect(app.main).toEqual(before)
}) // prettier-ignore
test('U a jump key that confirms a menu row does not jump in the next step', async () => {
  at(story(6).G)
  app.phase = 'playing'
  await app.after.startDrill({ kind: 'training', id: 'training' })
  await flush()
  app.pause()
  for (let i = 0; i < 40; i++) app.nudge()
  app.sampler.keyDown('Space')
  app.nudge()
  app.nudge()
  expect(app.G.run!.p.sup).not.toBeNull()
})

test('U a floor or an annex can be started again from the pause menu, a plain room cannot', async () => {
  const has = async (S: { G: GameState }) => {
    at(S.G)
    app.phase = 'playing'
    open(app.screens.pause())
    audit('pause')
    return keys().includes('reset')
  }
  expect(await has(story(6))).toBe(false)
  const A = story(3, 'annex.bellspring', (G) => {
    G.af!.p.letters = []
    G.af!.p.doors = []
    G.af!.p.choices = {}
  })
  A.go(200, {}, 0, (r) => !!r.a.puz)
  expect(await has(A)).toBe(true)
  const Q = drill('world', 'clock')
  Q.a.ch = null
  expect(await has(Q)).toBe(true)
  app.G.run!.af!.fx!.q.energy = 0
  await click('reset')
  expect(app.G.run!.af!.fx!.q.energy).toBe(2)
  expect(app.nav.open).toBe(false)
})
test('U vibration follows its slider, stays short, is never stacked and stops with play', () => {
  const plays: { duration: number; strongMagnitude: number }[] = []
  let resets = 0
  const vibrationActuator = {
    playEffect: (_: string, o: (typeof plays)[number]) => (plays.push(o), Promise.resolve('complete')),
    reset: () => (resets++, Promise.resolve('complete')),
  }
  const pad = { index: 0, connected: true, buttons: [], axes: [], vibrationActuator }
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] })
  Object.assign(app, { padIndex: 0 })
  app.sampler.device = 'key'
  app.shakePad(1, 50)
  expect(plays, 'a keyboard player feels nothing').toHaveLength(0)
  app.sampler.device = 'pad'
  app.shakePad(0, 50)
  expect(plays, 'a slider at zero is silent').toHaveLength(0)
  app.shakePad(3, 900)
  app.shakePad(1, 50)
  expect(plays).toEqual([expect.objectContaining({ duration: 150, strongMagnitude: 1 })])
  app.phase = 'playing'
  window.dispatchEvent(new Event('blur'))
  expect(resets).toBeGreaterThan(0)
})
