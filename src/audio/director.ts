import type { GameEvent, GameState } from '../sim/types.ts'
import type { Content } from '../content/load.ts'
import { geoFor } from '../sim/kit.ts'
import { createAudio, type Mode, type VerticalAudio, type Voice } from './verticalAudio.js'

export interface Mix { master: number; music: number; effects: number; ambience: number; mute: boolean } // prettier-ignore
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
  constructor(base: string, mix: Mix) {
    this.base = base
    this.mix = mix
  }
  /** Must run inside a user gesture. */
  start(): Promise<void> {
    if (this.starting) return this.starting
    this.starting = (async () => {
      try {
        const a = await createAudio(this.base, {
          autoFocus: false,
          caption: ({ key, text, x }) => this.onCaption({ key, text, x }),
        })
        this.audio = a
        a.volumes(this.mix)
        if (this.want) void this.enter(this.want, this.mode)
        await a.warm(WARM)
      } catch (e) {
        this.onError(e instanceof Error ? e.message : String(e))
      }
    })()
    return this.starting
  }
  volumes(m: Mix) {
    this.mix = m
    this.audio?.volumes(m)
  }
  /** A missing, refused or premature cue never interrupts play. The transport may throw before it returns. */
  private guard(f: () => Promise<unknown> | undefined) {
    try {
      f()?.catch(() => {})
    } catch {
      // The world's music is still loading, so cues tuned to it have no key yet.
    }
  }
  async enter(world: string, mode: Mode = 'explore', offset = 0) {
    this.want = world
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
    if (mode !== this.mode)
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
    try {
      if (this.audio?.status().world === this.world) this.audio.setMode(mode)
    } catch {
      // The world is still loading. enter() applies the latest mode when it arrives.
    }
  }
  leave(seconds = 0.25) {
    this.world = this.want = ''
    this.audio?.leave(seconds)
  }
  phase() {
    return this.audio?.status().phase ?? 0
  }
  play(event: string, id = '', x = 0, ticks?: number) {
    if (!this.muted)
      this.guard(() => this.audio?.play(event, id, x, ticks === undefined ? undefined : (ticks * 100) / this.rate))
  }
  ui(kind: 'Move' | 'Confirm' | 'Back') {
    this.guard(() => this.audio?.cue(`fx/ui${kind}0`))
  }
  /** Long single pieces for story scenes. The previous one stops. */
  async story(id: 'seal' | 'seed' | 'homecoming' | 'credits') {
    this.hush()
    try {
      this.held = await this.audio?.play('story', id)
    } catch {
      this.held = undefined
    }
  }
  hush() {
    try {
      this.held?.stop()
    } catch {
      // Already finished.
    }
    this.held = undefined
  }
  pause() {
    this.guard(() => this.audio?.pause())
  }
  resume() {
    this.guard(() => this.audio?.resume())
  }

  /** Chooses the location and mix for the current state after a load or room change. */
  place(G: GameState, C: Content, offset = 0) {
    const R = G.run!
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
    if (w === 'reaper' && this.world !== 'reaper') this.saved = { world: this.world, phase: this.phase() }
    const back = this.saved && this.saved.world === w ? this.saved.phase : offset
    if (w !== 'reaper' && this.saved?.world === w) this.saved = null
    void this.enter(w, mode, back)
  }

  react(events: readonly GameEvent[], G: GameState, C: Content) {
    const R = G.run
    const done = new Set<string>()
    const once = (event: string, id = '', x = 0, ticks?: number) => {
      const k = event + id
      if (done.has(k)) return
      done.add(k)
      this.play(event, id, x, ticks)
    }
    const technique = events.some((e) => e.kind === 'strike')
    for (const e of events) {
      switch (e.kind) {
        case 'jump':
          once('move', 'jump', e.x)
          break
        case 'land':
          once('step', e.id === 'ice' || e.id === 'iceGate' ? 'Ice' : R && this.planks(R, C) ? 'Wood' : 'Stone', e.x)
          if (e.n > 20) once('move', 'land', e.x)
          break
        case 'move':
          if (e.id !== 'land' && e.id !== 'fall' && e.id !== 'grab' && e.id !== 'current') once('move', e.id, e.x)
          else if (e.id === 'current') once('move', 'updraft', e.x)
          break
        case 'glide':
          once('glide', '', e.x)
          break
        case 'dash':
          once('dash', '', e.x)
          break
        case 'hook':
          if (e.id !== 'release') once('hook', '', e.x)
          break
        case 'strike':
          once('combat', e.id, e.x)
          break
        case 'hit':
          if (e.n > 0) once('impact', '', e.x)
          else if (!technique) once('strike', '', e.x)
          break
        case 'bounce':
          once('pogo', '', e.x)
          break
        case 'parry':
          once('parry', '', e.x)
          break
        case 'hurt':
          if (e.n) once('damage', '', e.x)
          else once('parry', '', e.x)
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
          if (e.id === 'shake') once('crumble', '', e.x)
          break
        case 'break':
          if (['crack', 'crackHit', 'shrine', 'seal', 'phase'].includes(e.id)) once('crumble', '', e.x)
          break
        case 'gate':
          once('gate', '', e.x)
          if (e.id === 'open') this.set('explore')
          break
        case 'lock':
          this.set('combat')
          break
        case 'intro':
          if (!e.n) this.place(G, C)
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
          if (performance.now() - this.lastShard > 80) {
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
  private planks(R: NonNullable<GameState['run']>, C: Content) {
    return C.rooms[R.rooms[R.ord]?.tid ?? '']?.world === 'wrath'
  }
  /** Footfalls and the quieting of music after a chase. Called once per tick. */
  tick(G: GameState, C: Content) {
    const R = G.run!
    const p = R.p
    if (p.sup !== null && Math.abs(p.vx) > 1) {
      this.stride += Math.abs(p.vx) / 120
      if (this.stride > 1.75) {
        this.stride = 0
        this.play('step', p.mat === 'ice' || p.mat === 'iceGate' ? 'Ice' : this.planks(R, C) ? 'Wood' : 'Stone', p.x)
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
