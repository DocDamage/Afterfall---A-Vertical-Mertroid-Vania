import type { Plunge } from '../abyss/commands.ts'
import { PAR, TRIALS } from '../abyss/road/annex.ts'
import { attempt, busy, stageHere, stageOf } from '../abyss/road/road.ts'
import { CRAFTS, liveOf, type Atlas } from '../abyss/road/state.ts'
import {
  afterword,
  CRAFT_COST,
  craftText,
  giftText,
  HUNTS,
  quests,
  taleOf,
  tales,
  type Past,
} from '../abyss/road/tales.ts'
import { DENS, FAR, loose, noTravel, stops } from '../abyss/road/ways.ts'
import { CIRCLE } from '../abyss/words.ts'
import type { App } from '../app/app.ts'
import { idle } from '../input/frame.ts'
import { context, geoFor } from '../sim/kit.ts'
import { h } from './dom.ts'
import type { Screen } from './nav.ts'
import { NUM, T } from './text.ts'

type Kid = Node | string | null | false | undefined | Kid[]
const METRE = (n: number) => `${NUM(n)} m`
const CLOCK = (t: number) => `${(t / 120).toFixed(1)} s`

/** Pages of the four-hour road. They read the state and send commands. */
export class RoadScreens {
  private readonly app: App
  constructor(app: App) {
    this.app = app
  }
  private get s() {
    return this.app.screens
  }
  get live() {
    return !!this.app.G.run?.af?.ab?.sin?.road
  }
  /** On the road without a fight. A checkpoint then belongs to a lantern. */
  get quiet() {
    return this.live && !busy(this.app.G.run!)
  }
  private get k(): Atlas {
    return this.app.G.af!.ab!.atlas!
  }
  private get past(): Past {
    const { memory } = this.app.G.af!.ab!
    return { m: memory!, picks: this.k.picks, quests: this.k.quests }
  }
  private async act(act: Plunge, n = 0, id = '') {
    return this.app.deep.set({ act, n, ...(id ? { id } : {}) })
  }
  /** Sends a command that moves the courier, and returns to play. */
  private go(act: Plunge, n = 0) {
    return async () => {
      if (await this.act(act, n)) this.app.unpause()
      else this.app.nav.refresh()
    }
  }

  /** Somebody speaks. One press skips everything, and nothing is lost: the book keeps every story. */
  tale(id: string): Screen | null {
    const t = taleOf(id)
    if (!t) return null
    const { app } = this
    let said = 0
    const from = performance.now()
    const close = () => {
      this.watched((performance.now() - from) * 0.12)
      app.unpause()
    }
    const answer = (n: number) => async () => {
      await this.act('tale', n, id)
      said = n
      app.nav.refresh()
    }
    void this.act('tale', 0, id)
    const opening = t.open(this.past)
    const before = this.k.picks[id] ?? 0
    return {
      id: 'tale', clear: true, first: t.ask && !before ? 'a' : 'back', back: close, scene: '',
      build: () => {
        const pick = this.k.picks[id] ?? 0
        const open = !!t.ask && !pick
        return this.s.panel(t.who, 'slim', null, [
          ...(pick && t.then ? [said ? null : h('p', { class: 'quiet' }, opening), h('p', { class: 'soul' }, `“${t.then[pick - 1]!}”`)] : [
            h('p', { class: 'soul' }, id.startsWith('nadir') || id === 'treachery.courier' ? opening : `“${opening}”`), ...t.lines.map((x) => h('p', null, x)), open ? h('p', { class: 'quiet' }, t.ask!.text) : null,
          ]),
        ], open ? [
          this.s.btn({ key: 'a', label: t.ask!.a, note: `${t.ask!.costA} · Barrier and Soul` }, () => void answer(1)()),
          this.s.btn({ key: 'b', label: t.ask!.b, note: t.ask!.gainB }, () => void answer(2)()),
          this.s.back('Later', close),
        ] : [this.s.back('Go on', close)])
      },
    }
  } // prettier-ignore

  /** Counts a story scene for the diary of this descent. */
  watched(ticks: number) {
    if (this.live) void this.act('watch', Math.round(ticks))
  }
  /** What the finished road says about this descent. */
  farewell(): Kid[] {
    const { m, picks, quests: q } = this.past
    const R = this.app.G.run!
    const left = CIRCLE.map((name, c) => [name, loose(this.app.G, c).length] as const).filter(([, n]) => n)
    return [
      ...afterword({ m, picks, quests: q }, R.af!.ab!.sin!.giants?.length ?? 0).map((x) => h('p', null, x)),
      h('p', { class: 'quiet' }, left.length ? `Still open: ${left.map(([name, n]) => `${name} ${n}`).join(' · ')}` : 'Nothing is left open. You have seen it all.'),
    ]
  } // prettier-ignore
  /** Opens the finished world again, with its seals and guardians as they were left. */
  async again() {
    const { app } = this
    const world = app.G.af?.ab?.atlas?.world
    if (!world) return
    if (app.G.run?.over === 'won') {
      const r = await app.act({ type: 'finish' })
      if (!r.ok) return
    }
    await app.begin({ mode: 'campaign', start: 0, seed: world.seed, af: { again: true } })
  }

  /** Buttons for a stage that does not want to open, and for rooms that can be left. */
  aside(): Kid[] {
    if (!this.live) return []
    const { app } = this
    const S = context(app.C, app.G, idle(app.G.run!.tick))
    const st = stageHere(S)
    const L = liveOf(S)
    const out: Kid[] = []
    const side = app.G.run!.af!.side
    if (st?.kind === 'hidden' || st?.kind === 'trial' || (!st && app.G.run!.af!.ab!.sin!.road!.side))
      out.push(this.s.btn({ key: 'leave', label: side.startsWith('rd.trial') ? 'Leave the trial' : st ? 'Leave this room' : 'Leave the hunt' }, () => void this.go('leave')()))
    if (st && L && !L.done && st.kind !== 'trial' && (attempt(S, st)?.back ?? 0) >= 3)
      out.push(this.s.btn({ key: 'pass', label: 'Pass this stretch', note: 'Opens its floor' }, () => void this.go('skip')()))
    return out
  } // prettier-ignore

  /** Name, question and advice of the stretch around the courier. */
  goal(): { name: string; goal: string; tip: string } | null {
    if (!this.live) return null
    const st = stageHere(context(this.app.C, this.app.G, idle(this.app.G.run!.tick)))
    return st && !this.app.G.run!.af!.ab!.sin!.road!.solved.includes(st.id) ? st : null
  }

  // The book of the road

  book(close: () => void, tab = 0): Screen {
    const { app } = this
    const names = ['Travel', 'Workshop', 'Open paths', 'Challenges', 'Stories']
    let at = tab
    let tale = this.k.tales.at(-1) ?? ''
    const go = (i: number) => {
      at = (i + names.length) % names.length
      app.nav.refresh()
    }
    const R = () => app.G.run!
    const rest = () => geoFor(app.C, R(), R().ord)?.room.role === 'sanctuary' && R().ord < 47
    const pick = (act: Plunge, n: number) => async () => {
      await this.act(act, n)
      app.nav.refresh()
    }
    const travel = (): Kid[] => {
      const why = noTravel(app.C, app.G)
      const list = stops(app.G)
      return [
        h('p', { class: 'quiet' }, 'Seals stay open and guardians stay down when you return.'),
        this.s.list(
          ...list.map((q) =>
            this.s.btn(
              {
                key: `t${q.n}`,
                label:
                  q.n === FAR
                    ? 'Deepest place'
                    : q.kind === 'lift'
                      ? `Chapel lift of ${CIRCLE[q.c]!}`
                      : `Sanctuary below ${CIRCLE[q.c]!}`,
                note: q.n === FAR ? `${CIRCLE[q.c]!} · ${METRE(R().af!.ab!.sin!.road!.far.row * 5)}` : '',
                why: why || undefined,
              },
              () => void this.go('travel', q.n)(),
            ),
          ),
          list.length ? null : h('p', { class: 'quiet' }, 'Sanctuaries appear here once you have rested in them.'),
        ),
      ]
    }
    const workshop = (): Kid[] => {
      const why = rest() ? undefined : 'Rest at a sanctuary first.'
      const { k } = this
      return [
        h('div', { class: 'two' }, h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Gift of the sanctuary'), h('p', { class: 'quiet' }, 'Take one. You can change it at every sanctuary.'),
          ...(['shock', 'glide'] as const).flatMap((g, i) => [this.s.btn({ key: `g${i}`, label: giftText[g][0], on: k.gift === g, why }, () => void pick('gift', k.gift === g ? 0 : i + 1)()), h('p', { class: 'quiet' }, giftText[g][1])])),
        h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Workbench'), h('p', { class: 'quiet' }, 'One piece of work can be worn at a time. None of them is needed.'),
          ...CRAFTS.flatMap((c, i) => {
            const own = k.crafts.includes(c)
            return [this.s.btn({ key: `c${i}`, label: craftText[c][0], on: k.craft === c, note: own ? craftText[c][1] : `${craftText[c][1]} · ${CRAFT_COST} shards`, why: why ?? (!own && R().pouch < CRAFT_COST ? `Carry ${CRAFT_COST} shards.` : undefined) }, () => void pick('craft', i)()), h('p', { class: 'quiet' }, craftText[c][2])]
          }))),
      ]
    } // prettier-ignore
    const open = (): Kid[] => [
      h('p', { class: 'quiet' }, 'Raise a camp bell to hear where hidden doors are.'),
      this.s.list(...CIRCLE.map((name, c) => {
        const list = loose(app.G, c)
        const seen = R().af!.ab!.sin!.road!.far.row >= DENS[c]!.first
        return h('div', { class: 'entry' }, h('b', null, name), h('p', { class: 'quiet' }, !seen ? 'Not explored yet.' : list.length ? this.lines(list) : 'Nothing left open.'))
      }), h('h3', null, 'Errands'), ...quests.map((q) => {
        const n = this.k.quests[q.id] ?? 0
        return h('div', { class: 'entry' }, h('b', null, n ? q.name : '???'), h('p', { class: 'quiet' }, n >= 3 ? 'Done.' : n ? q.hints[n]! : q.hints[0]))
      })),
    ] // prettier-ignore
    const challenges = (): Kid[] => {
      const r = R().af!.ab!.sin!.road!
      const row = (key: string, act: Plunge, c: number, label: string, note: string) =>
        this.s.btn({ key, label, note, why: !r.beaten.includes(c) ? `Defeat the guardian of ${CIRCLE[c]!}.` : rest() ? undefined : 'Rest at a sanctuary first.' }, () => void this.go(act, c)())
      return [
        h('div', { class: 'two' }, h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Hunts'), h('p', { class: 'quiet' }, 'Older guardians that nobody has to meet. The first win pays 100 shards.'),
          ...HUNTS.map((id, c) => row(`h${c}`, 'hunt', c, app.C.bosses[c < 8 ? `hidden.${id}` : id]?.name ?? id, this.k.hunts.includes(c) ? 'Won' : CIRCLE[c]!))),
        h('div', { class: 'scroll col', 'data-column': '' }, h('h3', null, 'Trials'), h('p', { class: 'quiet' }, 'One stretch, one lantern and a clock.'),
          ...TRIALS.map((id, c) => {
            const t = this.k.trials[id]
            return row(`r${c}`, 'trial', c, stageOf(id)!.name, t ? `${CLOCK(t)}${t <= PAR[c]! * 120 ? ' · Gold' : ''}` : `Gold below ${PAR[c]!} s`)
          }))),
      ]
    } // prettier-ignore
    const stories = (): Kid[] => {
      const { k } = this
      const known = tales.filter((t) => k.tales.includes(t.id))
      const t = taleOf(tale)
      const n = k.picks[tale] ?? 0
      return [
        h('div', { class: 'two' }, h('div', { class: 'scroll col', 'data-column': '' }, ...known.map((q) => this.s.btn({ key: `y-${q.id}`, label: q.who, on: tale === q.id, note: q.c < 9 ? CIRCLE[q.c]! : 'Nadir' }, () => { tale = q.id; app.nav.refresh() })),
          ...quests.flatMap((q) => ((k.quests[q.id] ?? 0) > 0 ? [h('h3', null, q.name), ...q.steps.slice(0, k.quests[q.id]).map((x) => h('p', { class: 'quiet' }, x))] : []))),
        h('div', { class: 'card' }, ...(t && known.includes(t) ? [h('h3', null, t.who), h('p', { class: 'soul' }, t.open(this.past)), ...t.lines.map((x) => h('p', null, x)), t.ask && n ? h('p', { class: 'quiet' }, `${n === 1 ? t.ask.a : t.ask.b}. “${t.then![n - 1]!}”`) : null] : [h('p', { class: 'quiet' }, 'Speak to somebody on the road, and the story is kept here.')]))),
      ]
    } // prettier-ignore
    const pages = [travel, workshop, open, challenges, stories]
    return {
      id: 'road', first: 'back', back: close, tab: (d) => go(at + d), scrub: (d) => (at === 0 || at === 2) && this.s.scroll(d),
      build: () => this.s.panel('The long road', 'wide', this.s.tabs(names, at, go), pages[at]!(), [this.s.back(T.back, close)]),
    } // prettier-ignore
  }
  private lines(list: ReturnType<typeof loose>): string {
    const doors = list.filter((q) => q.kind === 'chapel')
    const rest = list.filter((q) => q.kind !== 'chapel')
    return [
      doors.length ? `${doors.length} unclaimed ${doors.length === 1 ? 'chapel' : 'chapels'} (${doors.slice(0, 4).map((q) => METRE(q.row! * 5)).join(', ')}${doors.length > 4 ? ', …' : ''})` : '',
      ...rest.map((q) => (q.row === undefined ? q.text : `${q.text} at ${METRE(q.row * 5)}`)),
    ].filter(Boolean).join(' · ')
  } // prettier-ignore
  /** Short list for the map. */
  brief(c: number): HTMLElement | null {
    if (!this.live) return null
    const list = loose(this.app.G, c)
    return list.length ? h('span', { class: 'quiet' }, this.lines(list)) : null
  }
}
