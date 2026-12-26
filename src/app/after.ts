import { assisted, WANTED, type Settings } from './settings.ts'
import type { App } from './app.ts'
import { idle, type InputFrame } from '../input/frame.ts'
import { openTrace, Player, type Trace } from '../input/trace.ts'
import type { Content } from '../content/load.ts'
import { OPEN_MODES } from '../living/state.ts'
import { applyCommand } from '../meta/commands.ts'
import { step } from '../sim/step.ts'
import { Guide } from './guide.ts'
import { context } from '../sim/kit.ts'
import type { Geo } from '../world/geo.ts'
import type { GameEvent, GameState } from '../sim/types.ts'
import type { AfCommand } from '../afterfall/commands.ts'
import { forecast } from '../afterfall/events.ts'
import { floorDoor } from '../afterfall/floors.ts'
import { cast } from '../afterfall/release.ts'
import { isMode } from '../unbound/list.ts'
import { type Card, cardOf, HALLS, newPupil } from '../abyss/road/pupil.ts'
import { type Lesson, letterOfTheDay, newUnbound, practiceDrill, reportUnbound } from '../unbound/modes.ts'
import { claimDaily, modeLock, newAttempt, reportBack, STYLE_GOAL } from '../afterfall/modes.ts'
import { annexOf } from '../afterfall/pocket.ts'
import { BRANCH, MODE, WORLD } from '../afterfall/state.ts'
import type { Challenge } from '../afterfall/types.ts'
import { BRANCHES, FACILITY, LAWS, NEWS, TALE, TROPHIES } from '../afterfall/words.ts'
import { direction, setLocale } from '../ui/locale.ts'
import { AfterScreens } from '../ui/after.ts'
import { Cinema } from '../view/cinema.ts'

export interface Outcome {
  mode: string
  over: Challenge['over']
  title: string
  ticks: number
  wall: number
  hits: number
  split: number[]
  score: number[]
  seed: number
  day: string
  official: boolean
  assisted: boolean
  best: boolean
  loop: number
  marathon: boolean
}
interface Scene {
  seq: string[]
  age: number
  lines: [number, string][]
  hole: boolean
  hushed?: boolean
  held: number
  ready: boolean
  done: () => void
  /** Stable name under which this scene is remembered. */
  key: string
}
interface Racer { C: Content; G: GameState; tape: Player } // prettier-ignore
/** One blow in the damage list of practice. */
export interface Blow { act: number; move: string; n: number } // prettier-ignore
const BLOWS = 60
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T
const SKIP = 0.6

/** Everything the application adds for the expansion: attempts, practice, visits, story scenes and local records. */
export class After {
  private readonly app: App
  readonly cinema: Cinema
  private pages: AfterScreens | null = null
  private scene: Scene | null = null
  /** Conversation on screen, drawn into its page. */
  talking: { id: string; mood: 'neutral' | 'doubt' | 'relief'; mine: boolean; at: number } | null = null
  outcome: Outcome | null = null
  /** The state that practice returns to. Null means the title screen. */
  private home: { where: string; apart: GameState | null } | null = null
  /** Continuous time of the present attempt, including pauses. */
  private wall = { id: '', ms: 0, marks: 0 }
  private racer: Racer | null = null
  /** Practice inputs that are being played back. They take the place of the controls until they end. */
  private tape: Player | null = null
  /** The latest blows in practice, oldest first. */
  blows: Blow[] = []
  private keyHeld = ''
  private spoken = 'en'
  /** Photo camera, or null during play. */
  camera: { zoom: number; x: number; y: number; vignette: number } | null = null

  constructor(app: App) {
    this.app = app
    this.cinema = new Cinema(app.platform.media)
  }
  get on() {
    return !!this.app.full
  }
  get ui(): AfterScreens {
    return (this.pages ??= new AfterScreens(this.app))
  }
  private get keep() {
    return this.app.G.af!
  }

  async start() {
    if (!this.on) return
    const frame = document.querySelector('#frame')
    ;(frame?.parentNode ?? document.body).insertBefore(this.cinema.el, frame)
    await Promise.all([this.cinema.start(), this.app.view.after?.start(), this.app.audio.extend(this.app.platform.media)]).catch(
      () => this.app.hud.toast('Part of the expansion could not be loaded'),
    )
    const raw = await this.app.store.backend.getMeta(`wall.${this.app.slot}`).catch(() => null)
    try {
      if (raw) this.wall = JSON.parse(raw) as typeof this.wall
    } catch {
      // The continuous clock is only a display. A damaged one starts again.
    }
  } // prettier-ignore

  apply(s: Settings) {
    const b = document.body
    b.style.setProperty('--hud', String(s.hud / 100))
    b.style.setProperty('--cap', String(s.capSize / 100))
    b.classList.toggle('box', s.capBox)
    // Three corners at full size only fit beside the guardian bar up to this point.
    b.classList.toggle('large', s.hud > 115)
    b.classList.toggle('timed', s.timer)
    setLocale(s.locale)
    b.dir = direction()
    if (this.spoken !== s.locale) this.app.hud?.relabel()
    this.spoken = s.locale
  }
  rules(s: Settings): AfCommand {
    return { type: 'af', do: 'rules', dmg: s.dmg, guard: s.guard, ledge: s.ledge }
  }
  /** Called whenever the title opens. */
  quiet() {
    this.scene = null
    this.talking = null
    this.racer = null
    this.home = null
    this.camera = null
    this.cinema.show(false)
    this.cinema.release()
  }

  // Attempts

  /** Saved challenge attempts that can go on. */
  get open(): string[] {
    return Object.keys(this.app.sides).filter((m) => this.app.sides[m]!.run)
  }
  async startMode(mode: string, o: { seed?: number; marathon?: boolean; weapon?: string; boss?: number; again?: boolean } = {}) {
    const { app } = this
    if (app.where === 'drill') return
    app.payload()
    const main = app.main
    const own = isMode(mode)
    const why = own ? '' : modeLock(main, mode)
    if (own && !app.unbound) return
    if (why) return app.hud.toast(why)
    if (main.run?.ask) applyCommand(main, { type: 'close' }, app.C)
    const s = app.settings
    const seed = o.seed ?? crypto.getRandomValues(new Uint32Array(1))[0]!
    const id = `${mode}-${seed.toString(36)}-${Date.now().toString(36)}`
    const day = new Date().toISOString().slice(0, 10)
    const k = main.af!
    const official = mode === 'daily' && !k.daily.some((d) => d.day === day)
    const C = own ? app.unbound! : app.rules(mode)
    // A second story copy is continued, so it must hold the present ledger before the new descent reads it.
    if (app.sides[mode]) this.join(app.sides[mode], mode)
    const setup = { mode, id, seed, day, official, marathon: !!o.marathon, rate: s.rate, assist: assisted(s), noAim: !s.autoAim, ...(o.weapon ? { weapon: o.weapon } : {}) } // prettier-ignore
    const more = { ...(o.boss === undefined ? {} : { boss: o.boss }), again: !!o.again }
    const g = mode === 'post' ? letterOfTheDay(C, setup) : own ? newUnbound(C, main, { ...setup, ...more }) : newAttempt(C, main, setup, app.sides[mode])
    if (typeof g === 'string') return app.hud.toast(g)
    // The day is used up before the first controllable tick.
    if (official) claimDaily(k, day, g.run!.af!.ch!.picked)
    app.apart = null
    app.where = mode
    app.sides[mode] = g
    this.join(g, mode)
    applyCommand(g, this.rules(s), C)
    this.wall = { id, ms: 0, marks: 0 }
    await this.enter(mode)
  }
  /** One ledger of the living world per profile. An attempt that may use it never keeps an older copy. */
  private join(g: GameState, mode: string) {
    const lw = this.app.main.af?.lw
    if (lw && g.af && OPEN_MODES.includes(mode)) g.af.lw = lw
    const ub = this.app.main.af?.ub
    if (ub && g.af && this.app.shared(mode)) g.af.ub = ub
  }
  async resumeMode(mode: string) {
    const { app } = this
    if (!app.sides[mode]?.run) return
    app.payload()
    this.join(app.sides[mode], mode)
    app.apart = null
    app.where = mode
    await this.enter(mode, true)
  }
  private async enter(mode: string, again = false) {
    const { app } = this
    app.ghost = null
    app.summary = null
    this.outcome = null
    app.record()
    app.hints.reset()
    if (!(await app.commit())) return
    app.nav.reset()
    app.redraw()
    this.racer = null
    if (!again && app.settings.ghost) await this.race(mode)
    app.play(again && !app.G.run!.over)
  }
  /** Leaves an attempt for later. Hardcore can be put down once. */
  async suspend(): Promise<void> {
    const { app } = this
    if (app.where === 'drill') return this.leaveDrill()
    const ch = app.G.run?.af?.ch
    if (ch?.mode === 'hardcore') {
      if (ch.suspends < 1) return app.hud.toast('This descent was already put down once. Finish it or end it.')
      ch.suspends--
    }
    this.wall.marks++
    await this.keepWall()
    if (!(await app.commit())) return
    app.toTitle()
  }
  private keepWall() {
    return this.app.store.backend.setMeta(`wall.${this.app.slot}`, JSON.stringify(this.wall)).catch(() => {})
  }
  /** Ends the present attempt by choice. */
  async leave() {
    const { app } = this
    if (app.where === 'drill') return this.leaveDrill()
    if (app.where === 'visit') {
      app.payload()
      await app.commit()
      return app.toTitle()
    }
    const ch = app.G.run?.af?.ch
    if (ch && !ch.over) ch.over = 'left'
    await this.end()
  }
  /** Reports an attempt that is over, stores the result and shows it. */
  async end() {
    const { app } = this
    if (app.where === 'drill') return this.leaveDrill()
    if (app.where === 'visit') return this.startVisit()
    const mode = app.where
    const G = app.G
    const R = G.run!
    const a = R.af!
    const ch = a.ch!
    // An Expedition is about the letters. Nadir alone does not complete it.
    if (!ch.over) ch.over = R.over !== 'won' ? 'lost' : ch.mode === 'expedition' && G.af!.p.letters.length < 9 ? 'left' : 'won'
    const key = mode === 'rush' && ch.marathon ? 'rush.marathon' : mode === 'forge' || mode === 'flawless' ? `${mode}.${ch.rules[0]}` : mode
    const slot = ch.assisted || a.rules.assisted ? `${key}.assisted` : key
    const k = app.main.af!
    const old = copy(k.best[slot] ?? null)
    const own = isMode(mode)
    if (own) reportUnbound(app.main, G)
    else reportBack(app.main, G)
    const now = k.best[slot]
    const best = !!now && (now.score !== old?.score || now.ticks !== old?.ticks) && now.ticks + now.score > 0
    if (best) k.splits[slot] = ch.split.slice()
    this.outcome = {
      mode, over: ch.mode === 'style' && ch.score.every((v) => v >= STYLE_GOAL) ? 'won' : ch.over, title: MODE[mode]!.title, ticks: R.act, wall: this.wall.ms, hits: ch.hits, split: ch.split.slice(), score: ch.score.slice(),
      seed: ch.picked, day: ch.day, official: ch.official, assisted: slot !== key, best, loop: a.tally.loop, marathon: ch.marathon,
    } // prettier-ignore
    if (best && !this.outcome.assisted) await this.keepGhost(key)
    app.ghost = copy(G)
    if (mode === 'plus') {
      // The second story copy keeps its own profile and Echo between descents.
      applyCommand(G, { type: R.over === 'dead' ? 'settle' : R.over === 'won' ? 'finish' : 'retire' }, app.C)
    } else {
      app.C.x?.ended(G, R.over === 'dead' ? 'settle' : 'retire')
      delete app.sides[mode]
    }
    app.where = ''
    if (!(await app.commit())) return
    app.showResult(this.ui.result(this.outcome))
    app.audio.result(this.outcome.over === 'lost' ? 'dead' : this.outcome.over)
  }

  // Practice and visits

  /** Opens an isolated copy. Nothing that happens there is ever written. */
  async startDrill(o: Omit<Lesson, 'run'>) {
    const { app } = this
    const from = app.G
    const live = !!from.run && app.phase === 'playing'
    if (live && app.where !== 'drill') {
      if (from.run!.ask) app.quick({ type: 'close' })
      await app.commit()
      this.home = { where: app.where, apart: app.apart }
    } else if (app.where !== 'drill') this.home = null
    this.tape = null
    this.blows = []
    const run = `drill-${Date.now().toString(36)}`
    const base = app.where === 'drill' ? app.main : from
    // Practice follows the rules of the save, so every technique that can be used can also be tried.
    const C = app.rules('drill')
    const g = practiceDrill(C, base, { ...o, run })
    app.where = 'drill'
    app.apart = g
    applyCommand(g, this.rules(app.settings), C)
    this.lastDrill = o
    app.record()
    app.nav.reset()
    app.redraw()
    app.play()
  }
  /** The couriers' school: a copy of its own, like practice. The save only remembers which halls were finished. */
  get canSchool() {
    return this.app.deep.on
  }
  /** What the school asks for now, or null everywhere else. */
  card: Card | null = null
  async startSchool(hall = HALLS.find((h) => !this.app.main.profile.hints.includes(h.id))?.id ?? HALLS[0]!.id) {
    const { app } = this
    if (!this.canSchool) return
    if (app.G.run && app.phase === 'playing' && app.where !== 'drill') {
      if (app.G.run.ask) app.quick({ type: 'close' })
      await app.commit()
      this.home = { where: app.where, apart: app.apart }
    } else if (app.where !== 'drill') this.home = null
    this.tape = null
    this.guide = null
    this.lastDrill = null
    this.blows = []
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!
    const g = newPupil(app.abyss!, hall, `school-${Date.now().toString(36)}`, seed, app.settings.rate)
    app.where = 'drill'
    app.apart = g
    applyCommand(g, this.rules(app.settings), app.abyss!)
    this.card = cardOf(app.abyss!, g)
    app.record()
    app.hints.reset()
    app.nav.reset()
    app.redraw()
    app.play()
    void app.remember('school')
  }
  /** Some exercises ask for a page. Opening it is all that they want. */
  opened(id: string) {
    if (id && this.card?.id === id) void this.app.deep.set({ act: 'learn', id })
  }
  /** The last bell has rung. */
  graduate() {
    this.card = null
    this.app.nav.push(this.ui.graduate())
  }
  /** Whether the school was entered from a descent that waits behind it. */
  get waiting() {
    return !!this.home
  }
  private lastDrill: Omit<Lesson, 'run'> | null = null
  againDrill(arms = this.lastDrill?.arms) {
    if (this.lastDrill) void this.startDrill({ ...this.lastDrill, ...(arms ? { arms } : {}) })
  }
  /** Chooses a practice route. One that ends with another weapon puts that weapon into the second place. */
  learn(r: { name: string; steps: string[] } | null) {
    this.guide = r && new Guide(r.name, r.steps)
    const s = this.app.G.run?.af?.s
    const other = r?.steps.map((k) => k.split('.')[0]!).find((w) => w !== s?.primary)
    if (s && other && other !== s.reserve) this.againDrill([s.primary, other])
    else this.app.unpause()
  }
  guide: Guide | null = null
  get replaying() {
    return !!this.tape
  }
  /** Shows the recorded part of practice again from its first moment. The controls return at its end. */
  playBack() {
    const { app } = this
    const t = app.where === 'drill' ? app.trace() : null
    if (!t?.ticks) return app.hud.toast('Nothing has been recorded yet')
    app.apart = openTrace(app.C, t)
    this.tape = new Player(t.items)
    this.blows = []
    app.record()
    app.redraw()
    app.play()
  }
  /** Starts the recording of practice again at this moment, or ends a playback. */
  mark() {
    this.tape = null
    this.app.record()
    this.app.unpause()
  }
  /** The next played back input, or null when the player has the controls. */
  taped(tick: number): InputFrame | null {
    if (!this.tape) return null
    this.choose()
    const f = this.tape.next(tick)
    if (f) return f
    this.tape = null
    this.app.sampler.flush(true)
    this.app.audio.ui('Confirm')
    this.app.hud.toast('Playback is over. The controls are yours again')
    return null
  }
  /** Repeats the menu choices that come next in a playback. Returns whether there was one. */
  choose(): boolean {
    const all = this.tape?.choices() ?? []
    for (const c of all) this.app.repeat(c)
    return all.length > 0
  }
  leaveDrill() {
    const { app } = this
    this.guide = null
    this.card = null
    this.tape = null
    const h = this.home
    this.home = null
    app.apart = h?.apart ?? null
    app.where = h?.where ?? ''
    if (!h || !app.G.run) return app.toTitle()
    app.record()
    app.redraw()
    app.play()
  }
  /** Walks the Station from the title. It shares the durable progress and leaves the suspended descent alone. */
  async startVisit() {
    const { app } = this
    app.payload()
    const { profile, af } = app.main
    const g: GameState = { profile, run: null, ...(af ? { af } : {}) }
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!
    const r = applyCommand(g, { type: 'begin', id: `visit-${Date.now().toString(36)}`, seed, mode: 'campaign', start: 0, rate: app.settings.rate, af: { visit: true } }, app.rules('visit')) // prettier-ignore
    if (!r.ok) return app.hud.toast(r.why)
    app.apart = g
    app.where = 'visit'
    applyCommand(g, this.rules(app.settings), app.C)
    app.record()
    if (!(await app.commit())) return
    app.nav.reset()
    app.redraw()
    app.play()
  }
  /** After every command: a visit that ended shares its progress and closes. */
  settle() {
    const { app } = this
    if (app.where !== 'visit' || !app.apart || app.apart.run) return
    app.payload()
    app.toTitle()
  }

  // Arrival text

  greets(g: Geo): boolean {
    const { app } = this
    const id = g.room.id
    const R = app.G.run!
    if (!R.af) return false
    if (id === 'station') {
      app.hud.arrive('The Last Station', 'Between the stairs', this.keep.p.letters.length ? '' : 'Thirteen rails end here. One bell is still warm.')
      return true
    }
    if (id === 'training') {
      app.hud.arrive('Training ring', 'Practice', '')
      return true
    }
    if (id.startsWith('annex.')) {
      const b = BRANCH[id.slice(6)]!
      const done = this.keep.p.letters.includes(b.id)
      app.hud.arrive(b.name, `${b.rescue} the ${b.job}`, done ? '' : (BRANCHES[b.id]?.task ?? ''))
      return true
    }
    if (id.startsWith('return.')) {
      app.hud.arrive('Ascension', app.C.worlds[g.room.world]!.name, 'Upward. The picture never goes back down.')
      return true
    }
    if (id.startsWith('hidden.')) return true
    if (R.mode === 'quantum' && LAWS[g.room.world] && R.ord % 6 === 0) {
      const w = app.C.worlds[g.room.world]!
      app.hud.arrive(w.name, w.title, LAWS[w.id]![0])
      return true
    }
    return false
  } // prettier-ignore

  // Events

  react(events: readonly GameEvent[]) {
    const { app } = this
    if (!this.on) return
    app.view.after?.react(events, app.G, app.C)
    for (const e of events) if (e.kind === 'af') this.news(e)
    const R = app.G.run
    // A finished Expedition is reported at once, and the walk may go on.
    if (R && events.some((e) => e.kind === 'af' && e.id === 'mode.expedition') && app.where === 'expedition')
      reportBack(app.main, app.G)
  }
  private news(e: GameEvent) {
    const { app } = this
    const hud = app.hud
    const [a, b = '', c = ''] = e.id.split('.')
    if (a === 'trophy') {
      const t = TROPHIES[b]
      if (t) hud.toast(`${t[0]}: ${t[1]}`, 4200)
    } else if (a === 'rescue') hud.toast(`${BRANCH[b]?.rescue} goes home to the Station`, 3600)
    else if (a === 'latch') hud.toast('The latch gives way. A lift waits behind it.', 3200)
    else if (a === 'seal') hud.toast(`Seal won. ${this.boss(b)?.technique} can be learned.`, 4000)
    else if (a === 'hidden') hud.toast('A hidden door has opened somewhere on this floor', 3600)
    else if (a === 'garden') hud.toast(`${BRANCHES[b]?.plant} takes root in the greenhouse`, 3000)
    else if (a === 'ability') hud.toast('The guardian leaves an ability behind', 3200)
    else if (a === 'event') this.weather(b, c, e.n)
    else if (a === 'form' && this.form(b)) hud.toast(`${this.form(b)!.name}. ${this.form(b)!.advantage}.`, 2600)
    else if (a === 'mode' && b === 'expedition') hud.toast('All nine letters are answered. The descent may go on.', 4200)
    else if (a === 'arena' && b === 'end') hud.toast(`Style ${e.n}`, 2600)
    else if (a === 'puzzle' && BRANCH[b]) hud.toast(`${BRANCH[b].rescue} is waiting below`, 3000)
    else if (a === 'note' && WORLD[b]) hud.toast('A piece of a picture for the journal', 2600)
    else if (NEWS[e.id]) hud.toast(NEWS[e.id]!, 2000)
  }
  private weather(b: string, c: string, n: number) {
    const { app } = this
    const id = ['over', 'win', 'stamp'].includes(b) ? c : b
    const d = app.after.event(id)
    if (!d) return
    if (b === 'win') app.hud.toast(`${d.name}: ${d.reward} won`, 3600)
    else if (b === 'stamp') app.hud.toast(`${d.name}: stamp ${n}`, 3000)
    else if (b === 'over') app.hud.toast(`${d.name} passes`, 2200)
    else app.hud.toast(`${d.name}. ${d.warning}. ${d.goal}.`, 5200)
  }
  private boss(id: string) {
    return this.ui.D.bosses.find((x) => x.id === id)
  }
  private form(id: string) {
    return this.ui.D.forms.find((x) => x.id === id)
  }
  event(id: string) {
    return this.ui.D.events.find((x) => x.id === id)
  }

  // Requests of the simulation

  ask(kind: string, at: string) {
    const { app } = this
    const { ui } = this
    const S = context(app.C, app.G, idle())
    const i = Number(at.split(':')[1])
    switch (kind) {
      case 'af.latch':
        return void this.simple({ type: 'af', do: 'unlatch' })
      case 'af.door':
        return void this.simple({ type: 'af', do: 'station' })
      case 'af.lift':
        return app.nav.push(ui.lift(annexOf(S), i))
      case 'af.resident':
        return this.meet(annexOf(S))
      case 'af.letter':
        return app.nav.push(ui.letter(() => app.closeAsk()))
      case 'af.hidden':
        return app.nav.push(ui.hidden(floorDoor(S)?.id ?? ''))
      case 'af.stall':
        return app.nav.push(ui.stall())
      case 'af.next':
        return app.nav.push(ui.next())
      case 'af.arena':
        return app.nav.push(ui.arena())
      case 'af.drill':
        return app.nav.push(ui.drill())
      default: {
        const id = kind.slice(3)
        if (FACILITY[id]) app.nav.push(ui.place(id, app.closeAsk))
        else void app.act({ type: 'close' })
      }
    }
  }
  /** Runs a command that belongs to the present prompt. A refusal closes the prompt again. */
  async simple(cmd: AfCommand, say = '') {
    const r = await this.app.act(cmd, say)
    if (!r.ok && this.app.G.run?.ask) this.app.closeAsk()
    return r
  }

  // Conversations

  private meet(id: string) {
    const { app } = this
    const a = app.G.run!.af!
    void this.cinema.faces(id)
    if (this.keep.p.letters.includes(id)) return app.nav.push(this.ui.chat(id))
    if (!a.puz?.done) return app.nav.push(this.ui.task(id))
    void this.cinema.panels([`${id}.0`, `${id}.1`])
    app.nav.push(this.ui.talk(id))
  }
  /** Stores the answer, shows its picture and returns to the annex. */
  async answer(id: string, n: 0 | 1) {
    const { app } = this
    const r = await app.act({ type: 'af', do: 'rescue', id, answer: n })
    if (!r.ok) return app.closeAsk()
    this.talking = null
    app.nav.reset()
    this.play([`${id}.${n}`], [[0, BRANCHES[id]!.after[n]]], () => this.back())
  }
  /** Returns from a story scene to live play. */
  private back() {
    const { app } = this
    app.play()
  }

  // Story scenes

  private seen = ''
  play(seq: string[], lines: [number, string][], done: () => void, hole = false) {
    const { app } = this
    const scene: Scene = { seq, age: 0, lines, hole, held: 0, ready: false, done, key: this.seen || `cinema.${seq[0]}` }
    this.seen = ''
    this.scene = scene
    app.phase = 'cinema'
    app.nav.reset()
    app.hud.root.hidden = true
    app.cover(1, 0.25)
    // The first pictures are enough to begin. The others arrive while these are on screen.
    const rest = seq.slice(2)
    void this.cinema.panels(seq.slice(0, 2)).then(() => {
      if (this.scene === scene && rest.length) void this.cinema.panels(rest)
      if (this.scene !== scene) return
      scene.ready = true
      this.cinema.show(true)
      app.cover(0, 0.35)
    })
  }
  /** The three opening panels, then the bridge through a pinprick. */
  opening(done: () => void) {
    this.seen = 'cinema.opening'
    void this.app.audio.scene('seal')
    this.play(['seal', 'open', 'moth'], [[0, TALE.seal], [240, TALE.open], [480, TALE.moth]], done, true) // prettier-ignore
  }
  /** Completed branches in route order, then the chosen ending. Its id is stored before this begins. */
  ending(id: 'letter' | 'chorus' | 'rest', done: () => void) {
    const p = this.keep.p
    const seq = [...cast.filter((c) => p.choices[c] === 0 || p.choices[c] === 1).map((c) => `${c}.${p.choices[c]}`), id]
    const lines: [number, string][] = []
    let t = 0
    for (const s of seq.slice(0, -1)) {
      const [c, n] = s.split('.') as [string, string]
      lines.push([t, BRANCHES[c]!.after[Number(n) as 0 | 1]])
      t += this.cinema.book[s]?.ticks ?? 144
    }
    TALE.endings[id].lines.forEach((l, i) => lines.push([t + i * 230, l]))
    this.seen = `cinema.${id}`
    void this.app.audio.scene(id)
    this.play(seq, lines, done)
  } // prettier-ignore
  private finishScene() {
    const { app } = this
    const s = this.scene
    if (!s) return
    this.scene = null
    void app.world.watched(s.key)
    app.setTale('')
    app.skipHint('')
    app.audio.hush()
    app.cover(1, 0.2)
    setTimeout(() => {
      this.cinema.show(false)
      this.cinema.release()
      s.done()
      app.cover(0, 0.35)
    }, 210)
  }
  private scenes(dt: number) {
    const s = this.scene!
    const { app } = this
    if (!s.ready) return
    s.age += dt * 120
    const all = this.cinema.length(s.seq)
    const card = this.cinema.at(s.seq, Math.min(s.age, all - 1))
    if (card) {
      const end = s.hole ? Math.max(0, (s.age - (all - 200)) / 200) : 0
      if (end > 0) app.view.painting('title', s.age % 960, dt)
      this.cinema.draw(card, s.age, app.settings.calm, end > 0 ? { source: app.view.canvas, size: 0.04 + 0.96 * end ** 3 } : undefined) // prettier-ignore
    }
    let text = ''
    for (const [at, t] of s.lines) if (s.age >= at) text = t
    app.setTale(text)
    // Leave Open: the music stops for four beats before the tone of the room returns.
    if (s.seq.at(-1) === 'rest' && !s.hushed && s.age >= all - 4 * (app.audio.after?.beat ?? 0.75) * 120) {
      s.hushed = true
      app.audio.after?.hold()
    }
    const hold = this.keyHeld !== '' || app.sampler.holds('interact') || app.padHolds()
    s.held = hold && s.age > 24 ? s.held + dt : 0
    // A scene that was seen to its end before gives way to a single press.
    const known = app.world.knows(s.key)
    app.skipHint(s.age > 24 ? (known ? 'Skip' : 'Hold to skip') : '', known ? 0 : s.held / SKIP)
    if (s.held >= SKIP || (known && s.held > 0) || s.age >= all) this.finishScene()
  }

  // Per frame and per tick

  frame(_now: number, dt: number) {
    if (this.scene) this.scenes(dt)
    if (this.talking) {
      const t = this.talking
      t.at += dt * 120
      const c = document.querySelector<HTMLCanvasElement>('#menu canvas.faces')
      if (c)
        this.cinema.talk(c, { id: t.id, mood: t.mood, talking: !t.mine }, { mood: 'neutral', talking: t.mine }, t.at, this.app.settings.calm) // prettier-ignore
      else if (!this.app.nav.has('talk')) this.talking = null
    }
    if (this.app.nav.has('bestiary')) this.app.view.after?.viewer()
    const R = this.app.G?.run
    if (R?.af?.ch && this.app.phase === 'playing' && R.act > 0 && this.wall.id === R.af.ch.id && !R.over) this.wall.ms += dt * 1000
  }
  draw(dt: number, active: boolean) {
    const { app } = this
    const R = app.G.run
    if (!R?.af) return app.hud.extra(null)
    app.hud.extra(app.G, app.C, app.settings, {
      wall: this.wall.id === R.af.ch?.id ? this.wall : null,
      forecast: R.af.ev ? null : forecast(context(app.C, app.G, idle())),
      ghost: this.racer?.G ?? null,
      guide: app.where === 'drill' ? this.guide : null,
      card: this.card,
    })
    app.view.after?.ghost(this.racer?.G ?? null)
    void dt
    void active
  }
  /** Runs after each simulation step of the present state. */
  tick(_f: InputFrame, ev: readonly GameEvent[]) {
    if (this.app.where === 'drill') {
      const R = this.app.G.run!
      for (const e of ev) if (e.kind === 'hit' && e.n > 0) this.blows.push({ act: R.act, move: R.p.atk?.key ?? '', n: e.n })
      if (this.blows.length > BLOWS) this.blows.splice(0, this.blows.length - BLOWS)
      if (R.over) this.tape = null
      if (this.card) this.card = cardOf(this.app.C, this.app.G) ?? this.card
    }
    if (this.guide && this.app.where === 'drill' && this.guide.see(this.app.G.run!.p.atk)) this.app.audio.ui('Confirm')
    const r = this.racer
    if (!r) return
    // Choices take no time, so every one in a row is applied before the next input.
    for (const c of r.tape.choices()) applyCommand(r.G, c, r.C)
    const f = r.G.run && !r.G.run.over && r.tape.next(r.G.run.tick + 1)
    if (!f) return void (this.racer = null)
    step(r.G, f, r.C)
  }
  /** Lets another recording of the same rules run beside this descent. */
  pace(raw: string | null): boolean {
    this.racer = null
    const { C } = this.app
    try {
      const t = raw ? (JSON.parse(raw) as Trace) : null
      if (t?.feel !== 2 || t.rev !== C.revision) return false
      this.racer = { C, G: openTrace(C, t), tape: new Player(t.items) }
      return true
    } catch {
      return false
    }
  }
  private ghostKey(key: string) {
    return `ghost.${this.app.slot}.${key}.${this.app.C.revision.slice(0, 12)}`
  }
  private async keepGhost(key: string) {
    const t = this.app.trace()
    // Only a recording that began at the start of the attempt can race again.
    if (!t || t.items.length > 60000 || !t.state?.run || t.state.run.tick !== 0) return
    await this.app.store.backend.setMeta(this.ghostKey(key), JSON.stringify(t)).catch(() => {})
  }
  private async race(mode: string) {
    const { app } = this
    const ch = app.G.run!.af!.ch!
    const key = mode === 'rush' && ch.marathon ? 'rush.marathon' : mode
    const raw = await app.store.backend.getMeta(this.ghostKey(key)).catch(() => null)
    if (!raw) return
    try {
      const t = JSON.parse(raw) as Trace
      const { C } = app
      if (t.feel !== 2 || t.rev !== C.revision) return
      this.racer = { C, G: openTrace(C, t), tape: new Player(t.items) }
    } catch {
      this.racer = null
    }
  }

  // Input

  /** Receives controls while no menu is open. Returns true when the scene used one. */
  key(code: string, pad: boolean): boolean {
    if (!this.scene) return false
    const s = this.app.settings
    const wants = pad ? [...s.menu.confirm.slice(2), ...s.game.interact.slice(2)] : [...s.menu.confirm.slice(0, 2), ...s.game.interact.slice(0, 2)] // prettier-ignore
    if (!pad && wants.includes(code)) this.keyHeld = code
    if (!pad) return true
    return wants.includes(code)
  }
  keyUp(code: string) {
    if (this.keyHeld === code) this.keyHeld = ''
  }
  press(on: boolean) {
    if (this.scene) this.keyHeld = on ? 'pointer' : ''
    else if (!on && this.keyHeld === 'pointer') this.keyHeld = ''
  }
  get inScene() {
    return !!this.scene
  }

  // Photo mode

  /** Why no picture can be taken now. Attempts that count for a record may not be stopped to look around. */
  noPhoto() {
    const ch = this.app.G.run?.af?.ch
    return ch && !ch.practice && !ch.over ? 'Photo mode waits until this attempt is over.' : undefined
  }
  photo() {
    const { app } = this
    if (!app.G.run || app.nav.open || !this.on) return
    const why = this.noPhoto()
    if (why) return app.hud.toast(why)
    app.nav.push(this.ui.photo())
  }

  /** Accepts the letter, shows the opening and offers the new controls. */
  async accept(visit: boolean) {
    const { app } = this
    const r = await app.act({ type: 'af', do: 'letter', accept: true })
    if (!r.ok) return
    this.opening(() => {
      const go = () => (visit ? void this.startVisit() : app.play())
      const s = app.settings
      const wants = Object.entries(WANTED).some(([a, l]) => l.some(([i, c]) => s.game[a as 'swap'][i] !== c))
      if (!wants) return go()
      app.nav.reset(this.ui.controls(go))
      app.phase = visit ? 'title' : 'playing'
    })
  }
} // prettier-ignore
