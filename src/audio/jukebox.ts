import { D } from '../afterfall/kit/rules.ts'
import type { GameState } from '../sim/types.ts'
import type { AfterAudio } from './after.ts'
import type { Mode, VerticalAudio } from './verticalAudio.js'

export interface Piece { id: string; title: string } // prettier-ignore
interface Layer { name: string; on: boolean } // prettier-ignore
const STEMS = ['Air', 'Pulse', 'Motif', 'Danger']
/** The original scores mix their stems by mood, so one mood sounds at a time. */
const MOODS: [Mode, string][] = [['explore', 'Quiet melody'], ['combat', 'Drums'], ['boss', 'Guardian theme'], ['rest', 'Lullaby']] // prettier-ignore

/** Music room of the Station. It owns the music until the page closes. */
export class Jukebox {
  now: Piece | null = null
  layers: Layer[] = []
  loop = true
  paused = false
  private readonly base: VerticalAudio
  private readonly after: AfterAudio
  private timer = 0
  private at = 0
  private ticket = 0
  private known: Piece[] = []
  /** Called when a piece ends by itself, so an open page can show what follows. */
  onChange: () => void = () => {}
  constructor(base: VerticalAudio, after: AfterAudio) {
    this.base = base
    this.after = after
  }
  private get old() {
    return !!this.now && this.now.id.startsWith('base.')
  }
  /** Pieces of places that this save has visited. */
  list(G: GameState): Piece[] {
    const p = G.af?.p
    const seen = new Set<string>(['station', ...(p?.seen ?? []), ...(p?.seals ?? []), ...(p?.endings ?? [])])
    const extra = (this.after.bank?.score ?? []).filter((c) => seen.has(c.id)).map((c) => ({ id: c.id, title: c.title ?? c.id })) // prettier-ignore
    const past = new Set(['surface', 'limbo', ...G.profile.bossClears])
    if (G.profile.quantum) for (const w of ['refraction', 'tidal', 'echo']) past.add(w)
    if (G.profile.threads || G.profile.kills > 200) past.add('reaper')
    const order = D.quantum.length ? Object.values(this.base.manifest.worlds) : []
    this.known = [...extra, ...order.filter((w) => past.has(w.id)).map((w) => ({ id: `base.${w.id}`, title: `${w.name} · ${w.title}` }))] // prettier-ignore
    return this.known
  }
  begin() {
    this.after.leave(0.4)
    this.after.held = 'jukebox'
    this.base.leave(0.4)
    this.now = null
    this.layers = []
    this.paused = false
  }
  end() {
    clearTimeout(this.timer)
    this.ticket++
    if (this.old) this.base.leave(0.4)
    this.now = null
    this.after.release()
  }
  async play(id: string) {
    const piece = this.known.find((p) => p.id === id)
    if (!piece) return
    const mine = ++this.ticket
    clearTimeout(this.timer)
    if (this.old && !id.startsWith('base.')) this.base.leave(0.38)
    if (!this.old && id.startsWith('base.')) this.after.bank?.stop(0.38)
    this.now = piece
    this.paused = false
    this.at = 0
    try {
      if (this.old) {
        this.layers = MOODS.map(([, name], i) => ({ name, on: i === 0 }))
        await this.base.enter(id.slice(5), 'explore')
      } else {
        this.layers = STEMS.map((name) => ({ name, on: true }))
        await this.after.bank!.play(id, [1, 1, 1, 1])
      }
    } catch {
      if (mine === this.ticket) this.now = null
    }
    if (mine === this.ticket) this.watch()
  }
  toggle(i: number) {
    if (!this.now || !this.layers[i]) return
    if (this.old) {
      this.layers.forEach((l, j) => (l.on = i === j))
      if (!this.paused) this.base.setMode(MOODS[i]![0])
      return
    }
    this.layers[i].on = !this.layers[i].on
    if (!this.paused) this.after.bank!.mix(this.layers.map((l) => +l.on))
  }
  /** Leaves one layer alone in the room. Asking again brings the others back. */
  solo(i: number) {
    if (!this.now || !this.layers[i]) return
    if (this.old) return this.toggle(i)
    const alone = this.alone === i
    this.layers.forEach((l, j) => (l.on = alone || i === j))
    if (!this.paused) this.after.bank!.mix(this.layers.map((l) => +l.on))
  }
  /** The only layer that plays, or -1. */
  get alone() {
    const on = this.layers.flatMap((l, i) => (l.on ? [i] : []))
    return on.length === 1 ? on[0]! : -1
  }
  /** Sources cannot be rewound, so a pause fades them out and holds their clock at zero speed. */
  pause() {
    if (!this.now) return
    this.paused = !this.paused
    if (this.old) {
      if (this.paused) {
        this.at = this.base.status().phase
        this.base.leave(0.1)
      } else void this.base.enter(this.now.id.slice(5), MOODS[this.layers.findIndex((l) => l.on)]?.[0], this.at).catch(() => {}) // prettier-ignore
      return
    }
    const b = this.after.bank!
    const at = b.ctx.currentTime
    b.current?.tracks.forEach(({ source, gain }, i) => {
      b.fade(gain, this.paused || !this.layers[i]?.on ? 0 : b.current!.cue.gain, 0.08)
      source.playbackRate.setValueAtTime(this.paused ? 0 : 1, at + (this.paused ? 0.09 : 0))
    })
  }
  next(G: GameState) {
    const all = this.list(G)
    const i = all.findIndex((p) => p.id === this.now?.id)
    if (all.length) void this.play(all[(i + 1) % all.length]!.id)
  }
  /** Without repeat, a piece gives way to the next one after it has been heard once. */
  private watch() {
    const w = this.old ? this.base.manifest.worlds[this.now!.id.slice(5)] : null
    const c = this.after.bank?.current?.cue
    const length = w ? w.loopFrames / this.base.manifest.sampleRate : c ? c.loopEnd / 48000 : 0
    const mine = this.ticket
    let left = length
    const step = () => {
      if (mine !== this.ticket || !this.now) return
      if (!this.paused) left -= 1
      if (left <= 0) {
        left = length
        if (!this.loop && this.known.length) {
          const i = this.known.findIndex((p) => p.id === this.now!.id)
          void this.play(this.known[(i + 1) % this.known.length]!.id).then(() => this.onChange())
          return
        }
      }
      this.timer = window.setTimeout(step, 1000)
    }
    if (length) this.timer = window.setTimeout(step, 1000)
  }
}
