import { D as AF } from '../afterfall/kit/rules.ts'
import { FLOOR, LOFT, STALLS } from '../afterfall/station.ts'
import type { Ask } from '../sim/hooks.ts'
import { strikeBox } from '../sim/combat.ts'
import { box, hitBox, HY, type S } from '../sim/kit.ts'
import { interact } from './kit/scenes.ts'
import { reaction, visit } from './kit/world.ts'
import { bump, put, tell } from './state.ts'
import type { Life, Live } from './types.ts'

export const STAGE = 7200
export const STAGES = ['work', 'meal', 'garden', 'talk', 'music', 'rest'] as const
export type Stage = (typeof STAGES)[number]
const SPEED = 2.6
const RIDE = 120
const LIFTS = [-20, 20]
export const RESIDENTS = AF.branches.map((b) => b.id)
export const NAMES: Record<string, string> = Object.fromEntries(AF.branches.map((b) => [b.id, b.rescue]))
export const TRAIN = 1440

export const stageOf = (i: number, tick: number): Stage => STAGES[((i % 6) + Math.floor(tick / STAGE)) % 6]!
interface At { x: number; y: number } // prettier-ignore
/** Where a resident wants to be during one stage. Nobody stands on a service. */
export function placeOf(i: number, stage: Stage): At {
  const s = STALLS.find((v) => v.branch === RESIDENTS[i])!
  const side = i % 2 ? 1 : -1
  switch (stage) {
    case 'work':
      return { x: s.x + side * 1.5, y: s.y }
    case 'meal':
      return { x: -4 + ((i % 3) - 1) * 1.3, y: FLOOR }
    case 'garden':
      return { x: -16 + side * (1 + (i % 3) * 0.4), y: LOFT }
    case 'talk':
      return { x: 4 + side * 0.9, y: FLOOR }
    case 'music':
      return { x: 16 + ((i % 4) - 1.5) * 0.9, y: LOFT }
    case 'rest':
      return { x: -8 + ((i % 3) - 1) * 1.2, y: LOFT }
  }
}
export interface Actor extends At { id: string; i: number; stage: Stage; face: 1 | -1; walk: boolean; lift: boolean } // prettier-ignore
/** Position of one resident at any moment of the day. It is computed, never stored, so a save cannot disagree with it. */
export function actorAt(i: number, tick: number): Actor {
  const stage = stageOf(i, tick)
  const to = placeOf(i, stage)
  const id = RESIDENTS[i]!
  const done = (x: number, y: number, face: number, walk: boolean, lift = false): Actor => ({ id, i, stage, x, y, face: face < 0 ? -1 : 1, walk, lift }) // prettier-ignore
  if (tick < STAGE) return done(to.x, to.y, i % 2 ? -1 : 1, false)
  const from = placeOf(i, stageOf(i, tick - STAGE))
  let t = (tick % STAGE) - i * 24
  if (t <= 0) return done(from.x, from.y, 1, false)
  const legs: [At, At, number][] = []
  const walk = (a: At, b: At) => legs.push([a, b, (Math.abs(b.x - a.x) / SPEED) * 120])
  if (from.y === to.y) walk(from, to)
  else {
    const lx = LIFTS.reduce((m, x) =>
      Math.abs(x - from.x) + Math.abs(x - to.x) < Math.abs(m - from.x) + Math.abs(m - to.x) ? x : m,
    )
    walk(from, { x: lx, y: from.y })
    legs.push([{ x: lx, y: from.y }, { x: lx, y: to.y }, RIDE])
    walk({ x: lx, y: to.y }, to)
  }
  for (const [a, b, n] of legs) {
    if (t < n) {
      const k = n ? t / n : 1
      return done(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, b.x - a.x || 1, a.y === b.y, a.y !== b.y)
    }
    t -= n
  }
  return done(to.x, to.y, i % 2 ? -1 : 1, false)
}
/** Everybody who was rescued, and nobody else. */
export const actors = (S: Pick<S, 'G' | 'R'>): Actor[] => {
  const got = S.G.af!.p.letters
  const t = S.R.af?.lw?.hub ?? 0
  return RESIDENTS.flatMap((id, i) => (got.includes(id) ? [actorAt(i, t)] : []))
}
/** Strangers cross the concourse every two stages, one in and one out. */
/** Weather behind the windows. It turns with every second stage: clear, rain, mist. Nothing of it comes inside. */
export const weather = (tick: number): 0 | 1 | 2 => (Math.floor(tick / (2 * STAGE)) % 3) as 0 | 1 | 2
export function strangers(tick: number): { x: number; face: 1 | -1 }[] {
  const t = tick % (2 * STAGE)
  const n = (30 / SPEED) * 120
  if (tick < STAGE || t >= n) return []
  const x = -24 + (SPEED * t) / 120
  return [{ x, face: 1 }, { x: -x - 2, face: -1 }]
} // prettier-ignore
export const nearest = (S: S, r = 1.6): Actor | null => {
  const { P } = S
  let best: Actor | null = null
  let bd = r
  for (const a of actors(S)) {
    const d = Math.hypot(P.x - a.x, P.y - HY - S.geo.top - a.y)
    if (d <= bd && !a.lift) {
      bd = d
      best = a
    }
  }
  return best
}

export const GREETINGS: Record<string, string> = {
  help: 'Stay by the fire awhile.', unease: 'Those eyes were different yesterday.', warm: 'We saved your chair.',
  signature: 'I could hear your weapon from the stairs.', respect: 'You came back without a scratch.', fear: 'Please leave the blade outside.',
  neutral: 'Someone you spared sent their thanks.', collector: 'I put the unusual things aside.', rush: 'You missed the kettle again.',
} // prettier-ignore
const ORDER = ['worry', 'unease', 'warm', 'signature', 'respect', 'fear', 'neutral', 'collector', 'rush'] as const
/** Eligible greetings in their fixed priority. Concern shares the line about the fire. */
export function greetings(S: Pick<S, 'G' | 'R'>, k: Life): string[] {
  const r = reaction(k.p, S.R.weapon)
  const on: Record<string, boolean> = { ...r, warm: S.G.af!.p.letters.length >= 6 }
  const out = ORDER.filter((id) => on[id]).map((id) => (id === 'worry' ? 'help' : id))
  return out.length ? out : r.help ? ['help'] : []
}

export function arriveHub(S: S, k: Life, a: Live) {
  a.hub = 0
  a.fed = false
  a.seat = null
  a.talk = ''
  a.targets = [0, 0, 0]
  if (k.fresh) {
    visit(k.p, a.run, 'station')
    k.fresh = false
    if (a.run.train) {
      a.train = TRAIN
      tell(S, 'train', 0, S.geo.top + FLOOR, k.p.arrivals === 0 ? 0 : k.p.passengers)
      k.p.arrivals++
    }
  } else {
    a.run.room = 'station'
    a.run.train = false
  }
  const list = greetings(S, k)
  if (list.length && actors(S).length) {
    const id = list[k.greet++ % list.length]!
    k.heard = id
    tell(S, `greet:${id}`)
  }
}

export interface Place { id: string; x: number; y: number; r: number } // prettier-ignore
export const PLACES: readonly Place[] = [
  { id: 'names', x: -18.2, y: LOFT, r: 1.4 },
  { id: 'plaque', x: -14, y: LOFT, r: 0.9 },
  { id: 'chamber', x: 12, y: LOFT, r: 1.5 },
  { id: 'back', x: 14.3, y: LOFT, r: 0.8 },
  { id: 'telescope', x: 18.9, y: LOFT, r: 1.4 },
  { id: 'window', x: 12, y: FLOOR, r: 1.6 },
]
export const TARGETS = [{ x: -13, y: 2 }, { x: -12, y: 3.4 }, { x: -11, y: 4.8 }] // prettier-ignore

const ask = (i: number, kind: string, x: number, y: number, p?: string): Ask => ({ i, kind, x, y, ...(p ? { p } : {}) })
export function hubPrompt(S: S, k: Life): Ask | null {
  const { P } = S
  let best: Ask | null = null
  let bd = Infinity
  PLACES.forEach((s, i) => {
    const d = Math.hypot(P.x - s.x, P.y - HY - S.geo.top - s.y)
    if (d > s.r || d >= bd) return
    const y = S.geo.top + s.y + 0.9
    let q: Ask | null = null
    if (s.id === 'names') q = S.G.af!.p.letters.length ? ask(900 + i, 'living.scene', s.x, y, 'names') : null
    else if (s.id === 'chamber') q = k.p.seen.includes('chamber') ? ask(900 + i, 'living.scene', s.x, y, 'chamber') : null
    else if (s.id === 'plaque') q = k.cards.includes('clue.garden') ? null : ask(900 + i, 'living.card', s.x, y, 'clue.garden')
    else if (s.id === 'back') q = k.cards.includes('clue.desk') ? null : ask(900 + i, 'living.card', s.x, y, 'clue.desk')
    else q = ask(900 + i, `living.${s.id}`, s.x, y)
    if (!q) return
    bd = d
    best = q
  })
  const who = nearest(S)
  if (!best && who) return ask(920 + who.i, 'living.talk', who.x, S.geo.top + who.y + 1, who.id)
  return best
} // prettier-ignore

export function stepHub(S: S, a: Live) {
  const { P } = S
  a.hub++
  if (a.train > 0) a.train--
  a.targets = a.targets.map((t) => Math.max(0, t - 1))
  const m = P.atk ? S.C.moves[P.atk.key]! : null
  if (!m || P.atk!.t < m.windup || P.atk!.t >= m.windup + m.active) return
  const area = strikeBox(S, m)
  TARGETS.forEach((t, i) => {
    if (a.targets[i] || !hitBox(area, box(t.x, S.geo.top + FLOOR + t.y, 0.8, 0.8))) return
    a.targets[i] = 180
    tell(S, 'target', t.x, S.geo.top + FLOOR + t.y, i + 1)
    if (a.targets.every((v) => v > 0)) tell(S, 'targets', P.x, P.y)
  })
}

/** Quiet actions that the leisure menu offers at this place. */
export interface Leisure { id: string; n?: number; group: 'self' | 'place'; why?: string } // prettier-ignore
export function leisure(S: S, k: Life, a: Live): Leisure[] {
  const out: Leisure[] = [
    { id: a.leis > 0 ? 'draw' : 'sheathe', group: 'self' },
    { id: 'look', group: 'self' }, { id: 'adjust', group: 'self' }, { id: 'inspect', group: 'self' }, { id: 'sit', group: 'self' },
    { id: 'journal', group: 'self', ...(k.p.letters.length ? {} : { why: 'No unsent letter yet.' }) },
  ] // prettier-ignore
  if (S.geo.room.id !== 'station') return out
  const s = STALLS.map((v) => ({ v, d: Math.hypot(S.P.x - v.x, S.P.y - HY - S.geo.top - v.y) })).sort((x, y) => x.d - y.d)[0]!
  if (s.d > 2.6) return out
  const add = (id: string, n?: number, why?: string) => out.push({ id, group: 'place', ...(n === undefined ? {} : { n }), ...(why ? { why } : {}) })
  switch (s.v.id) {
    case 'bell':
    case 'music':
      add('keys')
      break
    case 'desk':
      add('tea', undefined, nearest(S, 3) ? '' : 'Nobody is at the table.')
      break
    case 'garden':
      add('feed', undefined, a.fed ? 'They are full.' : '')
      break
    case 'residence':
      for (let i = 0; i < 9; i++) add('candle', i)
      for (let i = 0; i < 4; i++) add('rearrange', i)
      add('read')
      break
  }
  return out
} // prettier-ignore

/** Applies one leisure action. Returns a reason when it is not possible here. */
export function relax(S: S, k: Life, a: Live, id: string, n = 0): string {
  const ok = leisure(S, k, a).find((l) => l.id === id && (l.n ?? 0) === n)
  if (!ok) return 'This is not possible here.'
  if (ok.why) return ok.why
  switch (id) {
    case 'draw':
    case 'sheathe':
      a.leis = id === 'draw' ? 0 : 1
      break
    case 'sit':
      seatAt(S, k, a, nearest(S, 2.4))
      break
    case 'tea':
      seatAt(S, k, a, nearest(S, 3))
      interact(k.h, 'sit')
      break
    case 'feed':
      a.fed = true
      interact(k.h, 'feed')
      break
    case 'candle':
    case 'rearrange':
      interact(k.h, id, n)
      break
    case 'read':
      interact(k.h, 'read')
      break
    case 'keys':
      interact(k.h, 'bell')
      break
  }
  a.pose = id
  tell(S, `do:${id}`, S.P.x, S.P.y, n)
  return ''
}
function seatAt(S: S, k: Life, a: Live, who: Actor | null) {
  const key = who ? `res:${who.id}` : 'here'
  a.seat = { key, x: S.P.x }
  a.quiet = 0
  bump(k.seen, `seat.${Math.round(S.P.x / 4) * 4}`)
  if (who) {
    const r = (k.res[who.id] ??= { greet: '', seat: '', keep: '' })
    r.seat = String(Math.round(S.P.x))
  }
  tell(S, `sit:${key}`)
}
/** One conversation. The second one remembers what was decided. */
export function converse(S: S, k: Life, a: Live, id: string): string {
  const who = actors(S).find((x) => x.id === id)
  if (!who) return 'Nobody by that name is here.'
  const r = (k.res[id] ??= { greet: '', seat: '', keep: '' })
  r.greet = k.heard
  r.keep = k.finds[0]?.id ?? ''
  a.talk = id
  put(k.h.discoveries, `talk.${id}`, 32)
  bump(k.seen, `talk.${id}`)
  return ''
}
