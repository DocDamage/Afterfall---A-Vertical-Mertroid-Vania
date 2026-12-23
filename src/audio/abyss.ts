import { kit } from '../abyss/kit.ts'
import { inShaft } from '../abyss/state.ts'
import type { S } from '../sim/kit.ts'
import type { GameEvent, GameState } from '../sim/types.ts'
import type { AfterAudio } from './after.ts'
import type { Caption } from './director.ts'

/** Where each cue lies in its recording: file, start, length and speed. */
const CUES: Record<string, { file: string; from?: number; long?: number; rate?: number; words?: string }> = {
  bell: { file: 'bell', rate: 0.72, words: '(a drowned bell)' },
  knock: { file: 'echoes', from: 1.27, long: 2.4, words: '(knocking, far below)' },
  scream: { file: 'echoes', from: 0.06, long: 1.17, words: '(a scream in the distance)' },
  crunch: { file: 'crunch' },
  splash: { file: 'splash' },
  heartbeat: { file: 'heartbeat' },
}

/** The sounds of the shaft. They pass the mixer of the game and one filter that closes with the distance of the plane. */
export class AbyssAudio {
  private readonly root: string
  private readonly after: AfterAudio
  private readonly caption: (c: Caption) => void
  private filter: BiquadFilterNode | null = null
  private last = new Map<string, number>()
  constructor(root: string, after: AfterAudio, caption: (c: Caption) => void) {
    this.root = root
    this.after = after
    this.caption = caption
  }
  private clip(file: string): Promise<AudioBuffer> {
    const b = this.after.bank!
    const path = `abyss:${file}`
    if (!b.cache.has(path))
      b.cache.set(path, fetch(`${this.root}${file}.wav`).then((r) => {
        if (!r.ok) throw new Error(path)
        return r.arrayBuffer()
      }).then((x) => b.ctx.decodeAudioData(x)).catch((e: unknown) => {
        b.cache.delete(path)
        throw e
      })) // prettier-ignore
    return b.cache.get(path)!
  }
  private get out() {
    const b = this.after.bank!
    if (!this.filter) {
      this.filter = b.ctx.createBiquadFilter()
      this.filter.type = 'lowpass'
      this.filter.frequency.value = 12000
      this.filter.connect(b.buses.effects!)
    }
    return this.filter
  }
  react(e: GameEvent): boolean {
    if (e.kind !== 'af' || !e.id.startsWith('abyss.cue.')) return false
    const key = e.id.slice(10)
    const c = CUES[key]
    const b = this.after.bank
    if (!c || !b) return true
    const now = b.ctx.currentTime
    const gap = c.words ? 0.25 : 0.12
    if (now - (this.last.get(key) ?? -9) < gap) return true
    if (c.words && now - (this.last.get(key) ?? -99) > 6) this.caption({ key: 'after', text: c.words, x: 0 })
    this.last.set(key, now)
    if (this.after.full) return true
    this.clip(c.file)
      .then((buffer) => {
        const node = b.ctx.createBufferSource()
        const gain = b.ctx.createGain()
        node.buffer = buffer
        node.playbackRate.value = c.rate ?? 1
        gain.gain.value = Math.min(1, e.n / 100) * 0.55
        node.connect(gain).connect(this.out)
        const voice = { node, rank: 0 }
        b.voices.push(voice)
        node.onended = () => {
          b.voices = b.voices.filter((v) => v !== voice)
          gain.disconnect()
        }
        if (c.from === undefined) node.start()
        else node.start(0, c.from, c.long)
      })
      .catch(() => {})
    return true
  }
  /** Follows the plane of the courier. The drowned bells of the first circle always sound from under water. */
  tick(G: GameState) {
    if (!this.after.bank || !this.filter || !G.run) return
    const w = inShaft({ G, R: G.run } as S)
    const s = w?.a.s
    const deep = s?.on != null && kit.Descent.rowAt(s.on).anchor && kit.Descent.circle(s.on) === 0
    const f = !s ? 12000 : deep ? 670 : Math.min(12000, kit.Journey.scale(s) ** 4 * 12000)
    this.filter.frequency.setTargetAtTime(f, this.after.bank.ctx.currentTime, 0.1)
  }
}
