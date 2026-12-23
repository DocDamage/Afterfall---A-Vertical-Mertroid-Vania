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
