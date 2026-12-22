import { baseContent } from '../content/base.ts'
import type { Content } from '../content/load.ts'
import type { Pack } from '../content/schema.ts'
import { Director } from '../audio/director.ts'
import { Sampler, stick, type PadLike } from '../input/devices.ts'
import { ACTIONS, BIT, type Action } from '../input/frame.ts'
import { Recorder, stateDigest, type Trace } from '../input/trace.ts'
import { applyCommand, type Command, type Result, type Summary } from '../meta/commands.ts'
import { newProfile } from '../meta/profile.ts'
import type { Backend } from '../save/backend.ts'
import { SLOTS, type Payload, type SlotId } from '../save/envelope.ts'
import { Store, type SlotState } from '../save/store.ts'
import { geoFor } from '../sim/kit.ts'
import { step } from '../sim/step.ts'
import type { GameEvent, GameState } from '../sim/types.ts'
import { h, setMedia } from '../ui/dom.ts'
import { Hud, STORY } from '../ui/hud.ts'
import { Nav, type Dir } from '../ui/nav.ts'
import { Screens } from '../ui/screens.ts'
import { keyName, NUM, T } from '../ui/text.ts'
import { View } from '../view/scene.ts'
import { REAPER_ORD } from '../world/route.ts'
import { Clock, TICK } from './clock.ts'
import { Hints } from './hints.ts'
import { volatile, type Platform } from './platform.ts'
import { defaults, MENU, mendSettings, type Settings } from './settings.ts'

export type Phase = 'boot' | 'title' | 'opening' | 'playing' | 'dying' | 'ending' | 'transfer' | 'ledger'
const AUTOSAVE = 1800
/** Events after which play waits for a durable write. */
const DURABLE = new Set(['purchase', 'bell', 'victory', 'refund', 'draft', 'death'])
const TALES: [number, string][] = [
  [0, ''],
  [120, 'The letter holds a single musical rest.'],
  [330, 'For one beat the whole world is allowed to be quiet.'],
  [560, 'In the reflection, every dark window of the village lights up.'],
]

export class App {
  readonly platform: Platform
  readonly version: string
  C: Content
  packs: Pack[] = []
  store!: Store
  slot: SlotId = 1
  slots: Record<SlotId, SlotState | null> = { 1: null, 2: null, 3: null }
  G: GameState = { profile: newProfile(), run: null }
  legacy: string | undefined
  settings: Settings
  phase: Phase = 'boot'
  readonly nav: Nav
  readonly hud: Hud
  readonly screens: Screens
  view!: View
  audio: Director
  readonly sampler: Sampler
  readonly clock = new Clock()
  readonly hints = new Hints()
  summary: Summary | null = null
  /** The finished run, kept only so its last picture stays behind the ledger. */
  private ghost: GameState | null = null
  private veil: HTMLElement
  private tale: HTMLElement
  private wait: HTMLElement
  private skipNote: HTMLElement
  private shown = 0
  private seq = 0
  private seqLen = 0
  private busy = 0
  private readyKey = ''
  private preparing = false
  private waited = 0
  private sinceSave = 0
  private rec: Recorder | null = null
  private recStart: { state: string; rev: string } | null = null
  private menuPad = { up: false, down: false, left: false, right: false }
  private stall = 0
  /** Debug overlay with exact collision shapes. */
  debug = false
  frameMs = 0
  /** Longest frame of live play, in milliseconds, and how often a gap was long enough to pause. */
  worst = 0
  stalls = 0
  private steady = 0
  private padIndex = -1
  private escDown = 0
  private owed = 0
  private swept = 0
  private fresh = false

  constructor(
    platform: Platform,
    version: string,
    dom: { canvas: HTMLCanvasElement; frame: HTMLElement; veil: HTMLElement },
  ) {
    this.platform = platform
    this.version = version
    this.C = baseContent()
    this.settings = defaults(matchMedia('(prefers-reduced-motion: reduce)').matches)
    this.sampler = new Sampler(this.settings.game)
    setMedia(platform.media)
    const live = h('div', { id: 'live', 'aria-live': 'polite' })
    const hud = h('div', { id: 'hud', hidden: true })
    const menu = h('div', { id: 'menu' })
    this.tale = h('div', { class: 'tale', hidden: true })
    this.wait = h('div', { class: 'wait', hidden: true }, T.loading)
    this.skipNote = h('div', { class: 'skip', hidden: true })
    this.veil = dom.veil
    this.hud = new Hud(hud, live)
    dom.frame.append(hud, this.tale, this.wait, this.skipNote, menu, this.hud.notices, live)
    this.hud.glyph = (a) => this.glyph(a)
    this.nav = new Nav(menu)
    this.nav.sound = (k) => this.audio.ui(k)
    this.nav.announce = (t) => this.hud.announce(t)
    this.audio = new Director(platform.media + 'audio/', this.settings)
    this.audio.onCaption = ({ text, x, key }) => {
      if (!this.settings.captions || (key === 'music' && !this.settings.musicCues)) return
      this.hud.caption(text, x)
    }
    this.audio.onError = () => this.hud.toast('Sound is unavailable')
    this.screens = new Screens(this)
    this.hints.onDone = (id) => {
      applyCommand(this.G, { type: 'hint', id }, this.C)
      this.rec?.command({ type: 'hint', id })
    }
    const fit = () => {
      const k = Math.min(innerWidth / 1920, innerHeight / 1080)
      dom.frame.style.transform = `scale(${k})`
      this.view?.resize()
    }
    addEventListener('resize', fit)
    fit()
    this.listen()
  }

  // Startup

  async boot(canvas: HTMLCanvasElement) {
    this.nav.reset(this.screens.boot())
    this.view = new View(canvas, this.C, this.platform.media, this.viewOptions())
    this.view.onLost = (lost) => {
      if (lost) {
        this.pause()
        this.hud.toast('The picture was interrupted')
      } else this.readyKey = ''
    }
    requestAnimationFrame(this.frame)
    let backend: Backend
    try {
      backend = await this.platform.storage()
    } catch {
      return this.nav.reset(this.screens.noStorage())
    }
    await this.useStorage(backend)
  }
  async useStorage(backend: Backend) {
    this.store = new Store(backend, this.C, this.version)
    this.hud.badge(backend.kind === 'none' ? T.volatile : backend.warning)
    const raw = await backend.getMeta('packs').catch(() => null)
    this.packs = await this.screens.readPacks(raw)
    for (const s of SLOTS)
      this.slots[s] = await this.store
        .load(s)
        .catch((e: unknown): SlotState => ({ status: 'damaged', notes: [String(e)], text: '' }))
    const last = Number(await backend.getMeta('slot').catch(() => '1'))
    const recent = SLOTS.filter((s) => this.slots[s]?.status === 'ok').sort((a, b) =>
      this.stampTime(b).localeCompare(this.stampTime(a)),
    )
    const pick = SLOTS.find((s) => s === last && this.slots[s]?.status === 'ok') ?? recent[0] ?? 1
    await this.select(pick)
    await Promise.all([
      this.view.assets.data('art/shared/title.json'),
      this.view.assets.load('art/shared/title-0.webp'),
      this.view.assets.shared(),
    ]).catch(() => {
      this.hud.toast('Some artwork could not be loaded')
    })
    const notes = SLOTS.flatMap((s) => {
      const x = this.slots[s]
      return x && x.status !== 'empty' ? x.notes.map((n) => `Slot ${s}: ${n}`) : []
    })
    this.toTitle()
    if (notes.length) this.nav.push(this.screens.note('About your saves', notes))
    void this.view.assets.bundle(['surface', 'limbo'], ['courier', 'gargoyle'])
  }
  playVolatile() {
    return this.useStorage(volatile())
  }
  private stampTime(s: SlotId) {
    const x = this.slots[s]
    return x?.status === 'ok' ? x.env.savedAtUtc : ''
  }

  // Slots and saving

  async select(slot: SlotId) {
    this.slot = slot
    let x = this.slots[slot]
    this.settings =
      x?.status === 'ok'
        ? mendSettings(x.env.payload.settings)
        : defaults(matchMedia('(prefers-reduced-motion: reduce)').matches)
    const on = this.packs.filter((p) => this.settings.packs.includes(p.id))
    this.useContent(baseContent(on))
    if (x?.status === 'ok' && (x.stranded || on.length)) {
      // The active packs decide whether a suspended descent can continue.
      x = this.slots[slot] = await this.store.load(slot)
    }
    this.G =
      x?.status === 'ok'
        ? { profile: x.env.payload.profile, run: x.stranded ? null : x.env.payload.run }
        : { profile: newProfile(), run: null }
    this.legacy = x?.status === 'ok' ? x.env.payload.legacy : undefined
    this.fresh = x?.status !== 'ok'
    this.apply(this.settings)
    await this.store.backend.setMeta('slot', String(slot)).catch(() => {})
  }
  useContent(C: Content) {
    this.C = C
    this.view.setContent(C)
    this.store.setContent(C)
    this.readyKey = ''
  }
  /** Changes the active packs. In a descent this affects only rooms that do not exist yet. Returns a reason on refusal. */
  async usePacks(ids: string[], settings: Settings): Promise<string> {
    const C = baseContent(this.packs.filter((p) => ids.includes(p.id)))
    if (this.G.run) {
      const r = applyCommand(this.G, { type: 'rescan' }, C)
      if (!r.ok) return r.why
    }
    this.useContent(C)
    if (!this.G.run) return ''
    // Only the pack choice is stored here. Other unsaved changes on the page stay a preview.
    this.settings = { ...settings, packs: ids }
    this.record()
    await this.commit()
    return ''
  }
  /** A descent stored for different content. It is kept, not overwritten silently. */
  get stranded() {
    const x = this.slots[this.slot]
    return x?.status === 'ok' && x.stranded
  }
  payload(): Payload {
    const p: Payload = { profile: this.G.profile, settings: this.settings, run: this.G.run }
    const x = this.slots[this.slot]
    // A stranded run stays in the file until the player abandons it.
    if (!p.run && x?.status === 'ok' && x.stranded) p.run = x.env.payload.run
    if (this.legacy) p.legacy = this.legacy
    return p
  }
  /** Writes now and waits. Play is held for as long as this takes. */
  async commit(): Promise<boolean> {
    this.busy++
    this.sinceSave = 0
    const slot = this.slot
    try {
      await this.store.commit(slot, this.payload())
      await this.touch(slot)
      return true
    } catch (e) {
      this.saveFailed(e)
      return false
    } finally {
      this.busy--
    }
  }
  private async touch(slot: SlotId) {
    const x = this.slots[slot]
    const p = this.payload()
    const st = this.store.stamp(slot)
    this.slots[slot] = {
      status: 'ok', notes: [], stranded: x?.status === 'ok' && x.stranded && !this.G.run,
      env: {
        schema: 2, gameVersion: this.version, contentRevision: this.C.revision, slot, slotGeneration: st?.generation ?? 1, commitNumber: st?.commit ?? 0,
        savedAtUtc: new Date().toISOString(), payload: { ...p }, checksum: '',
      },
    } // prettier-ignore
    this.fresh = false
  }
  private autosave() {
    this.sinceSave = 0
    const slot = this.slot
    this.store.autosave(slot, this.payload()).then(
      () => this.touch(slot),
      (e: unknown) => this.saveFailed(e),
    )
  }
  private saveFailed(e: unknown) {
    if (this.nav.has('saveError')) return
    this.pause()
    this.nav.push(this.screens.saveError(e instanceof Error ? e.message : String(e)))
  }
  async exportPending() {
    const text = await this.store.exportPending(this.slot, this.payload())
    await this.platform.saveText(`vertical-vania-slot-${this.slot}.json`, text)
  }
  /** Returns to the last durable state after an explicit warning. */
  async rollback() {
    this.slots[this.slot] = await this.store.load(this.slot)
    await this.select(this.slot)
    this.toTitle()
  }

  // Settings

  private viewOptions() {
    const s = this.settings
    return { quality: s.quality, calm: s.calm, contrast: s.contrast, shake: s.shake, flash: s.flash }
  }
  /** Puts a settings object into effect without saving it. */
  apply(s: Settings) {
    this.settings = s
    this.sampler.binds = s.game
    this.sampler.glideToggle = s.glideToggle
    this.view?.setOptions(this.viewOptions())
    this.audio.volumes(s)
    this.audio.rate = s.rate
    this.clock.rate = s.rate
    document.body.style.setProperty('--t', String(s.text / 100))
    document.body.classList.toggle('contrast', s.contrast)
    document.body.classList.toggle('calm', s.calm)
    document.body.classList.toggle('big', s.text === 150)
  }
  async keepSettings(s: Settings) {
    this.apply(s)
    if (this.G.run) {
      const c: Command = { type: 'assist', rate: s.rate, assist: s.half, noAim: !s.autoAim }
      applyCommand(this.G, c, this.C)
      this.rec?.command(c)
    }
    if (s.fullscreen !== this.platform.isFull()) await this.platform.fullscreen(s.fullscreen)
    if (this.store) await this.commit()
  }

  // Phases

  toTitle() {
    this.phase = 'title'
    this.G = { ...this.G }
    this.ghost = null
    this.seq = 0
    this.hud.root.hidden = true
    this.hud.clear()
    this.hush()
    this.cover(0, 0.25)
    this.nav.reset(this.screens.title())
    void this.audio.enter('surface')
  }
  private hush() {
    this.tale.hidden = true
    this.skipNote.hidden = true
    this.wait.hidden = true
    this.audio.hush()
  }
  /** Starts a new descent, writing it before the first tick. */
  async begin(o: { mode: 'campaign' | 'quantum'; start: number; seed?: number }) {
    const seed = o.seed ?? crypto.getRandomValues(new Uint32Array(1))[0]!
    const id = `${seed.toString(36)}-${Date.now().toString(36)}`
    const s = this.settings
    const x = this.slots[this.slot]
    if (x?.status === 'ok') x.stranded = false
    const r = applyCommand(
      this.G,
      {
        type: 'begin',
        abandon: true,
        id,
        seed,
        mode: o.mode,
        start: o.start,
        rate: s.rate,
        assist: s.half,
        noAim: !s.autoAim,
      },
      this.C,
    )
    if (!r.ok) return this.hud.toast(r.why)
    this.summary = null
    this.ghost = null
    this.record()
    this.hints.reset()
    if (!(await this.commit())) return
    this.nav.reset()
    this.readyKey = ''
    if (o.mode === 'campaign' && o.start === 0) this.opening()
    else this.play()
  }
  private opening() {
    this.phase = 'opening'
    this.seq = 0
    this.seqLen = 300
    this.hud.root.hidden = true
    this.cover(0, 0.3)
    void this.view.assets.data('art/shared/opening.json').then(() => this.view.assets.load('art/shared/opening-0.webp'))
    void this.view.prepare(this.G)
    void this.audio.story('seal')
    this.setTale('To the keeper below')
  }
  private setTale(text: string) {
    this.tale.hidden = !text
    if (this.tale.textContent !== text) {
      this.tale.textContent = text
      if (text) this.hud.announce(text)
    }
  }
  /** Enters or returns to live play. */
  private play(paused = false) {
    this.hush()
    this.phase = 'playing'
    this.hud.root.hidden = false
    this.hud.clear()
    this.sampler.flush()
    this.clock.reset()
    this.view.fx.clear()
    this.cover(0, 0.5)
    this.audio.place(this.G, this.C)
    const R = this.G.run!
    if (paused) this.nav.reset(this.screens.pause())
    else {
      this.nav.reset()
      this.greet(true)
    }
    void this.view.prepare(this.G)
    if (R.over === 'dead') this.phase = 'dying'
    if (R.over === 'won') this.finale()
  }
  resume() {
    const R = this.G.run
    if (!R) return
    this.record()
    this.readyKey = ''
    this.play(!R.over)
  }
  private record() {
    this.sampler.flush(true)
    this.rec = new Recorder()
    this.recStart = { state: JSON.stringify(this.G), rev: this.C.revision }
  }
  /** Exact input recording since this descent was started or resumed. */
  trace(): Trace | null {
    if (!this.rec || !this.recStart || !this.G.run) return null
    const g = JSON.parse(this.recStart.state) as GameState
    return {
      v: 1, rev: this.recStart.rev, seed: g.run!.seed, mode: g.run!.mode, start: g.run!.startOrd, items: this.rec.items, ticks: this.rec.ticks,
      digest: stateDigest(this.G), state: g,
    } // prettier-ignore
  }
  pause() {
    if (this.phase !== 'playing' || this.nav.open) return
    this.sampler.flush()
    this.nav.push(this.screens.pause())
  }
  /** Called by the pause menu and by shortcut pages when they close. */
  unpause() {
    this.nav.reset()
    this.sampler.flush()
    this.clock.reset()
  }
  async suspend() {
    if (!(await this.commit())) return
    this.toTitle()
  }
  async quit() {
    if (this.G.run && this.phase !== 'title') await this.commit()
    await this.store?.idle()
    await this.platform.quit()
  }

  /** Applies one menu command, writes it, and only then reports success. */
  async act(cmd: Command, say = ''): Promise<Result> {
    const r = applyCommand(this.G, cmd, this.C)
    if (!r.ok) {
      this.hud.toast(r.why)
      return r
    }
    this.rec?.command(cmd)
    if (r.events.length) this.react(r.events)
    const ok = await this.commit()
    if (ok && say) this.hud.toast(say)
    return r
  }
  async retire() {
    this.ghost = JSON.parse(JSON.stringify(this.G)) as GameState
    const r = await this.act({ type: 'retire' })
    if (r.ok && r.summary) this.ledger(r.summary)
  }
  async retryPhase() {
    const r = await this.act({ type: 'phase' })
    if (!r.ok) return
    this.readyKey = ''
    this.play(false)
  }
  async endRun() {
    this.ghost = JSON.parse(JSON.stringify(this.G)) as GameState
    const r = await this.act({ type: 'settle' })
    if (r.ok && r.summary) this.ledger(r.summary)
  }
  private ledger(s: Summary) {
    this.summary = s
    this.phase = 'ledger'
    this.rec = null
    this.hush()
    this.hud.root.hidden = true
    this.cover(0.55, 0.3)
    this.audio.leave(1.2)
    this.nav.reset(this.screens.summary(s))
  }
  private finale() {
    this.phase = 'ending'
    this.nav.reset()
    this.hud.root.hidden = true
    this.seq = 0
    this.seqLen = 840
    this.cover(0, 0.5)
    this.audio.leave(0.03)
    void this.view.assets.data('art/shared/ending.json').then(() => this.view.assets.load('art/shared/ending-0.webp'))
    void this.audio.story('homecoming')
  }
  /** Leaves the finished campaign for the first Quantum floor. */
  async enterSeed() {
    const r = await this.act({ type: 'descend' })
    if (!r.ok) return
    this.nav.reset()
    this.phase = 'transfer'
    this.seq = 0
    this.seqLen = 144
    this.readyKey = ''
    this.cover(0, 0.1)
    void this.view.assets
      .data('art/shared/transfer.json')
      .then(() => this.view.assets.load('art/shared/transfer-0.webp'))
    void this.view.prepare(this.G)
    void this.audio.story('seed')
  }
  async finish() {
    const r = await this.act({ type: 'finish' })
    if (r.ok) this.toTitle()
  }
  credits(back: () => void) {
    this.audio.leave(0.4)
    void this.audio.story('credits')
    this.nav.push(
      this.screens.credits(() => {
        this.audio.hush()
        this.nav.pop('credits')
        back()
      }),
    )
  }
  /** Plays the line that links two circles while the next one loads. */
  async descend() {
    const w = geoFor(this.C, this.G.run!, this.G.run!.ord)!.room.world
    this.cover(1, 0.3)
    this.busy++
    this.setTale(STORY[w]?.transition ?? '')
    await sleep(this.settings.calm ? 200 : 320)
    this.busy--
    const r = await this.act({ type: 'exit' })
    if (!r.ok) {
      this.setTale('')
      this.cover(0, 0.2)
      return
    }
    this.busy++
    await Promise.all([this.view.prepare(this.G), sleep(1500)])
    this.busy--
    this.setTale('')
    this.cover(0, 0.45)
  }

  private cover(a: number, seconds: number) {
    this.veil.style.transition = `opacity ${seconds}s`
    this.veil.style.opacity = String(a)
  }
  private dip() {
    this.veil.style.transition = 'none'
    this.veil.style.opacity = '1'
    void this.veil.offsetWidth
    this.cover(0, 0.3)
  }
  private greet(force = false) {
    const R = this.G.run!
    const g = geoFor(this.C, R, R.ord)!
    const w = this.C.worlds[g.room.world]!
    if (!force && this.greeted === `${R.id}${w.id}${R.mode === 'quantum' ? Math.floor(R.ord / 6) : ''}`) return
    this.greeted = `${R.id}${w.id}${R.mode === 'quantum' ? Math.floor(R.ord / 6) : ''}`
    if (g.room.role !== 'sanctuary') this.hud.arrive(w.name, w.title, STORY[w.id]?.arrival ?? '')
  }
  private greeted = ''

  // Events

  private react(events: readonly GameEvent[]) {
    this.view.react(events, this.G)
    this.audio.react(events, this.G, this.C)
    for (const e of events) {
      switch (e.kind) {
        case 'shard':
          this.hud.shards(e.n)
          break
        case 'room': {
          this.readyKey = ''
          const g = this.C.rooms[e.id]!
          if (g.role === 'boss' || g.role === 'sanctuary' || this.G.run?.mode === 'quantum') this.dip()
          this.greet()
          void this.view.prepare(this.G)
          break
        }
        case 'unlock':
          if (e.id.startsWith('relic'))
            this.hud.toast(
              `Relic found: ${this.C.catalog.relics.find((r) => r.id === Number(e.id.slice(5)))?.name ?? ''}`,
              3200,
            )
          else if (e.id.startsWith('tether.'))
            this.hud.toast(`Tether set: ${this.C.worlds[e.id.slice(7)]?.name ?? ''}`, 2600)
          break
        case 'journal':
          this.hud.toast('A memory joins the journal', 3000)
          break
        case 'refund':
          this.hud.toast(`Echo recovered: ${NUM(e.n)} shards`, 3000)
          break
        case 'victory':
          this.hud.toast(`${this.C.bosses[e.id]?.name ?? 'Guardian'} defeated`, 3000)
          break
        case 'intro':
          this.hud.announce(`${this.C.bosses[e.id]?.name ?? 'A guardian'} blocks the way`)
          break
        case 'break':
          if (e.id === 'crack') this.hud.toast('The door gives way')
          break
        case 'notice':
          if (e.id === 'sanctuary') this.hud.toast('Health restored')
          break
        default:
      }
    }
  }
  /** Opens the page the simulation is waiting for. */
  private ask() {
    const R = this.G.run!
    const s = this.screens
    switch (R.ask) {
      case 'bell': {
        const i = Number(R.askAt.split(':')[1])
        if (R.banked.includes(`${R.mode}:${R.ord}:${i}`)) this.nav.push(s.map(() => this.closeAsk()))
        else this.nav.push(s.bell())
        break
      }
      case 'broker':
        this.nav.push(s.broker())
        break
      case 'forge':
        this.nav.push(s.forge())
        break
      case 'altar':
        this.nav.push(s.altar())
        break
      case 'reaperGate':
        this.nav.push(s.gate())
        break
      case 'draft':
        this.nav.push(s.draft())
        break
      case 'reaper':
        this.nav.push(s.boon())
        break
      case 'exit':
        void this.descend()
        break
      default:
        void this.act({ type: 'close' })
    }
  }
  closeAsk = () => {
    const R = this.G.run
    if (R?.ask && R.ask !== 'draft' && R.ask !== 'reaper') {
      applyCommand(this.G, { type: 'close' }, this.C)
      this.rec?.command({ type: 'close' })
    }
    this.unpause()
  }

  // The loop

  private frame = (now: number) => {
    requestAnimationFrame(this.frame)
    const cap = this.settings.fps
    if (cap && now - this.shown < 1000 / cap - 2) return
    const dt = Math.min(0.1, Math.max(0, (now - this.shown) / 1000))
    this.shown = now
    const t0 = performance.now()
    try {
      this.pollPad(now)
      this.nav.tick(now)
      this.hud.age(now)
      this.run(now, dt)
    } catch (e) {
      this.crash(e)
    }
    this.frameMs = this.frameMs * 0.95 + (performance.now() - t0) * 0.05
    this.govern(dt)
  }
  private crashed = false
  private crash(e: unknown) {
    console.error(e)
    if (this.crashed) return
    this.crashed = true
    this.nav.reset(this.screens.fault(e instanceof Error ? e.message : String(e)))
  }
  private run(now: number, dt: number) {
    const G = this.ghost ?? this.G
    switch (this.phase) {
      case 'boot':
        return
      case 'title':
        this.view.painting('title', (now / TICK) % 960, dt)
        return
      case 'opening':
      case 'transfer':
      case 'ending':
        return this.sequence(dt)
      case 'dying':
        this.stall += dt
        if (G.run && this.view.ready(G)) this.view.render(G, 1, dt, true)
        if (this.stall > 0.5) this.cover(0.85, 0.4)
        if (this.stall > 0.95 && !this.busy) {
          this.stall = -1e9
          this.hud.root.hidden = true
          if (this.G.run?.check) this.nav.reset(this.screens.phaseChoice())
          else void this.endRun()
        }
        return
      case 'ledger':
        if (G.run && this.view.ready(G)) this.view.render(G, 1, dt, false)
        return
      case 'playing':
        this.live(now, dt)
    }
  }
  private sequence(dt: number) {
    this.seq += dt * 120
    const name = this.phase
    this.view.painting(
      name === 'opening' ? 'opening' : name === 'transfer' ? 'transfer' : 'ending',
      Math.min(this.seq, this.seqLen - 1),
      dt,
    )
    if (name === 'ending') {
      let text = ''
      for (const [at, s] of TALES) if (this.seq >= at) text = s
      this.setTale(this.seq < this.seqLen ? text : '')
    } else if (name === 'opening' && this.seq > 240) this.setTale('')
    const can = this.canSkip()
    if (this.skipNote.hidden === can) {
      this.skipNote.hidden = !can
      if (can) this.skipNote.replaceChildren(this.menuGlyph('confirm'), ' Skip')
    }
    if (this.seq >= this.seqLen) this.endSequence()
  }
  private canSkip() {
    if (this.phase === 'opening') return this.seq > 36
    // The first ending keeps its silent beat before it can be skipped.
    if (this.phase === 'ending') return this.seq > (this.G.profile.clears > 1 ? 1 : 240)
    return false
  }
  private endSequence() {
    if (this.phase === 'ending') {
      if (this.nav.open) return
      this.setTale('')
      this.skipNote.hidden = true
      this.nav.reset(this.screens.victory())
    } else if (this.view.ready(this.G)) this.play()
    else {
      this.wait.hidden = false
      if (!this.preparing) void this.prepare()
    }
  }
  skip() {
    if (!this.canSkip()) return
    this.seq = Math.max(this.seq, this.seqLen)
  }

  /** True when the artwork for the current rooms is on the graphics card. */
  private get here() {
    const R = this.G.run!
    const key = `${R.id}/${R.ord}/${R.weapon}/${this.settings.quality}`
    if (key === this.readyKey) return true
    if (!this.view.ready(this.G)) return false
    this.readyKey = key
    return true
  }
  private async prepare() {
    this.preparing = true
    const ok = await this.view.prepare(this.G)
    this.preparing = false
    if (!ok && !this.nav.has('artError')) this.nav.push(this.screens.artError(this.view.assets.failed))
  }
  private live(now: number, dt: number) {
    const R = this.G.run
    if (!R) return
    if (!this.here) {
      this.clock.skip(now)
      this.view.upload(2)
      this.waited += dt
      this.wait.hidden = this.waited < 0.2
      if (!this.preparing && !this.view.assets.failed) void this.prepare()
      if (this.view.assets.failed && !this.nav.has('artError'))
        this.nav.push(this.screens.artError(this.view.assets.failed))
      return
    }
    if (this.waited) {
      this.waited = 0
      this.wait.hidden = true
    }
    const active = !this.nav.open && !this.busy && !R.over
    let alpha = 1
    if (!active || document.hidden) {
      this.clock.skip(now)
      this.steady = 0
    } else {
      if (R.ask) return this.ask()
      if (this.owed) {
        const owed = this.owed
        this.owed = 0
        return this.system(owed)
      }
      const n = this.clock.advance(now)
      if (n < 0) {
        this.stalls++
        this.pause()
      } else if (this.steady++ > 30) this.worst = Math.max(this.worst, dt * 1000)
      for (let i = 0; i < n; i++) if (!this.tick()) break
      alpha = this.clock.alpha
    }
    if (this.phase !== 'playing' || !this.G.run) return
    this.view.hitboxes = this.debug
    this.view.render(this.G, this.nav.open || R.freeze || R.hold ? 1 : alpha, dt, active)
    this.hud.hint = this.nav.open ? '' : this.hints.text
    this.hud.update(this.G, this.C, dt, this.sampler.device)
    this.hud.diag(this.debug ? this.diagnostics() : '')
    if (now - this.swept > 2000) {
      this.swept = now
      this.view.tidy(this.G)
    }
  }
  /** One simulation step. Returns false when play must wait. */
  private tick(): boolean {
    const G = this.G
    const R = G.run!
    const f = this.sampler.sample(R.tick + 1, R.p.sup === null)
    this.rec?.add(f.held, f.x, f.y)
    const ev = step(G, f, this.C)
    this.audio.tick(G, this.C)
    if (ev.length) this.react(ev)
    this.hints.update(G, this.C, ev)
    if (++this.sinceSave >= AUTOSAVE) this.autosave()
    if (R.over === 'dead') {
      this.phase = 'dying'
      this.stall = 0
      this.audio.leave(0.5)
      void this.commit()
      return false
    }
    if (R.over === 'won') {
      void this.commit().then((ok) => ok && this.finale())
      return false
    }
    if (
      ev.some(
        (e) =>
          DURABLE.has(e.kind) ||
          (e.kind === 'break' && e.id === 'cache') ||
          e.kind === 'journal' ||
          (e.kind === 'room' && this.closed(e.id)),
      )
    ) {
      void this.commit()
      return false
    }
    if (ev.some((e) => e.kind === 'room')) this.autosave()
    return !R.ask
  }
  /** Rooms whose entry shuts the way back are written before play goes on. */
  private closed(id: string) {
    const r = this.C.rooms[id]?.role
    return r === 'boss' || r === 'sanctuary' || this.G.run?.ord === REAPER_ORD || this.G.run?.mode === 'quantum'
  }
  /**
   * Three seconds above 22 ms lower the render scale one step, ten good seconds restore it. A 60 Hz display never reports
   * less than 16.7 ms, so a steady display rate counts as good. A step that fails again soon is not retried for a while.
   */
  private govern(dt: number) {
    if (this.phase !== 'playing' || this.nav.open || document.hidden || this.settings.fps) return
    this.avg += (dt * 1000 - this.avg) * Math.min(1, dt * 2)
    this.poor = this.avg > 22 ? this.poor + dt : 0
    this.good = this.avg < 17.5 ? this.good + dt : 0
    this.settled += dt
    if (this.poor > 3 && this.level > 0) {
      if (this.settled < 30) this.patience = Math.min(120, this.patience * 2)
      this.level--
    } else if (this.good > this.patience && this.level < 2) this.level++
    else return
    this.poor = this.good = this.settled = 0
    this.view.setScale([0.7, 0.85, 1][this.level]!)
  }
  private avg = 16.7
  private poor = 0
  private good = 0
  private settled = 0
  private patience = 10
  private level = 2
  diagnostics(): string {
    const R = this.G.run
    if (!R) return ''
    const s = this.view.stats
    const g = geoFor(this.C, R, R.ord)!
    return [
      `v${this.version}  content ${this.C.revision.slice(0, 12)}`,
      `seed ${R.seed}  tick ${R.tick}  act ${R.act}`,
      `room ${R.ord} ${g.room.id}  lock ${R.rooms[R.ord]?.lock}`,
      `pos ${R.p.x.toFixed(2)}, ${(R.p.y - R.base).toFixed(2)}  vel ${R.p.vx.toFixed(1)}, ${R.p.vy.toFixed(1)}`,
      `support ${R.p.sup ?? 'none'}  gravity ${R.p.g}`,
      `foes ${R.foes.length}  shots ${R.shots.length}  boss ${R.boss ? `${R.boss.mode} ${R.boss.key}` : 'none'}`,
      `cpu ${this.frameMs.toFixed(2)} ms  worst frame ${this.worst.toFixed(0)} ms  stalls ${this.stalls}  scale ${this.view.renderScale}`,
      `quads ${s.quads}  batches ${s.draws}  art ${(s.bytes / 1048576).toFixed(0)} MiB in ${s.textures}`,
      `packs ${this.settings.packs.join(', ') || 'none'}`,
      `save ${this.store.stamp(this.slot)?.commit ?? 0}${this.busy ? ' writing' : ''}`,
    ].join('\n')
  }

  // Input

  glyph(a: Action): HTMLElement {
    const b = this.settings.game[a]
    const code = this.sampler.device === 'pad' ? b[2] : b[0] || b[1]
    return h('kbd', { class: 'key' }, keyName(code))
  }
  menuGlyph(a: (typeof MENU)[number]): HTMLElement {
    const b = this.settings.menu[a]
    return h('kbd', { class: 'key' }, keyName(this.sampler.device === 'pad' ? b[2] : b[0] || b[1]))
  }
  private dirOf(code: string): Dir | null {
    const fixed: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }
    if (fixed[code]) return fixed[code]
    for (const d of ['up', 'down', 'left', 'right'] as const)
      if (this.settings.game[d].slice(0, 2).includes(code)) return d
    return null
  }
  private menuAction(code: string, slots: number[]) {
    return MENU.find((m) => slots.some((s) => this.settings.menu[m][s] === code))
  }
  private listen() {
    addEventListener('keydown', (e) => {
      void this.audio.start()
      if (e.code === 'F11') {
        e.preventDefault()
        void this.platform.fullscreen(!this.platform.isFull())
        return
      }
      if (e.code === 'F3') {
        e.preventDefault()
        this.debug = !this.debug
        if (!this.debug) this.hud.diag('')
        return
      }
      const typing = (e.target as HTMLElement).tagName === 'INPUT'
      if (typing && !['Escape', 'Enter', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) return
      if (e.ctrlKey && !['ControlLeft', 'ControlRight'].includes(e.code)) return
      if (e.code !== 'F5' && e.code !== 'F12') e.preventDefault()
      if (e.repeat) return
      if (e.code === 'Escape') this.escDown = performance.now()
      this.sampler.device = 'key'
      if (this.nav.open) {
        this.sampler.keyDown(e.code)
        this.menuPress(e.code, false)
        return
      }
      if (this.phase === 'opening' || this.phase === 'ending') {
        this.sampler.keyDown(e.code)
        if (this.menuAction(e.code, [0, 1])) this.skip()
        return
      }
      this.system(this.sampler.keyDown(e.code))
    })
    addEventListener('keyup', (e) => {
      this.sampler.keyUp(e.code)
      const d = this.dirOf(e.code)
      if (d) this.nav.release(d)
      if (e.code === 'Escape') this.escDown = 0
    })
    addEventListener('pointerdown', () => void this.audio.start())
    addEventListener('click', () => {
      if (this.phase === 'opening' || this.phase === 'ending') this.skip()
    })
    const away = () => {
      this.sampler.clear()
      this.pause()
      this.audio.pause()
    }
    addEventListener('blur', away)
    addEventListener('focus', () => this.audio.resume())
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        away()
        if (this.G.run && this.phase === 'playing' && this.store) this.autosave()
      } else this.audio.resume()
    })
    addEventListener('gamepaddisconnected', (e) => {
      if (e.gamepad.index === this.padIndex) {
        this.padIndex = -1
        this.sampler.pad(null)
        this.sampler.clear()
        this.pause()
        this.hud.toast('Controller disconnected')
      }
    })
    addEventListener('contextmenu', (e) => e.preventDefault())
    this.platform.onClose(async () => {
      if (this.G.run && this.phase === 'playing') await this.commit()
      await this.store?.idle()
    })
  }
  /** Interface actions pressed during play. */
  private system(mask: number) {
    if (this.phase !== 'playing' || this.G.run?.over || this.G.run?.ask) return
    // A press during a short save is kept and answered as soon as play would go on.
    if (this.busy) {
      this.owed |= mask & (BIT.pause | BIT.map | BIT.loadout)
      return
    }
    if (mask & BIT.pause) this.pause()
    else if (mask & BIT.map) this.nav.push(this.screens.map(() => this.unpause()))
    else if (mask & BIT.loadout) this.nav.push(this.screens.loadout(() => this.unpause()))
    else return
    this.sampler.flush()
  }
  private menuPress(code: string, pad: boolean) {
    const top = this.nav.top
    if (top?.raw?.(code, pad)) return
    const now = performance.now()
    const d = pad
      ? ({ DUp: 'up', DDown: 'down', DLeft: 'left', DRight: 'right' } as Record<string, Dir>)[code]
      : this.dirOf(code)
    const m = this.menuAction(code, pad ? [2] : [0, 1])
    if (m === 'confirm') this.nav.accept()
    else if (m === 'back') this.nav.back()
    else if (m) this.nav.tab(m === 'prev' ? -1 : 1)
    else if (d) this.nav.press(d, now)
    else if (code === 'Tab') this.nav.move('down')
  }
  /** Escape held for two seconds in the settings brings the menu controls back. */
  private rescue(now: number) {
    if (this.escDown && now - this.escDown > 2000) {
      this.escDown = 0
      this.settings.menu = defaults().menu
      this.hud.toast('Menu controls restored')
      this.nav.refresh()
    }
  }
  private pollPad(now: number) {
    this.rescue(now)
    const pads = navigator.getGamepads?.() ?? []
    let p: Gamepad | null = this.padIndex >= 0 ? (pads[this.padIndex] ?? null) : null
    if (!p)
      for (const q of pads)
        if (q?.connected && (q.buttons.some((b) => b.pressed) || Math.hypot(q.axes[0] ?? 0, q.axes[1] ?? 0) > 0.5)) {
          p = q
          this.padIndex = q.index
          break
        }
    const was = this.sampler.device
    const down = this.sampler.pad(p as PadLike | null)
    if (was !== this.sampler.device && this.nav.open) this.nav.changed()
    if (this.nav.open) {
      for (const c of down) this.menuPress(c, true)
      const [x, y] = p ? stick(p.axes[0] ?? 0, -(p.axes[1] ?? 0)) : [0, 0]
      const on = { up: y > 0.55, down: y < -0.55, left: x < -0.55, right: x > 0.55 }
      for (const d of ['up', 'down', 'left', 'right'] as const) {
        if (on[d] && !this.menuPad[d]) this.nav.press(d, now)
        else if (!on[d] && this.menuPad[d]) this.nav.release(d)
      }
      this.menuPad = on
      const b = p?.buttons
      for (const [i, d] of [[12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']] as const) if (b && !b[i]?.pressed && !on[d] && !this.sampler.holds(d)) this.nav.release(d) // prettier-ignore
      return
    }
    this.menuPad = { up: false, down: false, left: false, right: false }
    if (!down.length) return
    if (this.phase === 'opening' || this.phase === 'ending') {
      if (down.some((c) => this.menuAction(c, [2]))) this.skip()
      return
    }
    let mask = 0
    for (const a of ACTIONS) if (down.includes(this.settings.game[a][2])) mask |= BIT[a]
    this.system(mask)
  }
  get isFresh() {
    return this.fresh
  }
}
const sleep = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms))
