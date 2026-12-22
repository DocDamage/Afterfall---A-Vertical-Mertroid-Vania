import { threaten, type Contact } from '../sim/combat.ts'
import { foeBox, spawnFoe } from '../sim/foes.ts'
import type { Ask } from '../sim/hooks.ts'
import { box, clamp, credit, DT, emit, hitBox, HY, refresh, sees, sign, type S } from '../sim/kit.ts'
import { round } from '../sim/stats.ts'
import type { Foe, GameEvent } from '../sim/types.ts'
import { D, eventAt } from './kit/rules.ts'
import { ordOf } from './pocket.ts'
import { award, plain, push, say, SIDE, story } from './state.ts'
import type { Keep } from './types.ts'

export const CIRCLES = D.branches.map((b) => b.from)
const OPEN = new Set(['shaft', 'combat'])
export const circleOf = (S: S) => {
  const [c] = plain(S.geo.room.id).split('.')
  return S.R.mode === 'campaign' && S.R.ord < SIDE && c && CIRCLES.includes(c) ? c : ''
}
const part = (S: S) => plain(S.geo.room.id).split('.')[1] ?? ''

/** The event that waits in the next circle, for the warning in the Sanctuary and at the lever above it. */
export function forecast(S: S): (typeof D.events)[number] | null {
  const { R } = S
  const k = S.G.af!
  const at = R.ord < SIDE ? R.ord : (R.af!.stack[0]?.ord ?? -1)
  const [here = '', role] = plain(R.rooms[at]?.tid ?? '').split('.')
  if (!k.lever || !story(S) || R.mode !== 'campaign' || role !== 'rest') return null
  const to = CIRCLES[CIRCLES.indexOf(here) + 1]
  if (!to || k.legs.includes(to) || ordOf(S, `${to}.lesson`) < 0) return null
  const leg = k.leg + 1
  return k.skip === leg ? null : eventAt(leg % 14 === 0 ? S.R.seed : k.cycle, leg)
}
export function skipNext(k: Keep) {
  k.skip = k.leg + 1
}

/** A circle that is entered for the first time in this telling counts as one leg. */
export function enterCircle(S: S) {
  const { R, G } = S
  const k = G.af!
  const a = R.af!
  const c = circleOf(S)
  const e = a.ev
  if (e && ((S.geo.room.role === 'boss' && c === e.circle) || (c && c !== e.circle))) {
    if (e.state === 'on') say(S, `event.over.${e.id}`)
    sweep(S)
    a.ev = null
  }
  if (!c || !k.lever || !story(S) || k.legs.includes(c)) return
  k.legs.push(c)
  k.leg++
  if (k.leg % 14 === 0) k.cycle = R.seed
  const ev = eventAt(k.cycle, k.leg)
  if (!ev || k.skip === k.leg) return
  const need = { blood: 1, toll: 2, flood: 2, hunt: 3, caravan: 1, invasion: 2, silence: 1 }[ev.id] ?? 1
  a.ev = {
    id: ev.id, leg: k.leg, circle: c, at: R.act, state: 'on', n: 0, need, ids: [], t: 0, y: S.geo.bottom, who: null, hp: 0, rooms: [],
    noise: 0, loud: false,
  } // prettier-ignore
  say(S, `event.${ev.id}`, S.P.x, S.P.y, 240)
}
/** A finished telling lets every circle count again. */
export const newTelling = (k: Keep) => void (k.legs = [])

export function win(S: S) {
  const k = S.G.af!
  const e = S.R.af!.ev!
  if (e.state !== 'on') return
  e.state = 'done'
  if (push(k.p.cosmetics, e.id)) say(S, `event.win.${e.id}`)
  else {
    k.stamps[e.id] = (k.stamps[e.id] ?? 0) + 1
    say(S, `event.stamp.${e.id}`, S.P.x, S.P.y, k.stamps[e.id])
  }
  award(S)
}
/** Removes actors that belong to an event. */
function sweep(S: S) {
  S.R.foes = S.R.foes.filter((f) => f.tag !== 'hunter' && f.tag !== 'feather')
}
/** True while the event of this circle may act in the present room. */
export const live = (S: S, id?: string) => {
  const e = S.R.af!.ev
  return !!e && e.state === 'on' && (!id || e.id === id) && circleOf(S) === e.circle && OPEN.has(S.geo.room.role)
}

export function eventRoom(S: S, from: string) {
  const { R } = S
  const e = R.af!.ev
  if (!e) return
  if (e.state === 'on' && e.id === 'silence' && from === 'trial' && part(S) === 'vault' && !e.loud) win(S)
  sweep(S)
  if (!live(S)) return
  e.y = S.geo.bottom
  e.loud = false
  if (e.id === 'hunt' && ['lesson', 'trial'].includes(part(S)) && !e.rooms.includes(part(S))) stalk(S)
  if (e.id === 'invasion' && part(S) === 'vault') {
    R.foes = R.foes.filter((f) => f.ord !== R.ord)
    const low = S.geo.plats.at(-1)!
    for (const i of [0, 1]) {
      const f = spawnFoe(S, { kind: 'valkyrie', x: i ? 6 : -6, sy: low.y, ord: R.ord, tag: 'feather', seq: 80 + i, lift: 4, summon: true })
      f.max = f.hp = 400
    }
    e.t = 0
  }
} // prettier-ignore

function stalk(S: S) {
  const e = S.R.af!.ev!
  const p = S.geo.plats[0]!
  const f = spawnFoe(S, { kind: 'gargoyle', x: 6, sy: p.y, ord: S.R.ord, tag: 'hunter', seq: 85, summon: true })
  f.max = 120
  f.hp = e.hp > 0 ? e.hp : 120
  e.t = 0
  e.rooms.push(part(S))
}

/** Marks the elite of Blood Moon as soon as it arrives. */
export function onSpawn(S: S, f: Foe) {
  if (!live(S, 'blood') || f.tag !== 'required' || f.summon) return
  const e = S.R.af!.ev!
  if (e.rooms.includes(String(f.ord))) return
  e.rooms.push(String(f.ord))
  e.ids = [f.id]
  f.max = f.hp = Math.ceil(f.hp * 1.4)
  e.hp = round(S.C.enemies[f.kind]!.drop)
  say(S, 'blood.mark', f.x, f.y)
}

/** Actors that an event moves itself. The original stepper never sees them. */
export const owned = (S: S, f: Foe) => f.tag === 'hunter' || f.tag === 'feather' || asleep(S, f)
export const asleep = (S: S, f: Foe) =>
  live(S, 'silence') && !f.summon && f.kind !== 'fly' && f.ord === S.R.ord && !S.R.af!.ev!.ids.includes(f.id)

export function stepEvent(S: S, list: Contact[]) {
  const { R, P } = S
  const e = R.af!.ev
  if (!e || !live(S)) return
  e.at = R.act
  switch (e.id) {
    case 'flood':
      flood(S)
      break
    case 'hunt':
      hunt(S, list)
      break
    case 'invasion':
      feathers(S, list)
      break
    case 'silence': {
      for (const f of R.foes) {
        if (!asleep(S, f)) continue
        f.px = f.x
        f.py = f.y
        f.mode = 'idle'
        const lo = f.x0 + 0.9
        const hi = f.x1 - 0.9
        f.x += f.face * DT
        if (f.x <= lo || f.x >= hi) {
          f.x = clamp(f.x, lo, hi)
          f.face = -f.face as 1 | -1
        }
      }
      // The gate stays open, so the quiet way down never needs a fight.
      const s = S.room
      if (S.geo.room.role === 'combat' && s.lock === 1 && s.lockT > 200) {
        s.lock = 2
        emit(S, 'gate', 'open', 0, S.geo.gate?.y ?? P.y)
        refresh(S)
      }
      if (e.noise > 0) e.noise--
      break
    }
  }
}

/** Outer ends of the first two shelves. An end that meets the wall uses its open side. */
export function currents(S: S): { x: number; y: number; id: string }[] {
  return S.geo.plats.slice(1, 3).map((p) => {
    const right = p.x0 + p.x1 > 0
    const gap = right ? 14 - p.x1 : p.x0 + 14
    const out = right === gap >= 1.6
    const x = out ? p.x1 + 0.7 : p.x0 - 0.7
    return { x: clamp(x, -13, 13), y: p.y, id: `${S.R.ord}:${p.i}` }
  })
}
function flood(S: S) {
  const { P, R } = S
  const e = R.af!.ev!
  const feet = P.y - HY
  const under = S.sups.filter((p) => p.y < feet - 0.5 && p.ord === R.ord).map((p) => p.y)
  const cap = Math.max(S.geo.bottom + 0.4, ...under) - 0.4
  e.y = Math.min(e.y + 1.5 * DT, cap)
  if (R.act < e.t || P.hook || P.stun > 0) return
  for (const c of currents(S)) {
    if (Math.abs(P.x - c.x) > 1.3 || P.y > c.y + 0.4 || P.y < c.y - 2.6) continue
    P.vy = P.g * 10
    P.sup = null
    P.grace = 0
    P.air = Math.max(P.air, S.st.dashes)
    P.cut = false
    P.fast = P.glide = 0
    e.t = R.act + 90
    say(S, 'flood.lift', c.x, c.y)
    if (push(e.ids, c.id) && ++e.n >= e.need) win(S)
    return
  }
}
/** Flash for 90 ticks, dash for 24, recover for 120. */
export const HUNT = { tell: 90, dash: 24, rest: 120 }
function hunt(S: S, list: Contact[]) {
  const { P, R } = S
  const e = R.af!.ev!
  const f = R.foes.find((x) => x.tag === 'hunter')
  if (!f) {
    // Killing the hunter ends the hunt. No reward is owed and nothing is lost.
    if (e.hp > 0 && e.rooms.includes(part(S))) {
      e.state = 'forfeit'
      say(S, 'event.over.hunt')
    }
    return
  }
  f.px = f.x
  f.py = f.y
  if (f.hurtT > 0) f.hurtT--
  e.hp = f.hp
  const end = HUNT.tell + HUNT.dash
  if (e.t === 0) {
    const s = P.sup ? S.sups.find((p) => p.key === P.sup) : null
    if (!s || s.x1 - s.x0 < 7) return
    const side = P.x > (s.x0 + s.x1) / 2 ? -1 : 1
    f.x = f.px = clamp(P.x + side * 6, s.x0 + 0.7, s.x1 - 0.7)
    f.y = f.py = s.y + 0.7
    f.sy = s.y
    f.x0 = s.x0
    f.x1 = s.x1
    f.face = sign(P.x - f.x)
    emit(S, 'telegraph', 'hunter', f.x, f.y, HUNT.tell)
  }
  e.t++
  f.mode = e.t <= HUNT.tell ? 'tell' : e.t <= end ? 'act' : 'recover'
  f.t = e.t
  if (f.mode === 'act') {
    f.x = clamp(f.x + f.face * 40 * DT, f.x0 + 0.7, f.x1 - 0.7)
    threaten(S, list, (b) => hitBox(b, foeBox(S, f)), {
      id: 'hunter', dmg: 1, x: f.x, y: f.y, parry: true, kind: 'touch',
      onParry: () => {
        e.t = end
        say(S, 'hunt.parry', f.x, f.y, e.n + 1)
        if (++e.n >= e.need) {
          win(S)
          R.foes = R.foes.filter((x) => x !== f)
        }
      },
    }) // prettier-ignore
  }
  if (e.t >= end + HUNT.rest) e.t = 0
}
function feathers(S: S, list: Contact[]) {
  const { P, R } = S
  const e = R.af!.ev!
  const two = R.foes.filter((f) => f.tag === 'feather')
  if (Math.abs(P.y - (S.geo.plats.at(-1)!.y + 4)) < 13) e.t++
  const turn = Math.floor(e.t / 300) % 2
  const at = e.t % 300
  two.forEach((f, i) => {
    f.px = f.x
    f.py = f.y
    f.hp = f.max
    if (f.hurtT > 0) f.hurtT--
    const until = R.af!.feint[`down:${f.id}`] ?? 0
    if (until > R.act) {
      // Grounded and harmless.
      f.mode = 'stagger'
      f.y = Math.max(f.sy + 0.55, f.y - 12 * DT)
      return
    }
    if (until > 0) {
      delete R.af!.feint[`down:${f.id}`]
      say(S, 'feather.rise', f.x, f.y)
    }
    if (i === turn && at >= 0 && at < 162) {
      if (at === 0) {
        f.mode = 'tell'
        emit(S, 'telegraph', 'feather', f.x, f.y, 90)
      }
      if (at === 89) {
        f.lx = P.x
        f.ly = P.y
        f.sx = f.x
      }
      if (at >= 90 && f.mode !== 'recover') {
        f.mode = 'act'
        const d = Math.hypot(f.lx - f.x, f.ly - f.y)
        const v = 19 * DT
        if (d > v) {
          f.x += ((f.lx - f.x) / d) * v
          f.y += ((f.ly - f.y) / d) * v
        } else f.mode = 'recover'
        threaten(S, list, (b) => hitBox(b, foeBox(S, f)), {
          id: 'feather', dmg: 1, x: f.x, y: f.y, parry: true, kind: 'touch', onParry: () => void (f.mode = 'recover'),
        }) // prettier-ignore
      }
      if (f.mode !== 'recover') return
    }
    if (f.mode !== 'idle') f.mode = 'recover'
    f.x += (f.hx - f.x) * 3 * DT
    f.y += (f.hy + Math.sin(R.act * 0.05 + i) * 0.15 - f.y) * 3 * DT
    if (Math.hypot(f.hx - f.x, f.hy - f.y) < 0.4) f.mode = 'idle'
  })
}
export function pogoed(S: S, f: Foe) {
  const e = S.R.af!.ev
  if (f.tag !== 'feather' || !e || e.state !== 'on') return
  // The stagger of the original rules overwrites its own timers right after this, so the fall has one of its own.
  S.R.af!.feint[`down:${f.id}`] = S.R.act + 180
  say(S, 'feather.down', f.x, f.y)
  if (!push(e.ids, `f${f.seq}`) || ++e.n < e.need) return
  win(S)
  // Both have been grounded. They take off and never come back.
  for (const x of S.R.foes) if (x.tag === 'feather') say(S, 'feather.leave', x.x, x.y)
  S.R.foes = S.R.foes.filter((x) => x.tag !== 'feather')
}

/** Reads the finished tick: marked kills and noises. */
export function hear(S: S, batch: readonly GameEvent[]) {
  const { R, P } = S
  const e = R.af!.ev
  if (!e || !live(S)) return
  if (e.id === 'blood' && e.ids.length && !R.foes.some((f) => f.id === e.ids[0])) {
    credit(S, round(e.hp * R.reso * S.st.shards * S.st.q.drop))
    win(S)
  }
  if (e.id === 'silence') {
    const loud = batch.some((v) => v.kind === 'dash' || v.kind === 'strike' || v.kind === 'super' || (v.kind === 'land' && v.n > 10))
    if (!loud) return
    e.noise = 24
    const f = R.foes
      .filter((v) => asleep(S, v) && Math.hypot(v.x - P.x, v.y - P.y) <= 8 && sees(S, P.x, P.y, v.x, v.y))
      .sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y) || (a.id < b.id ? -1 : 1))[0]
    if (f && !e.loud) {
      e.ids.push(f.id)
      e.loud = true
      f.mode = 'move'
      f.seen = 0
      say(S, 'silence.alarm', f.x, f.y)
    }
  }
} // prettier-ignore

/** The caravan stands beside the lesson bell. Looking is already enough for its reward. */
export function stallAt(S: S): { x: number; fy: number } | null {
  const e = S.R.af!.ev
  if (!e || e.id !== 'caravan' || circleOf(S) !== e.circle || part(S) !== 'lesson') return null
  const b = S.geo.props.find((p) => p.kind === 'bell')
  return b ? { x: b.x + (b.x < 0 ? 4.6 : -4.6), fy: b.fy } : null
}
export function stallPrompt(S: S, dry = false): Ask | null {
  const s = stallAt(S)
  if (!s || Math.hypot(S.P.x - s.x, S.P.y - s.fy - HY) > 2) return null
  if (!dry) win(S)
  return { i: 906, kind: 'af.stall', x: s.x, y: s.fy + 0.9 }
}
/** Cheapest blessing that is not active yet, at three quarters of its price. */
export function offer(S: Pick<S, 'C' | 'R'>): { i: number; name: string; cost: number } | null {
  const list = S.C.catalog.blessings
    .map((b, i) => ({ i, name: b[0], cost: Math.ceil(b[1] * 0.75), full: b[1] }))
    .filter((b) => !S.R.blessings.includes(b.name))
    .sort((x, y) => x.full - y.full || x.i - y.i)
  return list[0] ?? null
}
export function rung(S: S, key: string) {
  const e = S.R.af!.ev
  if (!live(S, 'toll') || !e) return
  if (push(e.ids, key) && ++e.n >= e.need) win(S)
}
export { box }
