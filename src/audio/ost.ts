import { giantAt } from '../abyss/road/giants.ts'
import type { Content } from '../content/load.ts'
import { geoFor } from '../sim/kit.ts'
import type { GameState } from '../sim/types.ts'
import type { AfterAudio } from './after.ts'
import type { Caption } from './director.ts'
import { apart, TRACKS, type Key, type TrackId } from './tracks.ts'

/** What the music should feel like at this moment. */
export type Mood = 'calm' | 'uneasy' | 'fight' | 'chase' | 'giant' | 'boss' | 'last' | 'rest' | 'secret'
/** A piece of the soundtrack, or an empty text for the older score that was composed for the place. */
export type Slot = TrackId | ''
interface Place { key: Key; calm: readonly Slot[]; uneasy: Slot; fight: Slot; giants: readonly [Slot, Slot]; boss: Slot; last?: Slot; rest: Slot } // prettier-ignore

/**
 * Every place climbs through neighbours: quiet pieces that follow one another, one that grows uneasy, one for a fight.
 * `key` is the key of the older score, `giants` are the two that stand and fight. A giant that hunts has its own piece.
 */
export const SCORE: Record<string, Place> = {
  surface: { key: 'D', calm: ['c01', ''], uneasy: 'm05', fight: 'c11', giants: ['c12', 'm12'], boss: 'c12', rest: 'c10' },
  limbo: { key: 'Dm', calm: ['c06', '', 'm06'], uneasy: 'm05', fight: 'c11', giants: ['', 'm12'], boss: 'c12', rest: 'c10' },
  lust: { key: 'Am', calm: ['c08', '', 'c02'], uneasy: 'c05', fight: 'c11', giants: ['', 'c12'], boss: 'm12', rest: 'm10' },
  gluttony: { key: 'Cm', calm: ['m01', '', 'm03'], uneasy: 'm08', fight: 'm11', giants: ['m12', ''], boss: 'c12', rest: 'c10' },
  greed: { key: 'Em', calm: ['c04', '', 'm10'], uneasy: 'm07', fight: 'c11', giants: ['', 'c12'], boss: 'm12', rest: 'c10' },
  wrath: { key: 'Bm', calm: ['c01', '', 'm03'], uneasy: 'm08', fight: 'c11', giants: ['c12', ''], boss: 'm15', rest: 'm10' },
  heresy: { key: 'Fm', calm: ['c07', '', 'm04'], uneasy: 'c05', fight: 'm11', giants: ['', 'c12'], boss: 'm12', rest: '' },
  violence: { key: 'Dm', calm: ['c03', '', 'c08'], uneasy: 'm05', fight: 'c11', giants: ['m12', ''], boss: 'm15', rest: 'c10' },
  fraud: { key: 'Gm', calm: ['m07', '', 'm13'], uneasy: 'c05', fight: 'm11', giants: ['', 'm12'], boss: 'c12', rest: 'm10' },
  treachery: { key: 'Bbm', calm: ['c13', '', 'c16'], uneasy: 'm08', fight: 'm14', giants: ['c12', ''], boss: 'm15', rest: '' },
  nadir: { key: 'Dm', calm: ['c14', ''], uneasy: 'm14', fight: 'm11', giants: ['c12', 'm12'], boss: 'c15', last: 'c20', rest: 'c10' },
  refraction: { key: 'D', calm: ['', 'c08'], uneasy: 'c05', fight: 'c11', giants: ['c12', 'm12'], boss: 'm15', rest: 'c10' },
  tidal: { key: 'Em', calm: ['', 'c06'], uneasy: 'm08', fight: 'm11', giants: ['c12', 'm12'], boss: 'm12', rest: 'm10' },
  echo: { key: 'Am', calm: ['', 'c13'], uneasy: 'm05', fight: 'c11', giants: ['c12', 'm12'], boss: 'c20', rest: 'c10' },
  reaper: { key: 'C#m', calm: [''], uneasy: '', fight: '', giants: ['m20', 'm20'], boss: 'm20', rest: '' },
} // prettier-ignore
/** Pieces that belong to a kind of moment and not to one circle. */
export const SECRET: readonly Slot[] = ['c13', 'm13']
export const CHASE: readonly Slot[] = ['m14', 'c11']
export const STORY = {
  title: ['c02', 'm02', '', 'c01', 'm01'],
  credits: ['c19', 'm19'],
  won: ['c17', 'm17'],
  dead: ['c18', 'm18'],
  letter: ['c18'],
  chorus: ['c17'],
  rest: ['m17'],
} as const satisfies Record<string, readonly Slot[]>
export type StoryId = keyof typeof STORY
/** Who speaks. Two of them are funny, the others have lost something. */
export const TALK: Record<string, TrackId> = {
  'limbo.pilgrim': 'm16', 'lust.pilgrim': 'c16', 'gluttony.pilgrim': 'c09', 'greed.pilgrim': 'm09', 'wrath.pilgrim': 'm16', 'heresy.pilgrim': 'c16',
  'violence.pilgrim': 'm16', 'fraud.pilgrim': 'c09', 'treachery.pilgrim': 'c16', 'treachery.courier': 'm16', 'nadir.camps': 'c16', 'nadir.parting': 'm16', 'school.master': 'm16',
} // prettier-ignore

/** Loudness each mood should have, measured against the older scores. */
const LOUD: Record<Mood | 'story', number> = { calm: -28.5, uneasy: -28, fight: -26.5, chase: -26, giant: -26, boss: -25.5, last: -25, rest: -30, secret: -29, story: -27 } // prettier-ignore
/** The music bus of the expansion, which this player shares, lowers everything by this much. */
const BUS = 13.15
/** Seconds of the change into a mood. Danger arrives quickly and leaves slowly. */
const FADE: Record<Mood, number> = { calm: 7, uneasy: 5, fight: 1.6, chase: 1.6, giant: 1.3, boss: 1.1, last: 2.4, rest: 4, secret: 5 } // prettier-ignore
const GREAT = new Set<Mood>(['chase', 'giant', 'boss', 'last'])
/** Ticks of silence after a great fight, before the place finds its voice again. */
const RELIEF = 600
/** Seconds for which the older score of a place takes its turn. */
const TURN = 210

/** How much danger there is now, from 0 to 1. */
export function threat(G: GameState): number {
  const R = G.run!
  const p = R.p
  let hot = 0
  let near = 0
  for (const f of R.foes) {
    if (f.hp <= 0 || f.kind === 'fly' || f.tag === 'perch' || f.tag === 'flock') continue
    if (Math.abs(f.x - p.x) > 18 || Math.abs(f.y - p.y) > 13) continue
    near++
    if (f.mode === 'tell' || f.mode === 'act' || f.mode === 'recover') hot++
  }
  let t = hot ? Math.min(0.95, 0.42 + 0.17 * (hot - 1)) : near > 2 ? 0.2 : 0
  const sin = R.af?.ab?.sin
  if (sin?.combat) t = Math.max(t, near > 1 ? 0.6 : 0.45)
  if (sin?.storm) t = Math.max(t, 0.6)
  if ((R.af?.s.combo ?? 0) >= 10) t = Math.max(t, 0.75)
  if (R.rooms[R.ord]?.lock === 1) t = Math.max(t, 0.9)
  if (t > 0.3 && R.hp <= 1) t += 0.2
  return Math.min(1, t)
}

/** One opponent makes the music uneasy, two make it a fight. Follows the danger slowly, so that the music neither jumps at one bat nor falls asleep between two waves. */
export class Tension {
  heat = 0
  level: 0 | 1 | 2 = 0
  private since = 1e9
  step(t: number): 0 | 1 | 2 {
    this.heat += (t - this.heat) / (t > this.heat ? 260 : 1080)
    this.since++
    const up = this.heat >= 0.54 ? 2 : this.heat >= 0.27 ? 1 : 0
    if (up > this.level) {
      this.level = up
      this.since = 0
    } else if (this.since > 1440 && this.heat < (this.level === 2 ? 0.42 : 0.12) && this.level) {
      this.level = (this.level - 1) as 0 | 1
      this.since = 0
    }
    return this.level
  }
  /** A closed gate or a guardian leaves no doubt. */
  jump(heat: number) {
    this.heat = Math.max(this.heat, heat)
  }
  calm() {
    this.heat = 0
    this.level = 0
    this.since = 1e9
  }
}

/** Mood of the present moment. `level` is what `Tension` made of the danger. */
export function moodOf(G: GameState, role: string, level: 0 | 1 | 2): Mood {
  const R = G.run!
  const b = R.boss
  if (b && b.mode !== 'dead') return b.id === 'nadir' && b.hp <= b.max / 3 ? 'last' : 'boss'
  const titan = R.af?.ab?.sin?.titan
  if (titan) return titan.out || giantAt(titan.row)?.role === 'pursuit' ? 'chase' : 'giant'
  if (R.af?.side.startsWith('rd.rest.')) return 'rest'
  if (level === 2) return 'fight'
  const side = R.af?.side ?? ''
  if (side.startsWith('rd.hidden.')) return 'secret'
  if (role === 'sanctuary') return 'rest'
  // Before a guardian and during a trial nobody is at ease.
  if (level || (role === 'boss' && !b) || side.startsWith('rd.trial.')) return 'uneasy'
  return 'calm'
}
/** Pieces for a mood, in the order in which they follow each other. */
export function listOf(world: string, mood: Mood, form = 0): readonly Slot[] {
  const s = SCORE[world] ?? SCORE.surface!
  switch (mood) {
    case 'secret':
      return SECRET
    case 'chase':
      return CHASE
    case 'giant':
      return [s.giants[form % 2]!]
    case 'last':
      return [s.last ?? s.boss]
    case 'calm':
      return s.calm
    default:
      return [s[mood]]
  }
}
/** When the new piece begins inside a change, as a share of it. Keys that would clash hardly overlap. */
export const lag = (a: Key | null, b: Key | null) => (!a || !b ? 0 : [0, 0, 0.2, 0.45, 0.6, 0.6, 0.6][apart(a, b)]!)

interface Program { key: string; list: readonly Slot[]; mood: Mood | 'story'; world: string; own?: (on: boolean) => void } // prettier-ignore
/** Where a piece begins: at its first sound, at its first full bar, or where it was left. */
type From = 'start' | 'hot' | 'on'
interface Deck { id: TrackId; el: HTMLAudioElement; source: AudioNode; gain: GainNode; out: number } // prettier-ignore

/**
 * The soundtrack. One piece plays at a time, and every change is a fade from one piece into the next. The older score
 * of a circle runs on underneath with its music turned down, takes its turn in the list, and stands in when a file is
 * missing. Pieces are streamed, so a whole one never lies in memory as raw sound.
 */
export class Ost {
  /** What sounds now, or an empty text while another library plays. */
  now: Slot = ''
  /** Present once the list of files was found. */
  found = false
  private wanted = true
  private readonly root: string
  private readonly after: AfterAudio
  private readonly caption: (c: Caption) => void
  private prog: Program | null = null
  private live: Deck | null = null
  private decks: Deck[] = []
  private readonly turn = new Map<string, number>()
  private readonly left = new Map<TrackId, number>()
  private readonly files = new Map<TrackId, Promise<string>>()
  private veils: { gain: GainNode; low: number }[] = []
  private open = true
  private ticket = 0
  private since = 0
  private world = ''
  private mood: Mood = 'calm'
  private readonly tension = new Tension()
  private relief = 0
  private held = false
  /** Who has stopped the player: the window without focus, the music room, or both. */
  private readonly stops = new Set<'window' | 'room'>()
  private timer: ReturnType<typeof setInterval> | undefined
  constructor(root: string, after: AfterAudio, caption: (c: Caption) => void) {
    this.root = root
    this.after = after
    this.caption = caption
  }
  /** Looks for the files. `music` and `air` are the nodes behind which the older score of a circle can fall silent. */
  async attach(music: GainNode | null, air: GainNode | null) {
    if (music) this.veils.push({ gain: music, low: 0 })
    if (air) this.veils.push({ gain: air, low: 0.5 })
    try {
      const r = await fetch(`${this.root}index.json`)
      const list = ((await r.json()) as { files: string[] }).files
      this.found = r.ok && (Object.keys(TRACKS) as TrackId[]).every((id) => list.includes(`${id}.mp3`))
    } catch {
      this.found = false
    }
    if (this.found && !this.timer) this.timer = setInterval(() => this.watch(), 250)
  }
  /** Can be switched off in the settings, and then every place keeps its older score. */
  get on() {
    return this.wanted
  }
  set on(v: boolean) {
    if (v === this.wanted) return
    this.wanted = v
    if (!v) this.leave(0.6)
  }
  get ready() {
    return this.found && this.wanted && !!this.after.bank
  }
  private get ctx() {
    return this.after.bank!.ctx
  }

  // What to play

  /** The courier stands in a place whose music this player leads. */
  place(world: string, G: GameState, C: Content) {
    if (!this.ready || this.held) return
    if (this.world !== world) this.tension.calm()
    this.world = world
    this.consider(G, C)
  }
  /** Another library has the present room. */
  away(seconds = 1.2) {
    if (!this.held && this.world) this.leave(seconds)
  }
  /** Called once per tick. A page that talks has closed by then. */
  tick(G: GameState, C: Content) {
    if (!this.world || !this.ready || this.held) return
    const danger = threat(G)
    if (G.run!.rooms[G.run!.ord]?.lock === 1) this.tension.jump(0.7)
    this.tension.step(danger)
    this.consider(G, C)
  }
  private consider(G: GameState, C: Content) {
    const R = G.run!
    const role = geoFor(C, R, R.ord)?.room.role ?? 'shaft'
    const road = R.af?.ab?.sin?.road
    const id = road?.live?.id ?? ''
    const sheet = id.startsWith('verse.') ? Number(id.slice(6)) : -1
    // Pair each recovered page with a selection from the game's own soundtrack.
    const alternative: Slot | undefined =
      id === 'redpost' ? 'c07' : (['c13', 'c02', 'm08', 'c03', 'c19', 'm04', 'c11', 'c17', 'c20'] as Slot[])[sheet]
    const duel = !!alternative && R.foes.some((f) => f.tag === 'road' && f.seq === 0 && f.hp > 0)
    const mood = duel ? 'boss' : moodOf(G, role, this.tension.level)
    const was = this.mood
    this.mood = mood
    if (GREAT.has(was) && !GREAT.has(mood) && this.prog?.mood === was) {
      // The fight is over. Its music goes, and for some seconds nothing answers.
      this.tension.calm()
      this.relief = RELIEF
      for (const id of SCORE[this.world]?.calm ?? []) if (id) this.left.delete(id)
      if (this.now) this.quiet(2.8)
    }
    if (this.relief > 0) {
      this.relief--
      if (mood !== 'fight' && !GREAT.has(mood)) return
      this.relief = 0
    }
    const form = R.af?.ab?.sin?.titan?.form ?? 0
    const list = alternative && (duel || sheet === 7) ? [alternative] : listOf(this.world, mood, form)
    const key = `${mood}:${list.join()}`
    if (this.prog?.key === key) return
    const before = this.prog?.mood
    this.ask({ key, list, mood, world: this.world }, FADE[mood], mood === 'fight' || GREAT.has(mood) ? (this.left.has(list[0] as TrackId) && mood === 'fight' ? 'on' : 'hot') : 'on') // prettier-ignore
    // The pieces that may be needed next lie ready before they are.
    if (before !== mood)
      for (const m of ['uneasy', 'fight'] as const) {
        const id = listOf(this.world, m)[0]
        if (id) void this.file(id).catch(() => {})
      }
  }
  /** Somebody speaks. The first tick after the page has closed brings the place back. */
  talk(id: string) {
    const t = TALK[id]
    if (!t || !this.world || !this.ready || this.held) return
    this.ask({ key: `talk:${id}`, list: [t], mood: 'rest', world: this.world }, 2, 'start')
  }
  /** Pieces around the descent. Each visit begins with the next one. */
  story(id: StoryId, own?: (on: boolean) => void): boolean {
    if (!this.ready) return false
    const key = `story:${id}`
    const list = STORY[id].filter((t) => t || own)
    this.world = ''
    if (this.prog?.key !== key) this.turn.set(key, (this.turn.get(key) ?? -1) + 1)
    this.ask({ key, list, mood: 'story', world: '', ...(own ? { own } : {}) }, 2, 'start')
    return true
  }
  /** Ends a piece of the story, and nothing else. */
  unstory() {
    if (this.prog?.mood === 'story' && this.prog.key !== 'story:title') this.leave(0.8)
  }
  /** The music room takes the player, or gives it back with an empty id. */
  show(id: string) {
    this.held = !!id
    this.stops.delete('room')
    this.world = ''
    if (id in TRACKS) this.ask({ key: `room:${id}`, list: [id as TrackId], mood: 'story', world: '' }, 1.2, 'start')
    else this.leave(0.4)
  }
  leave(seconds: number) {
    this.world = ''
    this.relief = 0
    this.tension.calm()
    this.drop()
    this.quiet(seconds)
    // The older libraries fade out by themselves. The veil lifts when they are silent.
    this.veil(true, 0.05, seconds + 0.6)
  }
  private drop() {
    this.prog?.own?.(false)
    this.prog = null
  }
  private ask(p: Program, seconds: number, from: From) {
    this.drop()
    this.prog = p
    this.go(seconds, from)
  }
  private go(seconds: number, from: From) {
    const p = this.prog!
    void this.play(p, p.list[(this.turn.get(p.key) ?? 0) % p.list.length]!, seconds, from)
  }
  /** The present piece comes to its end, or the older score has had its turn. */
  private next() {
    const p = this.prog
    if (!p) return
    if (p.list.length < 2) return void (this.now && this.play(p, this.now, 2.5, 'hot', true))
    this.turn.set(p.key, ((this.turn.get(p.key) ?? 0) + 1) % p.list.length)
    this.go(6, 'start')
  }
  private watch() {
    if (!this.prog || this.stops.size || this.ctx.state !== 'running') return
    const d = this.live
    if (d ? d.el.currentTime > TRACKS[d.id].out - 4 : !this.now && this.prog.list.length > 1 && this.since && this.ctx.currentTime - this.since > TURN) this.next() // prettier-ignore
  }

  // How it sounds

  private file(id: TrackId): Promise<string> {
    let f = this.files.get(id)
    if (!f) {
      f = fetch(`${this.root}${id}.mp3`).then(async (r) => {
        if (!r.ok) throw new Error(id)
        return URL.createObjectURL(await r.blob())
      }) // prettier-ignore
      f.catch(() => this.files.delete(id))
    } else this.files.delete(id)
    this.files.set(id, f)
    // Packed pieces are small, and eight of them cover a circle with its fights.
    for (const [old, url] of this.files) {
      if (this.files.size <= 8) break
      if (old === id || this.decks.some((d) => d.id === old)) continue
      this.files.delete(old)
      void url.then((u) => URL.revokeObjectURL(u)).catch(() => {})
    }
    return f
  }
  private async play(p: Program, id: Slot, seconds: number, from: From, again = false) {
    const mine = ++this.ticket
    this.since = 0
    if (!id) {
      const was = this.live && TRACKS[this.live.id].key
      this.quiet(seconds)
      this.since = this.ctx.currentTime
      this.own(p, true, seconds * 0.8, seconds * lag(was, SCORE[p.world]?.key ?? null))
      return
    }
    // Nothing of the older score may slip out while the first piece of a place is being opened.
    if (!this.live && this.now === '' && p.world && this.open && !this.audible) this.veil(false, 0.04)
    const t = TRACKS[id]
    let deck = again ? undefined : this.decks.find((d) => d.id === id && d.el.currentTime < t.out - 20)
    try {
      if (!deck) {
        const el = new Audio(await this.file(id))
        if (mine !== this.ticket) return
        el.preload = 'auto'
        const rest = this.left.get(id) ?? 0
        const at = from === 'hot' ? Math.max(t.in, t.hot - seconds * 0.7) : from === 'on' && rest && rest < t.out - 25 ? rest : t.in // prettier-ignore
        el.currentTime = at
        if (!this.stops.size) await el.play()
        if (mine !== this.ticket) return el.pause()
        const gain = this.ctx.createGain()
        gain.gain.value = 0
        const source = this.ctx.createMediaElementSource(el)
        source.connect(gain)
        gain.connect(this.after.bank!.buses.silence!)
        deck = { id, el, source, gain, out: 0 }
        this.decks.push(deck)
      }
    } catch {
      // A piece that cannot be opened leaves the word to the older score.
      if (mine !== this.ticket) return
      this.quiet(0.6)
      this.own(p, true, 0.6)
      return
    }
    const was = this.live ? TRACKS[this.live.id].key : this.audible ? (SCORE[p.world]?.key ?? null) : null
    const wait = seconds * lag(was, t.key)
    for (const d of this.decks) if (d !== deck && !d.out) this.lower(d, seconds)
    deck.out = 0
    this.live = deck
    this.now = id
    this.own(p, false, seconds)
    this.ramp(deck.gain, 10 ** ((LOUD[p.mood] - t.lufs + BUS) / 20), seconds * 0.75, wait)
    this.caption({ key: 'music', text: `♪ ${t.title}`, x: 0 })
  }
  /** The older score of the place can be heard. */
  private audible = false
  private own(p: Program, on: boolean, seconds: number, wait = 0) {
    this.audible = on
    if (p.own) p.own(on)
    else this.veil(on, seconds, wait)
  }
  private veil(open: boolean, seconds: number, wait = 0) {
    if (!this.after.bank) return
    this.open = open
    if (open && !this.prog) this.audible = false
    for (const v of this.veils) this.ramp(v.gain, open ? 1 : v.low, seconds, wait)
  }
  private quiet(seconds: number) {
    this.ticket++
    for (const d of this.decks) if (!d.out) this.lower(d, seconds)
    this.live = null
    this.now = ''
  }
  private lower(d: Deck, seconds: number) {
    this.left.set(d.id, d.el.currentTime)
    this.ramp(d.gain, 0, seconds)
    d.out = this.ctx.currentTime + seconds + 0.1
    const end = () => {
      if (!d.out) return
      const more = d.out - this.ctx.currentTime
      if (more > 0) return void setTimeout(end, more * 1000 + 60)
      d.el.pause()
      d.el.removeAttribute('src')
      d.el.load()
      d.source.disconnect()
      d.gain.disconnect()
      this.decks = this.decks.filter((q) => q !== d)
    }
    end()
  }
  /** A change of equal power from wherever the level is now. Short straight pieces can be interrupted at any point. */
  private ramp(g: GainNode, to: number, seconds: number, wait = 0) {
    const p = g.gain
    const t = this.ctx.currentTime
    const from = p.value
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t)
    else p.cancelScheduledValues(t)
    p.setValueAtTime(from, t + 0.001)
    if (wait) p.setValueAtTime(from, t + wait)
    for (let i = 1; i <= 12; i++) {
      const k = (i / 12) * (Math.PI / 2)
      p.linearRampToValueAtTime(to > from ? from + (to - from) * Math.sin(k) : to + (from - to) * Math.cos(k), t + wait + Math.max(0.03, seconds) * (i / 12)) // prettier-ignore
    }
  }
  /** The window lost its focus, or the music room pauses. */
  pause(by: 'window' | 'room' = 'window') {
    this.stops.add(by)
    for (const d of this.decks) d.el.pause()
  }
  resume(by: 'window' | 'room' = 'window') {
    if (!this.stops.delete(by) || this.stops.size) return
    for (const d of this.decks) void d.el.play().catch(() => {})
  }
  /** Titles for the music room: those of places that were reached, and of moments that go with them. */
  heard(past: ReadonlySet<string>, clears: number): { id: string; title: string }[] {
    if (!this.ready) return []
    const ids = new Set<Slot>([...STORY.title, ...STORY.dead, ...CHASE, 'c09', 'm09', 'c16', 'm16'])
    for (const [w, s] of Object.entries(SCORE)) if (past.has(w)) for (const id of [...s.calm, s.uneasy, s.fight, ...s.giants, s.boss, s.last ?? '', s.rest]) ids.add(id) // prettier-ignore
    if (past.size > 3) for (const id of SECRET) ids.add(id)
    if (clears) for (const id of [...STORY.credits, ...STORY.won, 'm20'] as const) ids.add(id)
    return (Object.keys(TRACKS) as TrackId[]).filter((id) => ids.has(id)).map((id) => ({ id: `ost.${id}`, title: `${TRACKS[id].title} · ${id[0] === 'c' ? 'Crimson Nocturne' : 'The Haunted Manor'}` })) // prettier-ignore
  }
  get length() {
    return this.now ? TRACKS[this.now].out : 0
  }
  /** For tests and tools: every piece with a level above nothing, the loudest first. */
  get sounding() {
    return this.decks.map((d) => ({ id: d.id, level: d.gain.gain.value, at: d.el.currentTime })).sort((a, b) => b.level - a.level) // prettier-ignore
  }
}
