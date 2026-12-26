import type { App } from '../app/app.ts'
import type { Outcome } from '../app/after.ts'
import { assisted, clash, assign, WANTED, type Settings } from '../app/settings.ts'
import { HALLS } from '../abyss/road/pupil.ts'
import type { AfCommand } from '../afterfall/commands.ts'
import { forecast, offer } from '../afterfall/events.ts'
import { D, station as growth } from '../afterfall/kit/rules.ts'
import { journal } from '../afterfall/kit/records.ts'
import { isMode, MODES } from '../unbound/list.ts'
import { FAMILY, isOwn } from '../unbound/state.ts'
import { modeLock, readCode, shareCode, STYLE_GOAL } from '../afterfall/modes.ts'
import { annexOf } from '../afterfall/pocket.ts'
import { armory, able, BOSS, BRANCH, MODE, WORLD } from '../afterfall/state.ts'
import { openStall, STALLS } from '../afterfall/station.ts'
import type { Best, Tally } from '../afterfall/types.ts'
import {
  ABILITIES,
  BRANCHES,
  CLUES,
  DECOR,
  ENDING_NAMES,
  FACILITY,
  GUIDE,
  LAWS,
  RECORD,
  RULES,
  TALE,
  TROPHIES,
} from '../afterfall/words.ts'
import { idle, type Control } from '../input/frame.ts'
import { equipCost } from '../meta/commands.ts'
import { context } from '../sim/kit.ts'
import { art, h } from './dom.ts'
import { MODE_SCENE } from './folio.ts'
import { moveName } from './extra.ts'
import { STORY } from './hud.ts'
import type { Screen } from './nav.ts'
import { ACTION, DURATION, ENEMY, keyName, NUM, T } from './text.ts'

type Kid = Node | string | null | false | undefined | Kid[]
const NODES: [string, string, number, string][] = [
  ['edge', 'Edge', 30, '+5% weapon damage'],
  ['flow', 'Flow', 80, 'Weapons change up to 20 ticks into a recovery instead of 14'],
  ['guard', 'Guard', 80, '2 more ticks to parry'],
  ['depth', 'Depth', 160, 'The first hit of each aerial attack gives 2 Soul'],
  ['legend', 'Legend', 300, 'A colored trail, and one free skill after ten different attacks'],
]
const MARKS = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS']
const GRADES = [0, 120, 300, 550, 900, 1400, 2200]
export const gradeOf = (n: number) => MARKS[GRADES.findLastIndex((g) => n >= g)] ?? 'D'
/** Time with hundredths, taken from simulation ticks. */
export const SPLIT = (ticks: number) =>
  `${DURATION(ticks)}.${String(Math.floor(((ticks % 120) * 100) / 120)).padStart(2, '0')}`
const WALL = (ms: number) => SPLIT((ms * 120) / 1000)

/** Every page of the expansion. Like the original pages they only build elements and send commands. */
export class AfterScreens {
  readonly D = D
  private app: App
  constructor(app: App) {
    this.app = app
  }
  private get s() {
    return this.app.screens
  }
  private get nav() {
    return this.app.nav
  }
  private get K() {
    return this.app.G.af!
  }
  private get P() {
    return this.app.G.af!.p
  }
  private send(cmd: AfCommand, say = '') {
    return this.app.act(cmd, say)
  }
  /** Sends a command and rebuilds the open page. */
  private async put(cmd: AfCommand, say = '') {
    const r = await this.send(cmd, say)
    if (r.ok && this.nav.open) this.nav.refresh()
    return r
  }
  private btn: App['screens']['btn'] = (o, act) => this.s.btn(o, act)
  private pic(path: string, cls = '') {
    return h('img', {
      class: `shot ${cls}`,
      src: `${this.app.platform.media}afterfall/${path}`,
      alt: '',
      loading: 'lazy',
      decoding: 'async',
    })
  }
  modeName(m: string) {
    return MODE[m]?.name ?? m
  }
  weaponLine(w: string) {
    const d = (this.app.unbound ?? this.app.full!).weapons[w as 'scythe']
    const [a, b, c] = d.windActiveRecovery
    return `Damage ${d.damage} · Reach ${d.reach} m · Timing ${a}/${b}/${c} ticks · ${d.super}`
  }

  // The letter

  /** The sealed letter. `close` returns to where it was found. */
  letter(close: () => void, visit = false): Screen {
    return {
      id: 'letter', clear: !visit, first: 'open', back: close,
      build: () => this.s.panel('A sealed letter', 'slim', art('letter', 90), [
        h('p', null, TALE.letter),
        h('p', { class: 'quiet' }, 'Opening it names the courier and shows a way from every Sanctuary to the Last Station. Nothing on the way down depends on it, and it will wait.'),
      ], [
        this.btn({ key: 'open', label: 'Break the seal' }, () => void this.app.after.accept(visit)),
        this.btn({ key: 'back', label: 'Leave it' }, close),
      ]),
    } // prettier-ignore
  }
  /** Offers the preferred controls of the expansion where the original game already uses them. */
  controls(done: () => void): Screen {
    const { app } = this
    const s = JSON.parse(JSON.stringify(app.settings)) as Settings
    const rows = () =>
      Object.entries(WANTED).flatMap(([a, list]) =>
        list.map(([slot, code]) => {
          const action = a as Control
          const mine = s.game[action][slot] === code
          const hit = mine ? null : clash(s, 'game', action, slot, code)
          return h('div', { class: 'row' },
            h('span', { class: 'what' }, ACTION[action]),
            this.btn({
              key: `w-${a}-${slot}`, label: mine ? `${keyName(code)} is set` : `Use ${keyName(code)}`, on: mine,
              note: mine ? '' : hit ? `now ${ACTION[hit.action as Control]}` : 'free',
            }, () => {
              if (mine) return
              const put = (how: 'swap' | 'replace') => {
                if (!assign(s, 'game', action, slot, code, how)) app.hud.toast('This action needs at least one control')
                this.nav.refresh()
              }
              if (!hit) return put('replace')
              this.nav.push(this.clash(keyName(code), ACTION[hit.action as Control], put))
            }),
            h('span', { class: 'quiet' }, `Now ${keyName(s.game[action][slot]!)}`))
        })) // prettier-ignore
    const end = async (keep: boolean) => {
      this.nav.pop('newControls')
      if (keep) await app.keepSettings(s)
      done()
    }
    return {
      id: 'newControls', first: 'keep', back: () => void end(false),
      build: () => this.s.panel('New controls', 'wide', null, [
        h('p', { class: 'quiet' }, 'Your present controls are unchanged. These actions are new, and some of their usual keys are already taken.'),
        this.s.list(
          ...rows(),
          h('h3', null, 'What they do'),
          ...GUIDE.map((g) => h('p', { class: 'quiet' }, h('b', null, `${g.title}. `), ...app.hud.rich(g.text))),
        ),
      ], [this.btn({ key: 'keep', label: 'Keep these controls' }, () => void end(true)), this.btn({ key: 'back', label: 'Leave everything as it was' }, () => void end(false))]),
    } // prettier-ignore
  }
  /** Choice between two actions that want the same control. */
  clash(code: string, other: string, put: (how: 'swap' | 'replace') => void): Screen {
    const go = (how: 'swap' | 'replace') => {
      this.nav.pop('clash')
      put(how)
    }
    return {
      id: 'clash', over: true, first: 'no', back: () => this.nav.pop('clash'),
      build: () => this.s.panel(`${code} is already used`, 'slim', null, [
        h('p', null, `It belongs to “${other}”.`), h('p', { class: 'quiet' }, 'Swapping hands the old control over. Replacing leaves the other action without this one.'),
      ], [
        this.btn({ key: 'swap', label: 'Swap' }, () => go('swap')), this.btn({ key: 'replace', label: 'Replace' }, () => go('replace')), this.btn({ key: 'no', label: T.cancel }, () => this.nav.pop('clash')),
      ]),
    } // prettier-ignore
  }

  // Residents

  private faces() {
    return h('canvas', { class: 'faces', width: '1500', height: '560', 'aria-hidden': 'true' })
  }
  private speech(id: string, mine: boolean, text: string) {
    const b = BRANCH[id]!
    return h('p', { class: 'speech' }, this.app.settings.speaker ? h('b', { class: 'brass' }, mine ? 'Iri' : `${b.rescue}, ${b.job}`) : null, h('span', null, text))
  } // prettier-ignore
  /** The resident explains what is missing. */
  task(id: string): Screen {
    const b = BRANCH[id]!
    this.app.after.talking = { id, mood: 'doubt', mine: false, at: 0 }
    const close = () => {
      this.app.after.talking = null
      this.app.closeAsk()
    }
    return {
      id: 'talk', clear: true, first: 'ok', back: close,
      build: () => h('div', { class: 'talk', 'aria-label': b.rescue }, this.faces(), h('div', { class: 'words' },
        this.speech(id, false, BRANCHES[id]!.task), h('p', { class: 'quiet' }, ...this.app.hud.rich(BRANCHES[id]!.help)),
        h('div', { class: 'row' }, this.btn({ key: 'ok', label: 'I will try' }, close), this.btn({ key: 'reset', label: 'Begin the puzzle again' }, async () => {
          await this.send({ type: 'af', do: 'reset' })
          close()
        })))),
    } // prettier-ignore
  }
  /** Greeting of somebody who was already helped. */
  chat(id: string): Screen {
    const b = BRANCH[id]!
    const n = this.P.choices[id] ?? 0
    this.app.after.talking = { id, mood: 'relief', mine: false, at: 0 }
    const close = () => {
      this.app.after.talking = null
      this.app.closeAsk()
    }
    return {
      id: 'talk', clear: true, first: 'ok', back: close,
      build: () => h('div', { class: 'talk', 'aria-label': b.rescue }, this.faces(), h('div', { class: 'words' },
        this.speech(id, false, BRANCHES[id]!.after[n]),
        h('div', { class: 'row' }, this.btn({ key: 'ok', label: 'Go on' }, close), this.btn({ key: 'memory', label: 'Read the memory' }, () => this.nav.push(this.memory(id)))))),
    } // prettier-ignore
  }
  /** The conversation before a letter is answered. Both consequences are shown before the choice. */
  talk(id: string): Screen {
    const b = BRANCH[id]!
    const w = BRANCHES[id]!
    const book = this.app.after.cinema.book
    let page = 0
    const show = () => {
      this.app.after.talking = {
        id,
        mood: page === 0 ? 'neutral' : page === 1 ? 'doubt' : 'relief',
        mine: page === 1,
        at: this.app.after.talking?.at ?? 0,
      }
    }
    this.app.after.talking = null
    show()
    const close = () => {
      this.app.after.talking = null
      this.app.closeAsk()
    }
    const next = () => {
      page++
      show()
      this.nav.refresh()
      this.nav.refocus()
    }
    const pick = (n: 0 | 1) =>
      this.nav.push(
        this.s.confirm(
          n ? b.right : b.left,
          [w.after[n], 'This answer cannot be changed later in this story.'],
          'Give this answer',
          () => void this.app.after.answer(id, n),
          false,
        ),
      )
    return {
      id: 'talk', clear: true, first: 'next', back: () => {
        if (page === 0) return close()
        page--
        show()
        this.nav.refresh()
      },
      build: () => h('div', { class: 'talk', 'aria-label': b.rescue },
        page < 2 ? this.faces() : h('div', { class: 'choices' }, ...([0, 1] as const).map((n) => h('div', { class: 'card' },
          this.pic(book[`${id}.${n}`]?.path ?? ''), h('p', { class: 'quiet' }, w.after[n]), this.btn({ key: `a${n}`, label: n ? b.right : b.left }, () => pick(n))))),
        h('div', { class: 'words' },
          page === 0 ? this.speech(id, false, w.theirs) : page === 1 ? this.speech(id, true, w.mine) : h('p', { class: 'quiet' }, 'Both answers restore the lift and bring the same help. The pictures show what will change at the Station.'),
          page < 2 ? h('div', { class: 'row' }, this.btn({ key: 'next', label: 'Go on' }, next), this.btn({ key: 'back', label: 'Not yet' }, close)) : null)),
    } // prettier-ignore
  }
  memory(id: string): Screen {
    const b = BRANCH[id]!
    const n = this.P.choices[id]
    const pop = () => this.nav.pop('memory')
    return {
      id: 'memory', over: true, first: 'ok', back: pop,
      build: () => this.s.panel(b.name, '', null, [
        n === undefined ? null : this.pic(this.app.after.cinema.book[`${id}.${n}`]?.path ?? ''),
        this.speech(id, false, BRANCHES[id]!.theirs), this.speech(id, true, BRANCHES[id]!.mine),
        n === undefined ? null : h('p', { class: 'quiet' }, `${n ? b.right : b.left}. ${BRANCHES[id]!.after[n]}`),
      ], [this.btn({ key: 'ok', label: 'Close' }, pop)]),
    } // prettier-ignore
  }

  // Doors and lifts

  lift(here: string, i: number): Screen {
    const { app } = this
    const R = app.G.run!
    const S = context(app.C, app.G, idle())
    const room = S.geo.room.id.split('/').pop()!
    const b = here
      ? BRANCH[here]!
      : D.branches.find((v) => (i === 904 ? `${v.to}.lesson` : `${v.from}.vault`) === room)!
    const free = this.P.doors.includes(b.id)
    const name = (w: string) => app.C.worlds[w]!.name
    const go = async (to: 'annex' | 'onward' | 'return', force = false) => {
      const r = await app.actQuiet({ type: 'af', do: 'lift', to, branch: b.id, ...(force ? { force } : {}) })
      if (r.ok) return app.unpause()
      if (r.why === 'event')
        return this.nav.push(
          this.s.confirm(
            'Leave this event behind?',
            [`${this.app.after.event(R.af!.ev!.id)?.name} is not finished. It will come again in a later descent.`],
            'Leave it',
            () => void go(to, true),
          ),
        )
      app.hud.toast(r.why)
    }
    const known = (w: string) => (this.K.found.includes(w) ? undefined : 'Find the way there once on foot.')
    return {
      id: 'lift', clear: true, first: 'a', back: app.closeAsk,
      build: () => this.s.panel(`${b.name} lift`, 'slim', art('bell', 84), [
        here && !free ? h('p', { class: 'quiet' }, `The far landing opens when ${b.rescue}’s letter is answered.`) : null,
        here
          ? this.btn({ key: 'a', label: 'Go back where you came from' }, () => void go('return'))
          : this.btn({ key: 'a', label: `Down to ${b.name}` }, () => void go('annex')),
        free ? this.btn({ key: 'on', label: `On to ${name(b.to)}`, why: known(b.to) }, () => void go('onward')) : null,
        !here && free ? this.btn({ key: 'up', label: `Back to ${name(b.from)}`, why: known(b.from) }, () => void go('return')) : null,
      ], [this.btn({ key: 'back', label: 'Stay here' }, app.closeAsk)]),
    } // prettier-ignore
  }
  hidden(id: string): Screen {
    const { app } = this
    const b = BOSS[id]
    const locked = id === 'god' && this.P.seals.length < 7
    return {
      id: 'hidden', clear: true, first: 'enter', back: app.closeAsk,
      build: () => this.s.panel('A hidden door', 'slim', art('reflection', 90), [
        h('p', { class: 'hurt' }, b?.name ?? 'Something waits here.'),
        h('p', { class: 'quiet' }, 'This guardian is stronger than the ones on the way down. Victory gives a seal and a technique. The door stays known in the Station.'),
      ], [
        this.btn({ key: 'enter', label: 'Enter', danger: true, why: locked ? 'Seven seals open this lens.' : undefined }, async () => {
          if ((await this.app.after.simple({ type: 'af', do: 'arena', id })).ok) app.unpause()
        }),
        this.btn({ key: 'back', label: 'Not now' }, app.closeAsk),
      ]),
    } // prettier-ignore
  }
  stall(): Screen {
    const { app } = this
    const R = app.G.run!
    const o = offer({ C: app.C, R })
    const effect = o ? app.C.catalog.blessings[o.i]?.[2] : ''
    return {
      id: 'stall', clear: true, first: 'buy', back: app.closeAsk,
      build: () => this.s.panel('The traveling stall', 'slim', h('span', null, 'Carried ', h('b', { class: 'brass num' }, NUM(R.pouch))), [
        o ? h('p', null, `${o.name}: ${effect}`) : h('p', null, 'Everything on the cart is already yours.'),
        h('p', { class: 'quiet' }, 'A quarter off the broker’s price. One blessing for each visit.'),
      ], [
        o ? this.btn({ key: 'buy', label: `Take ${o.name}`, note: `${NUM(o.cost)} shards`, why: R.pouch < o.cost ? `Needs ${NUM(o.cost - R.pouch)} more carried shards.` : undefined }, async () => {
          if ((await this.app.after.simple({ type: 'af', do: 'stall' }, `${o.name} received`)).ok) app.unpause()
        }) : null,
        this.btn({ key: 'back', label: 'Walk on' }, app.closeAsk),
      ]),
    } // prettier-ignore
  }

  // The Station

  /** Opens one facility. An unfinished one explains who is missing. */
  place(id: string, close: () => void): Screen {
    const S = { G: this.app.G }
    if (!openStall(S, id)) return this.shut(id, close)
    const page: Record<string, () => Screen> = {
      bell: () => this.services(close), lever: () => this.lever(close), desk: () => this.desk(close), workshop: () => this.workshop(close),
      training: () => this.training(close), portal: () => this.portal(close), map: () => this.map(close), garden: () => this.garden(close),
      clock: () => this.clock(close), residence: () => this.residence(close), museum: () => this.museum(close), research: () => this.bestiary(close),
      music: () => this.music(close),
    } // prettier-ignore
    return page[id]!()
  }
  private shut(id: string, close: () => void): Screen {
    const f = FACILITY[id]!
    const b = BRANCH[STALLS.find((s) => s.id === id)?.branch ?? '']
    const why =
      id === 'lever'
        ? 'The lever is cold. The first answered letter warms it.'
        : id === 'desk'
          ? 'The desk is locked until the last bell below has rung.'
          : id === 'clock'
            ? 'Nine small pins hold the clock shut. Every answered letter turns one.'
            : `${b?.rescue}, the ${b?.job}, used to work here. ${b?.name} is reached from the vault of ${this.app.C.worlds[b!.from]!.name}.`
    return {
      id: 'shut', clear: true, first: 'ok', back: close,
      build: () => this.s.panel(f.name, 'slim', art('lock', 84), [h('p', null, why)], [this.btn({ key: 'ok', label: 'Close' }, close)]),
    } // prettier-ignore
  }
  /** Everything in the Station from one list, so nobody has to walk. */
  services(close: () => void): Screen {
    const { app } = this
    const go = (id: string) => () => this.nav.push(this.place(id, () => this.nav.pop()))
    return {
      id: 'services', first: 'return', back: close,
      build: () => {
        const n = growth(this.P)
        const home = app.where === 'visit'
        const R = app.G.run!
        const back = R.af!.stack.at(-1)
        return this.s.panel('Station bell', 'wide', h('span', { class: 'quiet' }, `${this.P.letters.length} of 9 letters answered`), [h('div', { class: 'two' },
          h('div', { class: 'scroll col', 'data-column': '' },
            this.btn({ key: 'return', label: home ? 'Return to the title' : 'Return to the descent', note: home ? '' : back ? app.C.rooms[app.C.x!.ref(R.seed, R.route, back.ord)?.tid ?? R.route[back.ord] ?? '']?.world.replace(/^./, (c) => c.toUpperCase()) : '' }, async () => {
              if ((await this.send({ type: 'af', do: 'leave' })).ok && app.phase === 'playing') app.unpause()
            }),
            this.btn({ key: 'save', label: 'Save' }, async () => { if (await app.commit()) app.hud.toast('Progress saved') }),
            this.btn({ key: 'equip', label: 'Equip' }, () => this.nav.push(this.arsenal(() => this.nav.pop('arsenal')))),
            this.btn({ key: 'relics', label: 'Relics' }, () => this.nav.push(this.s.loadout(() => this.nav.pop('loadout')))),
            this.btn({ key: 'tether', label: 'Tether map' }, () => this.nav.push(this.s.map(() => this.nav.pop('map')))),
            this.btn({ key: 'board', label: 'Challenge board' }, () => this.nav.push(this.board(() => this.nav.pop('board')))),
            this.btn({ key: 'archive', label: 'Archive' }, () => this.nav.push(this.archive(() => this.nav.pop('archive'))))),
          h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Places'), ...STALLS.filter((s) => s.id !== 'bell').map((s) => {
            const open = openStall({ G: app.G }, s.id)
            return this.btn({ key: s.id, label: FACILITY[s.id]!.name, note: open ? (s.branch ? BRANCH[s.branch]!.rescue : '') : 'Closed' }, go(s.id))
          }), n.tier < 4 ? h('p', { class: 'quiet' }, ['The first answered letter lights a window.', 'Three letters light the lifts.', 'Six letters set the market tables.', 'Nine letters ring the great bell.'][n.tier]!) : null),
        )])
      },
    } // prettier-ignore
  }
  /** Starts the puzzle of this room again. Absent where there is none. */
  anew(): HTMLElement | null {
    const { app } = this
    const R = app.G.run
    const a = R?.af
    if (!R || !a || !(a.fx?.ord === R.ord || (a.puz && !a.puz.done && annexOf(context(app.C, app.G, idle()))))) return null
    return this.btn({ key: 'reset', label: 'Begin this puzzle again', note: a.fx?.ord === R.ord ? 'Both powers return' : '' }, async () => {
      if ((await this.send({ type: 'af', do: 'reset' })).ok) app.unpause()
    })
  } // prettier-ignore
  /** Lets the event of the next circle pass by. Absent when none is on its way. */
  pass(): HTMLElement | null {
    const { app } = this
    const f = app.G.run ? forecast(context(app.C, app.G, idle())) : null
    return f && this.btn({ key: 'pass', label: `Let ${f.name} pass`, note: 'No reward' }, () => void this.put({ type: 'af', do: 'skipEvent' }, `${f.name} will pass by`))
  } // prettier-ignore
  lever(close: () => void): Screen {
    return {
      id: 'lever', first: 'pull', back: close,
      build: () => {
        const on = this.K.lever
        const f = this.app.G.run ? forecast(context(this.app.C, this.app.G, idle())) : null
        const met = D.events.filter((e) => this.P.cosmetics.includes(e.id))
        return this.s.panel('Red lever', '', h('span', { class: on ? 'soul' : 'quiet' }, on ? 'Events are on' : 'Events are off'), [this.s.list(
          h('p', null, 'With the lever down, weather and strangers cross every second circle of a story descent. A Sanctuary bell warns you first, and one event can be let pass.'),
          h('p', { class: 'quiet' }, 'The first success gives a keepsake. Later ones add a stamp.'),
          f ? h('p', { class: 'brass' }, `Next: ${f.name}. ${f.warning}`) : null,
          ...D.events.map((e) => {
            const got = met.includes(e)
            return h('div', null, h('h3', null, got ? e.name : '???'), h('p', { class: 'quiet' }, got ? `${e.effect} ${e.goal}. Stamps: ${this.K.stamps[e.id] ?? 0}.` : 'Not met yet.'))
          }))], [
          this.btn({ key: 'pull', label: on ? 'Raise the lever' : 'Pull the lever' }, () => void this.put({ type: 'af', do: 'lever', on: !on }, on ? 'Events are off' : 'Events are on')),
          this.pass(),
          this.s.back('Leave', close),
        ])
      },
    } // prettier-ignore
  }
  desk(close: () => void): Screen {
    const { app } = this
    const p = this.P
    return {
      id: 'desk', first: growth(p).ending, back: close,
      build: () => {
        const n = p.letters.length
        const best = growth(p).ending
        const rows: ['letter' | 'chorus' | 'rest', string | undefined][] = [
          ['letter', undefined], ['chorus', n >= 6 ? undefined : `Needs six answered letters. You have ${n}.`],
          ['rest', n === 9 && p.seals.length === 8 ? undefined : `Needs nine letters and eight seals. You have ${n} and ${p.seals.length}.`],
        ]
        return this.s.panel('Letter desk', '', art('letter', 84), [
          h('p', { class: 'quiet' }, 'The pictures follow the letters you answered. An ending can be read again at any time.'),
          ...rows.map(([id, why]) => this.btn({ key: id, label: ENDING_NAMES[id]!, note: p.endings.includes(id) ? 'Read' : id === best ? 'Ready' : '', on: id === best, why }, async () => {
            // The ending is written before its first picture.
            const r = await this.send({ type: 'af', do: 'ending', id })
            if (!r.ok) return
            app.after.ending(id, () => app.credits(() => {
              app.play()
              this.nav.push(this.desk(app.closeAsk))
            }, id === 'rest'))
          })),
        ], [this.s.back('Leave', close)])
      },
    } // prettier-ignore
  }
  workshop(close: () => void): Screen {
    let at = 0
    let w: string = this.app.G.run?.weapon ?? this.app.G.profile.weapon
    const go = (i: number) => {
      at = (i + 2) % 2
      this.nav.refresh()
    }
    return {
      id: 'workshop', first: `m-${w}`, back: close, tab: (d) => go(at + d),
      build: () => this.s.panel('Workshop', 'wide', this.s.tabs(['Mastery', 'Relic bench'], at, go), at === 0 ? [
        h('div', { class: 'two' },
          h('div', { class: 'scroll col', 'data-column': '' }, ...armory(this.app.G).map((id) => this.btn({ key: `m-${id}`, label: this.app.full!.weapons[id as 'scythe'].name, note: `${NUM(this.P.xp[id] ?? 0)} practice`, on: id === w }, () => {
            w = id
            this.nav.refresh()
          }))),
          h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, this.app.full!.weapons[w as 'scythe'].name), ...NODES.map(([id, name, need, text]) => {
            const mine = this.P.skills[w] ?? []
            const has = mine.includes(id)
            const xp = this.P.xp[w] ?? 0
            const other = id === 'flow' ? 'guard' : id === 'guard' ? 'flow' : ''
            const step = id === 'flow' || id === 'guard' ? mine.includes('edge') : id === 'depth' ? mine.includes('flow') || mine.includes('guard') : id === 'legend' ? mine.includes('depth') : true
            const why = has ? text : mine.includes(other) ? `${text}. Only one of the two can be learned.` : xp < need ? `${text}. Needs ${need} practice, you have ${xp}.` : !step ? `${text}. Learn the step before it first.` : undefined
            const b = this.btn({ key: `n-${id}`, label: name, note: has ? 'Learned' : `${need}`, on: has, why }, () => void this.put({ type: 'af', do: 'node', weapon: w, node: id }, `${name} learned`))
            if (!why) b.querySelector('.lab')!.append(h('small', { class: 'why' }, text))
            return b
          }), this.btn({ key: 'respec', label: 'Unlearn the fork', why: (this.P.skills[w] ?? []).length > 1 ? undefined : 'Nothing past Edge has been learned.' }, () => void this.put({ type: 'af', do: 'respec', weapon: w }, 'Practice is kept. The steps can be learned again.')),
          h('p', { class: 'quiet' }, 'Practice comes from fighting with a weapon. Learning and unlearning are free.'))),
      ] : this.bench(), [this.s.back('Leave', close)]),
    } // prettier-ignore
  }
  private bench(): Kid[] {
    const { app } = this
    const now = app.G.run?.equip ?? app.G.profile.equip
    const names = (eq: { id: number; taint?: boolean }[]) => eq.map((e) => `${e.taint ? 'Reversed ' : ''}${app.C.catalog.relics.find((r) => r.id === e.id)?.name}`).join(', ') || 'No relics'
    return [
      h('p', { class: 'quiet' }, `Worn now: ${names(now)} (${equipCost(app.C, now)} points)`),
      ...[0, 1, 2].map((i) => {
        const set = this.K.loadouts[i]
        const input = h('input', { class: 'seed', maxlength: '24', value: set?.name ?? `Set ${i + 1}`, 'data-key': `name${i}`, 'aria-label': `Name of set ${i + 1}` })
        return h('div', { class: 'card' }, h('div', { class: 'row' }, input,
          this.btn({ key: `keep${i}`, label: 'Store what is worn' }, () => void this.put({ type: 'af', do: 'saveSet', i, name: input.value }, 'Set stored')),
          this.btn({ key: `use${i}`, label: 'Wear', why: set ? undefined : 'This place is empty.' }, () => void this.put({ type: 'af', do: 'loadSet', i }, `${set?.name} is worn`))),
          h('p', { class: 'quiet' }, set ? names(set.equip) : 'Empty'))
      }),
    ]
  } // prettier-ignore
  /** Bosses met so far. Hidden ones need a victory, original ones a sighting. */
  private bosses(): { id: string; name: string; phases: string[] }[] {
    const p = this.app.G.profile
    return [
      ...Object.values(this.app.full!.bosses).filter((b) => !b.id.startsWith('hidden.') && p.bestiary.includes(b.id)).map((b) => ({ id: `${b.id}.boss`, name: b.name, phases: STORY[b.id]?.phases ?? [] })),
      ...D.bosses.filter((b) => this.P.seals.includes(b.id) || this.K.sight.includes(b.id) || this.K.hidden.includes(b.id)).map((b) => ({ id: `hidden.${b.id}`, name: b.name, phases: b.phases })),
    ]
  } // prettier-ignore
  training(close: () => void): Screen {
    const { app } = this
    if (app.free.live) return app.free.ui.training(close)
    return {
      id: 'training', first: 'ring', back: close,
      build: () => this.s.panel('Training ring', 'wide', null, [
        h('p', { class: 'quiet' }, 'Practice happens in a copy. Shards, records, Soul and equipment stay exactly as they were.'),
        h('div', { class: 'two' },
          h('div', { class: 'col' },
            this.btn({ key: 'ring', label: 'Dummies' }, () => void app.after.startDrill({ kind: 'training', id: 'training' })),
            h('p', { class: 'quiet' }, 'One stands still, one strikes every 180 ticks and one floats.'),
            this.btn({ key: 'boxes', label: 'Show collision shapes', on: app.debug }, () => { app.debug = !app.debug; if (!app.debug) app.hud.diag(''); this.nav.refresh() }),
            this.btn({ key: 'inputs', label: 'Show input history', on: app.inputs }, () => { app.inputs = !app.inputs; this.nav.refresh() })),
          h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Guardians'), ...this.bosses().map((b) => this.btn({ key: b.id, label: b.name }, () => this.nav.push(this.rematch(b.id, b.name, b.phases))))),
        ),
      ], [this.s.back('Leave', close)]),
    } // prettier-ignore
  }
  rematch(id: string, name: string, phases: string[]): Screen {
    const pop = () => this.nav.pop('rematch')
    return {
      id: 'rematch', over: true, first: 'p0', back: pop,
      build: () => this.s.panel(name, 'slim', null, [h('p', { class: 'quiet' }, 'Practice only. Choose where the fight begins.'), ...phases.map((p, i) => this.btn({ key: `p${i}`, label: `Phase ${i + 1}: ${p}` }, () => void this.app.after.startDrill({ kind: 'boss', id, phase: i })))], [this.s.back(T.back, pop)]),
    } // prettier-ignore
  }
  portal(close: () => void): Screen {
    const { app } = this
    return {
      id: 'portal', first: 'back', back: close,
      build: () => this.s.panel('Portal chamber', 'wide', null, [h('div', { class: 'two' },
        h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Hidden doors'), h('p', { class: 'quiet' }, 'A door that was found once can be entered from here. Victory counts.'),
          ...D.bosses.map((b) => {
            const known = this.K.hidden.includes(b.id) || (b.id === 'courier' && this.P.letters.length === 9)
            return this.btn({ key: `h-${b.id}`, label: known ? b.name : '???', note: this.P.seals.includes(b.id) ? 'Seal won' : '', why: known ? undefined : b.unlock }, async () => {
              if ((await this.send({ type: 'af', do: 'arena', id: b.id })).ok) app.unpause()
            })
          })),
        h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Small worlds'), h('p', { class: 'quiet' }, 'Practice only, with a full Soul.'),
          ...D.quantum.map((q) => this.btn({ key: `q-${q.id}`, label: this.P.seen.includes(q.id) ? q.name : '???', why: this.P.seen.includes(q.id) ? undefined : 'Pass through it once in Expanded Quantum.' }, () => void app.after.startDrill({ kind: 'world', id: q.id }))),
          h('h3', null, 'Lifts'), ...D.branches.map((b) => this.btn({ key: `l-${b.id}`, label: b.name, note: this.P.doors.includes(b.id) ? 'Both ways open' : '', why: this.K.open.includes(b.id) ? undefined : 'Its latch is still closed.' }, () => void app.after.startDrill({ kind: 'room', id: `annex.${b.id}` })))),
      )], [this.s.back('Leave', close)]),
    } // prettier-ignore
  }
  map(close: () => void): Screen {
    return {
      id: 'stationMap', first: 'back', back: close, scrub: (d) => this.s.scroll(d),
      build: () => this.s.panel('Mira’s map', 'wide', h('span', { class: 'quiet' }, `${this.P.doors.length} of 9 lifts run both ways`), [h('div', { class: 'scroll cord' }, ...D.branches.map((b, i) => {
        const has = able(this.app.G, b.need)
        const done = this.P.doors.includes(b.id)
        const w = (x: string) => this.app.C.worlds[x]!.name
        return h('div', { class: `stop ${done ? 'got' : ''}` }, h('span', { class: 'bead' }, done ? '✓' : String(i + 1)),
          h('div', null, h('b', null, b.name), h('span', { class: 'quiet' }, `  ${w(b.from)} vault ↔ ${w(b.to)} landing`)),
          h('div', { class: 'bits' }, done ? 'Open' : this.K.open.includes(b.id) ? 'Latch open' : has ? 'Can be opened' : 'Sealed'),
          h('div', { class: 'bits' }, has ? `${ABILITIES[b.need]?.name}: ${ABILITIES[b.need]?.text}` : `Needs the ability of the guardian of ${w(b.source)}`,
            done && this.P.choices[b.id] !== undefined && b.id === 'bellspring' && this.P.choices[b.id] === 1 ? h('span', { class: 'soul' }, 'Second line drawn') : null))
      }))], [
        this.btn({ key: 'return', label: this.app.where === 'visit' ? 'Return to the title' : 'Return to the descent' }, async () => {
          if ((await this.send({ type: 'af', do: 'leave' })).ok && this.app.phase === 'playing') this.app.unpause()
        }),
        this.s.back('Leave', close),
      ]),
    } // prettier-ignore
  }
  garden(close: () => void): Screen {
    return {
      id: 'garden', first: 'back', back: close,
      build: () => this.s.panel('Greenhouse', '', null, [this.s.list(...D.branches.map((b) => {
        const has = this.K.garden.includes(b.id)
        return this.btn({ key: b.id, label: has ? BRANCHES[b.id]!.plant : 'Empty pot', note: has ? b.rescue : this.K.pend.includes(b.id) ? 'Sprouts after the next room' : '', why: has ? undefined : this.P.letters.includes(b.id) ? 'It needs one more finished room.' : `${b.rescue} is not home yet.` }, () => this.nav.push(this.memory(b.id)))
      }))], [this.s.back('Leave', close)]),
    } // prettier-ignore
  }
  clock(close: () => void): Screen {
    const { app } = this
    return {
      id: 'clock', first: 'enter', back: close,
      build: () => this.s.panel('Behind the loft clock', 'slim', null, [h('p', null, 'All nine pins are turned. Somebody in an old russet coat is waiting with a folded letter.')], [
        this.btn({ key: 'enter', label: 'Step through', danger: true }, async () => {
          if ((await this.send({ type: 'af', do: 'arena', id: 'courier' })).ok) app.unpause()
        }),
        this.s.back('Not now', close),
      ]),
    } // prettier-ignore
  }
  residence(close: () => void): Screen {
    return {
      id: 'residence', first: `d-${this.P.decor}`, back: close,
      build: () => this.s.panel('Residence', '', null, [this.s.list(h('h3', null, 'Wall color'),
        h('div', { class: 'row' }, ...Object.entries(DECOR).map(([id, name]) => this.btn({ key: `d-${id}`, label: name, on: this.P.decor === id }, () => void this.put({ type: 'af', do: 'decor', wall: id })))),
        h('h3', null, 'Keepsakes'), ...D.events.map((e) => {
          const has = this.P.cosmetics.includes(e.id)
          const on = this.K.shown.includes(e.id)
          return this.btn({ key: `k-${e.id}`, label: has ? e.reward : '???', on, note: has ? (on ? 'Shown' : 'Stored') : '', why: has ? undefined : 'Comes from an event.' }, () => void this.put({ type: 'af', do: 'show', id: e.id, on: !on }))
        }))], [this.s.back('Leave', close)]),
    } // prettier-ignore
  }
  museum(close: () => void): Screen {
    return {
      id: 'museum', first: 'back', back: close,
      build: () => this.s.panel('Museum', 'wide', null, [h('div', { class: 'two' },
        h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Nine memories'), ...D.branches.map((b) => {
          const has = this.P.letters.includes(b.id)
          return this.btn({ key: `m-${b.id}`, label: has ? b.memory : 'Empty pedestal', why: has ? undefined : CLUES.letters }, () => this.nav.push(this.memory(b.id)))
        })),
        h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Eight seals'), ...D.bosses.map((b) => {
          const has = this.P.seals.includes(b.id)
          return this.btn({ key: `s-${b.id}`, label: has ? b.name : 'Empty pedestal', note: has ? b.technique : '', why: has ? undefined : b.unlock }, () => this.nav.push(this.rematch(`hidden.${b.id}`, b.name, b.phases)))
        }),
        ...this.app.world.ui.exhibits(), h('h3', null, 'The first letter'), this.btn({ key: 'opening', label: 'Watch the opening again', why: this.app.where === 'drill' ? 'Not during practice.' : undefined }, () => this.app.after.opening(() => this.app.play())))),
      ], [this.s.back('Leave', close)]),
    } // prettier-ignore
  }
  music(close: () => void): Screen {
    const { app } = this
    const jam = app.audio.jukebox
    const end = () => {
      jam?.end()
      if (app.G.run) app.audio.place(app.G, app.C)
      close()
    }
    jam?.begin()
    return {
      id: 'music', first: 'play', back: end,
      build: () => {
        const list = jam?.list(app.G) ?? []
        const cur = jam?.now
        return this.s.panel('Music room', 'wide', h('span', { class: 'quiet' }, cur ? cur.title : 'Silence'), [h('div', { class: 'two' },
          h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Heard so far'), ...list.map((c) => this.btn({ key: `c-${c.id}`, label: c.title, on: cur?.id === c.id }, () => { void jam?.play(c.id); this.nav.refresh() }))),
          h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Layers'), ...(jam?.layers ?? []).map((l, i) => h('div', { class: 'row' }, this.btn({ key: `y-${i}`, label: l.name, on: l.on, note: l.on ? 'Playing' : 'Muted' }, () => { jam?.toggle(i); this.nav.refresh() }),
              jam!.layers.length < 2 || cur?.id.startsWith('base.') ? null : this.btn({ key: `z-${i}`, label: `Only ${l.name.toLowerCase()}`, on: jam!.alone === i }, () => { jam?.solo(i); this.nav.refresh() }))),
            this.btn({ key: 'loop', label: 'Repeat', on: !!jam?.loop }, () => { if (jam) jam.loop = !jam.loop; this.nav.refresh() }),
            this.btn({ key: 'play', label: jam?.paused ? 'Go on' : 'Pause', why: cur ? undefined : 'Choose a piece first.' }, () => { jam?.pause(); this.nav.refresh() }),
            this.btn({ key: 'next', label: 'Next piece', why: list.length ? undefined : 'Nothing has been heard yet.' }, () => { jam?.next(app.G); this.nav.refresh() }))),
        ], [this.s.back('Leave', end)])
      },
    } // prettier-ignore
  }

  // Equipment

  arsenal(close: () => void): Screen {
    const { app } = this
    if (app.free.live) return app.free.ui.arsenal(close)
    let at = 0
    const names = ['Weapons', 'Forms', 'Techniques']
    const go = (i: number) => {
      at = (i + 3) % 3
      this.nav.refresh()
    }
    return {
      id: 'arsenal', first: `p-${app.G.run?.weapon ?? app.G.profile.weapon}`, back: close, tab: (d) => go(at + d),
      build: () => {
        const s = app.G.run?.af?.s
        const own = armory(app.G)
        const first: string = s?.primary ?? (this.K.primary || app.G.profile.weapon)
        const second: string = s?.reserve ?? this.K.reserve
        const all = [...Object.keys(app.full!.weapons)]
        const col = (key: 'p' | 'r') => all.map((w) => {
          const has = own.includes(w)
          const on = (key === 'p' ? first : second) === w
          const b = this.btn({ key: `${key}-${w}`, label: has ? app.full!.weapons[w as 'scythe'].name : '???', on, note: on ? 'Equipped' : '', why: has ? undefined : D.weapons.some((x) => x.id === w) ? CLUES.weapons : 'Forge it at a Sanctuary.' }, () => {
            const [p, r] = key === 'p' ? [w, w === second ? first : second] : [w === first ? second || first : first, w === second ? '' : w]
            if (key === 'r' && w === first && !second) return app.hud.toast('Choose a second weapon first.')
            void this.put({ type: 'af', do: 'slots', primary: p!, reserve: r! })
          })
          if (has) b.querySelector('.lab')!.append(h('small', { class: 'why' }, this.weaponLine(w)))
          return b
        })
        const body: Kid[] = at === 0
          ? [h('div', { class: 'two' }, h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'First weapon'), ...col('p')), h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Second weapon ', app.hud.glyph('swap')), ...col('r')))]
          : at === 1
            ? [h('p', { class: 'quiet' }, ...app.hud.rich('{transform} takes on the chosen form when its charge is full.')), this.s.list(this.btn({ key: 'f-', label: 'No form', on: !this.K.form }, () => void this.put({ type: 'af', do: 'form', id: '' })), ...D.forms.map((f, i) => {
              const has = this.P.forms.includes(f.id)
              const b = this.btn({ key: `f-${f.id}`, label: has ? f.name : '???', on: this.K.form === f.id, why: has ? undefined : `Wakes with the letter of ${D.branches[i]?.name}.` }, () => void this.put({ type: 'af', do: 'form', id: f.id }, `${f.name} is ready`))
              if (has) b.querySelector('.lab')!.append(h('small', { class: 'why' }, `${f.advantage}. ${f.price}.`))
              return b
            }))]
            : [h('p', { class: 'quiet' }, ...app.hud.rich('Hold {ability} and press {strike}. A technique costs 35 Soul and rests for three seconds.')), this.s.list(this.btn({ key: 't-', label: 'No technique', on: !this.K.tech }, () => void this.put({ type: 'af', do: 'tech', id: '' })), ...D.bosses.map((b) => this.btn({ key: `t-${b.id}`, label: this.P.seals.includes(b.id) ? b.technique : '???', note: this.P.seals.includes(b.id) ? b.name : '', on: this.K.tech === b.id, why: this.P.seals.includes(b.id) ? undefined : CLUES.seals }, () => void this.put({ type: 'af', do: 'tech', id: b.id }, `${b.technique} is ready`))))]
        return this.s.panel('Equipment', 'wide', this.s.tabs(names, at, go), body, [this.s.back(T.back, close)])
      },
    } // prettier-ignore
  }

  // Challenges

  board(close: () => void): Screen {
    const { app } = this
    return {
      id: 'board', first: 'm-expedition', back: close,
      build: () => {
        const main = app.main
        const k = main.af!
        return this.s.panel('Challenge board', 'wide', h('span', { class: 'quiet' }, `${k.p.modeClears.length} of ${app.unbound ? D.modes.length + MODES.length : D.modes.length} cleared`), [
          h('p', { class: 'quiet' }, 'Every challenge is a separate attempt. Your descent, shards and Echo stay where they are.'),
          this.s.list(...D.modes.map((m) => {
            const why = modeLock(main, m.id)
            const live = !!app.sides[m.id]?.run
            const best = this.bestText(m.id, k.best[m.id])
            const b = this.btn({ key: `m-${m.id}`, label: m.name, note: live ? 'In progress' : best || (k.p.modeClears.includes(m.id) ? 'Cleared' : ''), why: why || undefined }, () => this.nav.push(this.mode(m.id)))
            b.querySelector('.lab')!.append(h('small', { class: 'why' }, why ? '' : RULES[m.id]![1]))
            return b
          }), ...app.free.ui.cards()),
        ], [this.btn({ key: 'code', label: 'Enter a shared code' }, () => this.nav.push(this.code())), this.btn({ key: 'records', label: 'Records' }, () => this.nav.push(this.stats())), this.s.back(T.back, close)])
      },
    } // prettier-ignore
  }
  private bestText(mode: string, b: Best | undefined): string {
    if (!b || (!b.clears && !b.score)) return ''
    if (mode === 'infinite') return `Floor ${b.score}`
    if (mode === 'style') return `Total ${NUM(b.score)}`
    if (mode === 'daily') return `${b.score} of 3 · ${SPLIT(b.ticks)}`
    return b.ticks ? SPLIT(b.ticks) : ''
  }
  mode(id: string, seed?: number): Screen {
    const { app } = this
    if (isMode(id)) return app.free.ui.mode(id)
    const m = MODE[id]!
    const k = app.main.af!
    const live = !!app.sides[id]?.run
    const pop = () => this.nav.pop('mode')
    let marathon = false
    let weapon = 'scythe'
    const day = new Date().toISOString().slice(0, 10)
    const used = k.daily.find((d) => d.day === day)
    const go = () => void app.after.startMode(id, { ...(seed === undefined ? {} : { seed }), marathon, weapon })
    const start = () => {
      if (live)
        return this.nav.push(
          this.s.confirm('Replace the open attempt?', ['Its progress ends without a record.'], 'Start again', ask),
        )
      ask()
    }
    const ask = () => {
      if (id === 'hardcore')
        this.nav.push(
          this.s.confirm(
            'One thread only',
            [
              'Death ends this attempt for good. There is no Echo and no second try at a guardian.',
              'It can be put down once and picked up again.',
            ],
            'Begin',
            go,
          ),
        )
      else go()
    }
    return {
      id: 'mode', first: live ? 'resume' : 'start', back: pop, scene: MODE_SCENE[id] ?? 'tower',
      build: () => {
        const best = k.best[marathon ? 'rush.marathon' : id]
        const soft = k.best[`${marathon ? 'rush.marathon' : id}.assisted`]
        return this.s.panel(m.name, '', h('span', { class: 'brass' }, `“${m.title}”`), [this.s.list(
          h('p', null, RULES[id]![0]), h('p', { class: 'quiet' }, `Goal: ${RULES[id]![1]}.`),
          this.s.facts([
            [RECORD[id] ?? 'Best', this.bestText(id, best) || '—'], ['With assists', this.bestText(id, soft) || '—'], ['Attempts', NUM((best?.runs ?? 0) + (soft?.runs ?? 0))],
            ...(id === 'daily' ? [['Today', used ? (used.done ? `${used.bosses} of 3` : 'Official attempt used') : 'Official attempt open'] as [string, string]] : []),
            ...(seed !== undefined ? [['Seed', String(seed)] as [string, string]] : []),
          ]),
          assisted(app.settings) ? h('p', { class: 'soul' }, 'Assists are on. The result goes to the assisted records, and every reward still counts.') : null,
          id === 'daily' ? h('p', { class: 'quiet' }, `${day} (UTC). The first attempt of a day is official on this device. Later ones are practice.`) : null,
          id === 'rush' ? this.btn({ key: 'marathon', label: 'Marathon', on: marathon, note: marathon ? 'On' : 'Off' }, () => { marathon = !marathon; this.nav.refresh() }) : null,
          id === 'infinite' ? h('div', { class: 'col' }, h('h3', null, 'Weapon'), ...armory(app.main).map((w) => this.btn({ key: `w-${w}`, label: app.full!.weapons[w as 'scythe'].name, on: weapon === w }, () => { weapon = w; this.nav.refresh() }))) : null,
        )], [
          live ? this.btn({ key: 'resume', label: 'Continue the attempt' }, () => void app.after.resumeMode(id)) : null,
          this.btn({ key: 'start', label: live ? 'Start again' : 'Start' }, start),
          this.s.back(T.back, pop),
        ])
      },
    } // prettier-ignore
  }
  private code(): Screen {
    const { app } = this
    const pop = () => this.nav.pop('code')
    const input = h('input', {
      class: 'seed',
      maxlength: '48',
      'data-key': 'text',
      'aria-label': 'Shared code',
      placeholder: 'AF1-…',
    })
    const use = () => {
      const c = readCode(input.value)
      if (!c) return app.hud.toast('This is not a code of this game.')
      if (c.rev !== app.full!.revision.slice(0, 8))
        return app.hud.toast('This code belongs to another version of the game.')
      if (c.mode === 'daily') return app.hud.toast('The daily seed comes from the date.')
      const why = modeLock(app.main, c.mode)
      if (why) return app.hud.toast(why)
      pop()
      this.nav.push(this.mode(c.mode, c.seed))
    }
    return {
      id: 'code', over: true, first: 'text', back: pop,
      build: () => this.s.panel('Shared code', 'slim', null, [h('p', { class: 'quiet' }, 'A code names a challenge, a game version and a seed. It is read as text and nothing in it is run.'), input], [this.btn({ key: 'use', label: 'Use' }, use), this.s.back(T.back, pop)]),
    } // prettier-ignore
  }
  next(): Screen {
    const { app } = this
    const R = app.G.run!
    const ch = R.af!.ch!
    const to = app.C.rooms[R.route[R.ord + 1] ?? '']
    return {
      id: 'next', clear: true, first: 'go', back: () => {},
      build: () => this.s.panel('One bell further', 'slim', h('span', { class: 'num' }, SPLIT(R.act)), [
        h('p', null, `${ch.split.length} of ${R.route.length} guardians defeated. Two health restored.`),
        h('p', { class: 'quiet' }, `Next: ${app.C.bosses[to?.role === 'boss' ? (to.id.startsWith('hidden.') ? to.id : to.world) : '']?.name ?? 'unknown'}`),
      ], [
        this.btn({ key: 'go', label: 'Go on' }, async () => { if ((await this.send({ type: 'af', do: 'next' })).ok) app.unpause() }),
        this.btn({ key: 'suspend', label: 'Suspend and return' }, () => void app.after.suspend()),
      ]),
    } // prettier-ignore
  }
  arena(): Screen {
    const { app } = this
    const ch = app.G.run!.af!.ch!
    return {
      id: 'arena', clear: true, first: `a${ch.arena}`, back: () => {},
      build: () => this.s.panel('Style Trials', '', h('span', { class: 'brass' }, `Style ${NUM(ch.score[ch.arena] ?? 0)}`), [
        h('p', { class: 'quiet' }, `Reach ${NUM(STYLE_GOAL)} in each of the three arenas. The best score of each one counts.`),
        ...ch.score.map((v, i) => this.btn({ key: `a${i}`, label: `Arena ${i + 1}`, note: `${NUM(v)} · ${gradeOf(v)}${v >= STYLE_GOAL ? ' ✓' : ''}`, on: i === ch.arena }, async () => {
          if ((await this.send({ type: 'af', do: 'round', i })).ok) app.unpause()
        })),
      ], [this.btn({ key: 'end', label: ch.score.every((v) => v >= STYLE_GOAL) ? 'Finish' : 'End the attempt' }, () => void app.after.leave())]),
    } // prettier-ignore
  }
  /** The authored routes of one weapon. The chosen one is shown step by step during practice. */
  routes(weapon: string): Screen {
    const { app } = this
    const C = app.full!
    const pop = () => this.nav.pop('routes')
    const list = C.routes.filter((r) => r.weapon === weapon)
    const own = armory(app.G)
    const now = app.after.guide?.name
    return {
      id: 'routes', first: `r-${Math.max(0, list.findIndex((r) => r.name === now))}`, back: pop,
      build: () => this.s.panel('Practice routes', '', h('span', { class: 'quiet' }, C.weapons[weapon as 'scythe'].name), [this.s.list(
        this.btn({ key: 'none', label: 'No route', on: !now }, () => app.after.learn(null)),
        ...list.map((r, i) => {
          const lack = r.steps.map((k) => k.split('.')[0]!).find((w) => !own.includes(w))
          const steps = r.steps.map((k) => moveName(C, k)).join(' → ')
          const b = this.btn({ key: `r-${i}`, label: r.name, on: r.name === now, why: lack ? `Needs the ${C.weapons[lack as 'scythe'].name}.` : undefined }, () => app.after.learn(r))
          if (!lack) b.querySelector('.lab')!.append(h('small', { class: 'why' }, steps))
          return b
        }))], [this.s.back(T.back, pop)]),
    } // prettier-ignore
  }
  /** Asked once, before the first descent of a save. */
  welcome(go: () => void): Screen {
    const { app } = this
    return {
      id: 'welcome', first: 'school', back: () => this.nav.pop('welcome'),
      build: () => this.s.panel('Before the bridge', 'slim', null, [
        h('p', null, 'The couriers keep a school above the bridge. Nine halls show you everything a courier can do, one step at a time.'),
        h('p', { class: 'quiet' }, 'You can leave at any moment and come back from the title.'),
      ], [
        this.btn({ key: 'school', label: 'Go to the school' }, () => void app.after.startSchool()),
        this.btn({ key: 'bridge', label: 'Straight to the bridge' }, () => { void app.remember('school'); go() }),
      ]),
    } // prettier-ignore
  }
  /** The nine halls. Every one can be entered at once. */
  halls(close: () => void): Screen {
    const { app } = this
    const has = (id: string) => app.main.profile.hints.includes(id)
    const next = HALLS.find((q) => !has(q.id)) ?? HALLS[0]!
    return {
      id: 'halls', first: next.id, back: close,
      build: () => this.s.panel('The couriers’ school', 'slim', h('span', { class: 'quiet num' }, `${HALLS.filter((q) => has(q.id)).length} of ${HALLS.length}`), [
        h('p', { class: 'quiet' }, 'Nothing here can be lost, and nothing you find here is kept.'),
        h('div', { class: 'scroll col' }, ...HALLS.map((q) => this.btn({ key: q.id, label: `${has(q.id) ? '✓ ' : ''}${q.name}`, note: `${q.n} exercises` }, () => void app.after.startSchool(q.id)))),
      ], [this.s.back(T.back, close)]),
    } // prettier-ignore
  }
  /** Pause page of the school. */
  private lesson(): Screen {
    const { app } = this
    return {
      id: 'school', first: 'resume', back: () => app.unpause(),
      build: () => {
        const c = app.after.card!
        return this.s.panel(c.name, 'slim', h('span', { class: 'quiet num' }, `${c.done} of ${c.all}`), [
          h('p', { class: 'brass' }, c.title), h('p', null, ...app.hud.rich(c.text)),
          h('div', { class: 'col' },
            this.btn({ key: 'resume', label: T.resume }, () => app.unpause()),
            this.btn({ key: 'skip', label: 'Skip this exercise', why: c.id ? undefined : 'No exercise is asked for where you stand.' }, async () => { if (await app.deep.set({ act: 'learn', id: c.id })) app.unpause() }),
            this.btn({ key: 'halls', label: 'Another hall' }, () => this.nav.push(this.halls(() => this.nav.pop('halls')))),
            this.btn({ key: 'controls', label: 'Controls' }, () => this.nav.push(this.s.settings(4))),
            this.btn({ key: 'settings', label: T.settings }, () => this.nav.push(this.s.settings())),
            this.btn({ key: 'leave', label: 'Leave the school', note: app.after.waiting ? 'Back to your descent' : 'Back to the title' }, () => app.after.leaveDrill())),
        ])
      },
    } // prettier-ignore
  }
  /** Behind the last hall. */
  graduate(): Screen {
    const { app } = this
    const fresh = !app.main.run
    const leave = () => app.after.leaveDrill()
    return {
      id: 'graduate', first: 'go', back: leave,
      build: () => this.s.panel('The last bell', 'slim', null, [
        h('p', null, 'You know everything that can be taught up here. The rest is down there.'),
        h('p', { class: 'quiet' }, 'The school stays open. You find it at the title.'),
      ], [
        fresh ? this.btn({ key: 'go', label: 'Begin the descent' }, () => { leave(); void app.begin({ mode: 'campaign', start: 0 }) }) : this.btn({ key: 'go', label: app.after.waiting ? 'Back to your descent' : 'Title' }, leave),
        fresh ? this.btn({ key: 'title', label: 'Title' }, leave) : null,
      ]),
    } // prettier-ignore
  }
  /** Pause page of practice. Weapons change by starting the same place again. */
  practice(): Screen {
    const { app } = this
    if (app.after.card) return this.lesson()
    const R = app.G.run!
    const all = !!R.af!.ub
    const own = all ? [...FAMILY] : armory(app.G)
    const name = (w: string) => (w ? app.C.weapons[w as 'scythe'].name : 'None')
    const arm = (key: string, label: string, now: string, all: string[], put: (w: string) => [string, string]) => {
      const turn = (d: number) => app.after.againDrill(put(all[(all.indexOf(now) + d + all.length) % all.length]!))
      const b = this.btn(
        { key, label, note: `◂ ${name(now)} ▸`, why: all.length < 2 ? 'You own no other weapon yet.' : undefined },
        () => turn(1),
      )
      b.dataset.adjust = ''
      b.addEventListener('adjust', (e) => turn((e as CustomEvent<number>).detail))
      return b
    }
    return {
      id: 'practice', clear: true, first: 'resume', back: () => app.unpause(),
      build: () => {
        const { primary: p, reserve: r } = R.af!.s
        const full = R.af!.ch!.endless
        const pair = (...b: HTMLElement[]) => h('div', { class: 'row' }, ...b)
        // One step stands alone, so that a held direction cannot move the choice away from it.
        return h('div', { class: 'photo', 'aria-label': 'Practice' }, h('div', { class: 'col strip high' }, h('h3', null, 'Practice'),
          this.btn({ key: 'resume', label: T.resume }, () => app.unpause()),
          this.btn({ key: 'step', label: 'One step', note: `${NUM(R.act)}` }, () => { app.nudge(); if (this.nav.top?.id === 'practice') this.nav.refresh() }),
          h('p', { class: 'quiet' }, 'Moves time by 1/120 of a second with the controls you hold.'),
          pair(this.btn({ key: 'soul', label: 'Unlimited Soul', on: full }, () => void this.put({ type: 'af', do: 'soul', on: !full })), this.btn({ key: 'again', label: 'Start again' }, () => app.after.againDrill())),
          pair(this.btn({ key: 'boxes', label: 'Collision shapes', on: app.debug }, () => { app.debug = !app.debug; if (!app.debug) app.hud.diag(''); this.nav.refresh() }), this.btn({ key: 'inputs', label: 'Input history', on: app.inputs }, () => { app.inputs = !app.inputs; this.nav.refresh() })),
          pair(this.btn({ key: 'playback', label: 'Play back', note: `${Math.floor(app.recorded)} s`, why: app.recorded ? undefined : 'Nothing has been recorded yet.' }, () => app.after.playBack()), this.btn({ key: 'mark', label: app.after.replaying ? 'Stop playback' : 'Record from here' }, () => app.after.mark())),
          arm('first', 'First weapon', p, own.filter((w) => w !== r), (w) => [w, r]),
          arm('second', 'Second weapon', r, ['', ...own.filter((w) => w !== p)], (w) => [p, w]),
          pair(this.btn({ key: 'route', label: 'Practice route', note: app.after.guide?.name ?? 'None' }, () => this.nav.push(this.routes(p))), app.world.life ? this.btn({ key: 'watch', label: 'Watch' }, () => this.nav.push(app.world.book.previews(p))) : h('span')),
          all ? pair(this.btn({ key: 'arsenal', label: 'Arsenal' }, () => this.nav.push(app.free.ui.arsenal(() => this.nav.pop('arsenal'))))) : null,
          this.btn({ key: 'blows', label: 'Damage list', note: app.after.blows.length ? NUM(app.after.blows.reduce((n, b) => n + b.n, 0)) : '', why: app.after.blows.length ? undefined : 'No blow has landed yet.' }, () => this.nav.push(this.blows())),
          pair(this.btn({ key: 'settings', label: T.settings }, () => this.nav.push(this.s.settings())), this.btn({ key: 'leave', label: 'Leave practice' }, () => void app.after.leaveDrill()))))
      },
    } // prettier-ignore
  }
  /** The latest blows of practice with their technique, newest first. */
  private blows(): Screen {
    const pop = () => this.nav.pop('blows')
    const all = this.app.after.blows
    const sum = all.reduce((n, b) => n + b.n, 0)
    const time = ((all.at(-1)?.act ?? 0) - (all[0]?.act ?? 0)) / 120
    return {
      id: 'blows', over: true, first: 'back', back: pop,
      build: () => this.s.panel('Damage list', 'slim', null, [
        this.s.facts([['Blows', NUM(all.length)], ['Damage', NUM(sum)], ['Strongest', NUM(Math.max(0, ...all.map((b) => b.n)))], ...(time > 0 ? [['A second', NUM(Math.round(sum / time))] as [string, string]] : [])]),
        this.s.list(...[...all].reverse().map((b) => h('div', { class: 'row spread' }, h('span', null, h('span', { class: 'quiet' }, `${(b.act / 120).toFixed(2)} s `), b.move ? moveName(this.app.C, b.move) : 'Lasting effect'), h('b', null, NUM(b.n))))),
      ], [this.s.back(T.back, pop)]),
    } // prettier-ignore
  }
  drill(): Screen {
    const { app } = this
    return {
      id: 'drill', clear: true, first: 'again', back: () => void app.after.leaveDrill(),
      build: () => this.s.panel('Practice', 'slim', null, [h('p', null, 'The guardian falls. Nothing was written.')], [
        this.btn({ key: 'again', label: 'Again' }, () => app.after.againDrill()), this.btn({ key: 'playback', label: 'Play back' }, () => app.after.playBack()), this.btn({ key: 'leave', label: 'Leave' }, () => void app.after.leaveDrill()),
      ]),
    } // prettier-ignore
  }
  result(o: Outcome): Screen {
    const { app } = this
    const m = MODE[o.mode]!
    const won = o.over === 'won'
    const code = shareCode(o.mode, app.full!.revision, o.seed)
    return {
      id: 'result', clear: true, first: 'again', back: () => app.toTitle(),
      build: () => this.s.panel(won ? `${m.name} cleared` : o.over === 'left' ? `${m.name} ended` : T.breaks, '', h('span', { class: 'brass' }, o.best ? 'New best' : won ? `“${o.title}”` : ''), [this.s.facts([
        ['Simulation time', SPLIT(o.ticks)], ['Clock time', WALL(o.wall)], ['Hits taken', NUM(o.hits)],
        ...(o.split.length ? [['Guardians', `${o.split.length}`] as [string, string], ['Last split', SPLIT(o.split.at(-1)!)] as [string, string]] : []),
        ...(o.mode === 'style' ? [['Scores', o.score.map((v) => `${NUM(v)} ${gradeOf(v)}`).join(' · ')] as [string, string]] : []),
        ...(o.mode === 'survival' ? [['Waves', NUM(o.score[0] ?? 0)] as [string, string]] : []), ...(o.mode === 'forge' ? [['Techniques', NUM(o.score[0] ?? 0)] as [string, string]] : []),
        ...(o.mode === 'infinite' ? [['Loop', NUM(o.loop)] as [string, string]] : []),
        ...(o.mode === 'daily' || o.mode === 'post' ? [['Day', `${o.day}, ${o.official ? 'official, local' : 'practice'}`] as [string, string]] : []),
        ['Category', `${o.assisted ? 'Assisted' : 'Standard'}${o.marathon ? ', marathon' : ''}`], ...(isMode(o.mode) ? [] : [['Seed code', code] as [string, string]]),
      ])], [
        this.btn({ key: 'again', label: 'Try again' }, () => void app.after.startMode(o.mode, { marathon: o.marathon, ...(['random', 'infinite'].includes(o.mode) ? { seed: o.seed } : {}) })),
        isMode(o.mode) ? null : this.btn({ key: 'copy', label: 'Copy the code' }, () => void navigator.clipboard.writeText(code).then(() => app.hud.toast('Code copied'), () => app.hud.toast(code, 6000))),
        this.btn({ key: 'board', label: 'Challenge board' }, () => { app.toTitle(); this.nav.push(this.board(() => this.nav.pop('board'))) }),
        this.btn({ key: 'title', label: 'Title' }, () => app.toTitle()),
      ]),
    } // prettier-ignore
  }

  // Archive

  archive(close: () => void): Screen {
    let at = 0
    const names = ['Journal', 'Letters', 'Pictures', 'Goals', 'Records']
    const go = (i: number) => {
      at = (i + 5) % 5
      this.nav.refresh()
    }
    return {
      id: 'archive', first: 'back', back: close, tab: (d) => go(at + d), scrub: (d) => this.s.scroll(d),
      build: () => {
        const j = journal(this.P)
        return this.s.panel('Archive', 'wide', this.s.tabs(names, at, go), [
          h('p', { class: 'brass' }, `Afterfall ${j.percent}% · ${j.earned} of ${j.total}`),
          h('div', { class: 'scroll col', style: { gap: '22px' } }, ...(at === 0 ? this.journal() : at === 1 ? this.letters() : at === 2 ? this.pictures() : at === 3 ? this.goals() : this.records()) as Node[]),
        ], [this.s.back(T.back, close)])
      },
    } // prettier-ignore
  }
  private journal(): Kid[] {
    const p = this.P
    const group = (name: string, clue: string, rows: [string, boolean][]) => {
      const n = rows.filter((r) => r[1]).length
      return h('div', null, h('h3', null, name, h('span', { class: 'quiet num' }, `  ${n} of ${rows.length}`)),
        h('p', { class: 'ticks' }, ...rows.map(([t, has]) => h('span', { class: has ? 'got' : 'quiet' }, `${has ? '✓' : '·'} ${has ? t : '???'}`))),
        n < rows.length ? h('p', { class: 'quiet' }, `Next: ${clue}`) : null)
    } // prettier-ignore
    return [
      group('Letters', CLUES.letters, D.branches.map((b) => [b.name, p.letters.includes(b.id)])),
      group('Weapons', CLUES.weapons, D.weapons.map((b) => [b.name, p.unlocked.includes(b.id)])),
      group('Forms', CLUES.forms, D.forms.map((b) => [b.name, p.forms.includes(b.id)])),
      group('Small worlds', CLUES.worlds, D.quantum.map((b) => [b.name, p.seen.includes(b.id)])),
      group('Seals', CLUES.seals, D.bosses.map((b) => [b.name, p.seals.includes(b.id)])),
      group('Keepsakes', CLUES.events, D.events.map((b) => [b.reward, p.cosmetics.includes(b.id)])),
      group('Endings', CLUES.endings, ['letter', 'chorus', 'rest'].map((b) => [ENDING_NAMES[b]!, p.endings.includes(b)])),
      h('p', { class: 'quiet' }, 'Challenges and goals never count toward this number.'),
    ] // prettier-ignore
  }
  private letters(): Kid[] {
    if (this.K.letter !== 1) return [h('p', { class: 'quiet' }, 'A sealed letter waits beside the first Sanctuary bell.')]
    return [
      h('div', null, h('h3', null, 'The opening'), h('p', { class: 'quiet' }, `${TALE.seal} “${TALE.open}” ${TALE.moth}`)),
      ...D.branches.map((b) => this.P.letters.includes(b.id)
        ? h('div', null, h('h3', null, b.name), this.speech(b.id, false, BRANCHES[b.id]!.theirs), this.speech(b.id, true, BRANCHES[b.id]!.mine), h('p', { class: 'quiet' }, BRANCHES[b.id]!.after[this.P.choices[b.id] ?? 0]))
        : h('div', { class: 'quiet' }, h('h3', null, '???'), h('p', null, `Below the vault of ${this.app.C.worlds[b.from]!.name}.`))),
      ...(['letter', 'chorus', 'rest'] as const).filter((e) => this.P.endings.includes(e)).map((e) => h('div', null, h('h3', null, TALE.endings[e].name), h('p', { class: 'quiet' }, TALE.endings[e].lines.join(' ')))),
      ...D.quantum.filter((q) => this.P.seen.includes(q.id)).map((q) => h('div', null, h('h3', null, q.name), h('p', { class: 'quiet' }, `${LAWS[q.id]![0]} ${WORLD[q.id]!.power}: ${LAWS[q.id]![1]}`))),
    ]
  } // prettier-ignore
  /** Side rewards of the expanded floors: each uncovers one quarter of that world's picture. */
  private pictures(): Kid[] {
    const has = (id: string, n: number) => this.K.notes.includes(`${id}.${n}`)
    const n = D.quantum.reduce((s, q) => s + [0, 1, 2, 3].filter((i) => has(q.id, i)).length, 0)
    return [
      h('p', { class: 'quiet' }, `${n} of ${D.quantum.length * 4}. Each floor of an expanded world hides one piece where its rule is used to the full.`),
      ...D.quantum.filter((q) => this.P.seen.includes(q.id) || [0, 1, 2, 3].some((i) => has(q.id, i))).map((q) => {
        const k = [0, 1, 2, 3].map((i) => has(q.id, i))
        const got = k.filter(Boolean).length
        return h('div', null, h('h3', null, q.name, h('span', { class: 'quiet num' }, `  ${got} of 4`)),
          h('div', { class: 'quarters', role: 'img', 'aria-label': `${got} of 4 pieces found` }, got ? this.pic(`scenes/${q.id}.webp`) : null, ...k.map((f) => h('i', { class: f ? 'got' : '' }, f ? null : '?'))))
      }),
    ]
  } // prettier-ignore
  private goals(): Kid[] {
    return Object.entries(TROPHIES).map(([id, [name, text]]) => {
      const has = this.P.trophies.includes(id)
      return h('div', { class: has ? '' : 'quiet' }, h('h3', null, `${has ? '✓ ' : ''}${name}`), h('p', { class: 'quiet' }, text, has && this.K.queue.includes(id) ? '  Kept on this device until a platform confirms it.' : ''))
    })
  } // prettier-ignore
  private records(): Kid[] {
    const k = this.app.main.af!
    const name = (m: string) => MODE[m]?.name ?? { campaign: 'Campaign', quantum: 'Quantum' }[m] ?? m
    const rows = Object.entries(k.stats).filter(([, t]) => t.runs > 0)
    const fast = this.app.world.life ? this.app.world.book.times() : []
    if (!rows.length) return [h('p', { class: 'quiet' }, 'Numbers appear after the first finished descent.')]
    return [...(fast.length ? [h('div', null, h('h3', null, 'Fastest descents'), this.s.facts(fast))] : []), ...rows.map(([m, t]) => {
      const b = k.best[m]
      const split = k.splits[m]
      return h('div', null, h('h3', null, name(m)), this.s.facts([
        ...this.tally(t), ...(b && this.bestText(m, b) ? [['Best', this.bestText(m, b)] as [string, string]] : []),
        ...(split?.length ? [['Best splits', split.map((v) => SPLIT(v)).join(' · ')] as [string, string]] : []),
      ]))
    })]
  } // prettier-ignore
  private tally(t: Tally): [string, string][] {
    const top = Object.entries(t.by).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([w, n]) => `${this.app.full!.weapons[w as 'scythe']?.name ?? w} ${NUM(n)}`)
    return [
      ['Descents', NUM(t.runs)], ['Time', DURATION(t.ticks)], ['Deaths', NUM(t.deaths)], ['Falls', NUM(t.falls)], ['Defeated', NUM(t.kills)], ['Parries', NUM(t.parries)],
      ['Perfect dodges', NUM(t.dodges)], ['Damage given', NUM(t.given)], ['Damage taken', NUM(t.taken)], ['Letters answered', NUM(t.rescues)], ['Longest combo', NUM(t.combo)],
      ['Best style', `${NUM(t.style)} ${gradeOf(t.style)}`], ...(t.loop ? [['Deepest loop', NUM(t.loop)] as [string, string]] : []), ...(top.length ? [['Hits by weapon', top.join(', ')] as [string, string]] : []),
    ]
  } // prettier-ignore
  stats(): Screen {
    const pop = () => this.nav.pop('stats')
    return {
      id: 'stats', first: 'back', back: pop, scrub: (d) => this.s.scroll(d),
      build: () => this.s.panel('Records', 'wide', null, [h('div', { class: 'scroll col', style: { gap: '22px' } }, ...(this.records() as Node[]))], [this.s.back(T.back, pop)]),
    } // prettier-ignore
  }

  /** Enemies and guardians with a still-life viewer. Unknown entries stay silhouettes in every order. */
  bestiary(close: () => void): Screen {
    const { app } = this
    let by: 'circle' | 'name' = 'circle'
    let at = ''
    let clip = 0
    type Beast = {
      id: string
      name: string
      seen: boolean
      won: boolean
      home: string
      text: string
      tip: string
      order: number
      boss: string
    }
    const list = (): Beast[] => {
      const p = app.G.profile
      const rooms = Object.values(app.plain.rooms)
      const home = (kind: string) =>
        [
          ...new Set(
            rooms
              .filter((r) => r.spawns.some((s) => s.kind === kind))
              .map((r) => app.C.worlds[r.world]?.name ?? r.world),
          ),
        ]
          .slice(0, 4)
          .join(', ')
      const order = ['surface', ...D.branches.map((b) => b.from), 'nadir', 'refraction', 'tidal', 'echo', 'reaper']
      const all: Beast[] = [
        ...Object.values(app.C.enemies)
          .filter((e) => !isOwn(e.id))
          .map((e) => ({
            id: e.id,
            name: ENEMY[e.id]?.name ?? e.id,
            seen: p.bestiary.includes(e.id) || this.K.sight.includes(e.id),
            won: p.bestiary.includes(e.id),
            home: home(e.id),
            text: ENEMY[e.id]?.tell ?? '',
            tip: `${ENEMY[e.id]?.safe ?? ''} ${e.hp} health, ${e.damage} damage.`,
            order: order.findIndex((w) => rooms.some((r) => r.world === w && r.spawns.some((s) => s.kind === e.id))),
            boss: '',
          })),
        ...Object.values(app.C.bosses)
          .filter((b) => !b.id.startsWith('hidden.'))
          .map((b) => ({
            id: b.id,
            name: b.name,
            seen: p.bestiary.includes(b.id),
            won: p.bossClears.includes(b.id),
            home: app.C.worlds[b.id]?.name ?? '',
            text: `Phases: ${(STORY[b.id]?.phases ?? []).join(', ')}.`,
            tip: `${b.hp} health.`,
            order: 50 + order.indexOf(b.id),
            boss: `${b.id}.boss`,
          })),
        ...D.bosses.map((b, i) => ({
          id: `boss_${b.id}`,
          name: b.name,
          seen: this.K.hidden.includes(b.id) || this.P.seals.includes(b.id),
          won: this.P.seals.includes(b.id),
          home: app.C.worlds[b.world]?.name ?? b.world,
          text: `Phases: ${b.phases.join(', ')}.`,
          tip: b.moves.map((m) => D.patterns.find((x) => x.id === m)?.response).join(' '),
          order: 100 + i,
          boss: `hidden.${b.id}`,
        })),
      ]
      return all.sort((a, b) =>
        by === 'name' ? (a.seen === b.seen ? a.name.localeCompare(b.name) : a.seen ? -1 : 1) : a.order - b.order,
      )
    }
    return {
      id: 'bestiary', first: `e-${Math.max(0, list().findIndex((b) => b.seen))}`, back: close, tab: () => { by = by === 'name' ? 'circle' : 'name'; this.nav.refresh() },
      build: () => {
        const all = list()
        const cur = all.find((b) => b.id === at) ?? all.find((b) => b.seen)
        return this.s.panel('Bestiary', 'wide', this.s.tabs(['By circle', 'By name'], by === 'circle' ? 0 : 1, (i) => { by = i ? 'name' : 'circle'; this.nav.refresh() }), [h('div', { class: 'two' },
          h('div', { class: 'scroll col', 'data-column': '' }, ...all.map((b, i) => this.btn({ key: `e-${i}`, label: b.seen ? b.name : '???', note: b.won ? '✓' : '', on: cur?.id === b.id, why: b.seen ? undefined : 'Not met yet.' }, () => { at = b.id; clip = 0; this.nav.refresh() }))),
          h('div', { class: 'card' }, cur ? [
            h('canvas', { class: `viewer ${cur.seen ? '' : 'dark'}`, width: '640', height: '480', 'data-actor': cur.id, 'data-clip': String(clip), 'aria-label': cur.name }),
            h('h3', null, cur.name), h('p', { class: 'quiet' }, cur.home ? `Lives in ${cur.home}.` : ''), h('p', null, cur.text), h('p', { class: 'quiet' }, cur.won ? cur.tip : 'Defeat it to learn how to answer it.'),
            h('div', { class: 'row' }, this.btn({ key: 'clip', label: 'Next movement' }, () => { clip++; this.nav.refresh() }),
              cur.boss ? this.btn({ key: 'practice', label: 'Practice', why: cur.won ? undefined : 'Win once first.' }, () => this.nav.push(this.rematch(cur.boss, cur.name, cur.boss.startsWith('hidden.') ? BOSS[cur.boss.slice(7)]!.phases : (STORY[cur.id]?.phases ?? [])))) : null),
          ] : h('p', { class: 'quiet' }, 'Nothing has been met yet.')),
        )], [this.s.back('Leave', close)])
      },
    } // prettier-ignore
  }

  // Photo mode

  photo(): Screen {
    const { app } = this
    const cam = (app.after.camera = { zoom: 1, x: 0, y: 0, vignette: 0 })
    const shade = h('div', { class: 'vignette' })
    app.hud.root.hidden = true
    app.audio.pause()
    const end = () => {
      app.after.camera = null
      app.hud.root.hidden = false
      app.audio.resume()
      app.unpause()
    }
    const set = () => {
      cam.zoom = Math.min(2, Math.max(0.75, cam.zoom))
      cam.x = Math.min(12, Math.max(-12, cam.x))
      cam.y = Math.min(10, Math.max(-10, cam.y))
      cam.vignette = Math.min(50, Math.max(0, cam.vignette))
      shade.style.opacity = String(cam.vignette / 50)
      const t = document.querySelector('#menu .photo .num')
      if (t) t.textContent = `Zoom ×${cam.zoom.toFixed(2)} · Vignette ${cam.vignette}%`
    }
    const row = (key: string, label: string, act: (d: number) => void) => {
      const b = this.btn({ key, label, note: '◂ ▸' }, () => act(1))
      b.dataset.adjust = ''
      b.addEventListener('adjust', (e) => act((e as CustomEvent<number>).detail))
      return b
    }
    return {
      id: 'photo', clear: true, first: 'zoom', back: end,
      build: () => h('div', { class: 'photo', 'aria-label': 'Photo mode' }, shade, h('div', { class: 'col strip' },
        h('p', { class: 'num' }, 'Zoom ×1.00 · Vignette 0%'),
        row('zoom', 'Zoom', (d) => { cam.zoom += d * 0.125; set() }), row('x', 'Left and right', (d) => { cam.x += d; set() }), row('y', 'Up and down', (d) => { cam.y += d; set() }),
        row('vig', 'Vignette', (d) => { cam.vignette += d * 10; set() }),
        this.btn({ key: 'reset', label: 'Reset' }, () => { Object.assign(cam, { zoom: 1, x: 0, y: 0, vignette: 0 }); set() }),
        this.btn({ key: 'save', label: 'Save picture' }, async () => {
          const ok = await app.savePicture(cam.vignette).catch(() => false)
          app.hud.toast(ok ? 'Picture saved' : 'The picture was not saved')
        }),
        this.btn({ key: 'back', label: 'Close' }, end))),
    } // prettier-ignore
  }
}
