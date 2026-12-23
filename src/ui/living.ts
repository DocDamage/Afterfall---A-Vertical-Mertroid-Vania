import type { App } from '../app/app.ts'
import { D as AF } from '../afterfall/kit/rules.ts'
import { ENDING_NAMES } from '../afterfall/words.ts'
import { idle } from '../input/frame.ts'
import { replays } from '../living/commands.ts'
import { actors, leisure, NAMES, TRAIN } from '../living/hub.ts'
import { active, RARE } from '../living/state.ts'
import { lessonBell, LADDER } from '../living/terrain.ts'
import { FURNITURE, LEISURE, SPACE, TALK, TONES, VIEWS, WINDOW } from '../living/words.ts'
import { context } from '../sim/kit.ts'
import { h } from './dom.ts'
import type { Screen } from './nav.ts'
import { T } from './text.ts'

type Kid = Node | string | null | false | undefined | Kid[]

/** Pages of the living world. They build elements and send commands, like every other page. */
export class LivingScreens {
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
  private get w() {
    return this.app.world
  }
  private get k() {
    return this.app.world.life!
  }
  private btn: App['screens']['btn'] = (o, act) => this.s.btn(o, act)
  /** A still painting. */
  private pic(id: string, cls = '') {
    return h('img', { class: `shot ${cls}`, src: this.w.url(id), alt: '', decoding: 'async' })
  }
  /** A painting with its moving parts. */
  private vista(id: string, n = 0) {
    return h('canvas', { class: 'shot vista', width: '1120', height: '630', 'aria-hidden': 'true', 'data-id': id, 'data-n': String(n) })
  } // prettier-ignore
  private S() {
    return context(this.app.C, this.app.G, idle())
  }
  private close = () => this.app.closeAsk()

  // Doors to the quiet spaces

  door(id: string): Screen {
    const d = SPACE[id]
    const again = this.k.scenes.includes(id)
    return {
      id: 'door', clear: true, first: 'go', back: this.close,
      build: () => this.s.panel(d?.name ?? 'A door', 'slim', null, [
        again || id in RARE ? this.pic(id === 'chamber' ? 'chamber' : id) : null,
        h('p', null, d?.how ?? ''), h('p', { class: 'quiet' }, 'Nothing here can hurt you. Leave whenever you like.'),
      ], [
        this.btn({ key: 'go', label: id === 'descent' ? 'Take the long way' : 'Go in' }, async () => {
          const r = await this.w.send({ act: 'enter', id })
          if (r.ok) this.app.unpause()
          else this.close()
        }),
        this.btn({ key: 'back', label: 'Not now' }, this.close),
      ]),
    } // prettier-ignore
  }
  /** The way out of a scene from the pause page. */
  way(): HTMLElement | null {
    const here = this.w.live ? this.w.here : ''
    if (!here.startsWith('living.') && !here.startsWith('approach.')) return null
    return this.btn({ key: 'leaveScene', label: 'Leave this place', note: 'Back to the door' }, async () => {
      if ((await this.w.send({ act: 'skip' })).ok) this.app.unpause()
    })
  }

  // Quiet actions

  leisure(): Screen {
    const { app } = this
    return {
      id: 'leisure', clear: true, first: 'sit', back: this.close,
      build: () => {
        const S = this.S()
        const a = active(S)!
        const list = leisure(S, a.k, a.a)
        const row = (l: (typeof list)[number]) => {
          const n = l.n ?? 0
          const label = l.id === 'candle' ? `Candle ${n + 1}` : l.id === 'rearrange' ? `Move ${(FURNITURE[a.k.h.furniture[n]!] ?? '').toLowerCase()}` : (LEISURE[l.id]?.name ?? l.id)
          return this.btn({ key: `${l.id}${l.n ?? ''}`, label, why: l.why || undefined, note: l.id === 'candle' ? (a.k.h.lamps[n] ? 'Lit' : 'Out') : '' }, async () => {
            if (l.id === 'keys') return this.nav.push(this.keys(1))
            const r = await this.w.send({ act: 'relax', id: l.id, n })
            if (!r.ok) return
            if (l.id === 'candle' || l.id === 'rearrange') this.nav.refresh()
            else app.unpause()
          })
        }
        const here = list.filter((l) => l.group === 'place')
        return h('div', { class: 'photo', 'aria-label': 'Quiet actions' }, h('div', { class: 'col strip scroll quietly' }, h('h3', null, 'Quiet actions'),
          ...list.filter((l) => l.group === 'self').map(row), here.length ? h('h3', null, 'Here') : null, ...here.map(row), this.btn({ key: 'back', label: T.back }, this.close)))
      },
    } // prettier-ignore
  }

  // Residents

  talk(id: string): Screen {
    const { app } = this
    const w = TALK[id]!
    const told = this.k.seen[`talk.${id}`] ?? 0
    const pick = app.G.af!.p.choices[id] ?? 0
    const S = this.S()
    // Two who stand together talk to each other first.
    const me = actors(S).find((a) => a.id === id)
    const other = actors(S).find((a) => a.id === w.pair[0])
    const pair = told > 0 && !!me && !!other && Math.hypot(me.x - other.x, me.y - other.y) < 4
    const lines: [string, string][] = told === 0 ? [[id, w.first]] : pair && told % 2 ? [[w.pair[0], w.pair[1]], [id, w.pair[2]]] : told === 1 || told % 3 === 1 ? [[id, w.kept[pick]!]] : [[id, w.later]] // prettier-ignore
    let page = 0
    const show = () =>
      (app.after.talking = { id: lines[page]![0], mood: 'relief', mine: false, at: app.after.talking?.at ?? 0 })
    app.after.talking = null
    show()
    void app.after.cinema.faces(id)
    if (lines.length > 1) void app.after.cinema.faces(w.pair[0])
    void this.w.send({ act: 'talk', id })
    const done = () => {
      app.after.talking = null
      this.close()
    }
    return {
      id: 'talk', clear: true, first: 'ok', back: done,
      build: () => h('div', { class: 'talk', 'aria-label': NAMES[id]! }, h('canvas', { class: 'faces', width: '1500', height: '560', 'aria-hidden': 'true' }), h('div', { class: 'words' },
        h('p', { class: 'speech' }, app.settings.speaker ? h('b', { class: 'brass' }, NAMES[lines[page]![0]]!) : null, h('span', null, lines[page]![1])),
        h('div', { class: 'row' }, this.btn({ key: 'ok', label: page + 1 < lines.length ? 'Listen' : 'Nod' }, () => {
          if (page + 1 >= lines.length) return done()
          page++
          show()
          this.nav.refresh()
        }), this.btn({ key: 'sit', label: 'Sit down together' }, async () => {
          app.after.talking = null
          const r = await this.w.send({ act: 'relax', id: 'sit' })
          if (r.ok) app.unpause()
          else this.close()
        })))),
    } // prettier-ignore
  }

  // The keyboard and the chamber

  /** Nine keys. A free tune may hold several of them, and the melody only counts fresh presses. */
  keys(first = 1): Screen {
    const { app } = this
    let at = Math.max(1, Math.min(9, first))
    let said = ''
    const has = (n: number) => this.k.p.bells.includes(lessonBell(LADDER[n - 1]!))
    const leave = () => {
      if (this.nav.has('leisure')) this.nav.reset()
      this.close()
    }
    const play = async (n: number) => {
      at = n
      if (!has(n)) said = `This key is missing. Its bell hangs in ${app.C.worlds[LADDER[n - 1]!]!.name}.`
      else {
        said = ''
        const was = this.k.p.seen.includes('chamber')
        // A chord is struck faster than a save, so the descent keeps it and the next save writes it.
        app.quick({ type: 'af', do: 'living', act: 'note', id: 'puzzle', n })
        if (!was && this.k.p.seen.includes('chamber')) said = 'A door opens beside the organ.'
      }
      draw()
    }
    const draw = () => {
      const p = document.querySelector('#menu .s-keys .said')
      if (p) p.textContent = said
      document.querySelectorAll<HTMLElement>('#menu .s-keys .bellkey').forEach((b, i) => {
        if (i + 1 !== at) return
        b.classList.remove('rung')
        void b.offsetWidth
        b.classList.add('rung')
      })
    }
    return {
      id: 'keys', clear: true, first: `n${at}`, back: leave,
      raw: (code) => {
        const n = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1]
        if (!n) return false
        document.querySelector<HTMLElement>(`#menu [data-key=n${n}]`)?.focus()
        void play(Number(n))
        return true
      },
      build: () => this.s.panel('Bell keyboard', 'wide low', null, [
        h('div', { class: 'keyboard' }, ...LADDER.map((w, i) => {
          const b = this.btn({ key: `n${i + 1}`, label: has(i + 1) ? TONES[i]! : '·', cls: `bellkey ${has(i + 1) ? '' : 'mute'}` }, () => void play(i + 1))
          b.setAttribute('aria-label', has(i + 1) ? `Key ${i + 1}, ${TONES[i]}` : `Key ${i + 1}, missing`)
          b.append(h('small', { class: 'dots', 'aria-hidden': 'true' }, String(i + 1)), h('small', { class: 'quiet' }, has(i + 1) ? app.C.worlds[w]!.name : ''))
          return b
        })),
        h('p', { class: 'said quiet', 'aria-live': 'polite' }, said || 'Every bell that you have rung below has a key here. The keys 1 to 9 work too.'),
        this.btn({ key: 'slow', label: 'Take all the time you need', on: this.k.slow, note: this.k.slow ? 'A tune never fades' : 'A tune fades after five seconds' }, async () => {
          await this.w.set({ act: 'slow', n: this.k.slow ? 0 : 1 })
          this.nav.refresh()
        }),
      ], [this.s.back('Leave', leave)]),
    } // prettier-ignore
  }
  prize(): Screen {
    const { app } = this
    const jam = app.audio.living
    void jam?.show('chamber', [1, 1, 1, 1])
    const end = () => {
      jam?.show('')
      app.audio.place(app.G, app.C)
      this.close()
    }
    return {
      id: 'prize', clear: true, first: 'ok', back: end,
      build: () => this.s.panel('The complete recording', '', null, [this.pic('chamber'), h('p', null, 'Ten notes, and then everything that was built around them.')], [
        this.btn({ key: 'ok', label: 'Keep it' }, async () => {
          await this.w.send({ act: 'prize' })
          jam?.show('')
          app.audio.place(app.G, app.C)
          app.unpause()
        }),
      ]),
    } // prettier-ignore
  }

  // Views

  telescope(): Screen {
    let i = 0
    void this.w.send({ act: 'use', id: 'telescope' })
    const go = (d: number) => {
      i = (i + d + VIEWS.length) % VIEWS.length
      this.nav.refresh()
    }
    return {
      id: 'telescope', clear: true, first: 'next', back: this.close, tab: go,
      build: () => {
        const v = VIEWS[i]!
        return this.s.panel('Telescope', '', h('span', { class: 'quiet num' }, `${i + 1} of ${VIEWS.length}`), [
          h('div', { class: 'lens' }, this.vista(v.art, v.id === 'train' ? this.k.p.passengers : v.id === 'particle' ? 1 : 0)), h('h3', null, v.name), h('p', { class: 'quiet' }, v.text),
        ], [this.btn({ key: 'next', label: 'Turn it' }, () => go(1)), this.s.back('Leave', this.close)])
      },
    } // prettier-ignore
  }
  window(): Screen {
    const a = this.w.live!
    void this.w.send({ act: 'use', id: 'window' })
    const p = this.k.p
    // The very first train shows its empty seats before anybody appears.
    const n = a.train > 0 ? (p.arrivals <= 1 && a.train > TRAIN / 2 ? 0 : p.passengers) : -1
    const lines = [
      n < 0 ? WINDOW.none : n === 0 ? WINDOW.empty : n === 1 ? WINDOW.one : WINDOW.some(n),
      ...(n >= 6 ? [WINDOW.scarf] : []),
      ...(n >= 9 ? [WINDOW.wave] : []),
    ]
    return {
      id: 'window', clear: true, first: 'ok', back: this.close,
      build: () => this.s.panel('Railway window', '', null, [n < 0 ? null : this.vista('train', n), ...lines.map((t) => h('p', null, t))], [this.btn({ key: 'ok', label: 'Leave' }, this.close)]),
    } // prettier-ignore
  }
  /** The third look has been taken. The illusion may start again, or end. */
  lens(): Screen {
    return {
      id: 'lens', clear: true, first: 'close', back: this.close,
      build: () => this.s.panel('The smallest bridge', '', null, [this.vista('recursive', 3), h('p', null, 'On the bridge in the lens on the bridge, somebody looks up.')], [
        this.btn({ key: 'follow', label: 'Follow the next courier' }, async () => {
          if ((await this.w.send({ act: 'follow' })).ok) this.app.unpause()
        }),
        this.btn({ key: 'close', label: 'Close the lens' }, async () => {
          if ((await this.w.send({ act: 'skip' })).ok) this.app.unpause()
        }),
      ]),
    } // prettier-ignore
  }
  page(): Screen {
    const c = this.k.cycle
    const lines = c
      ? [
          `${c.name} carried the letter once before.`,
          `That time it ended like this: ${ENDING_NAMES[c.ending] ?? 'a letter was answered'}.`,
        ]
      : ['A name is written here, and it is not dry yet.', 'Iri.']
    return {
      id: 'page', clear: true, first: 'ok', back: this.close,
      build: () => this.s.panel('First Names', '', null, [this.pic('again'), ...lines.map((t) => h('p', null, t)), h('p', { class: 'brass' }, RARE.again!.line)], [this.btn({ key: 'ok', label: 'Close the page' }, this.close)]),
    } // prettier-ignore
  }

  // Museum

  /** Quiet places that may be walked again. Nothing that happens there is counted. */
  gallery(): Screen {
    const pop = () => this.nav.pop('gallery')
    return {
      id: 'gallery', first: 'back', back: pop,
      build: () => {
        const list = replays(this.k)
        const shows = this.k.scenes.filter((s) => s.startsWith('rare.')).length
        return this.s.panel('Quiet places', 'wide', h('span', { class: 'quiet num' }, `${this.k.scenes.filter((s) => s in SPACE).length} of ${Object.keys(SPACE).length}`), [
          h('p', { class: 'quiet' }, 'A walk through the picture. It gives nothing, and it takes nothing.'),
          h('div', { class: 'scroll col', 'data-column': '' }, ...list.map((v) => this.btn({ key: v.id, label: v.rehearsal ? `${SPACE[v.id]!.name}` : SPACE[v.id]!.name, note: v.rehearsal ? 'Rehearsal' : 'Walk through', why: this.app.where === 'drill' ? 'Not during practice.' : undefined }, async () => {
            if ((await this.w.send({ act: 'replay', id: v.id })).ok) this.app.unpause()
          })), list.length ? null : h('p', { class: 'quiet' }, 'Nothing hangs here yet. Some corners below are quieter than they need to be.'),
            shows ? h('p', { class: 'quiet' }, `${shows} rare ${shows === 1 ? 'sight is' : 'sights are'} described in the journal.`) : null),
        ], [this.s.back(T.back, pop)])
      },
    } // prettier-ignore
  }
  /** Rows for the Afterfall museum. */
  exhibits(): Kid[] {
    if (!this.w.live) return []
    return [
      h('h3', null, 'Quiet places'),
      this.btn({ key: 'gallery', label: 'Walk through a picture' }, () => this.nav.push(this.gallery())),
    ]
  }
  get branches() {
    return AF.branches
  }
}
