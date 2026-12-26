import type { GameEvent, GameState } from '../sim/types.ts'
import type { Content } from '../content/load.ts'
import { geoFor } from '../sim/kit.ts'
import { WORLD } from '../afterfall/state.ts'
import { placeOf } from '../afterfall/looks.ts'
import { AfterAudio, spotOf } from './after.ts'
import { Jukebox } from './jukebox.ts'
import { AbyssAudio } from './abyss.ts'
import { after, shaftRun } from '../abyss/state.ts'
import { refAt } from '../world/route.ts'
import { LivingAudio } from './living.ts'
import type { Hint, Press } from '../input/press.ts'
import { PackAudio } from './pack.ts'
import { Ost } from './ost.ts'
import { room, tapped, veil } from './tap.ts'
import { UnboundAudio } from './unbound.ts'
import { createAudio, type Mode, type VerticalAudio, type Voice } from './verticalAudio.js'

export interface Mix { master: number; music: number; effects: number; ambience: number; mute: boolean; rumble?: number; ost?: boolean } // prettier-ignore
export type Caption = { key: string; text: string; x: number }
const WARM = ['fx/warning0', 'fx/shortWarning', 'fx/parry0', 'fx/impact0', 'fx/impact1', 'fx/impact2', 'fx/impact3', 'fx/damage0', 'fx/pogo0', 'fx/uiMove0', 'fx/uiConfirm0', 'fx/uiBack0'] // prettier-ignore

/** Maps committed simulation events to the supplied transport. Silent if audio is unavailable. */
export class Director {
  audio: VerticalAudio | null = null
  private base: string
  private mix: Mix
  private starting: Promise<void> | null = null
  private world = ''
  private want = ''
  private mode: Mode = 'explore'
  private hushed = false
  private calm = 0
  private stride = 0
  private lastShard = 0
  private held: Voice | undefined
  private saved: { world: string; phase: number } | null = null
  private muted = false
  /** Length of one tick in real time, longer with assisted speed. */
  rate = 100
  onCaption: (c: Caption) => void = () => {}
  onError: (why: string) => void = () => {}
  /** Music, ambience and effects of the expansion. Present once its files are known. */
  after: AfterAudio | null = null
  jukebox: Jukebox | null = null
  /** Quiet spaces, bells, materials and the heart. Present with the expansion. */
  living: LivingAudio | null = null
  /** Relics, creatures, techniques and fifteen arrangements of the Unbound update. */
  unbound: UnboundAudio | null = null
  /** Bells, screams and blood of the shaft. */
  abyss: AbyssAudio | null = null
  /** One-shots for steps, doors, blows, creatures, finds and every control of the menus. */
  pack: PackAudio | null = null
  /** The forty pieces that lead through the circles, one fading into the next. */
  ost: Ost | null = null
  /** Gives the present place to the soundtrack again. */
  private lead: (() => void) | null = null
  private veils: { music: GainNode; air: GainNode } | null = null
  private rooms: ((under: boolean, hall: boolean) => void)[] = []
  onRumble: (strength: number, ms: number) => void = () => {}
  constructor(base: string, mix: Mix) {
    this.base = base
    this.mix = mix
  }
  /** Must run inside a user gesture. */
  start(): Promise<void> {
    if (this.starting) return this.starting
    this.starting = (async () => {
      try {
        const [a, tap] = await tapped(() =>
          createAudio(this.base, {
            autoFocus: false,
            caption: ({ key, text, x }) => this.onCaption({ key, text, x }),
          }),
        )
        this.audio = a
        if (tap) {
          const music = veil(a.context, tap.music, tap.master)
          this.veils = { music, air: veil(a.context, tap.air, tap.master) }
          this.rooms.push(room(a.context, music, tap.master))
        }
        a.volumes(this.mix)
        await this.join()
        if (this.late) this.catchUp()
        else if (this.want) void this.enter(this.want, this.mode)
        await a.warm(WARM)
      } catch (e) {
        this.onError(e instanceof Error ? e.message : String(e))
      }
    })()
    return this.starting
  }
  /** Work that was asked for before a gesture allowed any sound. */
  private late: (() => void) | null = null
  private catchUp() {
    const f = this.late
    this.late = null
    f?.()
  }
  /** Announces the expansion. Its files are opened with the first gesture and decoded only when needed. */
  async extend(media: string) {
    if (this.after) return
    this.after = new AfterAudio(media + 'afterfall/audio/', (c) => this.onCaption(c))
    this.after.rumble = (s, ms) => this.onRumble(s, ms)
    this.living = new LivingAudio(media + 'living/', this.after, (c) => this.onCaption(c))
    this.living.heart = this.heart
    this.unbound = new UnboundAudio(media + 'unbound/audio/', this.after, (c) => this.onCaption(c))
    this.abyss = new AbyssAudio(media + 'abyss/', this.after, (c) => this.onCaption(c))
    this.pack = new PackAudio(media + 'pack/', this.after)
    this.ost = new Ost(media + 'ost/', this.after, (c) => this.onCaption(c))
    this.ost.on = this.mix.ost ?? true
    this.living.tempo = (w) =>
      this.audio?.manifest.worlds[w]?.bpm ?? this.after?.bank?.score.find((c) => c.id === w)?.bpm
    this.living.env = (u, h) => this.rooms.forEach((f) => f(u, h))
    if (!this.audio) return
    await this.join()
    this.catchUp()
    if (this.front) this.title(this.front.levels, this.front.bell)
  }
  private async join() {
    if (!this.after || !this.audio || this.after.bank) return
    try {
      await this.after.attach(this.audio, this.mix)
      this.jukebox = new Jukebox(this.audio, this.after, this.living, this.unbound, this.ost)
      const b = this.after.bank!
      this.rooms.push(room(b.ctx, b.buses.music!, b.buses.master!))
      await Promise.all([this.living?.attach(), this.pack?.attach(), this.ost?.attach(this.veils?.music ?? null, this.veils?.air ?? null)]) // prettier-ignore
    } catch {
      this.onError('The expansion has no sound')
    }
  }
  private heart = 0.7
  /** Comfort level of the heartbeat, 0 to 100. */
  pulse(v: number) {
    this.heart = v / 100
    if (this.living) this.living.heart = this.heart
  }
  volumes(m: Mix) {
    this.mix = m
    this.audio?.volumes(m)
    this.after?.volumes(m)
    if (!this.ost || this.ost.on === (m.ost ?? true)) return
    this.ost.on = m.ost ?? true
    // The place that is open now changes its music at once.
    if (this.front) this.title(this.front.levels, false)
    else this.lead?.()
  }
  /** A missing, refused or premature cue never interrupts play. The transport may throw before it returns. */
  private guard(f: () => Promise<unknown> | undefined) {
    try {
      f()?.catch(() => {})
    } catch {
      // The world's music is still loading, so cues tuned to it have no key yet.
    }
  }
  private front: { levels: number[]; bell: boolean } | null = null
  /** The title has a score of its own. Before a gesture, or without the expansion's files, the village music stands in. */
  title(levels: number[], bell: boolean) {
    this.leave(0.4)
    this.front = { levels, bell }
    if (!this.audio) return void (this.late = () => this.title(levels, bell))
    const own = (on: boolean) => void this.living?.show(on ? 'title' : '', levels)
    if (this.ost?.story('title', this.living?.ready ? own : undefined)) {
      if (bell) this.living?.effect('bell.1', 0, -8, { delay: 0.05 })
      return
    }
    if (!this.living?.ready) {
      this.world = ''
      const now = this.front
      void this.enter('surface')
      this.front = now
      return
    }
    this.living.show('title', levels)
    if (bell) this.living.effect('bell.1', 0, -8, { delay: 0.05 })
  }
  private unfront() {
    if (!this.front) return
    this.front = null
    this.living?.show('')
  }
  async enter(world: string, mode: Mode = 'explore', offset = 0) {
    this.unfront()
    this.want = world
    this.late = null
    this.mode = mode
    if (!this.audio || this.world === world) {
      if (this.audio && this.world === world) this.set(mode)
      return
    }
    this.world = world
    try {
      await this.audio.enter(world, mode, offset)
      if (this.world === world && this.mode !== mode) this.set(this.mode)
    } catch {
      this.world = ''
    }
  }
  set(mode: Mode) {
    // A piece of the soundtrack says its own name.
    if (mode !== this.mode && !this.ost?.now)
      this.onCaption({
        key: 'music',
        text: {
          explore: '♪ Quiet melody',
          combat: '♪ Drums rise',
          boss: '♪ Guardian theme',
          rest: '♪ Muffled lullaby',
          win: '♪ Resolving chord',
        }[mode],
        x: 0,
      })
    this.mode = mode
    this.after?.set(mode, this.G)
    try {
      if (this.world && this.audio?.status().world === this.world) this.audio.setMode(mode)
    } catch {
      // The world is still loading. enter() applies the latest mode when it arrives.
    }
  }
  leave(seconds = 0.25) {
    this.unfront()
    this.lead = null
    this.ahead('')
    this.world = this.want = ''
    this.late = null
    this.audio?.leave(seconds)
    this.after?.leave(seconds)
    this.living?.leave()
    this.unbound?.leave()
    this.ost?.leave(seconds)
  }
  phase() {
    return this.audio?.status().phase ?? 0
  }
  play(event: string, id = '', x = 0, ticks?: number) {
    if (!this.muted)
      this.guard(() => this.audio?.play(event, id, x, ticks === undefined ? undefined : (ticks * 100) / this.rate))
  }
  /** Answers a control. A page that opens has no older sound of its own. */
  ui(kind: Press, hint?: Hint) {
    if (this.pack?.ui(kind, hint) || kind === 'Open') return
    const old = kind === 'Locked' ? 'Back' : kind === 'Tab' || kind === 'Adjust' ? 'Move' : kind
    this.guard(() => this.audio?.cue(`fx/ui${old}0`))
  }
  /** Long single pieces for story scenes. The previous one stops. */
  async story(id: 'seal' | 'seed' | 'homecoming' | 'credits') {
    this.hush()
    if (id === 'credits' && this.ost?.story('credits')) return
    try {
      this.held = await this.audio?.play('story', id)
    } catch {
      this.held = undefined
    }
  }
  /** Music of an illustrated scene of the expansion. */
  async scene(id: string) {
    this.hush()
    this.leave(0.4)
    if (!this.audio) this.late = () => void this.after?.scene(id)
    else if (id !== 'letter' && id !== 'chorus' && id !== 'rest') await this.after?.scene(id)
    // The three endings: the same envelope once more, a window for every voice, a morning.
    else if (!this.ost?.story(id)) await this.after?.scene(id)
  }
  /** Music of the page that closes a descent. */
  result(how: string) {
    if (how === 'won' || how === 'dead') this.ost?.story(how)
  }
  hush() {
    this.after?.release()
    this.ost?.unstory()
    try {
      this.held?.stop()
    } catch {
      // Already finished.
    }
    this.held = undefined
  }
  pause() {
    this.guard(() => this.audio?.pause())
    this.ost?.pause()
  }
  resume() {
    this.guard(() => this.audio?.resume())
    this.ost?.resume()
  }

  private soon = ''
  /**
   * Opens the score of the next circle on the bridge or in a Sanctuary. Its four layers are large, and to open them
   * during the first fall costs several pictures. `enter` lets go of them once they play.
   */
  private ahead(world: string, here = '') {
    if (this.soon === world || !this.audio) return
    const stems = (w: string) => this.audio!.manifest.worlds[w]?.stems.map((s) => `${w}/${s}`) ?? []
    if (this.soon && this.soon !== here) this.audio.release(stems(this.soon))
    this.soon = world
    if (world) void this.audio.warm(stems(world)).catch(() => {})
  }
  /** Chooses the location and mix for the current state after a load or room change. */
  place(G: GameState, C: Content, offset = 0) {
    // Play begins from the title without a visit to `enter` or `leave`, so its score has to let go here.
    this.unfront()
    const R = G.run!
    this.G = G
    const g = geoFor(C, R, R.ord)!
    const w = g.room.world
    const role = g.room.role
    const mode: Mode =
      R.boss && R.boss.mode !== 'dead'
        ? 'boss'
        : role === 'sanctuary'
          ? 'rest'
          : R.rooms[R.ord]?.lock === 1
            ? 'combat'
            : 'explore'
    const next = shaftRun(R) ? C.rooms[refAt(C, R.mode, R.seed, R.route, after(R.ord))?.tid ?? '']?.world : ''
    this.ahead(next && next !== w ? next : '', w)
    if (w === 'reaper' && this.world !== 'reaper') this.saved = { world: this.world, phase: this.phase() }
    this.unbound?.warm(G)
    const quiet = !!this.living?.place(G, C)
    if (this.unbound?.place(G, C, quiet) || quiet) {
      // A quiet space and a room of the Unbound update have their own score, or none. The older ones wait at their bar.
      if (this.world) this.saved = { world: this.world, phase: this.phase() }
      this.audio?.leave(0.38)
      this.after?.leave(0.38)
      this.lead = null
      this.ost?.away()
      this.world = this.want = ''
      this.mode = mode
      this.late = null
      return
    }
    const spot = this.after?.bank ? spotOf(C, G) : null
    this.after?.warm(G, C)
    if (spot?.id) {
      // The original score pauses politely and resumes at the same bar when the courier returns.
      if (this.world && this.world !== 'reaper') this.saved = { world: this.world, phase: this.phase() }
      this.mode = mode
      if (this.world) this.audio?.leave(0.38)
      this.lead = null
      this.ost?.away()
      this.world = this.want = ''
      void this.after!.enter(spot, mode, G)
      return
    }
    if (spot) void this.after!.enter(spot, mode, G)
    // The courier may arrive before the files of the expansion are open. The place is then chosen again.
    const later = this.after && !this.after.bank ? () => this.place(this.G!, C, offset) : null
    if (WORLD[w] || w === 'station') {
      if (this.world) this.audio?.leave(0.38)
      this.lead = null
      this.ost?.away()
      this.world = this.want = ''
      this.late = later
      return
    }
    const back = this.saved && this.saved.world === w ? this.saved.phase : offset
    if (w !== 'reaper' && this.saved?.world === w) this.saved = null
    this.lead = () => this.ost?.place(w, this.G!, C)
    this.lead()
    void this.enter(w, mode, back)
    this.late = later
  }

  private riding = false
  private G: GameState | null = null
  react(events: readonly GameEvent[], G: GameState, C: Content) {
    this.G = G
    const R = G.run
    const done = new Set<string>()
    const once = (event: string, id = '', x = 0, ticks?: number) => {
      const k = event + id
      if (done.has(k)) return
      done.add(k)
      this.play(event, id, x, ticks)
    }
    const technique = events.some((e) => e.kind === 'strike')
    const place = (this.living?.bank && R && placeOf(C, R, R.ord)?.world) || ''
    // A bell of the living world sounds in its own tone.
    if (this.living?.bank && events.some((e) => e.kind === 'af' && e.id === 'living.toll')) done.add('bell')
    for (const e of events) {
      this.living?.react(e, G, C, place)
      if (e.kind === 'af' && /^living\.(scene|left|train)\b/.test(e.id)) this.place(G, C)
      // The supplied one-shots lie beside the tuned sounds, or take the place of a plain one.
      const own = !!this.pack?.react(e, G, C)
      // A sound bank may consume the event. Pulse the motor once per blade contact first.
      const contact = R?.p.atk?.impact
      const direct = e.kind === 'hit' && contact && contact.x === e.x && contact.y === e.y
      if (direct && !done.has('contact')) {
        done.add('contact')
        this.buzz(contact.guard ? 64 : contact.weight > 1 ? 92 : 42)
      }
      if (this.abyss?.react(e)) continue
      if (this.unbound?.react(e, G)) continue
      if (
        this.after?.react(
          e,
          G,
          (x, n) => once('warning', '', x, n),
          (x) => once('altar', '', x),
        )
      )
        continue
      switch (e.kind) {
        case 'jump':
          once('move', 'jump', e.x)
          break
        case 'land':
          if (!own)
            once('step', e.id === 'ice' || e.id === 'iceGate' ? 'Ice' : R && this.planks(R, C) ? 'Wood' : 'Stone', e.x)
          if (e.n > 20) {
            once('move', 'land', e.x)
            this.buzz(35)
          }
          break
        case 'move':
          if (e.id !== 'land' && e.id !== 'fall' && e.id !== 'grab' && e.id !== 'current') once('move', e.id, e.x)
          else if (e.id === 'current') once('move', 'updraft', e.x)
          break
        case 'glide':
          once('glide', '', e.x)
          break
        case 'dash':
          if (!own) once('dash', '', e.x)
          break
        case 'hook':
          if (e.id !== 'release') once('hook', '', e.x)
          break
        case 'strike':
          once('combat', e.id, e.x)
          break
        case 'hit':
          if (e.n > 0) {
            once('impact', '', e.x)
            if (!done.has('contact')) this.buzz(30)
          } else if (!technique) once('strike', '', e.x)
          break
        case 'bounce':
          once('pogo', '', e.x)
          break
        case 'parry':
          once('parry', '', e.x)
          this.buzz(55)
          break
        case 'hurt':
          if (e.n) {
            once('damage', '', e.x)
            this.buzz(85)
          } else once('parry', '', e.x)
          break
        case 'death':
          once('death', '', e.x)
          break
        case 'full':
          once('soul', '', e.x)
          break
        case 'super':
          if (e.id.endsWith('.pulse')) {
            if (e.id.startsWith('cleaver')) once('super', 'cleaver', e.x)
          } else if (e.id !== 'cleaver') once('super', e.id, e.x)
          break
        case 'telegraph':
          if (C.attacks[e.id] || C.enemies[e.id] || e.id === 'echo' || e.id === 'replay' || e.id === 'spawn')
            once('warning', '', e.x, e.n || 60)
          break
        case 'release':
          if (C.attacks[e.id]) once('boss', e.id, e.x)
          break
        case 'hazard':
          if (e.id === 'gust') once('gust', '', e.n * 8)
          break
        case 'crumble':
          if (e.id === 'shake' && !own) once('crumble', '', e.x)
          break
        case 'break':
          if (!own && ['crack', 'crackHit', 'shrine', 'seal', 'phase'].includes(e.id)) once('crumble', '', e.x)
          break
        case 'gate':
          if (!own) once('gate', '', e.x)
          if (e.id === 'open') this.set('explore')
          break
        case 'lock':
          this.set('combat')
          break
        case 'intro':
          if (!e.n) {
            this.place(G, C)
            // The circle hums its own four notes while its guardian wakes.
            if (R?.af?.lw && this.audio?.manifest.worlds[e.id])
              this.guard(() => this.audio?.cue(`${e.id}/motif`, { bus: 'music', volume: 0.4 }))
          }
          break
        case 'victory':
          this.set('win')
          if (this.audio && e.id !== 'nadir') {
            const bpm = this.audio.manifest.worlds[this.world]?.bpm ?? 72
            this.guard(() =>
              this.audio?.cue('fx/victory0', { at: this.audio.context.currentTime + 0.05 + 120 / bpm, tag: 'victory' }),
            )
          }
          break
        case 'bell':
          once('bell', '', e.x)
          break
        case 'refund':
          once('recover', '', e.x)
          break
        case 'purchase':
          if (e.id.startsWith('altar')) once('altar', '', e.x)
          break
        case 'shard':
          if (!own && performance.now() - this.lastShard > 80) {
            this.lastShard = performance.now()
            once('shard', '', e.x)
          }
          break
        case 'room':
          this.place(G, C)
          break
        default:
      }
    }
  }
  private buzz(ms: number) {
    this.onRumble((this.mix.rumble ?? 0) / 100, ms)
  }
  /** What lies under the feet. Ice sounds like ice in every circle. */
  private ground(R: NonNullable<GameState['run']>, C: Content, ice: boolean) {
    if (ice) return 'treachery'
    const tid = R.rooms[R.ord]?.tid ?? ''
    if (tid === 'ub.home') return 'wrath'
    return placeOf(C, R, R.ord)?.annex === 'bellspring' ? 'cistern' : (C.rooms[tid]?.world ?? '')
  }
  private planks(R: NonNullable<GameState['run']>, C: Content) {
    return C.rooms[R.rooms[R.ord]?.tid ?? '']?.world === 'wrath'
  }
  /** Footfalls and the quieting of music after a chase. Called once per tick. */
  tick(G: GameState, C: Content) {
    const R = G.run!
    const p = R.p
    this.G = G
    this.after?.tick(G, C, (k) => this.audio?.volumes({ ...this.mix, music: this.mix.music * Math.sqrt(k) }))
    const hush = !!R.af?.ab?.sin?.quiet
    if (hush !== this.hushed) {
      this.hushed = hush
      const mix = hush ? { ...this.mix, music: 0, ambience: 0 } : this.mix
      this.audio?.volumes(mix)
      this.after?.volumes(mix)
    }
    this.ost?.tick(G, C)
    this.unbound?.tick(G, C)
    this.pack?.tick(G, C)
    this.abyss?.tick(G)
    if (this.living?.bank && R.af?.lw) {
      this.living.tick(G, C, placeOf(C, R, R.ord)?.world ?? '')
      // The train leaves, and the Station takes its music back.
      if (this.riding && !R.af.lw.train) this.place(G, C)
      this.riding = R.af.lw.train > 0
    }
    if (p.sup !== null && Math.abs(p.vx) > 1) {
      this.stride += Math.abs(p.vx) / 120
      if (this.stride > 1.75) {
        this.stride = 0
        const ice = p.mat === 'ice' || p.mat === 'iceGate'
        const own = this.pack?.ready && this.pack.step(this.ground(R, C, ice), p.x)
        if (!own && !this.unbound?.step(G, C, ice))
          this.play('step', ice ? 'Ice' : this.planks(R, C) ? 'Wood' : 'Stone', p.x)
      }
    } else if (p.sup === null) this.stride = 1.2
    if (this.mode === 'explore' || this.mode === 'combat') {
      const locked = R.rooms[R.ord]?.lock === 1
      const chased =
        locked || R.foes.some((f) => f.ord === R.ord && (f.mode === 'tell' || f.mode === 'act') && f.kind !== 'fly')
      this.calm = chased ? 0 : this.calm + 1
      if (chased && this.mode === 'explore') this.set('combat')
      else if (this.mode === 'combat' && this.calm > 480) this.set('explore')
    }
  }
  dispose() {
    this.guard(() => this.audio?.dispose())
  }
}
