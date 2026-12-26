import type { App } from '../app/app.ts'
import { HUD_PARTS, livingDefaults, SWATCHES, type Settings, type Swatch } from '../app/settings.ts'
import { circlesOf, falls, nameOf, notes, pinned, placeOfRoom } from '../living/complete.ts'
import { local, roomKey } from '../living/hear.ts'
import { idle } from '../input/frame.ts'
import { D } from '../living/state.ts'
import { CLUE, GOALS, MOVES, TITLE_HOW } from '../living/words.ts'
import { armory } from '../afterfall/state.ts'
import { context } from '../sim/kit.ts'
import { moveName } from './extra.ts'
import { h } from './dom.ts'
import { tr } from './locale.ts'
import type { Screen } from './nav.ts'
import { DURATION, ENEMY, NUM, T } from './text.ts'

type Kid = Node | string | null | false | undefined | Kid[]
const PART: Record<(typeof HUD_PARTS)[number], string> = { hp: 'Health', soul: 'Soul', style: 'Style grade', clock: 'Clock', quest: 'Objective', map: 'Place and shards', prompts: 'Prompts' } // prettier-ignore
const TONE: Record<Swatch, string> = { ivory: 'Ivory', gold: 'Pale gold', amber: 'Amber', coral: 'Coral', rose: 'Rose', violet: 'Violet', sky: 'Sky', teal: 'Teal', lime: 'Lime' } // prettier-ignore
/** How the verbs of a weapon are asked for. */
const HOW: Record<string, string> = {
  open: '{strike}', return: '{strike} again', finish: '{strike} a third time', air: '{strike} in the air', turn: '{strike} again in the air', drop: '{strike} a third time in the air', launch: 'Up + {strike}', rush: '{dash}, then {strike}', end: 'Down + {strike} on the ground', charge: 'Hold {strike}, then let go',
  wall: 'Jump off a wall, then {strike}', sweep: 'Slide, then {strike}', counter: 'Parry, then {strike}', pogo: 'Down + {strike} in the air', hook: '{hook}, then {strike}', skill: '{hook} + {strike}', super: '{super} with full Soul',
} // prettier-ignore

/** The courier's book: everything of the living world that is read, searched, chosen or compared. */
export class BookScreens {
  private readonly app: App
  constructor(app: App) {
    this.app = app
  }
  private get s() {
    return this.app.screens
  }
  private get nav() {
    return this.app.nav
  }
  private get k() {
    return this.app.world.life!
  }
  private get C() {
    return this.app.living!
  }
  private btn: App['screens']['btn'] = (o, act) => this.s.btn(o, act)
  /** One line of text that is typed. It never leaves the page before it is used. */
  private field(key: string, label: string, value: string, max: number, set: (v: string) => void) {
    const i = h('input', { class: 'seed words', maxlength: String(max), value, 'data-key': key, 'aria-label': label, placeholder: label, autocomplete: 'off', spellcheck: 'false' }) // prettier-ignore
    i.addEventListener('input', () => set(i.value))
    return i
  }

  // The book

  book(tab = 0): Screen {
    let at = tab
    const names = ['Unsent letters', 'Observations', 'Goals', 'Finds', 'Circles', 'Falls']
    const go = (i: number) => {
      at = (i + names.length) % names.length
      this.nav.refresh()
    }
    this.app.world.dot = false
    return {
      id: 'book', first: 'back', back: () => this.nav.pop('book'), tab: (d) => go(at + d), scrub: (d) => this.s.scroll(d),
      build: () => this.s.panel('The courier’s book', 'wide', this.s.tabs(names, at, go), [
        h('div', { class: 'scroll col', style: { gap: '20px' } }, ...([() => this.letters(), () => this.seen(), () => this.goals(), () => this.finds(), () => this.circles(), () => this.falls()][at]!() as Node[])),
      ], [
        this.s.back(),
        at === 5 && Object.keys(this.k.p.heat).length ? this.btn({ key: 'clear', label: 'Forget every fall', danger: true }, () => this.nav.push(this.s.confirm('Forget every fall?', ['The marks on this page are removed. Nothing else changes.'], 'Forget them', () => void this.app.world.set({ act: 'heat' }).then(() => { this.nav.pop('confirm'); this.nav.refresh() })))) : null,
      ]),
    } // prettier-ignore
  }
  private letters(): Kid[] {
    const got = this.k.p.letters
    return [
      h('p', { class: 'quiet' }, `${got.length} of ${D.letters.length}. Nobody sent them. Some defeats leave one behind.`),
      ...D.letters.map((l, i) => h('div', { class: got.includes(l) ? '' : 'quiet' }, h('h3', null, `Letter ${i + 1}`), h('p', null, got.includes(l) ? `“${l}”` : 'Not found yet.'))),
    ] // prettier-ignore
  }
  private seen(): Kid[] {
    const list = notes(this.k)
    if (!list.length) return [h('p', { class: 'quiet' }, 'Stand still for a while below. Some places answer.')]
    return list.reverse().map((n) => h('div', null, h('h3', null, n.name), h('p', { class: 'quiet' }, n.text)))
  }
  private goals(): Kid[] {
    const { p, queue } = this.k
    return [
      h('p', { class: 'quiet' }, `${p.achievements.length} of ${D.achievements.length} optional goals. They are separate from the archive and open nothing.`),
      ...D.achievements.map((name, i) => {
        const has = p.achievements.includes(name)
        const wait = queue.includes(`living.${String(i + 1).padStart(2, '0')}`)
        return h('div', { class: has ? '' : 'quiet' }, h('h3', null, `${has ? '✓ ' : ''}${name}`), h('p', { class: 'quiet' }, has ? GOALS[i]! : 'Not reached yet.', has && wait ? '  Kept on this device until a platform confirms it.' : ''))
      }),
      h('h3', null, 'Names given to you'),
      ...D.titles.map((t, i) => h('p', { class: p.titles.includes(t) ? 'brass' : 'quiet' }, p.titles.includes(t) ? `${t}: ${TITLE_HOW[i]!.toLowerCase()}` : '???')),
    ] // prettier-ignore
  }
  private finds(): Kid[] {
    const f = this.k.finds
    if (!f.length) return [h('p', { class: 'quiet' }, 'The twenty most recent finds are listed here.')]
    return f.map((q) => h('div', { class: 'row spread' }, h('span', null, h('b', null, nameOf(this.C, q.id)), h('span', { class: 'quiet' }, `  ${placeOfRoom(this.C, q.at)}`)), h('span', { class: 'quiet num' }, `No. ${q.n}`))) // prettier-ignore
  }
  private circles(): Kid[] {
    const p = this.app.G.profile
    return circlesOf(this.C, this.app.G).map((c) => {
      const known = p.memories.includes(c.id) || p.bossClears.includes(c.id) || p.tethers.includes(c.id) || c.found > 0
      return h('div', { class: known ? '' : 'quiet' }, h('h3', null, known || c.id !== 'nadir' ? this.C.worlds[c.id]!.name : '???', h('span', { class: 'brass num' }, `  ${c.percent}%`), h('span', { class: 'quiet num' }, `  ${c.found} of ${c.total}`)),
        h('p', { class: 'ticks' }, ...c.parts.filter((q) => q.total).map((q) => h('span', { class: q.found === q.total ? 'got' : 'quiet' }, `${q.name} ${q.found}/${q.total}`))))
    }) // prettier-ignore
  }
  /** Where descents ended: a small plan of each room. More strokes mean more falls. */
  private falls(): Kid[] {
    const list = falls(this.C, this.k)
    const cold = Object.values(this.k.cold).reduce((a, b) => a + b, 0)
    if (!list.length) return [h('p', { class: 'quiet' }, 'No descent has ended yet.')]
    return [
      h('p', { class: 'quiet' }, `Each square is two metres wide. One stroke is one fall. Crossed strokes are more than three, a full square is six or more.${cold ? ` ${NUM(cold)} older falls are no longer shown one by one.` : ''}`),
      h('div', { class: 'plans' }, ...list.slice(0, 24).map((f) => {
        const r = this.C.rooms[f.tid]!
        const H = r.height + 4
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        const add = (tag: string, a: Record<string, string | number>) => {
          const e = document.createElementNS('http://www.w3.org/2000/svg', tag)
          for (const [n, v] of Object.entries(a)) e.setAttribute(n, String(v))
          svg.append(e)
        }
        svg.setAttribute('viewBox', `-14 -2 28 ${H}`)
        svg.setAttribute('aria-hidden', 'true')
        for (const q of r.platforms) add('rect', { x: q.x - q.w / 2, y: -q.y, width: q.w, height: 0.5, class: 'shelf' })
        for (const [cx, cy, n] of f.cells) {
          const x = cx * 2
          const y = -(cy + 1) * 2
          if (n >= 6) add('rect', { x, y, width: 2, height: 2, class: 'full' })
          else for (let i = 0; i < n; i++) add('line', i < 3 ? { x1: x, y1: y + 0.5 + i * 0.7, x2: x + 0.5 + i * 0.7, y2: y, class: 'stroke' } : { x1: x + 2, y1: y + 0.5 + (i - 3) * 0.7, x2: x + 1.5 - (i - 3) * 0.7, y2: y, class: 'stroke' })
          add('rect', { x, y, width: 2, height: 2, class: 'edge' })
        }
        const fig = h('figure', { 'aria-label': `${placeOfRoom(this.C, f.tid)}: ${f.n} falls` }, h('figcaption', null, placeOfRoom(this.C, f.tid), h('span', { class: 'quiet num' }, `  ${NUM(f.n)}`)))
        fig.prepend(svg)
        return fig
      })),
    ] // prettier-ignore
  }

  // Map notes and clues

  /** Clues that belong to a circle on the tether map. */
  pin(w: string) {
    const t = this.app.world.life && this.app.world.s.hints !== 'off' ? pinned(this.app.world.life, w) : ''
    return t ? h('span', { class: 'brass' }, `✦ ${t}`) : null
  }
  notes(): Screen {
    const { app } = this
    const pop = () => this.nav.pop('notes')
    const R = app.G.run
    const here = () => {
      const S = context(app.C, app.G, idle())
      return { id: roomKey(S), ...local(S, S.P.x, S.P.y) }
    }
    return {
      id: 'notes', first: R ? 'add' : 'back', back: pop,
      build: () => {
        const k = this.k
        return this.s.panel('Notes on the map', '', h('span', { class: 'quiet num' }, `${k.marks.length} of 128`), [this.s.list(
          ...k.marks.map((m, i) => h('div', { class: 'row' }, h('span', { class: 'what' }, placeOfRoom(this.C, m.id)),
            this.btn({ key: `n-${i}`, label: m.note || 'No words, only a mark' }, () => this.nav.push(this.write(m.note, (text) => app.world.set({ act: 'mark', n: i, id: m.id, text })))),
            this.btn({ key: `x-${i}`, label: 'Remove', cls: 'mini' }, () => void app.world.set({ act: 'unmark', n: i }).then(() => this.nav.refresh())))),
          k.marks.length ? null : h('p', { class: 'quiet' }, 'A note stays where it was written, in every later descent.'),
        )], [
          this.btn({ key: 'add', label: 'Write a note here', why: !R ? 'Only during a descent.' : k.marks.length >= 128 ? 'The map holds 128 notes.' : undefined }, () => { const at = here(); this.nav.push(this.write('', (text) => app.world.set({ act: 'mark', ...at, text }))) }),
          this.s.back(T.back, pop),
        ])
      },
    } // prettier-ignore
  }
  private write(old: string, put: (text: string) => Promise<{ ok: boolean }>): Screen {
    let text = old
    const pop = () => this.nav.pop('write')
    return {
      id: 'write', over: true, first: 'text', back: pop,
      build: () => this.s.panel('Your note', '', null, [this.field('text', 'Up to 120 characters', text, 120, (v) => (text = v))], [
        this.btn({ key: 'ok', label: 'Keep' }, () => void put(text).then((r) => { if (!r.ok) return; pop(); this.nav.refresh() })), this.s.back(T.cancel, pop),
      ]),
    } // prettier-ignore
  }

  // Hints

  /** Attempts that ended in this room, once there were three. */
  stuck(): number {
    const { app } = this
    if (!app.world.live || app.world.s.hints === 'off' || !app.G.run) return 0
    const n = this.k.q.answers[roomKey(context(app.C, app.G, idle()))] ?? 0
    return n >= 3 ? n : 0
  }
  /** The first look gives direction. The exact steps come only when they are asked for again. */
  hint(): Screen {
    const { app } = this
    let deep = app.world.s.hints === 'direct'
    const pop = () => this.nav.pop('hint')
    const w = app.G.run ? (this.C.rooms[roomKey(context(app.C, app.G, idle()))]?.world ?? '') : ''
    return {
      id: 'hint', over: true, first: deep ? 'back' : 'more', back: pop,
      build: () => {
        const foe = this.k.last?.cause.split('/').at(-1)?.replace(/\d+$/, '') ?? ''
        const e = app.G.profile.bestiary.includes(foe) ? ENEMY[foe] : undefined
        const c = CLUE[w]
        const seen = !!c && this.k.p.seen.some((id) => D.rare.find((r) => r[0] === id)?.[2] === w)
        return this.s.panel('A hint', 'slim', null, [
          e ? h('p', null, deep ? e.safe : e.tell) : h('p', null, deep ? 'Every attack is announced by a shape. Ivory can be parried, coral must be left.' : 'Look at the shapes before the attack. They always come first.'),
          c && !seen ? h('p', { class: 'quiet' }, deep ? c[1] : c[0]) : null,
        ], [deep ? null : this.btn({ key: 'more', label: 'Tell me exactly' }, () => { deep = true; this.nav.refresh() }), this.s.back(T.back, pop)])
      },
    } // prettier-ignore
  }

  // Searchable moves

  moves(weapon = ''): Screen {
    const { app } = this
    const pop = () => this.nav.pop('moves')
    let q = ''
    let w = weapon
    const own = armory(app.G)
    const every = () => [
      ...own.flatMap((id) => Object.values(this.C.moves).filter((m) => m.weapon === id).map((m) => ({ weapon: id as string, name: moveName(this.C, m.key), how: id === 'whip' && this.C.feel?.impact && m.id === 'charge' ? 'Hold {heavy}, then let go' : HOW[m.id] ?? '', text: `${m.windup}/${m.active}/${m.recovery} ticks` }))),
      ...(this.k.on && this.k.moves ? Object.values(MOVES).map((m) => ({ weapon: '', ...m })) : []),
    ] // prettier-ignore
    const plain = (t: string) => t.replace(/[{}]/g, '').toLowerCase()
    const rows = () => {
      const f = q.trim().toLowerCase()
      return every().filter(
        (m) =>
          (!w || m.weapon === w) &&
          (!f || plain([m.name, m.how, m.text].flatMap((t) => [t, tr(t)]).join(' ')).includes(f)),
      )
    }
    const list = h('div', { class: 'scroll col' })
    const draw = () => {
      const r = rows()
      list.replaceChildren(...(r.length ? r.map((m) => h('div', { class: 'row spread' }, h('span', null, h('b', null, m.name), h('span', { class: 'quiet' }, `  ${m.weapon ? this.C.weapons[m.weapon as 'scythe'].name : 'Movement'}`)), h('span', null, ...app.hud.rich(m.how), h('small', { class: 'quiet' }, '  ', ...app.hud.rich(m.text))))) : [h('p', { class: 'quiet' }, 'Nothing fits. Clear the search to see everything.')]))
    } // prettier-ignore
    const turn = (d: number) => {
      const all = ['', ...own]
      w = all[(all.indexOf(w as never) + d + all.length) % all.length]!
      this.nav.refresh()
    }
    return {
      id: 'moves', first: 'find', back: pop, tab: turn,
      // From the field the arrows first reach the buttons below it. Everywhere else they walk through the list.
      scrub: (d) => (document.activeElement as HTMLElement | null)?.dataset.key !== 'find' && this.s.scroll(d),
      build: () => {
        draw()
        const arm = this.btn({ key: 'arm', label: 'Weapon', note: w ? this.C.weapons[w as 'scythe'].name : 'All' }, () => turn(1))
        return this.s.panel('Moves', 'wide', null, [this.field('find', 'Name or control', q, 40, (v) => { q = v; draw() }), h('div', { class: 'row' }, arm, this.btn({ key: 'wipe', label: 'Clear' }, () => { q = ''; w = ''; this.nav.refresh() }), app.phase === 'playing' || app.phase === 'title' ? this.btn({ key: 'previews', label: 'Watch a combination' }, () => this.nav.push(this.previews(w || own[0]!))) : null), list], [
          this.s.back(T.back, pop),
        ])
      },
    } // prettier-ignore
  }

  // Combination previews

  previews(weapon: string): Screen {
    const { app } = this
    const pop = () => this.nav.pop('previews')
    const own = armory(app.G) as string[]
    let w = weapon
    const turn = (d: number) => {
      w = own[(own.indexOf(w) + d + own.length) % own.length]!
      this.nav.refresh()
    }
    return {
      id: 'previews', first: 'p-0', back: pop, tab: turn,
      build: () => this.s.panel('Combinations', '', h('span', { class: 'quiet' }, this.C.weapons[w as 'scythe'].name), [this.s.list(
        ...this.C.routes.filter((r) => r.weapon === w).map((r, i) => {
          const b = this.btn({ key: `p-${i}`, label: r.name }, () => void app.world.watch(r))
          b.querySelector('.lab')!.append(h('small', { class: 'why' }, r.steps.map((k) => moveName(this.C, k)).join(' → ')))
          return b
        }))], [this.btn({ key: 'other', label: 'Next weapon', why: own.length < 2 ? 'You own no other weapon yet.' : undefined }, () => turn(1)), this.s.back(T.back, pop)]),
    } // prettier-ignore
  }
  /** Controls below a running preview. The picture itself belongs to the player object. */
  preview(): Screen {
    const { app } = this
    const p = () => app.world.show!
    return {
      id: 'preview', clear: true, first: 'again', back: () => app.world.unwatch(),
      build: () => h('div', { class: 'photo', 'aria-label': 'Combination' }, h('div', { class: 'reel' }, h('h3', null, p().name), h('div', { class: 'keys' }),
        h('div', { class: 'row' }, this.btn({ key: 'again', label: 'From the start' }, () => void p().restart()), this.btn({ key: 'half', label: 'Half speed', on: p().rate < 1 }, () => { p().rate = p().rate < 1 ? 1 : 0.5; this.nav.refresh() }),
          this.btn({ key: 'step', label: 'One step' }, () => p().nudge()), this.btn({ key: 'run', label: p().running ? 'Hold' : 'Run' }, () => { p().running = !p().running; this.nav.refresh() }),
          this.btn({ key: 'try', label: 'Try it' }, () => void app.world.attempt()), this.btn({ key: 'back', label: T.back }, () => app.world.unwatch())))),
    } // prettier-ignore
  }

  // Checkpoint

  /** Begins the present guardian again. What was won since the door is listed before anything happens. */
  restart(): Screen | null {
    const { app } = this
    const R = app.G.run
    if (!R?.check || R.check === 'due' || R.over || app.C.x?.refuse(app.G, 'phase')) return null
    let was: {
      profile: { secured: number }
      run: { pouch: number; hp: number; soul: number; act: number; rooms?: unknown }
    }
    try {
      was = JSON.parse(R.check) as typeof was
    } catch {
      return null
    }
    const pop = () => this.nav.pop('restart')
    const lantern = app.deep.road.quiet
    const row = (a: number, b: number) => `${NUM(a)} → ${NUM(b)}`
    return {
      id: 'restart', over: true, first: 'yes', back: pop,
      build: () => this.s.panel(lantern ? 'Back to the last lantern?' : 'Begin this fight again?', 'slim', h('span', { class: 'quiet' }, this.C.worlds[this.C.rooms[roomKey(context(app.C, app.G, idle()))]?.world ?? '']?.name ?? ''), [
        h('p', null, lantern ? 'You return to the last lantern, exactly as you left it.' : 'You return to the door of this guardian, exactly as you came in.'),
        this.s.facts([['Health', row(R.hp, was.run.hp)], ['Soul', row(Math.floor(R.soul), Math.floor(was.run.soul))], ['Carried shards', row(R.pouch, was.run.pouch)], ['Secured shards', row(app.G.profile.secured, was.profile.secured)], ['Time taken back', DURATION(R.act - was.run.act)]]),
      ], [this.btn({ key: 'yes', label: 'Begin again', why: app.writing ? 'The save is still being written.' : undefined }, () => void app.retryPhase(true)), this.s.back(T.cancel, pop)]),
    } // prettier-ignore
  }

  /** Before and after of a purchase. Nothing is paid until it is confirmed. */
  compare(o: {
    title: string
    rows: [string, string, string][]
    cost: string
    left: string
    lost?: string
    yes: string
    act: () => Promise<void>
  }): Screen {
    const pop = () => this.nav.pop('compare')
    return {
      id: 'compare', over: true, first: 'yes', back: pop,
      build: () => this.s.panel(o.title, 'slim', null, [
        this.s.facts([...o.rows.map(([n, a, b]) => [n, h('span', null, `${a} → `, h('b', { class: 'brass' }, b))] as [string, Kid]), ['Cost', o.cost], ['Left afterwards', o.left], ['Lost', o.lost ?? 'Nothing']]),
      ], [this.btn({ key: 'yes', label: o.yes }, () => { pop(); void o.act() }), this.s.back(T.cancel, pop)]),
    } // prettier-ignore
  }

  // Settings

  private find = ''
  /** Page of the settings. It edits the working copy of that screen, so Save and Discard behave as on every other page. */
  prefs(s: Settings, change: () => void): (HTMLElement | null)[] {
    const { app } = this
    const v = s.living
    const rows: [HTMLElement, string][] = []
    const add = (e: HTMLElement, words: string) => void rows.push([e, words.toLowerCase()])
    const turn = (key: string, label: string, now: string, go: (d: number) => void, note = '') => {
      const b = this.btn({ key, label, note: `◂ ${now} ▸` }, () => go(1))
      if (note) b.querySelector('.lab')!.append(h('small', { class: 'why' }, note))
      b.dataset.adjust = ''
      b.addEventListener('adjust', (e) => {
        app.audio.ui('Adjust', { dir: (e as CustomEvent<number>).detail })
        go((e as CustomEvent<number>).detail)
      })
      add(b, [label, note, now].flatMap((t) => [t, tr(t)]).join(' '))
    }
    const pick = <X>(key: string, label: string, opts: [X, string][], now: X, set: (x: X) => void, note = '') => {
      const i = Math.max(0, opts.findIndex((o) => o[0] === now)) // prettier-ignore
      turn(key, label, opts[i]![1], (d) => { set(opts[(i + d + opts.length) % opts.length]![0]); change() }, note) // prettier-ignore
    }
    const flag = (key: keyof typeof v & ('capture' | 'shade' | 'best' | 'battery' | 'seen' | 'moth' | 'idle' | 'dream' | 'blood' | 'scars' | 'bossBar'), label: string, note = '') => pick(key, label, [[false, 'Off'], [true, 'On']], v[key], (x) => (v[key] = x), note) // prettier-ignore
    const step = (key: string, label: string, now: number, lo: number, hi: number, by: number, set: (n: number) => void, note = '') => turn(key, label, `${now}%`, (d) => { set(Math.max(lo, Math.min(hi, now + d * by))); change() }, note) // prettier-ignore
    const k = app.world.life
    if (k) {
      const now = (key: 'on' | 'moves' | 'slow', label: string, note: string) => turn(`k-${key}`, label, k[key] ? 'On' : 'Off', () => void app.world.set({ act: key, n: k[key] ? 0 : 1 }).then(() => this.nav.refresh()), `${note} Changes at once.`) // prettier-ignore
      now('on', 'Living World', 'Holds for the next descent.')
      now('moves', 'Ten movement additions', 'Momentum, slopes, water and the rest.')
      now('slow', 'Unhurried bell tunes', 'A started tune never fades.')
    }
    for (const p of HUD_PARTS) {
      pick(`part-${p}`, `Show: ${PART[p]}`, [[false, 'Off'], [true, 'On']], v.parts[p], (x) => (v.parts[p] = x), p === 'hp' ? 'The pause page always shows everything' : '')
      step(`size-${p}`, `Size: ${PART[p]}`, v.sizes[p], 80, 160, 10, (n) => (v.sizes[p] = n))
    } // prettier-ignore
    pick<typeof v.numbers>('numbers', 'Damage numbers', [['off', 'Off'], ['crit', 'Only strong hits'], ['all', 'All']], v.numbers, (x) => (v.numbers = x)) // prettier-ignore
    pick<typeof v.bars>('bars', 'Enemy health', [['off', 'Off'], ['aim', 'Only the target'], ['hurt', 'Only the wounded'], ['all', 'All']], v.bars, (x) => (v.bars = x)) // prettier-ignore
    flag('bossBar', 'Guardian health')
    pick<typeof v.front>('front', 'Picture of the title', [['gate', 'The gate'], ['village', 'The village']], v.front, (x) => (v.front = x), 'The village shows your progress') // prettier-ignore
    const tones = (Object.keys(SWATCHES) as Swatch[]).map((c) => [c, TONE[c]] as [Swatch, string])
    for (const [key, label] of [['guard', 'Colour: can be parried'], ['avoid', 'Colour: must be left'], ['special', 'Colour: special']] as const) {
      pick(key, label, tones, v[key], (x) => (v[key] = x), 'Shapes and signs stay the same')
      rows.at(-1)![0].querySelector('.lab')!.prepend(h('i', { class: 'swatch', style: { background: SWATCHES[v[key]] } }))
    } // prettier-ignore
    pick<typeof v.hints>('hints', 'Hints', [['off', 'Off'], ['gentle', 'Gentle'], ['direct', 'Direct']], v.hints, (x) => (v.hints = x), 'Offered after three defeats in one room') // prettier-ignore
    flag('seen', 'Skip known scenes with one press')
    flag('shade', 'Outline of the last defeat')
    flag('best', 'Fastest descent as a runner', 'Only a descent that was played in one sitting can run again')
    flag('capture', 'Picture of a first victory', 'Kept until you save it from the pause page')
    flag('battery', 'Low battery notice')
    step('heart', 'Heartbeat near defeat', v.heart, 0, 100, 10, (n) => (v.heart = n))
    flag('moth', 'The moth keeps you company')
    flag('idle', 'Quiet gestures')
    flag('dream', 'Dreams')
    flag('blood', 'Blood')
    flag('scars', 'Scars of old enemies')
    for (const a of D.anomalies) pick(`odd-${a[0]}`, `Quantum detail: ${a[1]}`, [[false, 'Off'], [true, 'On']], !v.odd.includes(a[0] as never), (x) => { v.odd = x ? v.odd.filter((o) => o !== a[0]) : [...v.odd, a[0] as never] }) // prettier-ignore
    const none = h('p', { class: 'quiet', hidden: true }, 'No setting fits. Clear the search to see everything.')
    const sift = () => {
      const f = this.find.trim().toLowerCase()
      let n = 0
      for (const [e, words] of rows) n += +!(e.hidden = !!f && !words.includes(f))
      none.hidden = n > 0
    }
    sift()
    return [
      h('div', { class: 'row' }, this.btn({ key: 'wipe', label: 'Clear', cls: 'mini' }, () => { this.find = ''; this.nav.refresh() }), this.btn({ key: 'reset', label: 'Reset page', cls: 'mini' }, () => { s.living = livingDefaults(); this.find = ''; change() })),
      this.field('find', 'Search this page', this.find, 40, (x) => { this.find = x; sift() }),
      ...rows.map((r) => r[0]), none,
    ] // prettier-ignore
  }

  /** Fastest descents. A time of another version stays, with its label. */
  times(): [string, string][] {
    const k = this.app.world.life
    if (!k) return []
    return Object.entries(k.q.best).map(([key, b]) => {
      const [rev, mode, assist] = JSON.parse(key) as string[]
      const name = `${mode === 'campaign' ? 'Campaign' : mode}${assist === 'assisted' ? ', assisted' : ''}`
      return [name, `${DURATION(b.ticks)}${rev === this.C.revision.slice(0, 12) ? '' : ' · earlier version'}`]
    })
  }
}
