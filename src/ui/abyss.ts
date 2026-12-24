import { letter, settlers } from '../abyss/letters.ts'
const portrait = new URL('../view/gravity-art/oath.png', import.meta.url).href
import { techName } from '../unbound/tech.ts'
import { imitation } from '../abyss/sin.ts'
import { advice } from '../abyss/styles.ts'
import { vows, laws } from '../abyss/sin.ts'
import { geoFor } from '../sim/kit.ts'
import { isShaft, starts } from '../abyss/state.ts'
import type { Plunge } from '../abyss/commands.ts'
import type { App } from '../app/app.ts'
import { kit } from '../abyss/kit.ts'
import { newChart } from '../abyss/state.ts'
import type { Chart } from '../abyss/types.ts'
import {
  bound, CIRCLE, depthOfScene, LESSONS, RARE, relicCircle, relicDepth, relicLine, relicName, relics, scenes, sceneCircle, sceneName, SEALS,
} from '../abyss/words.ts' // prettier-ignore
import { defaults, type Settings } from '../app/settings.ts'
import { cellOf } from '../abyss/cells.ts'
import { h } from './dom.ts'
import type { Screen } from './nav.ts'
import { NUM, T } from './text.ts'

type Kid = Node | string | null | false | undefined | Kid[]
const METRE = (n: number) => `${NUM(n)} m`

/** The chronicle of the shaft. It reads the chart and sends commands, and never changes anything itself. */
export class AbyssScreens {
  private readonly app: App
  constructor(app: App) {
    this.app = app
  }
  private get s() {
    return this.app.screens
  }
  private get k(): Chart {
    return this.app.G.af?.ab ?? newChart()
  }
  /** One painted cell of the shaft as a still picture. */
  private still(key: string, i: number) {
    const c = cellOf(key, i)
    return h('div', {
      class: 'viewer cell', 'aria-hidden': 'true',
      style: {
        backgroundImage: `url("${this.app.platform.media}${c.page}")`, backgroundSize: `${c.cols * 100}% ${c.rows * 100}%`,
        backgroundPosition: `${(c.x / (c.cols - 1)) * 100}% ${(c.y / Math.max(1, c.rows - 1)) * 100}%`,
      },
    })
  } // prettier-ignore

  branches(c: number) {
    const m = this.k.memory
    if (!m) return null
    const inside = (n: number) => n >= starts[c]! && n < starts[c + 1]!
    const spans = m.visited.filter((k) => inside(k * 10))
    if (!spans.length) return null
    const doors = spans
      .flatMap((k) => Array.from({ length: 10 }, (_, i) => k * 10 + i))
      .filter((n) => inside(n) && kit.Descent.rowAt(n).kind === 'chapel')
    const missing = doors.filter((n) => !this.k.chapels.includes(n) && n !== starts[c]! + 12)
    return h(
      'span',
      { class: 'soul' },
      spans.length +
        ' stretches explored · ' +
        (m.camps.includes(c) ? 'Camp lit' : 'No camp') +
        (missing.length
          ? ' · Unclaimed chapels at ' +
            missing
              .slice(0, 4)
              .map((n) => METRE(n * 5))
              .join(', ')
          : ''),
    )
  }
  gravity(close: () => void): Screen {
    const { app } = this
    const choose = async (act: Plunge, n = 0) => {
      await app.deep.set({ act, n })
      if (act === 'train' && app.G.run?.af?.ab?.sin?.training) app.unpause()
      else app.nav.refresh()
    }
    return {
      id: 'gravity',
      first: 'back',
      back: close,
      build: () => {
        const r = app.G.run!,
          g = r.af!.ab!.sin!,
          m = this.k.memory!,
          c = g.met
        const rest = geoFor(app.C, r, r.ord)?.room.role === 'sanctuary'
        const safe = rest || r.ord === 0 || (isShaft(r.ord) && !g.combat && r.p.sup && !r.boss)
        const pact = !m.duel && isShaft(r.ord) && g.rival === 1 && !m.choices.includes(c)
        const talk = letter(m, c)
        const heavy = ['cleaver', 'greatsword', 'gauntlets'].includes(r.weapon)
        return this.s.panel(
          'Gravity of Sin',
          'wide',
          app.deep.recap(),
          [
            h(
              'div',
              { class: 'two' },
              h(
                'div',
                { class: 'scroll col', 'data-column': '' },
                h('h3', null, 'Cursed blessings'),
                ...vows.map(([label, text], n) =>
                  h(
                    'div',
                    null,
                    this.s.btn(
                      {
                        key: 'vow' + n,
                        label,
                        on: m.vow === n,
                        why: safe && !g.course ? undefined : 'Rest on a quiet shelf first.',
                      },
                      () => void choose('vow', n),
                    ),
                    h('p', { class: 'quiet' }, text),
                  ),
                ),
              ),
              h(
                'div',
                { class: 'scroll col', 'data-column': '' },
                h('h3', null, 'The Fallen Courier'),
                h('div', {
                  style: {
                    width: '6rem',
                    height: '6rem',
                    backgroundImage: 'url("' + portrait + '")',
                    backgroundSize: '200% 200%',
                  },
                }),
                pact ? h('p', { class: 'soul' }, '“' + talk.line + '”') : null,
                m.choices.length
                  ? h(
                      'p',
                      { class: 'quiet' },
                      (m.signed?.length ?? 0) +
                        ' letters shared · ' +
                        (m.choices.length - (m.signed?.length ?? 0)) +
                        ' purses taken',
                    )
                  : null,
                h(
                  'p',
                  null,
                  m.duel
                    ? 'You carry the last letter.'
                    : m.allegiance > 0
                      ? 'An ally will intervene when your health runs low.'
                      : m.allegiance < 0
                        ? 'Your rival is studying your attacks. At the ice, a reckoning.'
                        : 'One letter, two couriers. Who gets there first?',
                ),
                m.allegiance < 0 && !m.duel
                  ? h('p', { class: 'quiet' }, 'Copied technique · ' + techName(r.weapon, imitation(m).slot))
                  : null,
                m.duel
                  ? h(
                      'p',
                      { class: 'quiet' },
                      '“I carried an empty envelope all this way. I wanted someone to wait for me.”',
                    )
                  : null,
                pact
                  ? this.s.btn({ key: 'ally', label: talk.share, note: 'Gain an ally' }, () => void choose('pact', 1))
                  : null,
                pact
                  ? this.s.btn(
                      { key: 'rival', label: talk.take, note: '12 shards · Rivalry' },
                      () => void choose('pact', -1),
                    )
                  : null,
                h('h3', null, 'Sanctuary'),
                rest && c < 9 && !m.camps.includes(c)
                  ? this.s.btn(
                      {
                        key: 'camp',
                        label: 'Shelter the pilgrims',
                        note: '10 shards · Gain a barrier',
                        why: r.pouch < 10 ? 'Carry ten shards.' : undefined,
                      },
                      () => void choose('camp'),
                    )
                  : null,
                ...(rest && m.camps.includes(c)
                  ? settlers.map(([name, label, reply], i) =>
                      h(
                        'div',
                        null,
                        h('h3', null, name),
                        m.projects?.includes(c * 3 + i)
                          ? h('p', { class: 'soul' }, '“' + reply + '”')
                          : this.s.btn(
                              {
                                key: 'project' + i,
                                label,
                                note:
                                  '20 shards · ' +
                                  ['Repair ruins and gain a barrier', 'Restore Soul', 'Heal two hearts'][i],
                                why: r.pouch < 20 ? 'Carry twenty shards.' : undefined,
                              },
                              () => void choose('project', i),
                            ),
                      ),
                    )
                  : []),
                rest
                  ? this.s.btn({ key: 'train', label: 'Enter the practice shaft' }, () => void choose('train'))
                  : h('p', { class: 'quiet' }, 'Visit a sanctuary to train or settle a group of pilgrims.'),
                this.s.btn(
                  { key: 'retry', label: 'Automatic phase retry', on: m.auto, note: m.auto ? 'On' : 'Off' },
                  () => void choose('retry', +!m.auto),
                ),
                h('h3', null, 'Try with your ' + r.weapon),
                h('p', { class: 'soul' }, advice(r.weapon) + ' Direct hits deal 25% more damage.'),
                g.tuning === 3 && g.giants && (r.weapon === 'bells' || r.weapon === 'thread')
                  ? h(
                      'p',
                      { class: 'quiet' },
                      r.weapon === 'bells'
                        ? 'Giant hearts take 50% more direct damage during red attack warnings.'
                        : 'After the first wound, direct strikes deal 20% more damage to that giant heart.',
                    )
                  : null,
                h(
                  'p',
                  null,
                  ...app.hud.rich(
                    heavy
                      ? '{heavy} near a wall, then {execute} beside a staggered enemy.'
                      : 'Hold {up} and press {strike} to launch. Jump, then {down} and {strike} to plunge.',
                  ),
                ),
                h('p', { class: 'quiet' }, laws[c] ?? 'Hold down during a fall to build momentum.'),
                h(
                  'p',
                  { class: 'quiet' },
                  m.camps.length + ' camps · ' + m.won.length + ' guardians · ' + m.ruins.length + ' broken shelves',
                ),
              ),
            ),
          ],
          [this.s.back(T.back, close)],
        )
      },
    }
  }
  chronicle(close: () => void): Screen {
    const { app } = this
    app.deep.dot = false
    const names = ['Circles', 'Set pieces', 'The angel', 'Signs']
    let at = 0
    let scene = this.k.solved.at(-1) ?? -1
    let relic = this.k.kept.at(-1) ?? this.k.seen.at(-1) ?? -1
    const go = (i: number) => {
      at = (i + names.length) % names.length
      app.nav.refresh()
    }
    const circles = () => {
      const { k } = this
      const { starts, rowAt } = kit.Descent
      return [
        h('p', { class: 'quiet' }, `${NUM(k.opened)} seals broken in all descents. ${k.locks.length} glyph locks answered, ${k.chapels.length} hidden ${k.chapels.length === 1 ? 'chapel' : 'chapels'} found.`),
        this.s.list(...CIRCLE.map((name, c) => {
          const rows = Array.from({ length: starts[c + 1]! - starts[c]! }, (_, i) => starts[c]! + i).filter((n) => rowAt(n).kind === 'trial')
          const open = rows.filter((n) => n <= k.seals[c]!).length
          return h('div', { class: 'entry' }, h('b', null, name), h('span', { class: 'quiet' }, `  ${METRE(starts[c]! * 5)} to ${METRE(starts[c + 1]! * 5)}`),
            h('p', null, `${open} of ${rows.length} seals. ${k.solved.filter((id) => sceneCircle(id) === c).length} of 6 set pieces.`),
            open ? h('p', { class: 'quiet' }, ...app.hud.rich(`${SEALS[c]!}.`)) : null)
        })),
      ]
    }
    const pieces = () => {
      const { k } = this
      const known = k.solved.includes(scene)
      return [
        h('p', { class: 'quiet' }, `${k.solved.length} of ${scenes.length} answered.`),
        h('div', { class: 'two' }, h('div', { class: 'scroll col', 'data-column': '' }, ...scenes.map((x) => {
          const got = k.solved.includes(x.id)
          return app.screens.btn({ key: `s-${x.id}`, label: got ? x.title : '???', on: scene === x.id, note: METRE(depthOfScene(x.id)), why: got ? undefined : `Waits in ${CIRCLE[sceneCircle(x.id)]!}.` }, () => { scene = x.id; app.nav.refresh() })
        })), h('div', { class: 'card' }, ...(known ? [
          this.still(`vision${scene % 6}`, sceneCircle(scene)), h('h3', null, sceneName(scene)), h('p', { class: 'quiet' }, `${CIRCLE[sceneCircle(scene)]!} · ${METRE(depthOfScene(scene))}`),
          h('p', null, ...app.hud.rich(bound(scenes[scene]!.hint))),
        ] : [h('p', { class: 'quiet' }, 'Answer a set piece and it is remembered here.')]))),
      ]
    }
    const angel = () => {
      const { k } = this
      const got = k.kept.includes(relic)
      return [
        h('p', { class: 'quiet' }, `${k.kept.length} of ${relics.length} remembered.`),
        h('div', { class: 'two' }, h('div', { class: 'scroll col', 'data-column': '' }, ...relics.map((_, j) => {
          const met = k.seen.includes(j) || k.kept.includes(j)
          return app.screens.btn({ key: `r-${j}`, label: met ? relicName(j) : '???', on: relic === j, note: k.kept.includes(j) ? 'Remembered' : '', why: met ? undefined : `Lies in ${CIRCLE[relicCircle(j)]!}.` }, () => { relic = j; app.nav.refresh() })
        }), ...(k.ends.length ? [h('h3', null, 'What she said'), ...k.ends.map((t) => h('p', null, t))] : [])),
        h('div', { class: 'card' }, ...(relic >= 0 ? [
          this.still('angel', relic), h('h3', null, relicName(relic)), h('p', { class: 'quiet' }, METRE(relicDepth(relic))), h('p', null, got ? relicLine(relic) : 'Seen, but not remembered.'),
        ] : [h('p', { class: 'quiet' }, 'Nothing of hers has been found yet.')]))),
      ]
    }
    const signs = () => {
      const { k } = this
      return [
        h('p', { class: 'quiet' }, `${k.omens.length} of ${RARE.length} rare signs seen.`),
        this.s.list(...RARE.map((name, i) => h('div', { class: 'entry' }, h('b', null, k.omens.includes(i) ? name : '???')))),
      ]
    }
    const pages: (() => Kid[])[] = [circles, pieces, angel, signs]
    return {
      id: 'chronicle', first: 'back', back: close, tab: (d) => go(at + d), scrub: (d) => (at === 0 || at === 3) && this.s.scroll(d),
      build: () => this.s.panel('The shaft', 'wide', this.s.tabs(names, at, go), pages[at]!(), [this.s.back(T.back, close)]),
    }
  } // prettier-ignore

  prefs(s: Settings, change: () => void): (HTMLElement | null)[] {
    const { app } = this
    const k = app.main.af?.ab
    if (!k || !app.abyss) return []
    const own = ['near', 'far', 'flood'] as const
    const route = this.s.btn({ key: 'a-on', label: 'The long shaft', on: k.on, note: k.on ? 'On' : 'Off' }, () =>
      void app.deep.set({ act: 'on', n: k.on ? 0 : 1 }).then(() => app.nav.refresh()))
    route.querySelector('.lab')?.append(h('small', { class: 'why' }, 'New campaigns fall through thirty kilometres. Off keeps the older rooms. A running descent keeps its route. Changes at once.'))
    return [
      h('h3', null, 'The shaft'), route,
      this.s.btn({ key: 'a-again', label: 'Bring its usual controls back' }, () => { const d = defaults().game; for (const a of own) s.game[a] = d[a]; change() }),
      ...LESSONS.map((l) => h('p', { class: 'quiet' }, h('b', null, `${l.title}. `), ...app.hud.rich(l.text))),
    ]
  } // prettier-ignore
}
