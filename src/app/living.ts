import type { AfCommand } from '../afterfall/commands.ts'
import { BRANCH } from '../afterfall/state.ts'
import { BRANCHES } from '../afterfall/words.ts'
import { drawScene } from '../audio/livingworld.js'
import { idle, type InputFrame } from '../input/frame.ts'
import type { Ask } from '../sim/hooks.ts'
import { applyCommand, type Result } from '../meta/commands.ts'
import { context } from '../sim/kit.ts'
import type { GameEvent } from '../sim/types.ts'
import { approachId } from '../living/bosses.ts'
import type { LivingCommand } from '../living/commands.ts'
import { split } from '../living/hear.ts'
import { busy, mine } from '../living/hooks.ts'
import { GREETINGS, NAMES } from '../living/hub.ts'
import { D, RARE } from '../living/state.ts'
import type { Life, Live } from '../living/types.ts'
import {
  APPROACH,
  CLUES,
  DREAM_LINE,
  ERA,
  HEARD,
  JUDGE,
  MOVES,
  READING,
  SCARF_NAMES,
  SPACE,
  TELL_SAY,
} from '../living/words.ts'
import { h } from '../ui/dom.ts'
import { BookScreens } from '../ui/book.ts'
import { LivingScreens } from '../ui/living.ts'
import { performance_ } from '../living/lab.ts'
import { device, record, support } from '../living/kit/support.ts'
import { Preview } from './preview.ts'
import { NUM } from '../ui/text.ts'
import type { QuietOptions } from '../view/living.ts'
import type { App } from './app.ts'
import { HUD_PARTS, SWATCHES, type Settings } from './settings.ts'

export type Order = Omit<LivingCommand, 'type' | 'do'>
/** Length of the farewell of the moth, in seconds. */
const FAREWELL = 1.5
const DREAM = 1440
const FADE = 120

/** Everything the living world shows outside the picture itself. It reads events and never decides anything. */
export class LivingApp {
  private readonly app: App
  private pages: LivingScreens | null = null
  /** A sheet with a few words. One at a time, over the game and away from its warnings. */
  private readonly sheet = h('div', { class: 'sheet', hidden: true })
  private readonly dream = h('div', { class: 'dream', hidden: true }, h('img', { alt: '' }), h('p'))
  private until = 0
  private dreamed = false
  /** Something was found since the journal was opened last. */
  dot = false
  private pictures = new Map<string, HTMLImageElement>()
  constructor(app: App) {
    this.app = app
  }
  get ui(): LivingScreens {
    return (this.pages ??= new LivingScreens(this.app))
  }
  private volume: BookScreens | null = null
  get book(): BookScreens {
    return (this.volume ??= new BookScreens(this.app))
  }
  get life(): Life | null {
    return (this.app.living && this.app.G?.af?.lw) || null
  }
  get live(): Live | null {
    return this.app.G?.run?.af?.lw ?? null
  }
  get s() {
    return this.app.settings.living
  }

  // Preferences

  apply(s: Settings) {
    const b = document.body
    const v = s.living
    for (const p of HUD_PARTS) {
      b.classList.toggle(`no-${p}`, !v.parts[p])
      b.style.setProperty(`--z-${p}`, String(v.sizes[p] / 100))
    }
    b.classList.toggle('no-boss', !v.bossBar)
    b.classList.toggle('plain', v.look === 'plain' || s.contrast)
    for (const k of ['guard', 'avoid', 'special'] as const) b.style.setProperty(`--${k}`, SWATCHES[v[k]])
  }

  /** What the picture needs to know. The supplied warning colours stay exactly as they were painted. */
  look(s: Settings): QuietOptions {
    const v = s.living
    const tint = (k: keyof typeof SWATCHES, base: string) => (k === base ? 0 : parseInt(SWATCHES[k].slice(1), 16))
    return {
      moth: v.moth, idle: v.idle, blood: v.blood, scars: v.scars, shade: v.shade, numbers: v.numbers, bars: v.bars, odd: v.odd,
      guard: tint(v.guard, 'ivory'), avoid: tint(v.avoid, 'coral'), special: tint(v.special, 'violet'),
    } // prettier-ignore
  }

  // Commands

  /**
   * Durable progress may change at any time, also while a descent runs on earlier rules. Such a descent begins a new
   * recording, because its own rules know nothing of the change.
   */
  async set(order: Order): Promise<Result> {
    const { app } = this
    const C = app.living
    if (!C) return { ok: false, why: 'The living world is not part of this game.' }
    const cmd = { type: 'af', do: 'living', ...order } as AfCommand
    const r = applyCommand(app.G.af?.lw ? app.G : app.main, cmd, C)
    if (!r.ok) {
      app.hud.toast(r.why)
      return r
    }
    app.noted(cmd)
    await app.commit()
    return r
  }
  /** Remembers a story scene, so that the next time one press is enough. */
  async watched(key: string) {
    const k = this.life
    if (k && !k.scenes.includes(key)) await this.set({ act: 'seen', id: key })
  }
  knows(key: string) {
    return this.s.seen && !!this.life?.scenes.includes(key)
  }
  /** One action inside the running descent. */
  send(order: Order, say = '') {
    return this.app.act({ type: 'af', do: 'living', ...order }, say)
  }
  settle() {
    this.app.share()
  }

  // Arrival

  greets(id: string): boolean {
    const { app } = this
    if (!this.live) return false
    if (id.startsWith('living.')) {
      const s = SPACE[id.slice(7)]
      if (s && id !== 'living.descent') app.hud.arrive(s.name, '', s.line)
      return true
    }
    if (id.startsWith('approach.')) {
      const [b, n] = approachId(id)
      const w = APPROACH[b]
      if (w) this.paper(n ? w.last : w.first, 4.5)
      return true
    }
    return false
  }
  private place() {
    const g = this.app.G
    return g.run!.af!.stack.length ? context(this.app.C, g, idle()).geo.room.id : ''
  }

  // Paper

  /** Shows a few words on a sheet. The next one replaces it. */
  paper(text: string, seconds = 5, by = '') {
    const e = this.sheet
    if (!e.isConnected) this.app.hud.root.append(e)
    e.replaceChildren(h('p', null, text), by ? h('small', null, by) : '')
    e.hidden = false
    this.until = performance.now() + seconds * 1000
    this.app.hud.announce(by ? `${text} ${by}` : text)
  }
  hush() {
    this.sheet.hidden = true
    this.until = 0
    this.dream.hidden = true
  }

  // Events

  react(events: readonly GameEvent[]) {
    if (!this.app.living) return
    for (const e of events) if (e.kind === 'af' && e.id.startsWith('living.')) this.news(e)
  }
  private news(e: GameEvent) {
    const { app } = this
    const k = this.life
    if (!k) return
    const hud = app.hud
    const [what, id] = split(e.id.slice(7))
    if (what.startsWith('move.')) return this.moved(what.slice(5), e.n)
    switch (what) {
      case 'trophy':
        hud.toast(`${D.achievements[e.n - 1]}`, 4600)
        break
      case 'title':
        hud.toast(`They call you ${id.replace(/^The /, 'the ')}`, 4600)
        break
      case 'new':
        this.dot = true
        break
      case 'card':
        if (CLUES[id]) this.paper(CLUES[id].text, 6, CLUES[id].name)
        else hud.toast('Written into the journal', 2200)
        this.dot = true
        break
      case 'almost':
        hud.caption('Something almost happened here', e.x - app.G.run!.p.x)
        break
      case 'offer':
        hud.toast(`${RARE[id]?.name ?? ''}. Something waits here.`, 3200)
        break
      case 'tell':
        this.whisper(id, e.x)
        break
      case 'greet': {
        const who = this.speaker()
        const title = k.p.titles.at(-1)
        if (who) this.paper(`“${GREETINGS[id]}”`, 5, title ? `${who}, to ${title}` : who)
        break
      }
      case 'catch':
        this.paper(D.letters[e.n] ?? '', 6)
        break
      case 'plant': {
        const b = Object.keys(NAMES)[e.n] ?? ''
        const has = app.G.af!.p.letters.includes(b)
        this.paper(has ? `${BRANCHES[b]!.plant}. ${BRANCH[b]!.memory}.` : 'An empty planter, watered all the same.', 5, has ? NAMES[b] : '')
        break
      }
      case 'scarf':
        this.paper(SCARF_NAMES[e.n] ?? '', 3.5, 'Folded into the hem')
        break
      case 'coin':
      case 'star':
      case 'bow.knight':
        this.paper(RARE[{ coin: 'coin', star: 'fisher', 'bow.knight': 'truce' }[what]]!.line, 6)
        break
      case 'done':
        if (id === 'giant' || id === 'stairs' || id === 'sleeper' || id === 'bed') this.paper(RARE[id]!.line, 6)
        break
      case 'lowered':
        hud.caption('The sword comes down', 0)
        break
      case 'early':
        hud.caption('The line is still slack', 0)
        break
      case 'solved':
        hud.toast(HEARD.solved!, 5000)
        break
      case 'record':
        hud.toast('The complete recording joins the music room', 4000)
        break
      case 'targets':
        hud.toast('All three targets', 2200)
        break
      case 'do':
        if (id === 'journal') this.paper(k.p.letters.at(-1) ?? '', 6)
        else if (id === 'read') this.paper(READING[(k.seen['living.read'] ?? k.p.stations) % READING.length]!, 7)
        break
      case 'spare':
        hud.toast('Let go in peace', 2400)
        break
      case 'judge': {
        const i = Number(id)
        this.paper(`${JUDGE[i]}: ${NUM(e.n)}`, 1.6)
        break
      }
      case 'marker':
        hud.caption(`Mile ${e.n}`, 0)
        break
      case 'weight.pull':
        hud.caption(e.n > 1 ? 'The rope is cut' : 'The counterweight cracks', e.x - app.G.run!.p.x)
        break
      default: {
        const mind = /^mind\.(\w+)/.exec(what)?.[1]
        if (mind === 'yield') hud.caption('A white flag', e.x - app.G.run!.p.x)
        else if (HEARD[what]) hud.caption(HEARD[what], what === 'footfall' ? e.n * 9 : 0)
      }
    }
  } // prettier-ignore
  /** Name of a rare movement, beside the combo. */
  private moved(key: string, n: number) {
    const m = MOVES[key]
    if (!m || (key === 'chain' && n < 4)) return
    this.app.hud.trick(key === 'chain' ? `${m.name} ×${n}` : m.name)
  }
  private speaker() {
    const l = this.app.G.af!.p.letters
    const k = this.life!
    return l.length ? NAMES[l[(k.greet + l.length - 1) % l.length]!] : ''
  }
  private whisper(id: string, x: number) {
    const k = this.life!
    const dx = x - this.app.G.run!.p.x
    if (id === 'lust') {
      const who = this.speaker()
      this.app.hud.caption(
        `The wind${who ? `, in ${who}’s voice` : ''}: “${GREETINGS[k.heard] ?? 'We saved your chair.'}”`,
        dx,
      )
    } else if (TELL_SAY[id]) this.app.hud.caption(TELL_SAY[id], dx)
  }
  era(phase: number) {
    return ERA[phase] ?? ''
  }

  // Requests of the simulation

  /** The object that the present prompt belongs to. */
  private at(): Ask | null {
    const { app } = this
    const S = context(app.C, app.G, idle())
    return mine(S)
  }
  ask(kind: string, _at: string) {
    const { app, ui } = this
    const p = String(this.at()?.p ?? '')
    switch (kind) {
      case 'living.scene':
        return app.nav.push(ui.door(p))
      case 'living.leisure':
        app.after.opened('sit')
        return app.nav.push(ui.leisure())
      case 'living.talk':
        return app.nav.push(ui.talk(p))
      case 'living.telescope':
        return app.nav.push(ui.telescope())
      case 'living.window':
        return app.nav.push(ui.window())
      case 'living.lens':
        return app.nav.push(ui.lens())
      case 'living.page':
        return app.nav.push(ui.page())
      case 'living.plinth':
        return app.nav.push(ui.keys(Number(p) || 1))
      case 'living.prize':
        return app.nav.push(ui.prize())
      default:
        void app.act({ type: 'close' })
    }
  }

  // The title

  /** Signs of progress on the title, each on its own: bell, railway, three, six and nine residents, Quantum, an ending, the open ending. */
  private signs(): boolean[] {
    const { main } = this.app
    const p = main.profile
    const k = main.af!
    const n = k.p.letters.length
    return [p.bossClears.includes('limbo'), k.letter === 1, n >= 3, n >= 6, n >= 9, p.quantum || p.clears > 0, k.p.endings.length > 0, k.p.endings.includes('rest')]
  } // prettier-ignore
  private get titled() {
    return !!this.app.living && !!this.app.main.af?.lw
  }
  facade(dt: number): boolean {
    return this.titled && this.app.view.facade(this.signs(), dt)
  }
  /** Music of the title. A new voice joins at the second, fourth and sixth sign. */
  hymn() {
    if (!this.titled) return void this.app.audio.enter('surface')
    const on = this.signs()
    this.app.audio.title([1, on[1] ? 0.8 : 0, on[3] ? 0.7 : 0, on[5] ? 0.6 : 0], !!on[6])
  }

  // Per frame and per tick

  /** Controls of the last 120 action ticks. They are shown in practice and never stored. */
  private readonly past = support()
  private was = 0
  private power: { level: number; charging: boolean } | null | undefined
  private shotAt = 0
  private shotOf = ''
  /** Picture of a first victory, until it is saved or the page closes. */
  shot: { id: string; blob: Blob } | null = null
  tick(f: InputFrame, ev: readonly GameEvent[]) {
    const { app } = this
    const R = app.G.run!
    if (app.inputs && app.where === 'drill') {
      if (R.act < this.was) this.past.history.length = 0
      this.was = R.act
      record(this.past, R.act, f.held)
      if (R.act % 4 === 0) app.hud.reel(this.runs(this.past.history.map((q) => q[1])), this.window())
    } else if (this.past.history.length) {
      this.past.history.length = 0
      app.hud.reel([], '')
    }
    const k = this.life
    if (this.s.capture && k && app.where !== 'drill')
      for (const e of ev)
        if (e.kind === 'victory' && !k.q.capture.includes(e.id)) {
          this.shotOf = e.id
          this.shotAt = R.act + 90
        }
    if (this.shotAt && R.act >= this.shotAt) {
      const id = this.shotOf
      this.shotAt = 0
      void app.view.snapshot(app.G, 0).then((blob) => {
        this.shot = { id, blob }
        app.hud.toast('A picture of this victory waits on the pause page', 3600)
      })
    }
    if (R.act % 7200 === 60) void this.battery()
  }
  /** Equal neighbours become one entry with its length. */
  runs(masks: number[]): [number, number][] {
    const out: [number, number][] = []
    for (const m of masks) {
      const l = out.at(-1)
      if (l && l[0] === m) l[1]++
      else out.push([m, 1])
    }
    return out
  }
  private closed = { text: '', at: -999 }
  /** The part of the present attack in which the next one may begin. */
  window(): string {
    const atk = this.app.G.run?.p.atk
    const m = atk && this.app.C.moves[atk.key]
    // The numbers stay readable for a moment after the strike.
    if (!m) return this.app.G.run!.act - this.closed.at < 240 ? this.closed.text : ''
    const open = atk.t >= m.cancelFrom && atk.t <= m.cancelThrough
    const text = `${m.label}: ${m.cancelFrom}–${m.cancelThrough}`
    this.closed = { text: `○ ${text}`, at: this.app.G.run!.act }
    return `${open ? '● ' : '○ '}${text}`
  }
  /** One quiet note when the device itself reports little charge. Without such a report nothing is ever shown. */
  private async battery() {
    if (!this.s.battery) return
    const ask = (navigator as { getBattery?: () => Promise<{ level: number; charging: boolean }> }).getBattery
    if (this.power === undefined) this.power = ask ? await ask.call(navigator).catch(() => null) : null
    const p = this.power
    if (!p) return
    if (device(this.past, true, p.charging ? 100 : p.level * 100) === 'battery') this.app.hud.toast(`The battery of this device is at ${Math.round(p.level * 100)}%`, 6000)
  } // prettier-ignore
  async saveShot() {
    const s = this.shot
    if (!s) return
    if (!(await this.app.platform.saveImage(`vertical-vania-victory-${s.id.replace(/\W/g, '-')}.png`, s.blob))) return
    this.shot = null
    await this.set({ act: 'shot', id: s.id })
    this.app.hud.toast('Picture saved')
    this.app.nav.refresh()
  }

  /** Why nobody can rest here, or undefined. */
  calm(): string | undefined {
    const { app } = this
    const S = context(app.C, app.G, idle())
    if (!this.live) return 'Only in a descent of the living world.'
    return S.P.sup === null || S.P.atk || busy(S) ? 'Only on firm ground, away from every danger.' : undefined
  }
  /** The same menu as the Leisure control, reached from the map. */
  async relax() {
    const { app } = this
    if ((await this.send({ act: 'rest' })).ok) app.unpause()
  }

  // Fastest descent

  private bestKey(id: string) {
    return `best.${this.app.slot}.${id}`
  }
  private kind() {
    const { settings: s, C } = this.app
    const helped = s.rate !== 100 || s.dmg !== 100 || s.guard !== 1 || s.ledge !== 0
    return [C.revision.slice(0, 12), 'campaign', helped ? 'assisted' : 'standard'] as const
  }
  /** Keeps the inputs of the fastest campaign that was played in one sitting. */
  async won() {
    const { app } = this
    const R = app.G.run
    if (!this.life || !R || R.mode !== 'campaign' || app.where) return
    const t = app.trace()
    if (!t?.state?.run || t.state.run.tick !== 0 || t.state.run.startOrd !== 0 || t.items.length > 60000) return
    const text = this.kind().join('|')
    const id = text.replaceAll('|', '.')
    const old = this.life.q.best[JSON.stringify(this.kind())]
    if (old && old.ticks <= R.act) return
    await app.store.backend.setMeta(this.bestKey(id), JSON.stringify(t)).catch(() => {})
    await this.set({ act: 'best', text, id, n: R.act })
  }
  async race(o: { mode: string; start: number }) {
    const { app } = this
    if (!this.s.best || !this.life || o.mode !== 'campaign' || o.start !== 0) return void app.after.pace(null)
    const had = this.life.q.best[JSON.stringify(this.kind())]
    app.after.pace(had ? await app.store.backend.getMeta(this.bestKey(had.trace)).catch(() => null) : null)
  }

  // Combination previews

  show: Preview | null = null
  private opening = false
  private wasHidden = true
  async watch(r: { weapon: string; name: string; steps: string[] }) {
    const { app } = this
    if (this.opening || !app.full) return
    this.opening = true
    const p = await performance_({ plain: app.plain, full: app.full }, r).finally(() => (this.opening = false))
    if (!p) return app.hud.toast('This combination has no recording.')
    app.view.setContent(p.C)
    app.view.fx.clear()
    await app.view.prepare(p.G)
    this.wasHidden = !!app.hud.root.hidden
    app.hud.root.hidden = true
    this.show = new Preview(app.view, p.C, { ...r, G: p.G, items: p.items })
    app.nav.push(this.book.preview())
  }
  unwatch() {
    const { app } = this
    if (!this.show) return
    this.show = null
    app.hud.root.hidden = this.wasHidden === true
    app.view.setContent(app.C)
    app.view.fx.clear()
    app.redraw()
    app.nav.pop('preview')
  }
  /** From watching to doing: the practice hall with the same weapons and the route on the display. */
  async attempt() {
    const { app } = this
    const p = this.show
    if (!p) return
    this.unwatch()
    const other = p.steps.map((k) => k.split('.')[0]!).find((w) => w !== p.weapon) ?? ''
    await app.after.startDrill({ kind: 'training', id: 'training', arms: [p.weapon, other] })
    app.after.learn({ name: p.name, steps: p.steps })
  }
  /** Draws a running preview in place of the game. Returns false when there is none. */
  playing(dt: number): boolean {
    const p = this.show
    if (!p) return false
    if (!this.app.nav.has('preview')) {
      this.unwatch()
      return false
    }
    p.frame(dt)
    const e = document.querySelector('#menu .reel .keys')
    if (e) this.app.hud.keys(e as HTMLElement, this.runs(p.past))
    return true
  }

  frame(now: number, dt: number) {
    if (this.until && now > this.until) {
      this.until = 0
      this.sheet.hidden = true
    }
    this.sleepwalk()
    const s = this.live?.scene
    document.body.classList.toggle('silent', s?.id === 'descent' && !s.st.done && this.app.phase === 'playing')
    for (const c of document.querySelectorAll<HTMLCanvasElement>('#menu canvas.vista')) this.vista(c, dt)
  }
  /** The dream of a courier who has not moved for ten minutes. One picture, once, gone with the first key. */
  private sleepwalk() {
    const { app } = this
    const a = this.live
    const on = !!a && app.phase === 'playing' && a.pose === 'dream' && this.s.idle && this.s.dream && !app.nav.open
    if (!on) {
      if (!this.dream.hidden) this.rouse()
      if (a?.pose !== 'dream') this.dreamed = false
      return
    }
    const t = a.run.idle - 600 * 120
    if (this.dreamed || t < 0) return
    if (t >= DREAM) {
      this.dreamed = true
      this.rouse()
      return
    }
    if (this.dream.hidden) {
      this.sleep(this.life?.p.letters[0] || DREAM_LINE)
      this.lull = true
      app.audio.living?.show('dream', [0.9, 0.7, 0.4, 0.35])
    }
    this.dream.style.opacity = String(Math.min(1, t / FADE, (DREAM - t) / FADE))
  }
  private lull = false
  /** The dream ends. Its last voice becomes one note of the moth, and the place has its music back. */
  private rouse() {
    this.dream.hidden = true
    if (!this.lull) return
    this.lull = false
    this.app.audio.living?.show('')
    this.app.audio.living?.hum()
  }
  /** Prepares the paper dream with its line. */
  private sleep(line: string) {
    const e = this.dream
    if (!e.isConnected) this.app.hud.notices.parentElement?.insertBefore(e, this.app.hud.notices)
    const img = e.firstElementChild as HTMLImageElement
    if (!img.src) img.src = this.url('dream')
    e.lastElementChild!.textContent = line
    e.hidden = false
  }
  /** Seconds that the last picture of a descent stays. A press ends it at once. */
  mourning(t: number): number {
    const a = this.live
    const k = this.life
    if (!a || !k || this.app.settings.calm) return 0
    const n = k.p.letters.length
    // The third, sixth and ninth death open a short paper dream behind their letter.
    const deep = this.s.dream && [3, 6, 9].includes(k.p.deaths) && n > 0
    if (deep && t > FAREWELL) {
      if (this.dream.hidden) this.sleep(k.p.letters[n - 1]!)
      this.dream.style.opacity = String(Math.min(1, (t - FAREWELL) / 0.5))
    }
    return FAREWELL + (deep ? 3 : 0)
  }
  /** Ends the farewell. The page that follows takes over at once. */
  wake() {
    this.dream.hidden = true
  }

  // Pictures of the menus

  url(id: string) {
    return `${this.app.platform.media}living/paint/${id}.webp`
  }
  picture(id: string): HTMLImageElement {
    let p = this.pictures.get(id)
    if (!p) {
      // Three paintings are plenty at a time. An older one is opened again when it is needed.
      if (this.pictures.size > 2) this.pictures.delete(this.pictures.keys().next().value!)
      p = new Image()
      p.src = this.url(id)
      this.pictures.set(id, p)
    }
    return p
  }
  /** A painted scene inside a page, moving unless motion is reduced. */
  private vista(c: HTMLCanvasElement, dt: number) {
    const id = c.dataset.id!
    const im = this.picture(id)
    if (!im.complete || !im.naturalWidth) return
    const t = Number(c.dataset.t ?? 0) + dt * 120
    c.dataset.t = String(t)
    const g = c.getContext('2d')
    if (!g) return
    g.clearRect(0, 0, c.width, c.height)
    drawScene(g, im, c.width, c.height, t, id, Number(c.dataset.n ?? 0), this.app.settings.calm)
  }
  get here() {
    return this.place()
  }
}
