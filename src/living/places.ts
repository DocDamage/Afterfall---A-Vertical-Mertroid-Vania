import { hash } from '../afterfall/kit/rules.ts'
import { latchAt, latchOpen, liftAt, standAt } from '../afterfall/pocket.ts'
import { plain, SIDE } from '../afterfall/state.ts'
import { doorAt } from '../afterfall/station.ts'
import type { Ask } from '../sim/hooks.ts'
import { HY, type S } from '../sim/kit.ts'
import type { Geo } from '../world/geo.ts'
import { discover, visit } from './kit/world.ts'
import { ANOMALY, bump, CIRCLE, D, flag, put, RARE, tell } from './state.ts'
import type { Life, Live } from './types.ts'

export interface Spot { x: number; fy: number; plat: number } // prettier-ignore
const WALK = new Set(['stone', 'rest', 'ice', 'gate'])
const BUSY = new Set([
  'bell',
  'broker',
  'forge',
  'exit',
  'altar',
  'reaperGate',
  'shrine',
  'crack',
  'memory',
  'cache',
  'phase',
  'entry',
  'start',
])

/** Free place on a shelf, as far from every other object as the shelf allows. The far end from the way on wins a tie. */
export function freeSpot(g: Geo, plats: number[], taken: readonly { x: number; fy: number }[]): Spot | null {
  let best: Spot | null = null
  let bd = -1
  for (const i of plats) {
    const p = g.plats[i]
    if (!p || !WALK.has(p.mat) || p.x1 - p.x0 < 4) continue
    const near = [
      ...g.props.filter((q) => BUSY.has(q.kind) && Math.abs(q.fy - p.y) < 3).map((q) => q.x),
      ...taken.filter((q) => Math.abs(q.fy - p.y) < 3).map((q) => q.x),
    ]
    const on = g.plats[i + 1]
    const way = on ? Math.sign((on.x0 + on.x1) / 2 - (p.x0 + p.x1) / 2) : 0
    for (let x = p.x0 + 1; x <= p.x1 - 0.999; x += 0.5) {
      const d = Math.min(6, ...near.map((q) => Math.abs(q - x))) - 0.02 * way * (x - (p.x0 + p.x1) / 2)
      if (d > bd + 1e-9) {
        bd = d
        best = { x: Math.round(x * 100) / 100, fy: p.y, plat: i }
      }
    }
  }
  return best
} // prettier-ignore

export interface Plan {
  world: string
  part: string
  /** Ambient sight, optional sequence, secret meeting and anomaly of this room. */
  tell: (Spot & { id: string }) | null
  rare: (Spot & { id: string }) | null
  meet: (Spot & { id: string }) | null
  odd: (Spot & { id: string }) | null
}
const MEET: Record<string, string> = Object.fromEntries(
  D.rare.map((r) => [r[2] === 'quantum' ? `${r[3]}.0` : `${r[2]}.${r[3]}`, r[0]!]),
)
const plans = new WeakMap<Geo, Plan>()
/** Everything this layer puts into one room. It depends on the room alone, so a test can walk through all of them. */
export function planOf(S: Pick<S, 'geo' | 'R' | 'G'>): Plan {
  const g = S.geo
  const had = plans.get(g)
  if (had) return had
  const tid = plain(g.room.id)
  const [world = '', part = ''] = tid.split('.')
  const out: Plan = { world, part, tell: null, rare: null, meet: null, odd: null }
  if (S.R.ord < SIDE) {
    const taken: { x: number; fy: number }[] = []
    const door = latchAt(S as S) ?? liftAt(S as S)
    if (door) taken.push(door)
    if (g.room.role === 'sanctuary') taken.push({ x: -9.2, fy: g.plats[0]!.y })
    const all = g.plats.map((_, i) => i)
    const last = [all.at(-1)!]
    const put = <K extends 'tell' | 'rare' | 'meet' | 'odd'>(k: K, id: string, plats: number[]) => {
      const s = freeSpot(g, plats, taken) ?? freeSpot(g, all, taken)
      if (!s) return
      taken.push(s)
      out[k] = { ...s, id }
    }
    const meet = MEET[tid]
    // A tall shadow is seen from high up. Everything else waits by the bell.
    if (meet) put('meet', meet, meet === 'giant' ? [1, 2] : part === 'vault' ? [1, 2] : last)
    if (part === 'lesson' && CIRCLE[world]) put('tell', world, last)
    if (part === 'vault' && CIRCLE[world]) put('rare', world, last)
    if (tid === 'treachery.rest') {
      put('tell', 'nadir', last)
      put('rare', 'nadir', last)
    }
    if (part === 'draft') {
      put('tell', 'quantum', last)
      put('rare', 'quantum', last)
    }
    if (part === '1' && ANOMALY[world]) put('odd', world, last)
  }
  plans.set(g, out)
  return out
}

/** Quiet sequences behind a rare moment. The other circles answer on the spot. */
export const SCENE_OF: Record<string, string> = {
  limbo: 'letters',
  treachery: 'orchestra',
  nadir: 'descent',
  quantum: 'sunrise',
}
export const SHOW: Record<string, number> = {
  lust: 720,
  gluttony: 360,
  greed: 240,
  wrath: 300,
  heresy: 300,
  violence: 300,
  fraud: 420,
}
const near = (S: S, s: Spot | null, r = 1.6) =>
  !!s && S.P.sup !== null && Math.abs(S.P.y - HY - s.fy) < 0.2 && Math.abs(S.P.x - s.x) <= r
export const timed = (S: S) => S.R.af!.ch?.mode === 'ascent'

/** The nearest thing of this room that has not been found yet. The moth, the feather of the spear and the bells know it. */
export function secretOf(S: S, k: Life, a: Live): { x: number; y: number } | null {
  if (S.R.ord >= SIDE) return null
  const l = latchAt(S)
  if (l && !latchOpen(S, l.branch)) return { x: l.x, y: l.fy + 1.2 }
  const p = planOf(S)
  if (p.rare && a.rare) return { x: p.rare.x, y: p.rare.fy + 1 }
  if (p.meet && !k.p.seen.includes(p.meet.id)) return { x: p.meet.x, y: p.meet.fy + 1 }
  return null
}

/** A new arrival. Rare moments are drawn once per descent and room, never again on a way back. */
export function arrive(S: S, k: Life, a: Live, first: boolean) {
  const { R } = S
  const plan = planOf(S)
  Object.assign(a, {
    at: R.ord, tid: S.geo.room.id, t: 0, still: 0, away: 0, bare: 0, back: 0, wait: 0, shelf: 0, quiet: 0, tell: '', rare: '', show: null, tried: [], offer: '',
    scene: null, seat: null, replay: [], weight: null,
  }) // prettier-ignore
  if (plan.part === 'lesson' && a.circle !== plan.world) {
    a.circle = plan.world
    a.circleAt = R.act
  }
  if (first && R.ord < SIDE && S.geo.room.role !== 'boss') bump(k.seen, `living.${plan.world}.${plan.part}`)
  const id = plan.rare?.id
  if (!id || !first || timed(S)) return
  const n = (k.rare[id] = (k.rare[id] ?? 0) + 1)
  if (n >= 5 || hash(`${R.seed}:living.${id}.rare:${n}`) % 8 === 0) {
    a.rare = id
    k.rare[id] = 0
    tell(S, `rare:${id}`, plan.rare!.x, plan.rare!.fy + 1)
  }
}

/** The secret of this room was approached the right way. It is weighed once per visit. */
export function approach(S: S, k: Life, a: Live, id: string) {
  if (a.tried.includes(id) || a.offer === id) return
  a.tried.push(id)
  const { R } = S
  const s = planOf(S).meet!
  if (!k.p.seen.includes(id)) {
    const n = bump(k.q.eligibleVisits, id)
    if (!discover(k.p, id, true, n, hash(`${R.seed}:living.${id}:${n}`))) {
      tell(S, `almost:${id}`, s.x, s.fy + 1, n)
      return
    }
    flag(S, k, `living.${RARE[id]!.world}.${id}`)
  }
  a.offer = id
  tell(S, `offer:${id}`, s.x, s.fy + 1)
}

/** Which plate stands on the shelf: full, half, crumbs or a flower. */
export const plate = (k: Life) => ((k.seen['living.gluttony.lesson'] ?? 1) - 1 - (k.seen['plates'] ?? 0)) % 4
/** Lightning over the river: once in a while for 48 ticks. */
export const LIGHT = 660
export const lightning = (t: number) => t % LIGHT >= 540 && t % LIGHT < 588

export function stepPlace(S: S, k: Life, a: Live) {
  const { P, R, fr } = S
  const plan = planOf(S)
  a.t++
  const still = P.sup !== null && Math.abs(P.vx) < 0.05 && !fr.held && !fr.x && !fr.y && !P.atk
  a.still = still ? a.still + 1 : 0
  if (a.show && ++a.show.t >= a.show.n) {
    tell(S, `shown:${a.show.id}`)
    a.show = null
  }
  const seen = (id: string) => {
    if (a.tell === id) return
    a.tell = id
    flag(S, k, `living.${id}.tell`)
    tell(S, `tell:${id}`, plan.tell!.x, plan.tell!.fy + 1)
  }
  const s = plan.tell
  if (s) {
    const d = Math.hypot(P.x - s.x, P.y - HY - s.fy)
    switch (s.id) {
      case 'limbo': {
        const bell = S.geo.props.find((q) => q.kind === 'bell')
        if (bell && a.still >= 360 && Math.abs(P.y - HY - bell.fy) < 0.2) seen('limbo')
        break
      }
      case 'lust': {
        const gust = S.geo.hazards.filter((h) => h.kind === 'wind').at(-1)
        const t = S.room.t % 486
        if (gust && t >= 294 && P.face < 0 && Math.abs(P.y - gust.y) < gust.h / 2 + 2) seen('lust')
        break
      }
      case 'gluttony':
      case 'treachery':
        if (d < 6 && P.sup !== null) seen(s.id)
        break
      case 'greed':
        if (d < 8 && R.pouch > 0) seen('greed')
        break
      case 'wrath':
        if (d < 12 && lightning(S.room.t)) seen('wrath')
        break
      case 'heresy':
        a.away = d < 9 && (P.x - s.x) * P.face > 0 && Math.abs(P.x - s.x) > 0.6 ? a.away + 1 : 0
        if (a.away >= 180) seen('heresy')
        break
      case 'violence':
        if (d < 6 && (P.atk || a.pose === 'draw')) {
          a.bare = 90
          seen('violence')
        } else if (a.bare > 0) a.bare--
        break
      case 'fraud':
        a.shelf = d < 5 ? a.shelf + 1 : 0
        if (a.shelf >= 60) seen('fraud')
        break
      case 'nadir':
        if (a.t >= 240) seen('nadir')
        break
      case 'quantum':
        if (a.t >= 2400) seen('quantum')
        break
    }
  }
  const m = plan.meet
  if (m && !timed(S)) {
    const here = near(S, m, 2.4)
    a.wait = here && !P.atk ? a.wait + 1 : 0
    const on = P.sup !== null && Math.abs(P.y - HY - m.fy) < 0.2
    const go =
      (m.id === 'giant' && a.wait >= 960) ||
      (m.id === 'coin' && here && R.pouch === 1) ||
      (m.id === 'truce' && here && a.leis >= 360 && a.wait >= 360) ||
      (m.id === 'fisher' && a.seat?.key === 'dock' && a.quiet >= 1440) ||
      (m.id === 'stairs' && on && a.back >= 360) ||
      (m.id === 'sleeper' && on && a.wait >= 600) ||
      (m.id === 'mothcity' && here && S.G.af!.p.letters.length === 9)
    if (go) approach(S, k, a, m.id)
  }
  if (plan.world === 'garden' && plan.part === '1' && R.act % 12 === 0 && a.t < 1500)
    a.replay.length < 120 && a.replay.push(`${Math.round(P.x * 100)},${Math.round((P.y - S.geo.top) * 100)}`)
}
/** The last way through the garden becomes the one that somebody else walks next time. */
export function keepPath(k: Life, a: Live) {
  if (a.tid !== 'garden.1' || a.replay.length < 12) return
  k.path = a.replay.flatMap((v) => v.split(',').map(Number)).slice(0, 240)
}

const at = (s: Spot, kind: string, i: number, p?: string): Ask => ({
  i,
  kind,
  x: s.x,
  y: s.fy + 0.9,
  ...(p ? { p } : {}),
})
/** Prompt of this layer in a route room. Asking changes nothing. */
export function placePrompt(S: S, k: Life, a: Live): Ask | null {
  if (S.R.ord >= SIDE || S.room.lock === 1 || S.geo.room.role === 'boss' || timed(S)) return null
  const plan = planOf(S)
  if (plan.meet && near(S, plan.meet)) {
    const id = plan.meet.id
    if (a.offer === id) return at(plan.meet, 'living.scene', 940, id)
    if (id === 'fisher' && !a.seat) return at(plan.meet, 'living.sit', 941, 'dock')
    if (['scarves', 'bed'].includes(id) || (id === 'again' && S.R.af!.ch?.mode === 'plus')) return at(plan.meet, 'living.look', 942, id)
    if (id === 'coin' && a.tried.includes('coin')) return null
  }
  if (plan.rare && a.rare && !a.show && near(S, plan.rare)) {
    const id = SCENE_OF[plan.rare.id]
    return id ? at(plan.rare, 'living.scene', 943, id) : at(plan.rare, 'living.show', 944, plan.rare.id)
  }
  if (plan.odd && near(S, plan.odd)) {
    if (plan.odd.id === 'observer') return at(plan.odd, 'living.scene', 945, 'recursive')
    if (!k.cards.includes(`anomaly.${plan.odd.id}`)) return at(plan.odd, 'living.card', 946, `anomaly.${plan.odd.id}`)
  }
  if (plan.tell?.id === 'gluttony' && near(S, plan.tell) && a.tell && !k.cards.includes('tell.gluttony'))
    return at(plan.tell, 'living.card', 947, 'tell.gluttony')
  return null
} // prettier-ignore

/** Answers a prompt that needs no menu. Returns true when it was handled at once. */
export function touch(S: S, k: Life, a: Live, q: Ask): boolean {
  const id = String(q.p ?? '')
  switch (q.kind) {
    case 'living.sit':
      a.seat = { key: id, x: S.P.x }
      a.quiet = 0
      tell(S, `sit:${id}`)
      return true
    case 'living.look':
      approach(S, k, a, id)
      return true
    case 'living.show':
      a.show = { id, t: 0, n: SHOW[id]! }
      a.rare = ''
      flag(S, k, `living.${id}.rare`)
      put(k.scenes, `rare.${id}`, 64)
      tell(S, `show:${id}`, q.x, q.y)
      return true
    case 'living.card':
      put(k.cards, id, 128)
      tell(S, `card:${id}`, q.x, q.y)
      return true
  }
  return false
}
export { doorAt, standAt, visit }

/** Whether the courier's head is below the surface of a rising flood or a drowned world. */
export function under(S: S): boolean {
  const ev = S.R.af?.ev
  return ev?.id === 'flood' && ev.state === 'on' && S.P.y - HY < ev.y - 0.6
}
