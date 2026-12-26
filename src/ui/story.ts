import { guardianFallTicks } from '../abyss/road/returns.ts'
import type { App } from '../app/app.ts'
import {
  canTalk,
  chapterKey,
  chapters,
  company,
  conversations,
  locationOf,
  offered,
  pageOf,
  scriptById,
  voice,
  type Script,
} from '../abyss/road/war.ts'
import { stageHere } from '../abyss/road/road.ts'
import { epilogue, nearPair, pairs, safe, savedPairs } from '../abyss/road/rescue.ts'
import { emptyLedger } from '../abyss/road/ledger.ts'
import { h, picture } from './dom.ts'
import type { Screen } from './nav.ts'
import { Battle, paintCast } from './battle.ts'

const sets = [
  'tower',
  'lake',
  'masks',
  'foundry',
  'archive',
  'machine',
  'tower',
  'foundry',
  'mirror',
  'ferry',
  'nadir',
  'lake',
]
function words(line: string) {
  const who = line[0]!
  return h(
    'div',
    { class: 'spoken voice-' + (who === '*' ? 'stage' : who) },
    who === '*' ? null : h('strong', null, voice[who]),
    h('span', null, line.slice(2)),
  )
}
export class CampaignStory {
  readonly subtitle = h('aside', { class: 'war-sub', 'aria-live': 'polite', hidden: true })
  private battle?: Battle
  private elapsed = 0
  private silence = 0
  private delay = 0
  private talking?: Script
  private index = 0
  private muted = false
  private lastPage = -1
  private cast?: HTMLCanvasElement
  private speaker = ''
  private line = ''
  private lineStart = 0
  private setting = 0
  private muster = false
  private time = 0
  private app: App
  constructor(app: App) {
    this.app = app
  }
  private get k() {
    return this.app.G.af!.ab!.atlas!
  }
  private get heard() {
    return this.k.heard ?? []
  }
  private get b() {
    return this.k.ledger ?? emptyLedger()
  }
  private get pad() {
    return this.app.sampler.device === 'pad'
  }
  reset() {
    this.subtitle.hidden = true
    this.talking = undefined
    this.delay = this.silence = this.time = 0
    this.lastPage = -1
  }
  private remember(id: string) {
    if (!this.app.G.run?.over && !this.heard.includes(id))
      this.app.quick({ type: 'af', do: 'abyss', act: 'recall', id })
  }
  private show(id: string, after?: () => void) {
    const { app } = this,
      { nav, screens: s } = app
    const script = scriptById.get(id)!
    const lines = script.lines
    let pos = 0
    const close = (skip = false) => {
      if (!skip || after) this.remember(id)
      nav.pop('story')
      this.silence = 0
      this.delay = 7
      app.sampler.flush()
      app.clock.reset()
      if (nav.open) nav.refresh()
      after?.()
    }
    const advance = () => {
      if (pos + 1 >= lines.length) return close()
      pos++
      nav.refresh()
    }
    this.subtitle.hidden = true
    this.setting = pageOf(id)
    const bg = picture('ui/scene/' + sets[this.setting] + '.webp')
    nav.push({
      id: 'story',
      clear: true,
      first: 'next',
      back: () => close(true),
      onClose: () => {
        this.cast = undefined
      },
      tab: (d) => {
        if (d === 1) advance()
        else if (pos) {
          pos--
          nav.refresh()
        }
      },
      build: () => {
        const current = lines[pos]!
        this.speaker = current[0]!
        this.line = current.slice(2)
        this.lineStart = this.time
        this.muster = id === 'muster' || (id === 'crypt' && pos < 7)
        this.cast = h('canvas', { width: 1320, height: 386 })
        return h(
          'article',
          {
            class: 'war-scene',
            'aria-label': script.title,
            style: { backgroundImage: 'linear-gradient(180deg,#08081655,#0d091477 43%,#0b0812 68%),url("' + bg + '")' },
          },
          h('header', null, h('span', null, company[this.setting]), h('span', null, pos + 1 + '  /  ' + lines.length)),
          h('h2', null, script.title),
          this.cast,
          h('div', { class: 'war-dialogue', 'aria-live': 'polite' }, words(current)),
          h(
            'footer',
            null,
            s.btn({ key: 'next', label: pos === lines.length - 1 ? 'Continue' : 'Next' }, advance),
            s.btn({ key: 'skip', label: 'Skip scene' }, () => close(true)),
          ),
        )
      },
    })
  }
  private fight(kind: 'bridge' | 'gun' | 'bell', complete: () => void) {
    const { app } = this
    this.battle = new Battle(
      app,
      kind,
      savedPairs(this.b).map((p) => p[0]),
      (hero) => {
        this.battle = undefined
        app.quick({ type: 'af', do: 'abyss', act: 'hero', id: hero ? 'ember' : 'courier' })
        complete()
      },
    )
    app.nav.push(this.battle.screen())
  }
  private storyBeat() {
    const R = this.app.G.run!,
      road = R.af!.ab!.sin!.road!
    if (this.k.world) return false
    const missing = (id: string) => !this.heard.includes(id)
    const play = (id: string) => {
      this.show(id, () => {})
      return true
    }
    if (missing('muster')) return play('muster')
    if (missing('crypt')) return play('crypt')
    if (missing('march')) {
      this.fight('bridge', () => this.show('march', () => {}))
      return true
    }
    if (R.ord !== 0 && missing('pact')) return play('pact')
    for (let i = 1; i <= 9; i++) {
      if (!road.beaten.includes(i - 1) || !missing(chapterKey(i))) continue
      if (i === 5) {
        if (missing('gun')) return play('gun')
        this.fight('gun', () => this.show('05', () => {}))
        return true
      }
      return play(chapterKey(i))
    }
    if (R.ord === 46 && missing('bell')) return play('bell')
    if (R.af?.side === 'rd.nadir.home' || road.live?.id === 'nadir.home') {
      if (missing('climb')) return play('climb')
      if (missing('home')) {
        this.fight('bell', () => this.show('home', () => {}))
        return true
      }
    }
    return false
  }
  ending() {
    const end = () => this.show('refuge', () => this.app.nav.reset(this.victory()))
    if (!this.heard.includes('home')) this.show('home', end)
    else end()
  }
  swap() {
    const { app } = this,
      R = app.G.run
    if (
      app.phase !== 'playing' ||
      app.after.replaying ||
      !R?.af?.ab?.sin?.road?.spine ||
      R.over ||
      R.ask ||
      app.nav.open
    )
      return false
    const id = this.b.hero === 'ember' ? 'courier' : 'ember'
    if (app.quick({ type: 'af', do: 'abyss', act: 'hero', id }).ok)
      app.hud.toast(id === 'ember' ? 'Ember' : 'Ivo Rook', 950)
    return true
  }
  atRest() {
    const R = this.app.G.run
    if (!R?.af?.ab?.sin?.road?.spine) return false
    return (
      R.ord === 0 || (R.ord > 0 && R.ord <= 45 && R.ord % 5 === 0) || !!stageHere({ R, P: R.p })?.id.startsWith('rest.')
    )
  }
  private fire() {
    const R = this.app.G.run!
    return Math.abs(R.p.x) < 4 && R.p.sup !== null && stageHere({ R, P: R.p })?.id.startsWith('rest.')
  }
  talk() {
    if (!this.atRest() || !this.fire() || this.app.nav.open) return false
    this.app.sampler.flush()
    this.app.nav.push(this.journal(true))
    return true
  }
  hint() {
    const R = this.app.G.run!
    if (!R.af?.ab?.sin?.road?.spine || this.app.after.replaying) return ''
    const interact = this.pad ? '↑' : 'E'
    if (this.fire()) return interact + '   Sit by the fire'
    const st = stageHere({ R, P: R.p })
    if (st && !safe(this.b, st.c) && nearPair(st.id, st.c, R.p.x, R.p.y - st.by!))
      return interact + '   Free ' + pairs[st.c]![0]
    return R.ord === 0 && !this.k.world ? (this.pad ? 'L1 + L3' : '4') + '   Switch between Rook and Ember' : ''
  }
  frame(dt: number) {
    const { app } = this,
      R = app.G.run
    this.subtitle.hidden = true
    this.time += dt
    if (app.nav.top?.id === 'story' && this.cast && typeof CanvasRenderingContext2D !== 'undefined')
      paintCast(
        this.cast,
        this.speaker,
        this.setting,
        this.time,
        app.settings.calm,
        this.muster,
        this.line,
        this.time - this.lineStart,
      )
    if (app.nav.top?.id === 'siege') this.battle?.frame(dt)
    if (
      app.phase !== 'playing' ||
      app.nav.open ||
      document.hidden ||
      !R?.af?.ab?.sin?.road?.spine ||
      R.over ||
      R.ask ||
      app.after.replaying ||
      app.saving
    )
      return
    // Keep the chapter overlay off the last guardian frames.
    if (R.boss?.mode === 'dead' && R.boss.t < guardianFallTicks) return
    if (this.storyBeat()) {
      this.talking = undefined
      return
    }
    const page = this.k.world && R.ord === 0 ? 11 : locationOf(R)
    if (page !== this.lastPage) {
      this.silence = 0
      this.talking = undefined
      this.lastPage = page
    }
    if (this.muted || !canTalk(R)) {
      this.silence = 0
      return
    }
    this.delay = Math.max(0, this.delay - dt)
    this.silence += dt
    if (this.silence < (this.talking ? 2 : page === 0 ? 4 : 7) || this.delay > 0) return
    if (!this.talking) {
      if (R.p.sup === null || (this.atRest() && R.ord !== 0)) return
      const st = stageHere({ R, P: R.p })
      const pick = conversations.find((a) => {
        if (pageOf(a.id) !== page || !a.id.includes('-R') || this.heard.includes(a.id) || !offered(this.k, a.id, true))
          return false
        if (a.id === '09-R2' && !st?.id.startsWith('walk.8.')) return false
        if (a.id === '07-R6' && !R.stats.parries) return false
        if (a.id === '11-R3' && savedPairs(this.b).length < 2) return false
        if (a.id === '05-R6' && this.heard.includes('05-R4')) return false
        return true
      })
      if (!pick) return
      this.index = 0
      this.elapsed = 0
      this.talking = pick
    }
    const line = this.talking.lines[this.index]!
    if (!this.elapsed) this.subtitle.replaceChildren(words(line))
    this.subtitle.hidden = false
    this.elapsed += dt
    if (this.elapsed > Math.max(2.35, 1.1 + line.length / 16)) {
      this.elapsed = 0
      if (++this.index >= this.talking.lines.length) {
        this.remember(this.talking.id)
        this.delay = ['01-R4', '03-R4', '06-R4', '08-R5'].includes(this.talking.id) ? 95 : 36
        this.talking = undefined
      }
    }
  }
  journal(rest = false): Screen {
    const { app } = this,
      { nav, screens: s } = app,
      R = app.G.run!,
      k = this.k,
      road = R.af!.ab!.sin!.road!
    const last = k.world ? 11 : Math.min(10, Math.max(locationOf(R), ...road.beaten.map((i) => i + 1)))
    let at = (k.world && R.ord === 0) || R.over ? 11 : locationOf(R)
    const turn = (d: number) => {
      at = (at + d + last + 1) % (last + 1)
      nav.refresh()
    }
    const close = () => {
      nav.pop('company')
      app.sampler.flush()
      app.clock.reset()
    }
    return {
      id: 'company',
      scene: rest ? 'ferry' : 'archive',
      back: close,
      tab: turn,
      build: () => {
        const spoken = (x: Script) => this.heard.includes(x.id)
        const camp = rest || !!k.world
        const scripts = [
          ...conversations.filter(
            (x) => pageOf(x.id) === at && offered(k, x.id) && (spoken(x) || x.id.includes('-R') || camp),
          ),
          ...chapters.filter((x) => pageOf(x.id) === at && (spoken(x) || !!k.world)),
        ]
        scripts.sort(
          (x, y) => Number(spoken(x)) - Number(spoken(y)) || Number(y.id.includes('-S')) - Number(x.id.includes('-S')),
        )
        const rescued = savedPairs(this.b),
          pair = pairs[at - 1]
        return s.panel(
          company[at]!,
          'wide company',
          h('span', { class: 'brass' }, rest ? 'By the fire' : 'Company journal'),
          [
            h(
              'div',
              { class: 'two' },
              s.list(
                ...scripts.map((x) =>
                  s.btn(
                    {
                      key: x.id,
                      label: x.title,
                      note: spoken(x)
                        ? 'Replay'
                        : x.id.includes('-S')
                          ? 'Fireside'
                          : x.id.includes('-R')
                            ? 'On the road'
                            : 'Story',
                    },
                    () => this.show(x.id),
                  ),
                ),
              ),
              h(
                'div',
                { class: 'card scroll' },
                h('h3', null, rescued.length + ' / 9 companies rescued'),
                ...(pair
                  ? [
                      h('h3', null, pair[0]),
                      h('p', null, pair[1]),
                      h(
                        'p',
                        null,
                        safe(this.b, at - 1)
                          ? pair[3]
                          : 'Search the west district. Stand beside the captives and interact to free them.',
                      ),
                    ]
                  : rescued.map((p) => h('p', null, p[0] + '  ·  ' + p[3]))),
                !camp
                  ? h(
                      'p',
                      { class: 'quiet' },
                      'Sit by a chapel fire or rest at a sanctuary to hear longer conversations.',
                    )
                  : null,
                h('p', { class: 'quiet' }, 'Switch traveller   ·   4   /   L1 + L3'),
              ),
            ),
          ],
          [
            s.btn({ key: 'prev', label: '‹ Previous' }, () => turn(-1)),
            s.btn({ key: 'next', label: 'Next ›' }, () => turn(1)),
            s.btn({ key: 'mute', label: this.muted ? 'Banter off' : 'Banter on' }, () => {
              this.muted = !this.muted
              this.talking = undefined
              nav.refresh()
            }),
            s.back('Back', close),
          ],
        )
      },
    }
  }
  victory(): Screen {
    const { app } = this,
      s = app.screens
    return {
      id: 'victory',
      first: 'home',
      back: () => {},
      build: () =>
        s.panel(
          'The walk home',
          'wide',
          h('span', { class: 'brass' }, 'Campaign complete'),
          [
            h('p', null, epilogue(this.b)),
            h('div', { class: 'card scroll' }, ...savedPairs(this.b).map((p) => h('p', null, p[0] + '   ·   ' + p[3]))),
            h(
              'p',
              { class: 'quiet' },
              'Stay for the journey north, visit the family kitchen or return to the open shaft.',
            ),
          ],
          [
            s.btn({ key: 'home', label: 'By the fire' }, () => app.nav.push(this.journal(true))),
            s.btn({ key: 'world', label: 'Return to the shaft' }, () => void app.deep.road.again()),
            s.btn({ key: 'title', label: 'Title' }, () => app.toTitle()),
          ],
        ),
    }
  }
}
