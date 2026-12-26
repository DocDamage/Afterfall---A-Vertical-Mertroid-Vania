import { returnOf, gateGuard } from '../abyss/road/returns.ts'
import { forceful } from '../content/feel.ts'
import type { Move, WeaponId } from '../content/schema.ts'
import type { Foe, Shot } from './types.ts'
import {
  addReso, addSoul, body, box, clamp, credit, DT, emit, grow, HX, HY, hitBall, hitBox, sign, type Box, type S,
} from './kit.ts' // prettier-ignore
import { round } from './stats.ts'
import { aimLash, holdingLash, lashBox, lashLine, lashReach, linkHit, loosen, reelIn, swingLinks } from './whip.ts'
import { detach, findHook, endDash, GROUND, rise, sweep, type Intent } from './player.ts'
import { ceiling, weaponPower } from './kit.ts'
import { hurtBoss, bossBox, ringShell } from './boss.ts'
import { BODIES, foeBox, targetBox } from './foes.ts'
import { shatterShade, shadeBox } from './shade.ts'

const NEXT: Record<string, string> = { open: 'return', return: 'finish', air: 'turn', turn: 'drop' }

/** First legal technique for the current state, in the documented priority order. */
export function pickMove(S: S, I: Intent): string {
  const { P } = S
  const air = P.sup === null
  const dn = P.aby * P.g < -0.45 || I.dn
  const up = P.aby * P.g > 0.45 || I.up
  const flat = Math.abs(P.abx) >= Math.abs(P.aby) && Math.abs(P.abx) > 0.45
  if (P.counterT > 0) return 'counter'
  if (P.kickT > 0 && air) return 'wall'
  if ((P.hook || P.hookT > 0) && air) return 'hook'
  if (P.slide) return 'sweep'
  if (P.dash) return 'rush'
  if (air && dn && !flat) return 'pogo'
  const last = P.atk?.landed ? P.atk.key.split('.')[1]! : (P.chain?.id ?? '')
  const ground = (P.chain?.ground ?? 0) + (P.atk?.landed && GROUND.has(P.atk.key.split('.')[1]!) ? 1 : 0)
  if (!air && dn && !flat && ground >= 2) return 'end'
  if (up && !flat) return 'launch'
  const n = NEXT[last]
  if (n && air === (n === 'turn' || n === 'drop')) return n
  return air ? 'air' : 'open'
}

export function tryStrike(S: S, I: Intent) {
  const { P, R } = S
  if (P.sup2 || P.ledge || P.stun > 0) return
  if (S.C.x?.strike(S, I)) return
  const w = R.weapon
  if (P.atk) {
    const m = S.C.moves[P.atk.key]!
    const t = P.atk.t
    const fresh = P.ab > 0
    // The swing that answered a strike gives way to its counter at once. Slower weapons would otherwise outlast the
    // 30 ticks in which the counter is allowed.
    if (fresh && P.counterT > 0) return begin(S, I, `${w}.counter`, true)
    if (!P.atk.landed || t < m.cancelFrom || t > m.cancelThrough) return
    // A readied charge replaces ordinary follow-ups in its window.
    const id = P.charged > 0 && P.sup !== null ? 'charge' : fresh ? pickMove(S, I) : ''
    if (!id) return
    if (id !== 'charge' && !m.chainOnHit.includes(id)) return
    begin(S, I, `${w}.${id}`, true)
    return
  }
  if (P.charged > 0 && P.ab <= 0) {
    if (P.sup === null) return
    P.charged = 0
    begin(S, I, `${w}.charge`, false)
    return
  }
  if (P.ab <= 0) return
  const id = pickMove(S, I)
  begin(S, I, `${w}.${id}`, !!P.chain && S.C.moves[`${w}.${P.chain.id}`]!.chainOnHit.includes(id))
}

function begin(S: S, I: Intent, key: string, chained: boolean) {
  const { P, R, C } = S
  const m = C.moves[key]!
  const id = m.id
  const prev = P.atk
  const ground = prev
    ? (P.chain?.ground ?? 0) + (prev.landed && GROUND.has(prev.key.split('.')[1]!) ? 1 : 0)
    : (P.chain?.ground ?? 0)
  P.chain = chained ? { id: prev ? prev.key.split('.')[1]! : (P.chain?.id ?? ''), ground, until: 1e6 } : null
  let ax = 0
  let ay = 0
  const want = Math.abs(P.abx) > 0.2 ? sign(P.abx) : Math.abs(I.ix) > 0.2 ? sign(I.ix) : P.face
  if (id === 'pogo') ay = -P.g
  else if (id === 'launch') ay = P.g
  else {
    if (id === 'rush' && P.dash) ax = P.dash.dir
    else if (id === 'sweep' && P.slide) ax = P.slide.dir
    else if (id === 'wall') ax = P.kickDir || want
    else if (id === 'counter') ax = P.parryX ? sign(P.parryX - P.x) : want
    else ax = want
    P.face = ax as 1 | -1
  }
  if (id === 'hook' && P.hook) {
    detach(S)
    if (S.st.rel(3)) P.needle = 1e6
  }
  // Only the first strike of an uninterrupted chain opens the guard.
  if (!chained && R.act >= P.parryAt) P.parryT = S.st.parry
  P.atk = {
    key,
    t: 0,
    ax,
    ay,
    face: P.face,
    hits: [],
    landed: false,
    bounced: false,
    chained,
    spur: id === 'pogo' && P.spur,
  }
  aimLash(S, id !== 'charge')
  if (id === 'pogo') P.spur = false
  if (id === 'counter') P.counterT = 0
  P.ab = 0
  if (id === 'charge') P.charged = 0
  P.glide = 0
  P.climb = 0
  if (R.cuts.push(R.act) > 40) R.cuts.shift()
  emit(S, 'strike', key, P.x, P.y, P.face)
}

/** Damage volume of a move at the courier's present position. */
export function strikeBox(S: S, m: Move): Box {
  const { P } = S
  const a = P.atk!
  const more = S.C.x?.reach(S, m) ?? 0
  if (more) m = { ...m, reach: m.reach + more }
  if (a.lash) return lashBox(P, a, m)
  if (m.effect === 'trip') {
    const y = P.y - P.g * HY + P.g * 0.45
    return box(P.x + a.ax * (HX + m.reach / 2), y, m.reach, m.width)
  }
  if (m.effect === 'burst') return box(P.x, P.y, 2 * (m.reach + HX), m.width)
  if (a.ay) return box(P.x, P.y + a.ay * (HY + m.reach / 2), m.width, m.reach)
  return box(P.x + a.ax * (HX + m.reach / 2), P.y, m.reach, m.width)
}

export function moveDamage(S: S, m: Move, spur: boolean): number {
  const w = S.C.weapons[S.R.weapon]
  const pogo = m.applyPogoModifier ? w.pogoDamage * (S.st.pogo + (spur ? 0.25 : 0)) * S.st.moth : 1
  const power = weaponPower(S.C, S.R)
  return Math.max(1, round(power * S.st.dmg * m.damageFactor * pogo))
}

export function stepAttack(S: S) {
  const { P, R, C } = S
  const a = P.atk
  if (!a) return
  const m = C.moves[a.key]!
  const w = C.weapons[R.weapon]
  const end = m.windup + m.active + m.recovery
  if (a.lash?.links) {
    if (a.lash.retract || !holdingLash(S)) {
      if (reelIn(S)) {
        P.atk = null
        P.parryAt = R.act + 12
      }
      return
    }
    stepLoose(S, m)
    a.t++
    return
  }
  if (S.C.x?.swing(S, a, m)) return
  if (a.t < m.windup && m.effect === 'riposte' && P.sup !== null)
    P.x = clamp(P.x + (a.ax * 1.5) / Math.max(1, m.windup), -S.half + HX, S.half - HX)
  if (a.t >= m.windup && a.t < m.windup + m.active) {
    const area = strikeBox(S, m)
    const total = moveDamage(S, m, a.spur)
    for (let k = 0; k < m.pulses; k++) {
      if (a.t < m.windup + m.pulseOffsets[k]!) break
      const part = Math.floor(total / m.pulses) + (k < total % m.pulses ? 1 : 0)
      strikeAll(S, m, area, part, k)
      if (P.atk !== a) return
    }
    if (m.effect === 'trip' && a.t === m.windup + m.active - 1 && P.slide) {
      P.slide = null
      P.small = false
    }
    void w
  }
  a.t++
  if (a.lash && a.t === m.windup + m.active && holdingLash(S)) {
    if (!catchRing(S, m)) loosen(S, m)
    return
  }
  if (a.t >= end) {
    P.parryAt = R.act + 30
    P.chain = a.landed ? { id: m.id, ground: (P.chain?.ground ?? 0) + (GROUND.has(m.id) ? 1 : 0), until: 18 } : null
    P.atk = null
  }
}

/** Hold an upward crack through its active frames to catch a real grapple ring.
 * A tap always remains a strike, even underneath a ring. */
function catchRing(S: S, m: Move) {
  const { P } = S,
    a = P.atk!
  if (a.ay * P.g <= 0 || P.hookCd > 0 || P.hook || P.slide || P.dash) return false
  const reach = lashReach(S, m) + (a.ax ? HX : HY)
  const h = findHook(S, a.ax, a.ay, reach)
  if (!h) return false
  P.hook = { ...h, t: 0, swing: true, r: Math.hypot(h.x - P.x, h.y - P.y), whip: reach }
  P.atk = null
  P.sup = null
  P.parryT = P.grace = P.climb = P.charge = 0
  P.cur = false
  emit(S, 'hook', h.id, h.x, h.y)
  emit(S, 'move', 'swing')
  return true
}

/** The loose chain can intercept fragile shots and sting a target, but cannot
 * repeat the launch, stagger, Soul or combo rewards of a full crack. */
function stepLoose(S: S, m: Move) {
  const { P, R } = S,
    a = P.atk!,
    next = a.lash!.next!
  const links = swingLinks(S, m)
  R.shots = R.shots.filter((q) => {
    if (!q.soft || q.wait > 0 || !linkHit(links, box(q.x, q.y, q.w, q.h))) return true
    emit(S, 'break', 'shot', q.x, q.y)
    return false
  })
  const dmg = Math.max(1, round(moveDamage(S, S.C.moves['whip.open']!, false) * 0.3))
  for (const f of [...R.foes]) {
    if (!near(S, f) || f.hp <= 0 || f.kind === 'fly' || f.tag === 'perch' || (next[f.id] ?? 0) > a.t) continue
    const point = linkHit(links, targetBox(S, f))
    if (!point) continue
    next[f.id] = a.t + 36
    if (blocked(S, f, m)) emit(S, 'hit', 'guard', point.x, point.y, 0)
    else {
      const style = S.C.x?.directDamage?.(S, f, dmg)
      hitFoe(S, f, style?.damage ?? dmg, { soul: 0, reso: false, point })
      style?.landed?.()
    }
  }
  const b = R.boss
  if (b && b.mode !== 'dead' && (next.boss ?? 0) <= a.t) {
    const point = linkHit(links, bossBox(b))
    if (point) {
      next.boss = a.t + 36
      const style = S.C.x?.directDamage?.(S, null, dmg)
      if (hurtBoss(S, style?.damage ?? dmg, point.x, point.y)) style?.landed?.()
    }
  }
}

/** Marks a target and reports whether this pulse may still affect it. */
function claim(S: S, k: number, id: string): { ok: boolean; first: boolean } {
  const a = S.P.atk!
  const key = `${k}:${id}`
  if (a.hits.includes(key)) return { ok: false, first: false }
  const first = !a.hits.some((h) => h.slice(h.indexOf(':') + 1) === id)
  a.hits.push(key)
  return { ok: true, first }
}
function connect(S: S) {
  const { P, R } = S
  const a = P.atk!
  if (!a.landed) R.freeze = Math.max(R.freeze, S.C.weapons[R.weapon].freeze)
  a.landed = true
}

/** First point shared by the blade and the facing side of the victim. */
function contact(S: S, m: Move, area: Box, b: Box, guard: boolean) {
  const { P, R } = S
  const a = P.atk!
  let x = clamp(P.x, Math.max(b.x0, area.x0), Math.min(b.x1, area.x1))
  let y = clamp(P.y + P.g * 0.48, Math.max(b.y0, area.y0), Math.min(b.y1, area.y1))
  if (a.lash) {
    const line = lashLine(P, a, lashReach(S, m))
    const d = clamp((x - line.ax) * line.x + (y - line.ay) * line.y, 0, lashReach(S, m))
    x = clamp(line.ax + d * line.x, b.x0, b.x1)
    y = clamp(line.ay + d * line.y, b.y0, b.y1)
  }
  if (!a.impact) {
    const heavy = forceful(m)
    const weight = guard ? 1.35 : heavy ? 1.15 : 0.72
    a.impact = { x, y, at: a.t, weight, guard }
    const pause = Math.max(6, Math.min(12, S.C.weapons[R.weapon].freeze + 2))
    R.freeze = Math.max(R.freeze, pause + (guard ? 2 : heavy ? 4 : 0))
    // Arrest a running swing without pushing the courier off narrow shelves.
    if (a.ax && !P.slide && !P.dash && !P.hook && P.sup !== null && P.vx * a.ax > 0) P.vx = 0
  }
  return { x, y }
}

function strikeAll(S: S, m: Move, area: Box, dmg: number, k: number) {
  const { P, R } = S
  const a = P.atk!
  const pogo = m.id === 'pogo'
  const below = (y: number) => (P.y - y) * P.g > 0
  let sprung = false
  // Destructible projectiles fall to any strike without paying Soul.
  R.shots = R.shots.filter((q) => {
    if (!q.soft || q.wait > 0 || !hitBall(area, q.x, q.y, Math.max(q.w, q.h) / 2)) return true
    emit(S, 'break', 'shot', q.x, q.y)
    return false
  })
  for (const f of [...R.foes]) {
    if (f.hp <= 0 || !near(S, f)) continue
    const b = targetBox(S, f)
    if (!hitBox(area, b)) continue
    if (pogo && !below(f.y)) continue
    const c = claim(S, k, f.id)
    if (!c.ok) continue
    if (f.kind === 'fly' && !pogo) continue
    const guard = blocked(S, f, m)
    const point = S.C.feel?.impact ? contact(S, m, area, b, guard) : undefined
    if (guard) {
      const road = R.af?.ab?.sin?.road
      if (road?.bounty !== undefined && f.tag === 'road' && f.kind === 'sentinel') {
        const guardHits = (road.shields ??= {})
        guardHits[f.id] = Math.min(3, (guardHits[f.id] ?? 0) + (forceful(m) ? 2 : 1))
        if (guardHits[f.id] === 3) {
          f.mode = 'stagger'
          f.t = 95
          f.vx = P.face * 9
          R.freeze = Math.max(R.freeze, 16)
          emit(S, 'shatter', 'guard', f.x, f.y)
        }
      }
      emit(S, 'hit', 'guard', point?.x ?? f.x, point?.y ?? f.y, 0)
      continue
    }
    connect(S)
    if (pogo) sprung = true
    if (pogo && !a.bounced) springReso(S)
    const style = S.C.x?.directDamage?.(S, f, dmg)
    hitFoe(S, f, style?.damage ?? dmg, {
      point,
      soul: c.first ? (pogo ? S.C.catalog.controller.pogoSoul : S.C.catalog.controller.hitSoul) : 0,
      reso: true,
    })
    S.C.x?.struck(S, f, m, c.first)
    if (f.hp > 0) affect(S, f, m)
    else if (point && forceful(m) && f.tag === 'road') {
      R.freeze = Math.max(R.freeze, 18)
      emit(S, 'shatter', 'finish', point.x, point.y)
    }
    style?.landed?.()
    if (P.needle > 0 && P.sup === null && !pogo && c.first) {
      P.needleHit = { id: f.id, at: R.act + 6, dmg: Math.max(1, round(dmg * 0.5)) }
      P.needle = 0
    }
  }
  const b = R.boss
  if (b && b.mode !== 'dead' && hitBox(area, bossBox(b)) && (!pogo || below(b.y))) {
    const c = claim(S, k, 'boss')
    if (c.ok) {
      connect(S)
      if (pogo) sprung = true
      if (pogo && !a.bounced) springReso(S)
      const style = S.C.x?.directDamage?.(S, null, dmg)
      const point = S.C.feel?.impact ? contact(S, m, area, bossBox(b), false) : undefined
      const did = hurtBoss(
        S,
        style?.damage ?? dmg,
        point?.x ?? P.x + a.ax * 1.5,
        point?.y ?? clamp(P.y, area.y0, area.y1),
      )
      if (a.impact && !did) a.impact.guard = true
      if (did) style?.landed?.()
      if (did && c.first) addSoul(S, round((pogo ? 14 : 8) * S.st.soul))
      if (did) S.C.x?.struck(S, 'boss', m, c.first)
      if (did && P.needle > 0 && P.sup === null && !pogo && c.first) {
        P.needleHit = { id: 'boss', at: R.act + 6, dmg: Math.max(1, round(dmg * 0.5)) }
        P.needle = 0
      }
      if (pogo && b.mode === 'stagger') ringShell(S)
      if (m.effect === 'hover' || m.effect === 'lift') chase(S, m)
    }
  }
  const sh = shadeBox(S)
  if (sh && pogo && hitBox(area, sh) && claim(S, k, 'shade').ok) {
    connect(S)
    sprung = true
    if (!a.bounced) springReso(S)
    shatterShade(S)
  }
  if (pogo && k === 0 && !a.bounced) {
    for (const t of springs(S))
      if (hitBox(area, box(t.x, t.y, 1.1, 1.1)) && below(t.y)) {
        t.use()
        connect(S)
        sprung = true
        break
      }
  }
  fixtures(S, area, m)
  if (sprung && !a.bounced) {
    a.bounced = true
    bounce(S)
  }
}

const near = (S: S, f: Foe) => Math.abs(f.ord - S.R.ord) <= 1

function blocked(S: S, f: Foe, m: Move): boolean {
  // The giant's exposed heart uses a sentinel-sized hitbox without the directional shield.
  if (f.tag === 'titan') return false
  if (f.tag === 'road' && f.kind === 'sentinel' && S.R.af?.ab?.sin?.road?.shields?.[f.id] === 3) return false
  if (S.C.x?.blocks?.(S, f, m)) return true
  if (f.kind !== 'sentinel' || !['idle', 'move', 'tell'].includes(f.mode)) return false
  const a = S.P.atk!
  if (!a.ax || m.effect === 'break' || m.effect === 'burst') return false
  if (S.R.weapon === 'cleaver' && ['finish', 'end', 'charge'].includes(m.id)) return false
  return sign(S.P.x - f.x) === f.face
}

function springReso(S: S) {
  addReso(S, 0.08)
}

/** Everything in reach that supports a bounce without being an enemy. */
export function springs(S: S): { x: number; y: number; use: () => void }[] {
  const out: { x: number; y: number; use: () => void }[] = []
  for (const { g, s } of S.near)
    for (const q of g.props) {
      const solid = q.kind === 'lantern' || (q.kind === 'observer' && s.prop[q.i] === 0)
      if (!solid || s.propT[q.i]! > 0) continue
      out.push({ x: q.x, y: q.y, use: () => void (q.kind === 'lantern' && (s.propT[q.i] = 30)) })
    }
  for (const p of S.R.posts) if (p.t <= 0) out.push({ x: p.x, y: p.y + 1.2, use: () => void (p.t = 30) })
  if (S.C.x) out.push(...S.C.x.springs(S))
  const b = S.R.boss
  if (b)
    b.flies.forEach((f, i) => {
      if (f.alive) out.push({ x: f.x, y: f.y, use: () => killFly(S, i) })
      else if (f.cd <= 0) out.push({ x: sign(f.x) * (b.half - 1.2), y: f.y, use: () => void (f.cd = 30) })
    })
  return out
}
function killFly(S: S, i: number) {
  const b = S.R.boss!
  const f = b.flies[i]!
  f.alive = false
  f.t = 60
  emit(S, 'kill', 'fly', f.x, f.y)
  // The other point refills at once when both are spent.
  if (!b.flies.some((x) => x.alive)) {
    const o = b.flies[1 - i]
    if (o) {
      o.alive = true
      o.t = 0
    }
  }
}

export function bounce(S: S) {
  const { P, st, R } = S
  P.vy = P.g * st.pogoV
  P.sup = null
  P.grace = 0
  P.contact = st.contact
  P.cut = false
  P.climbed = false
  P.turned = false
  P.fast = 0
  P.glide = 0
  P.jb = 0
  if (st.rel(1)) {
    P.air = Math.max(P.air, st.dashes)
    P.dashCd = 0
    if (st.rel(2)) R.decoys.push({ x: P.x, y: P.y, t: 120 })
  }
  if (st.rel(11)) P.hookCd = Math.max(0, P.hookCd - 90)
  R.stats.bounces++
  emit(S, 'bounce', '', P.x, P.y - P.g * HY)
  S.C.x?.bounced(S)
}

function chase(S: S, m: Move) {
  const { P } = S
  if (m.effect === 'hover') {
    if (P.sup === null && P.holds < 2) {
      P.holds++
      P.hover = 8
      if (rise(P) < 0) P.vy = 0
    }
    return
  }
  if (S.fr.held & 16) {
    P.vy = P.g * 14
    P.sup = null
    P.grace = 0
    P.cut = false
  } else P.chain = null
}

/** Physical reaction of an ordinary victim. */
function affect(S: S, f: Foe, m: Move) {
  const { P, R } = S
  const a = P.atk!
  const away = a.ax || sign(f.x - P.x)
  const recent = f.stag.filter((t) => R.act - t < 180)
  if (recent.length < 3 || f.calm >= 60) {
    if (f.calm >= 60) recent.length = 0
    f.stag = [...recent, R.act]
    f.calm = 0
    f.mode = 'stagger'
    f.t = m.staggerTicks
    if (m.effect === 'knock' || m.effect === 'burst') {
      f.vx = away * 9
      f.vy = f.vy + S.geo.g * 4
      f.lofted = true
    } else if (m.effect === 'spike') f.vy = -S.geo.g * 18
    else if (m.effect === 'lift') {
      f.vy = S.geo.g * 15
      f.lofted = true
    } else if (m.effect !== 'bounce') f.vx = away * (S.C.feel?.impact ? (forceful(m) ? 6 : 4.2) : 2.5)
  }
  if (S.C.feel?.impact && f.tag === 'road' && f.mode === 'stagger' && forceful(m) && m.effect !== 'spike') {
    if (a.ay * P.g > 0) {
      f.vy = 14 * P.g
      f.lofted = true
    } else if (a.ax) {
      f.vx = away * (R.weapon === 'cleaver' ? 16 : 12)
      f.vy = P.g * 6
      f.lofted = true
    }
  }
  if (m.effect === 'spike') P.vy = -P.g * 12
  if (m.effect === 'hover' || m.effect === 'lift') chase(S, m)
  if (R.weapon === 'whip' && (m.id === 'return' || m.id === 'rush') && f.kind !== 'sentinel') {
    const gap = Math.max(0, Math.abs(f.x - P.x) - 1.1)
    f.x -= sign(f.x - P.x) * Math.min(1.5, gap)
    f.vx = 0
  }
}

export function hitFoe(
  S: S,
  f: Foe,
  dmg: number,
  o: { soul: number; reso: boolean; point?: { x: number; y: number } },
): boolean {
  const { R, P, st } = S
  if (f.hp <= 0) return false
  f.hp -= dmg
  f.hurtT = 10
  R.stats.hits++
  emit(S, 'hit', f.kind, o.point?.x ?? f.x, o.point?.y ?? f.y, dmg)
  const dead = f.hp <= 0
  let soul = o.soul
  if (dead && !f.summon && f.kind !== 'fly') {
    if (o.soul > 0 || o.reso) soul += o.reso ? S.C.catalog.controller.killSoul : 0
    if (o.reso && P.sup === null) addReso(S, 0.14)
    const def = S.C.enemies[f.kind]!
    credit(S, round(def.drop * R.reso * st.shards * st.q.drop), f.x, f.y)
    R.stats.kills++
    S.G.profile.kills++
    // Later species keep their own ledger, so the original profile stays readable for every version.
    if (!BODIES.has(f.kind) && !S.G.profile.bestiary.includes(f.kind)) S.G.profile.bestiary.push(f.kind)
  }
  if (f.summon) soul = o.soul
  if (o.reso && soul > 0) addSoul(S, round(soul * st.soul))
  if (dead) {
    const guest = returnOf(S, f)
    const road = R.af?.ab?.sin?.road
    const guard = guest !== undefined && road?.spine ? gateGuard(road.live?.id, f.seq, guest) : undefined
    S.C.x?.slain?.(S, f)
    emit(S, 'kill', f.kind, f.x, f.y, f.summon ? 0 : 1, { guest, guard, face: f.face, floor: f.sy })
    const room = R.rooms[f.ord]
    if (room && !f.summon && f.tag !== 'road') room.spawn[f.seq] = 2
    R.foes = R.foes.filter((x) => x !== f)
  }
  return dead
}

/** Strikeable scenery: doors, seals and the shrine. */
function fixtures(S: S, area: Box, m: Move) {
  const a = S.P.atk!
  for (const q of S.geo.props) {
    const st = S.room.prop[q.i]!
    if (q.kind === 'crack' && st < 2) {
      const side = q.x < 0 ? -1 : 1
      const door = { x0: side < 0 ? -WALLED : q.x - 0.3, x1: side < 0 ? q.x + 0.3 : WALLED, y0: q.fy, y1: q.fy + 3 }
      if (!hitBox(area, door) || !claim(S, 9, `p${q.i}`).ok) continue
      S.room.prop[q.i] = st + 1
      a.landed = a.landed || st === 1
      emit(S, 'break', st === 1 ? 'crack' : 'crackHit', q.x, q.y)
    } else if (q.kind === 'shrine' && st < 2) {
      if (!hitBox(area, box(q.x, q.fy + 1.2, 2.2, 2.4)) || !claim(S, 9, `p${q.i}`).ok) continue
      S.room.prop[q.i] = st + 1
      emit(S, 'break', st === 1 ? 'shrine' : 'crackHit', q.x, q.y)
    } else if (
      q.kind === 'seal' &&
      st === 0 &&
      m.id === 'pogo' &&
      (S.R.af?.ab?.sin?.road?.spine || (a.spur && S.st.rel(9)))
    ) {
      if (!hitBox(area, box(q.x, q.fy + 0.6, 2.4, 1.6))) continue
      S.room.prop[q.i] = 1
      emit(S, 'break', 'seal', q.x, q.y)
    }
  }
}
const WALLED = 14

export function needle(S: S) {
  const { P, R } = S
  const n = P.needleHit
  if (!n || R.act < n.at) return
  P.needleHit = null
  if (n.id === 'boss') {
    if (R.boss && hurtBoss(S, n.dmg, R.boss.x, R.boss.y)) emit(S, 'hit', 'needle', R.boss.x, R.boss.y, n.dmg)
    return
  }
  const f = R.foes.find((x) => x.id === n.id)
  if (f) hitFoe(S, f, n.dmg, { soul: 0, reso: false })
}

// Supers

const LAST: Partial<Record<WeaponId, number>> = { scythe: 48, fangs: 42, cleaver: 200, whip: 68 }
const LEN: Partial<Record<WeaponId, number>> = { scythe: 60, fangs: 48, cleaver: 200, whip: 72 }
export function immune(S: S): boolean {
  const u = S.P.sup2
  if (!u) return false
  if (u.w === 'cleaver') return u.land < 0 || u.t - u.land < 6
  return u.t <= (LAST[u.w] ?? 0)
}
export function trySuper(S: S): boolean {
  const { P, R } = S
  if (R.soul < 100 || P.sup2 || P.stun > 0 || P.ledge || !LEN[R.weapon]) return false
  const role = S.geo.room.role
  if (role === 'sanctuary' || (R.boss && ['intro', 'phase', 'dead'].includes(R.boss.mode))) return false
  R.soul = 0
  if (P.hook) detach(S)
  if (P.dash) endDash(S)
  P.slide = null
  P.small = false
  P.atk = null
  P.chain = null
  P.charge = 0
  P.charged = 0
  P.cur = false
  P.sup2 = { w: R.weapon, t: 0, hits: [], land: -1, face: P.face }
  emit(S, 'super', R.weapon)
  return true
}
export function stepSuper(S: S) {
  const { P, R } = S
  const u = P.sup2
  if (!u) return
  const base = weaponPower(S.C, S.R, u.w) * S.st.dmg
  const pulse = (r: number, k: number, factor: number, lift = 0) => {
    const dmg = Math.max(1, round(base * factor))
    if (S.C.feel?.impact) r *= u.w === 'whip' ? 1.1 : 1.05
    emit(S, 'super', `${u.w}.pulse`, P.x, P.y, r)
    if (u.w === 'scythe')
      R.shots = R.shots.filter((q) => !(q.soft && q.wait <= 0 && Math.hypot(q.x - P.x, q.y - P.y) < r))
    for (const f of [...R.foes]) {
      if (!near(S, f) || !hitBall(foeBox(S, f), P.x, P.y, r) || u.hits.includes(`${k}:${f.id}`)) continue
      u.hits.push(`${k}:${f.id}`)
      if (lift) f.y += lift * S.geo.g
      hitFoe(S, f, dmg, { soul: 0, reso: false })
    }
    const b = R.boss
    if (b && b.mode !== 'dead' && hitBall(bossBox(b), P.x, P.y, r) && !u.hits.includes(`${k}:boss`)) {
      u.hits.push(`${k}:boss`)
      hurtBoss(S, dmg, b.x, b.y)
    }
  }
  const lim = S.half - HX
  P.vx = 0
  P.vy = 0
  if (u.w === 'scythe') {
    if (u.t === 12) pulse(4.8, 0, 2)
    if (u.t === 36) pulse(4.8, 1, 2)
  } else if (u.w === 'fangs') {
    P.x = clamp(P.x + u.face * 16 * DT, -lim, lim)
    const k = [4, 11, 18, 25, 32, 39].indexOf(u.t)
    if (k >= 0) pulse(2.2, k, 1.15)
  } else if (u.w === 'whip') {
    P.y = P.g > 0 ? Math.min(P.y + 5 * DT, ceiling(S) - HY) : P.y - 5 * DT
    P.sup = null
    if (u.t >= 6 && (u.t - 6) % 12 === 0 && u.t <= 66) pulse(4.5, (u.t - 6) / 12, 0.85, 0.35)
  } else if (u.land < 0) {
    const y0 = P.y
    P.y -= P.g * 36 * DT
    P.vy = -P.g * 36
    P.drop = null
    const hit =
      P.sup !== null ? { sup: S.sups.find((x) => x.key === P.sup) ?? null, x: P.x } : sweep(S, P.x, y0, P.x, P.y)
    if (hit?.sup) {
      P.y = hit.sup.y + P.g * HY
      P.sup = hit.sup.key
      P.mat = hit.sup.mat
      P.air = S.st.dashes
    }
    if (hit?.sup || u.t >= 84) {
      u.land = u.t
      P.vy = 0
      pulse(3, 0, 2.5)
      if (hit?.sup)
        for (const dir of [-1, 1])
          R.waves.push({ x: P.x, y: P.y - P.g * HY, dir, t: 0, dmg: Math.max(1, round(base)), hits: [] })
    }
  }
  u.t++
  if (u.t >= (LEN[u.w] ?? 0) || (u.land >= 0 && u.t - u.land >= 24)) {
    P.sup2 = null
    P.inv = Math.max(P.inv, 0)
  }
}
export function stepWaves(S: S) {
  const { R } = S
  for (const w of R.waves) {
    w.x += w.dir * 18 * DT
    w.t++
    const b = box(w.x, w.y + S.geo.g * 0.6, 1.4, 1.2)
    for (const f of [...R.foes])
      if (near(S, f) && !w.hits.includes(f.id) && hitBox(b, foeBox(S, f))) {
        w.hits.push(f.id)
        hitFoe(S, f, w.dmg, { soul: 0, reso: false })
      }
    if (R.boss && R.boss.mode !== 'dead' && !w.hits.includes('boss') && hitBox(b, bossBox(R.boss))) {
      w.hits.push('boss')
      hurtBoss(S, w.dmg, w.x, w.y)
    }
  }
  R.waves = R.waves.filter((w) => w.t < 40 && Math.abs(w.x) < S.half)
}

// Defence

export interface Contact {
  id: string
  dmg: number
  x: number
  y: number
  parry: boolean
  /** World hazards ignore parries, body contact respects bounce protection. */
  kind: 'shot' | 'touch' | 'strike' | 'world'
  guard?: boolean
  onParry?: () => void
  onHit?: () => void
  /** The body itself overlaps, not only the wider guard. */
  real?: boolean
  /** The projectile behind this contact, for reflection. */
  shot?: Shot
}
export function threaten(S: S, list: Contact[], test: (b: Box) => boolean, c: Contact) {
  const b = body(S.P)
  if (c.parry && c.kind !== 'world' && (S.P.parryT > 0 || S.P.suture) && test(grow(b, S.P.parryT > 0 ? 0.45 : 0)))
    list.push({ ...c, guard: true, real: test(b) })
  else if (test(b)) list.push({ ...c, real: true })
}

export function defend(S: S, list: Contact[]) {
  const { P, R } = S
  if (!list.length || immune(S)) return
  if (P.dodge > 0 && P.dash) return
  const guarded = list.filter((c) => c.guard)
  if (guarded.length && (P.parryT > 0 || P.inv <= 0)) {
    guarded.sort((a, b) => b.dmg - a.dmg || (a.id < b.id ? -1 : 1))
    const c = guarded[0]!
    const auto = P.parryT <= 0
    P.parryT = 0
    if (auto) P.suture = false
    P.counterT = 30
    P.parryX = c.x
    P.parryPose = 24
    P.contact = Math.max(P.contact, 12)
    P.inv = Math.max(P.inv, 12)
    R.freeze = Math.max(R.freeze, 5)
    R.stats.parries++
    addReso(S, 0.16)
    if (S.st.rel(5)) P.draft = 48
    if (R.gift?.kind === 'effect' && R.gift.id === 2) secure(S, Math.floor(0.1 * R.pouch))
    c.onParry?.()
    emit(S, 'parry', c.id, c.x, c.y)
    return
  }
  if (P.inv > 0) return
  const live = list.filter((c) => !(c.kind === 'touch' && P.contact > 0))
  if (!live.length) return
  live.sort((a, b) => b.dmg - a.dmg || (a.id < b.id ? -1 : 1))
  hurt(S, live[0]!)
}

export function secure(S: S, n: number) {
  if (n <= 0 || S.R.af?.ab?.sin?.road?.spine) return
  S.R.pouch -= n
  S.G.profile.secured += n
  S.R.stats.banked += n
  emit(S, 'payment', 'bank', S.P.x, S.P.y, n)
}

function hurt(S: S, c: Contact) {
  const { P, R, st } = S
  c.onHit?.()
  const away = P.x >= c.x ? 1 : -1
  if (R.aegis > 0) {
    R.aegis--
    P.inv = st.inv
    emit(S, 'hurt', 'barrier', P.x, P.y, 0)
    return
  }
  let dmg = Math.max(1, round(c.dmg))
  if (R.assist) dmg = Math.max(1, Math.ceil(dmg / 2))
  const sin = R.af?.ab?.sin
  const vow = sin ? S.G.af?.ab?.memory?.vow : 0
  if (vow === 6 && sin?.miss) dmg *= 2
  if (S.C.x) dmg = S.C.x.wound(S, c, dmg)
  R.hp = Math.max(0, R.hp - dmg)
  if (
    !R.hp &&
    sin?.road?.bounty !== undefined &&
    !sin.road.revenant &&
    S.G.af?.ab?.atlas?.ledger?.worn.includes('heart')
  ) {
    sin.road.revenant = true
    R.hp = 1
    R.aegis++
    emit(S, 'refund', 'heart', P.x, P.y)
  }
  const pre = R.reso
  R.reso = Math.max(st.resoMin, 1 + 0.45 * (R.reso - 1))
  // One tick of grace keeps the retained value exact on the tick of the hit.
  R.grace = 1
  const ctl = S.C.catalog.controller
  if (P.hook) detach(S)
  P.dash = null
  P.slide = null
  P.small = false
  P.atk = null
  P.chain = null
  P.charge = 0
  P.charged = 0
  P.ledge = null
  P.cur = false
  P.glide = 0
  P.climb = 0
  P.sup = null
  P.grace = 0
  P.cut = false
  P.vx = away * ctl.hitKnockbackXY[0] * st.knock * (vow === 1 ? 1.5 : 1)
  P.vy = P.g * ctl.hitKnockbackXY[1] * st.knock
  P.stun = round(ctl.damageLock * (1 + 0.28 * (pre - 1)))
  if (vow === 3) P.stun = P.vx = P.vy = 0
  P.inv = st.inv
  R.freeze = Math.max(R.freeze, 6)
  emit(S, 'hurt', c.id, P.x, P.y, dmg)
  S.C.x?.hurt(S, c, dmg)
  if (R.hp <= 0) {
    if (S.C.x?.death(S)) return
    R.over = 'dead'
    emit(S, 'death', c.id)
  }
}

export function shotBox(q: Shot): Box {
  return box(q.x, q.y, q.w, q.h)
}
