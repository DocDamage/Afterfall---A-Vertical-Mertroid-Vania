import { hash } from '../afterfall/kit/rules.ts'
import { enterSide, leaveSide, nextSide, sideId, standAt } from '../afterfall/pocket.ts'
import { FLOOR, LOFT } from '../afterfall/station.ts'
import { plain, SIDE, story } from '../afterfall/state.ts'
import type { Ask } from '../sim/hooks.ts'
import { addSoul, clamp, credit, HX, HY, type S } from '../sim/kit.ts'
import { spawnFoe } from '../sim/foes.ts'
import type { Atk, Foe } from '../sim/types.ts'
import type { Move } from '../content/schema.ts'
import { slotOf, loopOf, REAPER_ORD } from '../world/route.ts'
import { keeperOf, partOf, SEAL_AT, TRACKS } from './rooms.ts'
import { tenants } from './foes.ts'
import { SPECIES } from './species.ts'
import {
  CHAPTERS,
  discover,
  isOwn,
  kindOf,
  maxStrength,
  on,
  once,
  practice,
  put,
  scarfReady,
  speciesOf,
  TEACHES,
  tell,
} from './state.ts'
import type { Post, Trial, Vault } from './types.ts'

export interface Spot { kind: string; x: number; fy: number; p?: string | number } // prettier-ignore
const REACH = 1.9

/** Chapter of the present room and its place in the campaign, or −1. */
export function circleHere(S: S): { c: number; part: string } | null {
  const id = plain(S.geo.room.id)
  const own = partOf(id)
  if (own) return own
  const [w, part = ''] = id.split('.') as [string, string?]
  const c = (CHAPTERS as readonly string[]).indexOf(w)
  if (c >= 0 && c < 9) return { c, part }
  if (S.R.mode === 'quantum' && S.R.ord < REAPER_ORD && S.geo.room.role === 'quantum') return { c: 9, part: `q${slotOf(S.R.ord)}` }
  return id === 'station' ? { c: 10, part: 'station' } : null
} // prettier-ignore
/** Side of a mirrored shelf that is free of other objects. */
const mir = (S: S) => (S.geo.props.find((p) => p.kind === 'memory' || p.kind === 'hook')?.x ?? 1) < 0

/** Everything of this layer that answers in the present room. The view draws the same list. */
export function spots(S: S): Spot[] {
  const w = on(S)
  if (!w) return []
  const { k, a } = w
  const { geo, R } = S
  const at = circleHere(S)
  const id = geo.room.id
  const floor = geo.plats[0]!.y
  const out: Spot[] = []
  const add = (kind: string, x: number, fy: number, p?: string | number) => out.push({ kind, x, fy, ...(p === undefined ? {} : { p }) })
  if (id === 'ub.home') {
    add('ub.exit', -12.8, floor)
    add('ub.mirror', -10.4, floor)
    add('ub.train', 12.4, floor)
    for (const [i, [x]] of Object.entries(k.home)) if (['0', '3', '4', '7', '10', '11'].includes(i)) add(`ub.item${i}`, x, floor, Number(i))
    if (k.visits > 0) add('ub.guest', guestAt(k), floor, k.visits % 9)
    return out
  }
  if (!at) return out
  const { c, part } = at
  if (R.ord >= SIDE && id.startsWith('ub.')) {
    add('ub.exit', -12.4, floor)
    if (part === 'under') {
      SEAL_AT.forEach(([x, up], i) => add('ub.seal', x, floor + up, i))
      add('ub.parcel', 0, floor, c)
      if (c < 9) add('ub.pass', 12.2, floor, c)
      if (c >= 9) add('ub.run', 12.2, floor, c)
    } else if (part === 'run') {
      const t = TRACKS[c]!
      add('ub.goal', t.goal[0], floor + t.goal[1], c)
      if (t.bell) add('ub.bell', t.bell[0], floor + t.bell[1])
    }
    return out
  }
  if (!story(S) && !['plus', 'hardcore', 'expedition', 'nightmare'].includes(R.af!.ch?.mode ?? '') && c !== 9) return out
  const last = geo.plats.at(-1)!
  if (c === 10) {
    const top = geo.top
    add('ub.mural', 4, top + LOFT, 10)
    add('ub.wall', 12, top + LOFT, 10)
    add('ub.home', -4, top + LOFT)
    add('ub.den', -12, top + FLOOR, 'a')
    add('ub.den', 12, top + FLOOR, 'b')
    return out
  }
  if (c === 9) {
    // The depths have no fixed halls, so the four floors of a loop share the five places.
    const s = mir(S) ? 1 : -1
    const even = loopOf(R.ord) % 2 === 0
    if (part === 'q0') add('ub.den', s * 8, last.y, even ? 'a' : 'b')
    if (part === 'q2') add('ub.mural', s * 8, last.y, 9)
    if (part === 'q3') add('ub.wall', s * 8, last.y, 9)
    return out
  }
  if (part === 'lesson') {
    add('ub.mural', 6.5, last.y, c)
    const p = geo.plats.find((q, i) => i > 0 && q.mat === 'stone' && q.x1 - q.x0 >= 7 && q !== last)
    if (p) add('ub.run', (p.x0 + p.x1) / 2 + (p.x0 + p.x1 < 0 ? -1 : 1) * ((p.x1 - p.x0) / 2 - 1.6), p.y, c)
  } else if (part === 'trial' && S.room.lock === 2) {
    add('ub.den', 11, last.y, 'a')
    if (a.weather === c % 4 && !k.tx.includes(star(S, c))) add('ub.star', -11, last.y, c)
  } else if (part === 'vault') {
    const bell = geo.props.find((p) => p.kind === 'bell')?.x ?? -6
    add('ub.wall', -bell * 1.35, last.y, c)
    const altar = geo.props.find((p) => p.kind === 'altar')
    if (altar) add('ub.den', altar.x * 0.25, altar.fy, 'b')
  } else if (part === 'rest') {
    if (k.decoded.length >= 4) add('ub.refill', 12.2, floor)
    if (c === 0) add('ub.scarf', -12.4, floor)
  }
  return out.filter((q) => Math.abs(q.x) < 13)
} // prettier-ignore
const star = (S: S, c: number) => `star/${S.R.id}/${c}`
/** A guest keeps away from the furniture. */
export function guestAt(k: Vault): number {
  const taken = Object.values(k.home).map((v) => v[0])
  return [2, -2, 6, -8, 8, 0, 10].find((x) => taken.every((t) => Math.abs(t - x) > 1.6)) ?? 9
}

const far = (S: S, x: number, y: number) => Math.hypot(S.P.x - x, S.P.y - y)
/** Nearest place in reach as a prompt. */
export function mine(S: S): Ask | null {
  if (!on(S) || S.P.sup === null || S.R.ask) return null
  let best: Ask | null = null
  let bd = REACH
  spots(S).forEach((q, i) => {
    const d = far(S, q.x, q.fy + HY)
    if (d < bd) {
      bd = d
      best = { i: 960 + i, kind: q.kind, x: q.x, y: q.fy + 0.9, ...(q.p === undefined ? {} : { p: q.p }) }
    }
  })
  return best
}

/** Moves to another room of this layer. From a side room the way back is remembered, so doors may follow doors. */
export function visit(S: S, tid: string): boolean {
  const { a } = on(S)!
  const here = sideId(S)
  if (!here) {
    a.door = ''
    return enterSide(S, tid)
  }
  const back = here === 'station' && S.R.af!.stack.length < 2
  if (back) {
    a.door = ''
    return enterSide(S, tid)
  }
  if (!nextSide(S, tid)) return false
  a.door = here
  return true
}
export function goBack(S: S) {
  const { a, k } = on(S)!
  const from = sideId(S)
  a.trial = null
  const door = a.door
  a.door = ''
  if (door && door !== from && nextSide(S, door)) {
    const c = partOf(from)?.c
    const x = partOf(door)?.part === 'under' && c !== undefined ? (partOf(from)!.part === 'run' ? 11 : 0) : undefined
    if (x !== undefined) standAt(S, x, S.geo.plats[0]!.y)
  } else leaveSide(S)
  void k
}

/** Answers a prompt at once. Returns true when nothing more has to open. */
export function touch(S: S, q: Ask): boolean {
  const { k, a } = on(S)!
  const { R, P } = S
  const c = Number(q.p ?? 0)
  switch (q.kind) {
    case 'ub.exit':
      goBack(S)
      return true
    case 'ub.mural':
      if (put(k.decoded, c)) discover(S, k, `sign:${c}`)
      for (const m of TEACHES[c]!) if (put(k.moves, m)) discover(S, k, `move:${m}`)
      if (k.moves.length && !k.moves.includes(k.move)) k.move = k.moves[0]!
      return false
    case 'ub.wall':
      if (!k.decoded.includes(c)) {
        tell(S, 'hint.mural', q.x, q.y)
        return true
      }
      if (!k.walls.includes(c)) {
        tell(S, 'hint.wall', q.x, q.y)
        return true
      }
      if (put(k.found, c)) discover(S, k, `under:${c}`)
      a.runes = []
      visit(S, `ub.${c}.under`)
      return true
    case 'ub.seal': {
      const own = circleHere(S)!.c
      if (k.solved.includes(own)) {
        tell(S, `seal:${c}`, q.x, q.y, 1)
        return true
      }
      if (c === a.runes.length) {
        a.runes.push(c)
        tell(S, `seal:${c}`, q.x, q.y, 1)
        if (a.runes.length === 3) {
          put(k.solved, own)
          tell(S, 'solved', 0, q.y)
        }
      } else if (!a.runes.includes(c) || c === 0) {
        a.runes = []
        tell(S, 'seal.wrong', q.x, q.y)
      }
      return true
    }
    case 'ub.parcel': {
      if (!k.solved.includes(c)) {
        tell(S, 'hint.seals', q.x, q.y, c)
        return true
      }
      gain(S, k, 12 + c)
      if (put(k.loot, c % 12)) discover(S, k, `decor:${c % 12}`)
      return false
    }
    case 'ub.star':
      once(k, star(S, c))
      legend(S, a, c)
      return true
    case 'ub.scarf':
      if (k.keys.includes(23)) return false
      if (!scarfReady(k)) return false
      gain(S, k, 23)
      return false
    case 'ub.refill': {
      if (R.pouch < 50) {
        tell(S, 'hint.shards', q.x, q.y)
        return true
      }
      R.pouch -= 50
      R.hp = S.st.maxHp
      addSoul(S, 100)
      a.st = maxStrength(k)
      tell(S, 'refill', P.x, P.y)
      return true
    }
    case 'ub.home':
      home(S)
      return true
    case 'ub.run':
      visit(S, `ub.${c}.run`)
      return true
    case 'ub.bell':
      if (a.trial) a.trial.n = 0
      put(a.runes, 9)
      tell(S, 'bell', q.x, q.y)
      return true
    case 'ub.goal':
      return arrive(S, c)
    case 'ub.item3':
      tell(S, 'harp', q.x, q.y, k.visits % 5)
      return true
    case 'ub.item4':
      a.calm = 600
      tell(S, 'rest', q.x, q.y)
      return true
    case 'ub.item7':
      k.pet++
      a.calm = 95
      tell(S, 'fox', q.x, q.y, k.pet)
      return true
    case 'ub.guest':
      tell(S, `guest:${c}`, q.x, q.y, k.visits % 3)
      return true
  }
  return false
}

export function gain(S: S, k: Vault, id: number) {
  if (practice(S) || !put(k.keys, id)) return
  discover(S, k, `relic:${id}`)
}

/** Weather from 0 to 3: 1 is wind, 2 is falling ash, the others are still air. It turns with every descent and every visit home. */
export const weatherOf = (seed: number, visits: number) => (seed + visits) % 4
/** The courier's own room. Every visit brings one guest, one gift and other weather. */
export function home(S: S): boolean {
  const { k, a } = on(S)!
  if (!visit(S, 'ub.home')) return false
  if (practice(S)) return true
  k.visits++
  a.weather = weatherOf(S.R.seed, k.visits)
  k.visitors |= 1 << (k.visits % 9)
  const gift = (k.visits * 5 + 1) % 12
  if (put(k.loot, gift)) discover(S, k, `decor:${gift}`)
  tell(S, 'home', S.P.x, S.P.y, k.visits)
  return true
}

// Blows against walls

/** A seal of brass gives way to heavy blows once its inscription was read. */
export function batter(S: S, at: Atk, m: Move) {
  const { k, a } = on(S)!
  if (at.t < m.windup || at.t >= m.windup + m.active || at.hits.includes('brass')) return
  const q = spots(S).find((x) => x.kind === 'ub.wall')
  if (!q || k.walls.includes(Number(q.p))) return
  const dx = q.x - S.P.x
  if (Math.abs(dx) > m.reach + 1.4 || Math.abs(q.fy + 1 - S.P.y) > 2.6) return
  at.hits.push('brass')
  if (!k.decoded.includes(Number(q.p))) return tell(S, 'hint.mural', q.x, q.fy + 1)
  const hard = ['break', 'burst', 'spike', 'knock', 'trip'].includes(m.effect) || a.charge > 0 || m.damageFactor >= 1.3
  if (!hard) return tell(S, 'hint.wall', q.x, q.fy + 1)
  put(k.walls, Number(q.p))
  S.R.freeze = Math.max(S.R.freeze, 6)
  tell(S, `wall:${Number(q.p)}`, q.x, q.fy + 1)
}

// Dens, stars and hunters

const spawnAt = (S: S, id: number, x: number, sy: number, tag: string, seq: number): Foe =>
  spawnFoe(S, { kind: kindOf(id), x, sy, ord: S.R.ord, tag, seq })
export const trial = (id: string): Trial => ({
  id,
  n: 0,
  t: 0,
  clock: 0,
  score: 0,
  hits: 0,
  state: 'wait',
  gates: 0,
  best: 0,
})
function legend(S: S, a: Post, c: number) {
  const f = spawnAt(S, 105 + (c % 9), clamp(S.P.x + 9, -10, 10), S.geo.gate?.y ?? S.geo.plats.at(-1)!.y, 'legend', 72)
  f.mode = 'move'
  tell(S, `legend:${f.kind}`, f.x, f.y)
  void a
}
/** Called whenever another room began. */
export function begin(S: S) {
  const { a, k } = on(S)!
  const id = sideId(S)
  const at = partOf(id)
  if (id !== 'ub.arena' && !S.geo.room.id.startsWith('ub.f') && S.geo.room.id !== 'ub.arena') a.trial = null
  if (id.startsWith('annex.')) {
    const branch = id.slice(6)
    if (S.G.af!.p.letters.includes(branch) && once(k, `tenant/${S.R.id}/${branch}`)) tenants(S, branch)
  }
  if (!at) return
  a.runes = at.part === 'under' && k.solved.includes(at.c) ? [0, 1, 2] : []
  if (at.part === 'a' || at.part === 'b') a.trial = trial(`den:${keeperOf(at.c, at.part)}`)
  if (at.part !== 'run') return
  a.trial = trial(`run:${at.c}`)
  a.trial.best = k.records[`run.${at.c}`]?.ticks ?? 0
  perches(S, at.c)
}
function perches(S: S, c: number) {
  const floor = S.geo.plats[0]!.y
  TRACKS[c]!.perch?.forEach(([x, up], i) => {
    const f = spawnAt(S, 67, x, floor + up - 2.7, 'perch', 40 + i)
    f.x0 = x - 0.5
    f.x1 = x + 0.5
    f.x = f.px = f.hx = x
    f.y = f.py = f.hy = floor + up
    f.hp = f.max = 9999
  })
}
/** Steps everything that belongs to a room and not to a creature. */
export function stepPlaces(S: S) {
  const { a, k } = on(S)!
  const { R, P } = S
  if (a.calm > 0) {
    a.calm--
    if (S.fr.x || S.fr.pressed) a.calm = 0
  }
  const t = a.trial
  if (!t) return hunter(S, k, a)
  t.t++
  if (t.id.startsWith('den:')) {
    const id = Number(t.id.slice(4))
    if (t.state === 'wait' && t.t > 70) {
      t.state = 'on'
      const f = spawnAt(S, id, P.x > 0 ? -6 : 6, S.geo.plats[0]!.y, 'den', 70)
      f.mode = 'move'
      if (SPECIES[id]!.rank === 2) f.max = f.hp = Math.round(f.hp * 1.25)
      tell(S, `den:${id}`, f.x, f.y)
    } else if (t.state === 'on') {
      t.clock++
      if (!R.foes.some((f) => f.tag === 'den')) {
        t.state = 'done'
        record(k, S, `den.${id}`, t.clock, t.hits, 1)
      }
    }
    return
  }
  if (t.id.startsWith('call:')) {
    // Practice: the called creature comes back two seconds after it fell.
    if (R.foes.some((f) => f.tag === 'call')) t.t = 0
    else if (t.t > 240 || (t.state === 'wait' && t.t > 60)) {
      t.state = 'on'
      const f = spawnAt(S, Number(t.id.slice(5)), P.x > 0 ? -6 : 6, S.geo.plats[0]!.y, 'call', 71)
      f.mode = 'move'
    }
    return
  }
  if (!t.id.startsWith('run:')) return
  const c = Number(t.id.slice(4))
  const track = TRACKS[c]!
  const floor = S.geo.plats[0]!.y
  for (const f of R.foes) if (f.tag === 'perch') f.hp = f.max
  const [gx, gy] = track.gates[t.gates] ?? [99, 0]
  if (t.state === 'wait' && P.y > floor + 2.4) {
    t.state = 'on'
    t.clock = 0
  }
  if (t.state === 'on') {
    t.clock++
    if (P.sup !== null && P.y - HY <= floor + 0.05 && !track.lid && !track.bell) {
      // Back on the ground the clock waits for a new start.
      t.state = 'wait'
      t.gates = 0
    }
    if (Math.hypot(P.x - gx, P.y - floor - gy) < 1.7) {
      t.gates++
      tell(S, `gate:${t.gates}`, gx, floor + gy, t.gates)
    }
  }
  if (track.bell && a.runes.includes(9)) {
    // The door above stays open for twelve seconds after the bell.
    if (t.n === 0) t.n = 1440
    else if (--t.n === 0) {
      a.runes = []
      tell(S, 'bell.late', P.x, P.y)
    }
  }
  if (
    track.lid &&
    !a.runes.includes(8) &&
    S.ev.some((e) => e.id === 'ub.quake' && Math.hypot(e.x - track.goal[0], e.y - floor - track.goal[1]) < 4.6)
  ) {
    a.runes.push(8)
    tell(S, 'lid', track.goal[0], floor + track.goal[1])
  }
}
/** The end of an advanced route. */
function arrive(S: S, c: number): boolean {
  const { a, k } = on(S)!
  const t = a.trial
  const track = TRACKS[c]!
  if (track.lid && !a.runes.includes(8)) {
    tell(S, 'hint.lid')
    return true
  }
  if (track.bell && !a.runes.includes(9) && !k.routes.includes(c)) {
    tell(S, 'hint.bell')
    return true
  }
  const ticks = t?.state === 'on' ? t.clock : 0
  const clean = !!t && t.gates >= track.gates.length && ticks > 0 && ticks <= track.par * 120
  if (ticks) record(k, S, `run.${c}`, ticks, t!.hits, clean ? 2 : 1)
  if (t) t.state = 'done'
  if (practice(S)) return true
  if (put(k.routes, c)) {
    credit(S, 90, S.P.x, S.P.y)
    a.st = maxStrength(k)
    discover(S, k, `route:${c}`)
  } else if (clean && once(k, `par/${c}`)) credit(S, 60, S.P.x, S.P.y)
  tell(S, 'route', S.P.x, S.P.y, ticks)
  return true
}
/** Keeps the best result of a place. */
export function record(k: Vault, S: S, id: string, ticks: number, hits: number, score: number) {
  if (practice(S)) return
  const o = k.records[id]
  const n = (o?.n ?? 0) + 1
  const better = !o || score > o.score || (score === o.score && ticks < o.ticks)
  k.records[id] = better ? { ticks, score, hits, n } : { ...o, n }
}

const HUNTING = ['shaft', 'combat', 'quantum']
/** A hunter picks up the trail where an inscription was read, and follows through the rooms of the descent. */
function hunter(S: S, k: Vault, a: Post) {
  const { R, P } = S
  const m = R.af!.ch?.mode
  if (
    R.ord >= SIDE ||
    practice(S) ||
    !HUNTING.includes(S.geo.room.role) ||
    (m && !['plus', 'hardcore', 'nightmare', 'expedition'].includes(m))
  )
    return
  const at = circleHere(S)
  if (!k.hunt) {
    if (!at || at.c > 8 || at.part !== 'vault' || !k.decoded.includes(at.c) || k.tx.includes(`hunt/${R.id}/${at.c}`))
      return
    once(k, `hunt/${R.id}/${at.c}`)
    // The first meeting is certain. Later ones happen in one descent of three.
    if (k.slain[96 + at.c] && hash(`${R.seed}/${at.c}`) % 3) return
    k.hunt = { id: 96 + at.c, hp: 0, rooms: 0 }
    tell(S, `hunt:${96 + at.c}`)
    return
  }
  if (R.foes.some((f) => f.tag === 'hunter') || S.room.lock === 1 || S.room.t < 260 || P.sup === null) return
  const id = kindOf(k.hunt.id)
  const w = SPECIES[k.hunt.id]!.body[0]
  const p = S.geo.plats
    .filter((q) => q.x1 - q.x0 >= w + 3 && Math.abs(q.y + 1 - P.y) < 5 && q.mat !== 'crumble')
    .sort((x, y) => Math.abs(x.y - P.y) - Math.abs(y.y - P.y) || x.i - y.i)[0]
  if (!p) return
  const x = P.x - p.x0 > p.x1 - P.x ? Math.max(p.x0, -13.8) + w / 2 + 0.3 : Math.min(p.x1, 13.8) - w / 2 - 0.3
  if (Math.abs(x - P.x) < 3) return
  const f = spawnAt(S, k.hunt.id, x, p.y, 'hunter', 71)
  f.mode = 'move'
  if (k.hunt.hp > 0) f.hp = Math.min(f.max, k.hunt.hp)
  tell(S, `hunter:${id}`, x, f.y)
  void a
}
/** Before a room is left, the hunter keeps its wounds and its patience grows shorter. */
export function follow(S: S) {
  const { k } = on(S)!
  if (!k.hunt) return
  const f = S.R.foes.find((q) => q.tag === 'hunter')
  if (f) {
    if (f.ord === S.R.ord) return
    k.hunt.hp = f.hp
    S.R.foes = S.R.foes.filter((q) => q !== f)
  }
  if (S.geo.room.role === 'sanctuary' || S.geo.room.role === 'boss') return
  if (++k.hunt.rooms > 7) {
    k.hunt = null
    tell(S, 'hunt.lost')
  }
}
/** Rewards for the great creatures. Ordinary shards were paid by the fight itself. */
export function fallen(S: S) {
  const { k, a } = on(S)!
  if (practice(S)) return
  for (const e of S.ev) {
    if (e.kind !== 'kill' || !isOwn(e.id) || e.n === 0) continue
    const id = speciesOf(e.id)
    if (id < 78) continue
    const first = (k.slain[id] ?? 0) === 1
    addSoul(S, 40)
    a.st = maxStrength(k)
    if (id >= 96 && id <= 104 && k.hunt?.id === id) k.hunt = null
    if (first) discover(S, k, `${id < 96 ? 'crest' : id < 105 ? 'hunter' : 'legend'}:${id}`)
  }
}
export { HX, type Trial }
