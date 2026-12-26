import type { RoomState } from './types.ts'
import {
  archPhase, body, box, clamp, credit, DT, emit, ensureRoom, hitBox, HX, HY, isGate, refresh, sign, type Near, type S,
} from './kit.ts' // prettier-ignore
import { threaten, type Contact } from './combat.ts'
import { place } from './player.ts'
import { newBoss, sweepArena } from './boss.ts'
import { spawnFoe } from './foes.ts'
import { depthOf, raiseShade } from './shade.ts'
import { makeOffer, makeReaperOffer } from './draft.ts'
import { floorOf, LOOP_HEIGHT, loopOf, REAPER_ORD, slotOf } from '../world/route.ts'

export const BILE = 360
export const FLAME = 360
export const GUST = 486
export const bilePhase = (t: number) => (t % BILE < 156 ? 'rest' : t % BILE < 240 ? 'warn' : 'live')
export const flamePhase = (t: number) => (t % FLAME < 174 ? 'rest' : t % FLAME < 264 ? 'warn' : 'live')
export const windPhase = (t: number) => (t % GUST < 216 ? 'rest' : t % GUST < 294 ? 'warn' : 'live')
export const replayPhase = (t: number) => (['rec', 'warn', 'live', 'rest'] as const)[Math.floor((t % 480) / 120)]!

export function replayAt(s: RoomState, t: number): [number, number] | null {
  const n = s.rec.length / 2
  if (n < 2) return null
  const f = clamp(((t % 480) - 240) / 4, 0, n - 1)
  const i = Math.floor(f)
  const j = Math.min(n - 1, i + 1)
  const a = f - i
  return [s.rec[i * 2]! * (1 - a) + s.rec[j * 2]! * a, s.rec[i * 2 + 1]! * (1 - a) + s.rec[j * 2 + 1]! * a]
}

/** Advances room clocks, moving supports and hazards. */
export function stepRooms(S: S, out: Contact[]) {
  const { R, P } = S
  let dirty = false
  for (const n of S.near) {
    const { g, s } = n
    if (!s.visited && s.ord !== R.ord) continue
    s.t++
    for (const p of g.plats) {
      if (p.mat !== 'crumble') continue
      const v = s.plat[p.i]!
      const on = P.sup === p.key && P.x + HX > p.x0 && P.x - HX < p.x1
      if (v === 0 && on) {
        s.plat[p.i] = 1
        emit(S, 'crumble', 'shake', (p.x0 + p.x1) / 2, p.y)
      } else if (v > 0) {
        if (v >= 54) {
          s.plat[p.i] = -336
          dirty = true
          emit(S, 'crumble', 'fall', (p.x0 + p.x1) / 2, p.y, p.x1 - p.x0)
        } else s.plat[p.i] = v + 1
      } else if (v < -1) s.plat[p.i] = v + 1
      else if (v === -1) {
        const b = body(P)
        if (!hitBox(b, { x0: p.x0, x1: p.x1, y0: p.y - 0.6, y1: p.y + 0.02 })) {
          s.plat[p.i] = 0
          dirty = true
        }
      }
    }
    for (const q of g.props) {
      if (s.propT[q.i]! > 0) s.propT[q.i]!--
      if (q.kind === 'arch') dirty = arch(S, n, q.i, q.x, q.y, Number(q.p ?? 5)) || dirty
      else if (q.kind === 'observer') observe(S, s, q.i, q.x)
    }
    hazards(S, n, out)
  }
  for (const p of R.posts) {
    if (p.t > 0) p.t--
  }
  R.decoys = R.decoys.filter((d) => --d.t > 0)
  if (dirty) refresh(S)
}

function arch(S: S, { s }: Near, i: number, x: number, y: number, w: number): boolean {
  const { P, R } = S
  const phase = archPhase(s, i)
  const want = R.boss?.mass ? true : phase.state === 'solid'
  const was = s.prop[i] === 1
  if (want && !was) {
    const b = body(P)
    // The support appears only when nothing overlaps its slab.
    if (hitBox(b, box(x, y - 0.3, w, 0.62))) return false
    s.prop[i] = 1
    emit(S, 'hazard', 'arch', x, y)
    return true
  }
  if (!want && was) {
    s.prop[i] = 0
    return true
  }
  return false
}
/** Observer lanterns fade inside the gaze band and return outside it. prop 0 is solid, propT counts the change. */
function observe(S: S, s: RoomState, i: number, x: number) {
  const seen = Math.abs(S.P.x - x) < 2
  const solid = s.prop[i] === 0
  if (seen === solid) {
    if (s.propT[i] === 0) s.propT[i] = seen ? 25 : 13
    else if (s.propT[i] === 1) {
      s.prop[i] = seen ? 1 : 0
      s.propT[i] = 0
      emit(S, 'hazard', seen ? 'observed' : 'unobserved', x, S.P.y)
    }
  } else s.propT[i] = 0
}

function hazards(S: S, { g, s }: Near, out: Contact[]) {
  const { R, P } = S
  for (const h of g.hazards) {
    const t = s.t
    if (h.kind === 'bile') {
      const k = t % BILE
      if (k === 156) emit(S, 'telegraph', 'bile', h.x, h.y, 84)
      if (k >= 240)
        threaten(
          S,
          out,
          (b) => hitBox(b, { x0: h.x - h.w / 2, x1: h.x + h.w / 2, y0: h.y, y1: h.y + 0.6 }),
          world(h.x, h.y),
        )
    } else if (h.kind === 'flame') {
      const k = t % FLAME
      if (k === 174) emit(S, 'telegraph', 'flame', h.x, h.y, 90)
      if (k >= 264) threaten(S, out, (b) => hitBox(b, box(h.x, h.y, h.w, h.h)), world(h.x, h.y))
    } else if (h.kind === 'wind') {
      if (t % GUST === 216) emit(S, 'hazard', 'gust', h.x, h.y, h.dir)
    } else if (h.kind === 'replay') {
      const k = t % 480
      if (s.ord !== R.ord) continue
      if (k === 0) s.rec = []
      if (k < 120 && k % 4 === 0) s.rec.push(r3(P.x), r3(P.y))
      if (k === 120) emit(S, 'telegraph', 'replay', P.x, P.y, 120)
      if (k >= 240 && k < 360) {
        const at = replayAt(s, t)
        const harmless = (g.room.id === 'echo.0' && t < 480) || !at || Math.abs(at[0]) <= 1.25
        if (at && !harmless) threaten(S, out, (b) => hitBox(b, box(at[0], at[1], 1.06, 1.06)), world(at[0], at[1]))
      }
    }
  }
}
const r3 = (x: number) => Math.round(x * 1000) / 1000 + 0
const world = (x: number, y: number): Contact => ({ id: 'world', dmg: 1, x, y, parry: false, kind: 'world' })

/** Trial gates: lock, marked arrivals and release. */
export function trials(S: S) {
  const { R, P, geo, room } = S
  if (geo.room.role !== 'combat' || room.lock === 2) return
  const gate = geo.gate
  if (!gate) return
  if (room.lock === 0) {
    if (P.y > gate.y + 10) return
    room.lock = 1
    room.lockT = 0
    R.foes = R.foes.filter((f) => f.ord !== room.ord)
    R.shots = []
    geo.spawns.forEach((e) => {
      if (e.tag !== 'required') room.spawn[e.i] = 2
    })
    if (!S.G.profile.solved.includes('trial')) {
      R.first = true
      S.G.profile.solved.push('trial')
    } else R.first = false
    emit(S, 'lock', geo.room.id, 0, gate.y)
  }
  const wave = geo.spawns.filter((e) => e.tag === 'required')
  const starts = [0, R.first ? 120 : 60]
  wave.forEach((e, k) => {
    const at = starts[k] ?? starts[1]! + 60 * (k - 1)
    if (room.lockT === at) {
      const near = Math.abs(P.x - e.x) < 3 && Math.abs(P.y - e.y) < 6
      room.spawnX[e.i] = near ? (Math.abs(-e.x - P.x) < 3 ? -sign(P.x) * 10 : -e.x) : e.x
      emit(S, 'telegraph', 'spawn', room.spawnX[e.i]!, e.y, 60)
    }
    if (room.lockT === at + 60 && room.spawn[e.i] === 0) {
      room.spawn[e.i] = 1
      const kind = S.C.x?.squad(S, e.kind, e.i) ?? e.kind
      spawnFoe(S, { kind, x: room.spawnX[e.i]!, sy: e.y, ord: room.ord, tag: 'required', seq: e.i })
    }
  })
  room.lockT++
  if (wave.every((e) => room.spawn[e.i] === 2)) {
    room.lock = 2
    emit(S, 'gate', 'open', 0, gate.y)
    refresh(S)
  }
}

export function populate(S: S, ord: number) {
  const { C, R } = S
  const s = ensureRoom(C, R, ord)
  if (!s) return
  refresh(S)
  const g = S.near.find((n) => n.s.ord === ord)?.g
  if (!g || g.room.role === 'boss') return
  for (const e of g.spawns)
    if (e.tag !== 'required' && s.spawn[e.i] === 0) {
      s.spawn[e.i] = 1
      spawnFoe(S, { kind: e.kind, x: e.x, sy: e.y, ord, tag: e.tag, seq: e.i })
    }
}

export const isDraft = (S: S) => S.R.mode === 'quantum' && S.R.ord !== REAPER_ORD && slotOf(S.R.ord) === 5

/** Scripted placement resting on an authored support. */
function stand(S: S, x: number, fy: number) {
  const { P, geo } = S
  place(P, x, fy + geo.g * HY, geo.g)
  const on = geo.plats.find((p) => p.y === fy && x > p.x0 && x < p.x1)
  P.sup = on?.key ?? null
  P.mat = on?.mat ?? 'stone'
  P.air = S.st.dashes
}

/** Commits a room change. Scripted roles choose their own entry point. */
export function enterRoom(S: S, ord: number, scripted = false) {
  const { C, R, P, G } = S
  const from = R.ord
  R.ord = ord
  const s = ensureRoom(C, R, ord)
  if (!s) {
    R.ord = from
    return
  }
  const first = !s.visited
  s.visited = true
  refresh(S)
  const role = S.geo.room.role
  const down = ord > from || scripted
  if (down && first) shiftOrigin(S)
  if (role === 'boss' && first && C.x?.arena(S)) {
    // The expansion placed its own guardian.
  } else if (role === 'boss' && first) {
    sweepArena(S)
    R.foes = []
    R.waves = []
    const at = S.geo.props.find((p) => p.kind === 'entry')!
    stand(S, at.x, at.fy)
    const spawn = S.geo.spawns.find((e) => e.kind === 'boss')!
    const id = S.geo.room.world
    R.boss = newBoss(S, id, spawn.x, spawn.y, ord)
    P.face = 1
    R.hold = 12
    R.cam = R.pcam = S.geo.top - 10
    emit(S, 'intro', id, spawn.x, spawn.y, 0)
  } else if (role === 'sanctuary') {
    if (R.boss) R.boss = null
    R.shots = []
    R.posts = []
    if (down) {
      const back = R.reaperGate && from === REAPER_ORD
      stand(S, back ? R.reaperGate!.x + 1.5 : -8, S.geo.plats[0]!.y)
      R.hold = 12
    }
    if (first) {
      R.hp = Math.max(R.hp, S.st.maxHp)
      if (R.blessings.includes('Aegis Ward')) R.aegis = 2
      emit(S, 'notice', 'sanctuary')
      if (isDraft(S)) {
        R.offer = makeOffer(G, loopOf(ord) + 1)
        R.offerFor = `loop:${loopOf(ord) + 1}`
        R.ask = 'draft'
        if (!R.reaper) R.reaper = 'ready'
      }
    }
  } else {
    if (R.boss && R.boss.ord !== ord) R.boss = null
    if (S.geo.g !== P.g || (first && S.geo.g < 0) || scripted) {
      const at = S.geo.props.find((p) => p.kind === 'entry' || p.kind === 'start') ?? S.geo.props[0]!
      stand(S, at.x, at.fy)
      R.hold = 12
    }
  }
  if (down) for (const o of [ord, ord + 1]) if (ord !== REAPER_ORD) populate(S, o)
  // Endless play keeps two rooms plus the current one.
  if (R.mode === 'quantum' && ord < REAPER_ORD) {
    for (const k of Object.keys(R.rooms)) {
      const o = Number(k)
      if (o < ord - 1 || (o > ord + 1 && o !== REAPER_ORD)) delete R.rooms[k]
    }
    R.foes = R.foes.filter((f) => f.ord >= ord - 1)
    const f = floorOf(ord)
    if (f >= 0) G.profile.bestFloor = Math.max(G.profile.bestFloor, f + 1)
  }
  if (first) raiseShade(S)
  C.x?.entered(S, first)
  refresh(S)
  emit(S, 'room', S.geo.room.id, 0, S.geo.top, first ? 1 : 0)
}

/** Re-centres world coordinates near zero while absolute depth stays separate. */
export function shiftOrigin(S: S, force = false) {
  const { R, P, C } = S
  if (R.mode !== 'quantum' || R.ord >= REAPER_ORD) return
  const floors = 64 * (LOOP_HEIGHT / 5)
  if (!force && S.geo.top > -floors) return
  const d = -S.geo.top
  R.base += d
  for (const k of Object.keys(R.rooms)) if (Number(k) !== REAPER_ORD) R.rooms[k]!.top += d
  for (const k of Object.keys(R.rooms)) {
    const s = R.rooms[k]!
    if (Number(k) !== REAPER_ORD) for (let i = 1; i < s.rec.length; i += 2) s.rec[i]! += d
  }
  P.y += d
  P.py += d
  if (P.hook) P.hook.y += d
  if (P.ledge) P.ledge.y += d
  R.cam += d
  R.pcam += d
  for (const f of R.foes) {
    f.y += d
    f.py += d
    f.sy += d
    f.hy += d
    f.ly += d
    if (f.mode === 'recover') f.lx += d
  }
  for (const q of R.shots) {
    q.y += d
    q.py += d
    q.y2 += d
    if (q.move.k === 'arc') {
      q.move.y0 += d
      q.move.y1 += d
    } else if (q.move.k === 'path') q.move.pts = q.move.pts.map((v, i) => (i % 2 ? v + d : v))
  }
  for (const p of R.posts) p.y += d
  for (const p of R.decoys) p.y += d
  for (const w of R.waves) w.y += d
  for (let i = 1; i < R.hist.length; i += 2) R.hist[i]! += d
  if (R.shade) R.shade.y += d
  if (R.reaperGate) R.reaperGate.y += d
  if (R.boss) {
    const b = R.boss
    for (const k of ['y', 'py', 'by', 'ly', 'sy'] as const) b[k] += d
    for (const f of b.flies) f.y += d
  }
  void C
  refresh(S)
}

/** Lozenges, caches, memories and room exits. */
export function collect(S: S) {
  const { R, P, G, st } = S
  for (const { g, s } of S.near) {
    g.loz.forEach(([x, y], i) => {
      if (s.loz & (1 << i)) return
      if (Math.hypot(P.x - x, P.y - y) > st.pickup) return
      s.loz |= 1 << i
      credit(S, 5, x, y)
    })
  }
  const s = S.room
  const vault = S.geo.props.find((p) => p.kind === 'crack')
  for (const q of S.geo.props) {
    if (q.kind !== 'cache' && q.kind !== 'memory') continue
    if (s.prop[q.i] !== 0 || Math.hypot(P.x - q.x, P.y - q.y) > Math.max(0.9, q.kind === 'cache' ? st.pickup : 0))
      continue
    if (!unlocked(S, q, vault)) continue
    s.prop[q.i] = 1
    if (q.kind === 'cache') {
      credit(S, vault && q.p === undefined ? 55 : 35, q.x, q.y)
      emit(S, 'break', 'cache', q.x, q.y)
      if (typeof q.p === 'string' && !G.profile.solved.includes(S.geo.room.id)) G.profile.solved.push(S.geo.room.id)
    } else {
      const w = S.C.x?.donor(S, S.geo.room.world) ?? S.geo.room.world
      if (!G.profile.memories.includes(w)) G.profile.memories.push(w)
      emit(S, 'journal', w, q.x, q.y)
    }
  }
  void R
}
export function unlocked(
  S: S,
  q: { kind: string; p?: string | number; fy: number },
  crack = S.geo.props.find((p) => p.kind === 'crack'),
): boolean {
  if (typeof q.p === 'string') {
    const k = S.geo.props.find((p) => p.kind === q.p)
    return !!k && S.room.prop[k.i]! > 0
  }
  return !crack || crack.fy !== q.fy || S.room.prop[crack.i]! >= 2
}

export const INTERACT = new Set(['bell', 'broker', 'forge', 'exit', 'altar', 'reaperGate', 'shrine', 'inverter'])
/** The single prompt offered to the courier, nearest then lowest index. */
export function prompt(S: S): { i: number; kind: string; x: number; y: number; p?: string | number } | null {
  const { P, R } = S
  if (R.boss && R.boss.mode !== 'dead' && S.geo.room.role === 'boss') return null
  if (S.room.lock === 1) return null
  let best = null as ReturnType<typeof prompt>
  let bd = 2.2 + 1e-9
  for (const q of S.geo.props) {
    if (R.af?.ab?.sin?.road?.spine && ['bell', 'broker', 'forge', 'altar'].includes(q.kind)) continue
    if (!INTERACT.has(q.kind) || q.kind === 'inverter') continue
    if (q.kind === 'shrine' && S.room.prop[q.i]! < 2) continue
    if ((q.kind === 'shrine' || q.kind === 'reaperGate') && R.reaper && R.reaper !== 'ready') continue
    const d = Math.hypot(P.x - q.x, P.y - q.y)
    if (d < bd) {
      bd = d
      best = {
        i: q.i,
        kind: q.kind === 'shrine' ? 'reaperGate' : q.kind,
        x: q.x,
        y: q.y,
        ...(q.p === undefined ? {} : { p: q.p }),
      }
    }
  }
  return best
}

export function transitions(S: S) {
  const { R, P } = S
  if (S.C.x?.transit(S)) return
  const b = R.boss
  if (b && b.mode === 'dead' && b.t >= 150 && !R.over && !R.ask) {
    if (b.id === 'reaper') {
      R.offer = makeReaperOffer(S.G)
      R.offerFor = 'reaper'
      R.ask = 'reaper'
      return
    }
    if (R.mode === 'quantum') {
      R.loops++
      if (R.loops % 10 === 0) S.G.profile.threads++
      enterRoom(S, R.ord + 1, true)
      return
    }
  }
  if (P.y < S.geo.bottom && !(R.boss && R.boss.ord === R.ord && R.boss.mode !== 'dead')) {
    const gate = S.geo.gate
    if (gate && S.room.lock !== 2 && S.geo.room.role === 'combat') return
    if (S.geo.room.role === 'sanctuary') return
    enterRoom(S, R.ord + 1)
  } else if (P.y > S.geo.top && R.ord > R.startOrd) enterRoom(S, R.ord - 1)
  void isGate
}

/** Rest-room exit: closes the way back and starts the next route at its entry. */
export function leaveRest(S: S) {
  const { R } = S
  enterRoom(S, S.C.x?.onward?.(S) ?? R.ord + 1, true)
}

export function camera(S: S) {
  const { R, P, geo } = S
  R.pcam = R.cam
  let to: number
  const own = S.C.x?.camera(S)
  if (own !== undefined) {
    R.cam = own
    return
  }
  if (geo.room.role === 'boss') to = geo.top - 10
  else if (geo.room.role === 'sanctuary') to = geo.top - 8
  else {
    to = P.y - clamp(-P.vy * 0.14, -1.5, 4)
    const g = R.af?.ab?.sin
    if (g && geo.room.role === 'shaft') to = P.y - clamp(Math.max(g.peek / 7, -P.vy * 0.165), -1.5, 6)
    const top = R.ord === R.startOrd || R.mode === 'quantum' ? geo.top + 1.5 : Infinity
    to = Math.min(to, top - 9 + 4)
  }
  if (Math.abs(to - R.cam) > 60) R.cam = R.pcam = to
  else R.cam += (to - R.cam) * (1 - Math.exp(-12 * DT))
  if (geo.room.role !== 'boss' && geo.room.role !== 'sanctuary') R.cam = clamp(R.cam, P.y - 6, P.y + 6)
}

export function depth(S: S) {
  const { R, P, G } = S
  if (S.geo.room.role === 'boss' && R.ord === REAPER_ORD) return
  R.low = Math.min(R.low, P.y - R.base)
  G.profile.bestDepth = Math.max(G.profile.bestDepth, depthOf(R))
}
