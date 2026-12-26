import type { Move, WeaponId } from '../content/schema.ts'
import { BIT } from '../input/frame.ts'
import { bossBox, hurtBoss } from '../sim/boss.ts'
import { defend, hitFoe, moveDamage, strikeBox, type Contact } from '../sim/combat.ts'
import { foeBox } from '../sim/foes.ts'
import {
  addSoul, body, box, clamp, DT, HX, HY, hitBall, hitBox, sees, sign, type Box, type S,
} from '../sim/kit.ts' // prettier-ignore
import { detach, endDash, place, type Intent } from '../sim/player.ts'
import { round } from '../sim/stats.ts'
import type { Atk, Foe, Shot } from '../sim/types.ts'
import { chainTarget, finishable, guard, schedule } from './kit/combat.ts'
import { bits, collectSpill, D, modifiers, perfect, spill, swap, transform } from './kit/rules.ts'
import { armory, isExtra, push, say } from './state.ts'
import type { Bolt } from './types.ts'

/** Foes read their damage in courier hearts. One heart is worth this much against an enemy. */
export const HEART = 10
const PICK = Object.fromEntries(D.weapons.map((w) => [w.id, w])) as Record<string, (typeof D.weapons)[number]>
export const node = (S: S, id: string) => S.G.af!.p.skills[S.R.weapon]?.includes(id) ?? false
const verbOf = (key: string) => key.slice(key.indexOf('.') + 1)

export const hostile = (S: S, f: Foe) =>
  f.hp > 0 && Math.abs(f.ord - S.R.ord) <= 1 && f.kind !== 'fly' && S.R.af!.charm?.id !== f.id
/** Damages everything a test accepts, once per id in the shared ledger. */
export function zap(
  S: S,
  test: (b: Box) => boolean,
  dmg: number,
  hits: string[],
  o: { quiet?: boolean; pre?: string; only?: string } = {},
): number {
  const { R } = S
  const pre = o.pre ?? ''
  let n = 0
  for (const f of [...R.foes]) {
    if (!hostile(S, f) || hits.includes(pre + f.id) || (o.only && o.only !== f.id) || !test(foeBox(S, f))) continue
    hits.push(pre + f.id)
    n++
    hitFoe(S, f, dmg, { soul: o.quiet ? 0 : S.C.catalog.controller.hitSoul, reso: !o.quiet })
  }
  const b = R.boss
  if (b && b.mode !== 'dead' && !hits.includes(`${pre}boss`) && (!o.only || o.only === 'boss') && test(bossBox(b))) {
    hits.push(`${pre}boss`)
    n++
    if (hurtBoss(S, dmg, b.x, b.y) && !o.quiet) addSoul(S, round(8 * S.st.soul))
  }
  return n
}
export function bolt(S: S, o: Partial<Bolt> & Pick<Bolt, 'kind' | 'x' | 'y' | 'dmg' | 'src'>): Bolt {
  const q: Bolt = {
    id: `b${++S.R.serial}`, px: o.x, py: o.y, vx: 0, vy: 0, w: 0.8, h: 0.8, t: 0, life: 120, hits: [], ox: o.x, oy: o.y, wait: 0, quiet: true, ...o,
  } // prettier-ignore
  S.R.af!.bolts.push(q)
  return q
}
/** Whole body, walls, live foes and hostile shots leave this pose free. */
export function fits(S: S, x: number, y: number): boolean {
  const b = box(x, y, 2 * HX, 2 * HY)
  if (Math.abs(x) > S.half - HX || y + HY > S.geo.top || y - HY < S.geo.bottom) return false
  if (S.R.foes.some((f) => hostile(S, f) && hitBox(b, foeBox(S, f)))) return false
  return !S.R.shots.some((q) => q.wait <= 0 && q.dmg > 0 && hitBall(b, q.x, q.y, Math.max(q.w, q.h) / 2))
}
/** Moves the courier without breaking an attack, speed or cooldown. */
export function warp(S: S, x: number, y: number) {
  const { P } = S
  detach(S)
  Object.assign(P, { x, y, px: x, py: y, sup: null, grace: 0, ledge: null, slide: null, small: false, drop: null, dropT: 0, dash: null })
  S.R.af!.safe = []
} // prettier-ignore

// Attack selection

export function open(S: S, key: string, I: Intent, chained: boolean) {
  const { P, R, C } = S
  const a = R.af!
  const m = C.moves[key]!
  const verb = m.id
  const want = Math.abs(P.abx) > 0.2 && P.ab > 0 ? sign(P.abx) : Math.abs(I.ix) > 0.2 ? sign(I.ix) : P.face
  const ay = verb === 'pogo' ? -P.g : verb === 'launch' ? P.g : 0
  if (!ay) P.face = want
  if (!chained && R.act >= P.parryAt) P.parryT = S.st.parry
  // A shorter startup skips the first ticks, so every later window keeps its authored place.
  const early = m.windup - Math.ceil(m.windup * modifiers(a.s).windup)
  P.atk = {
    key, t: early, ax: ay ? 0 : want, ay, face: P.face, hits: [], landed: false, bounced: false, chained, spur: verb === 'pogo' && P.spur,
  } // prettier-ignore
  if (verb === 'pogo') P.spur = false
  P.ab = 0
  P.charge = P.charged = 0
  P.glide = P.climb = 0
  a.hookQ = 0
  if (verb === 'super') {
    if (P.hook) detach(S)
    if (P.dash) endDash(S)
    P.slide = null
    P.small = P.cur = false
    P.parryT = 0
    say(S, `super.${m.weapon}`)
  }
  if (R.cuts.push(R.act) > 40) R.cuts.shift()
  S.ev.push({ runId: R.id, tick: R.tick, seq: R.seq++, kind: 'strike', id: key, x: P.x, y: P.y, n: P.face })
}

/** True while the present swing may be replaced by a swap. */
function linkable(S: S): boolean {
  const { P, C } = S
  const at = P.atk
  if (!at) return true
  const m = C.moves[at.key]!
  const from = m.windup + m.active
  if (!at.landed || m.id === 'super' || at.t < from || at.t >= from + (node(S, 'flow') ? 20 : 14)) return false
  return isExtra(m.weapon) || (at.t >= m.cancelFrom && at.t <= m.cancelThrough)
}

/** Weapon actions in one place: swap requests, the skill chord, Supers and the eight new pickers. */
function weapon(S: S, I: Intent) {
  const { R, P, G } = S
  const a = R.af!
  const s = a.s
  const press = I.pressed
  if (press & bits.swap) a.swapQ = 8
  else if (a.swapQ > 0) a.swapQ--
  const mine = isExtra(R.weapon)
  const next = isExtra(s.reserve)
  if (mine || (a.swapQ && next)) {
    if (press & BIT.super) a.supQ = 8
    else if (a.supQ > 0) a.supQ--
    if (press & BIT.hook && !P.hook) {
      a.hookQ = 7
      I.pressed &= ~BIT.hook
    }
    if (a.hookQ > 0 && (--a.hookQ === 0 || !(I.held & BIT.hook))) {
      // A short tap or a missing strike turns the buffered press into an ordinary grapple.
      a.hookQ = 0
      I.pressed |= BIT.hook
    }
  } else a.supQ = a.hookQ = 0
  if (S.geo.room.role === 'sanctuary' && a.supQ) a.supQ = 0
  const want = a.swapQ > 0 && !!s.reserve
  if (!mine && !want) return
  if (a.guard || a.whiff > 0 || P.sup2) return
  const y = Math.round(clamp((P.ab > 0 && Math.abs(P.aby) > 0.2 ? P.aby : I.iy) * P.g, -1, 1) * 127)
  const f = {
    pressed: (P.ab > 0 ? 32 : 0) | (a.supQ > 0 ? 256 : 0) | (want ? bits.swap : 0),
    held: I.held & BIT.hook && !P.hook && !a.ammo ? 128 : 0,
    y,
  }
  if (!f.pressed) return
  const old = P.atk
  const landed = !!old?.landed
  if (want && !isExtra(s.reserve)) {
    // The original pickers always have a legal answer, so only the timing is checked here.
    if (!linkable(S) || !armory(G).includes(s.reserve) || !swap(s, true)) return
    a.swapQ = 0
    settle(S, landed)
    return
  }
  let prev = old && isExtra(old.key.split('.')[0]!) ? { key: old.key, start: s.clock - old.t, hit: landed } : null
  if (old && !prev) {
    if (!linkable(S)) return
    prev = null
  }
  if (!prev && old && !want) return
  const soul = a.free ? 100 : R.soul
  const cast = schedule(G.af!.p, s, prev, f, P.sup === null, f.pressed & 256 ? R.soul : soul)
  if (!cast) return
  if (want) {
    a.swapQ = 0
    settle(S, landed)
  }
  if (!cast.strike) return
  const key = cast.strike.key
  const verb = verbOf(key)
  const cost = verb === 'super' ? 100 : verb === 'skill' ? 25 : 0
  if (verb === 'skill' && a.free) a.free = false
  else R.soul -= cost
  if (verb === 'super') a.supQ = 0
  open(S, key, I, landed)
}
/** Commits a swap: old volumes end, speed, combo and projectiles stay. */
function settle(S: S, landed: boolean) {
  const { P, R } = S
  R.weapon = R.af!.s.primary as WeaponId
  P.atk = null
  P.chain = null
  P.counterT = 0
  P.charge = P.charged = 0
  say(S, `swap.${R.weapon}`, P.x, P.y, landed ? 1 : 0)
}

// Guard

const span = (S: S) => 12 * S.R.af!.rules.guard + (node(S, 'guard') ? 2 : 0) + (S.st.guardBonus ?? 0)
function tryGuard(S: S, I: Intent): boolean {
  const { P, R } = S
  const a = R.af!
  if (a.guard || a.whiff > 0 || a.exec || a.reel || P.hook || P.ledge) return false
  const dash = I.pressed & BIT.dash
  const hit = I.pressed & BIT.strike
  const both = (dash && (hit || (P.atk && P.atk.t <= 4 && !P.atk.landed))) || (hit && P.dash && P.dash.t <= 3)
  if (!both || (P.atk && P.atk.t > 4)) return false
  if (P.dash) {
    // The dash that began the chord is handed back.
    if (P.dash.air) P.air++
    P.vx = P.dash.dir * 4
    P.dash = null
    P.dashCd = P.dodge = 0
  }
  P.atk = null
  P.chain = null
  P.ab = P.db = P.charge = P.charged = 0
  a.guard = { t: 0, dx: I.ix, dy: I.iy, n: Math.round(span(S)) }
  if (Math.abs(I.ix) > 0.2) P.face = sign(I.ix)
  P.parryT = a.guard.n + 1
  say(S, 'guard')
  return true
}
function stepGuard(S: S) {
  const { P, R } = S
  const a = R.af!
  if (a.whiff > 0) {
    a.whiff--
    P.ab = P.db = 0
  }
  const g = a.guard
  if (!g) return
  g.t++
  P.ab = P.db = 0
  P.parryT = Math.max(2, g.n - g.t + 1)
  if (g.t >= g.n) {
    a.guard = null
    P.parryT = 0
    a.whiff = 24 + modifiers(a.s).miss
    say(S, 'guard.miss', P.x, P.y, a.whiff)
  }
}

/** Sends a projectile back to whoever fired it. */
function reflect(S: S, q: Shot, times: number, src: string) {
  const { P, R } = S
  const f = R.foes.find((x) => x.id === q.from)
  const b = R.boss
  const to = f ?? (b && b.mode !== 'dead' ? b : null)
  const v = Math.max(8, Math.hypot(q.vx, q.vy))
  const dx = to ? to.x - P.x : -q.vx || P.face
  const dy = to ? to.y - P.y : -q.vy
  const l = Math.hypot(dx, dy) || 1
  bolt(S, {
    kind: 'reflect', x: P.x, y: P.y, vx: (dx / l) * v, vy: (dy / l) * v, dmg: q.dmg * HEART * times, src, life: 240,
  }) // prettier-ignore
}

/** Answers contacts before the original defence. Returns true when nothing is left to decide. */
export function answer(S: S, list: Contact[]): boolean {
  const { P, R } = S
  const a = R.af!
  if (!list.length) return false
  const key = P.atk ? S.C.moves[P.atk.key]! : null
  if (key?.id === 'super' && isExtra(key.weapon) && P.atk!.t < key.windup + key.active) return true
  if (a.exec && a.exec.t < 24) return true
  const real = list.filter((c) => c.real)
  if (P.dash && P.dodge > 0 && real.length) {
    if (perfect(a.s, P.dash.t, true)) {
      R.freeze = Math.max(R.freeze, 4)
      a.tally.dodges++
      say(S, 'perfect', real[0]!.x, real[0]!.y)
    }
    return true
  }
  const front = (c: Contact) => (c.x - P.x) * P.face > -0.2
  if (a.tech.use === 'ninth' && P.inv <= 0) {
    const c = real.find((x) => x.kind === 'touch' || x.kind === 'strike')
    if (c) {
      a.tech.use = ''
      c.onParry?.()
      P.inv = Math.max(P.inv, 24)
      zap(S, (b) => hitBall(b, c.x, c.y, 1.4), 48, [], { quiet: true })
      say(S, 'tech.reply', c.x, c.y)
      return true
    }
  }
  if (a.tech.use === 'angel') {
    const c = list.find((x) => x.shot && x.parry && front(x))
    if (c) {
      a.tech.use = ''
      c.onParry?.()
      reflect(S, c.shot!, 3, 'tech.angel')
      say(S, 'tech.caught', c.x, c.y)
      return true
    }
  }
  if (P.atk?.key === 'greatsword.skill' && key && P.atk.t >= key.windup && P.atk.t < key.windup + key.active) {
    const c = real.find((x) => x.kind !== 'world' && front(x))
    if (c && !P.atk.hits.includes('brace') && P.inv <= 0) {
      P.atk.hits.push('brace')
      c.onHit?.()
      P.inv = Math.max(P.inv, 18)
      R.freeze = Math.max(R.freeze, 4)
      say(S, 'brace', c.x, c.y)
      return true
    }
  }
  const g = a.guard
  if (!g) return false
  const age = Math.floor((g.t * 12) / g.n)
  for (const c of [...list].sort((x, y) => y.dmg - x.dmg || (x.id < y.id ? -1 : 1))) {
    if (!c.parry || c.kind === 'world') continue
    const stick = Math.hypot(g.dx, g.dy) > 0.45
    const r = guard(age, c.x - P.x, c.y - P.y, stick ? g.dx : 0, stick ? g.dy : 0, P.face, !!c.shot && (c.shot.vx !== 0 || c.shot.vy !== 0))
    if (!r.parry) continue
    a.guard = null
    a.whiff = 0
    defend(S, [{ ...c, guard: true }])
    // An ordinary attacker reels longer after a perfect answer.
    const foe = R.foes.find((f) => f.mode === 'stagger' && Math.hypot(f.x - c.x, f.y - c.y) < 0.6)
    if (foe) foe.t = r.perfect ? 54 : 36
    if (r.reflect && c.shot) reflect(S, c.shot, 2, 'guard')
    say(S, r.perfect ? 'parry.perfect' : 'parry.good', c.x, c.y)
    return true
  } // prettier-ignore
  // Everything outside the guarded side still lands on the body.
  defend(S, real.map((c) => ({ ...c, guard: false }))) // prettier-ignore
  return true
}

// Execution, aerial grapple and learned techniques

function execute(S: S) {
  const { P, R } = S
  const a = R.af!
  if (a.exec || a.reel || a.whiff > 0) return
  const near = R.foes
    .filter((f) => hostile(S, f) && f.ord === R.ord)
    .map((f) => ({ f, d: Math.hypot(f.x - P.x, f.y - P.y) }))
    .filter(({ f, d }) => finishable(f.hp, f.max, d, f.mode === 'stagger' ? f.t : 0, f.summon || f.tag === 'dummy' || f.tag === 'keep'))
    .sort((x, y) => x.d - y.d || (x.f.id < y.f.id ? -1 : 1))[0] // prettier-ignore
  if (near) {
    P.atk = null
    P.dash = null
    P.slide = null
    P.small = false
    detach(S)
    a.guard = null
    a.exec = { id: near.f.id, t: 0, x: P.x, y: P.y }
    say(S, 'execute', near.f.x, near.f.y)
    return
  }
  if (P.sup !== null || a.reeled) return
  const list = R.foes.filter((f) => hostile(S, f)).map((f) => ({ id: f.id, x: f.x, y: f.y }))
  const b = R.boss
  if (b && !['intro', 'phase', 'dead'].includes(b.mode)) list.push({ id: 'boss', x: b.x, y: b.y })
  const t = chainTarget(list, P.x, P.y, (v) => sees(S, P.x, P.y, v.x, v.y))
  if (!t) return void say(S, 'reel.none')
  P.atk = null
  P.dash = null
  detach(S)
  a.reel = { id: t.id, t: 0, x: t.x, y: t.y }
  a.reeled = true
  say(S, 'reel', t.x, t.y)
}
function stepExec(S: S): boolean {
  const { P, R } = S
  const a = R.af!
  const e = a.exec
  if (!e) return false
  const f = R.foes.find((x) => x.id === e.id)
  P.px = P.x
  P.py = P.y
  if (e.t < 18 && (!f || f.hp <= 0 || !sees(S, P.x, P.y, f.x, f.y))) {
    a.exec = null
    return false
  }
  if (f && e.t < 8) {
    const side = sign(e.x - f.x)
    const k = (e.t + 1) / 8
    P.x = clamp(e.x + (f.x + side - e.x) * k, -S.half + HX, S.half - HX)
    P.face = -side as 1 | -1
  }
  P.vx = P.vy = 0
  if (e.t === 18 && f) {
    say(S, 'execute.strike', f.x, f.y)
    hitFoe(S, f, f.hp, { soul: 0, reso: true })
    R.freeze = Math.max(R.freeze, 6)
  }
  if (++e.t >= 36) a.exec = null
  return true
}
function stepReel(S: S, I: Intent): boolean {
  const { P, R } = S
  const a = R.af!
  const q = a.reel
  if (!q) return false
  const b = R.boss
  const f = q.id === 'boss' ? (b && b.mode !== 'dead' ? b : null) : R.foes.find((x) => x.id === q.id && x.hp > 0)
  P.px = P.x
  P.py = P.y
  const dx = f ? f.x - P.x : 0
  const dy = f ? f.y - P.y : 0
  const d = Math.hypot(dx, dy)
  const jump = I.pressed & BIT.jump
  if (!f || jump || d <= 1.5 + (q.id === 'boss' ? 1 : 0) || q.t >= 48) {
    a.reel = null
    P.vy = jump ? P.g * 10 : Math.max(-4, Math.min(4, P.vy))
    if (jump) P.jb = 0
    say(S, 'reel.end')
    return false
  }
  q.t++
  q.x = f.x
  q.y = f.y
  P.vx = (dx / d) * 18
  P.vy = (dy / d) * 18
  P.x = clamp(P.x + P.vx * DT, -S.half + HX, S.half - HX)
  P.y += P.vy * DT
  P.face = sign(dx)
  P.sup = null
  P.grace = 0
  return true
}

const LOOK: Record<string, string> = { courier: 'return', cathedral: 'drop', angel: 'margin', distance: 'reach', unborn: 'husk', archivist: 'echo', ninth: 'reply', god: 'rest' } // prettier-ignore
export function technique(S: S): boolean {
  const { P, R, G } = S
  const a = R.af!
  const id = G.af!.tech
  const no = () => {
    say(S, 'power.fail')
    return true
  }
  if (!id || !G.af!.p.seals.includes(id) || a.side.startsWith('annex.')) return false
  if (R.soul < 35 || R.act < a.tech.at || a.tech.use) return no()
  const start = (n: number) => {
    R.soul -= 35
    a.tech = { at: R.act + 360, use: n ? id : '', t: 0, n }
    say(S, `tech.${LOOK[id]}`)
    return true
  }
  switch (id) {
    case 'courier': {
      let hit: [number, number] | null = null
      for (let i = 0; i + 2 < a.safe.length; i += 3) {
        const [x, y, t] = [a.safe[i]!, a.safe[i + 1]!, a.safe[i + 2]!]
        if (R.act - t <= 60 && Math.hypot(x - P.x, y - P.y) > 0.6 && fits(S, x, y)) {
          hit = [x, y]
          break
        }
      }
      if (!hit) return no()
      start(0)
      warp(S, ...hit)
      P.vx = P.vy = 0
      return true
    }
    case 'cathedral':
      if (P.sup !== null) return no()
      P.atk = null
      P.dash = null
      detach(S)
      return start(240)
    case 'angel':
      return start(36)
    case 'distance':
      return start(180)
    case 'unborn':
      R.decoys.push({ x: P.x, y: P.y, t: 240 })
      return start(0)
    case 'archivist': {
      const m = S.C.moves[a.last]
      if (!m || m.id === 'super') return no()
      start(0)
      const up = m.id === 'launch' ? P.g : m.id === 'pogo' ? -P.g : 0
      bolt(S, {
        kind: 'echo', x: P.x + (up ? 0 : P.face * (HX + m.reach / 2)), y: P.y + up * (HY + m.reach / 2), w: up ? m.width : m.reach,
        h: up ? m.reach : m.width, wait: 36, life: 44, dmg: Math.max(1, round(a.lastDmg / 2)), src: a.last,
      }) // prettier-ignore
      return true
    }
    case 'ninth':
      return start(18)
    case 'god':
      a.frozen = R.act + 90
      a.stat = { x: P.x, y: P.y }
      return start(90)
  }
  return false
}
function stepTech(S: S): boolean {
  const { P, R } = S
  const a = R.af!
  const q = a.tech
  if (!q.use) return false
  if (q.use === 'cathedral') {
    P.px = P.x
    P.py = P.y
    if (P.sup !== null || q.t >= q.n) {
      if (P.sup !== null)
        for (const d of [-1, 1])
          bolt(S, { kind: 'shock', x: P.x + d, y: P.y - P.g * (HY - 0.6), vx: d * 12, w: 1.4, h: 1.2, life: 40, dmg: 26, src: 'tech.cathedral' }) // prettier-ignore
      say(S, 'tech.land', P.x, P.y)
      q.use = ''
      return false
    }
    q.t++
    // The ordinary fall does the landing. Only the speed is forced.
    P.vy = -P.g * 20
    P.vx = 0
    P.glide = 0
    P.fast = 12
    return false
  }
  if (++q.t >= q.n) q.use = ''
  return false
}

/** Every expansion action in priority order. True means the courier was moved by one of them. */
export function act(S: S, I: Intent): boolean {
  const { R, P, G } = S
  const a = R.af!
  if (R.weapon !== a.s.primary) a.s.primary = R.weapon
  if (isExtra(R.weapon)) P.chain = null
  const safe = S.geo.room.role === 'sanctuary'
  if (!safe && I.held & bits.ability && I.pressed & BIT.strike && technique(S)) {
    P.ab = 0
    I.pressed &= ~(BIT.strike | bits.ability)
    a.use.t = 0
  }
  if (!safe && I.pressed & bits.execute) execute(S)
  if (stepExec(S) || stepReel(S, I)) return true
  if (!safe && I.pressed & bits.transform) {
    if (transform(G.af!.p, a.s, G.af!.form)) {
      a.marked = false
      say(S, `form.${a.s.active}`)
    } else say(S, 'form.fail', P.x, P.y, a.s.charge)
  } else if (safe && I.pressed & bits.transform && G.af!.form) say(S, 'form.safe')
  stepGuard(S)
  tryGuard(S, I)
  stepTech(S)
  if (a.ammo && I.pressed & BIT.hook) {
    I.pressed &= ~BIT.hook
    if (I.dn) say(S, 'envy.drop')
    else {
      bolt(S, { kind: 'cast', x: P.x, y: P.y, vx: P.face * 18, w: 0.9, h: 0.9, life: 90, dmg: a.ammo.dmg * HEART * 2, src: 'form.envy' })
      say(S, 'envy.cast')
    } // prettier-ignore
    a.ammo = null
    a.s.copied = 'spent'
  }
  weapon(S, I)
  return false
}

// Skills and Supers

export function swing(S: S, at: Atk, m: Move): boolean {
  const { P, R } = S
  const a = R.af!
  if (at.t <= 1 && !at.hits.includes('seen')) {
    at.hits.push('seen')
    if (a.tech.use === 'distance' && m.id !== 'super') {
      at.hits.push('far')
      a.tech.use = ''
    }
  }
  if (m.id !== 'super' && at.t === m.windup) {
    a.last = m.key
    a.lastDmg = moveDamage(S, m, at.spur)
  }
  if (!isExtra(m.weapon)) return false
  const on = at.t - m.windup
  if (m.id === 'super') {
    P.vx = 0
    if (at.t < m.windup + m.active) P.vy = 0
    const k = m.pulseOffsets.indexOf(on)
    if (k >= 0) {
      const total = moveDamage(S, m, false)
      const part = Math.floor(total / 3) + (k === 2 ? total % 3 : 0)
      const r = m.reach * 2
      say(S, 'super.pulse', P.x, P.y, r)
      zap(S, (b) => hitBall(b, P.x, P.y, r), part, at.hits, { quiet: true, pre: `${k}:` })
      R.freeze = Math.max(R.freeze, 2)
    }
    return finish(S, at, m)
  }
  if (m.id !== 'skill') return false
  const dmg = moveDamage(S, m, false)
  if (on === 0) say(S, `skill.${m.weapon}`)
  switch (m.weapon as string) {
    case 'bells':
      if (on === 0)
        for (const d of [-1, 1])
          bolt(S, { kind: 'wave', x: P.x, y: P.y, w: 1.4, h: 1.8, vx: d, life: 60, dmg: Math.max(1, round(dmg / 2)), src: m.key, quiet: false }) // prettier-ignore
      return finish(S, at, m)
    case 'grimoire':
      if (on === 0)
        bolt(S, { kind: 'bird', x: P.x + P.face, y: P.y + 1.4, w: 0.9, h: 0.9, wait: 24, life: 120, dmg, src: m.key, quiet: false }) // prettier-ignore
      return finish(S, at, m)
    case 'thread':
      if (on === 0) tack(S)
      return finish(S, at, m)
    case 'razor':
      if (on >= 0 && on < m.active) {
        const b = strikeBox(S, m)
        const c = box(2 * P.x - (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, b.x1 - b.x0, b.y1 - b.y0)
        // Both volumes share the ledger of the base stepper.
        zap(S, (x) => hitBox(c, x), dmg, at.hits, { pre: '0:' }) && (at.landed = true)
      }
      return false
    default:
      return false
  }
}
function finish(S: S, at: Atk, m: Move): boolean {
  at.t++
  if (at.t >= m.windup + m.active + m.recovery) {
    S.P.parryAt = S.R.act + 30
    S.P.atk = null
    S.P.chain = null
  }
  return true
}
/** Pins a socket on the first solid surface within 7 along the thrown line. */
function tack(S: S) {
  const { P, R } = S
  const dx = P.face * 0.72
  const dy = P.g * 0.69
  let x = P.x
  let y = P.y
  for (let i = 0; i < 28; i++) {
    const ny = y + dy * 0.25
    const nx = x + dx * 0.25
    const wall = Math.abs(nx) > S.half - 0.3
    const shelf = S.sups.some((p) => (y - p.y) * (ny - p.y) <= 0 && nx > p.x0 && nx < p.x1)
    x = clamp(nx, -S.half + 0.3, S.half - 0.3)
    y = ny
    if (wall || shelf) break
  }
  R.af!.tack = { x, y: Math.min(y, S.geo.top - 0.5), t: 300 }
  say(S, 'tack', x, y)
}

/** Effects of a confirmed hit that belong to one weapon, node or form. */
export function struck(S: S, f: Foe | 'boss', m: Move, first: boolean) {
  const { P, R, G } = S
  const a = R.af!
  const at = P.atk!
  if (!first) return
  const k = G.af!
  const w = m.weapon as string
  a.tally.by[w] = (a.tally.by[w] ?? 0) + 1
  push(a.uniq, m.key)
  if (a.fx) push(a.fx.keys, m.key)
  push(a.keys, m.key)
  if (a.keys.length >= 10 && k.p.skills[w]?.includes('legend')) {
    a.free = true
    a.keys = []
    say(S, 'legend')
  }
  if (P.sup === null && node(S, 'depth') && !at.hits.includes('deep')) {
    at.hits.push('deep')
    addSoul(S, 2)
  }
  if (f !== 'boss') {
    a.shove[f.id] = R.act
    if (a.s.active === 'lust' && !a.marked && !f.summon && f.tag !== 'dummy' && f.hp > 0) {
      a.marked = true
      a.s.stance = f.id
      a.charm = { id: f.id, until: R.act + 360, t: 0 }
      say(S, 'charm', f.x, f.y)
    }
  }
  if (!isExtra(w)) return
  const light = f !== 'boss' && f.kind !== 'sentinel'
  const once = (id: string) => (at.hits.includes(id) ? false : (at.hits.push(id), true))
  if (m.id === 'launch') {
    if (light) {
      f.vy = S.geo.g * 11
      f.lofted = true
    }
    if (once('rise')) {
      P.vy = P.g * 8
      P.sup = null
      P.grace = 0
      P.cut = false
    }
  } else if (m.key === 'spear.skill' && once('vault')) {
    P.vy = P.g * 14
    P.sup = null
    P.grace = 0
    P.cut = false
    P.hookCd = 0
  } else if (m.key === 'gauntlets.skill' && once('clinch')) {
    a.pull = { id: f === 'boss' ? 'boss' : f.id, t: 0, x: P.x, me: !light, fx: f === 'boss' ? 0 : f.x }
  } else if (m.key === 'hourglass.skill' && once('delay')) {
    const b = strikeBox(S, m)
    bolt(S, {
      kind: 'echo', x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, w: b.x1 - b.x0, h: b.y1 - b.y0, wait: 48, life: 56,
      dmg: Math.max(1, round(moveDamage(S, m, false) / 2)), src: m.key,
    }) // prettier-ignore
  }
}

/** Projectiles, delayed strikes and everything else that moves on its own. */
export function stepOwn(S: S) {
  const { P, R } = S
  const a = R.af!
  const c = a.pull
  if (c) {
    const f = c.id === 'boss' ? null : R.foes.find((x) => x.id === c.id)
    const b = c.id === 'boss' ? R.boss : null
    const k = ++c.t / 12
    if (c.me && (f || b)) {
      const to = (f ?? b)!.x
      const x = to - sign(to - c.x) * (1.4 + (b ? b.size / 2 : 0))
      if ((x - c.x) * (to - c.x) > 0) P.x = clamp(c.x + (x - c.x) * k, -S.half + HX, S.half - HX)
    } else if (f) {
      const to = clamp(P.x + P.face * 1.4, -13.2, 13.2)
      f.x = f.lofted || f.vy ? c.fx + (to - c.fx) * k : clamp(c.fx + (to - c.fx) * k, f.x0 + 0.5, f.x1 - 0.5)
      f.vx = 0
    }
    if (c.t >= 12 || (!f && !b)) a.pull = null
  }
  if (a.tack && (--a.tack.t <= 0 || Math.abs(a.tack.y - P.y) > 30)) a.tack = null
  if (a.pile) {
    if (R.act >= a.s.spillEnd || !a.s.spill) a.pile = null
    else {
      a.pile.y = Math.max(a.pile.y0, a.pile.y - 9 * DT)
      if (Math.hypot(P.x - a.pile.x, P.y - a.pile.y) < 1.2 && P.stun <= 0) {
        const n = collectSpill(a.s)
        R.pouch += n
        say(S, 'spill.back', a.pile.x, a.pile.y, n)
        a.pile = null
      }
    }
  }
  const keep: Bolt[] = []
  for (const q of a.bolts) {
    q.px = q.x
    q.py = q.y
    q.t++
    if (q.kind === 'echo') {
      if (q.t === q.wait) {
        say(S, 'echo', q.x, q.y)
        zap(S, (b) => hitBox(b, box(q.x, q.y, q.w, q.h)), q.dmg, q.hits, { quiet: true })
      }
      if (q.t < q.life) keep.push(q)
      continue
    }
    if (q.kind === 'wave') {
      // Out for 30 ticks, back for 30. The return meets only what was missed.
      const u = q.t <= 30 ? q.t / 30 : 2 - q.t / 30
      q.x = clamp(q.ox + sign(q.vx) * 6 * u, -S.half, S.half)
      zap(S, (b) => hitBox(b, box(q.x, q.y, q.w, q.h)), q.dmg, q.hits, { quiet: q.quiet })
      if (q.t < q.life) keep.push(q)
      continue
    }
    if (q.kind === 'bird') {
      if (q.t > q.wait) {
        const list = R.foes.filter((f) => hostile(S, f)).map((f) => ({ id: f.id, x: f.x, y: f.y }))
        if (R.boss && R.boss.mode !== 'dead') list.push({ id: 'boss', x: R.boss.x, y: R.boss.y })
        const t = chainTarget(list, q.x, q.y, (v) => sees(S, q.x, q.y, v.x, v.y))
        if (t) {
          const l = Math.hypot(t.x - q.x, t.y - q.y) || 1
          q.vx = ((t.x - q.x) / l) * 22
          q.vy = ((t.y - q.y) / l) * 22
        }
      }
    }
    q.x += q.vx * DT
    q.y += q.vy * DT
    const n = zap(S, (b) => hitBox(b, box(q.x, q.y, q.w, q.h)), q.dmg, q.hits, { quiet: q.quiet })
    const gone = q.t >= q.life || Math.abs(q.x) > S.half || (n > 0 && q.kind !== 'shock')
    if (gone) say(S, 'bolt.end', q.x, q.y)
    else keep.push(q)
  }
  a.bolts = keep
}

/** Side effects of being hurt, called once per hit that reached the body. */
export function wounded(S: S, dmg: number) {
  const { R, P } = S
  const a = R.af!
  a.guard = null
  a.whiff = 0
  a.exec = null
  a.reel = null
  a.pull = null
  a.hookQ = a.supQ = a.swapQ = 0
  if (a.tech.use === 'cathedral') a.tech.use = ''
  if (dmg > 0) {
    const n = spill(a.s, R.pouch)
    if (n > 0) {
      R.pouch -= n
      const y0 = Math.max(...S.sups.filter((p) => p.y <= P.y && P.x > p.x0 && P.x < p.x1).map((p) => p.y), S.geo.bottom) + 0.5
      a.pile = { x: P.x, y: P.y, y0 }
      say(S, 'spill', P.x, P.y, n)
    }
  }
} // prettier-ignore

/** Ends every loose effect at a room change, a death or the end of a form. */
export function shed(S: S, all: boolean) {
  const a = S.R.af!
  a.ammo = null
  a.charm = null
  a.marked = false
  if (!all) return
  a.bolts = []
  a.tack = null
  a.guard = null
  a.whiff = 0
  a.exec = null
  a.reel = null
  a.pull = null
  a.shove = {}
  a.safe = []
  a.tech.use = ''
  a.use = { t: 0, id: '', until: 0 }
  a.hookQ = a.supQ = a.swapQ = 0
}
export const nameOf = (w: string) => PICK[w]?.name ?? ''
export { body, place }
