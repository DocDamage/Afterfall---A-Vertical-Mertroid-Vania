import { enterSide, leaveSide, sideId } from '../afterfall/pocket.ts'
import { SIDE } from '../afterfall/state.ts'
import { BIT } from '../input/frame.ts'
import { CIRCLES } from '../meta/profile.ts'
import type { Ask, Hooks } from '../sim/hooks.ts'
import { credit, ensureRoom, HY, type S } from '../sim/kit.ts'
import { enterRoom } from '../sim/rooms.ts'
import { geoOf } from '../world/geo.ts'
import type { GameState } from '../sim/types.ts'
import { unbound } from '../unbound/hooks.ts'
import { command } from './commands.ts'
import { kit } from './kit.ts'
import { prune } from './mobs.ts'
import { RELIC_X, shaftRef } from './rooms.ts'
import { depthOf, pose, rowNear, standOn, supports } from './rows.ts'
import {
  abyssRun, chapelOf, circleAt, circleOrd, endOf, firstRow, gateFrom, inShaft, isShaft, LAST, LEAD, MARK, newChart, newDive, on, ordAt,
  put, SHAFT, shaftRun, starts, STEP, tell,
} from './state.ts' // prettier-ignore
import { after, forget, steer, world } from './tick.ts'

const inner = unbound
/** Controls of this layer. The base keeps their presses through hit stop. */
export const KEYS = BIT.near | BIT.far | BIT.flood

export const abyss: Hooks = {
  ...inner,
  edge: inner.edge | KEYS,

  ref(seed, route, ord) {
    return route[route.length - 1] === MARK && ord < SIDE ? shaftRef(seed, route, ord) : inner.ref(seed, route, ord)
  },
  begin(G, R, o) {
    inner.begin(G, R, o)
    const k = (G.af!.ab ??= newChart())
    const x = o.af
    if (!k.on || !G.af!.ub?.on || R.mode !== 'campaign' || x?.route || x?.ch || x?.expanded || x?.visit) return
    R.route = [...R.route, MARK]
    const c = Math.floor((o.start - 1) / 5)
    const seal = o.start > 0 && x?.seal ? k.seals[c]! : -1
    R.af!.ab = newDive(seal >= 0 ? seal : o.start > 0 ? starts[c]! : 0, R.seed)
    const s = R.af!.ab.s
    if (seal >= 0) s.gate = gateFrom(seal + 1)
  },
  first: (R) => (shaftRun(R) && R.startOrd > 0 ? ordAt(R.af!.ab!.from) : undefined),
  onward(S) {
    const w = on(S)
    if (!w || S.R.ord > 46 || S.R.ord % 5 !== 0) return undefined
    const c = S.R.ord / 5
    if (c > 8) return 46
    w.a.from = starts[c]!
    return ordAt(w.a.from)
  },
  refresh(S) {
    inner.refresh(S)
    const { R, C } = S
    if (!shaftRun(R)) return
    const add = (o: number) => {
      const s = R.rooms[o]
      if (s) S.near.push({ g: geoOf(C, s.tid, s.top, s.mir, o), s })
    }
    if (R.ord === 0) add(SHAFT)
    else if (isShaft(R.ord)) {
      const c = circleOrd(R.ord)
      S.near = S.near.filter((n) => isShaft(n.s.ord) && circleOrd(n.s.ord) === c)
      if (R.ord === SHAFT) add(0)
    }
  },
  supports(S, out) {
    inner.supports(S, out)
    if (shaftRun(S.R)) supports(S, out)
  },
  ceiling(S) {
    if (!inShaft(S)) return inner.ceiling(S)
    // Nobody climbs back into a finished circle. The bridge stays open above the first row.
    if (S.R.ord !== ordAt(starts[circleOrd(S.R.ord)]!) || (S.R.ord === SHAFT && S.R.startOrd === 0)) return Infinity
    return S.geo.top + 4
  },
  foes(S, list, step, boss) {
    world(S, list)
    inner.foes(S, list, step, boss)
  },
  prompt(S, base) {
    const q = mine(S)
    if (!q) return inner.prompt(S, base)
    touch(S, q)
    return null
  },
  control: (S, I) => steer(S, I, () => inner.control(S, I)),
  mid(S, list) {
    inner.mid(S, list)
    after(S, list)
    if (chapel(S)) strike(S)
  },
  wound(S, c, dmg) {
    const n = inner.wound(S, c, dmg)
    const s = on(S)?.a.s
    if (!s?.armor || n <= 0) return n
    s.armor--
    tell(S, 'plate', S.P.x, S.P.y, s.armor)
    return 0
  },
  extraHooks: (S) => (inShaft(S) ? [...inner.extraHooks(S), ...anchors(S)] : inner.extraHooks(S)),
  transit(S) {
    const w = on(S)
    const { R, P, geo } = S
    if (!w || R.ord >= SIDE) return inner.transit(S)
    if (isShaft(R.ord)) {
      const c = circleOrd(R.ord)
      if (P.y < geo.bottom) enterRoom(S, R.ord === ordAt(endOf(c) - 1) ? 4 + 5 * c : R.ord + 1)
      else if (P.y > geo.top) {
        if (R.ord > ordAt(starts[c]!)) enterRoom(S, R.ord - 1)
        else if (R.ord === SHAFT && R.startOrd === 0) enterRoom(S, 0)
      }
      return true
    }
    if (inner.transit(S)) return true
    if (P.y >= geo.bottom) return false
    if (R.ord === 0) {
      enterRoom(S, SHAFT)
      return true
    }
    // The vault is the bottom of the old rooms. Below it the chapel opens again.
    if (R.ord < 46 && R.ord % 5 === 3) {
      comeBack(S, Math.floor(R.ord / 5))
      return true
    }
    return false
  },
  entered(S, first) {
    inner.entered(S, first)
    const w = on(S)
    if (!w) return
    const { R, C } = S
    if (R.ord === 0) ensureRoom(C, R, SHAFT)
    if (!isShaft(R.ord)) return
    const { a } = w
    const s = a.s
    const here = firstRow(R.ord)
    const c = circleAt(here)
    if (S.P.sup === S.geo.plats[0]!.key) {
      const n = ordAt(a.from) === R.ord ? a.from : here
      if (circleAt(s.gate) !== c || s.gate < n) s.gate = gateFrom(n === s.gate ? n : Math.max(n, starts[c]!))
      standOn(S, n, s.cleared.includes(n) ? -6 : undefined)
    }
    for (const o of Object.keys(R.rooms).map(Number)) if (isShaft(o) && Math.abs(o - R.ord) > 1) delete R.rooms[o]
    prune(S, a, R.ord - 1, R.ord + 1)
  },
  late(S) {
    const w = inShaft(S)
    if (w && S.R.act % 120 === 0) forget(w.a.s)
    inner.late(S)
    if (w?.a.door === -2) {
      // The coffin of a passing funeral opens like a chapel.
      w.a.door = w.a.s.on ?? rowNear(depthOf(S.P.y))
      visit(S)
    }
  },
  retry(G) {
    const w = abyssRun(G) ? G.run!.af!.ab! : null
    if (!w) return undefined
    const n = isShaft(G.run!.ord) ? w.s.gate : w.from
    const c = isShaft(G.run!.ord) ? circleOrd(G.run!.ord) : circleAt(n)
    // A broken seal is a place to begin again, like a rung bell.
    return G.af!.ab!.seals[c]! >= 0 || G.profile.tethers.includes(CIRCLES[c]!) ? 1 + 5 * c : G.run!.startOrd
  },
  command: command(inner.command),
  ended(G, how) {
    inner.ended(G, how)
    if (how === 'settle') echo(G)
  },
}

/** Lantern hooks between the rows, so the rope has something to hold in the open shaft. */
export function anchors(S: S): { id: string; x: number; y: number; n: number }[] {
  const w = inShaft(S)
  if (!w || w.a.s.back) return []
  const at = rowNear(depthOf(S.P.y))
  const out = []
  for (let n = Math.max(0, at - 3); n <= Math.min(LAST - 1, at + 3); n++) {
    const r = kit.Descent.rowAt(n)
    if ((n - starts[r.i]!) % 6 !== 4 || r.kind === 'trial' || r.w > 24) continue
    out.push({ id: `ab:h${n}`, x: r.x > 0 ? -8.5 : 8.5, y: 2.7 - r.y, n })
  }
  return out
}

export const chapel = (S: S) => sideId(S).startsWith('ab.chapel.')
const REACH = 1.9
/** The one thing of this layer that answers an interaction here. */
export function mine(S: S): Ask | null {
  const w = on(S)
  const { R, P } = S
  if (!w || P.sup === null || R.ask) return null
  const { a } = w
  const ask = (i: number, kind: string, x: number, fy: number, p?: string | number): Ask | null =>
    Math.hypot(P.x - x, P.y - fy - HY) < REACH ? { i, kind, x, y: fy + 0.9, ...(p === undefined ? {} : { p }) } : null
  if (chapel(S)) {
    const y = S.geo.plats[0]!.y
    return ask(990, 'ab.out', -11, y) ?? (a.s.found.includes(a.door) ? null : ask(991, 'ab.relic', RELIC_X, y))
  }
  if (isShaft(R.ord)) {
    const n = a.s.on
    if (n === null || a.s.back || a.s.crossing || kit.Descent.rowAt(n).kind !== 'chapel') return null
    const r = pose(a.s, n)
    const c = circleAt(n)
    return { i: 992, kind: n === chapelOf(c) ? 'ab.halls' : 'ab.door', x: r.x, y: 0.9 - r.y, p: n }
  }
  // The door back stands on the first shelf of the old rooms.
  if (R.ord > 0 && R.ord < 46 && R.ord % 5 === 1) {
    const p = S.geo.props.find((q) => q.kind === 'entry')
    return p ? ask(993, 'ab.back', p.x, p.fy) : null
  }
  return null
}
function touch(S: S, q: Ask) {
  const w = on(S)!
  const { a } = w
  if (q.kind === 'ab.out') {
    const n = a.door
    leaveSide(S)
    // The shelves of the shaft are worked out around the courier, who stood far away until now.
    if (inShaft(S) && n >= 0) standOn(S, n, S.P.x)
    a.door = -1
  } else if (q.kind === 'ab.relic') claim(S)
  else if (q.kind === 'ab.back') comeBack(S, Math.floor(S.R.ord / 5))
  else {
    a.door = Number(q.p)
    if (q.kind === 'ab.door') visit(S)
    else {
      const c = circleAt(a.door)
      tell(S, `halls:${c}`)
      enterRoom(S, 1 + 5 * c, true)
    }
  }
}
function visit(S: S) {
  const { a } = on(S)!
  if (!enterSide(S, `ab.chapel.${circleAt(a.door)}`)) a.door = -1
  else tell(S, `chapel:${a.door}`)
}
function claim(S: S) {
  const { a, k } = on(S)!
  if (a.s.found.includes(a.door)) return
  a.s.found.push(a.door)
  credit(S, 45, RELIC_X, S.geo.plats[0]!.y + 1.5)
  S.R.hp = Math.min(S.st.maxHp, S.R.hp + 2)
  a.s.armor = Math.min(7, (a.s.armor ?? 0) + 1)
  tell(S, `found:${a.door}`, RELIC_X, S.geo.plats[0]!.y + 1.5, put(k.chapels, a.door) ? 1 : 0)
}
function strike(S: S) {
  const { P } = S
  const k = P.atk
  if (!k || Math.abs(P.x - RELIC_X) > 2.4) return
  const m = S.C.moves[k.key]!
  if (k.t >= m.windup && k.t < m.windup + m.active) claim(S)
}
/** Out of the old rooms, back to the ledge in front of their chapel. */
function comeBack(S: S, c: number) {
  const { a } = on(S)!
  const { R } = S
  for (const o of [1, 2, 3]) R.foes = R.foes.filter((f) => f.ord !== o + 5 * c)
  a.from = chapelOf(c)
  a.door = -1
  enterRoom(S, ordAt(a.from), true)
  tell(S, 'back')
}

/** An Echo lies on a shelf that exists: the last one the courier stood on, or the ledge in front of the arena. */
function echo(G: GameState) {
  const R = G.run!
  const e = G.profile.echo
  if (!abyssRun(G) || !e || e.runId !== R.id) return
  const s = R.af!.ab!.s
  const door = R.ord >= SIDE ? R.af!.stack[0]?.ord : R.ord
  let n: number
  if (door !== undefined && isShaft(door)) n = Math.max(0, Math.min(LAST - 1, s.on ?? Math.floor(s.y / STEP)))
  else if (R.ord % 5 === 4 && R.ord < 46) n = endOf(Math.floor(R.ord / 5)) - 1
  else if (R.ord === 46) n = LAST - 1
  else return
  const r = kit.Descent.rowAt(n)
  const ord = ordAt(n)
  Object.assign(e, {
    ord,
    tid: `${CIRCLES[r.i]!}.${MARK}`,
    mir: false,
    x: r.x,
    y: STEP * firstRow(ord) - r.y - LEAD,
    g: 1,
  })
}
