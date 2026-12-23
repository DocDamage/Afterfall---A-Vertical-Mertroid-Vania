import { sideId } from '../afterfall/pocket.ts'
import type { Content } from '../content/load.ts'
import { idle } from '../input/frame.ts'
import { split } from '../living/hear.ts'
import { spaceId } from '../living/rooms.ts'
import { livingRun } from '../living/state.ts'
import { secretOf, under } from '../living/places.ts'
import { bodyOf, groundOf } from '../living/terrain.ts'
import type { Live } from '../living/types.ts'
import { HEARD } from '../living/words.ts'
import { context } from '../sim/kit.ts'
import type { GameEvent, GameState } from '../sim/types.ts'
import type { AfterAudio } from './after.ts'
import type { Caption } from './director.ts'
import { createLiving, type LivingBank } from './livingworld.js'

const db = (n: number) => 10 ** (n / 20)
/** Tonic and third of every score, as they were composed. The parry answers in the key of the music. */
const KEY: Record<string, [number, 3 | 4]> = {
  surface: [62, 4], limbo: [62, 3], lust: [57, 3], gluttony: [60, 3], greed: [64, 3], wrath: [59, 3], heresy: [65, 3], violence: [62, 3], fraud: [67, 3],
  treachery: [58, 3], nadir: [62, 3], refraction: [62, 4], tidal: [64, 3], echo: [57, 3], reaper: [61, 3], station: [62, 3], mobius: [55, 3], garden: [60, 4],
  fractal: [59, 3], library: [57, 3], negative: [53, 3], clock: [62, 3], nursery: [60, 4], color: [64, 3], dream: [58, 3], observer: [57, 3], courier: [50, 3],
  cathedral: [48, 3], angel: [61, 3], distance: [46, 3], unborn: [57, 3], archivist: [55, 3], ninth: [59, 3], god: [50, 3],
} // prettier-ignore
/** The note of one parry, folded into the octave that was recorded. */
export function parryNote(place: string, n: number): number {
  const [tonic, third] = KEY[place] ?? [62, 3]
  return 60 + ((((tonic + [0, third, 7, 10][n % 4]!) % 12) + 12) % 12)
}
/** Scores of the quiet spaces. The silent descent has none, and stays silent. */
export const SPACE_SCORE: Record<string, string> = { letters: 'letters', orchestra: 'orchestra', names: 'names', sunrise: 'sunrise', recursive: 'recursive', chamber: 'chamber', descent: '' } // prettier-ignore

const bitsOf = (n: number) => {
  let k = 0
  for (let v = n; v; v &= v - 1) k++
  return k
}
/** Levels of the four stems of a quiet space at this moment. */
export function spaceLevels(id: string, a: Live, letters: number, record: boolean): number[] {
  const s = a.scene
  const n = s ? bitsOf(s.bits) : 0
  switch (id) {
    case 'letters':
      return [1, 0.4, 0.45, Math.min(0.75, 0.15 * n)]
    case 'orchestra':
      return [+(n >= 1), +(n >= 3), +(n >= 6), +(n >= 9)]
    case 'names':
      return [1, 0.5, +(letters >= 3), +(letters >= 6)]
    case 'sunrise': {
      const t = s?.st.tick ?? 0
      return t >= 2400 || a.seat ? [1, 0.65, 0.6, 0.4] : [1, +(t >= 480), +(t >= 960), +(t >= 1440)]
    }
    case 'recursive': {
      const l = s?.st.level ?? 0
      return [1, +(l >= 1), +(l >= 2), +(l >= 3)]
    }
    case 'chamber':
      return record ? [0.7, 0.3, 0, 0] : [0, 0, 0, 0]
  }
  return [0, 0, 0, 0]
}

interface Say { id: string; gain?: number; words?: string; at?: number } // prettier-ignore
/** Events with one fixed sound each. */
const CUE: Record<string, Say> = {
  catch: { id: 'page' }, step: { id: 'tap' }, stride: { id: 'footfall', gain: -6 }, lowered: { id: 'chair' }, bobber: { id: 'tap' }, breath: { id: 'whisper', gain: -9 },
  plant: { id: 'flutter' }, lens: { id: 'glass' }, coin: { id: 'pouch' }, lampSwitch: { id: 'lamp' }, scarf: { id: 'fold' }, 'bow.knight': { id: 'chair', gain: -4 },
  star: { id: 'glass' }, early: { id: 'tap', gain: -8 }, record: { id: 'chamber' }, train: { id: 'train' }, spare: { id: 'fold' }, judge: { id: 'page' }, marker: { id: 'scratch', gain: -6 },
  'weight.pull': { id: 'chain' }, 'weight.fall': { id: 'metal.0', gain: 2 }, bow: { id: 'win' }, trophy: { id: 'win' }, title: { id: 'win', gain: -4 }, card: { id: 'scratch' }, 'mind.yield': { id: 'fold' },
  'moth:wake': { id: 'flutter' }, 'moth:fold': { id: 'fold' }, 'surf.end': { id: 'skip', gain: -9 }, greet: { id: 'tap', gain: -14 }, lamp: { id: 'lamp' }, solved: { id: 'chamber' }, approachEnd: { id: 'tap' },
} // prettier-ignore
const TELL: Record<string, Say> = {
  limbo: { id: 'lamp', gain: -6 }, lust: { id: 'whisper' }, gluttony: { id: 'tap' }, greed: { id: 'pouch', gain: -6 }, wrath: { id: 'thunder' }, heresy: { id: 'page' }, violence: { id: 'flutter', gain: -6 },
  fraud: { id: 'glass', gain: -4 }, treachery: { id: 'chair', gain: -4 }, nadir: { id: 'heartbeat' }, quantum: { id: 'hum', gain: -6 },
} // prettier-ignore
const SHOW: Record<string, Say> = {
  lust: { id: 'page' }, gluttony: { id: 'flutter' }, greed: { id: 'pouch' }, wrath: { id: 'thunder', gain: -4 }, heresy: { id: 'page' }, violence: { id: 'flutter' }, fraud: { id: 'glass' },
} // prettier-ignore
const DO: Record<string, Say> = {
  sit: { id: 'chair' }, tea: { id: 'chair' }, adjust: { id: 'fold', gain: -15 }, journal: { id: 'scratch' }, read: { id: 'page' }, candle: { id: 'fire' }, rearrange: { id: 'chair' }, feed: { id: 'flutter' },
} // prettier-ignore
/** Local cue in front of a hidden guardian, quiet enough to be doubted. */
const NEAR: Record<string, string> = { courier: 'tap', cathedral: 'footfall', angel: 'page', distance: 'scratch', unborn: 'flutter', archivist: 'page', ninth: 'glass', god: 'heartbeat' } // prettier-ignore

/** Plays the supplied music and effects of the living world beside the two older banks. */
export class LivingAudio {
  bank: LivingBank | null = null
  private readonly root: string
  private readonly after: AfterAudio
  private readonly caption: (c: Caption) => void
  /** Score that plays now, or an empty text. */
  now = ''
  private mixed = ''
  /** A page or the title holds the music. */
  private held = false
  private buses = new Map<number, GainNode>()
  private last = new Map<string, number>()
  private parries = 0
  private parryAt = -1e9
  private pulse = 0
  private hummed = false
  /** Loudness of the heartbeat, on its own slider. */
  heart = 0.7
  constructor(root: string, after: AfterAudio, caption: (c: Caption) => void) {
    this.root = root
    this.after = after
    this.caption = caption
  }
  async attach() {
    if (this.after.bank && !this.bank) this.bank = await createLiving(this.after.bank, this.root)
  }

  // Effects

  private clip(id: string) {
    const b = this.after.bank!
    const row = this.bank!.manifest.audio.effects[id]
    if (!row) return null
    const path = `living:${row.file}`
    if (!b.cache.has(path))
      b.cache.set(path, fetch(`${this.root}audio/${row.file}`).then((r) => {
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
      g.gain.value = db(gain)
      g.connect(b.buses.effects!)
      this.buses.set(gain, g)
    }
    return g
  }
  /** One effect at a level in decibels. The voice limit is shared with the other banks. */
  effect(id: string, x = 0, gain = 0, o: { delay?: number; words?: string; gap?: number } = {}) {
    const b = this.after.bank
    if (!b || !this.bank) return
    const now = b.ctx.currentTime
    if (now - (this.last.get(id) ?? -1) < (o.gap ?? 0.08) && !o.delay) return
    this.last.set(id, now)
    if (o.words) this.caption({ key: 'after', text: o.words, x })
    if (this.after.full) return
    const at = now + (o.delay ?? 0)
    this.clip(id)?.then((buffer) => {
      this.start(buffer, x, gain, at)
    }).catch(() => {}) // prettier-ignore
  }
  /** A sound of the second bank at a level of its own. */
  private borrow(key: string, x: number, gain: number) {
    const b = this.after.bank
    const row = b?.fx[key]
    if (b && row && !this.after.full) void b.buffer(row.path).then((buffer) => this.start(buffer, x, gain, 0)).catch(() => {}) // prettier-ignore
  }
  private start(buffer: AudioBuffer, x: number, gain: number, at: number) {
    const b = this.after.bank!
    {
      const node = b.ctx.createBufferSource()
      const pan = b.ctx.createStereoPanner()
      const trim = b.ctx.createGain()
      pan.pan.value = Math.max(-1, Math.min(1, x / 14))
      trim.gain.value = 0.42
      node.buffer = buffer
      node.connect(pan)
      pan.connect(trim)
      trim.connect(this.bus(gain))
      const voice = { node, rank: gain < -9 ? 0 : 1 }
      b.voices.push(voice)
      node.onended = () => {
        b.voices = b.voices.filter((v) => v !== voice)
        trim.disconnect()
      }
      node.start(Math.max(at, b.ctx.currentTime))
    }
  }
  private say(s: Say | undefined, x = 0, words = '') {
    if (s) this.effect(s.id, x, s.gain ?? 0, words ? { words } : {})
  }

  // Music

  /** Starts, mixes or ends a score. An empty id ends it. */
  private async run(id: string, levels: number[]) {
    const b = this.bank
    if (!b) return
    if (id !== this.now) {
      this.now = id
      this.mixed = levels.join()
      if (!id) return b.stop()
      await b.play(id, levels).catch(() => {
        if (this.now === id) this.now = ''
      })
      return
    }
    if (id && levels.join() !== this.mixed) {
      this.mixed = levels.join()
      b.mix(levels)
    }
  }
  get ready() {
    return !!this.bank
  }
  /** A page or the title takes the music, or gives it back with an empty id. */
  show(id: string, levels = [1, 1, 1, 1]) {
    this.held = !!id
    void this.run(id, levels)
  }
  leave() {
    if (this.held) return
    void this.run('', [])
  }
  /** Score of the present place. Undefined where the other banks play, empty where nothing may sound. */
  score(G: GameState, C: Content): { id: string; levels: number[] } | undefined {
    const R = G.run
    const a = R?.af?.lw
    if (!R || !a || !livingRun(G)) return undefined
    const S = context(C, G, idle())
    const side = sideId(S)
    const id = spaceId(side)
    if (id in SPACE_SCORE) return { id: SPACE_SCORE[id]!, levels: spaceLevels(id, a, G.af!.p.letters.length, G.af!.lw!.scenes.includes('chamber')) }
    if (side === 'station' && a.train > 0) return { id: 'train', levels: [0.55, 0.4, 0.55, G.af!.lw!.p.passengers >= 6 ? 0.6 : 0] }
    return undefined
  } // prettier-ignore
  /** Takes over in a quiet space. Returns true when the other banks have to stay out. */
  place(G: GameState, C: Content): boolean {
    const s = this.score(G, C)
    if (this.held) return true
    void this.run(s?.id ?? '', s?.levels ?? [])
    return !!s
  }

  // Events

  react(e: GameEvent, G: GameState, C: Content, place: string): void {
    const R = G.run
    if (!this.bank || !R || !livingRun(G)) return
    const p = R.p
    if (e.kind === 'parry') {
      this.parries = R.act - this.parryAt < 600 ? this.parries + 1 : 0
      this.parryAt = R.act
      const note = `parry.${parryNote(place, this.parries)}`
      this.effect(note, e.x)
      // The answer comes back on the next quarter of a beat.
      const beat = 60 / this.bpm(place) / 4
      const wait = beat - (this.after.bank!.ctx.currentTime % beat)
      this.effect(note, -e.x, -12, { delay: wait + (wait < 0.05 ? beat : 0) })
      return
    }
    if (e.kind === 'hit' && e.n > 0) {
      const f = R.foes.find((x) => Math.hypot(x.x - e.x, x.y - e.y) < 1.8)
      const guard = f?.kind === 'sentinel'
      this.effect(`${guard ? 'armor' : bodyOf(f?.kind ?? (R.boss ? 'boss' : ''))}.${e.seq % 3}`, e.x, -4)
      return
    }
    if (e.kind === 'land' && e.n > 16) {
      this.effect(`${groundOf(place, e.id)}.${e.seq % 3}`, e.x, -9)
      return
    }
    if (e.kind === 'intro' && !e.n) return
    if (e.kind !== 'af' || !e.id.startsWith('living.')) return
    const [what, id] = split(e.id.slice(7))
    if (what.startsWith('move.')) {
      const k = what.slice(5)
      if (this.bank.manifest.audio.effects[k]) this.effect(k, e.x, k === 'skim' ? -8 : -2)
      return
    }
    const x = e.x - 0
    switch (what) {
      case 'toll':
      case 'key':
      case 'chime':
        this.effect(`bell.${Math.max(1, Math.min(9, e.n))}`, x, what === 'key' ? 2 : 0, { gap: 0.03 })
        return
      case 'target':
        this.effect(`bell.${3 + 2 * e.n}`, x, -6)
        return
      case 'tell':
        return this.say(TELL[id], x)
      case 'show':
        return this.say(SHOW[id], x)
      case 'do':
      case 'sit':
        if (id === 'draw') return this.borrow(`weapon.${R.weapon}.swing.1`, x, -12)
        if (id === 'sheathe') return void this.after.effect('swap', x)
        return this.say(DO[what === 'sit' ? 'sit' : id], x)
      case 'approach':
        if (NEAR[id]) this.effect(NEAR[id], 6, -15)
        return
      case 'footfall':
        this.effect('footfall', 12 * e.n, -3, { words: HEARD.footfall! })
        return
      case 'moth':
        return this.say(CUE[`moth:${id}`], p.x)
      case 'train':
        this.effect('train', -10, -2, { words: HEARD.train! })
        return
      default: {
        const mind = /^mind\.(\w+)/.exec(what)?.[1]
        this.say(CUE[mind ? `mind.${mind}` : what], x)
      }
    }
  }
  /** Beats per minute of the music around the courier. */
  private bpm(place: string) {
    return this.now ? (this.bank?.manifest.audio.music[this.now]?.bpm ?? 80) : (this.tempo(place) ?? 80)
  }
  tempo: (place: string) => number | undefined = () => undefined
  /** Once per tick: levels of the present score, the heart at one health and the moth in a quiet room. */
  tick(G: GameState, C: Content, place: string) {
    const R = G.run!
    const a = R.af?.lw
    if (!this.bank || !a || !livingRun(G)) return
    if (R.act % 6 === 0 || !this.now) {
      const s = this.score(G, C)
      if (!this.held && (s?.id ?? '') === this.now && s) void this.run(s.id, s.levels)
    }
    const S = context(C, G, idle())
    const silent = spaceId(sideId(S)) === 'descent'
    // One and three of every bar, for as long as one health is left.
    const span = Math.round(14400 / this.bpm(place))
    if (R.hp === 1 && !silent && !R.over && this.heart > 0) {
      if (this.pulse-- <= 0) {
        this.pulse = span
        this.effect('heartbeat', 0, Math.round(20 * Math.log10(this.heart)), { gap: 0.2 })
      }
    } else this.pulse = 0
    // The moth hums after three quarters of a minute in a safe place.
    const quiet = a.run.idle >= 5400 && S.geo.room.role === 'sanctuary' && !silent
    if (quiet && !this.hummed) this.effect('hum', R.p.x, -8, { words: HEARD.hum! })
    this.hummed = quiet
    this.look(S, a)
    if (R.act % 12 === 0)
      this.env?.(under(S), S.half * 2 > 30 || ['nadir', 'god', 'observer', 'treachery'].includes(place))
  }
  private looked = -1
  private answered = ''
  /** A weapon that is looked at makes its own small sound once. The bells also answer what is hidden here, once per room. */
  private look(S: ReturnType<typeof context>, a: Live) {
    if (a.pose !== 'inspect') return void (this.looked = -1)
    if (this.looked < 0) this.looked = 0
    const t = this.looked++
    const x = S.P.x
    const near = () => {
      const q = secretOf(S, S.G.af!.lw!, a)
      return !!q && Math.hypot(q.x - x, q.y - S.P.y) < 6
    }
    switch (`${S.R.weapon}.${t}`) {
      case 'grimoire.80':
        return this.effect('page', x, -4)
      case 'razor.80':
        return this.effect('glass', x, -4)
      case 'gauntlets.80':
        return this.effect('flesh.1', x, -6)
      case 'spear.60':
        if (near()) this.effect('bell.9', x, -14)
        return
      case 'bells.40':
        return this.effect('bell.3', x, -10)
      case 'bells.80':
        return this.effect('bell.5', x, -10)
      case 'bells.130':
        if (this.answered !== a.tid && near()) {
          this.answered = a.tid
          this.effect('bell.8', x, -12)
        }
    }
  }
  /** One soft note of the moth, for the end of a dream. */
  hum() {
    this.effect('hum', 0, -6)
  }
  /** Low-pass and reflection of the three music paths. */
  env: ((under: boolean, hall: boolean) => void) | null = null
}
