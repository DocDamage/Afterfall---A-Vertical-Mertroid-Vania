import { hostile, zap } from '../afterfall/arms.ts'
import { bossBox } from '../sim/boss.ts'
import { foeBox, foeSize } from '../sim/foes.ts'
import { weaponPower, addSoul, clamp, DT, hitBall, HX, HY, sign, type S } from '../sim/kit.ts'
import { detach } from '../sim/player.ts'
import type { Foe } from '../sim/types.ts'
import { bosses } from './kit/content.mjs'
import { weapons } from './company.ts'
import { isOwn, on, speciesOf, tell } from './state.ts'
import type { Fx, FxKind, Post } from './types.ts'

export interface Aim { id: string; x: number; y: number; f: Foe | null } // prettier-ignore
/** Art behind each guardian power, in the order of the guardians. */
export const POWER_ARTS = [
  'pulse', 'pull', 'eat', 'coin', 'drag', 'raise', 'crush', 'mirror', 'ice', 'flurry', 'splitTime', 'launch', 'glyph', 'return', 'adapt', 'break',
  'pin', 'stop', 'bind', 'draw', 'ribbons', 'wings',
] as const // prettier-ignore
/** Art behind each form finisher. */
export const FORM_ARTS = ['pin', 'coin', 'crush', 'mirror', 'bind', 'eat', 'stop'] as const
export const FORM_IDS = ['pride', 'greed', 'wrath', 'envy', 'lust', 'gluttony', 'sloth', 'unbound'] as const

export function effect(S: S, k: FxKind, x: number, y: number, t: number, r: number, o: Partial<Fx> = {}): Fx {
  const a = S.R.af!.ub!
  const w = S.C.feel
  if (w) {
    r *= w.wide
    t = Math.round(t * w.long)
  }
  const q: Fx = {
    id: ++a.serial,
    k,
    a: S.R.weapon,
    x,
    y,
    vx: 0,
    vy: 0,
    t,
    n: t,
    r,
    dmg: 0,
    f: S.P.face,
    hits: [],
    ...o,
  }
  a.fx.push(q)
  if (a.fx.length > 72) a.fx.shift()
  return q
}
/** Everything of this room that an attack may look for, nearest first. */
export function targets(S: S, x = S.P.x, y = S.P.y, range = 16): Aim[] {
  const { R } = S
  const out: Aim[] = R.foes.filter((f) => hostile(S, f) && f.ord === R.ord).map((f) => ({ id: f.id, x: f.x, y: f.y, f }))
  const b = R.boss
  if (b && !['intro', 'phase', 'dead'].includes(b.mode)) out.push({ id: 'boss', x: b.x, y: b.y, f: null })
  const d = (q: Aim) => Math.hypot(q.x - x, q.y - y)
  return out.filter((q) => d(q) <= range).sort((p, q) => d(p) - d(q) || (p.id < q.id ? -1 : 1))
} // prettier-ignore
export const nearest = (S: S, x?: number, y?: number, range?: number) => targets(S, x, y, range)[0] ?? null

/** Holds an ordinary enemy. A second hold in a row is short, so nobody can be kept still for good. */
export function stun(S: S, a: Post, f: Foe, n: number) {
  if (f.hp <= 0 || f.kind === 'fly') return
  const free = S.R.act >= (a.stuns[f.id] ?? 0)
  const heavy = isOwn(f.kind) && S.C.enemies[f.kind]!.hp >= 110
  f.mode = 'stagger'
  f.t = Math.max(f.t, free ? Math.round(n * (heavy ? 0.5 : 1)) : 12)
  if (free) a.stuns[f.id] = S.R.act + n + 200
}
/** One hit per effect for everything inside a circle. */
export function area(
  S: S,
  x: number,
  y: number,
  r: number,
  dmg: number,
  hits: string[],
  pre = '',
  quiet = true,
): number {
  return dmg > 0 ? zap(S, (b) => hitBall(b, x, y, r), Math.max(1, Math.round(dmg)), hits, { quiet, pre }) : 0
}
const bolt = (S: S, a: string, vx: number, vy: number, dmg: number, o: Partial<Fx> = {}) =>
  effect(S, 'bolt', S.P.x + S.P.face * 0.7, S.P.y + 0.1, 130, 0.45, { a, vx, vy, dmg, ...o })
function heal(S: S, a: Post, n: number, every: number) {
  if (S.R.act - a.healed < every || S.R.hp >= S.st.maxHp) return
  a.healed = S.R.act
  S.R.hp = Math.min(S.st.maxHp, S.R.hp + n)
  tell(S, 'heal', S.P.x, S.P.y, n)
}
/** Opens the brass of a wall, a door or a breakable shelf near a blow. The place rules decide what that means. */
export const breaks = new Set(['split', 'break', 'crush'])

/** The special action of a weapon family. `big` is the version of an ultimate. */
export function art(S: S, key: string, dmg: number, big = false, at: Aim | null = nearest(S)) {
  const { P, R } = S
  const { a } = on(S)!
  const d = P.face
  const x = P.x
  const y = P.y
  const g = P.g
  const tx = at?.x ?? x + d * 3
  const ty = at?.y ?? y
  const r = big ? 6 : 3
  const mine: string[] = []
  tell(S, `art:${key}`, x, y, big ? 1 : 0)
  const near = (n: number) => R.foes.filter((f) => hostile(S, f) && f.ord === R.ord && Math.hypot(f.x - x, f.y - y) < n)
  const rise = (v: number) => {
    P.vy = g * v
    P.sup = null
    P.grace = 0
    P.cut = false
  }
  switch (key) {
    case 'harvest':
      if (area(S, x, y, r, dmg, mine)) heal(S, a, 1, big ? 240 : 900)
      effect(S, 'echo', tx, ty, 26, r * 0.6, { dmg: dmg * 0.6 })
      break
    case 'flurry':
      for (let i = 0; i < (big ? 9 : 4); i++) effect(S, 'echo', tx + Math.sin(i * 2) * 1.2, ty + Math.cos(i) * 0.5, 5 + i * 7, 1.6, { dmg: dmg * 0.4 })
      break
    case 'split':
    case 'break':
    case 'crush':
      for (let i = 0; i < (big ? 7 : 3); i++) effect(S, 'smash', x + (i + 1) * d * 1.7, y - g * (HY - 0.5), 6 + 5 * i, 1.6, { dmg: dmg * 0.6 })
      tell(S, 'quake', x + d * 2, y, big ? 2 : 1)
      break
    case 'pull':
    case 'drag':
      for (const f of near(r * 2.4)) {
        const [w] = foeSize(f.kind)
        const to = x + sign(f.x - x) * (0.9 + w / 2)
        if (w < 2) f.x = clamp(f.x + clamp(to - f.x, -4, 4), f.x0 + w / 2, Math.max(f.x0 + w / 2, f.x1 - w / 2))
        f.vx = 0
        stun(S, a, f, 37)
        effect(S, 'thread', f.x, f.y, 34, 1)
      }
      area(S, x, y, r, dmg * 0.6, mine)
      if (key === 'drag' && at) {
        P.vx = clamp((tx - x) * 3, -14, 14)
        rise(8)
      }
      break
    case 'pin':
      if (at?.f) stun(S, a, at.f, big ? 105 : 60)
      bolt(S, 'lance', 24 * d, 0, dmg)
      if (big) for (const v of [-6, 6]) bolt(S, 'lance', 22 * d, v, dmg * 0.7)
      break
    case 'pulse':
      for (let j = 0; j < (big ? 5 : 3); j++) effect(S, 'pulse', x, y, 8 + j * 22, r * 1.1, { dmg: dmg * 0.45 })
      break
    case 'glyph':
      for (let j = -1; j <= 1; j++) effect(S, 'glyph', tx + j * 2, ty, 60 + 12 * j, big ? 2.6 : 1.7, { dmg: dmg * 0.7 })
      break
    case 'launch':
      if (at?.f && Math.hypot(tx - x, ty - y) < r + 1.5) {
        at.f.vy = S.geo.g * 16
        at.f.lofted = true
        stun(S, a, at.f, 60)
      }
      rise(12)
      area(S, x, y, r * 0.8, dmg, mine)
      break
    case 'bind':
      for (const f of near(r * 2.2)) {
        a.binds[f.id] = R.act + 300
        stun(S, a, f, 50)
        effect(S, 'thread', f.x, f.y, 60, 1)
      }
      area(S, x, y, r * 2.2, dmg * 0.4, mine)
      break
    case 'stop':
      a.slow = Math.max(a.slow, big ? 330 : 150)
      area(S, x, y, r, dmg * 0.6, mine)
      break
    case 'return':
      for (let j = -1; j <= 1; j++) bolt(S, 'razor', 16 * d, j * 4, dmg * 0.55, { t: 150, n: 150 })
      if (big) effect(S, 'well', tx, ty, 150, 4.5, { dmg: dmg * 0.25 })
      break
    case 'draw':
    case 'ice':
      effect(S, 'floor', x + d * 2.2, Math.max(S.geo.bottom + 0.6, y - g * (HY + 0.05)), big ? 620 : 380, 2.4)
      effect(S, 'glyph', tx, ty, 40, 2, { dmg: dmg * 0.8 })
      if (key === 'ice') for (const f of near(r * 1.4)) stun(S, a, f, 120)
      break
    case 'ribbons':
      for (const v of [-1, 1] as const) effect(S, 'ribbon', x, y, 150, 1.4, { dmg: dmg * 0.4, f: v })
      break
    case 'eat': {
      const eaten = R.shots.filter((q) => q.wait <= 0 && q.dmg > 0 && Math.hypot(q.x - x, q.y - y) < r * 1.4)
      if (eaten.length) R.shots = R.shots.filter((q) => !eaten.includes(q))
      a.stored = Math.min(5, a.stored + eaten.length)
      for (let j = 0; j < 1 + a.stored; j++) bolt(S, 'fang', 15 * d, (j - a.stored / 2) * 2.4, dmg * 0.6)
      if (area(S, x + d, y, r * 0.7, dmg * 0.6, mine)) heal(S, a, 1, 900)
      a.stored = 0
      break
    }
    case 'coin':
      for (let j = 0; j < (big ? 7 : 3); j++) bolt(S, 'coin', d * 20, (j - (big ? 3 : 1)) * 4, dmg * 0.5, { t: 145, n: 145 })
      break
    case 'raise':
      effect(S, 'ally', x + d, y, big ? 600 : 420, 2.2, { a: String(Math.max(0, a.last)), dmg: dmg * 0.5 })
      break
    case 'mirror':
    case 'splitTime':
      effect(S, 'double', x - d * 1.6, y, big ? 420 : 240, 1, { a: key, dmg })
      effect(S, 'echo', tx, ty, key === 'mirror' ? 34 : 12, 2, { dmg: dmg * 0.6 })
      break
    case 'adapt':
      art(S, P.sup === null ? 'wings' : a.n > 2 ? 'flurry' : 'pin', dmg, big, at)
      break
    case 'wings':
      P.air = Math.max(P.air, 1)
      rise(12)
      P.inv = Math.max(P.inv, 30)
      area(S, x, y, r, dmg, mine)
      effect(S, 'pulse', x, y, 30, r, { dmg: dmg * 0.4 })
      break
  }
} // prettier-ignore

/** Damage unit of this layer's own effects. It follows the weapon in hand and every ordinary bonus. */
export const unit = (S: S) => weaponPower(S.C, S.R) * S.st.dmg

/** Advances everything that acts on its own. */
export function stepFx(S: S) {
  const { a } = on(S)!
  const { P, R } = S
  for (const q of [...a.fx]) {
    if (q.k !== 'judge') q.t--
    const age = q.n - q.t
    switch (q.k) {
      case 'echo':
      case 'smash':
      case 'pulse':
      case 'glyph':
        if (q.t === 1) {
          const n = area(S, q.x, q.y, q.r, q.dmg, q.hits)
          if (q.k !== 'echo' || n) tell(S, `fx:${q.k}`, q.x, q.y, n)
        }
        break
      case 'pair':
        if (q.t === 0) art(S, q.a, q.dmg)
        break
      case 'well': {
        for (const f of R.foes)
          if (hostile(S, f) && Math.hypot(f.x - q.x, f.y - q.y) < q.r && foeSize(f.kind)[0] < 2) f.x = clamp(f.x + clamp(q.x - f.x, -0.03, 0.03), f.x0 + 0.7, Math.max(f.x0 + 0.7, f.x1 - 0.7))
        if (age % 30 === 0) area(S, q.x, q.y, q.r * 0.6, q.dmg, q.hits, `${age}:`)
        break
      }
      case 'ribbon':
        q.x = P.x + Math.cos(q.t * 0.08) * q.f * 2.6
        q.y = P.y + 0.4 + Math.sin(q.t * 0.08) * q.f * 1.4
        if (age % 18 === 0) area(S, q.x, q.y, q.r, q.dmg, q.hits, `${age}:`)
        break
      case 'ally': {
        const to = targets(S, q.x, q.y, 14)[0]
        const goal = to ? to.x - sign(to.x - q.x) * 1.2 : P.x - P.face * 1.6
        if (to) q.f = sign(to.x - q.x)
        q.x += clamp(goal - q.x, -0.06, 0.06)
        q.y += clamp((to?.y ?? P.y) - q.y, -0.05, 0.05)
        if (to && Math.hypot(to.x - q.x, to.y - q.y) < 2.2 && age % 45 === 0) {
          area(S, to.x, to.y, 1.4, q.dmg, q.hits, `${age}:`)
          tell(S, 'ally', to.x, to.y)
        }
        break
      }
      case 'double':
        q.x += (P.x - P.face * 1.6 - q.x) * 0.2
        q.y += (P.y - q.y) * 0.2
        q.f = P.face
        break
      case 'bolt':
        fly(S, a, q)
        break
    }
  }
  a.fx = a.fx.filter((q) => q.t > 0)
} // prettier-ignore

function fly(S: S, a: Post, q: Fx) {
  const age = q.n - q.t
  if (q.a === 'razor' && age > 45) {
    q.vx = (S.P.x - q.x) * 5
    q.vy = (S.P.y - q.y) * 5
    if (age > 50 && Math.hypot(S.P.x - q.x, S.P.y - q.y) < 0.8) q.t = 0
  }
  q.x += q.vx * DT
  q.y += q.vy * DT
  const lim = S.half - 0.3
  const out = Math.abs(q.x) > lim || q.y > S.geo.top || q.y < S.geo.bottom
  if (out && q.a === 'coin' && q.hits.length < 6) {
    // Coins leave a wall toward the next enemy that they have not touched.
    q.x = clamp(q.x, -lim, lim)
    q.y = clamp(q.y, S.geo.bottom, S.geo.top)
    const to = targets(S, q.x, q.y, 20).find((t) => !q.hits.includes(t.id))
    q.hits.push(`wall${q.t}`)
    if (to) {
      const l = Math.hypot(to.x - q.x, to.y - q.y) || 1
      q.vx = ((to.x - q.x) / l) * 21
      q.vy = ((to.y - q.y) / l) * 21
    } else q.vx *= -1
    tell(S, 'coin', q.x, q.y)
  } else if (out) q.t = 0
  const pre = q.a === 'razor' && age > 45 ? 'back:' : ''
  const n = zap(S, (b) => hitBall(b, q.x, q.y, q.r), Math.max(1, Math.round(q.dmg)), q.hits, { quiet: true, pre })
  if (n && !['lance', 'coin', 'razor'].includes(q.a)) q.t = 0
  void a
}

/** Length of an ultimate. The blow lands in the middle, so its picture is seen before it counts. */
export const SCENE = 108
const BLOW = 54
export function beginJudge(S: S, name: string, dmg: number, form = -1) {
  const { a } = on(S)!
  const { P } = S
  if (P.hook) detach(S)
  P.dash = null
  P.slide = null
  P.small = P.cur = false
  P.atk = null
  P.chain = null
  a.judge = { a: name, t: 0, form, dmg }
  a.fx.push({
    id: ++a.serial,
    k: 'judge',
    a: name,
    x: P.x,
    y: P.y,
    vx: 0,
    vy: 0,
    t: SCENE,
    n: SCENE,
    r: 6,
    dmg: 0,
    f: P.face,
    hits: [],
  })
  tell(S, `judge:${name}`, P.x, P.y, form)
}
/** Holds the courier through an ultimate. Returns true while it runs. */
export function stepJudge(S: S): boolean {
  const { a } = on(S)!
  const { P, R } = S
  const j = a.judge
  if (!j) return false
  P.px = P.x
  P.py = P.y
  P.vx = P.vy = 0
  P.inv = Math.max(P.inv, 30)
  P.ab = P.jb = P.db = 0
  j.t++
  const q = a.fx.find((v) => v.k === 'judge')
  if (q) q.t = Math.max(1, SCENE - j.t)
  if (j.t === BLOW) {
    const t = nearest(S)
    const kit = j.form < 0 ? weapons.find((w) => w.ultimate === j.a)?.kit : FORM_ARTS[j.form]
    if (kit) art(S, kit, j.dmg * 0.3, true, t)
    else for (const k of FORM_ARTS) art(S, k, j.dmg * 0.09, false, t)
    R.freeze = Math.max(R.freeze, 6)
  }
  const pulse = [BLOW, BLOW + 12, BLOW + 24].indexOf(j.t)
  if (pulse >= 0 && q) {
    area(S, P.x, P.y, 9, j.dmg / 3, q.hits, `${pulse}:`)
    tell(S, 'judge.blow', P.x, P.y, pulse)
  }
  if (j.t < SCENE) return true
  if (q) q.t = 0
  a.judge = null
  P.inv = Math.max(P.inv, 24)
  return false
}

/** Shares a part of a blow with everything that hangs on the same thread. */
export function sharePain(S: S, a: Post, f: Foe, dmg: number) {
  if ((a.binds[f.id] ?? 0) <= S.R.act) return
  for (const o of [...S.R.foes]) if (o !== f && (a.binds[o.id] ?? 0) > S.R.act) zap(S, () => true, Math.max(1, Math.round(dmg * 0.4)), [], { quiet: true, only: o.id })
} // prettier-ignore
/** Copied style of an attacker that was parried in the Envy form. */
export const COPY: Record<string, string> = { shoot: 'coin', summon: 'raise', pull: 'pull', dive: 'launch', guard: 'pin', blink: 'mirror', trap: 'glyph', web: 'bind', eat: 'eat', slam: 'crush', throw: 'coin', charm: 'ribbons', copy: 'mirror', sting: 'flurry' } // prettier-ignore
export const spellName = (i: number) => bosses[i]?.spell ?? ''
export { addSoul, bossBox, foeBox, HX, speciesOf }
