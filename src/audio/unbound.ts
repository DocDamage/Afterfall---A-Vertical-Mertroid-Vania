import { SIDE } from '../afterfall/state.ts'
import type { Content } from '../content/load.ts'
import type { GameEvent, GameState } from '../sim/types.ts'
import { bossIndex, enemyOf, familyOf, FAMILY, isOwn, isRelic, speciesOf, unboundRun } from '../unbound/state.ts'
import { partOf, stageOf } from '../unbound/rooms.ts'
import type { Post } from '../unbound/types.ts'
import type { AfterAudio } from './after.ts'
import type { Caption } from './director.ts'

/** Fifteen arrangements of two layers that share one clock: air with its melody, and pulse with the danger. */
export const LOOPS = [
  ['letter', 'Deliver', 80, 48], ['chorus', 'Read Aloud', 80, 48], ['color', 'The Colorless Kingdom', 96, 40], ['clock', 'The Clockwork Graveyard', 120, 32],
  ['negative', 'The Negative Ocean', 60, 64], ['cathedral', 'Bronze Feet', 72, 160 / 3], ['angel', 'Margin of Mercy', 96, 40], ['fractal', 'The Fractal Abyss', 120, 32],
  ['ninth', 'Hands Reversed', 120, 32], ['observer', 'The Final Observer', 60, 64], ['garden', 'Schrödinger’s Garden', 80, 48], ['courier', 'Unsent', 84, 45.71429166666667],
  ['rest', 'Leave Open', 80, 48], ['god', 'A Smaller Star', 60, 64], ['station', 'Last Station', 80, 48],
] as const satisfies readonly (readonly [id: string, title: string, bpm: number, seconds: number])[] // prettier-ignore
export type LoopId = (typeof LOOPS)[number][0]
const TAIL = /^(tell|swing|impact|move)\d/
const loopOf = (id: string) => LOOPS.find((l) => l[0] === id)
/** Measured against the older scores and effects, so that no library stands out. */
const LEVEL = { music: 1.1, effects: 0.56 }

/** Music of a place of this layer. Undefined where the older libraries play. */
export function scoreOf(G: GameState, C: Content): { id: LoopId; danger: number } | undefined {
  const R = G.run
  const a = R?.af?.ub
  if (!R || !a || !unboundRun(G)) return undefined
  const tid = R.rooms[R.ord]?.tid ?? ''
  if (!tid.startsWith('ub.') || !C.rooms[tid]) return undefined
  const foes = R.foes.filter((f) => f.ord === R.ord && f.hp > 0 && f.kind !== 'fly' && f.tag !== 'perch')
  const great = foes.some((f) => speciesOf(f.kind) >= 78)
  const engaged = foes.length > 0
  const heat = a.boost > 0 || a.judge ? 1 : Math.min(1, R.af!.s.combo * 0.085 + (engaged ? 0.35 : 0))
  // Eighths are fine enough, and the layer then moves with the music instead of every blow.
  const danger = Math.ceil((great ? Math.max(0.7, heat) : heat) * 8) / 8
  if (tid === 'ub.home') return { id: 'rest', danger: 0 }
  const at = partOf(tid)
  if (tid === 'ub.flight' || at?.part === 'run') return { id: 'courier', danger: a.trial?.state === 'on' ? Math.max(0.5, danger) : 0 }
  if (tid === 'ub.arena') return { id: great ? 'god' : 'station', danger }
  if (at) return { id: great && at.part !== 'under' ? 'god' : LOOPS[at.c]![0], danger: at.part === 'under' ? 0 : danger }
  const stage = stageOf(tid)
  return stage < 0 ? undefined : { id: LOOPS[Math.floor(stage / 8)]![0], danger }
} // prettier-ignore

interface Cue { id: string; gain?: number; gap?: number; words?: string } // prettier-ignore
/** Answers to the plain events of this layer. */
const CUE: Record<string, Cue> = {
  charge: { id: 'pulse', gain: -7 }, overdrive: { id: 'pulse', gain: 2 }, quake: { id: 'break', gain: 1 }, slammed: { id: 'break', gain: -2 }, wall: { id: 'break', gain: 3 },
  lid: { id: 'break', gain: 3 }, part: { id: 'break', gain: 2 }, turned: { id: 'parry', gain: -2 }, 'foe.answer': { id: 'parry', gain: -2 }, 'foe.ward': { id: 'parry', gain: -5, gap: 0.2 },
  pair: { id: 'swap' }, 'pair.new': { id: 'secret', gain: -4 }, rank: { id: 'secret' }, mastered: { id: 'secret' }, new: { id: 'secret', gain: 2 }, solved: { id: 'secret' },
  route: { id: 'victory' }, 'wave.over': { id: 'victory', gain: -5 }, 'foe.caught': { id: 'hurt', gain: -3 }, 'foe.stole': { id: 'hurt', gain: -4 }, 'hunt.lost': { id: 'die', gain: -6 },
  slain: { id: 'die' }, seal: { id: 'pulse' }, 'seal.wrong': { id: 'hurt', gain: -8 }, bell: { id: 'pulse', gain: 3 }, 'bell.late': { id: 'hurt', gain: -8 }, gate: { id: 'pulse', gain: -2 },
  home: { id: 'home' }, guest: { id: 'home', gain: -4 }, harp: { id: 'pulse', gain: -3 }, rest: { id: 'home', gain: -6 }, fox: { id: 'home', gain: -5 }, refill: { id: 'home', gain: 1 },
  landed: { id: 'dodge', gain: -2 }, surfed: { id: 'dodge', gain: -3 }, 'foe.blink': { id: 'dodge', gain: -5 }, swallowed: { id: 'swap', gain: -4 }, bounced: { id: 'dodge', gain: -8, gap: 0.2 },
  'foe.rally': { id: 'pulse', gain: -4 }, 'foe.rage': { id: 'pulse', gain: -2 }, 'foe.second': { id: 'break', gain: 1 }, den: { id: 'pulse' }, legend: { id: 'pulse' }, hunter: { id: 'pulse' },
  letter: { id: 'home', gain: -2 }, wave: { id: 'pulse', gain: -3 }, dry: { id: 'swap', gain: -14, gap: 0.3 },
} // prettier-ignore

/** Plays the 275 supplied sounds beside the three older libraries. It shares their clock, limiter, sliders and voices. */
export class UnboundAudio {
  private readonly root: string
  private readonly after: AfterAudio
  private readonly caption: (c: Caption) => void
  private last = new Map<string, number>()
  private buses = new Map<number, GainNode>()
  private ticket = 0
  private playing: {
    id: string
    key: string[]
    layers: { source: AudioBufferSourceNode; gain: GainNode }[]
    bpm: number
  } | null = null
  /** Arrangement that is wanted now, or an empty text. */
  now = ''
  private mixed = -1
  private held = false
  private was: { key: string; t: number } | null = null
  constructor(root: string, after: AfterAudio, caption: (c: Caption) => void) {
    this.root = root
    this.after = after
    this.caption = caption
  } // prettier-ignore

  private kept: string[] = []
  private clip(id: string): Promise<AudioBuffer> {
    const b = this.after.bank!
    const path = `unbound:${id}`
    // The effects that were not heard for the longest time make room again.
    if (loopOf(id.slice(0, -1)) === undefined) {
      this.kept = [...this.kept.filter((k) => k !== path), path]
      while (this.kept.length > 72) b.cache.delete(this.kept.shift()!)
    }
    if (!b.cache.has(path))
      b.cache.set(path, fetch(`${this.root}${id}.ogg`).then((r) => {
        if (!r.ok) throw new Error(path)
        return r.arrayBuffer()
      }).then((x) => b.ctx.decodeAudioData(x)).catch((e: unknown) => {
        b.cache.delete(path)
        throw e
      })) // prettier-ignore
    return b.cache.get(path)!
  }
  private bus(gain: number) {
    let g = this.buses.get(gain)
    if (!g) {
      const b = this.after.bank!
      g = b.ctx.createGain()
      g.gain.value = 10 ** (gain / 20)
      g.connect(b.buses.effects!)
      this.buses.set(gain, g)
    }
    return g
  }
  /** One effect, at most once within `gap` seconds. The voice limit counts all libraries together. */
  effect(id: string, x = 0, gain = 0, gap = 0.08, words = '') {
    const b = this.after.bank
    if (!b) return
    const now = b.ctx.currentTime
    if (now - (this.last.get(id) ?? -1) < gap) return
    this.last.set(id, now)
    if (words) this.caption({ key: 'after', text: words, x })
    const rank = words ? 2 : gain < -7 ? 0 : 1
    if (this.after.full) {
      // A warning takes the place of something quieter. Everything else waits for its next turn.
      const low = b.voices.find((v) => v.rank < rank)
      if (!low) return
      low.node.stop()
    }
    this.clip(id).then((buffer) => {
      const node = b.ctx.createBufferSource()
      const pan = b.ctx.createStereoPanner()
      const trim = b.ctx.createGain()
      pan.pan.value = Math.max(-1, Math.min(1, x / 14))
      trim.gain.value = LEVEL.effects
      node.buffer = buffer
      node.connect(pan)
      pan.connect(trim)
      trim.connect(this.bus(gain))
      const voice = { node, rank }
      b.voices.push(voice)
      node.onended = () => {
        b.voices = b.voices.filter((v) => v !== voice)
        trim.disconnect()
      }
      node.start()
      if (TAIL.test(id) && buffer.duration > 2.6) {
        // Long tails of warnings and swings would fill every voice in a crowded room.
        trim.gain.setTargetAtTime(0, b.ctx.currentTime + 1.9, 0.18)
        node.stop(b.ctx.currentTime + 2.6)
      }
    }).catch(() => {}) // prettier-ignore
  }

  // Music

  private stop(seconds = 0.38) {
    const b = this.after.bank
    const p = this.playing
    this.ticket++
    this.playing = null
    this.mixed = -1
    if (!b || !p) return
    for (const { source, gain } of p.layers) {
      b.fade(gain, 0, seconds)
      source.stop(b.ctx.currentTime + seconds + 0.05)
      source.onended = () => gain.disconnect()
    }
    // Two decoded layers take about 37 MB, so only the arrangement in use stays in memory.
    for (const k of p.key) b.cache.delete(k)
  }
  /** Both layers start on the same sample. Only the gain of the danger layer moves afterwards. */
  private async run(id: string, danger: number, air = 1) {
    const b = this.after.bank
    if (!b) return
    if (id === this.now) {
      if (this.playing && this.mixed !== danger + air * 10) {
        this.mixed = danger + air * 10
        const t = 60 / this.playing.bpm
        b.fade(this.playing.layers[0]!.gain, LEVEL.music * air, t)
        b.fade(this.playing.layers[1]!.gain, LEVEL.music * danger, t)
      }
      return
    }
    this.now = id
    this.stop()
    const row = loopOf(id)
    if (!row) return
    const mine = this.ticket
    try {
      const pair = await Promise.all([this.clip(`${id}0`), this.clip(`${id}1`)])
      if (mine !== this.ticket || this.now !== id) return
      const at = b.ctx.currentTime + 0.08
      const layers = pair.map((buffer, i) => {
        const source = b.ctx.createBufferSource()
        const gain = b.ctx.createGain()
        source.buffer = buffer
        source.loop = true
        source.loopEnd = Math.min(row[3], ...pair.map((q) => q.duration))
        gain.gain.value = 0
        source.connect(gain)
        gain.connect(b.buses.silence!)
        source.start(at)
        b.fade(gain, LEVEL.music * (i ? danger : air), 0.5, at)
        return { source, gain }
      })
      this.playing = { id, key: [`unbound:${id}0`, `unbound:${id}1`], layers, bpm: row[2] }
      this.mixed = danger + air * 10
    } catch {
      if (this.now === id) this.now = ''
    }
  }
  /** The music room or a page takes the music, or gives it back with an empty id. */
  show(id: string, levels: readonly number[] = [1, 1]) {
    this.held = !!id
    void this.run(id, levels[1] ?? 1, levels[0] ?? 1)
  }
  /** Takes over in a room of this layer. Returns true when the other libraries have to stay out. */
  place(G: GameState, C: Content, taken: boolean): boolean {
    if (this.held) return true
    const s = taken || !this.after.bank ? undefined : scoreOf(G, C)
    void this.run(s?.id ?? '', s?.danger ?? 0)
    return !!s
  }
  leave() {
    if (!this.held) void this.run('', 0)
  }
  /** Pieces for the music room, once their place was entered. */
  heard(G: GameState): { id: string; title: string }[] {
    const k = G.af?.ub
    if (!k) return []
    const stage = k.clears ? 87 : k.stage
    const known = LOOPS.map(([id], i) =>
      i < 11 ? k.found.includes(i) || stage >= i * 8 + (i ? 0 : 1) : id === 'courier' ? k.routes.length > 0 : id === 'rest' ? k.visits > 0 : Object.keys(k.slain).some((n) => Number(n) >= 78),
    ) // prettier-ignore
    return LOOPS.flatMap(([id, title], i) => (known[i] ? [{ id: `ub.${id}`, title: `${title} · Unbound` }] : []))
  }
  get bpm() {
    return this.playing?.bpm ?? 0
  }
  get length() {
    return this.now ? (loopOf(this.now)?.[3] ?? 0) : 0
  }

  // Events

  /** Answers an event. Returns true when the older libraries must not answer it as well. */
  react(e: GameEvent, G: GameState): boolean {
    const R = G.run
    if (!this.after.bank || !R?.af?.ub || !unboundRun(G)) return false
    const a = R.af.ub
    const w = R.weapon as string
    const own = isRelic(w)
    switch (e.kind) {
      case 'strike':
        // Swings of this layer start with their active frames, see `tick`.
        return own || a.slot === 24 || /^u\d/.test(e.id)
      case 'hit':
        if (e.n <= 0 || !(own || (a.slot >= 5 && a.slot <= 11))) return false
        this.effect(`impact${familyOf(w)}`, e.x)
        return true
      case 'telegraph':
        if (!isOwn(e.id)) return false
        this.effect(`tell${speciesOf(e.id)}`, e.x, 1, 0.05, `${enemyOf(e.id)?.name ?? 'A creature'} gathers itself`)
        return true
      case 'kill':
        if (isOwn(e.id)) this.effect('die', e.x, speciesOf(e.id) >= 78 ? 3 : -3)
        return false
      case 'phase': {
        const i = bossIndex(e.id)
        if (i >= 0) this.effect(`phase${i}`, e.x, 1)
        return false
      }
      case 'af':
        break
      default:
        return false
    }
    if (!e.id.startsWith('ub.')) return false
    const at = e.id.indexOf(':')
    const what = e.id.slice(3, at < 0 ? undefined : at)
    const arg = at < 0 ? '' : e.id.slice(at + 1)
    if (what === 'move') this.effect(`move${arg}`, e.x, -1)
    else if (what === 'judge') this.judged(a, w, e.x)
    else if (what === 'guard' && e.n === 1) this.effect(`phase${arg}`, e.x, -6, 4)
    else if (CUE[what]) this.effect(CUE[what].id, e.x, CUE[what].gain ?? 0, CUE[what].gap)
    return false
  } // prettier-ignore
  /** An ultimate opens with the sound of its weapon, and a finisher with the sound of its form. */
  private judged(a: Post, w: string, x: number) {
    const f = a.judge?.form ?? -1
    if (f >= 0) this.effect(`form${f}`, x, 2)
    else this.effect(`judgment${Math.max(0, familyOf(w))}`, x, 2)
  }
  /** Called once per tick: swings at the moment they can hurt, and the danger of the present room. */
  tick(G: GameState, C: Content) {
    const R = G.run!
    if (!this.after.bank || !unboundRun(G)) return
    const at = R.p.atk
    if (at) {
      const m = C.moves[at.key]
      const from = this.was?.key === at.key && this.was.t <= at.t ? this.was.t : -1
      if (m && from < m.windup && at.t >= m.windup) {
        const slot = R.af!.ub!.slot
        const f = familyOf(m.weapon as string)
        if (slot === 24) this.effect(`judgment${f}`, R.p.x, -5)
        else if (m.id !== 'super' && (f >= 12 || /^u\d/.test(m.id))) this.effect(`swing${f}`, R.p.x, -2)
      }
      this.was = { key: at.key, t: at.t }
    } else this.was = null
    if (R.act % 12 === 0 && this.now && !this.held) {
      const s = scoreOf(G, C)
      if (s) void this.run(s.id, s.danger)
    }
  }
  /** Footfall in the rooms of this layer. Returns true when it has sounded. */
  step(G: GameState, C: Content, ice: boolean): boolean {
    const R = G.run!
    const tid = R.rooms[R.ord]?.tid ?? ''
    if (!this.after.bank || R.ord < SIDE || !tid.startsWith('ub.')) return false
    const wood = tid === 'ub.home' || C.rooms[tid]?.world === 'wrath'
    this.effect(ice ? 'stepIce' : wood ? 'stepWood' : 'stepStone', R.p.x, -6)
    return true
  }
  /** Decodes the weapons in hand and the creatures of this room before they are heard. */
  warm(G: GameState) {
    const R = G.run
    if (!this.after.bank || !R?.af?.ub || !unboundRun(G)) return
    const ids = new Set<string>()
    for (const w of [R.weapon as string, R.af.s.reserve as string])
      if (FAMILY.includes(w)) for (const k of ['swing', 'impact', 'judgment']) ids.add(k + familyOf(w))
    for (const f of R.foes) if (isOwn(f.kind)) ids.add(`tell${speciesOf(f.kind)}`)
    const i = R.boss ? bossIndex(R.boss.id) : -1
    if (i >= 0) ids.add(`phase${i}`)
    for (const id of ids) void this.clip(id).catch(() => {})
  }
}
