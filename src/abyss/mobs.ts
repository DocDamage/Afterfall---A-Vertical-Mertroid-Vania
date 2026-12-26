import { tough } from '../content/feel.ts'
import { stun } from '../unbound/arts.ts'
import { on as unbound } from '../unbound/state.ts'
import { SPECIES } from '../unbound/species.ts'
import { hitFoe } from '../sim/combat.ts'
import { FLYING, foeSize, spawnFoe } from '../sim/foes.ts'
import { clamp, DT, type S } from '../sim/kit.ts'
import type { Foe } from '../sim/types.ts'
import { kit, type Mob, type World } from './kit.ts'
import { holds, micro, pose } from './rows.ts'
import { endOf, isShaft, ordAt } from './state.ts'
import type { Dive } from './types.ts'

const { Campaign, Flow, Descent } = kit
/** Health of the game behind one wound of the kit. */
const WOUND = 12
const CROWD = 12
export const kindOf = (id: number) => `ub${id}`
const isGold = (m: Mob) => !!m.gold

const known = (S: S, a: Dive, id: string | undefined): Foe | undefined =>
  id ? (S.R.foes.find((f) => f.id === id) ?? a.away.find((f) => f.id === id)) : undefined

const held = (S: S, id: string) => Math.max(0, (unbound(S)?.a.stuns[id] ?? 0) - 200 - S.R.act)
function hold(S: S, f: Foe, n: number) {
  const a = unbound(S)?.a
  if (!a) return
  // Substances hold without the pause that a repeated blow would need.
  delete a.stuns[f.id]
  stun(S, a, f, Math.round(n))
}

/** What is left where a creature fell. Scavengers and the bleeding forest read it. */
function fallen(s: World, m: Mob) {
  s.corpses.push({ n: m.n, x: m.x, meat: 500, scout: m.x > 0 ? -10 : 10 })
  Campaign.memory(s).kills++
  if (Descent.circle(m.n) === 6) s.rage++
  for (let j = 0; j < 9; j++)
    s.fragments.push({ x: m.x, y: m.y - 0.45, kind: 'blood', vx: Math.sin(j * 19.22) * 7, vy: -3 - (j % 8), age: 0 })
}

/** Writes the creatures of the game into the list of the kit. Returns what each looked like before the kit ran. */
export function mirror(S: S, a: Dive): Map<Mob, { health: number; stun: number }> {
  const s = a.s
  const was = new Map<Mob, { health: number; stun: number }>()
  s.foes = s.foes.filter((m) => {
    const f = known(S, a, m.hid)
    if (!f) {
      fallen(s, m)
      return false
    }
    m.x = f.x
    m.y = 0 - f.sy
    m.health = Math.max(1, Math.ceil(f.hp / WOUND))
    m.armor = 0
    m.stun = held(S, f.id)
    was.set(m, { health: m.health, stun: m.stun })
    return true
  })
  return was
}

/** Carries wounds, holds and arrivals of the kit over to the game. */
export function settle(S: S, a: Dive, was: Map<Mob, { health: number; stun: number }>) {
  const s = a.s
  for (const m of [...s.foes]) {
    const old = was.get(m)
    if (!old) {
      if (s.foes.length > CROWD || !arrive(S, a, m)) s.foes = s.foes.filter((q) => q !== m)
      continue
    }
    const f = known(S, a, m.hid)!
    if (m.health < old.health)
      hitFoe(S, f, m.health <= 0 ? f.hp : (old.health - m.health) * WOUND, { soul: 0, reso: false })
    if (f.hp > 0 && m.stun > old.stun) hold(S, f, m.stun)
  }
}

/** A creature of the kit takes its body from the bestiary of the game. */
function arrive(S: S, a: Dive, m: Mob): boolean {
  const n = m.n
  if (!isShaft(ordAt(n))) return false
  const sp = SPECIES[m.id]
  const kind = kindOf(m.id)
  if (!sp || !S.C.enemies[kind]) return false
  const r = pose(a.s, n)
  const w = foeSize(kind)[0] / 2
  const x = clamp(m.x, Math.max(-13.9, r.x - r.w / 2) + w, Math.min(13.9, r.x + r.w / 2) - w)
  const f = spawnFoe(S, { kind, x, sy: 0 - r.y, ord: ordAt(n), tag: 'abyss', seq: 0, summon: true })
  if (m.small) f.max = f.hp = tough(S.C, 15)
  else {
    f.summon = false
    // Plates and masks of the kit become a little more health.
    f.max = f.hp = f.hp + Math.max(0, m.armor) * WOUND
  }
  m.hid = f.id
  if (m.stun > 0) hold(S, f, m.stun)
  extent(a.s, f, m)
  return true
}
function extent(s: World, f: Foe, m: Mob) {
  const r = pose(s, m.n)
  f.x0 = Math.max(-13.9, r.x - r.w / 2)
  f.x1 = Math.min(13.9, r.x + r.w / 2)
}

/** Moves creatures with their shelves, lets them fall when one breaks and applies pools and charges. */
export function carry(S: S, a: Dive) {
  const s = a.s
  for (const m of s.foes) {
    const f = known(S, a, m.hid)
    if (!f) continue
    if (m.v !== undefined || (m.n !== s.gate && s.broken.includes(m.n))) {
      drop(S, s, f, m)
      continue
    }
    const now = pose(s, m.n)
    const old = pose(s, m.n, s.tick - 1)
    const dx = now.x - old.x
    const y = 0 - now.y
    const dy = y - f.sy
    f.x += dx
    f.px += dx
    f.hx += dx
    f.y += dy
    f.py += dy
    f.hy += dy
    f.sy = y
    extent(s, f, m)
    const b = s.flow?.basins[m.n]
    const level = b && !s.back ? Flow.total(b) / Math.max(1, now.w) : 0
    const fly = FLYING.has(f.kind)
    m.surfing = level > 0.26 && m.id % 3 === 0
    m.trapped = level > 0.28 && !!b && b.mud > 0 && !m.surfing && !fly
    if (m.surfing) f.x += micro(Math.cos(s.tick / 42) * 0.027)
    if (level > 0.85 && !m.surfing && !fly) {
      m.breath = (m.breath ?? 0) + 1
      if (m.breath > 42) hitFoe(S, f, f.hp, { soul: 0, reso: false })
    } else if (m.breath) m.breath--
    if (b && b.charge > s.tick && b.slime > 0) {
      if (held(S, f.id) < 10) hold(S, f, 45)
      if (s.tick % 30 === 0) hitFoe(S, f, WOUND, { soul: 0, reso: false })
    } else if ((m.trapped || isGold(m)) && held(S, f.id) < 4) hold(S, f, isGold(m) ? 12 : 6)
    if (!fly) f.x = clamp(f.x, f.x0, f.x1)
  }
}
/** Falls to the next shelf that still stands below. */
function drop(S: S, s: World, f: Foe, m: Mob) {
  if (m.v === undefined) {
    m.v = 0
    const end = endOf(Descent.circle(m.n))
    let n = m.n + 1
    while (n < end - 1 && n !== s.gate && !(holds(s, n) && Math.abs(pose(s, n).x - f.x) < pose(s, n).w / 2)) n++
    m.n = n
    f.ord = ordAt(n)
  }
  m.v = Math.min(28, m.v + 38 * DT)
  const to = 0 - pose(s, m.n).y
  const down = Math.min(m.v * DT, f.sy - to)
  f.sy -= down
  f.y -= down
  f.hy -= down
  if (held(S, f.id) < 4) hold(S, f, 6)
  if (f.sy <= to + 1e-6) {
    delete m.v
    extent(s, f, m)
    hitFoe(S, f, WOUND, { soul: 0, reso: false })
  }
}

/** Creatures of the main plane wait while the courier walks another one. */
export function shelve(S: S, a: Dive) {
  const { R } = S
  if (a.s.back) {
    const mine = R.foes.filter((f) => isShaft(f.ord))
    if (!mine.length) return
    a.away.push(...mine)
    R.foes = R.foes.filter((f) => !isShaft(f.ord))
  } else if (a.away.length) {
    R.foes.push(...a.away)
    a.away = []
  }
}
/** Forgets creatures that were left far behind. */
export function prune(S: S, a: Dive, lo: number, hi: number) {
  const gone = (f: Foe) => isShaft(f.ord) && (f.ord < lo || f.ord > hi)
  S.R.foes = S.R.foes.filter((f) => !gone(f))
  a.away = a.away.filter((f) => !gone(f))
  a.s.foes = a.s.foes.filter((m) => known(S, a, m.hid))
}
