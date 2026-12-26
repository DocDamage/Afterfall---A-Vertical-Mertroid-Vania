import { MOON, returned, wardens } from './returns.ts'
import { BIT } from '../../input/frame.ts'
import { hitFoe, strikeBox, threaten, type Contact } from '../../sim/combat.ts'
import { spawnFoe } from '../../sim/foes.ts'
import {
  body,
  box,
  clamp,
  credit,
  DT,
  emit,
  hitBall,
  hitBox,
  HX,
  HY,
  type Box,
  type S,
  type Sup,
} from '../../sim/kit.ts'
import { detach } from '../../sim/player.ts'
import { ordAt, STEP, tell } from '../state.ts'
import type { Channel, Cond, Harm, Live, Motion, Stage } from './types.ts'

/** Whole micrometres, so that every computer ends in the same state. */
export const micro = (v: number) => Math.round(v * 1e6) / 1e6
/** Height of the floor in the world. */
export const baseOf = (st: Stage) => st.by ?? -STEP * st.last
/** Direction of the fall: 1 downward, −1 upward. */
export const pullOf = (st: Stage): 1 | -1 => st.g ?? 1
/** Pieces of a stage answer to these keys. */
export const pieceKey = (i: number) => `rd:${i}`
export const pieceOf = (key: string | null) => (key?.startsWith('rd:') ? Number(key.slice(3)) : -1)
/** Ticks until a crumbled piece stands again. */
const REGROW = 300
const SPENT = 26
/** A lever that turns on with every blow waits until the whole string of blows is over. */
export const HELD = 50
const turns = (st: Stage, i: number) => st.switches[i]!.act === 'next' && st.channels[st.switches[i]!.ch]!.k === 'lever'

const start = (c: Channel) => (c.k === 'lever' ? (c.at ?? 0) : c.k === 'clock' ? wave(c, 0) : 0)
export function fresh(st: Stage): Live {
  return {
    id: st.id, t: 0, v: st.channels.map(start), u: st.channels.map((c) => (c.k === 'lever' ? (c.at ?? 0) : 0)), w: st.channels.map(() => 0),
    cr: st.pieces.map(() => 0), sw: st.switches.map(() => 0), got: [], cp: st.pieces.findIndex((p) => p.cp), carry: 0, tries: 0, came: 0,
    done: false, back: false,
  } // prettier-ignore
}
function wave(c: Extract<Channel, { k: 'clock' }>, w: number): number {
  const f = (w / c.every + (c.at ?? 0)) % 1
  return c.wave === 'ramp' ? f * 2 - 1 : micro(Math.sin(f * Math.PI * 2))
}

export const met = (L: Live, c: Cond) => L.v[c[0]]! >= c[1] && (c[2] === undefined || L.v[c[0]]! <= c[2])
export const all = (L: Live, cs: readonly Cond[] | undefined) => !cs || cs.every((c) => met(L, c))
export function shift(L: Live, moves: readonly Motion[] | undefined): [number, number] {
  let x = 0
  let y = 0
  for (const m of moves ?? []) {
    const v = L.v[m.ch]!
    if ('arc' in m) {
      x += m.arc * Math.sin(v)
      y += (m.up ? -1 : 1) * m.arc * (1 - Math.cos(v))
    } else {
      x += (m.dx ?? 0) * v
      y += (m.dy ?? 0) * v
    }
  }
  return [x, y]
}
export interface Pose { x: number; y: number; w: number; on: boolean } // prettier-ignore
/** Where a piece is, in the measure of its stage. */
export function poseAt(st: Stage, L: Live, i: number): Pose {
  const p = st.pieces[i]!
  const [dx, dy] = shift(L, p.move)
  return { x: micro(p.x + dx), y: micro(p.y + dy), w: p.w, on: L.cr[i]! >= 0 && all(L, p.when) }
}
export function placeOf(st: Stage, L: Live, q: { x: number; y: number; on?: number }): { x: number; y: number } {
  if (q.on === undefined) return q
  const p = poseAt(st, L, q.on)
  return { x: p.x + q.x, y: p.y + q.y }
}
export function harmBox(st: Stage, L: Live, h: Harm, by = baseOf(st)): Box {
  const [dx, dy] = shift(L, h.move)
  return box(h.x + dx, by + h.y + dy, h.w, h.h)
}
/** 0 while a danger rests, up to 1 while it warns, 2 while it strikes. A finished stage is safe, also on the way out. */
export function harmState(L: Live, h: Harm): number {
  if (L.done) return h.beat ? 0 : -1
  if (!all(L, h.when)) return -1
  if (!h.beat) return 2
  if (h.beat.stop && met(L, h.beat.stop)) return 0
  const t = (L.t + h.beat.at) % h.beat.every
  const quiet = h.beat.every - h.beat.warn - h.beat.live
  return t < quiet ? 0 : t < quiet + h.beat.warn ? (t - quiet + 1) / (h.beat.warn + 1) : 2
}
/** Surface of a body of water. */
export const levelOf = (L: Live, f: Stage['fields'][number], g = 1) =>
  (g > 0 ? f.box.y1 : f.box.y0) + (f.rise ? L.v[f.rise.ch]! * f.rise.dy : 0)

/** A solved stage leaves a straight fall through its middle, this far to either side. */
export const HOLE = 3
const FIRM = new Set(['gate', 'rest', 'rock'])
/** Parts of a firm shelf that remain once the middle is open. */
export function halves(L: Live, x0: number, x1: number): [number, number][] {
  if (!L.done || x1 <= -HOLE || x0 >= HOLE) return [[x0, x1]]
  return ([[x0, -HOLE], [HOLE, x1]] as [number, number][]).filter(([a, b]) => b - a >= 0.2) // prettier-ignore
}
/** Shelves, machines and rock as supports of the game. */
export function supportsOf(st: Stage, L: Live, out: Sup[], by = baseOf(st), ord = ordAt(st.last)) {
  for (let i = 0; i < st.pieces.length; i++) {
    const q = st.pieces[i]!
    if (q.sham) continue
    const p = poseAt(st, L, i)
    if (!p.on) continue
    const y = by + p.y
    const x0 = Math.max(-st.half, p.x - p.w / 2)
    const x1 = Math.min(st.half, p.x + p.w / 2)
    if (x1 - x0 < 0.2) continue
    for (const [a, b] of FIRM.has(q.mat) ? halves(L, x0, x1) : [[x0, x1] as const])
      out.push({ key: pieceKey(i), i: 500 + i, ord, y, x0: a, x1: b, mat: q.mat })
  }
  st.blocks.forEach((q, i) => {
    if (!all(L, q.when)) return
    for (const [a, b] of halves(L, Math.max(-st.half, q.x0), Math.min(st.half, q.x1)))
      out.push({ key: `rk:${i}`, i: 700 + i, ord, y: by + (st.g ? q.y0 : q.y1), x0: a, x1: b, mat: 'rock' })
  })
}

interface Before { x: number; y: number; key: string | null; act: number } // prettier-ignore
const last = new WeakMap<object, Before>()

function advance(st: Stage, L: Live, i: number, S: S, by: number) {
  const c = st.channels[i]!
  let v = L.v[i]!
  let u = L.u[i]!
  let w = L.w[i]!
  switch (c.k) {
    case 'swing': {
      const o = (2 * Math.PI) / c.every
      u += (-o * o * Math.sin(v) - 2 * c.damp * u) * DT
      v += u * DT
      if (Math.abs(v) > c.max) {
        v = c.max * Math.sign(v)
        u = Math.min(0, u * Math.sign(v)) * Math.sign(v)
      }
      if (Math.abs(v) < 0.004 && Math.abs(u) < 0.01) v = u = 0
      break
    }
    case 'lever':
      if (c.back && u !== (c.at ?? 0) && --w <= 0) u = c.at ?? 0
      v = v < u ? Math.min(u, v + 1 / c.rate) : Math.max(u, v - 1 / c.rate)
      break
    case 'clock':
      if (!c.stop || !met(L, c.stop)) w = (w + 1) % c.every
      v = wave(c, w)
      break
    case 'load': {
      const on = pieceOf(S.P.sup)
      const need = c.sacks ?? 0
      if (need && c.on.includes(on) && L.carry > 0) {
        u = Math.min(need, u + L.carry)
        L.carry = 0
        tell(S, 'road.drop')
      }
      // A paid pan answers to weight like any other, unless the sacks alone hold it.
      const heavy = all(L, c.when) && u >= need && (c.on.includes(on) || (need > 0 && !!c.keep))
      if (heavy) w = c.linger ?? 1
      else if (w > 0) w--
      if (heavy || w > 0 || (c.keep && v >= 1)) v = Math.min(1, v + 1 / c.rate)
      else v = Math.max(0, v - 1 / c.fall)
      if (c.off?.includes(on) && !heavy) v = Math.max(0, v - 1 / c.rate)
      break
    }
    case 'run':
      if (!u && all(L, c.from) && (!c.zone || inside(S, c.zone, by))) {
        u = 1
        if (!c.from || c.zone) tell(S, 'road.run')
      }
      if (u && (!c.hold || !met(L, c.hold))) v = Math.min(1, v + 1 / c.ticks)
      break
    case 'order':
    case 'part':
    case 'fact':
      break
  }
  L.v[i] = micro(v)
  L.u[i] = micro(u)
  L.w[i] = w
}
const inside = (S: S, z: { x0: number; x1: number; y0: number; y1: number }, by: number) =>
  S.P.x >= z.x0 && S.P.x <= z.x1 && S.P.y >= by + z.y0 && S.P.y <= by + z.y1

/** Machines, wind, water and dangers of a stage. Runs before the supports of the tick are worked out. */
export function stageTick(S: S, list: Contact[], st: Stage, L: Live, by = baseOf(st)) {
  const { P, R } = S
  if (L.back) respawn(S, st, L, by)
  last.set(P, { x: P.x, y: P.y, key: P.sup, act: R.act })
  L.t++
  const company = S.G.af?.ab?.atlas?.ledger
  if (company && st.id === 'walk.' + st.c + '.2' && company.feats.includes('freed.' + st.c)) {
    const channel = st.channels.findIndex((q) => q.k === 'fact' && q.id === 'freed')
    if (channel >= 0) L.v[channel] = L.u[channel] = 1
    if (st.c === 0 && !S.R.af?.ab?.sin?.road?.spine) {
      const drain = st.switches.find((q) => q.look === 'bell')
      if (drain) L.v[drain.ch] = L.u[drain.ch] = 1
    }
  }
  const on = pieceOf(P.sup)
  const was = on >= 0 ? poseAt(st, L, on) : null
  const olds = st.pieces.map((p, i) => (p.move ? poseAt(st, L, i) : null))
  for (let i = 0; i < st.channels.length; i++) advance(st, L, i, S, by)
  for (let i = 0; i < L.sw.length; i++) if (L.sw[i]! > 0) L.sw[i]!--
  // What carries the courier takes them along.
  if (was) {
    const now = poseAt(st, L, on)
    P.x = clamp(P.x + now.x - was.x, -st.half + HX, st.half - HX)
    P.y = P.y + now.y - was.y
    const q = st.pieces[on]!
    if (q.crumble && L.cr[on]! >= 0 && ++L.cr[on]! >= q.crumble) {
      L.cr[on] = -REGROW
      emit(S, 'crumble', 'fall', now.x, by + now.y, now.w)
      P.sup = null
      P.grace = 6
    } else if (q.crumble && L.cr[on] === 1) emit(S, 'crumble', '', now.x, by + now.y, now.w)
  }
  for (let i = 0; i < L.cr.length; i++) {
    const n = L.cr[i]!
    if (n < 0) L.cr[i] = n + 1
    else if (n > 0 && i !== on && !(st.pieces[i]!.crumble && n > 1)) L.cr[i] = 0
    else if (n > 1 && i !== on) {
      // A shelf that was left goes on breaking.
      if (++L.cr[i]! >= st.pieces[i]!.crumble!) {
        const p = poseAt(st, L, i)
        L.cr[i] = -REGROW
        emit(S, 'crumble', 'fall', p.x, by + p.y, p.w)
      }
    }
  }
  // A shelf that rises through the feet of a falling courier still catches them.
  const g = pullOf(st)
  if (P.sup === null && P.vy * g <= 0 && !P.hook && !P.ledge && P.g === g)
    for (let i = 0; i < olds.length; i++) {
      const a = olds[i]
      if (!a || st.pieces[i]!.sham || P.drop === pieceKey(i)) continue
      const b = poseAt(st, L, i)
      const feet = g * (P.y - by) - HY
      if (b.on && g * b.y > g * a.y && feet >= g * a.y - 1e-6 && feet < g * b.y && Math.abs(P.x - b.x) < b.w / 2 + HX)
        P.y = by + b.y + g * HY
    }
  fields(S, st, L, by)
  switches(S, st, L, by)
  collect(S, st, L, by)
  guests(S, st, L, by)
  if (!R.over) harms(S, list, st, L, by)
}

/** Whether the courier swims. In water a press of jump is a stroke and nothing else. */
export function swims(S: S, st: Stage, L: Live): boolean {
  const own = pullOf(st)
  const y = own * (S.P.y - baseOf(st))
  return st.fields.some((f) => {
    if (f.k !== 'water' || S.P.x < f.box.x0 || S.P.x > f.box.x1 || !all(L, f.when)) return false
    return y - HY < own * levelOf(L, f, own) - 1.5 && y + HY > (own > 0 ? f.box.y0 : -f.box.y1)
  })
}
function fields(S: S, st: Stage, L: Live, by: number) {
  const { P } = S
  const own = pullOf(st)
  let g: 1 | -1 = own
  for (const f of st.fields) {
    if (!all(L, f.when)) continue
    const b = f.box
    if (P.x < b.x0 || P.x > b.x1) continue
    // Heights along the fall, so that a turned stage needs no rules of its own.
    const top = f.k === 'water' ? own * levelOf(L, f, own) : own > 0 ? b.y1 : -b.y0
    const low = own > 0 ? b.y0 : -b.y1
    const feet = own * (P.y - by) - HY
    if (feet > top || feet + 2 * HY < low) continue
    if (f.k === 'flip') g = own > 0 ? -1 : 1
    else if (f.k === 'wind') {
      const k = f.by === undefined ? 1 : L.v[f.by]!
      if (P.dash || P.ledge || P.hook) continue
      if (f.vx) P.x = clamp(P.x + f.vx * k * DT * (P.sup === null ? 1 : 0.35), -st.half + HX, st.half - HX)
      const vy = P.vy * own
      if (f.vy && P.sup === null && k > 0) {
        // Open the coat to ride a gust. Falling through it is only slower.
        const want = P.glide > 0 || (S.fr.held & BIT.jump) !== 0 ? f.vy * own * k : -9
        if (vy < want) P.vy = own * Math.min(want, vy + (62 + (want > 0 ? 38 : 0)) * DT)
      }
    } else if (P.sup === null) {
      const deep = top - feet
      P.fast = 0
      P.air = S.st.dashes
      if (deep > 1.5) {
        // Under water every press of jump is a stroke, and rest carries upward.
        const y = own * S.fr.y
        P.vy += own * (clamp(y / 127, -1, 1) * 5 + (y < -57 ? 0 : 2.4) - P.vy * own) * 0.06
        if (S.fr.pressed & BIT.jump) P.vy = (S.G.af?.ab?.atlas?.ledger?.feats.includes('cloister.2') ? 13 : 8.5) * own
        P.jb = 0
      } else if (P.vy * own < 0) {
        P.vy *= 0.86
        P.grace = Math.max(P.grace, 2)
      } else if (P.vy * own < 1) P.grace = Math.max(P.grace, 2)
      P.vx *= 0.985
    }
  }
  const b = S.G.af?.ab?.atlas?.ledger
  if (st.id.startsWith('cloister.') && b?.feats.includes('cloister.5') && S.fr.y > 60 && S.fr.held & BIT.parry) g = -1
  if (P.g !== g) {
    P.g = g
    P.sup = null
    P.ledge = null
    P.glide = 0
    if (P.hook) detach(S)
    tell(S, 'road.turn')
  }
}

/** Middle of a switch in the world. */
export const switchAt = (st: Stage, L: Live, i: number, by = baseOf(st)) => {
  const p = placeOf(st, L, st.switches[i]!)
  return { x: p.x, y: by + p.y }
}
function struck(S: S, x: number, y: number, r: number): boolean {
  const { P, R } = S
  const a = P.atk
  if (a) {
    const m = S.C.moves[a.key]!
    if (a.t >= m.windup && a.t < m.windup + m.active && hitBox(strikeBox(S, m), box(x, y, 2 * r, 2 * r))) return true
  }
  return R.shots.some((q) => !q.boss && q.wait <= 0 && !q.from && hitBall(box(x, y, 2 * r, 2 * r), q.x, q.y, q.w / 2))
}
function switches(S: S, st: Stage, L: Live, by: number) {
  const { P, fr } = S
  const use = ((fr.pressed | P.pend) & BIT.interact) !== 0
  let best = -1
  let near = 2.3
  if (use)
    st.switches.forEach((q, i) => {
      const at = switchAt(st, L, i, by)
      const d = Math.hypot(P.x - at.x, P.y - at.y)
      if (q.look !== 'crack' && d < near && all(L, q.when)) {
        near = d
        best = i
      }
    })
  st.switches.forEach((q, i) => {
    const held = turns(st, i)
    if (L.sw[i]! > (held ? HELD - SPENT : 0) || !all(L, q.when)) {
      if (held && L.sw[i]! < HELD - 6 && struck(S, switchAt(st, L, i, by).x, switchAt(st, L, i, by).y, q.r))
        L.sw[i] = HELD - 7
      return
    }
    const at = switchAt(st, L, i, by)
    const hit = Math.abs(at.y - P.y) <= 12 && struck(S, at.x, at.y, q.r)
    if (hit && L.sw[i]! > 0) return void (L.sw[i] = HELD - 7)
    if (i !== best && !hit) return
    pull(S, st, L, i, at)
  })
}
export function pull(S: S, st: Stage, L: Live, i: number, at = switchAt(st, L, i)) {
  const { P } = S
  const q = st.switches[i]!
  const c = st.channels[q.ch]!
  L.sw[i] = turns(st, i) ? HELD : SPENT
  if (P.atk) P.atk.landed = true
  if (c.k === 'swing') {
    // A bell swings away from the blow.
    const side = Math.sign(at.x - P.x) || P.face
    L.u[q.ch] = micro(L.u[q.ch]! + side * c.push * ((2 * Math.PI) / c.every))
  } else if (c.k === 'lever') {
    L.u[q.ch] = q.act === 'set' ? q.n : (Math.round(L.u[q.ch]!) + 1) % c.n
    L.w[q.ch] = c.back ?? 0
  } else if (c.k === 'order') {
    const right = L.v[q.ch] === q.n
    if (!right && L.v[q.ch]! > q.n) return
    L.v[q.ch] = right ? q.n + 1 : 0
    tell(S, right ? 'road.step' : 'road.wrong', at.x, at.y, L.v[q.ch])
  } else if (c.k === 'run') L.u[q.ch] = 1
  emit(S, 'bell', `road.${q.look}`, at.x, at.y)
  tell(S, `road.hit:${q.look}`, at.x, at.y, i)
}

function collect(S: S, st: Stage, L: Live, by: number) {
  const { P } = S
  st.loot.forEach((q, i) => {
    if (L.got.includes(i) || !all(L, q.when)) return
    const at = placeOf(st, L, q)
    const reach = q.k === 'shard' ? S.st.pickup : Math.min(4, S.st.pickup)
    if (Math.hypot(P.x - at.x, P.y - by - at.y) > Math.max(1, reach)) return
    if (q.k === 'sack') {
      if (L.carry >= 3) return
      L.carry += q.n
    }
    L.got.push(i)
    tell(S, `road.loot:${q.k}`, at.x, by + at.y, i)
  })
}

/** Creatures come once the courier has reached their part of the stage. */
function guests(S: S, st: Stage, L: Live, by: number) {
  st.foes.forEach((q, i) => {
    if (!all(L, q.when)) return
    if (q.kind === 'sentinel' && q.opens === undefined && S.G.af?.ab?.atlas?.ledger?.worn.includes('lace')) return
    if (q.opens !== undefined) {
      if (
        (L.done && !st.loot.some((l) => l.k === 'crest')) ||
        L.v[q.opens] ||
        S.R.foes.some((f) => f.tag === 'road' && f.seq === i)
      )
        return
    } else if (L.came & (1 << i) || (L.done && S.C.feel?.impact && !st.loot.some((l) => l.k === 'crest'))) return
    const p = poseAt(st, L, q.on)
    if (Math.abs(S.P.y - by - p.y) > 11 || Math.abs(S.P.x - p.x - q.x) > 19) return
    L.came |= 1 << i
    const f = spawnFoe(S, { kind: q.kind, tag: 'road', seq: i, ord: S.R.ord, x: p.x + q.x, sy: by + p.y, summon: true })
    const guest = returned(st.id, i)
    const warden = guest === undefined ? undefined : wardens[guest]
    if (warden && S.R.af?.ab?.sin?.road?.bounty !== undefined)
      tell(S, 'sin:' + warden[0] + ' · ' + (st.kind === 'vault' ? 'Warden of the vault' : 'Warden of the cloister'))
    if (st.id.startsWith('verse.') && i === 0) f.hp = f.max = 365 + st.c * 42
    if (st.id === 'redpost') f.hp = f.max = 445
    if (st.id.startsWith('cloister.')) f.hp = f.max = 320 + st.c * 40
    if (st.kind === 'vault') f.hp = f.max = 270 + st.c * 25 - (f.kind === 'ub103' ? 82 : 0) + (f.max > 1000 ? 75 : 0)
    if (guest === MOON && S.R.af?.ab?.sin?.road?.spine) f.hp = f.max = 2150
    // Keep the unique summon id but pay ordinary spoils. Training and giant encounters stay separate.
    if (S.C.feel?.impact && !S.R.af?.ab?.sin?.titan && st.kind !== 'trial' && st.kind !== 'school') f.summon = false
    f.x0 = Math.max(-st.half, p.x - p.w / 2)
    f.x1 = Math.min(st.half, p.x + p.w / 2)
  })
}

function harms(S: S, list: Contact[], st: Stage, L: Live, by: number) {
  const { P } = S
  for (const h of st.harms) {
    if (harmState(L, h) !== 2) continue
    const area = harmBox(st, L, h, by)
    if (Math.abs((area.y0 + area.y1) / 2 - P.y) > 40) continue
    // Only a launched enemy counts. An unattended trap cannot farm the room.
    if (S.C.feel?.impact)
      for (const f of [...S.R.foes]) {
        if (
          f.tag === 'road' &&
          f.mode === 'stagger' &&
          f.lofted &&
          f.ord === S.R.ord &&
          hitBall(area, f.x, f.y, 0.72)
        ) {
          f.lofted = false
          f.vx = 0
          f.vy = 0
          hitFoe(S, f, Math.ceil(f.max * 0.48), { soul: 0, reso: false })
          emit(S, 'shatter', 'collision', f.x, f.y)
        }
      }
    const touch = hitBox(body(P), area)
    if (touch && h.back) L.back = true
    threaten(S, list, (b) => hitBox(b, area), {
      kind: h.parry ? 'strike' : 'world', id: `road.${h.id}`, dmg: 1, parry: !!h.parry, x: clamp(P.x, area.x0, area.x1), y: clamp(P.y, area.y0, area.y1),
    }) // prettier-ignore
  }
}

/** Back to the last checkpoint, with everything that ran away set back. */
export function respawn(S: S, st: Stage, L: Live, by = baseOf(st)) {
  const { P, R } = S
  L.back = false
  L.tries++
  st.channels.forEach((c, i) => {
    if (c.k === 'run') L.v[i] = L.u[i] = 0
    if (c.k === 'load' && c.sacks) return
    if (c.k === 'load') L.v[i] = L.w[i] = 0
  })
  L.cr.fill(0)
  R.shots = R.shots.filter((q) => !q.boss)
  if (P.hook) detach(S)
  const i = Math.max(0, L.cp)
  const p = poseAt(st, L, i)
  P.x = p.x
  P.g = pullOf(st)
  P.y = by + p.y + P.g * HY
  P.px = P.x
  P.py = P.y
  P.vx = P.vy = 0
  P.sup = pieceKey(i)
  P.mat = 'rest'
  P.dash = P.ledge = P.slide = P.drop = null
  P.small = false
  P.stun = 0
  P.inv = Math.max(P.inv, 96)
  R.af!.ab!.sin!.distance = 0
  tell(S, 'road.back')
}

/** Rock stops a body after it moved. Doors that close push it out on the nearer side. */
export function solid(S: S, st: Stage, L: Live, by = baseOf(st)) {
  const { P, R } = S
  if (st.blocks.length) {
    for (const w of st.blocks) {
      if (!all(L, w.when)) continue
      const y0 = by + w.y0
      const y1 = by + w.y1
      const b = body(P)
      if (b.y1 <= y0 + 1e-6 || b.y0 >= y1 - 1e-6) continue
      const part = halves(L, w.x0, w.x1).find(([x0, x1]) => b.x1 > x0 + 1e-6 && b.x0 < x1 - 1e-6)
      if (!part) continue
      const feats = S.G.af?.ab?.atlas?.ledger?.feats
      if (
        w.look === 'screen' &&
        P.dash?.dir &&
        (feats?.includes('cloister.1') || feats?.includes('cloister.6') || S.G.af?.ab?.atlas?.ledger?.hero === 'ember')
      ) {
        P.x = P.dash.dir > 0 ? w.x1 + HX + 0.02 : w.x0 - HX - 0.02
        if (feats?.includes('cloister.6')) R.soul = Math.min(100, R.soul + 4)
        emit(S, 'move', 'airTurn')
        continue
      }
      const q = { x0: part[0], x1: part[1] }
      const top = P.py - HY >= y1 - 0.02
      const low = P.py + HY <= y0 + 0.02
      if (top) {
        P.y = y1 + HY
        P.vy = Math.max(0, P.vy)
      } else if (low) {
        P.y = y0 - (b.y1 - P.y)
        P.vy = Math.min(0, P.vy)
        P.cut = false
      } else {
        const left = P.px + HX <= q.x0 + 0.02 || (P.px - HX < q.x1 - 0.02 && P.x < (q.x0 + q.x1) / 2)
        P.x = left ? q.x0 - HX : q.x1 + HX
        if ((left && P.vx > 0) || (!left && P.vx < 0)) P.vx = 0
        if (P.dash) P.dash = null
      }
      if (P.hook) detach(S)
    }
    R.shots = R.shots.filter(
      (s) => !st.blocks.some((q) => all(L, q.when) && s.x > q.x0 && s.x < q.x1 && s.y > by + q.y0 && s.y < by + q.y1),
    )
  }
  // Smooth walls give no hold.
  if (!st.grip && P.y - HY < by + st.top + 1 && P.y + HY > by - 1) {
    const lim = st.half - HX - 0.02
    if (Math.abs(P.x) > lim) P.x = lim * Math.sign(P.x)
  }
}
/** The picture moves from where the last tick left the courier, machines included. */
export function trail(S: S) {
  const was = last.get(S.P)
  // Whoever has only just fallen into the stretch was not carried by its machines yet.
  if (was?.act !== S.R.act) return
  S.P.px = was.x
  S.P.py = was.y
}

export function reward(S: S, k: string, n: number, x: number, y: number) {
  const { R } = S
  if (k === 'shard') credit(S, 8 * n, x, y)
  else if (k === 'heart') R.hp = Math.min(S.st.maxHp, R.hp + n)
  else if (k === 'plate') {
    const s = R.af!.ab!.s
    s.armor = Math.min(7, (s.armor ?? 0) + n)
  }
}
