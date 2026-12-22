// @vitest-environment jsdom
import { beforeEach, expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import type { App } from '../src/app/app.ts'
import type { Pack } from '../src/content/schema.ts'
import { play, type Trace } from '../src/input/trace.ts'
import { MemoryBackend } from '../src/save/backend.ts'
import type { GameState } from '../src/sim/types.ts'
import type { Screen } from '../src/ui/nav.ts'
import { C } from './util.ts'

// jsdom has no layout. An element counts as shown unless it, or something above it, is hidden.
Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
  get(this: HTMLElement) {
    return this.closest('[hidden]') ? null : this.parentElement
  },
})
HTMLElement.prototype.scrollIntoView = () => {}
Object.assign(globalThis, {
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  requestAnimationFrame: () => 0,
})
const { App: AppClass } = await import('../src/app/app.ts')

/** Stands in for the drawing layer, which needs a graphics card. */
const blank = (): never =>
  new Proxy(function () {}, {
    get: (_, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : blank()),
    apply: () => Promise.resolve(true),
  }) as never

let app: App
let store: MemoryBackend
const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0))
}
beforeEach(async () => {
  document.body.innerHTML =
    '<div id="stage"><canvas id="view"></canvas><div id="frame"></div><div id="veil"></div></div>'
  const q = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!
  store = new MemoryBackend()
  const platform = {
    media: './',
    desktop: false,
    onClose() {},
    quit: async () => {},
    storage: async () => store,
    isFull: () => false,
    fullscreen: async () => {},
    saveText: async () => true,
    pickText: async () => null,
  }
  app = new AppClass(platform as never, '1.0.0', {
    canvas: q<HTMLCanvasElement>('#view'),
    frame: q('#frame'),
    veil: q('#veil'),
  })
  app.view = blank()
  await app.useStorage(store)
})
const top = () => [...document.querySelectorAll<HTMLElement>('#menu > .screen')].at(-1)!
const keys = () => [...top().querySelectorAll<HTMLElement>('[data-key]')].map((e) => e.dataset.key!)
const get = (k: string) => {
  const e = top().querySelector<HTMLElement>(`[data-key="${k}"]`)
  if (!e) throw new Error(`No ${k} among ${keys().join(', ')}`)
  return e
}
const click = async (k: string) => {
  const e = get(k)
  e.focus()
  e.click()
  await flush()
}
const words = () => top().textContent.replace(/\s+/g, ' ')

/** First state of a stored recording that passes a test. */
function when(id: string, f: (G: GameState) => boolean): GameState {
  let hit: GameState | null = null
  play(C, JSON.parse(readFileSync(`tools/fixtures/witness/${id}.json`, 'utf8')) as Trace, (G) => {
    if (G.run && !G.run.over && f(G)) hit = JSON.parse(JSON.stringify(G)) as GameState
    return !!hit
  })
  if (!hit) throw new Error(`No such moment in ${id}`)
  return hit
}

/** Rules every page follows, whatever it shows. */
function audit(name: string) {
  const el = top()
  expect(el.getAttribute('role'), name).toBe('dialog')
  expect(el.getAttribute('aria-label')?.length, `${name} has a name`).toBeGreaterThan(0)
  const rows = [...el.querySelectorAll<HTMLElement>('[data-key]')]
  expect(new Set(keys()).size, `${name} has unique rows: ${keys().join(' ')}`).toBe(rows.length)
  for (const r of rows) {
    const label = (r.getAttribute('aria-label') ?? r.textContent).trim()
    expect(label.length, `${name}/${r.dataset.key} can be read aloud`).toBeGreaterThan(0)
    if (r.getAttribute('aria-disabled') === 'true')
      expect(r.textContent.length, `${name}/${r.dataset.key} says why`).toBeGreaterThan(3)
    if (r.getAttribute('role') === 'slider')
      expect(r.getAttribute('aria-valuenow'), `${name}/${r.dataset.key}`).not.toBeNull()
  }
  for (const i of el.querySelectorAll('img')) expect(i.hasAttribute('alt'), `${name} image`).toBe(true)
  expect(el.textContent, name).not.toMatch(/undefined|NaN|\[object|Infinity/)
  if (rows.length) expect(el.contains(document.activeElement), `${name} takes the focus`).toBe(true)
}

test('U every page names its rows, explains refusals and takes the focus', () => {
  const s = app.screens
  const rest = when(
    'limbo',
    (G) => C.rooms[G.run!.rooms[G.run!.ord]!.tid]!.role === 'sanctuary' && G.run!.p.sup !== null,
  )
  const draft = when('quantum-echo-1', (G) => G.run!.ask === 'draft')
  const boon = when('reaper', (G) => G.run!.ask === 'reaper')
  const pages: [string, GameState | null, () => Screen][] = [
    ['title', null, () => s.title()], ['slots', null, () => s.slots()], ['prepare', null, () => s.prepare('campaign')],
    ...[0, 1, 2, 3, 4].map((i): [string, null, () => Screen] => [`settings ${i}`, null, () => s.settings(i)]),
    ...[0, 1, 2, 3].map((i): [string, null, () => Screen] => [`journal ${i}`, null, () => s.journal(i)]),
    ['credits', null, () => s.credits(() => {})], ['no storage', null, () => s.noStorage()], ['fault', null, () => s.fault('why')],
    ['save error', rest, () => s.saveError('why')], ['art error', rest, () => s.artError('file')],
    ['pause', rest, () => s.pause()], ['loadout', rest, () => s.loadout(() => {})], ['map', rest, () => s.map(() => {})],
    ['broker', rest, () => s.broker()], ['forge', rest, () => s.forge()], ['draft', draft, () => s.draft()], ['boon', boon, () => s.boon()],
  ] // prettier-ignore
  for (const [name, G, make] of pages) {
    app.G = G ? (JSON.parse(JSON.stringify(G)) as GameState) : { profile: app.G.profile, run: null }
    app.nav.reset(make())
    audit(name)
  }
})

test('U a new save offers only what can be done', () => {
  expect(keys()).toContain('begin')
  expect(keys()).not.toContain('resume')
  expect(keys()).not.toContain('quantum')
  expect(keys()).not.toContain('quit')
  expect(words()).toMatch(/No descent yet/)
})
test('U abandoning a descent asks first, starts on Cancel and changes nothing when cancelled', async () => {
  app.G = when('limbo', (G) => G.run!.ord === 2 && G.run!.p.sup !== null)
  app.toTitle()
  const before = JSON.stringify(app.G)
  await click('begin')
  expect(app.nav.top?.id).toBe('confirm')
  expect((document.activeElement as HTMLElement).dataset.key).toBe('no')
  audit('confirm')
  app.nav.back()
  expect(app.nav.top?.id).toBe('title')
  expect((document.activeElement as HTMLElement).dataset.key).toBe('begin')
  expect(JSON.stringify(app.G)).toBe(before)
})
test('U pages below the top one cannot be reached', async () => {
  await click('settings')
  const [under, over] = document.querySelectorAll('#menu > .screen')
  expect(under!.hasAttribute('inert')).toBe(true)
  expect(over!.hasAttribute('inert')).toBe(false)
})
test('U settings preview at once, Cancel restores them and Save stores them', async () => {
  const was = app.settings.master
  await click('settings')
  const all = async () => {
    // The sound page holds the sliders.
    while (!top().querySelector('[data-key=master]')) {
      app.nav.tab(1)
      await flush()
    }
  }
  await all()
  get('master').focus()
  app.nav.move('left')
  expect(get('master').getAttribute('aria-valuenow')).toBe(String(was - 5))
  app.nav.back()
  await flush()
  expect(app.nav.top?.id).toBe('keep')
  await click('no')
  expect(app.settings.master).toBe(was)
  app.nav.reset(app.screens.settings())
  await all()
  get('master').focus()
  app.nav.move('left')
  await click('save')
  expect(app.settings.master).toBe(was - 5)
  const again = await app.store.load(app.slot)
  expect(again).toMatchObject({ status: 'ok', env: { payload: { settings: { master: was - 5 } } } })
})
test('U text from a file is shown as text, never as markup', () => {
  const pack = { schema: 1, id: '<img src=x onerror=alert(1)>', version: '1', rooms: [{}] } as unknown as Pack
  app.packs = [pack]
  for (let i = 0; i < 6; i++) {
    app.nav.reset(app.screens.settings(i))
    if (!words().includes('<img')) continue
    expect(top().querySelector('img')).toBeNull()
    return
  }
  throw new Error('The pack is not listed anywhere')
})
test('U a pack can be switched for the rooms ahead without touching the descent', async () => {
  const pack = JSON.parse(readFileSync('tools/fixtures/packs/side-streets.json', 'utf8')) as Pack
  app.G = when('limbo', (G) => G.run!.ord === 2 && G.run!.p.sup !== null)
  app.packs = [pack]
  const page = async () => {
    for (let i = 0; i < 6; i++) {
      app.nav.reset(app.screens.settings(i))
      if (keys().includes('pack-side-streets')) return
    }
    throw new Error('No pack page')
  }
  await page()
  const rooms = JSON.stringify(app.G.run!.rooms)
  await click('pack-side-streets')
  expect(app.nav.top?.id).toBe('confirm')
  expect((document.activeElement as HTMLElement).dataset.key).toBe('no')
  await click('yes')
  expect(app.G.run!.route).toContain('side-streets/lust.lesson')
  expect(JSON.stringify(app.G.run!.rooms)).toBe(rooms)
  expect(app.settings.packs).toEqual(['side-streets'])
  expect(get('drop-side-streets').getAttribute('aria-disabled')).toBe('true')
  const x = await app.store.load(app.slot)
  expect(x.status === 'ok' && !x.stranded && x.env.payload.settings.packs).toEqual(['side-streets'])
})
test('U a refused purchase changes nothing and a rapid double press pays once', async () => {
  app.G = when('limbo', (G) => C.rooms[G.run!.rooms[G.run!.ord]!.tid]!.role === 'sanctuary' && G.run!.p.sup !== null)
  app.G.profile.secured = 0
  app.nav.reset(app.screens.broker())
  const poor = JSON.stringify(app.G.profile)
  const row = () =>
    [...top().querySelectorAll<HTMLElement>('[data-key]')].find((e) => /^(u|buy|rank)/.test(e.dataset.key!))
  row()!.click()
  await flush()
  expect(JSON.stringify(app.G.profile)).toBe(poor)
  app.G.profile.secured = 100000
  app.nav.reset(app.screens.broker())
  const cost = () => 100000 - app.G.profile.secured
  const e = row()!
  e.click()
  e.click()
  await flush()
  if (app.nav.top?.id === 'confirm') {
    const y = get('yes')
    y.click()
    y.click()
    await flush()
  }
  const bought = app.G.profile.ranks.reduce((a: number, b) => a + b, 0)
  expect(bought).toBe(1)
  expect(cost()).toBeGreaterThan(0)
})
test('U a failed save is reported with a retry and an export', async () => {
  app.G = when('limbo', (G) => G.run!.ord === 2 && G.run!.p.sup !== null)
  store.fail = 'temp'
  expect(await app.commit()).toBe(false)
  await flush()
  expect(app.nav.top?.id).toBe('saveError')
  audit('save error')
  expect(keys()).toEqual(expect.arrayContaining(['retry', 'export', 'undo']))
  store.fail = ''
  await click('retry')
  expect(app.nav.has('saveError')).toBe(false)
})
