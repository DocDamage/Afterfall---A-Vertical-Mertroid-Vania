import { dispatches, resultOf, epilogue, closed } from '../abyss/road/mail.ts'
import { stageHere } from '../abyss/road/road.ts'
import { CIRCLE } from '../abyss/words.ts'
import { halls, westDone, eastDone, cloisters, westTask } from '../abyss/road/passages.ts'
import { techniques } from '../abyss/road/techniques.ts'
import { oddities, elements, emptyLedger, equipment, level, monster, slots } from '../abyss/road/ledger.ts'
import { castleMap } from './atlas.ts'
import { ending as courierEnding } from '../abyss/letters.ts'
import type { App } from '../app/app.ts'
import { assign, clash, defaults, type Bind, type Context, type Settings } from '../app/settings.ts'
import { checkPack } from '../content/load.ts'
import type { Pack, BaseWeapon } from '../content/schema.ts'
import { baseContent } from '../content/base.ts'
import { arsenal } from '../unbound/modes.ts'
import { isOwn, isRelic } from '../unbound/state.ts'
import { armory, isExtra } from '../afterfall/state.ts'
import { EXTRA_ACTIONS, type Control } from '../input/frame.ts'
import { bankable, checkEquip, echoPlace, equipCost, placeName, type Summary } from '../meta/commands.ts'
import { CIRCLES, tetherOrd } from '../meta/profile.ts'
import { SLOTS, type SlotId } from '../save/envelope.ts'
import { EFFECTS } from '../sim/draft.ts'
import { geoFor, weaponPower } from '../sim/kit.ts'
import { depthOf } from '../sim/shade.ts'
import { capacity, derive, price } from '../sim/stats.ts'
import type { Draft, RelicRef } from '../sim/types.ts'
import { floorLabel, REAPER_ORD, refAt } from '../world/route.ts'
import { proveInWorker } from '../app/prove.ts'
import notices from '../content/notices.json' with { type: 'json' }
import { circleOrd, isShaft } from '../abyss/state.ts'
import { picture, treasureArt, art, EFFECT_ART, h, RELIC_ART } from './dom.ts'
import { STORY } from './hud.ts'
import { makeButton, type ButtonOptions, type Screen } from './nav.ts'
import { ACTION, DURATION, ENEMY, keyName, LESSONS, MENUS, METRES, NUM, T } from './text.ts'

function gearArt(id: string, size: number) {
  const index = oddities.indexOf(id)
  if (index >= 0) return treasureArt(index, size)
  const images: Record<string, number> = {
    widow: 4,
    bell: 2,
    fang: 17,
    thorn: 11,
    star: 18,
    glass: 21,
    ash: 1,
    crown: 11,
    mask: 1,
    shell: 19,
    veil: 3,
    silk: 3,
    wind: 20,
    luck: 14,
    magnet: 15,
    parry: 19,
    tithe: 13,
    seal: 23,
  }
  return treasureArt(images[id] ?? 21, size)
}
type Kid = Node | string | null | false | undefined | Kid[]
const WEAPONS: BaseWeapon[] = ['scythe', 'fangs', 'cleaver', 'whip']
const RUNG = ['surface', ...CIRCLES, 'nadir'] as const

/** Builds every menu. Each method returns a screen; the app decides when it opens. */
export class Screens {
  private app: App
  btn: (o: ButtonOptions, act: () => void) => HTMLButtonElement
  constructor(app: App) {
    this.app = app
    this.btn = makeButton(app.nav)
  }
  private get C() {
    return this.app.C
  }
  private get P() {
    return this.app.G.profile
  }

  // Shared pieces

  panel(title: string, cls: string, side: Kid, body: Kid[], foot: Kid[] = []) {
    return h(
      'section',
      { class: `panel ${cls}`, 'aria-label': title },
      h('header', null, h('h2', null, title), side as Node),
      ...(body as Node[]),
      foot.length ? h('footer', null, ...(foot as Node[])) : null,
    )
  }
  back(label: string = T.back, act?: () => void) {
    return this.btn({ key: 'back', label }, act ?? (() => this.app.nav.top?.back()))
  }
  list(...kids: Kid[]) {
    return h('div', { class: 'scroll col' }, ...(kids as Node[]))
  }
  facts(rows: [string, Kid][]) {
    return h('dl', null, ...rows.flatMap(([a, b]) => [h('dt', null, a), h('dd', null, b as Node)]))
  }
  tabs(names: string[], at: number, go: (i: number) => void) {
    return h('div', { class: names.length > 6 ? 'tabs many' : 'tabs', role: 'tablist' }, this.app.menuGlyph('prev'), ...names.map((n, i) => {
      const b = h('button', { type: 'button', class: `tab ${i === at ? 'on' : ''}`, role: 'tab', 'aria-selected': String(i === at), tabindex: '-1' }, n)
      b.addEventListener('click', () => go(i))
      return b
    }), this.app.menuGlyph('next')) // prettier-ignore
  }
  confirm(title: string, lines: string[], yes: string, act: () => void, danger = true): Screen {
    const nav = this.app.nav
    return {
      id: 'confirm', over: true, first: 'no', back: () => nav.pop('confirm'),
      build: () => this.panel(title, 'slim', null, lines.map((l) => h('p', null, l)), [
        this.btn({ key: 'no', label: T.cancel }, () => nav.pop('confirm')),
        this.btn({ key: 'yes', label: yes, danger }, () => {
          nav.pop('confirm')
          act()
        }),
      ]),
    } // prettier-ignore
  }
  note(title: string, lines: string[]): Screen {
    const nav = this.app.nav
    return {
      id: 'note', over: true, first: 'ok', back: () => nav.pop('note'),
      build: () => this.panel(title, 'slim', null, lines.map((l) => h('p', null, l)), [this.btn({ key: 'ok', label: 'Close' }, () => nav.pop('note'))]),
    } // prettier-ignore
  }

  // Startup and faults

  boot(): Screen {
    return {
      id: 'boot',
      back: () => {},
      build: () => h('div', { class: 'boot', 'aria-label': T.boot }, h('h2', null, T.boot), h('i', { class: 'spin' })),
    }
  }
  noStorage(): Screen {
    const { app } = this
    return {
      id: 'noStorage', first: 'retry', back: () => {},
      build: () => this.panel(T.noStore, 'slim', null, [
        h('p', null, 'This browser refused storage for the game. You can still play, and export your save before you leave.'),
        this.btn({ key: 'retry', label: T.retry }, () => location.reload()),
        this.btn({ key: 'play', label: T.playAnyway }, () => void app.playVolatile()),
        this.btn({ key: 'import', label: 'Import a save for this session' }, async () => {
          const text = await this.pick()
          if (!text) return
          await app.playVolatile()
          await this.previewImport(1, text)
        }),
      ]),
    } // prettier-ignore
  }
  fault(why: string): Screen {
    const { app } = this
    return {
      id: 'fault', first: 'export', back: () => {},
      build: () => this.panel('The bell cracked', 'slim', null, [
        h('p', null, 'Something went wrong and play has stopped. Your last durable save is untouched.'), h('p', { class: 'quiet' }, why),
      ], [
        this.btn({ key: 'export', label: 'Export this session' }, () => void app.exportPending()),
        this.btn({ key: 'reload', label: 'Restart the game' }, () => location.reload()),
      ]),
    } // prettier-ignore
  }
  saveError(why: string): Screen {
    const { app } = this
    return {
      id: 'saveError', over: true, first: 'retry', back: () => {},
      build: () => this.panel('Progress was not saved', 'slim', null, [
        h('p', null, why), h('p', { class: 'quiet' }, 'Play is paused. Your previous save is still valid, and nothing has been charged twice.'),
      ], [
        this.btn({ key: 'retry', label: T.retry }, async () => {
          app.nav.pop('saveError')
          if (await app.commit()) app.hud.toast('Progress saved')
        }),
        this.btn({ key: 'export', label: 'Export pending progress' }, () => void app.exportPending()),
        this.btn({ key: 'undo', label: 'Return to last save', danger: true }, () =>
          app.nav.push(this.confirm('Return to the last save?', ['Everything since that save will be lost.'], 'Return', () => void app.rollback()))),
      ]),
    } // prettier-ignore
  }
  artError(file: string): Screen {
    const { app } = this
    return {
      id: 'artError', over: true, first: 'retry', back: () => {},
      build: () => this.panel('The next room will not open', 'slim', null, [h('p', null, 'Part of the artwork could not be loaded. You are at a safe point.'), h('p', { class: 'quiet' }, file)], [
        this.btn({ key: 'retry', label: T.retry }, () => {
          app.view.assets.retry()
          app.nav.pop('artError')
        }),
        this.btn({ key: 'suspend', label: 'Suspend and return' }, () => void app.suspend()),
      ]),
    } // prettier-ignore
  }

  // Title and slots

  title(): Screen {
    const { app } = this
    return {
      id: 'title',
      first: app.G.run ? 'resume' : 'begin',
      back: () => {},
      ...(app.settings.living.front === 'village' && app.world.life ? { scene: '' } : {}),
      build: () => {
        const p = this.P
        const R = app.G.run
        const go = () => {
          if (R || app.stranded || (app.deep.on && app.G.af?.ab?.atlas))
            app.nav.push(
              this.confirm(
                app.deep.on ? 'Replace this campaign?' : T.abandon,
                R
                  ? [
                      placeName(this.C, R),
                      app.deep.on
                        ? 'This replaces the current campaign in this slot.'
                        : `${NUM(R.pouch)} shards are carried.`,
                    ]
                  : [
                      app.stranded
                        ? 'It belongs to a different content pack.'
                        : 'This replaces the finished campaign in this slot.',
                    ],
                app.deep.on ? 'New campaign' : 'Abandon',
                start,
              ),
            )
          else start()
        }
        const start = () => {
          const first = !p.tethers.length && !p.bestDepth && !p.echo
          const go = () => void app.begin({ mode: 'campaign', start: 0 })
          if (first && app.after.canSchool && !p.hints.includes('school')) app.nav.push(app.after.ui.welcome(go))
          else if (first || app.deep.on) go()
          else app.nav.push(this.prepare('campaign'))
        }
        const rows: Kid[] = [
          R &&
            this.btn({ key: 'resume', label: T.proceed, note: placeName(this.C, R).split(' · ')[0] }, () =>
              app.resume(),
            ),
          this.btn({ key: 'begin', label: app.deep.on ? 'New campaign' : T.begin }, go),
          !app.deep.on &&
            p.quantum &&
            this.btn({ key: 'quantum', label: T.quantum, note: p.bestFloor ? `Best floor ${p.bestFloor}` : '' }, () => {
              const open = () => app.nav.push(this.prepare('quantum'))
              if (R) app.nav.push(this.confirm(T.abandon, [placeName(this.C, R)], 'Abandon', open))
              else open()
            }),
          app.after.canSchool &&
            this.btn(
              {
                key: 'school',
                label: 'The couriers’ school',
                note: p.hints.includes('school.tower') ? '' : 'Learn every move',
              },
              () => app.nav.push(app.after.ui.halls(() => app.nav.pop('halls'))),
            ),
          this.btn({ key: 'slots', label: T.slots }, () => app.nav.push(this.slots())),
          ...(app.deep.on ? [] : this.beyond()),
          this.btn({ key: 'settings', label: T.settings }, () => app.nav.push(this.settings())),
          this.btn({ key: 'credits', label: T.credits }, () => app.credits(() => app.world.hymn())),
          app.platform.desktop && this.btn({ key: 'quit', label: T.quit }, () => void app.quit()),
        ]
        const name = T.title
        const [firstLine, secondLine] = name.split(' : ')
        return h('div', { 'aria-label': name },
          h('div', { class: 'logo' }, h('h1', { 'aria-label': name }, firstLine, h('span', { class: 'colon' }, ' : '), h('span', { class: 'subtitle' }, secondLine)), h('p', { class: 'sub' }, 'A letter for the keeper below')),
          h('div', { class: `list scroll col ${rows.filter(Boolean).length > 8 ? 'dense' : ''}` }, ...(rows as Node[])),
          h('div', { class: 'foot' }, h('div', null, `Slot ${app.slot}`), R ? h('div', null, placeName(this.C, R)) : null, h('div', { class: 'quiet' }, p.bestDepth ? `Deepest descent ${METRES(p.bestDepth)}` : 'No descent yet'),
            app.stranded ? h('div', { class: 'hurt' }, 'A saved descent needs its content pack') : null),
        ) // prettier-ignore
      },
    }
  }

  /** Expansion entries of the title: open attempts, challenges and the Station. */
  private beyond(): Kid[] {
    const { app } = this
    const k = app.full ? app.G.af : undefined
    if (!k) return []
    const ui = app.after.ui
    const pop = (id: string) => () => app.nav.pop(id)
    const known = app.G.profile.bestDepth > 0 || app.G.profile.bossClears.length > 0 || app.G.profile.clears > 0
    return [
      ...app.after.open.map((m) =>
        this.btn({ key: `go-${m}`, label: `Continue ${ui.modeName(m)}` }, () => void app.after.resumeMode(m)),
      ),
      known && this.btn({ key: 'board', label: 'Challenges' }, () => app.nav.push(ui.board(pop('board')))),
      known &&
        this.btn({ key: 'archive', label: 'Archive' }, () =>
          app.nav.push(k.letter === 1 ? ui.archive(pop('archive')) : this.journal()),
        ),
      k.letter === 1
        ? this.btn({ key: 'station', label: 'The Last Station' }, () => void app.after.startVisit())
        : known &&
          this.btn({ key: 'letter', label: 'A sealed letter' }, () => app.nav.push(ui.letter(pop('letter'), true))),
    ]
  }
  /** Older copies of a slot: rotating snapshots and the untouched save from before the expansion. */
  private copies(s: SlotId): Screen {
    const { app } = this
    const pop = () => app.nav.pop('copies')
    let list: { text: string; at: string; name: string }[] | null = null
    void (async () => {
      const day = (at: string) => (at ? new Date(at).toLocaleString() : 'Unknown time')
      const snaps = await app.store.snapshots(s).catch(() => [])
      const first = await app.store.original(s).catch(() => null)
      const prior = await app.store.prior(s).catch(() => null)
      const shallow = await app.store.shallow(s).catch(() => null)
      const at = (t: string) => {
        try {
          return String((JSON.parse(t) as { savedAtUtc?: string }).savedAtUtc ?? '')
        } catch {
          return ''
        }
      }
      list = [
        ...snaps.map((x) => ({ text: x.text, at: day(x.at), name: 'Snapshot' })),
        ...(shallow ? [{ text: shallow, at: day(at(shallow)), name: 'Save from before the Abyss' }] : []),
        ...(prior ? [{ text: prior, at: day(at(prior)), name: 'Save from before Unbound' }] : []),
        ...(first ? [{ text: first, at: day(at(first)), name: 'Save from before Afterfall' }] : []),
      ]
      if (app.nav.top?.id === 'copies') app.nav.refresh()
    })()
    return {
      id: 'copies', first: 'back', back: pop,
      build: () => this.panel(`Copies of slot ${s}`, '', null, [
        h('p', { class: 'quiet' }, 'The game keeps up to three snapshots, taken at least ten minutes apart, and an exact copy of a save from before Afterfall, the Living World, Unbound and the Abyss. Restoring one replaces the slot only after you confirm it.'),
        list === null ? h('p', null, T.loading) : list.length ? this.list(...list.map((x, i) => h('div', { class: 'row' },
          this.btn({ key: `use${i}`, label: x.name, note: x.at }, () => void this.previewImport(s, x.text)),
          this.btn({ key: `save${i}`, label: T.export, cls: 'mini' }, async () => {
            if (await app.platform.saveText(`go-to-hell-slot-${s}-copy-${i + 1}.json`, x.text)) app.hud.toast('Copy exported')
          })))) : h('p', null, 'No copies yet. The first one is taken with the next save.'),
      ], [this.back(T.back, pop)]),
    } // prettier-ignore
  }
  /** State of the optional cloud. Without a provider it only explains itself. */
  private cloud(): Screen {
    const { app } = this
    const c = app.cloud
    const pop = () => app.nav.pop('cloud')
    const run = async () => {
      const text = await app.store.exportSlot(app.slot)
      const r = await c.sync(app.lib, app.slot, text)
      if (r.verdict === 'remote' && r.remote) return this.previewImport(app.slot, r.remote)
      if (r.verdict === 'split' && r.remote) return app.nav.push(this.split(text, r.remote))
      if (r.verdict === 'recover' && r.remote)
        app.hud.toast('The cloud copy is damaged. The save here was not changed.')
      app.nav.refresh()
    }
    const words = {
      off: 'Off',
      idle: 'Up to date',
      busy: 'Working',
      waiting: 'Waiting for a connection',
      split: 'Two different saves',
      damaged: 'The cloud copy is damaged',
    }
    return {
      id: 'cloud', over: true, first: 'back', back: pop,
      build: () => this.panel('Cloud saves', 'slim', null, [
        this.facts([['State', words[c.state]]]), c.reason ? h('p', null, c.reason) : null,
        h('p', { class: 'quiet' }, 'Saves always work on this device. A cloud copy is never merged and never replaces a save without your answer.'),
      ], [this.btn({ key: 'sync', label: 'Compare now', why: c.on ? undefined : c.reason }, () => void run()), this.back(T.back, pop)]),
    } // prettier-ignore
  }
  /** Two histories that share no ancestor. Both can be exported before one is chosen. */
  private split(here: string | null, there: string): Screen {
    const { app } = this
    const pop = () => app.nav.pop('split')
    const out = (name: string, t: string) => () => void app.platform.saveText(name, t)
    return {
      id: 'split', over: true, first: 'both', back: pop,
      build: () => this.panel('Two different saves', '', null, [
        h('p', null, 'This device and the cloud hold separate histories. They cannot be joined. Nothing has been changed yet.'),
      ], [
        this.btn({ key: 'both', label: 'Keep both for now' }, pop),
        here ? this.btn({ key: 'here', label: 'Export this device' }, out('go-to-hell-this-device.json', here)) : null,
        this.btn({ key: 'there', label: 'Export the cloud copy' }, out('go-to-hell-cloud.json', there)),
        this.btn({ key: 'use', label: 'Use the cloud copy here' }, () => { pop(); void this.previewImport(app.slot, there) }),
      ]),
    } // prettier-ignore
  }

  slots(): Screen {
    const { app } = this
    const nav = app.nav
    return {
      id: 'slots', first: `slot${app.slot}`, back: () => nav.pop('slots'),
      build: () => this.panel(T.slots, 'wide', null, [
        h('div', { class: 'three' }, ...SLOTS.map((s) => {
          const x = app.slots[s]
          const ok = x?.status === 'ok' ? x.env : null
          const p = ok?.payload.profile
          const run = ok?.payload.run
          return h('div', { class: `card ${s === app.slot ? 'sel' : ''}` },
            h('h3', null, `Slot ${s}`),
            p && ok ? this.facts([
              ['Last played', ok.savedAtUtc ? new Date(ok.savedAtUtc).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—'],
              ['Deepest', METRES(p.bestDepth)], ['Bells', `${p.bossClears.filter((b) => (CIRCLES as readonly string[]).includes(b)).length} of 9`],
              ['Play time', DURATION(p.timePlayed * 120)], ['Secured', NUM(p.secured)],
              ['Descent', x?.status === 'ok' && x.stranded ? 'Needs a pack' : run ? 'Suspended' : 'None'],
            ]) : h('p', { class: 'quiet' }, x?.status === 'damaged' ? 'This save is damaged. A copy was set aside.' : x?.status === 'newer' ? 'Saved by a newer version.' : T.emptySlot),
            this.btn({ key: `slot${s}`, label: s === app.slot ? 'Selected' : 'Select', on: s === app.slot, why: x?.status === 'newer' ? 'Update the game to use this slot.' : undefined }, async () => {
              await app.select(s)
              nav.reset(this.title())
            }),
            this.btn({ key: `out${s}`, label: T.export, why: ok || (x && 'text' in x && x.text) ? undefined : 'Nothing to export.' }, async () => {
              const text = (await app.store.exportSlot(s)) ?? (x && 'text' in x ? x.text : null)
              if (text && (await app.platform.saveText(`go-to-hell-slot-${s}.json`, text))) app.hud.toast(`Slot ${s} exported`)
            }),
            this.btn({ key: `in${s}`, label: T.import }, async () => {
              const text = await this.pick()
              if (text) await this.previewImport(s, text)
            }),
            app.full ? this.btn({ key: `old${s}`, label: 'Older copies' }, () => nav.push(this.copies(s))) : null,
            this.btn({ key: `reset${s}`, label: 'Reset', danger: true, why: !x || x.status === 'empty' ? 'Already empty.' : undefined }, () =>
              nav.push(this.confirm(`Erase slot ${s}, its run and its Echo?`, ['This cannot be undone. Export it first if you may want it back.'], 'Erase', async () => {
                await app.store.reset(s, ok ? ok.payload.settings : defaults())
                await this.reload(s, `Slot ${s} erased`)
              }))),
          )
        })),
      ], [this.back(), app.full ? this.btn({ key: 'cloud', label: 'Cloud saves', note: app.cloud.on ? '' : 'Off' }, () => nav.push(this.cloud())) : null]),
    } // prettier-ignore
  }
  private async reload(s: SlotId, say: string) {
    const { app } = this
    app.slots[s] = await app.store.load(s)
    if (s === app.slot) await app.select(s)
    app.nav.reset(this.title())
    app.nav.push(this.slots())
    app.hud.toast(say)
  }
  private async pick(): Promise<string | null> {
    try {
      return await this.app.platform.pickText()
    } catch (e) {
      this.app.nav.push(this.note('This file cannot be used', [e instanceof Error ? e.message : String(e)]))
      return null
    }
  }
  private async previewImport(s: SlotId, text: string) {
    const { app } = this
    const r = await app.store.preview(text, s)
    if (!r.ok) return app.nav.push(this.note('This file cannot be used', [r.why]))
    const p = r.env.payload.profile
    app.nav.push(this.confirm(`Replace slot ${s}?`, [
      `From slot ${r.env.slot}, saved ${r.env.savedAtUtc ? new Date(r.env.savedAtUtc).toLocaleString() : 'at an unknown time'}.`,
      `${p.bossClears.length} guardians defeated, ${NUM(p.secured)} shards secured${r.env.payload.run ? ', with a suspended descent' : ''}.`,
      ...r.notes,
    ], 'Replace', async () => {
      await app.store.importInto(s, r.env)
      await this.reload(s, `Slot ${s} replaced`)
    })) // prettier-ignore
  }

  // Prepare

  prepare(mode: 'campaign' | 'quantum'): Screen {
    const { app } = this
    const nav = app.nav
    const p = this.P
    const starts = () => {
      if (mode === 'quantum') {
        const e = p.echo?.mode === 'quantum' ? p.echo : null
        return [
          {
            key: 'q0',
            label: 'First floor',
            note: 'Loop +1',
            ord: 0,
            seed: undefined as number | undefined,
            why: undefined as string | undefined,
            seal: false,
          },
          ...(e
            ? [
                {
                  key: 'qe',
                  label: 'Recover floor',
                  note: `${echoPlace(this.C, e)} · ${NUM(e.pouch)} shards`,
                  ord: e.ord,
                  seed: e.seed as number | undefined,
                  why: undefined as string | undefined,
                  seal: false,
                },
              ]
            : []),
        ]
      }
      const e = p.echo?.mode === 'campaign' ? p.echo : null
      return ['surface', ...CIRCLES]
        .flatMap((w, i) => {
          const open = w === 'surface' || p.tethers.includes(w)
          const o = tetherOrd(w)
          const pin =
            e && (isShaft(e.ord) ? CIRCLES[circleOrd(e.ord)] === w : e.ord >= o && e.ord < (o === 0 ? 1 : o + 5))
          const row = {
            key: w,
            label: this.C.worlds[w]!.name,
            note: pin ? 'Echo waits here' : this.C.worlds[w]!.title,
            ord: o,
            seed: undefined,
            why: open ? undefined : 'Ring a bell inside this circle first.',
            seal: false,
          }
          // In the shaft the last broken seal of a circle is a place to begin as well.
          const seal = i ? app.deep.seal(i - 1) : null
          return seal ? [row, { ...row, ...seal, key: `${w}-seal`, why: undefined, seal: true }] : [row]
        })
        .concat(
          app.full && app.deep.on && app.G.af?.ab?.atlas?.world
            ? [
                {
                  key: 'again',
                  label: 'The world you finished',
                  note: 'Seals open, guardians down',
                  ord: 0,
                  seed: undefined,
                  why: undefined,
                  seal: false,
                },
              ]
            : [],
        )
    }
    const scene = mode === 'quantum' ? 'nadir' : 'tower'
    let at = starts().findLast((s) => !s.why && s.note.startsWith('Echo'))?.key ?? starts()[0]!.key
    let seed = crypto.getRandomValues(new Uint32Array(1))[0]!
    const k = app.full ? app.G.af : undefined
    const ub = k?.ub?.on && app.unbound ? k.ub : null
    const own = ub ? arsenal(app.G) : k ? armory(app.G) : (p.weapons as string[])
    let weapon: string =
      ub?.first && own.includes(ub.first) ? ub.first : k?.primary && own.includes(k.primary) ? k.primary : p.weapon
    const other = ub?.second || k?.reserve || ''
    let second: string = own.includes(other) && other !== weapon ? other : ''
    let expanded = !!k
    const arms = k ? [...WEAPONS, ...own.filter((w) => isExtra(w) || isRelic(w))] : WEAPONS
    const rules = (ub ? app.unbound : app.full) ?? this.C
    let equip = p.equip.map((e) => ({ ...e }))
    return {
      id: 'prepare', first: 'start', scene, back: () => nav.pop('prepare'),
      ...(p.quantum ? { tab: () => {
        nav.pop('prepare')
        nav.push(this.prepare(mode === 'campaign' ? 'quantum' : 'campaign'))
      } } : {}),
      build: () => {
        const list = starts()
        const cur = list.find((s) => s.key === at)!
        const why = checkEquip(this.C, app.G, equip)
        return this.panel('Prepare', 'wide', p.quantum ? this.tabs(['Campaign', 'Quantum'], mode === 'campaign' ? 0 : 1, () => nav.top?.tab?.(1)) : null, [
          h('div', { class: 'two' },
            h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Begin from'), ...list.map((s) =>
              this.btn({ key: s.key, label: s.label, note: s.note, on: s.key === at, why: s.why }, () => {
                at = s.key
                nav.refresh()
              }))),
            h('div', { class: 'scroll col', 'data-column': '' },
              k && mode === 'quantum' && cur.key !== 'qe' ? h('h3', null, 'Worlds') : null,
              ...(k && mode === 'quantum' && cur.key !== 'qe' ? [
                this.btn({ key: 'expanded', label: 'Expanded', note: 'Thirteen worlds', on: expanded }, () => { expanded = true; nav.refresh() }),
                this.btn({ key: 'classic', label: 'Classic', note: 'Three worlds', on: !expanded }, () => { expanded = false; nav.refresh() }),
              ] : []),
              h('h3', null, k ? 'First weapon' : 'Weapon'), ...arms.map((w) => {
                const d = rules.weapons[w as BaseWeapon]
                return this.btn({ key: `w-${w}`, label: d.name, note: `Damage ${d.damage}`, on: weapon === w, why: own.includes(w) ? undefined : `Forge at a Sanctuary for ${NUM(d.cost)} shards.` }, () => {
                  if (second === w) second = weapon
                  weapon = w
                  nav.refresh()
                })
              }),
              ...(k && own.length > 1 ? [h('h3', null, 'Second weapon'), this.btn({ key: 'x-', label: 'None', on: !second }, () => { second = ''; nav.refresh() }), ...own.filter((w) => w !== weapon).map((w) =>
                this.btn({ key: `x-${w}`, label: rules.weapons[w as BaseWeapon].name, on: second === w }, () => { second = w; nav.refresh() }))] : []),
              ...this.relics(equip, (e) => {
                equip = e
                nav.refresh()
              }),
              h('div', { class: 'row spread quiet' }, h('label', { for: 'seed' }, mode === 'quantum' && cur.seed !== undefined ? `Seed ${cur.seed}` : 'Descent seed'),
                cur.seed !== undefined ? null : this.seedBox(seed, (v) => (seed = v))),
            )),
        ], [
          this.btn({ key: 'start', label: 'Start', note: cur.label, why: why || cur.why }, async () => {
            const arm = k ? ({ type: 'af', do: 'slots', primary: weapon, reserve: second } as const) : ({ type: 'weapon', id: weapon as BaseWeapon } as const)
            for (const c of [arm, { type: 'relics', equip } as const]) {
              const keep = app.G.run
              app.G.run = null
              const { applyCommand } = await import('../meta/commands.ts')
              applyCommand(app.G, c, rules)
              app.G.run = keep
            }
            const wide = cur.key === 'qe' ? this.wideEcho() : expanded
            if (cur.key === 'again') return void (await app.deep.road.again())
            await app.begin({ mode, start: cur.ord, seed: cur.seed ?? seed, ...(k && mode === 'quantum' && wide ? { af: { expanded: true } } : cur.seal ? { af: { seal: true } } : {}) })
          }),
          this.back(),
        ])
      },
    } // prettier-ignore
  }
  /** True when the waiting Echo fell in the expanded Quantum, whose floors follow another order. */
  private wideEcho() {
    const e = this.P.echo
    if (!this.app.full || e?.mode !== 'quantum') return false
    return refAt(this.app.full, 'quantum', e.seed, [], e.ord)?.tid !== e.tid
  }
  private seedBox(v: number, set: (v: number) => void) {
    const i = h('input', {
      class: 'seed',
      id: 'seed',
      inputmode: 'numeric',
      maxlength: '10',
      value: String(v),
      'data-key': 'seed',
      'aria-label': 'Descent seed',
    })
    i.addEventListener('input', () => {
      i.value = i.value.replace(/\D/g, '')
      set(Math.min(0xffffffff, Number(i.value || 0)) >>> 0)
    })
    return i
  }
  /** Relic rows with cost, point meter and the reversed version once unlocked. */
  relics(eq: RelicRef[], set: (e: RelicRef[]) => void, locked = ''): HTMLElement[] {
    const p = this.P
    const cap = capacity(p.bossClears)
    const used = equipCost(this.C, eq)
    const rows = this.C.catalog.relics.map((r) => {
      const has = p.relics.includes(r.id)
      const on = eq.find((e) => e.id === r.id)
      const cond =
        (
          { start: '', firstAltar: 'Accept an altar’s bargain.', firstRecovery: 'Recover an Echo.' } as Record<
            string,
            string
          >
        )[r.unlock] ?? `Defeat the guardian of ${this.C.worlds[r.unlock]?.name}.`
      const main = this.btn({
        key: `r${r.id}`, label: r.name, note: `${r.cost} pt`, on: !!on, icon: has ? art(RELIC_ART[r.id]!, 48) : art('lock', 48),
        why: !has ? cond : locked || (!on && used + r.cost > cap ? `Needs ${used + r.cost} points, ${cap} available. ${r.effect}.` : undefined),
      }, () => set(on ? eq.filter((e) => e.id !== r.id) : [...eq, { id: r.id, taint: false }])) // prettier-ignore
      if (has && !main.getAttribute('aria-disabled'))
        main
          .querySelector('.lab')!
          .append(
            h(
              'small',
              { class: 'why' },
              r.id === 1 && on?.taint
                ? 'Restores a dash, 30% bounce speed, 35% bounce damage, 24 ticks less protection'
                : `${r.effect}${on?.taint && r.id !== 1 ? '. +10% damage, 12 ticks less protection' : ''}`,
            ),
          )
      if (!has || !on || !p.tainted || locked) return main
      return h(
        'div',
        { class: 'row' },
        main,
        this.btn({ key: `t${r.id}`, label: 'Reversed', on: on.taint, cls: 'mini' }, () =>
          set(eq.map((e) => (e.id === r.id ? { ...e, taint: !e.taint } : e))),
        ),
      )
    })
    return [h('h3', null, 'Relics ', h('span', { class: 'quiet num' }, `${used} of ${cap} points`)), ...rows]
  }

  // Pause and its pages

  letters(): Screen {
    const app = this.app,
      nav = app.nav,
      back = () => nav.pop('deadletters')
    const ledger = () => app.G.af!.ab!.atlas!.ledger ?? emptyLedger()
    let n = dispatches.findIndex((_, i) => ledger().feats.includes('mail.' + i) && !resultOf(ledger(), i))
    if (n < 0)
      n = Math.max(
        0,
        dispatches.findIndex((_, i) => ledger().feats.includes('mail.' + i)),
      )
    return {
      id: 'deadletters',
      back,
      first: 'letter' + n,
      build: () => {
        const b = ledger(),
          stage = app.G.run!.af!.ab!.sin!.road!.live?.id
        const opened = b.feats.includes('open.' + n),
          result = resultOf(b, n),
          known = b.feats.includes('mail.' + n)
        const [who, title, words, ending] = dispatches[n]!
        const to = halls[n * 6 + 2]!,
          other = halls[n * 6 + 5]!
        const commit = async (id: string) => {
          await app.act({ type: 'af', do: 'abyss', act: 'mail', n, id })
          nav.refresh()
        }
        const decision = (id: string, label: string, note: string, why?: string) =>
          this.btn({ key: id, label, note, why }, () =>
            nav.push(
              this.confirm(
                label + '?',
                [
                  note,
                  id === 'open'
                    ? 'You can still deliver it. An unbroken seal earns 55 more experience.'
                    : 'This decision stays in this save.',
                ],
                label,
                () => void commit(id),
                id === 'burned',
              ),
            ),
          )
        const cards = dispatches.map((row, i) =>
          this.btn(
            {
              key: 'letter' + i,
              label: b.feats.includes('mail.' + i) ? row[1] : 'Undiscovered',
              note: CIRCLES[i]![0]!.toUpperCase() + CIRCLES[i]!.slice(1),
              on: n === i,
            },
            () => {
              n = i
              nav.refresh()
            },
          ),
        )
        const pane = h(
          'div',
          { class: 'card dispatch' },
          treasureArt(23, 70),
          h('h3', null, known ? title : 'A missing letter'),
          !known
            ? h('p', null, 'Search ' + halls[n * 6]!.name + ' or ' + halls[n * 6 + 3]!.name + '.')
            : h(
                'div',
                null,
                h('p', { class: 'brass' }, 'For ' + who.toLowerCase() + ' · ' + to.name),
                opened || result === 'delivered' ? h('p', null, '“' + words + '”') : null,
                result
                  ? h(
                      'p',
                      { class: 'soul' },
                      result === 'delivered'
                        ? ending
                        : result === 'burned'
                          ? 'Burned. The ashes restored your life and Soul.'
                          : 'Misdelivered. A passage opens from the eastern road to the west.',
                    )
                  : h(
                      'div',
                      null,
                      !opened ? decision('open', 'Read', 'Break the wax seal.') : null,
                      decision(
                        'delivered',
                        'Deliver',
                        'Open the cloister and the high balcony.',
                        stage !== to.id
                          ? 'Find the recipient in ' + to.name
                          : Math.hypot(app.G.run!.p.x - 12, app.G.run!.p.y - to.by! - 10.9) > 4
                            ? 'Approach the figure on the east balcony.'
                            : undefined,
                      ),
                      decision(
                        'diverted',
                        'Divert',
                        'Open a hidden crossing.',
                        stage === other.id ? undefined : 'Use the false address in ' + other.name,
                      ),
                      decision('burned', 'Burn', 'Recover all hearts and Soul.'),
                    ),
              ),
        )
        return this.panel(
          'Dead letters',
          'wide',
          null,
          [
            h(
              'p',
              { class: 'quiet' },
              b.feats.includes('verse.8')
                ? 'The white margin is open. Deliver the last letter in Nadir.'
                : b.feats.includes('redpost') && closed(b) >= 3
                  ? 'Return to the highest balcony in the House of Dead Letters. The paper has split.'
                  : 'A note in Ember’s hand · Settle three letters and defeat the Postmaster. Look above his desk.',
            ),
            h('div', { class: 'two' }, this.list(...cards), pane),
          ],
          [this.back('Back', back)],
        )
      },
    }
  }
  wardrobe(slot: number): Screen {
    const app = this.app,
      nav = app.nav,
      back = () => nav.pop('wardrobe')
    return {
      id: 'wardrobe',
      back,
      first: 'none',
      build: () => {
        const b = app.G.af!.ab!.atlas!.ledger ?? emptyLedger()
        const selected = b.worn[slot]!,
          current = equipment[selected]
        const choices = b.bag
          .filter((id) => equipment[id]?.[0] === Math.min(slot, 4))
          .sort((a, b) => equipment[a]![1].localeCompare(equipment[b]![1]))
        const use = async (id: string) => {
          await app.act({ type: 'af', do: 'abyss', act: 'adorn', id, n: slot })
          back()
          nav.refresh()
        }
        const cards = choices.map((id) => {
          const [, name, desc] = equipment[id]!
          return this.btn(
            { key: id, label: name, note: desc, on: selected === id, icon: gearArt(id, 58) },
            () => void use(id),
          )
        })
        return this.panel(
          slots[slot]!,
          'wide',
          null,
          [
            h('p', { class: 'brass' }, current ? current[1] + '   ·   ' + current[2] : 'Nothing equipped'),
            h('div', { class: 'wardrobe-grid' }, ...cards),
          ],
          [this.btn({ key: 'none', label: 'Unequip' }, () => void use('')), this.back('Back', back)],
        )
      },
    }
  }

  gear(page = 0): Screen {
    const app = this.app,
      { nav } = app
    const names = ['Equipment', 'Bestiary', 'Mastery', 'Traveller']
    const go = (n: number) => {
      page = (n + names.length) % names.length
      nav.refresh()
    }
    const back = () => nav.pop('gear')
    return {
      id: 'gear',
      first: 'g0',
      back,
      tab: (d) => go(page + d),
      scrub: (d) => this.scroll(d),
      build: () => {
        const b = app.G.af!.ab!.atlas!.ledger ?? emptyLedger(),
          R = app.G.run!,
          lv = level(b.xp)
        const info = h(
          'div',
          { class: 'card' },
          h('h3', null, 'Level ' + lv),
          this.facts([
            ['Experience', b.xp + (lv < 60 ? ' / ' + 24 * lv * lv : ' · Max')],
            ['Hearts', R.hp + ' / ' + derive(this.C, app.G).maxHp],
            ['Attack', '×' + derive(this.C, app.G).dmg.toFixed(2)],
            ['Discoveries', b.bag.length + ' / ' + Object.keys(equipment).length],
          ]),
          h(
            'p',
            null,
            [
              'Choose a slot to compare finds. Both signets can infuse a blow. Your first item for an empty slot equips automatically. Armaments add a special effect to your current weapon.',
              'Each entry lists the weakness, common treasure and rare armament. The third and twelfth victories guarantee their respective finds.',
              'At six victories, press down, then forward and attack to perform your weapon’s technique. Further victories add damage up to 15%.',
              'Choose who carries the letter. Both travellers keep your exploration, experience and equipment.',
            ][page],
          ),
          page === 3
            ? h(
                'p',
                { class: 'soul' },
                'Ember · “The Postmaster trapped me in a stamp. The bell copied me back into the world, one square of ink at a time. The edges never dried.”',
              )
            : null,
        )
        const entries =
          page === 0
            ? slots.map((label, i) => {
                const choices = ['', ...b.bag.filter((id) => equipment[id]?.[0] === Math.min(i, 4))]
                const entry = equipment[b.worn[i]!]

                return this.btn(
                  {
                    key: 'g' + i,
                    icon: entry ? gearArt(b.worn[i]!, 39) : art('lock', 34),
                    label: label + '   ·   ' + (entry?.[1] ?? 'Empty'),
                    note: entry?.[2] ?? (choices.length > 1 ? 'Choose a treasure' : 'Still undiscovered'),
                  },
                  () => {
                    if (choices.length > 1) nav.push(this.wardrobe(i))
                  },
                )
              })
            : page === 1
              ? Object.entries(b.kills).map(([id, n]) => {
                  const m = monster(id)
                  return h(
                    'div',
                    { class: 'card' },
                    h('h3', null, m.name + '   ×' + n),
                    h(
                      'p',
                      null,
                      'Weak to ' +
                        elements[m.weak] +
                        '   ·   ' +
                        [m.drop, m.rare].map((k) => (b.bag.includes(k) ? '✓ ' : '') + equipment[k]![1]).join(' / '),
                    ),
                  )
                })
              : page === 2
                ? Object.entries(b.mastery).map(([id, n]) =>
                    h(
                      'div',
                      { class: 'card' },
                      h('h3', null, id.toUpperCase() + '   ×' + n),
                      h('p', null, n >= 6 ? techniques[id as keyof typeof techniques] : 6 - n + ' more victories'),
                    ),
                  )
                : ['courier', 'ember'].map((id, i) =>
                    this.btn(
                      {
                        key: 'g' + i,
                        label: i ? 'Ember' : 'The Courier',
                        on: b.hero === id,
                        note: i
                          ? 'Cinder Step · Dash through silver screens and scorch nearby foes.'
                          : 'Keeper of the letter · A longer parry window.',
                      },
                      async () => {
                        await app.act({ type: 'af', do: 'abyss', act: 'hero', id })
                        nav.refresh()
                      },
                    ),
                  )
        return this.panel(
          'Equipment & bestiary',
          'wide',
          null,
          [
            this.tabs(names, page, go),
            h(
              'div',
              { class: 'two' },
              entries.length
                ? this.list(...entries)
                : h(
                    'p',
                    null,
                    page === 2
                      ? 'Defeat enemies with a weapon to record its mastery.'
                      : 'Defeat a creature on the road to start this record.',
                  ),
              info,
            ),
          ],
          [
            ...(R.af?.ab?.sin?.road?.spine
              ? [
                  this.btn({ key: 'arms', label: 'Weapons' }, () =>
                    nav.push(app.free.ui.arsenal(() => nav.pop('arsenal'))),
                  ),
                  this.btn({ key: 'relics', label: 'Relics' }, () => nav.push(this.loadout(() => nav.pop('loadout')))),
                ]
              : []),
            this.back(T.back, back),
          ],
        )
      },
    }
  }
  private campaignPause(): Screen {
    const { app } = this
    const { nav } = app
    const sub = (id: string, title: string, rows: () => Kid[]): Screen => ({
      id,
      back: () => nav.pop(id),
      build: () => this.panel(title, 'slim', null, [this.list(...rows())], [this.back()]),
    })
    return {
      id: 'pause',
      first: 'resume',
      back: () => app.unpause(),
      scene: '',
      build: () => {
        const R = app.G.run!,
          r = R.af!.ab!.sin!.road!,
          k = app.G.af!.ab!.atlas!,
          b = k.ledger ?? emptyLedger()
        const here = stageHere({ R, P: R.p })
        const c =
          here?.c ??
          (isShaft(R.ord)
            ? circleOrd(R.ord)
            : R.ord === 46
              ? 9
              : R.ord === 0
                ? 0
                : Math.min(8, Math.floor((R.ord - 1) / 5)))
        const flag = (done: boolean) => (done ? '✓  ' : '◇  ')
        const name = R.ord === 0 ? 'Village Bridge' : (here?.name ?? CIRCLE[c] ?? 'Nadir')
        const journal = () =>
          sub('journal', 'Journal', () => [
            this.btn({ key: 'mail', label: 'Dead letters', note: closed(b) + ' / 9' }, () => nav.push(this.letters())),
            this.btn({ key: 'gear', label: 'Bestiary' }, () => nav.push(this.gear(1))),
            this.btn({ key: 'mastery', label: 'Weapon mastery' }, () => nav.push(this.gear(2))),
            this.btn({ key: 'stories', label: 'Stories' }, () =>
              nav.push(app.deep.road.book(() => nav.pop('road'), 2)),
            ),
          ])
        const system = () =>
          sub('system', 'System', () => [
            this.btn({ key: 'settings', label: 'Settings' }, () => nav.push(this.settings())),
            this.btn({ key: 'controls', label: 'Controls' }, () => nav.push(this.settings(4))),
            this.btn({ key: 'photo', label: 'Photo mode', why: app.after.noPhoto() }, () => {
              app.unpause()
              app.after.photo()
            }),
            this.btn({ key: 'suspend', label: 'Return to title', note: 'Resume here later' }, () => void app.suspend()),
          ])
        return this.panel(name, 'wide', h('span', { class: 'quiet' }, DURATION(R.act)), [
          h(
            'div',
            { class: 'two' },
            this.list(
              this.btn({ key: 'resume', label: 'Resume' }, () => app.unpause()),
              this.btn({ key: 'gear', label: 'Equipment', note: this.C.weapons[R.weapon].name }, () =>
                nav.push(this.gear()),
              ),
              this.btn({ key: 'abilities', label: 'Abilities', note: 'Forms & powers' }, () =>
                nav.push(app.free.ui.arsenal(() => nav.pop('arsenal'), 3)),
              ),
              this.btn({ key: 'map', label: 'Map', note: 'Explore & travel' }, () =>
                nav.push(this.map(() => nav.pop('map'))),
              ),
              this.btn({ key: 'journal', label: 'Journal', note: 'Letters & bestiary' }, () => nav.push(journal())),
              this.btn({ key: 'system', label: 'System' }, () => nav.push(system())),
              ...app.deep.road.aside(),
            ),
            h(
              'div',
              { class: 'card scroll' },
              h('h3', null, (b.hero === 'ember' ? 'Ember' : 'The Courier') + '  ·  Level ' + level(b.xp)),
              this.facts([
                ['Hearts', R.hp + ' / ' + derive(this.C, app.G).maxHp],
                ['Soul', NUM(Math.floor(R.soul))],
                ['Experience', NUM(b.xp)],
                ['Shards', NUM(R.pouch)],
              ]),
              h('h3', null, c === 9 ? 'Nadir' : CIRCLE[c]),
              ...(c < 9 && !r.beaten.includes(c)
                ? [
                    h('p', null, flag(westDone(k, c)) + 'West · ' + halls[c * 6 + 2]!.name),
                    !westDone(k, c) && h('p', { class: 'quiet' }, westTask[c]),
                    h('p', null, flag(eastDone(k, c)) + 'East · ' + cloisters[c]!.name),
                    !eastDone(k, c) && h('p', { class: 'quiet' }, 'Defeat the warden to inherit its art.'),
                  ]
                : [h('p', null, c === 9 ? 'Deliver the last letter.' : 'Guardian defeated')]),
              h('p', { class: 'soul' }, 'Last save · ' + r.saveRoom),
              h('p', { class: 'quiet' }, 'Red arches lead to save rooms. Death restores your last save.'),
            ),
          ),
        ])
      },
    }
  }
  pause(): Screen {
    const { app } = this
    if (app.where === 'drill') return app.after.ui.practice()
    if (app.G.run?.af?.ab?.sin?.road?.spine) return this.campaignPause()
    const nav = app.nav
    const inFight = !!app.G.run?.boss && app.G.run.boss.mode !== 'dead'
    return {
      // A suspended fight stays in sight. Everywhere else the ferry waits.
      id: 'pause', first: 'resume', back: () => app.unpause(), ...(inFight ? { scene: '' } : {}),
      build: () => {
        const R = app.G.run!
        const foe = inFight && R.boss ? [this.C.bosses[R.boss.id]?.name, STORY[R.boss.id]?.phases[R.boss.phase]].filter(Boolean).join(' · ') : ''
        return this.panel('Paused', 'wide', h('span', { class: 'quiet' }, foe || placeName(this.C, R)), [
          h('div', { class: 'two' },
            h('div', { class: 'scroll col', 'data-column': '' },
              this.btn({ key: 'resume', label: T.resume }, () => app.unpause()),
              R.af?.ab?.sin?.road?.bounty !== undefined && app.G.af?.ab?.atlas ? this.btn({key:'traveller',label:'Change traveller',note:app.G.af.ab.atlas.ledger?.hero==='ember'?'Ember':'The Courier'},()=>nav.push(this.gear(3))):null,
              R.af?.ab?.sin?.road?.bounty !== undefined && app.G.af?.ab?.atlas ? this.btn({key:'gear',label:'Equipment & bestiary',note:'Level '+level(app.G.af.ab.atlas.ledger?.xp??0)},()=>nav.push(this.gear())):null,
              R.af?.ab?.sin?.road?.bounty!==undefined&&app.G.af?.ab?.atlas?this.btn({key:'mail',label:'Dead letters',note:closed(app.G.af.ab.atlas.ledger??emptyLedger())+' / 9'},()=>nav.push(this.letters())):null,
              this.btn({ key: 'loadout', label: 'Loadout' }, () => nav.push(this.loadout(() => nav.pop('loadout')))),
              R.af?.ab?.sin ? this.btn({key:'sin',label:'Gravity of Sin',note:'Blessings and pacts'},()=>nav.push(app.deep.ui.gravity(()=>nav.pop('sin')))):null,
              app.deep.road.live ? this.btn({ key: 'road', label: 'The long road', note: 'Travel, workshop and stories' }, () => nav.push(app.deep.road.book(() => nav.pop('road')))) : null,
              ...(app.deep.road.aside() as HTMLElement[]),
              this.btn({ key: 'map', label: 'Map' }, () => nav.push(this.map(() => nav.pop('map')))),
              this.btn({ key: 'journal', label: 'Journal' }, () => nav.push(this.journal())),
              app.deep.chart?.on || R.af?.ab ? this.btn({ key: 'chronicle', label: `The shaft${app.deep.dot ? ' •' : ''}` }, () => nav.push(app.deep.ui.chronicle(() => nav.pop('chronicle')))) : null,
              app.free.live ? this.btn({ key: 'codex', label: `Codex${app.free.dot ? ' •' : ''}` }, () => nav.push(app.free.ui.codex(() => nav.pop('codex')))) : null,
              app.free.canRest() ? this.btn({ key: 'home', label: 'Go home for a while' }, () => void app.free.goHome()) : null,
              this.btn({ key: 'settings', label: T.settings }, () => nav.push(this.settings())),
              this.btn({ key: 'controls', label: 'Controls' }, () => nav.push(this.settings(4))),
              app.full && R.af ? app.after.ui.anew() : null,
              app.world.ui.way(),
              app.world.live && R.check && R.check !== 'due' ? this.btn({ key: 'restart', label: app.deep.road.quiet ? 'Back to the last lantern' : 'Begin this fight again' }, () => { const p = app.world.book.restart(); if (p) nav.push(p) }) : null,
              app.world.live && app.world.book.stuck() ? this.btn({ key: 'hint', label: 'A hint' }, () => nav.push(app.world.book.hint())) : null,
              app.world.shot ? this.btn({ key: 'shot', label: 'Save the victory picture' }, () => void app.world.saveShot()) : null,
              app.full && R.af ? this.btn({ key: 'photo', label: 'Photo mode', why: app.after.noPhoto() }, () => { app.unpause(); app.after.photo() }) : null,
              app.full && R.af ? app.after.ui.pass() : null,
              this.btn({ key: 'suspend', label: 'Return to title', note: 'Keeps this descent' }, () => void app.suspend()),
              this.btn({ key: 'retire', label: 'Retire', danger: true }, () => nav.push(this.confirm('End this descent?', [
                `${NUM(R.pouch)} carried shards will be lost. No Echo is left behind.`, `${NUM(this.P.secured)} secured shards are kept.`,
              ], 'End descent', () => void app.retire()))),
            ),
            h('div', { class: 'card' }, h('h3', null, 'This descent'), this.facts([
              ...(app.world.live ? [['Health', `${R.hp} of ${derive(this.C, app.G).maxHp}`], ['Soul', NUM(Math.floor(R.soul))]] as [string, string][] : []),
              ['Depth', METRES(depthOf(R))], ['Time', DURATION(R.act)], ['Defeated', NUM(R.stats.kills)], ['Resonance', `×${R.reso.toFixed(2)}`],
              ['Carried', NUM(R.pouch)], ['Secured', NUM(this.P.secured)],
            ]), inFight ? h('p', { class: 'quiet' }, 'A guardian fight is suspended exactly as it stands.') : null, ...this.active()),
          ),
        ])
      },
    } // prettier-ignore
  }
  /** Temporary effects in force now. */
  private active(): HTMLElement[] {
    const R = this.app.G.run
    if (!R) return []
    const out: string[] = []
    for (const b of R.blessings) out.push(`${b}: ${this.C.catalog.blessings.find((x) => x[0] === b)?.[2] ?? ''}`)
    for (const a of R.altars) out.push(`${a} bargain: ${this.C.catalog.altars.find((x) => x.name === a)?.effect ?? ''}`)
    if (R.gift) out.push(`Draft: ${this.card(R.gift).name}`)
    return out.length ? [h('h3', null, 'Active effects'), ...out.map((t) => h('p', { class: 'quiet' }, t))] : []
  }
  loadout(back: () => void): Screen {
    const { app } = this
    const nav = app.nav
    const R = app.G.run!
    let equip = R.equip.map((e) => ({ ...e }))
    const same = () => JSON.stringify(equip) === JSON.stringify(R.equip)
    return {
      id: 'loadout', first: 'r1', back,
      build: () => {
        const w = this.C.weapons[R.weapon]
        const st = derive(this.C, app.G)
        const rest = geoFor(this.C, R, R.ord)?.room.role === 'sanctuary'
        const why = checkEquip(this.C, app.G, equip, R.boon)
        const [a, b, c] = w.windActiveRecovery
        const ms = (t: number) => `${Math.round((t * 1000) / 120)} ms`
        return this.panel('Loadout', 'wide', rest ? null : h('span', { class: 'quiet' }, T.locked), [
          h('div', { class: 'two' },
            h('div', { class: 'scroll col', 'data-column': '' }, ...this.relics(equip, (e) => {
              equip = e
              nav.refresh()
            }, rest ? '' : `${T.locked}.`)),
            h('div', { class: 'card' }, h('h3', null, w.name), this.facts([
              ['Damage', `${Math.max(1, Math.round(weaponPower(this.C,R) * st.dmg))} per strike`], ['Bounce damage', `×${(w.pogoDamage * st.pogo * st.moth).toFixed(2)}`],
              ['Reach', `${w.reach.toFixed(2)} m`], ['Start-up', ms(a)], ['Active', ms(b)], ['Recovery', ms(c)], ['Super', w.super],
              ['Health', `${R.hp} of ${st.maxHp}`], ['Shard bonus', `×${st.shards.toFixed(2)}`], ['Dash cooldown', ms(st.dashCd)], ['Protection when hit', ms(st.inv)],
              ...(R.af?.ab?.sin?.road?.spine ? [] : [['Bell secures', `${Math.round(st.bank * 100)}%`] as [string,string]]),
            ]), ...this.active()),
          ),
        ], [
          this.btn({ key: 'apply', label: 'Apply', why: !rest ? `${T.locked}.` : why || (same() ? 'No changes to apply.' : undefined) }, async () => {
            const r = await app.act({ type: 'relics', equip }, 'Loadout changed')
            if (r.ok) nav.refresh()
          }),
          app.full && R.af ? this.btn({ key: 'arsenal', label: 'Weapons and forms' }, () => nav.push(app.after.ui.arsenal(() => { nav.pop('arsenal'); nav.refresh() }))) : null,
          this.back(T.back, back),
        ])
      },
    } // prettier-ignore
  }
  map(back: () => void): Screen {
    const { app } = this
    if (app.G.run?.af?.ab?.sin?.road && app.G.af?.ab?.atlas)
      return castleMap(app, back, () => app.nav.push(this.tethers(() => app.nav.pop('tethers'))))
    return this.tethers(back, 'map')
  }
  private tethers(back: () => void, id = 'tethers'): Screen {
    const { app } = this
    return {
      id, first: 'back', back, scrub: (d) => this.scroll(d),
      build: () => {
        const p = this.P
        const R = app.G.run
        const world = R ? geoFor(this.C, R, R.ord)?.room.world : ''
        return this.panel('Tether map', '', art('compass', 72), [
          h('div', { class: 'scroll cord' }, R?.af?.ab?.sin?h('p',{class:'soul'},app.deep.recap()):null, ...RUNG.map((w, i) => {
            const d = this.C.worlds[w]!
            const clear = p.bossClears.includes(w)
            const got = p.tethers.includes(w)
            const seen = got || clear || world === w || w === 'surface' || p.memories.includes(w) || R?.rooms[tetherOrd(w)]?.visited
            const echo = p.echo?.mode === 'campaign' && this.C.rooms[p.echo.tid]?.world === w
            const vault = Object.values(this.C.rooms).find((r) => r.world === w && r.props.some((q) => q.kind === 'cache' && typeof q.p === 'string'))
            return h('div', { class: `stop ${got ? 'got' : ''} ${world === w && R?.mode === 'campaign' ? 'here' : ''} ${seen ? '' : 'shut'}` },
              h('span', { class: 'bead' }, clear ? '✓' : String(i || '•')),
              h('div', null, h('b', null, seen ? d.name : w === 'nadir' ? '???' : d.name), seen ? h('span', { class: 'quiet' }, `  ${d.title}`) : null),
              h('div', { class: 'bits' }, got ? 'Tethered' : seen ? 'Not tethered' : ''),
              h('div', { class: 'bits' }, !seen ? (w === 'nadir' ? 'Below the ninth circle' : 'Ring its bell to begin here') : w === 'surface' ? 'Village bridge' : clear ? 'Guardian defeated' : 'Guardian waits',
                p.memories.includes(w) ? h('span', null, 'Memory found') : null, vault && p.solved.includes(vault.id) ? h('span', null, 'Cache opened') : null,
                R?.af?.ab?.sin && i>0 && i<=9 ? app.deep.ui.branches(i-1):null, i > 0 && i <= 9 ? app.deep.road.brief(i - 1) : null,
                app.world.life ? app.world.book.pin(w) : null, echo ? h('span', { class: 'soul' }, `Echo: ${NUM(p.echo!.pouch)} shards`) : null, world === w ? h('span', { class: 'soul' }, 'You are here') : null),
            )
          })),
          p.echo?.mode === 'quantum' ? h('p', { class: 'soul' }, `Echo in ${echoPlace(this.C, p.echo)}: ${NUM(p.echo.pouch)} shards`) : null,
        ], [this.back(T.back, back), app.world.life ? this.btn({ key: 'notes', label: 'Notes' }, () => app.nav.push(app.world.book.notes())) : null,
          app.world.live && !R?.ask && !R?.over ? this.btn({ key: 'quietly', label: 'Quiet actions', why: app.world.calm() }, () => void app.world.relax()) : null])
      },
    } // prettier-ignore
  }
  scroll(d: number) {
    const s = [...document.querySelectorAll<HTMLElement>('#menu .screen:not([inert]) .scroll')][0]
    if (!s) return false
    const was = s.scrollTop
    s.scrollTop += d * 110
    return s.scrollTop !== was
  }
  journal(tab = 0): Screen {
    const { app } = this
    const nav = app.nav
    let at = tab
    const names = ['Memories', 'Enemies', 'Lessons']
    const go = (i: number) => {
      at = (i + 3) % 3
      nav.refresh()
    }
    return {
      id: 'journal', first: 'back', back: () => nav.pop('journal'), tab: (d) => go(at + d), scrub: (d) => this.scroll(d),
      build: () => {
        const p = this.P
        const body =
          at === 0
            ? Object.values(this.C.worlds).filter((w) => STORY[w.id]).map((w) => p.memories.includes(w.id)
              ? h('div', null, h('h3', null, w.name), h('p', { class: 'quiet' }, STORY[w.id]?.memory ?? ''))
              : h('div', { class: 'quiet' }, h('h3', null, w.id === 'reaper' ? '???' : w.name), h('p', null, w.id === 'reaper' ? 'A sealed door hides this one.' : w.id === 'nadir' ? 'It rests with the last guardian.' : 'Not found yet.')))
            : at === 1
              ? [...Object.values(this.C.enemies).filter((e) => !isOwn(e.id)).map((e) => this.foe(e.id, p.bestiary.includes(e.id))), ...Object.values(this.C.bosses).filter((b) => this.C.worlds[b.id]).map((b) => p.bestiary.includes(b.id)
                ? h('div', null, h('h3', null, b.name), h('p', { class: 'quiet' }, `Guardian of ${this.C.worlds[b.id]?.name}. ${b.hp} health in ${b.phases.length} phases: ${(STORY[b.id]?.phases ?? []).join(', ')}.`))
                : h('div', { class: 'quiet' }, h('h3', null, '???'), h('p', null, b.id === 'reaper' ? 'Unknown.' : `Waits in ${this.C.worlds[b.id]?.name}.`)))]
              : LESSONS.map((l) => h('div', null, h('h3', null, l.title), h('p', { class: 'quiet' }, ...app.hud.rich(l.text), p.hints.includes(l.id) ? '  ✓' : '')))
        const threads = p.threads ? h('p', { class: 'brass' }, `${p.threads} gold thread${p.threads > 1 ? 's' : ''} in the constellation`) : null
        return this.panel('Journal', app.world.life ? 'wide' : '', this.tabs(names, at, go), [h('div', { class: 'scroll col', style: { gap: '22px' } }, ...body, at === 0 ? threads : null),
          p.titles.length && at === 1 ? h('p', { class: 'brass' }, `Titles: ${p.titles.join(', ')}`) : null], [
          app.world.life ? this.btn({ key: 'book', label: `The courier’s book${app.world.dot ? ' •' : ''}` }, () => nav.push(app.world.book.book())) : null,
          app.world.life ? this.btn({ key: 'moves', label: 'Moves' }, () => nav.push(app.world.book.moves())) : null,
          app.full && app.G.af?.letter === 1 ? this.btn({ key: 'archive', label: 'Letters, goals and records' }, () => nav.push(app.after.ui.archive(() => nav.pop('archive')))) : null,
          this.back(),
        ])
      },
    } // prettier-ignore
  }
  private foe(id: string, known: boolean) {
    const d = this.C.enemies[id]!
    const t = ENEMY[id]
    if (!known || !t)
      return h('div', { class: 'quiet' }, h('h3', null, '???'), h('p', null, 'Defeat one to learn its habits.'))
    return h(
      'div',
      null,
      h('h3', null, t.name),
      h('p', null, t.tell),
      h('p', { class: 'quiet' }, `${t.safe} ${d.hp} health, ${d.damage} damage, ${d.drop} shards.`),
    )
  }

  // Settings

  settings(tab = 0): Screen {
    const { app } = this
    const nav = app.nav
    const before = JSON.parse(JSON.stringify(app.settings)) as Settings
    const s = JSON.parse(JSON.stringify(app.settings)) as Settings
    app.apply(s)
    const names = [
      'Sound',
      'Display',
      'Accessibility',
      'Assists',
      'Controls',
      'Packs',
      ...(app.living ? ['Living World'] : []),
      ...(app.unbound ? ['Unbound'] : []),
    ]
    let at = tab
    let ctx: Context = 'game'
    let wait: { a: string; slot: number } | null = null
    let packNote = ''
    const go = (i: number) => {
      at = (i + names.length) % names.length
      wait = null
      nav.refresh()
      nav.refocus()
    }
    /** Expansion settings appear only while the expansion is part of this game. */
    const more = !!app.full
    let first = ''
    const take = (put: string) => {
      const { a, slot } = wait!
      wait = null
      first = ''
      const hit = clash(s, ctx, a, slot, put)
      const set = (how: boolean | 'swap' | 'replace') => {
        if (!assign(s, ctx, a, slot, put, how)) app.hud.toast('This action needs at least one control')
        change()
      }
      if (!hit) return set(false)
      const other = ctx === 'game' ? ACTION[hit.action as Control] : MENUS[hit.action as keyof typeof MENUS]
      nav.push(app.after.ui.clash(keyName(put), other, set))
      nav.refresh()
    }
    const dirty = () => JSON.stringify(s) !== JSON.stringify(before)
    const keep = async () => {
      nav.pop('settings')
      await app.keepSettings(s)
      app.hud.toast('Settings saved')
      if (nav.top?.id === 'title') nav.refresh()
    }
    const undo = () => {
      if (String(s.packs) !== String(before.packs)) app.useLibrary(app.packs.filter((q) => before.packs.includes(q.id)))
      app.apply(before)
      nav.pop('settings')
      if (nav.top) nav.refresh()
    }
    const change = () => {
      app.apply(s)
      nav.refresh()
    }
    const save = () =>
      this.btn(
        { key: 'save', label: 'Save settings', why: dirty() ? undefined : 'Nothing has changed.' },
        () => void keep(),
      )
    const slider = (
      key:
        | 'master'
        | 'music'
        | 'effects'
        | 'ambience'
        | 'shake'
        | 'flash'
        | 'parallax'
        | 'particles'
        | 'rumble'
        | 'hud'
        | 'capSize'
        | 'dead',
      label: string,
      lo = 0,
      hi = 100,
      why = '',
    ) => {
      const pct = (v: number) => `${(100 * (v - lo)) / (hi - lo)}%`
      const el = h('div', { class: 'btn slide', tabindex: '0', role: 'slider', 'data-key': key, 'data-adjust': '', 'aria-label': label, 'aria-valuemin': String(lo), 'aria-valuemax': String(hi), 'aria-valuenow': String(s[key]) },
        h('i', { class: 'mark', 'aria-hidden': 'true' }), h('span', { class: 'lab' }, label, why ? h('small', { class: 'why' }, why) : null), h('span', { class: 'bar' }, h('i', { style: { width: pct(s[key]) } })), h('span', { class: 'val' }, String(s[key]))) // prettier-ignore
      const set = (v: number) => {
        const n = Math.max(lo, Math.min(hi, Math.round(v / 5) * 5))
        if (n === s[key]) return
        const dir = Math.sign(n - s[key])
        s[key] = n
        app.apply(s)
        app.audio.ui('Adjust', { dir })
        // A small shake of the row shows the strength. Zero and reduced motion stay still.
        if (key === 'shake' && n && !s.calm)
          el.animate(
            [-1, 1, -0.6, 0.6, 0].map((k) => ({ transform: `translateX(${(k * n) / 12}px)` })),
            220,
          )
        el.setAttribute('aria-valuenow', String(n))
        ;(el.querySelector('.bar i') as HTMLElement).style.width = pct(n)
        el.querySelector('.val')!.textContent = String(n)
        // The page is not rebuilt while a slider is dragged, so the Save row is brought up to date by itself.
        el.closest('.panel')?.querySelector('[data-key=save]')?.replaceWith(save())
      }
      el.addEventListener('adjust', (e) => set(s[key] + 5 * (e as CustomEvent<number>).detail))
      el.addEventListener('pointerdown', (e) => {
        const bar = el.querySelector('.bar')!.getBoundingClientRect()
        const at = (x: number) => set(lo + ((hi - lo) * (x - bar.left)) / bar.width)
        if (e.clientX < bar.left - 12) return
        at(e.clientX)
        const mv = (m: PointerEvent) => at(m.clientX)
        const up = () => {
          removeEventListener('pointermove', mv)
          removeEventListener('pointerup', up)
        }
        addEventListener('pointermove', mv)
        addEventListener('pointerup', up)
      })
      return el
    }
    const pick = <K extends keyof Settings>(key: K, label: string, opts: [Settings[K], string][], note = '') => {
      const i = Math.max(
        0,
        opts.findIndex((o) => o[0] === s[key]),
      )
      const set = (d: number) => {
        s[key] = opts[(i + d + opts.length) % opts.length]![0]
        change()
      }
      const b = this.btn({ key: String(key), label, note: `◂ ${opts[i]![1]} ▸` }, () => set(1))
      if (note) b.querySelector('.lab')!.append(h('small', { class: 'why' }, note))
      b.dataset.adjust = ''
      b.addEventListener('adjust', (e) => {
        app.audio.ui('Adjust', { dir: (e as CustomEvent<number>).detail })
        set((e as CustomEvent<number>).detail)
      })
      return b
    }
    const onOff: [boolean, string][] = [[false, 'Off'], [true, 'On']] // prettier-ignore
    const pages: (() => (HTMLElement | null)[])[] = [
      () => [
        slider('master', 'Master volume'),
        slider('music', 'Music'),
        slider('effects', 'Effects'),
        slider('ambience', 'Ambience'),
        pick('mute', 'Mute', onOff),
        app.audio.ost?.found
          ? pick(
              'ost',
              'Soundtrack',
              [
                [true, 'New and original'],
                [false, 'Original only'],
              ],
              'New pieces fade into each other with the danger around you',
            )
          : null,
        pick('captions', 'Captions', onOff),
        pick('musicCues', 'Caption music changes', onOff),
        slider('capSize', 'Caption size', 100, 200),
        pick('capBox', 'Solid caption background', onOff),
        more ? pick('speaker', 'Name the speaker', onOff, 'Shown above every line of a conversation') : null,
      ],
      () => [
        pick('quality', 'Quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], 'Warnings and collision edges are identical at every level'),
        pick('fps', 'Frame rate', [[0, 'Display rate'], [60, '60'], [30, '30']]), pick('fullscreen', 'Fullscreen', onOff, 'F11 also switches at any time'),
        pick('scale', 'Resolution', [[0, 'Automatic'], [100, '100%'], [85, '85%'], [70, '70%']], 'Automatic lowers it only while frames arrive late'), pick('crisp', 'Lock character quality', onOff, 'Characters, enemies and warnings always stay at full painted detail. Resolution and its automatic mode then only change the painted distance'), this.look(s, change), slider('hud', 'Display size', 80, 160),
        slider('parallax', 'Background depth'), slider('particles', 'Particles'),
        ...(more ? [pick('timer', 'Speedrun timer', onOff, 'Active time, pauses and splits during a challenge'), pick('ghost', 'Best attempt as a ghost', onOff, 'Only in challenges that you have finished before')] : []),
        pick('locale', 'Text', [['en', 'English'], ['pseudo', 'Test: long text'], ['mirror', 'Test: right to left']], 'The two tests show how translations will fit'),
      ], // prettier-ignore
      () => [
        pick('text', 'Text size', [[100, '100%'], [125, '125%'], [150, '150%']], 'At 150% the detailed ledger moves to the pause menu'), pick('contrast', 'High contrast', onOff),
        pick('calm', 'Reduced motion', onOff, 'Removes shake, flashes, parallax and drifting particles'), slider('shake', 'Screen shake'), slider('flash', 'Flash strength'),
        pick('glideToggle', 'Press again to glide', onOff, 'Replaces holding the jump control'), pick('autoAim', 'Grapple auto-aim', onOff, 'When off, a direction is required'),
      ], // prettier-ignore
      () => [
        h('p', { class: 'quiet' }, 'Assists never lock progress, unlocks or story.'),
        pick('rate', 'Action speed', [[100, '100%'], [80, '80%'], [60, '60%']]),
        pick('dmg', 'Damage taken', more ? [[100, '100%'], [75, '75%'], [50, '50%'], [0, 'None'], [125, '125%']] : [[100, '100%'], [50, '50%']], more ? 'Fractions add up, so small hits still count' : 'Rounded up, at least 1'),
        ...(more ? [pick('guard', 'Parry window', [[1, 'Normal'], [1.5, '1.5×'], [2, '2×']]), pick('ledge', 'Ledge help', [[0, 'Off'], [6, 'Some'], [12, 'More']], 'Longer grace after a ledge')] : []),
        pick('repeat', 'Hold to repeat Slash', onOff),
        h('p', { class: 'quiet' }, more ? 'Speed, damage, parry and ledge help mark a challenge result as assisted. Official attempts need the normal values.' : ''),
      ], // prettier-ignore
      () => [
        h('div', { class: 'row' }, this.btn({ key: 'ctx-game', label: 'Gameplay', on: ctx === 'game' }, () => { ctx = 'game'; nav.refresh() }), this.btn({ key: 'ctx-menu', label: 'Menus', on: ctx === 'menu' }, () => { ctx = 'menu'; nav.refresh() }),
          this.btn({ key: 'ctx-reset', label: 'Restore defaults' }, () => { Object.assign(s, ctx === 'game' ? { game: defaults().game } : { menu: defaults().menu }); change() })),
        h('div', { class: 'row bind top', 'aria-hidden': 'true' }, h('span', { class: 'what' }, 'Action'), ...['Key 1', 'Key 2', 'Pad 1', 'Pad 2'].map((t) => h('span', null, t))),
        ...Object.keys(s[ctx]).filter((a) => more || ctx === 'menu' || !(EXTRA_ACTIONS as readonly string[]).concat('skill').includes(a)).map((a) => h('div', { class: 'row bind' }, h('span', { class: 'what' }, ctx === 'game' ? ACTION[a as Control] : MENUS[a as keyof typeof MENUS]),
          ...[0, 1, 2, 3].map((slot) => {
            const code = (s[ctx] as Record<string, Bind>)[a]![slot]!
            const on = wait?.a === a && wait.slot === slot
            return this.btn({ key: `b-${a}-${slot}`, label: on ? (slot > 1 ? 'Press a button…' : 'Press a key…') : keyName(code) }, () => { wait = { a, slot }; nav.refresh() })
          }))),
        h('p', { class: 'quiet' }, 'Two keys and two controller buttons per action. Hold LT or RT while pressing another button to bind both together. Delete clears a control. Hold Escape for two seconds to restore the menu controls.'),
        slider('dead', 'Stick dead zone', 5, 40), pick('flipX', 'Mirror the stick sideways', onOff), pick('flipY', 'Turn the stick upside down', onOff), slider('rumble', 'Vibration'),
      ], // prettier-ignore
      () => this.packs(s, before, (n) => {
        packNote = n
        nav.refresh()
      }, packNote), // prettier-ignore
      () => app.world.book.prefs(s, change),
      () => [...app.deep.ui.prefs(s, change), ...app.free.ui.prefs(s, change)],
    ]
    return {
      id: 'settings', first: 'master', tab: (d) => go(at + d),
      back: () => {
        if (wait) {
          wait = null
          nav.refresh()
        } else if (dirty()) nav.push({
          id: 'keep', over: true, first: 'yes', back: () => nav.pop('keep'),
          build: () => this.panel('Keep these settings?', 'slim', null, [], [
            this.btn({ key: 'yes', label: 'Keep' }, () => { nav.pop('keep'); void keep() }), this.btn({ key: 'no', label: 'Discard changes' }, () => { nav.pop('keep'); undo() }), this.btn({ key: 'stay', label: T.cancel }, () => nav.pop('keep')),
          ]),
        })
        else undo()
      },
      raw: (code, pad) => {
        if (!wait) return false
        const { a, slot } = wait
        if (pad !== slot > 1) return code === 'Escape' ? ((wait = null), nav.refresh(), true) : pad
        if (code === 'Escape' && !['pause', 'back'].includes(a)) {
          wait = null
          nav.refresh()
          return true
        }
        // A trigger may be the first half of a pair, so it is only taken alone once nothing else follows.
        if (pad && ctx === 'game' && (code === 'LT' || code === 'RT') && !first) {
          first = code
          const mine = wait
          setTimeout(() => {
            if (first !== code || wait !== mine) return
            take(code)
          }, 500)
          return true
        }
        const pair = pad && first && first !== code && app.sampler.isDown(first) ? `${first}+${code}` : code
        take(code === 'Delete' ? '' : pair)
        return true
      },
      build: () => this.panel(T.settings, at === 4 ? 'wide' : '', this.tabs(names, at, go), [this.list(...pages[at]!().filter((x) => x !== null))], [
        save(), this.btn({ key: 'cancel', label: T.cancel }, undo),
      ]),
    } // prettier-ignore
  }
  /** Two ways to draw the display during play. */
  private look(s: Settings, change: () => void) {
    const v = s.living
    const turn = () => {
      v.look = v.look === 'plain' ? 'painted' : 'plain'
      change()
    }
    const b = this.btn({ key: 'look', label: 'Display style', note: `◂ ${v.look === 'plain' ? 'Plain signs' : 'Painted'} ▸` }, turn)
    b.querySelector('.lab')!.append(h('small', { class: 'why' }, 'High contrast always uses plain signs'))
    b.dataset.adjust = ''
    b.addEventListener('adjust', () => {
      this.app.audio.ui('Adjust')
      turn()
    })
    return b
  } // prettier-ignore

  // Content packs

  async readPacks(raw: string | null): Promise<Pack[]> {
    if (!raw) return []
    try {
      const base = baseContent()
      return (JSON.parse(raw) as unknown[]).flatMap((x) => checkPack(x, base).pack ?? [])
    } catch {
      return []
    }
  }
  private packs(s: Settings, before: Settings, say: (t: string) => void, note: string): HTMLElement[] {
    const { app } = this
    const live = !!app.G.run
    const store = () => app.store.backend.setMeta('packs', JSON.stringify(app.packs))
    return [
      h('p', { class: 'quiet' }, 'Packs add alternative lessons and trials to circles two to nine. They are data only and cannot run code. A pack is tested by completing its rooms with starter equipment before it can be used.'),
      live ? h('p', null, 'A change now affects only rooms you have not reached. Rooms you have entered stay as they are.') : null,
      ...app.packs.map((p) => {
        const on = s.packs.includes(p.id)
        const turn = async () => {
          const ids = on ? s.packs.filter((x) => x !== p.id) : [...s.packs, p.id]
          const why = await app.usePacks(ids, before)
          if (!why) s.packs = ids
          app.apply(s)
          if (!why && live) before.packs = ids
          say(why || (live ? `${p.id} is ${on ? 'off' : 'on'} for the rooms ahead.` : ''))
        }
        return h('div', { class: 'row' },
          this.btn({ key: `pack-${p.id}`, label: p.id, note: `${p.rooms.length} room${p.rooms.length > 1 ? 's' : ''} · ${on ? 'On' : 'Off'}`, on }, () => {
            if (live) app.nav.push(this.confirm(`Turn ${p.id} ${on ? 'off' : 'on'} for the rooms ahead?`, ['The current rooms, your progress and any Echo stay unchanged.'], on ? 'Turn off' : 'Turn on', () => void turn(), false))
            else void turn()
          }),
          this.btn({ key: `drop-${p.id}`, label: 'Remove', cls: 'mini', why: on ? 'Turn it off first.' : undefined }, async () => {
            app.packs = app.packs.filter((q) => q.id !== p.id)
            await store()
            say(`${p.id} removed.`)
          }))
      }),
      this.btn({ key: 'pack-add', label: 'Import a pack' }, async () => {
        const text = await this.pick()
        if (!text) return
        let raw: unknown
        try {
          raw = JSON.parse(text)
        } catch {
          return say('This file is not valid JSON.')
        }
        const r = checkPack(raw, baseContent(), text.length)
        if (!r.pack) return say(r.reports.filter((x) => x.level === 'error').slice(0, 4).map((x) => `${x.path}: ${x.message}`).join('\n'))
        say(`Testing the ${r.pack.rooms.length} room${r.pack.rooms.length > 1 ? 's' : ''} in ${r.pack.id}…`)
        const w = await proveInWorker(r.pack)
        if (w) return say(`${r.pack.id} was not installed. ${w}`)
        if (s.packs.includes(r.pack.id)) return say(`Turn ${r.pack.id} off before replacing it.`)
        app.packs = [...app.packs.filter((q) => q.id !== r.pack!.id), r.pack]
        await store()
        say(`${r.pack.id} is installed. Turn it on to use it.`)
      }),
      note ? h('p', { role: 'status', style: { whiteSpace: 'pre-line' } }, note) : null,
    ].filter((x) => x !== null) // prettier-ignore
  }

  // Sanctuary and shafts

  bell(): Screen {
    const { app } = this
    const back = app.closeAsk
    return {
      id: 'bell', clear: true, first: 'ring', back,
      build: () => {
        const R = app.G.run!
        const n = bankable(this.C, app.G)
        const st = derive(this.C, app.G)
        const w = geoFor(this.C, R, R.ord)!.room.world
        const heal = st.thumb ? Math.min(st.maxHp - R.hp, Math.ceil(0.2 * st.maxHp)) : 0
        return this.panel('The bell', 'slim', art('bell', 84), [
          h('p', null, h('b', { class: 'brass num' }, `Secure ${NUM(n)}`), ` • Carry ${NUM(R.pouch - n)}`),
          h('p', { class: 'quiet' }, `${Math.round(st.bank * 100)}% of your pouch survives any defeat. Each bell rings once per descent.`),
          heal > 0 ? h('p', { class: 'hurt' }, `Restores ${heal} health`) : null,
          R.mode === 'campaign' && !this.P.tethers.includes(w) ? h('p', { class: 'soul' }, `Sets a tether: later descents can begin in ${this.C.worlds[w]!.name}.`) : null,
          app.full && R.af ? app.after.ui.pass() : null,
        ], [
          this.btn({ key: 'ring', label: 'Ring' }, async () => {
            const r = await app.act({ type: 'ring' }, `${NUM(n)} shards secured`)
            if (r.ok) app.unpause()
          }),
          this.back('Leave', back),
        ])
      },
    } // prettier-ignore
  }
  broker(): Screen {
    const { app } = this
    const nav = app.nav
    let at = 0
    const go = (i: number) => {
      at = (i + 2) % 2
      nav.refresh()
    }
    return {
      id: 'broker', first: 'u0', back: app.closeAsk, tab: (d) => go(at + d),
      build: () => {
        const p = this.P
        const R = app.G.run!
        const st = derive(this.C, app.G)
        const now = (i: number, n: number) => [`${this.C.catalog.controller.hp + n} health`, `+${12 * n}% damage`, `+${15 * n}% shards`, `${Math.round(((78 * (1 - 0.08 * n)) / 120) * 1000)} ms dash cooldown`][i] ?? ''
        const rows = at === 0
          ? this.C.catalog.upgrades.map((u, i) => {
            const own = p.ranks[i]!
            const cost = price(u.base, u.growth, own)
            const full = own >= u.max
            const buy = async () => {
              const r = await app.act({ type: 'rank', i, owned: own }, `${u.name} raised to ${own + 1}`)
              if (r.ok) nav.refresh()
            }
            return this.btn({ key: `u${i}`, label: `${u.name} ${own}/${u.max}`, note: full ? 'Complete' : `${NUM(cost)} shards`, why: full ? 'Already at its highest rank.' : p.secured < cost ? `Needs ${NUM(cost - p.secured)} more secured shards. ${now(i, own)} → ${now(i, own + 1)}` : undefined }, () => app.world.live
              ? nav.push(app.world.book.compare({ title: u.name, rows: [['Rank', String(own), String(own + 1)], ['Effect', now(i, own), now(i, own + 1)]], cost: `${NUM(cost)} secured shards`, left: NUM(p.secured - cost), yes: 'Buy', act: buy }))
              : void buy())
          })
          : this.C.catalog.blessings.map(([name, cost, effect], i) => {
            const why = R.blessings.includes(name) ? 'Active until this descent ends.' : R.pouch < cost ? `Needs ${NUM(cost - R.pouch)} more carried shards. ${effect}` : name === 'Glass Chalice' && st.maxHp <= 1 ? 'Your health cannot go lower.' : undefined
            return this.btn({ key: `u${i}`, label: name, note: `${NUM(cost)} shards`, on: R.blessings.includes(name), why }, async () => {
              const r = await app.act({ type: 'blessing', i }, `${name} received`)
              if (r.ok) nav.refresh()
            })
          })
        rows.forEach((b, i) => {
          if (b.getAttribute('aria-disabled')) return
          const own = p.ranks[i]!
          const cost = at === 0 ? price(this.C.catalog.upgrades[i]!.base, this.C.catalog.upgrades[i]!.growth, own) : this.C.catalog.blessings[i]![1]
          const left = (at === 0 ? p.secured : R.pouch) - cost
          b.querySelector('.lab')!.append(h('small', { class: 'why' }, at === 0 ? `${now(i, own)} → ${now(i, own + 1)}. Leaves ${NUM(left)}` : `${this.C.catalog.blessings[i]![2]}. Leaves ${NUM(left)}`))
        })
        return this.panel('The broker', '', this.tabs(['Upgrades', 'Blessings'], at, go), [
          app.G.run?.af?.ab?.sin?h('p',{class:'quiet'},'“That '+app.G.run.weapon+' has seen '+app.G.run.stats.kills+' kills. '+(app.G.af?.ab?.memory?.won.length?'Even the guardians know its name.”':'Mind the edge.”')):null,
          h('div', { class: 'row spread' }, h('span', null, 'Secured ', h('b', { class: 'brass num' }, NUM(p.secured))), h('span', null, 'Carried ', h('b', { class: 'brass num' }, NUM(R.pouch)))),
          h('p', { class: 'quiet' }, at === 0 ? 'Upgrades are permanent and use secured shards.' : 'Blessings use carried shards and last until this descent ends.'),
          this.list(...rows),
        ], [this.back('Leave', app.closeAsk)])
      },
    } // prettier-ignore
  }
  forge(): Screen {
    const { app } = this
    const nav = app.nav
    return {
      id: 'forge', first: `f-${app.G.run!.weapon}`, back: app.closeAsk,
      build: () => {
        const p = this.P
        const R = app.G.run!
        return this.panel('The forge', '', h('span', null, 'Secured ', h('b', { class: 'brass num' }, NUM(p.secured))), [this.list(...WEAPONS.map((w) => {
          const d = this.C.weapons[w]
          const own = p.weapons.includes(w)
          const on = R.weapon === w
          const [a, b, c] = d.windActiveRecovery
          const line = `Damage ${d.damage} · Reach ${d.reach} m · Timing ${a}/${b}/${c} ticks · ${d.super}`
          const el = this.btn({ key: `f-${w}`, label: d.name, on, note: on ? 'Equipped' : own ? 'Equip' : `Forge and equip · ${NUM(d.cost)}`, why: on ? line : !own && p.secured < d.cost ? `Needs ${NUM(d.cost - p.secured)} more secured shards. ${line}` : undefined }, async () => {
            const take = async () => {
              const r = await app.act({ type: 'weapon', id: w }, own ? `${d.name} equipped` : `${d.name} forged`)
              if (r.ok) nav.refresh()
            }
            if (own || !app.world.live) return take()
            const old = this.C.weapons[R.weapon as 'scythe']
            const time = (v: typeof old) => v.windActiveRecovery.join('/')
            nav.push(app.world.book.compare({ title: d.name, rows: [['Damage', String(old.damage), String(d.damage)], ['Reach', `${old.reach} m`, `${d.reach} m`], ['Timing in ticks', time(old), time(d)], ['Super', old.super, d.super]], cost: `${NUM(d.cost)} secured shards`, left: NUM(p.secured - d.cost), lost: `${old.name} is put away. It stays yours.`, yes: 'Forge and equip', act: take }))
          })
          if (!el.getAttribute('aria-disabled')) el.querySelector('.lab')!.append(h('small', { class: 'why' }, line, own ? '' : `. Leaves ${NUM(p.secured - d.cost)}`))
          return el
        }), ...this.others()), h('p', { class: 'quiet' }, 'Relics can also be changed here, from the loadout.')], [
          app.full && R.af ? this.btn({ key: 'arsenal', label: 'Second weapon and forms' }, () => nav.push(app.after.ui.arsenal(() => { nav.pop('arsenal'); nav.refresh() }))) : null,
          this.btn({ key: 'relics', label: 'Loadout' }, () => nav.push(this.loadout(() => { nav.pop('loadout'); nav.refresh() }))), this.back('Leave', app.closeAsk),
        ])
      },
    } // prettier-ignore
  }
  /** Weapons of the Station's friends. They are never sold, only equipped. */
  private others(): HTMLElement[] {
    const { app } = this
    const s = app.G.run?.af?.s
    if (!s) return []
    return (app.free.live ? arsenal(app.G) : armory(app.G))
      .filter((w) => isExtra(w) || isRelic(w))
      .map((w) => {
        const on = s.primary === w
        const el = this.btn(
          { key: `f-${w}`, label: this.C.weapons[w as BaseWeapon].name, on, note: on ? 'Equipped' : 'Equip', why: on ? app.after.ui.weaponLine(w) : undefined },
          async () => {
            const r = await app.act({ type: 'af', do: 'slots', primary: w, reserve: s.reserve === w ? s.primary : s.reserve }, `${this.C.weapons[w as BaseWeapon].name} equipped`)
            if (r.ok) app.nav.refresh()
          },
        )
        if (!on) el.querySelector('.lab')!.append(h('small', { class: 'why' }, app.after.ui.weaponLine(w)))
        return el
      }) // prettier-ignore
  }
  altar(): Screen {
    const { app } = this
    return {
      id: 'altar', first: 'leave', back: app.closeAsk,
      build: () => {
        const R = app.G.run!
        const [o, i] = R.askAt.split(':').map(Number)
        const q = geoFor(this.C, R, o!)!.props.find((x) => x.i === i)!
        const a = this.C.catalog.altars.find((x) => x.name === q.p)!
        const twice = R.altars.includes(a.name)
        return this.panel(`Altar of the ${a.name}`, 'slim', art('altar', 90), [
          this.facts([['Health', `${R.hp} → ${R.hp - a.hp}`], ['Shards', `+${NUM(a.shards)}`], ['Effect', twice ? 'Already held, shards only' : `${a.effect} until this descent ends`]]),
          this.P.tainted ? null : h('p', { class: 'quiet' }, 'The first bargain also teaches relics to turn inside out.'),
        ], [
          this.btn({ key: 'offer', label: 'Offer', danger: true, why: R.hp <= a.hp ? `Needs more than ${a.hp} health.` : undefined }, async () => {
            const r = await app.act({ type: 'offer' }, 'The altar accepts')
            if (r.ok) app.unpause()
          }),
          this.btn({ key: 'leave', label: 'Walk away' }, app.closeAsk),
        ])
      },
    } // prettier-ignore
  }
  gate(): Screen {
    const { app } = this
    return {
      id: 'gate', first: 'leave', back: app.closeAsk,
      build: () => this.panel('The Unstruck Hour', 'slim', art('reflection', 90), [h('p', { class: 'hurt' }, T.gate), h('p', { class: 'quiet' }, 'The mirror opens once per descent. Victory returns you to this spot.')], [
        this.btn({ key: 'enter', label: 'Enter', danger: true }, async () => {
          const r = await app.act({ type: 'reaper' })
          if (r.ok) app.unpause()
        }),
        this.btn({ key: 'leave', label: 'Leave' }, app.closeAsk),
      ]),
    } // prettier-ignore
  }

  // Drafts

  private card(d: Draft): { name: string; effect: string; pic: string; kind: string } {
    if (d.kind === 'effect') {
      const e = EFFECTS[d.id]!
      return { name: e[0], effect: e[1], pic: EFFECT_ART[d.id]!, kind: 'Loop effect' }
    }
    const r = this.C.catalog.relics.find((x) => x.id === d.id)!
    return {
      name: `${d.taint ? 'Reversed ' : ''}${r.name}`,
      effect: `${r.effect}${d.taint ? '. +10% weapon damage, 12 ticks less protection' : ''}`,
      pic: RELIC_ART[d.id]!,
      kind: 'Relic',
    }
  }
  draft(): Screen {
    const { app } = this
    const nav = app.nav
    return {
      id: 'draft', first: 'c0', back: () => nav.push(this.confirm('Leave this choice for later?', ['The same three cards will be waiting.'], 'Suspend', () => void app.suspend(), false)),
      build: () => {
        const R = app.G.run!
        return this.panel('Choose one', 'wide', h('span', { class: 'quiet' }, 'Lasts until the next guardian falls'), [h('div', { class: 'three' }, ...(R.offer ?? []).map((d, i) => {
          const c = this.card(d)
          return h('div', { class: 'card' }, h('span', { class: 'pic' }, art(c.pic, 170)), h('h3', null, c.name), h('p', { class: 'quiet' }, `${c.effect}.`), h('p', null, c.kind === 'Relic' ? 'Lent free of charge' : c.kind),
            this.btn({ key: `c${i}`, label: 'Look closer' }, () => nav.push({
              id: 'pick', over: true, first: 'take', back: () => nav.pop('pick'),
              build: () => this.panel(c.name, 'slim', art(c.pic, 100), [h('p', null, `${c.effect}.`), h('p', { class: 'quiet' }, `Carried through the next guardian. It takes no relic points.${R.gift ? ` It replaces ${this.card(R.gift).name}.` : ''}`)], [
                this.btn({ key: 'take', label: 'Take this card' }, async () => {
                  const r = await app.act({ type: 'draft', i }, `${c.name} taken`)
                  if (r.ok) app.unpause()
                }),
                this.back(),
              ]),
            })))
        }))])
      },
    } // prettier-ignore
  }
  /** Reaper reward, with the relic editor because the choice still costs capacity. */
  boon(): Screen {
    const { app } = this
    const nav = app.nav
    const R = app.G.run!
    let equip = R.equip.map((e) => ({ ...e }))
    const take = (i: number, d: Draft | undefined) => ({
      id: 'boonEdit', first: 'take', back: () => nav.pop('boonEdit'),
      build: () => {
        const why = checkEquip(this.C, app.G, equip, d ?? null)
        const cur = d && equip.find((e) => e.id === d.id)
        const c = d && this.card(d)
        return this.panel(c?.name ?? 'Continue', '', c ? art(c.pic, 90) : null, [
          c && d ? h('p', null, `${c.effect}. Kept for the rest of this descent.`) : h('p', null, 'There is nothing left to choose.'),
          d ? this.btn({ key: 'toggle', label: cur && cur.taint === !!d.taint ? 'Equipped' : 'Not equipped', on: !!cur && cur.taint === !!d.taint, note: `${this.C.catalog.relics.find((r) => r.id === d.id)!.cost} pt` }, () => {
            const on = cur && cur.taint === !!d.taint
            equip = equip.filter((e) => e.id !== d.id)
            if (!on) equip.push({ id: d.id, taint: !!d.taint })
            nav.refresh()
          }) : null,
          this.list(...this.relics(equip, (e) => {
            equip = e
            nav.refresh()
          })),
        ], [
          this.btn({ key: 'take', label: 'Accept and return', why: why || undefined }, async () => {
            const r = await app.act({ type: 'boon', i, equip }, d ? `${c!.name} is yours` : '')
            if (r.ok) app.unpause()
          }),
          this.back(),
        ])
      },
    }) satisfies Screen // prettier-ignore
    return {
      id: 'boon', first: 'c0', back: () => nav.push(this.confirm('Leave this choice for later?', ['The same cards will be waiting.'], 'Suspend', () => void app.suspend(), false)),
      build: () => {
        const offer = R.offer ?? []
        return this.panel('The Reaper yields', 'wide', h('span', { class: 'quiet' }, 'Lasts for this descent'), [
          offer.length ? h('div', { class: 'three' }, ...offer.map((d, i) => {
            const c = this.card(d)
            return h('div', { class: 'card' }, h('span', { class: 'pic' }, art(c.pic, 170)), h('h3', null, c.name), h('p', { class: 'quiet' }, `${c.effect}.`), this.btn({ key: `c${i}`, label: 'Look closer' }, () => nav.push(take(i, d))))
          })) : this.btn({ key: 'c0', label: 'Continue' }, () => nav.push(take(0, undefined))),
        ])
      },
    } // prettier-ignore
  }

  // Ends of a run

  phaseChoice(): Screen {
    const { app } = this
    return {
      id: 'phase', first: 'retry', back: () => {},
      build: () => this.panel(T.breaks, 'slim', null, [h('p', null, app.deep.road.quiet?'The last lantern still burns. Everything that you opened stays open.':app.G.run?.af?.ab?.sin?'The guardian waits. Retry from the most recent phase or end this descent.':app.world.live ? 'The door behind you is still open. The fight can begin again at once, without its introduction.' : 'The shell you rang still holds its note. The last phase can be tried again exactly as it began.')], [
        this.btn({ key: 'retry', label: app.world.live ? 'Try again' : 'Retry phase' }, () => void app.retryPhase()),
        app.world.live && app.world.book.stuck() ? this.btn({ key: 'hint', label: 'A hint' }, () => app.nav.push(app.world.book.hint())) : null,
        this.btn({ key: 'end', label: 'End run' }, () => void app.endRun()),
      ]),
    } // prettier-ignore
  }
  private ledgerRows(s: Summary): [string, Kid][] {
    return [
      ['Depth', METRES(s.depth)], ['Place', s.place], ['Time', DURATION(s.ticks)], ['Defeated', NUM(s.kills)], ['Best Resonance', `×${s.peak.toFixed(2)}`],
      ['Secured this descent', h('span', { class: 'brass' }, `+${NUM(s.secured)}`)], ['Left behind', h('span', { class: s.lost ? 'hurt' : '' }, NUM(s.lost))],
      ...(s.recovery ? [['Echo waits in', h('span', { class: 'soul' }, s.recovery)] as [string, Kid]] : []),
    ] // prettier-ignore
  }
  summary(s: Summary): Screen {
    const { app } = this
    const nav = app.nav
    const e = this.P.echo
    // A descent through the shaft goes on below its last broken seal.
    const deep =
      s.mode === 'campaign' && s.retry.start > 0 && app.ghost?.run?.af?.ab
        ? app.deep.seal(Math.floor((s.retry.start - 1) / 5))
        : null
    const more =
      app.ghost?.run?.route[0] === 'expanded' ? { af: { expanded: true } } : deep ? { af: { seal: true } } : {}
    return {
      id: 'summary', clear: true, first: 'retry', back: () => app.toTitle(),
      build: () => this.panel(s.how === 'dead' ? T.breaks : T.retired, '', null, [this.facts(this.ledgerRows(s))], [
        this.btn({ key: 'retry', label: T.retry, note: s.mode === 'quantum' ? floorLabel(0) : deep ? deep.label : this.C.worlds[s.retry.start === 0 ? 'surface' : (CIRCLES[Math.floor((s.retry.start - 1) / 5)] ?? 'nadir')]!.name }, () => void app.begin({ mode: s.mode, start: s.retry.start, ...more })),
        s.mode === 'quantum' && e?.mode === 'quantum' ? this.btn({ key: 'recover', label: 'Recover floor' }, () => void app.begin({ mode: 'quantum', start: e.ord, seed: e.seed, ...(this.wideEcho() ? { af: { expanded: true } } : {}) })) : null,
        this.btn({ key: 'prepare', label: 'Tether map' }, () => nav.push(this.prepare(s.mode))),
        this.btn({ key: 'title', label: 'Title' }, () => app.toTitle()),
      ]),
    } // prettier-ignore
  }
  victory(): Screen {
    const { app } = this
    const R = app.G.run!
    return {
      id: 'victory', clear: true, first: app.deep.road.live ? 'world' : 'seed', back: () => {},
      build: () => this.panel(T.delivered, '', h('span', { class: 'brass' }, `Campaign complete${this.P.clears > 1 ? ` ×${this.P.clears}` : ''}`), [this.facts([
        ['Depth', METRES(depthOf(R))], ['Time', DURATION(R.act)], ['Defeated', NUM(R.stats.kills)], ['Best Resonance', `×${R.stats.peak.toFixed(2)}`],
        ['Secured this descent', h('span', { class: 'brass' }, `+${NUM(R.stats.banked)}`)], ['Carried', NUM(R.pouch)],
      ]), app.G.af?.ab?.atlas?.ledger?.feats.includes('verse.8')?h('img',{class:'reunion',src:picture('road/reunion.png'),alt:'Ember and the Courier opening the last letter together.'}):null,R.af?.ab?.sin&&app.G.af?.ab?.memory?h('p',{class:'soul'},((app.G.af.ab.atlas?.ledger?.hero==='ember'||app.G.af.ab.atlas?.ledger?.feats.includes('verse.8'))?'':courierEnding(app.G.af.ab.memory))+epilogue(app.G.af.ab.atlas?.ledger??emptyLedger())):null,...(app.deep.road.live ? app.deep.road.farewell() as Node[] : []),h('p', { class: 'quiet' }, R.pouch ? `Returning to the title ends this descent. Carried shards travel on only through the seed.` : '')], [
        app.deep.road.live ? this.btn({ key: 'world', label: 'Back into the open world', note: 'Seals stay open' }, () => void app.deep.road.again()) : null,
        this.btn({ key: 'seed', label: 'Enter the seed' }, () => {
          if (!app.full || !R.af) return void app.enterSeed()
          app.nav.push({
            id: 'worlds', over: true, first: 'wide', back: () => app.nav.pop('worlds'),
            build: () => this.panel('Which worlds?', '', null, [h('p', { class: 'quiet' }, 'The choice holds for this descent. The next one can choose again.')], [
              this.btn({ key: 'wide', label: 'Expanded', note: 'Thirteen worlds' }, () => void app.enterSeed(true)),
              this.btn({ key: 'classic', label: 'Classic', note: 'Three worlds' }, () => void app.enterSeed()),
              this.btn({ key: 'back', label: T.back }, () => app.nav.pop('worlds')),
            ]),
          })
        }),
        this.btn({ key: 'credits', label: T.credits }, () => app.credits(() => void app.audio.story('homecoming'))),
        this.btn({ key: 'title', label: 'Return to title' }, () => app.nav.push(this.confirm('End this descent?', [`${NUM(R.pouch)} carried shards stay below. Quantum remains open from the title.`], 'End descent', () => void app.finish()))),
      ]),
    } // prettier-ignore
  }

  credits(back: () => void): Screen {
    let y = 420
    let hold = false
    let raf = 0
    let last = 0
    const roll = h('div')
    const run = (t: number) => {
      raf = requestAnimationFrame(run)
      const dt = last ? Math.min(0.1, (t - last) / 1000) : 0
      last = t
      if (!hold) y -= 32 * dt
      if (y < -roll.offsetHeight) return back()
      roll.style.transform = `translateY(${y}px)`
    }
    raf = requestAnimationFrame(run)
    return {
      id: 'credits', first: 'hold', back, onClose: () => cancelAnimationFrame(raf),
      scrub: (d) => {
        y -= d * 90
        y = Math.min(420, y)
        return true
      },
      build: () => {
        roll.replaceChildren(
          h('h2', null, T.title), h('p', { class: 'quiet' }, `Version ${this.app.version}`),
          ...notices.roles.flatMap(([a, b]) => [h('h3', null, a!), h('p', { class: 'quiet' }, b!)]),
          h('h3', null, 'Open-source software'), ...notices.packages.map((p) => h('p', { class: 'quiet' }, `${p.name} ${p.version} · ${p.license}`)),
          h('h3', null, 'License notices'), ...notices.packages.map((p) => h('pre', null, `${p.name} ${p.version}\n\n${p.text}`)),
          h('h3', null, 'Thank you for listening'),
        )
        return this.panel(T.credits, '', null, [h('div', { class: 'roll' }, roll)], [this.btn({ key: 'hold', label: 'Pause or continue' }, () => (hold = !hold)), this.back(T.back, back)])
      },
    } // prettier-ignore
  }
  /** Used by the map to describe the present location in endless play. */
  static secret = REAPER_ORD
}
