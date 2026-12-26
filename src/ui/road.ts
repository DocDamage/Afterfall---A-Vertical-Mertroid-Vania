import { isPassage, gifts, giftOf, nextTask, ready } from '../abyss/road/passages.ts'
import { crests, paths } from '../abyss/road/wings.ts'
import type { Stage, Live } from '../abyss/road/types.ts'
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
  direction(st: Stage, live: Live, x: number, y: number) {
    const wings = paths.get(st.id)!
    const w = wings[Number(x >= 0)]!
    const u = Math.abs(x)
    const out = w.d < 0 ? 'west' : 'east'
    const back = w.d < 0 ? 'east' : 'west'
    if (w.id < 2) {
      if (u < 36)
        return live.done
          ? 'Descend at the centre or explore beyond either bell'
          : 'Defeat a guard and ring either bell  ·  {map} Map'
      if (live.v[w.seal]) return 'Continue ' + out + ' for the outer road or ' + back + ' to the bells'
      if (y < 8 && u > 76) return 'Outer road ' + out + ' · Rampart above'
      if (y < 8) return (w.d < 0 ? 'Ride the western lift' : 'Climb the eastern steps') + '  ·  ' + crests[w.reward]![1]
      return live.v[w.lock] ? 'Follow the upper passage ' + back : 'Defeat the rampart keeper'
    }
    if (y > 19 && u < 10)
      return (
        'West  ·  ' +
        crests[wings[0]!.reward]![0] +
        '      East  ·  ' +
        crests[wings[1]!.reward]![0] +
        '      {map} Map'
      )
    if (u < 10 && live.done) return 'Descend at the centre or ride the lift to the other wing'
    if (y > 19)
      return u < w.drop + 2
        ? 'Take the stair down or leap across to the wheel'
        : 'Strike the wheel, then cross the lift to the skybridge'
    if (y > 9) {
      const wheel = st.switches.find((q) => Math.sign(q.x) === w.d && q.y < 18)
      if (wheel && !live.u[wheel.ch] && !live.u[w.cut]) return 'Turn the ' + out + ' wheel to raise the portcullis'
      return 'Lower stair  ·  ' + (u < w.turn - 3 ? out : u > w.turn + 3 ? back : 'directly below')
    }
    if (live.v[w.seal]) return 'Outer road ' + out + ' · Central stair ' + back
    if (!live.v[w.lock]) return 'Defeat the keeper for the ' + crests[w.reward]![0] + ' crest'
    return 'Collect the crest  ·  ' + (u < w.altar ? out : back)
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
    app.audio.ost?.talk(id)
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
      out.push(this.s.btn({ key: 'leave', label: side.startsWith('rd.trial') ? 'Leave the trial' : st ? 'Leave this room' : this.k.journey?'Leave the duel':'Leave the hunt' }, () => void this.go('leave')()))
    if (st && (!st.id.startsWith('threshold.') || ready(this.k,st.c)) && L && !L.done && !isPassage(st) && st.kind !== 'trial' && (attempt(S, st)?.back ?? 0) >= 3)
      out.push(this.s.btn({ key: 'pass', label: 'Pass this stretch', note: 'Opens its floor' }, () => void this.go('skip')()))
    return out
  } // prettier-ignore

  /** Name, question and advice of the stretch around the courier. */
  goal(): { name: string; goal: string; tip: string } | null {
    if (!this.live) return null
    const st = stageHere(context(this.app.C, this.app.G, idle(this.app.G.run!.tick)))
    const road = this.app.G.run!.af!.ab!.sin!.road!
    if (!st || road.solved.includes(st.id)) return null
    if (road.spine && (st.id.startsWith('walk.') || st.id.startsWith('threshold.')))
      return { ...st, goal: nextTask(this.k, st.c) }
    const live = road.live
    if (!live || live.id !== st.id) return st
    if (st.kind === 'vault' && live.v[st.foes[0]!.opens!])
      return { ...st, goal: 'Follow either arch through the outer road' }
    if (st.id === 'limbo.transept') {
      const west = live.v[0]
      const east = live.v[1]
      if (west || east)
        return { ...st, goal: west && east ? 'Ring either bell' : west ? 'Ring the west bell' : 'Ring the east bell' }
    }
    if (st.id.endsWith('.gallery') && this.app.G.run!.p.y + st.last * 5 < 19) {
      const side = st.switches[0]!.x < 0 ? 'west' : 'east'
      return { ...st, goal: live.v[0] ? 'Ring the ' + side + ' bell' : 'Defeat the gatekeeper to the ' + side }
    }
    return st
  }

  // The book of the road

  book(close: () => void, tab = 0): Screen {
    const { app } = this
    const campaign = !!this.k.journey
    const names = campaign
      ? ['Travel', 'Relics', 'Stories']
      : ['Travel', 'Workshop', 'Open paths', 'Challenges', 'Stories']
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
    let district = -1
    const travel = (): Kid[] => {
      const why = noTravel(app.C, app.G)
      const list = stops(app.G)
      return [
        h(
          'p',
          { class: 'quiet' },
          campaign
            ? 'Travel from a save room, sanctuary or open junction.'
            : 'Seals stay open and guardians stay down when you return.',
        ),
        this.s.list(
          campaign && list.length > 12
            ? this.s.btn(
                {
                  key: 'district',
                  label: district < 0 ? 'All circles' : CIRCLE[district]!,
                  note: 'Filter destinations',
                },
                () => {
                  const circles = [-1, ...new Set(list.map((q) => q.c).sort((a, b) => a - b))]
                  district = circles[(circles.indexOf(district) + 1) % circles.length]!
                  app.nav.refresh()
                },
              )
            : null,
          ...list
            .filter((q) => district < 0 || q.c === district)
            .map((q) =>
              this.s.btn(
                {
                  key: `t${q.n}`,
                  label:
                    q.name ??
                    (q.n === FAR
                      ? 'Deepest place'
                      : q.kind === 'lift'
                        ? campaign
                          ? `Old halls · ${CIRCLE[q.c]!}`
                          : `Chapel lift of ${CIRCLE[q.c]!}`
                        : `Sanctuary below ${CIRCLE[q.c]!}`),
                  note:
                    q.kind === 'story'
                      ? CIRCLE[q.c] + ' · Pilgrim'
                      : q.kind === 'page'
                        ? CIRCLE[q.c] + (q.c === 0 ? ' · Chapel lift' : ' · Journal')
                        : q.kind === 'relic'
                          ? CIRCLE[q.c] + ' · Relic'
                          : q.kind === 'chapel'
                            ? CIRCLE[q.c] + ' · Save room'
                            : q.kind === 'passage'
                              ? CIRCLE[q.c] + ' · Side passage'
                              : q.kind === 'court'
                                ? CIRCLE[q.c] +
                                  ' · ' +
                                  (paths.get(q.id!) ?? []).filter((w) => this.k.marks?.includes(w.id)).length +
                                  ' / 2 crests'
                                : q.n === FAR
                                  ? `${CIRCLE[q.c]!} · ${METRE(R().af!.ab!.sin!.road!.far.row * 5)}`
                                  : '',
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
      h('p', { class: 'quiet' }, campaign?'Break cracked stone to find relic chambers.':'Raise a camp bell to hear where hidden doors are.'),
      this.s.list(...(this.k.gems?.length?[h('h3',null,'Hidden relics'),...gifts.flatMap(([name,bonus],id)=>{
        const n=this.k.gems!.filter(index=>giftOf(index)===id).length
        return n?[h('div',{class:'entry'},h('b',null,name+'   '+n+' / 3'),h('p',{class:'quiet'},bonus+' per rank'))]:[]
      })]:[]), ...CIRCLE.map((name, c) => {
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
    const pages = campaign ? [travel, open, stories] : [travel, workshop, open, challenges, stories]
    return {
      id: 'road', first: campaign && at === 0 && stops(app.G).length > 12 ? 'district' : 'back', back: close, tab: (d) => go(at + d), scrub: (d) => (campaign ? at === 1 : at === 0 || at === 2) && this.s.scroll(d),
      build: () => this.s.panel(campaign?'Journal':'The long road', 'wide', this.s.tabs(names, at, go), pages[at]!(), [this.s.back(T.back, close)]),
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
