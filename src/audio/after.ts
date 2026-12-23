import { hiddenId } from '../afterfall/bosses.ts'
import { D } from '../afterfall/kit/rules.ts'
import { placeOf } from '../afterfall/looks.ts'
import { FORMS, isExtra, WORLD } from '../afterfall/state.ts'
import { CAPTIONS } from '../afterfall/words.ts'
import type { Content } from '../content/load.ts'
import type { GameEvent, GameState } from '../sim/types.ts'
import { AfterfallSound } from './afterfall.js'
import type { Caption, Mix } from './director.ts'
import type { Mode, VerticalAudio } from './verticalAudio.js'

/** A score of the expansion with everything its layers depend on. An empty id keeps the original music. */
export interface Spot { id: string; room: string | null; boss: boolean; rescues: number; pigments: number | null } // prettier-ignore
/** Measured so that both libraries sit at the same loudness: the originals are attenuated inside their own buses. */
const LEVEL = { music: 0.22, effects: 0.7, ambience: 0.4 }
const CAP = 24
const square = (v: number) => (v / 100) ** 2
/** Sounds of abilities, which have no cue of their own, borrowed from the closest material. */
const ABILITY: Record<string, string> = { frost: 'ice', draft: 'moth', drain: 'splash', weight: 'swap', chain: 'grapple', ink: 'page', cut: 'rail', truth: 'window' } // prettier-ignore
/** First words of an expansion event and the cue that answers it. */
const CUE: Record<string, string> = {
  swap: 'swap', 'parry.perfect': 'parry', 'parry.good': 'parry', brace: 'parry', perfect: 'perfect', execute: 'grapple', 'execute.strike': 'execute',
  reel: 'grapple', 'reel.none': 'power.fail', 'power.fail': 'power.fail', 'power.none': 'power.fail', 'form.fail': 'power.fail', 'form.safe': 'power.fail', rescue: 'rescue',
  seal: 'stamp', latch: 'stamp', garden: 'stamp', trophy: 'stamp', 'event.win': 'stamp', 'event.stamp': 'stamp', lift: 'lift', hidden: 'window', note: 'page',
  weight: 'swap', page: 'page', law: 'page', 'puzzle.reset': 'power.fail', 'puzzle.end': 'power.fail', 'floor.reset': 'power.fail', flood: 'splash', hunt: 'parry', feather: 'moth',
  'boss.parried': 'parry', 'dummy.parry': 'parry', 'spine.hit': 'page', 'spine.break': 'rail', cocoon: 'ice', plate: 'lift', spring: 'lift', wrap: 'window', loom: 'moth',
  rail: 'rail', spikes: 'rail', armor: 'rail', tack: 'swap', 'tech.land': 'rail', 'tech.reply': 'parry', 'tech.caught': 'grapple', legend: 'window', 'spill.back': 'stamp',
  ability: 'window', desk: 'page', super: 'execute', pollen: 'moth', 'door.wrong': 'power.fail', mode: 'stamp',
} // prettier-ignore
/** Dangers of a room that warn with the original warning sound. */
const ALERT = new Set(['reef.warn', 'ink.warn', 'thorn.warn', 'life.warn', 'merge.warn', 'pupil', 'puzzle.soon', 'silence.alarm']) // prettier-ignore

/** What a place should sound like. */
export function spotOf(C: Content, G: GameState): Spot {
  const R = G.run!
  const none: Spot = { id: '', room: null, boss: false, rescues: 0, pigments: null }
  const p = R.af && G.af ? placeOf(C, R, R.ord) : null
  if (!p) return none
  if (p.hidden) return { ...none, id: p.hidden, room: p.world, boss: true }
  if (p.annex === 'bellspring') return { ...none, room: 'cistern' }
  if (p.world === 'station') return { ...none, id: 'station', room: 'station', rescues: G.af!.p.letters.length }
  if (!WORLD[p.world]) return none
  return { ...none, id: p.world, room: p.world, pigments: p.world === 'color' ? (R.af!.fx?.q.bits ?? 0) : null }
}

/** Plays the supplied music, ambience and effects of the expansion beside the original transport. */
export class AfterAudio {
  bank: AfterfallSound | null = null
  private base: VerticalAudio | null = null
  private readonly root: string
  private readonly caption: (c: Caption) => void
  spot: Spot = { id: '', room: null, boss: false, rescues: 0, pigments: null }
  private mode: Mode = 'explore'
  private mixed = ''
  private takes = 0
  private was: { key: string; t: number; landed: boolean } | null = null
  private quiet = 0
  private lastForm = ''
  /** How dense the fight is and how much of it is left. Only the living world listens to it. */
  private fight: { drums: number; lead: number } | null = null
  private foes = { key: '', n: 0 }
  private last = 0
  /** Set while a story scene or the music room owns the music. */
  held = ''
  rumble: (strength: number, ms: number) => void = () => {}
  constructor(root: string, caption: (c: Caption) => void) {
    this.root = root
    this.caption = caption
  }
  async attach(base: VerticalAudio, mix: Mix) {
    const bank = await AfterfallSound.load(
      base.context,
      this.root,
      (h) => {
        const text = this.said
        this.caption({
          key: 'after',
          text: text || h.text,
          x: h.direction === 'left' ? -14 : h.direction === 'right' ? 14 : 0,
        })
      },
      (s, ms) => this.rumble(s, ms),
    )
    // Overlapping stems and effects can add up, so the sum passes a quiet safety limiter.
    const limit = base.context.createDynamicsCompressor()
    limit.threshold.value = -2
    limit.knee.value = 0
    limit.ratio.value = 20
    limit.attack.value = 0.002
    limit.release.value = 0.12
    bank.buses.master!.disconnect()
    bank.buses.master!.connect(limit)
    limit.connect(base.context.destination)
    this.base = base
    this.bank = bank
    this.volumes(mix)
  }
  private said = ''
  volumes(m: Mix) {
    const b = this.bank
    if (!b) return
    b.level('master', m.mute ? 0 : square(m.master))
    b.level('music', LEVEL.music * square(m.music))
    b.level('effects', LEVEL.effects * square(m.effects))
    b.level('ambience', LEVEL.ambience * square(m.ambience))
    b.level('rumble', (m.rumble ?? 40) / 100)
  }
  has(id: string) {
    return !!this.bank?.score.some((c) => c.id === id)
  }

  // Music

  private levels(s: Spot, hp: number, engaged: boolean): number[] {
    if (s.id === 'station') return [1, +(s.rescues >= 3), +(s.rescues >= 6), +(s.rescues >= 9)]
    if (s.boss && this.mode === 'win') return [1, 0, 1, 0]
    if (s.boss && this.fight && s.id === 'god' && hp <= 0.1) {
      // The choir goes out one voice after another, until only a heart is left.
      this.last ||= performance.now()
      const n = Math.floor((performance.now() - this.last) / (this.beat * 1000))
      return [+(n < 3), +(n < 2), +(n < 1), 0]
    }
    this.last = 0
    if (s.boss) return [1, +engaged * (this.fight?.drums ?? 1), +(hp <= 0.65), +(hp <= 0.3)]
    // The Colorless Kingdom gives one instrument back for every pigment.
    if (s.pigments !== null) return [1, s.pigments & 1, (s.pigments >> 1) & 1, (s.pigments >> 2) & 1]
    if (this.fight && this.mode === 'combat') return [1, this.fight.drums, this.fight.lead, 1]
    return { explore: [1, 1, 1, 0], combat: [1, 1, 1, 1], boss: [1, 1, 1, 1], rest: [1, 0, 0.6, 0], win: [1, 0, 1, 0] }[this.mode] // prettier-ignore
  }
  private report(G: GameState): [number, boolean] {
    const b = G.run?.boss
    const h = G.run?.af?.hb
    return b && h ? [Math.max(0, b.hp) / b.max, h.mode !== 'intro' && h.mode !== 'dead'] : [1, false]
  }
  /** Starts the score of a place. Returns false when the original music belongs here. */
  async enter(s: Spot, mode: Mode, G: GameState): Promise<boolean> {
    const b = this.bank
    if (!b || this.held) return false
    const old = this.spot
    this.spot = s
    this.mode = mode
    if (s.room !== old.room) void b.ambience(s.room).catch(() => {})
    if (!s.id) {
      if (old.id) b.stop(0.4)
      this.mixed = ''
      return false
    }
    const levels = this.levels(s, ...this.report(G))
    if (s.id === old.id && b.current?.cue.id === s.id) {
      this.blend(levels)
      return true
    }
    this.mixed = levels.join()
    try {
      await b.play(s.id, levels)
    } catch {
      this.spot = { ...s, id: '' }
      return false
    }
    // Something may have changed while the stems were being decoded.
    if (this.spot === s && G.run) this.blend(this.levels(s, ...this.report(G)))
    return true
  }
  private blend(levels: number[]) {
    if (levels.join() === this.mixed) return
    this.mixed = levels.join()
    this.bank?.mix(levels)
  }
  set(mode: Mode, G: GameState | null) {
    this.mode = mode
    if (this.spot.id && G?.run && !this.held) this.blend(this.levels(this.spot, ...this.report(G)))
  }
  leave(seconds: number) {
    const b = this.bank
    if (!b) return
    if (this.spot.id) b.stop(seconds)
    if (this.spot.room) void b.ambience(null)
    this.spot = { id: '', room: null, boss: false, rescues: 0, pigments: null }
    this.mixed = ''
    b.silence(false)
    this.quiet = 0
  }
  /** Music of an illustrated scene. The endings use one, two and four instruments. */
  async scene(id: string): Promise<void> {
    const b = this.bank
    if (!b) return
    this.held = id
    void b.ambience(null)
    b.silence(false)
    await b.play(id === 'seal' ? 'station' : id, id === 'seal' ? [1, 0, 0, 0] : [1, 1, 1, 1]).catch(() => {})
  }
  /** Seconds of one beat of the present score. */
  get beat() {
    return 60 / (this.bank?.current?.cue.bpm ?? 80)
  }
  /** Four beats of nothing before the last picture closes. */
  hold() {
    this.bank?.silence(true)
  }
  release() {
    if (!this.held) return
    this.held = ''
    this.bank?.stop(0.4)
    this.bank?.silence(false)
    this.spot = { id: '', room: null, boss: false, rescues: 0, pigments: null }
    this.mixed = ''
  }

  // Effects

  private pan(x: number) {
    return Math.max(-1, Math.min(1, x / 14))
  }
  /** One voice limit covers both libraries. Distant ambience and steps give way first. */
  get full() {
    const b = this.bank
    return !!b && !!this.base && this.base.status().voices + b.voices.length >= CAP
  }
  effect(id: string, x = 0, words = '') {
    const b = this.bank
    if (!b) return
    if (this.full) {
      const low = b.voices.find((v) => v.rank < 2)
      if (low) low.node.stop()
      else if (!/warn|^event/.test(id)) return
    }
    this.said = words
    void b.effect(id, this.pan(x), this.takes++).catch(() => {})
    this.said = ''
  }
  /** Decodes the sounds of the next encounter before it begins. */
  warm(G: GameState, C: Content) {
    const b = this.bank
    const R = G.run
    if (!b || !R?.af) return
    const ids = ['swap', 'parry', 'perfect', 'grapple', 'execute', 'power.fail', 'stamp']
    for (const w of new Set([R.weapon as string, R.af.s.reserve]))
      if (w) for (const k of ['swing', 'contact', 'miss']) for (const n of [1, 2, 3]) ids.push(`weapon.${w}.${k}.${n}`)
    const p = placeOf(C, R, R.ord)
    if (p?.hidden)
      for (const m of D.bosses.find((q) => q.id === p.hidden)!.moves)
        ids.push(`pattern.${m}.warn`, `pattern.${m}.contact`)
    if (p && WORLD[p.world]) ids.push(`power.${p.world}`)
    if (G.af?.form) ids.push(`form.${G.af.form}.enter`, `form.${G.af.form}.exit`)
    void b.prepare(ids).catch(() => {})
  }
  /** Plays the expansion's answer to an event. Returns true when the original sound must stay out. */
  react(e: GameEvent, G: GameState, alert: (x: number, ticks: number) => void, chime: (x: number) => void): boolean {
    const R = G.run
    if (!this.bank || !R?.af) return false
    const w = R.weapon as string
    switch (e.kind) {
      case 'strike':
        return isExtra(w)
      case 'hit':
        if (e.n <= 0 || !isExtra(w)) return false
        this.effect(`weapon.${w}.contact`, e.x)
        return true
      case 'telegraph':
        if (hiddenId(R.boss) && CAPTIONS[e.id]) {
          this.effect(`pattern.${e.id}.warn`, e.x, CAPTIONS[e.id])
          return true
        }
        if (e.id === 'hunter' || e.id === 'feather') alert(e.x, e.n)
        return false
      case 'release':
        if (!hiddenId(R.boss) || !CAPTIONS[e.id]) return false
        this.effect(`pattern.${e.id}.contact`, e.x)
        return true
      case 'af':
        break
      default:
        return false
    }
    const [a, b = '', c = ''] = e.id.split('.')
    if (ALERT.has(e.id)) alert(e.x, e.n || 60)
    else if (a === 'puzzle' && b === 'step') chime(e.x)
    else if (a === 'spill' && !b) chime(e.x)
    else if (a === 'form' && FORMS.includes(b as never)) {
      this.lastForm = b
      this.effect(`form.${b}.enter`, e.x)
    } else if (a === 'form' && b === 'end') this.lastForm && this.effect(`form.${this.lastForm}.exit`, e.x)
    else if (a === 'power' && WORLD[b]) this.effect(`power.${b}`, e.x)
    else if (a === 'power' && ABILITY[b]) this.effect(ABILITY[b], e.x)
    else if (a === 'event' && !c && b !== 'win' && b !== 'stamp' && b !== 'over')
      this.effect(`event.${b}`, 0, D.events.find((v) => v.id === b)?.warning ?? '')
    else if (a === 'super' && b === 'pulse') this.effect(`weapon.${w}.contact`, e.x)
    else if (a === 'puzzle' && !CUE[e.id]) this.effect('window', e.x)
    else {
      const cue = CUE[`${a}.${b}`] ?? CUE[a!]
      if (cue && !(a === 'reel' && b === 'end') && !(a === 'guard') && !(a === 'lift' && b === 'end') && !(a === 'event' && b === 'over'))
        this.effect(cue, e.x)
    } // prettier-ignore
    return false
  }
  /** Swings start with the active frames, and a miss is only heard when an attack closes without a target. */
  tick(G: GameState, C: Content, music: (k: number) => void) {
    const R = G.run!
    if (!this.bank || !R.af) return
    const at = R.p.atk
    const old = this.was
    const w = R.weapon as string
    if (at) {
      const m = C.moves[at.key]
      const from = old && old.key === at.key && old.t <= at.t ? old.t : -1
      if (m && isExtra(w) && from < m.windup && at.t >= m.windup) this.effect(`weapon.${w}.swing`, R.p.x)
      if (m && from >= 0 && from < m.windup + m.active && at.t >= m.windup + m.active && !at.landed)
        this.effect(`weapon.${w}.miss`, R.p.x)
      this.was = { key: at.key, t: at.t, landed: at.landed }
    } else this.was = null
    this.fight = null
    if (R.af.lw) {
      const alive = R.foes.filter((f) => f.ord === R.ord && f.hp > 0 && f.kind !== 'fly').length
      const key = `${R.id}${R.ord}`
      if (this.foes.key !== key || alive > this.foes.n) this.foes = { key, n: Math.max(1, alive) }
      // Twelfths are fine enough, and the mix moves with the beat instead of every blow.
      this.fight = {
        drums: 0.25 + 0.75 * (Math.min(12, R.af.s.combo) / 12),
        lead: Math.ceil((4 * alive) / this.foes.n) / 4,
      }
    }
    if (
      this.spot.boss ||
      this.spot.pigments !== null ||
      this.spot.id === 'station' ||
      (this.fight && this.mode === 'combat' && R.act % 12 === 0)
    ) {
      const s = this.spot
      if (s.pigments !== null) s.pigments = R.af.fx?.q.bits ?? s.pigments
      if (s.id === 'station') s.rescues = G.af!.p.letters.length
      this.blend(this.levels(s, ...this.report(G)))
    }
    // The Silence takes the music away over two seconds and gives it back the same way.
    const hush = R.af.ev?.id === 'silence' && R.af.ev.state === 'on'
    const to = hush ? 1 : 0
    if (this.quiet !== to) {
      if (this.quiet === 1 - to) this.bank.silence(hush)
      this.quiet = Math.max(0, Math.min(1, this.quiet + (hush ? 1 : -1) / 240))
      if (R.act % 4 === 0 || this.quiet === to) music(1 - this.quiet)
    }
  }
}
