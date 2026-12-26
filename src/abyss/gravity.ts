import { tough } from '../content/feel.ts'
import { BIT } from '../input/frame.ts'
import { beginArena } from './arena.ts'
import { startCourse } from './course.ts'

import { addSoul, clamp, credit, emit, hitBall, HY, type S } from '../sim/kit.ts'
import { hitFoe, threaten, type Contact } from '../sim/combat.ts'
import { hurtBoss } from '../sim/boss.ts'
import { spawnFoe } from '../sim/foes.ts'
import { familyOf } from '../unbound/state.ts'
import { kit } from './kit.ts'
import { pose, rowNear, depthOf } from './rows.ts'
import { isShaft, circleOrd, rowOf, put, tell, starts, chapelOf } from './state.ts'
import { imitation, type Sin, type Memory } from './sin.ts'
import { barrier, stageHere } from './road/road.ts'

export const note = (S: S, text: string) => tell(S, 'sin:' + text)
export const fragile = (n: number) => {
  const r = kit.Descent.rowAt(n)
  const site = kit.Campaign.at(n)
  return (
    site.story === undefined &&
    site.puzzles === undefined &&
    site.rooms === undefined &&
    n > 3 &&
    !r.anchor &&
    !r.grand &&
    !r.event &&
    r.vision < 0 &&
    n !== chapelOf(r.i) &&
    !['trial', 'chapel', 'mirror', 'return'].includes(r.kind)
  )
}
export function beforeGravity(S: S) {
  const { R, P, fr } = S,
    a = R.af!.ab!,
    g = a.sin!,
    m = S.G.af!.ab!.memory!
  for (const k of ['slow', 'evade', 'impact', 'combat', 'grace', 'miss', 'quiet', 'rescue', 'plane'] as const)
    if (g[k]) g[k]--
  g.peek = P.sup && fr.y < -60 ? Math.min(42, g.peek + 1) : Math.max(0, g.peek - 3)
  if (m.vow === 4 && !g.combat && R.act % 120 === 0) R.soul = Math.max(0, R.soul - 1)
  if (!g.combat) g.frenzy = g.storm = 0
  if (g.grace && R.act % 30 === 0) addSoul(S, 2)

  if (!isShaft(R.ord)) {
    g.distance = 0
    g.thorn = g.storm = 0
    return
  }
  const c = circleOrd(R.ord)
  const n = rowNear(depthOf(P.y))
  if (R.act % 30 === 0) for (const d of m.ruins) if (Math.abs(d - n) < 12) put(a.s.broken, d, 6000)
  if (g.met !== c) {
    if (m.camps.includes(c)) {
      if (!g.road || R.aegis < 3) R.aegis += m.projects?.includes(c * 3) ? 2 : 1
      if (m.projects?.includes(c * 3 + 1)) addSoul(S, 45)
      if (m.projects?.includes(c * 3 + 2)) R.hp = Math.min(S.st.maxHp, R.hp + 2)
      if (g.road && m.projects?.includes(c * 3 + 2)) g.road.provisions = Math.max(g.road.provisions, 2)
      note(S, 'The pilgrims left a barrier for you.')
    }
    g.met = c
    g.rival = 0
    g.stolen = 0
    g.scavenger = 6000
    tell(S, 'law:' + c)
  }
  if (R.act % 10 === 0 || g.last === 6000) put(m.visited, Math.floor(n / 10), 600)
  if (a.s.back || a.s.crossing || a.s.ride) return
  const floor = rowOf(P.sup)
  if (
    floor !== null &&
    fr.y < -60 &&
    fr.pressed & BIT.flood &&
    Math.min(a.s.gate, g.road ? barrier(g.road, floor + 1) : 6000) - floor >= (g.road ? 6 : 12) &&
    fragile(floor)
  ) {
    g.flight = a.s.chute = Math.min(floor + 44, a.s.gate, g.road ? barrier(g.road, floor + 1) : 6000)
    g.wind = 0
    P.sup = null
    a.s.on = null
    P.vy = -16
    P.y -= 0.05
    P.grace = 0
    note(S, 'Freefall · Cut through the hunting flock')
  }
  if (g.flight) {
    if (n >= g.flight || !a.s.chute || P.hook || P.glide >= 8) {
      g.flight = 0
      a.s.chute = 0
      R.foes = R.foes.filter((f) => f.tag !== 'flock')
    } else {
      if (g.wind++ % 114 === 0 && g.wind < 700 && R.foes.filter((f) => f.tag === 'flock').length < 5) {
        const x = clamp(P.x + (g.wind % 228 === 1 ? -5 : 5), -12, 12)
        const f = spawnFoe(S, { kind: 'valkyrie', tag: 'flock', seq: 0, ord: R.ord, x, sy: P.y - 5, summon: true })
        f.hp = f.max = tough(S.C, 32)
      }
      for (const f of R.foes)
        if (f.tag === 'flock') {
          f.ord = R.ord
          f.y += P.vy / 120
          f.hy = P.y - 1
          f.sy = P.y - 4
          f.x += Math.sign(P.x - f.x) * 0.052
        }
    }
  }
  if (c === 1 && P.sup === null && !P.dash && !P.hook && !stageHere(S)) {
    const r = pose(a.s, Math.min(n + 1, a.s.gate, 5999))
    // A current displaces the body even when air braking would cancel a small acceleration.
    P.x = clamp(P.x + clamp(r.x - P.x, -0.023, 0.023), -S.half + 0.4, S.half - 0.4)
  }
  if (c === 3 && P.vy < 0) P.vy -= Math.min(0.16, R.pouch / 3000)
  if (m.won.includes(c * 5 + 4) && n % 40 === 7 && P.sup && g.last !== n) {
    addSoul(S, 5)
    note(S, 'A fallen guardian returns a little Soul.')
  }
  if (g.distance >= 10 && P.fast >= 12 && P.vy < 0) P.vy -= 0.35
  if (!g.road?.spine && !m.duel && !g.rival && n >= starts[c]! + 4) {
    g.rival = 1
    note(
      S,
      m.choices.includes(c)
        ? m.allegiance > 0
          ? 'A familiar scarf waits below.'
          : 'The other courier is ahead.'
        : 'The Fallen Courier offers a pact. Decide in Gravity of Sin on pause.',
    )
  }
  if (g.rival === 1 && !m.choices.includes(c) && n > Math.max(starts[c]!, a.from) + 22) {
    g.rival = 2
    g.stolen = 1
    note(S, 'The Fallen Courier reached the chapel purse first.')
  }
  if (m.allegiance > 0 && R.hp <= 2 && R.foes.some((f) => Math.abs(f.y - P.y) < 7) && !g.rescue) {
    const f = R.foes.find((f) => Math.abs(f.y - P.y) < 7)!
    hitFoe(S, f, 42 + 6 * (m.signed?.length ?? 0), { soul: 0, reso: false })
    g.rescue = 1800
    P.inv = Math.max(P.inv, 90)
    note(S, 'The Fallen Courier covers your escape.')
  }
  const deaths = m.dead.filter((d) => Math.abs(n - d) <= 1)
  if (deaths.length && g.scavenger === 6000) {
    g.scavenger = deaths[0]!
    const f = spawnFoe(S, {
      kind: deaths.length > 1 ? 'sentinel' : 'wisp',
      ord: R.ord,
      tag: 'scavenger',
      seq: 0,
      x: clamp(P.x + 5, -12, 12),
      sy: P.y - HY,
      summon: true,
    })
    f.hp = f.max = tough(S.C, deaths.length > 1 ? 160 : 42)
    note(S, deaths.length > 1 ? 'A scavenger feeds on your deaths.' : 'A grave wisp guards the scar.')
  }
  if (c === 8 && !m.duel && m.allegiance < 0 && g.rival === 1 && n >= starts[c]! + 12) {
    const f = spawnFoe(S, {
      kind: g.living ? 'duelist' : 'sentinel',
      tag: 'fallen',
      seq: 0,
      x: P.x > 0 ? -6 : 6,
      sy: P.y - HY,
      ord: R.ord,
      summon: true,
    })
    f.hp = f.max = tough(S.C, g.living ? 260 + 20 * (m.choices.length - (m.signed?.length ?? 0)) : 320)
    g.rival = 3
    note(S, 'The Fallen Courier has learned your hand.')
  }
  for (const f of R.foes)
    if (f.tag === 'fallen') {
      const move = imitation(m),
        left = move.period - (R.act % move.period)
      f.sy = P.y - HY
      f.ord = R.ord
      f.y = P.y + (move.clip === 'pogo' && left < 60 ? left / 14 : 0)
      const rush = move.clip === 'rush' && left < 18
      if (rush || !g.living || Math.abs(P.x - f.x) > 1.5)
        f.x = clamp(f.x + Math.sign(P.x - f.x) * (rush ? 0.32 : 0.045), -13, 13)
    }
}

function pulse(S: S, r: number, damage: number) {
  const { R, P } = S,
    g = R.af!.ab!.sin!
  g.ix = P.x
  g.iy = P.y - HY
  g.radius = r
  g.impact = 36
  for (const f of [...R.foes])
    if (Math.hypot(f.x - P.x, f.y - P.y) <= r) {
      hitFoe(S, f, damage, { soul: 3, reso: true })
      f.vx = f.x < P.x ? -13 : 13
      f.vy = 13
      f.lofted = true
      f.mode = 'stagger'
      f.t = 36
    }
  if (R.boss && Math.hypot(R.boss.x - P.x, R.boss.y - P.y) <= r + R.boss.size / 2) hurtBoss(S, damage, P.x, P.y)
  emit(S, 'hazard', 'impact', P.x, P.y)
}
function fracture(S: S, n: number, m: Memory) {
  const a = S.R.af!.ab!
  if (n === a.s.gate || !fragile(n) || a.s.back) return
  put(m.ruins, n, 180)
  put(a.s.broken, n, 6000)
  S.P.sup = null
  S.P.y -= 0.04
  S.P.vy = -8
  a.s.on = null
  emit(S, 'break', 'crack')
}
function dive(S: S, g: Sin, m: Memory) {
  const { P, R } = S,
    a = R.af!.ab!
  if (a.s.crossing || a.s.ride || a.s.back || P.hook || P.glide >= 8 || P.vy > 0 || P.dash) {
    g.distance = 0
    g.touched = []
    return
  }
  if (P.sup === null) {
    if (P.vy >= 0) return
    g.distance += Math.max(0, P.py - P.y)
    if (g.distance >= 8) {
      for (const q of S.sups) {
        if (P.py - HY < q.y || P.y - HY >= q.y) continue
        const gap = Math.max(q.x0 - P.x, P.x - q.x1)
        if (gap > 0.25 && gap < 1.15) {
          P.air = S.st.dashes
          P.dashCd = 0
          addSoul(S, 6)
          note(S, 'Close pass · Dash restored')
        }
      }
      if (g.distance >= 14 && P.fast >= 12) {
        for (const f of [...R.foes])
          if (Math.hypot(f.x - P.x, f.y - P.y) < 2.3 && put(g.touched, f.id, 60))
            hitFoe(S, f, 48, { soul: 6, reso: true })
      }
    }
    return
  }
  const d = g.distance + (g.distance > 0 ? Math.max(0, P.py - P.y) : 0)
  g.distance = 0
  g.touched = []
  const gift = g.road ? S.G.af!.ab!.atlas?.gift : ''
  if (d < (gift === 'shock' ? 7 : 9)) return
  pulse(
    S,
    Math.min(10, 3 + Math.floor(d / 5)) + (gift === 'shock' ? 2 : 0),
    Math.min(90, Math.floor(d * 2)) * (m.vow === 5 ? 2 : 1),
  )
  R.freeze = Math.max(R.freeze, 4)
  const n = rowOf(P.sup)
  if (n !== null && d >= 18 && S.fr.y < -60) fracture(S, n, m)
}
function hazard(S: S, list: Contact[], id: string, x: number, y: number, r: number) {
  threaten(S, list, (b) => hitBall(b, x, y, r), { kind: 'strike', x, y, id, dmg: 1, parry: true })
}
function circle(S: S, g: Sin, m: Memory, list: Contact[]) {
  const { R, P } = S,
    a = R.af!.ab!,
    s = a.s,
    c = circleOrd(R.ord),
    n = rowOf(P.sup)
  if (s.back || s.crossing || s.ride) return
  const cut =
    P.atk &&
    P.atk.t >= S.C.moves[P.atk.key]!.windup &&
    P.atk.t < S.C.moves[P.atk.key]!.windup + S.C.moves[P.atk.key]!.active
  if (c === 4 && g.frenzy >= 3) {
    if (R.act % 180 === 120) {
      g.target = P.x
      g.storm = 60
    }
    if (g.storm && --g.storm === 0) {
      if (Math.abs(P.x - g.target) < 1.5) hazard(S, list, 'wrath', P.x, P.y, 1)
      for (const f of [...R.foes]) if (Math.abs(f.x - g.target) < 1.5) hitFoe(S, f, 40, { soul: 0, reso: false })
    }
  }
  if (g.thorn) {
    g.thorn--
    if (cut && Math.hypot(P.x - g.tx, P.y - g.ty) < 3) {
      g.thorn = 0
      addSoul(S, 5)
    } else if (g.thorn === 1) hazard(S, list, 'briar', g.tx, g.ty, 2)
  }
  if (n === null) {
    g.wait = 0
    return
  }
  if (n !== g.last) {
    g.last = n
    g.wait = 0
  }
  g.wait++
  const r = pose(s, n)
  if (c === 2 && fragile(n) && n % 3 === 0 && g.wait === 145) {
    for (const f of [...R.foes]) if (Math.abs(f.sy + r.y) < 0.5) hitFoe(S, f, f.hp, { soul: 0, reso: false })
    fracture(S, n, m)
  }
  if (c === 7 && n % 7 === 0 && fragile(n) && !g.claims.includes(n) && Math.abs(P.x - r.x) < (cut ? 3 : 1)) {
    put(g.claims, n, 200)
    if (cut) {
      credit(S, 8, P.x, P.y)
      note(S, 'Mimic disarmed')
    } else {
      hazard(S, list, 'mimic', r.x, P.y, 1)
      note(S, 'The purse bites.')
    }
  }
  if (c === 8 && cut && m.dead.includes(n) && !g.claims.includes(n)) {
    put(g.claims, n, 200)
    addSoul(S, 25)
    note(S, 'Ice memory · Soul restored')
  }
  if (c === 0 && n % 50 === 12 && g.wait === 1)
    note(
      S,
      n === chapelOf(0)
        ? 'The pilgrim stops here. Enter the chapel to find the old halls.'
        : 'A pilgrim kneels beside a hidden door.',
    )
}
export function gravity(S: S, list: Contact[], staged = false) {
  const { R } = S,
    g = R.af!.ab!.sin!,
    m = S.G.af!.ab!.memory!
  const sink = 0.67 * S.C.catalog.controller.glideMax
  if (g.road && S.P.glide >= 8 && S.P.vy * S.P.g < -sink && S.G.af!.ab!.atlas?.gift === 'glide') S.P.vy = -sink * S.P.g
  if (isShaft(R.ord)) {
    dive(S, g, m)
    if (!staged) circle(S, g, m, list)
  }
  for (const f of [...R.foes]) {
    if (f.tag === 'fallen') {
      const move = imitation(m)
      if (R.act % move.period === 0 && f.mode !== 'stagger') hazard(S, list, 'fallen', f.x, f.y, move.radius)
    }
    if (!f.lofted || Math.abs(f.vx) < 8) continue
    const other = R.foes.find((q) => q !== f && Math.hypot(q.x - f.x, q.y - f.y) < 1.6)
    if (other) {
      other.vx = f.vx * 0.7
      other.vy = 6
      other.lofted = true
      other.mode = 'stagger'
      other.t = 25
      f.vx *= 0.25
      hitFoe(S, other, 12, { soul: 0, reso: false })
    } else if (Math.abs(f.x) > 12.8 && f.hp <= f.max * 0.3) {
      hitFoe(S, f, f.hp, { soul: 8, reso: true })
      tell(S, 'finish')
    }
  }
}

export function aftermath(S: S) {
  const { R, P } = S,
    g = R.af!.ab!.sin!,
    m = S.G.af!.ab!.memory!
  if (m.vow === 2 && g.hp > 0 && R.hp > g.hp) {
    const gain = R.hp - g.hp + g.half
    R.hp = g.hp + Math.floor(gain / 2)
    g.half = gain % 2
  }
  const events = S.ev.slice()
  for (const e of events) {
    if (e.kind === 'hurt' && e.n > 0) g.combat = 360
    if (e.kind === 'af' && e.id === 'guard.miss') g.miss = 60
    if (e.kind === 'af' && e.id === 'perfect' && !g.evade) {
      g.slow = 34
      g.evade = 90
      addSoul(S, 8)
      note(S, 'Perfect dodge')
    }
    if (e.kind === 'strike') {
      const slot = R.af!.ub!.slot
      if (slot >= 5 && slot <= 11) m.heavy++
      else m.light++
      if (slot >= 0 && slot < 25) m.moves[slot] = (m.moves[slot] ?? 0) + 1
    }
    if (e.kind === 'parry') {
      g.miss = 0
      if (m.vow === 6 && events.some((q) => q.id === 'parry.perfect')) pulse(S, 7, 85)
      if (e.id === 'shade' && events.some((q) => q.id === 'parry.perfect')) {
        g.grace = 1200
        note(S, 'Echo blessing · Soul flows for ten seconds')
      }
    }
    if (e.kind === 'hit' && e.n > 0) {
      g.combat = 360
      g.frenzy++
      if (P.atk) {
        const family = familyOf(R.weapon)
        R.freeze = Math.max(R.freeze, S.C.weapons[R.weapon].freeze + ([2, 4, 8].includes(family) ? 3 : family % 3))
        if (m.vow === 2 && ++g.heal >= 8) {
          g.heal = 0
          R.hp = Math.min(S.st.maxHp, R.hp + 1)
        }
      }
      if (isShaft(R.ord) && circleOrd(R.ord) === 6 && !g.thorn) {
        g.thorn = 105
        g.tx = e.x
        g.ty = e.y
      }
    }
    if (e.kind === 'af' && e.id === 'abyss.cross') g.plane = 45
    if (e.kind === 'af' && e.id === 'execute.strike') tell(S, 'finish')
    if (e.kind === 'death' && isShaft(R.ord)) {
      m.dead.push(rowNear(depthOf(P.y)))
      if (m.dead.length > 36) m.dead.shift()
    }
    if (e.kind === 'victory' && R.ord <= 46) {
      put(m.won, R.ord, 24)
      R.check = null
    }
    if (e.kind === 'af' && e.id.startsWith('abyss.found:') && g.stolen) {
      g.stolen = 0
    }
  }
  if (S.ev.some((e) => e.id === 'abyss.finish')) {
    g.quiet = 32
    R.freeze = Math.max(R.freeze, 10)
    if (m.vow === 4) {
      R.soul = 100
      P.air = S.st.dashes
      P.dashCd = P.hookCd = 0
    }
    for (const f of R.foes)
      if (Math.hypot(f.x - P.x, f.y - P.y) < 9) {
        f.mode = 'stagger'
        f.t = 75
        f.vx = Math.sign(f.x - P.x) * 10
      }
  }
  g.hp = R.hp
  const b = R.boss
  if (b && b.mode !== 'dead' && b.ord === R.ord && g.boss !== b.id && R.ord <= 46) {
    g.boss = b.id
    g.stage = 0
    R.check = 'due'
  }
  if (g.arena && (!b || b.mode === 'dead' || b.ord !== R.ord)) {
    delete g.arena
    P.g = S.geo.g
    P.sup = null
    if (b?.ord === R.ord) {
      P.y = b.by + HY
      P.vy = 0
    }
  }
  if (g.living && b?.ord === 14 && b.mode === 'intro' && b.t >= 60) {
    beginArena(S, g)
    R.check = 'due'
  }
  if (!R.over && b && R.ord <= 46 && S.ev.some((e) => e.kind === 'phase') && b.phase > g.stage) {
    g.stage = b.phase
    if (g.living) beginArena(S, g)
    else startCourse(g)
    R.check = 'due'
  }
}
