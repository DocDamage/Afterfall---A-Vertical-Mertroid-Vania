import { tough } from '../content/feel.ts'
import { hostile } from '../afterfall/arms.ts'
import { owned } from '../afterfall/events.ts'
import { D, hash } from '../afterfall/kit/rules.ts'
import { plain } from '../afterfall/state.ts'
import type { Move } from '../content/schema.ts'
import { threaten, type Contact } from '../sim/combat.ts'
import { BODIES, FLYING, foeBox, spawnFoe } from '../sim/foes.ts'
import { box, clamp, credit, DT, emit, hitBox, hitLine, HY, sees, sign, toward, type Box, type S } from '../sim/kit.ts'
import { addShot } from '../sim/shots.ts'
import { round } from '../sim/stats.ts'
import type { Foe, Shot } from '../sim/types.ts'
import { COPY } from './arts.ts'
import { enemies } from './kit/content.mjs'
import { healthOf, SPECIES, type Species, type Way } from './species.ts'
import { bump, chapterOf, isOwn, kindOf, on, practice, put, speciesOf, tell } from './state.ts'
import type { Brain, Post } from './types.ts'

for (const s of SPECIES) {
  BODIES.set(kindOf(s.id), s.body)
  if (s.fly) FLYING.add(kindOf(s.id))
}
/** Catalogue entries of the new creatures. Attack names stay their own, so the base stepper never runs them. */
export const enemyDefs = () =>
  SPECIES.map((s) => {
    const e = enemies[s.id]!
    return {
      id: kindOf(s.id), hp: healthOf(s.id), damage: e.damage, drop: [16, 120, 90, 160][s.rank]!, attack: `ub.${s.ways[0]}`, tell: e.tell, active: 40, recovery: e.period,
    } // prettier-ignore
  })

const RANGED = new Set<Way>(['shoot', 'web', 'trap', 'throw', 'summon', 'sentinel', 'charm', 'flee', 'swarm'])
const LONG = new Set<Way>([
  'shoot',
  'web',
  'trap',
  'throw',
  'sentinel',
  'dive',
  'dash',
  'hunt',
  'burrow',
  'blink',
  'summon',
  'copy',
])
/** Active ticks of every way to attack. */
const SPAN: Record<Way, number> = {
  duel: 34, shoot: 14, blink: 30, guard: 26, sentinel: 18, flee: 14, dive: 40, dash: 38, parry: 58, charm: 44, swarm: 16, summon: 16, burrow: 60, eat: 28,
  throw: 16, hunt: 44, slam: 46, mimic: 30, pull: 42, trap: 14, web: 14, copy: 56, sting: 26,
} // prettier-ignore

export const brainOf = (a: Post, f: Foe): Brain =>
  (a.minds[f.id] ??= {
    k: 0, step: hash(f.id) % 3, guard: SPECIES[speciesOf(f.kind)]!.trait === 'brace' ? 48 : 0, rally: 0, ax: f.x, ay: f.y, two: false, z: 0, cool: 60 + (hash(f.id) % 60),
    got: 0, keep: '', kt: 0, kind: f.kind, x: f.x, y: f.y, sy: f.sy,
  }) // prettier-ignore
export const wayOf = (s: Species, b: Brain): Way => s.ways[b.k % s.ways.length]!
const angry = (s: Species, f: Foe) => s.trait === 'enrage' && f.hp < f.max * 0.45
/** Ticks until the present warning ends. */
export function warnOf(S: S, f: Foe): number {
  const s = SPECIES[speciesOf(f.kind)]!
  const fast = (angry(s, f) ? 0.78 : 1) * (S.R.af?.ch?.mode === 'eclipse' ? 0.8 : 1)
  return Math.max(26, round(enemies[s.id]!.tell * S.st.q.tell * fast))
}
/** Whether a creature can be touched at all right now. */
export function hidden(S: S, f: Foe): boolean {
  if (!isOwn(f.kind)) return false
  const b = S.R.af?.ub?.minds[f.id]
  const s = SPECIES[speciesOf(f.kind)]!
  if (!b) return false
  return (s.trait === 'phase' && b.z > 0) || (wayOf(s, b) === 'burrow' && f.mode === 'act' && f.t < 26)
}

/** Areas of the present or coming attack. The picture draws exactly this list. */
export function marks(S: S, f: Foe): Box[] {
  const a = S.R.af?.ub
  if (!a || !isOwn(f.kind)) return []
  const b = brainOf(a, f)
  const s = SPECIES[speciesOf(f.kind)]!
  const [w, h] = s.body
  const front = (r: number, up = 0.3) => box(f.x + f.face * (w / 2 + r / 2), f.y, r, h + up * 2)
  const floor = f.sy
  const g = S.geo.g
  switch (wayOf(s, b)) {
    case 'duel':
    case 'sting':
      return [front(2.6)]
    case 'eat':
    case 'mimic':
      return [front(2.2)]
    case 'parry':
      return [front(3)]
    case 'dash':
    case 'copy': {
      const to = f.face > 0 ? Math.min(f.x1, f.x + 7) : Math.max(f.x0, f.x - 7)
      return [box((f.x + to) / 2, f.y, Math.max(0.5, Math.abs(to - f.x)), h * 0.8)]
    }
    case 'blink':
      return [box(b.ax + f.face * 0.6, s.fly ? b.ay : f.y, 2.6, h)]
    case 'hunt':
    case 'burrow':
      return [box(clamp(f.lx, f.x0 + 0.6, f.x1 - 0.6), floor + g * 1.1, 2.4, 2.2)]
    case 'dive':
      return [box(f.lx, f.ly, 1.8, 1.8)]
    case 'slam':
      return [box(f.x, floor + g * 0.6, w + 3.4, 1.2)]
    case 'guard':
      return [box(f.x, floor + g * 0.55, w + 2, 1.1)]
    default:
      return []
  }
}
/** Straight line of a beam or a chain. */
export function lineOf(S: S, f: Foe): [number, number, number, number] | null {
  const a = S.R.af?.ub
  if (!a || !isOwn(f.kind)) return null
  const way = wayOf(SPECIES[speciesOf(f.kind)]!, brainOf(a, f))
  if (way !== 'sentinel' && way !== 'pull') return null
  const d = Math.hypot(f.lx - f.x, f.ly - f.y) || 1
  const l = way === 'pull' ? 8 : 22
  return [f.x, f.y, f.x + ((f.lx - f.x) / d) * l, f.y + ((f.ly - f.y) / d) * l]
}

const shot = (S: S, f: Foe, o: Partial<Shot> & Pick<Shot, 'form' | 'x' | 'y' | 'life'>) =>
  addShot(S, {
    src: f.kind, art: 'ub', w: 0.5, h: 0.5, dmg: round(1 * S.st.q.dmg), parry: true, soft: true, from: f.id, boss: false, ...o,
  }) // prettier-ignore
function fan(S: S, f: Foe, n: number, gap: number, v: number, o: Partial<Shot> = {}) {
  const at = Math.atan2(f.ly - f.y, f.lx - f.x)
  for (let i = 0; i < n; i++) {
    const r = at + (i - (n - 1) / 2) * gap
    shot(S, f, { form: 'ball', x: f.x + Math.cos(r) * 0.6, y: f.y + Math.sin(r) * 0.6, vx: Math.cos(r) * v, vy: Math.sin(r) * v, life: 260, ...o })
  }
} // prettier-ignore
/** Waves along the own shelf. They stop at its edge. */
function quake(S: S, f: Foe, v: number, dirs: (1 | -1)[] = [-1, 1]) {
  const g = S.geo.g
  for (const d of dirs) {
    const reach = d > 0 ? f.x1 - f.x : f.x - f.x0
    if (reach < 0.8) continue
    shot(S, f, { form: 'box', art: 'ub.quake', x: f.x + d * 0.7, y: f.sy + g * 0.5, vx: d * v, w: 0.9, h: 1, life: Math.min(150, Math.floor(((reach - 0.7) / v) * 120)), parry: false, soft: false })
  }
} // prettier-ignore
/** Floor below a point, so ground marks always lie on something. */
function floorAt(S: S, x: number, y: number): number {
  let best = -Infinity
  for (const p of S.sups) if (x > p.x0 - 0.5 && x < p.x1 + 0.5 && p.y <= y + 0.2 && p.y > best) best = p.y
  return Number.isFinite(best) ? best : S.geo.bottom
}

/** The moment in which a warning becomes an attack. */
function release(S: S, a: Post, f: Foe, s: Species, b: Brain, way: Way) {
  const { R, P } = S
  const more = s.rank > 0 ? 1 : 0
  const g = S.geo.g
  switch (way) {
    case 'shoot':
      fan(S, f, 3 + more * 2, 0.2, 9.5)
      break
    case 'web':
      fan(S, f, 1 + more, 0.3, 7.5, { art: 'ub.web', w: 0.95, h: 0.95 })
      break
    case 'swarm':
      for (let i = 0; i < 8 + more * 2; i++) {
        const r = (i * Math.PI * 2) / (8 + more * 2) + b.step * 0.3
        shot(S, f, { form: 'ball', x: f.x, y: f.y, vx: Math.cos(r) * 6.5, vy: Math.sin(r) * 6.5, life: 210, w: 0.42, h: 0.42 })
      }
      break
    case 'throw':
    case 'flee':
      for (let i = 0; i < 2 + more; i++) {
        const x = clamp(f.lx + (i - 0.5) * 2.4, -13, 13)
        shot(S, f, { form: 'ball', art: 'ub.lob', x: f.x, y: f.y, w: 0.7, h: 0.7, life: 78 + i * 10, move: { k: 'arc', x0: f.x, y0: f.y, x1: x, y1: floorAt(S, x, f.ly + 1) + g * 0.35, h: 3.2, n: 78 + i * 10 }, then: s.world === 2 ? 'puddle' : '' })
      }
      break
    case 'trap':
      for (let i = 0; i < 3 + more; i++) {
        const x = clamp(f.lx + (i - 1) * 2.5, -13, 13)
        shot(S, f, { form: 'box', art: 'ub.burst', x, y: floorAt(S, x, f.ly + 0.5) + g * 1.1, w: 1.7, h: 2.2, wait: 46 + i * 12, life: 12, parry: false, soft: false })
      }
      break
    case 'sentinel': {
      const l = lineOf(S, f)!
      shot(S, f, { form: 'line', art: 'ub.beam', x: l[0], y: l[1], x2: l[2], y2: l[3], w: 0.42, h: 0.42, life: 16, parry: false, soft: false })
      break
    }
    case 'charm':
      fan(S, f, 1 + more, 0.4, 5.5, { art: 'ub.heart', w: 0.75, h: 0.75 })
      break
    case 'summon': {
      const helpers = R.foes.filter((x) => x.summon && x.ord === f.ord).length
      if (helpers < 2 + more) {
        const list = SPECIES.filter((q) => q.rank === 0 && q.world === (s.world > 10 ? 10 : s.world) && q.id !== s.id && !q.ways.includes('summon'))
        const q = list[(b.step + hash(f.id)) % list.length]!
        const h = spawnFoe(S, { kind: kindOf(q.id), x: clamp(f.x - f.face * 1.6, f.x0 + 0.8, f.x1 - 0.8), sy: f.sy, ord: f.ord, tag: 'half', seq: 80 + (b.step % 10), summon: true })
        h.max = h.hp = tough(S.C, 15)
      } else fan(S, f, 3, 0.25, 9)
      break
    }
    case 'blink': {
      const x = clamp(b.ax, f.x0 + s.body[0] / 2, f.x1 - s.body[0] / 2)
      f.x = f.px = x
      if (s.fly) f.y = f.py = clamp(b.ay, S.geo.bottom + 1, S.geo.top - 1)
      f.face = sign(P.x - f.x)
      tell(S, `foe.blink:${f.id}`, f.x, f.y)
      break
    }
    case 'pull': {
      const l = lineOf(S, f)!
      const at = box(P.x, P.y, 0.9, 1.7)
      if (hitLine(at, l[0], l[1], l[2], l[3], 0.5) && P.inv <= 0 && !P.dash) {
        P.vx = clamp((f.x - P.x) * 2.4, -14, 14)
        if (P.sup !== null) P.vy = g * 4
        P.sup = null
        b.got = 1
        tell(S, 'foe.caught', P.x, P.y)
      } else b.got = 0
      break
    }
    case 'eat': {
      const prey = R.foes.find((o) => o !== f && o.summon && Math.abs(o.x - f.x) < 3)
      if (prey) {
        R.foes = R.foes.filter((o) => o !== prey)
        f.hp = Math.min(f.max, f.hp + 14)
        tell(S, 'foe.fed', f.x, f.y)
      }
      break
    }
    case 'copy':
      f.vx = 0
      break
    case 'sting':
      fan(S, f, 1, 0, 10)
      break
    default:
      break
  }
  void a
} // prettier-ignore

/** One active tick. Returns the areas that hurt right now. */
function strike(S: S, f: Foe, s: Species, b: Brain, way: Way, hold: (x: number) => number): Box[] {
  const { P } = S
  const [w, h] = s.body
  const g = S.geo.g
  const v = S.st.q.lunge * (angry(s, f) ? 1.2 : 1)
  const front = (r: number) => box(f.x + f.face * (w / 2 + r / 2), f.y, r, h + 0.6)
  const go = (speed: number) => (f.x = hold(f.x + f.face * speed * v * DT))
  switch (way) {
    case 'duel':
      go(f.t < 30 ? 7 : 0)
      return (f.t > 2 && f.t < 11) || (f.t > 19 && f.t < 29) ? [front(2.5)] : []
    case 'sting':
      go(f.t < 16 ? 13 : 0)
      return f.t < 14 ? [front(1.8)] : []
    case 'eat':
    case 'mimic':
      go(f.t < 18 ? 12 : 0)
      return f.t > 2 && f.t < 18 ? [front(1.9)] : []
    case 'dash':
      go(19)
      return [foeBox(S, f)]
    case 'copy':
      if (f.t < 22) {
        f.x = hold(f.x - clamp(P.vx, -9, 9) * DT)
        f.face = sign(P.x - f.x)
        return []
      }
      go(17)
      return [foeBox(S, f)]
    case 'blink':
      return f.t > 11 && f.t < 21 ? [front(2.4)] : []
    case 'parry': {
      // An answered blow turns the stance into a stroke.
      if (b.got > 0) {
        b.got++
        if (b.got === 14) tell(S, `foe.answer:${f.id}`, f.x, f.y)
        if (b.got > 14 && b.got < 24) {
          go(14)
          return [front(2.8)]
        }
        if (b.got > 34) f.t = SPAN.parry
      }
      return []
    }
    case 'hunt': {
      const n = SPAN.hunt - 4
      const k = Math.min(1, f.t / n)
      f.x = hold(f.sx + (hold(f.lx) - f.sx) * k)
      f.y = f.sy + g * (h / 2 + 13 * k * (1 - k))
      return [foeBox(S, f)]
    }
    case 'dive': {
      const d = Math.hypot(f.lx - f.x, f.ly - f.y)
      const step = 18 * v * DT
      if (d > step) {
        f.x += ((f.lx - f.x) / d) * step
        f.y += ((f.ly - f.y) / d) * step
      }
      return [foeBox(S, f)]
    }
    case 'burrow': {
      const rest = f.sy + (g * h) / 2
      if (f.t < 26) {
        f.y = rest - g * h * Math.min(1, f.t / 14)
        if (f.t === 25) f.x = f.px = hold(f.lx)
        return []
      }
      f.y = rest - g * h * Math.max(0, 1 - (f.t - 26) / 9)
      return f.t < 44 ? [box(f.x, f.sy + g * 1.1, 2.4, 2.2)] : []
    }
    case 'slam': {
      const k = Math.min(1, f.t / 28)
      f.y = f.sy + g * (h / 2 + 11 * k * (1 - k))
      if (f.t === 28) {
        quake(S, f, 10)
        tell(S, 'quake', f.x, f.sy, 2)
      }
      return f.t >= 28 && f.t < 36 ? [box(f.x, f.sy + g * 0.6, w + 3.4, 1.2)] : []
    }
    case 'guard':
      if (f.t === 6) {
        quake(S, f, 9)
        tell(S, 'quake', f.x, f.sy, 1)
      }
      return f.t > 4 && f.t < 14 ? [box(f.x, f.sy + g * 0.55, w + 2, 1.1)] : []
    case 'charm':
      if (Math.hypot(P.x - f.x, P.y - f.y) < 8 && !P.dash && !P.hook) P.vx = clamp(P.vx + sign(f.x - P.x) * 34 * DT, -11, 11)
      return []
    case 'pull':
      if (b.got && f.t > 18 && f.t < 30) return [front(2.2)]
      return []
    default:
      return []
  }
} // prettier-ignore

/** Runs one creature of this layer for one tick. */
export function stepCreature(S: S, f: Foe, list: Contact[]) {
  const { R, P, C, st } = S
  const { a } = on(S)!
  if (f.hp <= 0 || Math.abs(f.ord - R.ord) > 1) return
  if (f.tag === 'perch') return hover(S, f)
  const s = SPECIES[speciesOf(f.kind)]!
  const b = brainOf(a, f)
  const e = enemies[s.id]!
  const g = S.near.find((n) => n.s.ord === f.ord)?.g.g ?? 1
  const [w, h] = s.body
  const lo = f.x0 + w / 2
  const hi = f.x1 - w / 2
  const mid = (f.x0 + f.x1) / 2
  const hold = (x: number) => (lo > hi ? mid : clamp(x, lo, hi))
  const free = (a.stuns[f.id] ?? 0) - 200 > R.act
  f.px = f.x
  f.py = f.y
  if (f.hurtT > 0) f.hurtT--
  f.calm++
  if (b.rally > 0) b.rally--
  if (b.cool > 0) b.cool--
  // A great creature keeps its warning through light blows.
  if (s.rank && f.mode === 'stagger' && !free) {
    f.vx *= 0.25
    if (f.lofted) f.vy *= 0.5
    if (b.keep) {
      f.mode = b.keep
      f.t = b.kt
    } else f.t = Math.min(f.t, 12)
  }
  let tx = P.x
  let ty = P.y
  for (const d of R.decoys)
    if (Math.hypot(d.x - f.x, d.y - f.y) < Math.hypot(tx - f.x, ty - f.y)) {
      tx = d.x
      ty = d.y
    }
  const dist = Math.hypot(tx - f.x, ty - f.y)
  const arena = S.room.lock === 1 || !!a.trial || s.rank > 0
  const view = arena || Math.abs(f.y - R.cam) < 11
  const passive = R.af!.ch?.practice === 'training' && !R.af!.ch.endless
  const way = wayOf(s, b)
  // Den keepers, hunters and legends change at half of their health: a loud pause, then faster and in pairs.
  if (s.rank && !b.two && f.hp < f.max * 0.5 && b.z >= 0) {
    b.two = true
    b.rally = Math.max(b.rally, 90)
    f.mode = 'recover'
    f.t = 0
    f.sx = f.x
    f.lx = f.y
    tell(S, `foe.second:${s.id}`, f.x, f.y)
  }
  const quick = (angry(s, f) ? 1.35 : 1) * (b.rally > 0 ? 1.4 : 1) * (b.two ? 1.2 : 1)
  habits(S, a, f, s, b, quick)
  if (b.z < 0) return leaping(S, f, s, b, g)
  switch (f.mode) {
    case 'idle':
      if (dist <= (s.rank ? 16 : 10) && view && (arena || sees(S, f.x, f.y, tx, ty))) {
        f.mode = 'move'
        f.seen = 0
        if (put(on(S)!.k.met, s.id, 120)) tell(S, `met:${s.id}`, f.x, f.y)
      }
      break
    case 'move': {
      f.seen++
      const dx = Math.abs(tx - f.x)
      f.face = sign(tx - f.x)
      const far = RANGED.has(way)
      const shy = way === 'flee' || (s.trait === 'thief' && b.z > 0)
      const to = shy ? (dx < 7 ? -1 : 0) : far ? (dx > 9 ? 1 : dx < 4 ? -0.55 : 0) : dx > w / 2 + 1 ? 1 : 0
      f.x = hold(f.x + f.face * to * e.speed * 0.8 * quick * DT)
      if (dist > 15 && !arena) {
        f.mode = 'idle'
        break
      }
      const rest = Math.round((s.rank ? e.period * 0.45 : e.period * 0.6) / quick)
      const near = dx < (far ? 14 : LONG.has(way) ? 10 : w / 2 + 3.4) && Math.abs(ty - f.y) < (far || s.fly ? 9 : 3.2)
      if (!passive && view && f.seen >= rest && (near || (f.seen > rest * 3 && arena))) {
        f.mode = 'tell'
        f.t = 0
        f.lx = tx
        f.ly = ty
        f.sx = f.x
        aim(S, f, b, s)
        emit(S, 'telegraph', f.kind, f.x, f.y, warnOf(S, f))
      }
      break
    }
    case 'tell': {
      const n = warnOf(S, f)
      // Aim follows for the first half, then the drawn place is final.
      if (f.t < n * 0.5) {
        f.lx = tx
        f.ly = ty
        f.face = sign(tx - f.x)
        aim(S, f, b, s)
      }
      if (++f.t >= n) {
        f.mode = 'act'
        f.t = 0
        f.sx = f.x
        f.lofted = false
        emit(S, 'release', f.kind, f.x, f.y)
        if (way === 'parry') b.got = 0
        release(S, a, f, s, b, way)
      }
      break
    }
    case 'act': {
      const areas = strike(S, f, s, b, way, hold)
      if (areas.length)
        threaten(S, list, (o) => areas.some((q) => hitBox(o, q)), {
          id: f.kind, dmg: round(e.damage * st.q.dmg), x: f.x, y: f.y, parry: true, kind: 'strike',
          onParry: () => parried(S, a, f, s, way),
          onHit: () => bitten(S, f, s, b, way),
        }) // prettier-ignore
      if (++f.t >= SPAN[way]) {
        f.mode = 'recover'
        f.t = 0
        f.sx = f.x
        f.lx = f.y
        b.got = 0
        b.step++
        b.k = b.step % (s.ways.length === 2 ? 3 : 4)
        b.k = s.ways.length === 2 ? (b.k === 2 ? 1 : 0) : [0, 1, 0, 2][b.k]!
      }
      break
    }
    case 'recover': {
      // In the second phase every other blow is followed by the next one at once.
      const chain = b.two && b.step % 2 === 1 && f.t < 24
      const n = Math.round(e.period * (s.rank ? (b.two ? 0.36 : 0.45) : 0.6))
      if (s.fly) {
        const k = Math.min(1, f.t / (n * 0.8))
        f.y = f.lx + (f.hy - f.lx) * k
      }
      if (chain && f.t === 23 && !passive && !s.fly && Math.abs(ty - f.y) < 3.2 && dist < 10) {
        f.mode = 'tell'
        f.t = 0
        f.lx = tx
        f.ly = ty
        f.sx = f.x
        aim(S, f, b, s)
        emit(S, 'telegraph', f.kind, f.x, f.y, warnOf(S, f))
      } else if (++f.t >= n) {
        f.mode = 'move'
        f.seen = angry(s, f) ? 40 : 0
      }
      break
    }
    case 'stagger':
      if (--f.t <= 0) {
        f.mode = 'move'
        f.seen = 20
        f.lofted = false
      }
      break
  }
  b.keep = f.mode === 'tell' || f.mode === 'act' ? f.mode : ''
  b.kt = f.t
  settle(S, f, g, h, s, hold, way)
  b.x = f.x
  b.y = f.y
  b.sy = f.sy
  if (f.mode === 'stagger' || hidden(S, f) || (way === 'mimic' && f.mode === 'idle')) return
  const body = f.mode === 'act' && ['dash', 'hunt', 'dive', 'copy'].includes(way)
  threaten(S, list, (q) => hitBox(q, foeBox(S, f)), {
    id: f.kind, dmg: round((body ? e.damage : 1) * st.q.dmg), x: f.x, y: f.y, parry: body, kind: 'touch',
    onParry: () => parried(S, a, f, s, way),
    onHit: () => bitten(S, f, s, b, way),
  }) // prettier-ignore
  void C
}
/** A tame creature that only serves as a stepping stone. It gives way for a moment and returns. */
function hover(S: S, f: Foe) {
  f.px = f.x
  f.py = f.y
  if (f.hurtT > 0) f.hurtT--
  f.mode = 'move'
  f.vx = f.vy = 0
  f.lofted = false
  f.x = f.hx
  f.y = f.hy + Math.sin(S.R.act * 0.03 + f.hx) * 0.15
}
function aim(S: S, f: Foe, b: Brain, s: Species) {
  const { P } = S
  // Blinks aim behind the courier, everything else at the courier.
  b.ax = clamp(f.lx - P.face * (s.body[0] / 2 + 1.1), f.x0 + s.body[0] / 2, Math.max(f.x0 + s.body[0] / 2, f.x1 - s.body[0] / 2))
  b.ay = f.ly
} // prettier-ignore
function parried(S: S, a: Post, f: Foe, s: Species, way: Way) {
  a.copy = COPY[way] ?? 'flurry'
  a.stuns[f.id] = S.R.act + (s.rank ? 60 : 72) + 200
  f.mode = 'stagger'
  f.t = s.rank ? 60 : 72
  f.vx = sign(f.x - S.P.x) * 4
  brainOf(a, f).keep = ''
}
/** What a blow of a creature takes besides health. */
function bitten(S: S, f: Foe, s: Species, b: Brain, way: Way) {
  if (way === 'eat') f.hp = Math.min(f.max, f.hp + Math.round(f.max * 0.12))
  if (s.trait === 'thief' && b.z <= 0 && S.R.pouch > 0 && !practice(S)) {
    const n = Math.min(40, Math.ceil(S.R.pouch * 0.15))
    S.R.pouch -= n
    b.z = n
    tell(S, 'foe.stole', f.x, f.y, n)
  }
}

/** Traits that act on their own. */
function habits(S: S, a: Post, f: Foe, s: Species, b: Brain, quick: number) {
  const { R, P } = S
  void quick
  switch (s.trait) {
    case 'rally':
      if (b.cool === 0 && f.mode === 'move') {
        b.cool = 300
        let n = 0
        for (const o of R.foes)
          if (o !== f && isOwn(o.kind) && Math.hypot(o.x - f.x, o.y - f.y) < 7) {
            brainOf(a, o).rally = 150
            n++
          }
        if (n) tell(S, 'foe.rally', f.x, f.y)
      }
      break
    case 'regen':
      if (f.calm > 260 && f.hp < f.max && R.act % 24 === 0) f.hp++
      break
    case 'phase':
      if (b.z > 0) b.z--
      else if (b.cool === 0 && f.mode === 'move') {
        b.z = 54
        b.cool = 330
      }
      break
    case 'leap': {
      if (b.cool > 0 || f.mode !== 'move' || P.sup === null || s.fly || f.ord !== R.ord) break
      const to = S.geo.plats.find((p) => p.key === P.sup)
      if (!to || Math.abs(to.y - f.sy) < 0.1 || Math.abs(to.y - f.sy) > 9 || to.x1 - to.x0 < s.body[0] + 0.6) break
      if (S.room.lock === 1 && f.tag !== 'half' && Math.abs(to.y - f.sy) > 7) break
      b.cool = 420
      b.z = -44
      b.ax = clamp(P.x + f.face * -3, Math.max(to.x0, -13.9) + s.body[0] / 2, Math.min(to.x1, 13.9) - s.body[0] / 2)
      b.ay = to.y
      f.sx = f.x
      f.lx = f.y
      tell(S, 'foe.leap', f.x, f.y)
      break
    }
    case 'enrage':
      if (b.guard === 0 && f.hp < f.max * 0.45) {
        b.guard = 1
        tell(S, 'foe.rage', f.x, f.y)
      }
      break
  }
}
/** Jump to another shelf. Its new shelf counts from the landing on. */
function leaping(S: S, f: Foe, s: Species, b: Brain, g: 1 | -1) {
  b.z++
  const k = 1 + b.z / 44
  const y1 = b.ay + (g * s.body[1]) / 2
  f.x = f.sx + (b.ax - f.sx) * k
  f.y = f.lx + (y1 - f.lx) * k + g * 9 * k * (1 - k)
  f.face = sign(b.ax - f.sx)
  if (b.z < 0) return
  const p = S.geo.plats.find((q) => q.y === b.ay && b.ax >= q.x0 - 0.1 && b.ax <= q.x1 + 0.1)
  f.sy = b.ay
  if (p) {
    f.x0 = Math.max(p.x0, -13.9)
    f.x1 = Math.min(p.x1, 13.9)
  }
  f.hx = f.x
  f.hy = f.y
  f.vy = f.vx = 0
  b.z = 0
}

function settle(S: S, f: Foe, g: 1 | -1, h: number, s: Species, hold: (x: number) => number, way: Way) {
  if (Math.abs(f.vx) > 0.01) {
    const span = S.C.feel?.impact ? S.half - 0.6 : 13.4
    f.x = s.fly ? clamp(f.x + f.vx * DT, -span, span) : hold(f.x + f.vx * DT)
    f.vx = toward(f.vx, 0, 26 * DT)
  }
  if (s.fly) {
    if (f.vy) {
      f.y += f.vy * DT
      f.vy = toward(f.vy, 0, 40 * DT)
    }
    if (f.mode === 'move' || f.mode === 'idle' || f.mode === 'tell')
      f.y += (f.hy + Math.sin(S.R.act * 0.04 + f.hx) * 0.3 - f.y) * Math.min(1, 4 * DT)
    return
  }
  const rest = f.sy + (g * h) / 2
  if (f.mode === 'act' && ['hunt', 'slam', 'burrow'].includes(way)) return
  if (f.vy || Math.abs(f.y - rest) > 1e-6) {
    f.vy -= g * 38 * DT
    f.y += f.vy * DT
    if ((f.y - rest) * g <= 0) {
      f.y = rest
      f.vy = 0
      f.lofted = false
    }
  }
}

/** A braced front, a faded body and a waiting blade turn ordinary blows away. */
export function wards(S: S, f: Foe, m: Move): boolean {
  if (!isOwn(f.kind)) return false
  const w = on(S)
  if (!w) return false
  if (hidden(S, f)) return true
  const s = SPECIES[speciesOf(f.kind)]!
  const b = brainOf(w.a, f)
  const front = sign(S.P.x - f.x) === f.face
  const hard = ['break', 'burst', 'knock', 'spike'].includes(m.effect) || w.a.boost > 0
  if (wayOf(s, b) === 'parry' && f.mode === 'act' && front && b.got === 0 && !hard) {
    b.got = 1
    tell(S, `foe.ward:${f.id}`, f.x, f.y)
    return true
  }
  if (s.trait !== 'brace' || b.guard <= 0 || !front || f.mode === 'stagger' || f.mode === 'act' || f.mode === 'recover')
    return false
  b.guard -= hard ? 48 : 12
  if (b.guard > 0) return true
  b.guard = 0
  w.a.stuns[f.id] = S.R.act + 80 + 200
  f.mode = 'stagger'
  f.t = 80
  tell(S, 'foe.open', f.x, f.y)
  return false
}
/** Thorns that answer a blow. */
export function stung(S: S, f: Foe) {
  if (!isOwn(f.kind) || f.hp <= 0) return
  const s = SPECIES[speciesOf(f.kind)]!
  const b = brainOf(on(S)!.a, f)
  if (s.trait !== 'spines' || b.cool > 0) return
  b.cool = 190
  for (let i = 0; i < 5; i++) {
    const r = Math.PI * (0.15 + i * 0.175)
    shot(S, f, { form: 'ball', art: 'ub.thorn', x: f.x, y: f.y, vx: Math.cos(r) * 7, vy: Math.sin(r) * 7 * S.geo.g, wait: 22, life: 130, w: 0.36, h: 0.36 })
  }
} // prettier-ignore

/** Notes every fall of this tick once, whatever dealt the last blow. */
export function mourn(S: S) {
  const { k, a } = on(S)!
  const { R } = S
  for (const e of S.ev) {
    if (e.kind !== 'kill') continue
    a.last = isOwn(e.id) ? speciesOf(e.id) : a.last
    const own = !practice(S)
    if (own && e.n > 0) k.kills++
    if (!isOwn(e.id)) continue
    const s = SPECIES[speciesOf(e.id)]!
    const id = Object.keys(a.minds).find((x) => a.minds[x]!.kind === e.id && Math.hypot(a.minds[x]!.x - e.x, a.minds[x]!.y - e.y) < 2.5 && !R.foes.some((f) => f.id === x))
    const b = id ? a.minds[id]! : null
    if (id) delete a.minds[id]
    if (own && e.n > 0) {
      bump(k.slain, String(s.id), 200)
      if (k.slain[s.id] === 1) tell(S, `slain:${s.id}`, e.x, e.y)
    }
    if (!b || !R.p || e.n === 0) continue
    if (s.trait === 'thief' && b.z > 0) credit(S, Math.round(b.z * 1.5), e.x, e.y)
    if (s.trait === 'burst') addShot(S, { src: e.id, art: 'ub.burst', form: 'ball', x: e.x, y: e.y, w: 3.2, h: 3.2, wait: 48, life: 8, dmg: 1, boss: false, from: '' })
    if (s.trait === 'split' && s.rank === 0)
      for (const d of [-1, 1]) {
        const p = S.near.flatMap((n) => n.g.plats).find((q) => q.y === b.sy && e.x >= q.x0 && e.x <= q.x1)
        if (!p) continue
        const f = spawnFoe(S, { kind: e.id, x: clamp(e.x + d * 0.9, p.x0 + 0.9, p.x1 - 0.9), sy: b.sy, ord: R.ord, tag: 'half', seq: 90 + (d + 1) / 2, summon: true })
        f.max = f.hp = Math.max(6, Math.round(S.C.enemies[kindOf(s.id)]!.hp * 0.3))
        f.mode = 'stagger'
        f.t = 40
      }
  }
  if (R.act % 120 === 0) for (const id of Object.keys(a.minds)) if (!R.foes.some((f) => f.id === id)) delete a.minds[id]
} // prettier-ignore

/** Rooms whose original cast matters for a lesson, a story or a proof keep it. */
const KEEP = /(\.lesson|\.vault|^bridge|^surface|^training|^station|^hidden|^ub\.)/
/** Gives a part of the ordinary spawns to the species of the chapter. Unseen ones come first. */
export function convert(S: S, f: Foe) {
  const w = on(S)
  if (
    !w ||
    isOwn(f.kind) ||
    f.summon ||
    f.kind === 'fly' ||
    (f.tag !== 'optional' && f.tag !== 'required') ||
    owned(S, f)
  )
    return
  const { R } = S
  const room = S.C.rooms[R.rooms[f.ord]?.tid ?? '']
  const m = R.af!.ch?.mode
  if (!room || KEEP.test(plain(room.id)) || m === 'survival') return
  const c = chapterOf(room.world, room.id)
  if (c < 0) return
  const n = hash(`${R.seed}:${f.ord}:${f.seq}:${plain(room.id)}`)
  if (n % 3 === 0 && m !== 'eclipse') return
  // Once the letter of a circle is home, its lift stands open and the creatures of the annexes come through.
  const open = c < 9 && D.branches.some((b) => b.from === room.world && S.G.af!.p.letters.includes(b.id))
  const s = pickFor(S, f, open && n % 4 === 1 ? 10 : c, n)
  if (s) become(S, f, s)
}
/** The species of a chapter that suits a place best. The ones that were not beaten yet come first. */
function pickFor(S: S, f: Foe, c: number, n: number): Species | undefined {
  const { k } = on(S)!
  const fly = FLYING.has(f.kind)
  const score = (s: Species) => (k.slain[s.id] ?? 0) * 4 + (s.fly === fly ? 0 : 6) + (S.R.foes.some((o) => o.kind === kindOf(s.id)) ? 5 : 0) + ((n >>> 4) + s.id * 7) % 5
  return SPECIES.filter((s) => s.rank === 0 && s.world === c && room3(f, s)).sort((p, q) => score(p) - score(q) || p.id - q.id)[0]
} // prettier-ignore
/** An annex whose letter is home has new tenants on its shelves, once in every descent. */
export function tenants(S: S, branch: string) {
  const { R } = S
  if (practice(S) || !S.G.af!.p.letters.includes(branch)) return
  S.geo.plats.slice(1, -1).forEach((p, i) => {
    if (p.mat !== 'stone' || i % 2 !== R.seed % 2) return
    const n = hash(`${R.seed}:${branch}:${i}`)
    const f = spawnFoe(S, { kind: n % 3 ? 'gargoyle' : 'wisp', x: (p.x0 + p.x1) / 2, sy: p.y, ord: R.ord, tag: 'tenant', seq: 30 + i })
    const s = pickFor(S, f, 10, n)
    if (s) become(S, f, s)
  })
} // prettier-ignore
const room3 = (f: Foe, s: Species) => f.x1 - f.x0 >= s.body[0] + 1.2
export function become(S: S, f: Foe, s: Species) {
  const g = S.near.find((n) => n.s.ord === f.ord)?.g.g ?? 1
  f.kind = kindOf(s.id)
  f.max = f.hp = Math.max(1, round(S.C.enemies[f.kind]!.hp * S.st.q.hp))
  f.y = f.py = f.hy = f.sy + g * (s.fly ? 2.7 : s.body[1] / 2)
  f.x = f.px = f.hx = clamp(f.x, f.x0 + s.body[0] / 2, f.x1 - s.body[0] / 2)
}
export { hostile, HY }
