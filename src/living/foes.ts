import { hash } from '../afterfall/kit/rules.ts'
import { hiddenId } from '../afterfall/bosses.ts'
import { owned } from '../afterfall/events.ts'
import { plain } from '../afterfall/state.ts'
import type { Move } from '../content/schema.ts'
import { threaten, type Contact } from '../sim/combat.ts'
import { FLYING, foeSize } from '../sim/foes.ts'
import { box, clamp, DT, hitBox, sign, type S } from '../sim/kit.ts'
import type { Foe } from '../sim/types.ts'
import { intent, reaction } from './kit/world.ts'
import { bump, put, tell } from './state.ts'
import type { Life, Live, Mind } from './types.ts'

const SOFT = new Set(['imp', 'acolyte'])
const KIND: Record<string, string> = {
  imp: 'weak', wisp: 'archer', acolyte: 'archer', sentinel: 'shield', leech: 'beast', gargoyle: 'beast', duelist: 'rival', valkyrie: 'rival',
} // prettier-ignore
/** Name of one enemy that stays the same in every descent. */
export function foeKey(S: S, f: Pick<Foe, 'ord' | 'seq'>): string {
  const s = S.R.rooms[f.ord]
  return `${plain(s?.tid ?? S.geo.room.id)}/e${f.seq}`
}
export const isLiar = (S: S, f: Foe) => !SOFT.has(f.kind) && !vow(S, f) && hash(`liar:${foeKey(S, f)}`) % 5 === 0
const sleeper = (S: S, f: Foe) =>
  f.kind === 'sentinel' && f.tag === 'optional' && hash(`sleep:${foeKey(S, f)}`) % 3 === 0
/** The forest always holds one opponent who means it. */
const vow = (S: S, f: Foe) => plain(S.R.rooms[f.ord]?.tid ?? '') === 'violence.trial' && f.tag === 'required'

/** Actors that belong to a script, a contest or a guardian keep their own rules. */
export function free(S: S, f: Foe): boolean {
  const a = S.R.af!
  const m = a.ch?.mode
  return (
    f.hp > 0 && !f.summon && f.ord === S.R.ord && (f.tag === 'optional' || f.tag === 'required') && !!KIND[f.kind] && a.charm?.id !== f.id &&
    a.exec?.id !== f.id && a.reel?.id !== f.id && !owned(S, f) && m !== 'ascent' && !hiddenId(S.R.boss)
  ) // prettier-ignore
}
export const mindOf = (a: Live, id: string): Mind | undefined => a.minds[id]
const SHOWN = new Set([
  'yield',
  'feint',
  'flee',
  'hesitate',
  'leave',
  'relocate',
  'protect',
  'investigate',
  'sleep',
  'counter',
  'neutral',
])
/** Minds that replace the ordinary controller for this tick. */
const OWNS = new Set([
  'hesitate',
  'flee',
  'yield',
  'feint',
  'leave',
  'relocate',
  'protect',
  'investigate',
  'sleep',
  'counter',
  'duel',
  'neutral',
])

function set(S: S, a: Live, f: Foe, as: Mind['as'], n: number, x = f.x, y = f.y, k = '') {
  a.minds[f.id] = { as, t: 0, n, x, y, k }
  if (f.mode !== 'stagger') f.mode = 'move'
  f.t = 0
  if (SHOWN.has(as)) tell(S, `mind.${as}:${f.id}`, f.x, f.y, n)
}

function decide(S: S, k: Life, a: Live, f: Foe, team: Foe[]) {
  const { P, R } = S
  const m = a.minds[f.id]
  if (m && ['yield', 'leave', 'feint', 'neutral', 'counter', 'flee'].includes(m.as)) return
  const role = KIND[f.kind]!
  const life = f.hp / f.max
  const range = Math.hypot(P.x - f.x, P.y - f.y)
  const others = team.filter((o) => o !== f && a.minds[o.id]?.as !== 'leave')
  // Whoever lied once fights on.
  const alone = !others.length && !a.tried.includes(`lie/${f.id}`)
  const heard = a.noise && R.act - a.noise.t < 360 && Math.hypot(a.noise.x - f.x, a.noise.y - f.y) <= a.noise.r
  const above = (a.above[f.id] ?? []).filter((t) => R.act - t <= 480).length
  const near = others.find(
    (o) => KIND[o.kind] === 'rival' && Math.hypot(o.x - f.x, o.y - f.y) < 4 && !FLYING.has(o.kind),
  )
  const hurt = others.find(
    (o) => o.hp < o.max / 2 && Math.hypot(o.x - P.x, o.y - P.y) < 5 && Math.abs(o.sy - f.sy) < 0.1,
  )
  // One sworn opponent lowers its weapon as soon as it stands alone.
  const sworn = vow(S, f) && alone && S.room.lockT > 130 && !a.tried.includes('vow')
  const fear = role === 'weak' && reaction(k.p, R.weapon).fear && range < 8 && !a.tried.includes(`fear/${f.id}`)
  const kind =
    m?.as === 'sleep'
      ? 'sleeper'
      : alone && isLiar(S, f) && (life < 0.2 || sworn)
        ? 'liar'
        : sworn && role === 'weak'
          ? 'any'
          : role
  const what = intent(
    kind, m?.as === 'sleep' ? 0.5 : range, sworn ? 0.1 : life, alone, fear ? 1 : 0, false, role === 'shield' ? !!hurt : role === 'rival' && !!near && !a.dueled.length,
    role === 'rival' && R.act - 480 < lastOpener(a) ? a.opener.n : 0, above, heard ? 99 : 0,
  ) // prettier-ignore
  switch (what) {
    case 'wake':
      delete a.minds[f.id]
      f.mode = 'move'
      f.seen = 0
      tell(S, `mind.wake:${f.id}`, f.x, f.y)
      return
    case 'hesitate':
      put(a.tried, `fear/${f.id}`)
      return set(S, a, f, 'hesitate', 72)
    case 'relocate': {
      if (!FLYING.has(f.kind) || m?.as === 'relocate') return
      const to = S.geo.plats
        .filter(
          (p) =>
            p.x1 - p.x0 >= 4 && Math.abs(p.y - f.sy) <= 16 && Math.hypot((p.x0 + p.x1) / 2 - f.x, p.y + 2.5 - f.y) >= 3,
        )
        .sort((p, q) => dist(q, P.x, P.y) - dist(p, P.x, P.y) || p.i - q.i)[0]
      if (!to) return
      a.above[f.id] = []
      f.sy = to.y
      f.x0 = Math.max(to.x0, -13.9)
      f.x1 = Math.min(to.x1, 13.9)
      return set(S, a, f, 'relocate', 240, (to.x0 + to.x1) / 2, to.y + 2.5)
    }
    case 'protect':
      if (m?.as === 'protect' || !hurt) return
      return set(S, a, f, 'protect', 120, hurt.x, hurt.y, hurt.id)
    case 'investigate':
      if (m?.as === 'investigate' || range < 6 || !heard || f.mode === 'stagger') return
      return set(S, a, f, 'investigate', 360, clamp(a.noise!.x, f.x0 + 0.8, f.x1 - 0.8), f.y)
    case 'duel':
      if (!near || a.dueled.includes(f.id)) return
      a.dueled.push(f.id, near.id)
      set(S, a, f, 'duel', 60, near.x, near.y, near.id)
      return
    case 'counter':
      return set(S, a, f, 'counter', 72, f.x, f.y, a.opener.key)
    case 'flee': {
      const edge = P.x > f.x ? f.x0 + 0.8 : f.x1 - 0.8
      return set(S, a, f, 'flee', 240, edge, f.y)
    }
    case 'yield':
      return offer(S, k, a, f)
    case 'feint':
      return set(S, a, f, 'feint', 90 + (hash(foeKey(S, f)) % 60))
  }
}
const lastOpener = (a: Live) => (a.opener.n > 0 ? (a.above['opener']?.[0] ?? -1e9) : -1e9)
const dist = (p: { x0: number; x1: number; y: number }, x: number, y: number) =>
  Math.hypot((p.x0 + p.x1) / 2 - x, p.y - y)

/** A sincere offer. It is recorded once, under a name that never changes. */
function offer(S: S, k: Life, a: Live, f: Foe) {
  set(S, a, f, 'yield', 1e9)
  if (vow(S, f)) put(a.tried, 'vow')
  tell(S, `eligible:${foeKey(S, f)}`, f.x, f.y)
}

/** Lets a surrendered enemy go. Its gate opens and nothing is paid. */
export function spare(S: S, k: Life, a: Live, f: Foe) {
  const key = foeKey(S, f)
  a.minds[f.id] = { as: 'leave', t: 0, n: 150, x: f.x < 0 ? -13.4 : 13.4, y: f.y, k: '' }
  const room = S.R.rooms[f.ord]
  if (room) room.spawn[f.seq] = 2
  tell(S, `spare:${key}`, f.x, f.y)
  void k
}
/** Surrendered enemy within reach, nearest first. */
export function yielding(S: S, a: Live): Foe | null {
  const { P, R } = S
  let best: Foe | null = null
  let bd = 2.4
  for (const f of R.foes) {
    if (a.minds[f.id]?.as !== 'yield' || f.hp <= 0) continue
    const d = Math.hypot(P.x - f.x, P.y - f.y)
    if (d < bd) {
      bd = d
      best = f
    }
  }
  return best
}

export function witness(S: S, a: Live, x: number, y: number) {
  for (const f of S.R.foes)
    if (free(S, f) && KIND[f.kind] === 'weak' && Math.hypot(f.x - x, f.y - y) <= 8 && a.minds[f.id]?.as !== 'yield') set(S, a, f, 'hesitate', 72)
} // prettier-ignore

/** Runs before the ordinary controllers. Returns every actor that must not be stepped by them. */
export function think(S: S, k: Life, a: Live, list: Contact[]): Foe[] {
  const { R, P } = S
  const team = R.foes.filter((f) => free(S, f))
  for (const id of Object.keys(a.minds)) if (!R.foes.some((f) => f.id === id)) delete a.minds[id]
  if (R.act % 12 === 0) {
    mercy(S, k, a, team)
    for (const f of team) {
      if (f.mode === 'tell' || f.mode === 'act' || f.mode === 'recover') continue
      if (!a.minds[f.id] && f.mode === 'idle' && sleeper(S, f) && f.hp === f.max && a.t < 40) set(S, a, f, 'sleep', 1e9)
      decide(S, k, a, f, team)
    }
  }
  const own: Foe[] = []
  for (const f of team) {
    const m = a.minds[f.id]
    if (!m || !OWNS.has(m.as) || f.mode === 'stagger' || f.mode === 'tell' || f.mode === 'act') continue
    own.push(f)
    f.px = f.x
    f.py = f.y
    if (f.hurtT > 0) f.hurtT--
    f.calm++
    m.t++
    act(S, k, a, f, m, list)
  }
  void P
  return own
}
/** Walks a grounded or flying actor toward a place on its own shelf. */
function walk(f: Foe, x: number, v: number) {
  const d = x - f.x
  f.x = Math.abs(d) <= v * DT ? x : f.x + sign(d) * v * DT
  if (Math.abs(d) > 0.05) f.face = sign(d)
}
const end = (a: Live, f: Foe) => {
  delete a.minds[f.id]
  f.mode = 'move'
  f.seen = 0
}

function act(S: S, k: Life, a: Live, f: Foe, m: Mind, list: Contact[]) {
  const { R, P } = S
  const [w, h] = foeSize(f.kind)
  switch (m.as) {
    case 'hesitate':
      f.face = sign(P.x - f.x)
      f.x = clamp(f.x - f.face * 0.8 * DT, f.x0 + w / 2, f.x1 - w / 2)
      if (m.t >= m.n) end(a, f)
      return
    case 'flee':
      walk(f, m.x, 5)
      if (m.t >= m.n) offer(S, k, a, f)
      return
    case 'yield':
      f.face = sign(P.x - f.x)
      return
    case 'neutral':
      return
    case 'leave': {
      if (m.t < 40) return
      f.face = sign(m.x)
      if (FLYING.has(f.kind)) f.y += 5 * DT
      f.x += f.face * 6 * DT
      if (m.t >= m.n || Math.abs(f.x) > 13.6) {
        R.foes = R.foes.filter((o) => o !== f)
        delete a.minds[f.id]
        tell(S, 'gone', f.x, f.y)
      }
      return
    }
    case 'feint': {
      // The torn flag flickers. The swipe that follows is announced like every other attack.
      f.face = sign(P.x - f.x)
      if (m.t === m.n) {
        f.lx = P.x
        tell(S, `mind.swipe:${f.id}`, f.x, f.y, 54)
      }
      const t = m.t - m.n - 54
      if (t >= 0 && t < 12)
        threaten(S, list, (b) => hitBox(b, box(f.x + f.face * 1.6, f.y, 2.4, 1.6)), {
          id: f.kind, dmg: 1, x: f.x, y: f.y, parry: true, kind: 'strike',
        }) // prettier-ignore
      if (t >= 60) {
        end(a, f)
        put(a.tried, `lie/${f.id}`)
      }
      return
    }
    case 'relocate':
      f.x += clamp(m.x - f.x, -7 * DT, 7 * DT)
      f.y += clamp(m.y - f.y, -7 * DT, 7 * DT)
      f.hx = f.x
      f.hy = f.y
      if (m.t >= m.n || (Math.abs(m.x - f.x) < 0.05 && Math.abs(m.y - f.y) < 0.05)) end(a, f)
      return
    case 'protect': {
      const ally = R.foes.find((o) => o.id === m.k)
      if (!ally || m.t >= m.n) return end(a, f)
      walk(f, clamp((ally.x + P.x) / 2, f.x0 + w / 2, f.x1 - w / 2), 4)
      f.face = sign(P.x - f.x)
      return
    }
    case 'investigate':
      walk(f, m.x, 3)
      if (Math.abs(P.x - f.x) < 4 && Math.abs(P.y - f.y) < 2) return end(a, f)
      if (m.t >= m.n) end(a, f)
      return
    case 'sleep':
      return
    case 'counter': {
      f.face = sign(P.x - f.x)
      if (m.x === -99) {
        // The answer to a repeated opener. It has its own warning.
        const t = m.t - 24
        if (t >= 0 && t < 10)
          threaten(S, list, (b) => hitBox(b, box(f.x + f.face * 1.7, f.y, 2.6, 1.6)), {
            id: f.kind, dmg: 1, x: f.x, y: f.y, parry: true, kind: 'strike',
          }) // prettier-ignore
        if (t >= 48) end(a, f)
      } else if (m.t >= m.n) end(a, f)
      return
    }
    case 'duel': {
      const o = R.foes.find((x) => x.id === m.k)
      if (!o) return end(a, f)
      f.face = sign(o.x - f.x)
      if (Math.abs(o.x - f.x) > 1.6) walk(f, clamp(o.x - f.face * 1.5, f.x0 + w / 2, f.x1 - w / 2), 5)
      if (m.t === 36) {
        // One blow between rivals. It never kills and never pays.
        o.hp = Math.max(1, o.hp - 6)
        o.hurtT = 10
        tell(S, `mind.duel:${o.id}`, (o.x + f.x) / 2, (o.y + f.y) / 2)
      }
      if (m.t >= m.n) end(a, f)
      return
    }
  }
  void h
}

/** Whether a raised guard stops this strike. Any other attack goes through and ends the guard. */
export function blocks(S: S, a: Live, f: Foe, m: Move): boolean {
  const q = a.minds[f.id]
  if (q?.as !== 'counter') return false
  if (m.key !== q.k || q.x === -99) {
    delete a.minds[f.id]
    a.opener = { key: '', n: 0 }
    return false
  }
  q.x = -99
  q.t = 0
  tell(S, `mind.answer:${f.id}`, f.x, f.y, 24)
  return true
}

/** Wounds change minds: sleepers wake, calm ones defend themselves, surrendered ones may still fall. */
export function pained(S: S, a: Live, f: Foe) {
  const { P, R } = S
  const m = a.minds[f.id]
  if (m && ['sleep', 'neutral', 'investigate', 'hesitate', 'protect'].includes(m.as)) delete a.minds[f.id]
  if (P.y - f.y > 0.6) {
    const l = (a.above[f.id] = [...(a.above[f.id] ?? []).filter((t) => R.act - t <= 480), R.act])
    if (l.length > 4) l.shift()
  }
}
export function opened(S: S, a: Live, key: string) {
  a.opener = a.opener.key === key ? { key, n: Math.min(9, a.opener.n + 1) } : { key, n: 1 }
  a.above['opener'] = [S.R.act]
}

/** Forgets the last room. Whoever came along keeps its mind. */
export function meet(S: S, a: Live) {
  a.above = {}
  a.dueled = []
  a.noise = null
  a.opener = { key: '', n: 0 }
  const keep: Record<string, Mind> = {}
  for (const f of S.R.foes) if (a.minds[f.id]) keep[f.id] = a.minds[f.id]!
  a.minds = keep
}
/** Word of mercy travels: one optional opponent per room stays calm until it is struck. */
function mercy(S: S, k: Life, a: Live, team: Foe[]) {
  if (a.tried.includes('mercy') || !reaction(k.p, S.R.weapon).neutral) return
  const f = team.find((x) => x.tag === 'optional' && !a.minds[x.id] && x.hp === x.max)
  if (!f) return
  put(a.tried, 'mercy')
  set(S, a, f, 'neutral', 0)
}
export function felled(k: Life, kind: string) {
  k.felled = [...k.felled.filter((x) => x !== kind), kind].slice(-2)
  bump(k.habits, `foe.${kind}`)
}
