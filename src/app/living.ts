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
import { mine } from '../living/hooks.ts'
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
import { LivingScreens } from '../ui/living.ts'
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

  // Per frame and per tick

  tick(_f: InputFrame) {
    void _f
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
      if (!this.dream.hidden) this.dream.hidden = true
      if (a?.pose !== 'dream') this.dreamed = false
      return
    }
    const t = a.run.idle - 600 * 120
    if (this.dreamed || t < 0) return
    if (t >= DREAM) {
      this.dreamed = true
      this.dream.hidden = true
      return
    }
    if (this.dream.hidden) this.sleep(this.life?.p.letters[0] || DREAM_LINE)
    this.dream.style.opacity = String(Math.min(1, t / FADE, (DREAM - t) / FADE))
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
