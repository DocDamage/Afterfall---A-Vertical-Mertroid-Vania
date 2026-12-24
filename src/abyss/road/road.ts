import type { Contact } from '../../sim/combat.ts'
import { credit, emit, HX, HY, refresh, type S, type Sup } from '../../sim/kit.ts'
import { enterSide, leaveSide, nextSide } from '../../afterfall/pocket.ts'
import { newBoss } from '../../sim/boss.ts'
import { kit } from '../kit.ts'
import { depthOf, rowNear } from '../rows.ts'
import { SIDE } from '../../afterfall/state.ts'
import { circleOrd, isShaft, LAST, MARK, put, starts, STEP, tell } from '../state.ts'
import { unseal } from '../tick.ts'
import {
  all, baseOf, fresh, HOLE, pieceKey, pieceOf, placeOf, pullOf, reward, solid, stageTick, supportsOf, switchAt, trail,
} from './engine.ts' // prettier-ignore
import { stages } from './stages.ts'
import { annexes, ROOM } from './annex.ts'
import { NAMES } from './plan.ts'
import { diaryOf, liveOf, newDiary, partOf, roadOf, type Road } from './state.ts'
import type { Live, Stage } from './types.ts'

const byId = new Map([...stages, ...annexes].map((s) => [s.id, s]))
const byRow = new Map<number, Stage>()
for (const s of stages) for (let n = s.first; n <= s.last; n++) byRow.set(n, s)
export const stageOf = (id: string) => byId.get(id)
/** Stage that takes a row of the shaft on the new route. */
export const stageAtRow = (n: number) => byRow.get(n)
export const onRoad = (R: S['R']) => !!R.af?.ab?.sin?.road

/** Stage around the feet of the courier. It begins half a row above its porch and ends with its floor. */
export function stageHere(S: Pick<S, 'R' | 'P'>): Stage | null {
  const { R, P } = S
  if (!onRoad(R)) return null
  if (R.ord >= SIDE) return R.af!.side.startsWith(ROOM) ? (byId.get(R.af!.side.slice(ROOM.length)) ?? null) : null
  if (!isShaft(R.ord) || R.af!.ab!.sin!.titan) return null
  const d = depthOf(P.y)
  const s = byRow.get(rowNear(d))
  if (!s || d < s.first * STEP - STEP / 2 || d > s.last * STEP + 0.6) return null
  return s
}
/** The next closed floor at or below a row: an unsolved stage or a seal. */
export function barrier(r: Road, n: number): number {
  for (; n < LAST; n++) {
    const s = byRow.get(n)
    if (s && !r.solved.includes(s.id)) return n
    if (s) n = s.last
  }
  return LAST
}
/** Next seal at or below a row that this descent has not opened yet. */
export function gateOn(S: Pick<S, 'R'>, n: number): number {
  const a = S.R.af!.ab!
  while (n < LAST && (kit.Descent.rowAt(n).kind !== 'trial' || a.s.cleared.includes(n))) n++
  return n
}

const rest = new Map<string, Live>()
/** Look of a stage that nobody plays: at rest, or open once it was solved. */
function still(st: Stage, solved: boolean): Live {
  const key = `${st.id}${solved ? '+' : ''}`
  let L = rest.get(key)
  if (!L) rest.set(key, (L = { ...fresh(st), done: solved }))
  return L
}
export function lifeOf(S: Pick<S, 'R'>, st: Stage): Live {
  const r = S.R.af!.ab!.sin!.road!
  return r.live?.id === st.id ? r.live : still(st, r.solved.includes(st.id))
}
/** Stages on the screen. */
export function near(S: S, reach = 6): Stage[] {
  if (!isShaft(S.R.ord)) {
    const st = stageHere(S)
    return st ? [st] : []
  }
  const at = rowNear(depthOf(S.P.y))
  const out: Stage[] = []
  for (let n = at - reach; n <= at + reach; n++) {
    const s = byRow.get(n)
    if (s && !out.includes(s)) out.push(s)
  }
  return out
}
/** Takes the rows of the stages out of the shaft and puts their own shelves there. */
export function roadSupports(S: S, out: Sup[]) {
  if (S.R.ord >= SIDE) {
    const st = stageHere(S)
    if (!st) return
    out.length = 0
    return supportsOf(st, lifeOf(S, st), out, baseOf(st), S.R.ord)
  }
  for (let i = out.length - 1; i >= 0; i--) {
    const k = out[i]!.key
    if (k.startsWith('ab:') && byRow.has(Number(k.slice(3)))) out.splice(i, 1)
  }
  const chute = S.R.af!.ab!.s.chute ?? 0
  for (const st of near(S, 8)) {
    if (chute > st.last) continue
    supportsOf(st, lifeOf(S, st), out)
  }
}

/** One tick inside a stage. Returns false when the shaft itself should run. */
export function roadTick(S: S, list: Contact[]): boolean {
  const w = roadOf(S)
  const st = stageHere(S)
  if (!w) return false
  const { R, P } = S
  const a = R.af!.ab!
  // A broken shelf of the shaft lets the courier fall past others, but never past a closed stage.
  if (a.s.chute && isShaft(R.ord)) a.s.chute = Math.min(a.s.chute, barrier(w.r, rowNear(depthOf(P.y))))
  if (!st) return false
  if (a.s.back || a.s.crossing || a.s.ride) return false
  const { r } = w
  if (r.live?.id !== st.id) {
    r.live = { ...structuredClone(fresh(st)), done: r.solved.includes(st.id) }
    st.channels.forEach((c, i) => {
      if (c.k === 'fact') r.live!.v[i] = fact(S, c.id)
    })
    if (!r.live.done) {
      tell(S, `road.enter:${st.id}`)
      R.foes = R.foes.filter((f) => f.tag !== 'flock')
      attempt(S, st)
    }
  }
  const L = r.live
  const s = a.s
  if (isShaft(R.ord)) {
    s.tick++
    s.on = null
    s.x = P.x
    s.y = depthOf(P.y)
    s.vx = P.vx
    s.face = P.face
    s.crossing = null
    if (s.chute && s.y >= s.chute * STEP - 0.2) s.chute = 0
  }
  a.drag = 1
  a.wet = ''
  stageTick(S, list, st, L)
  save(S, st, L)
  if (!L.done && all(L, st.win.all) && within(S, st)) solve(S, st, L)
  return true
}
function within(S: S, st: Stage) {
  const z = st.win.in
  if (!z) return true
  const y = S.P.y - baseOf(st)
  return S.P.x >= z.x0 && S.P.x <= z.x1 && y >= z.y0 && y <= z.y1
}
function save(S: S, st: Stage, L: Live) {
  const i = pieceOf(S.P.sup)
  if (i < 0 || i === L.cp || !st.pieces[i]!.cp || L.back) {
    if (i >= 0 && i === L.cp && !S.R.check && !L.done) S.R.check = 'due'
    return
  }
  L.cp = i
  S.R.check = 'due'
  if (L.t > 60) tell(S, 'road.save')
}
export function solve(S: S, st: Stage, L: Live) {
  const { R } = S
  const atlas = roadOf(S)!.k
  const a = R.af!.ab!
  const r = a.sin!.road!
  L.done = true
  put(r.solved, st.id, 160)
  const at = attempt(S, st)
  if (at) at.done = true
  if (st.kind === 'trial') {
    const best = atlas.trials[st.id.slice(6)]
    if (!best || L.t < best) atlas.trials[st.id.slice(6)] = L.t
    emit(S, 'gate', 'open', 0, baseOf(st))
    tell(S, `road.time:${st.id}`, S.P.x, S.P.y, L.t)
    R.check = 'due'
    return
  }
  if (st.kind === 'hidden' && put(atlas.hidden, NAMES.indexOf(st.id.slice(7) as (typeof NAMES)[number])))
    tell(S, `road.hidden:${st.id}`)
  if (st.kind === 'home') return finish(S)
  if (st.by === undefined && st.seal && a.s.gate === st.last) unseal(S, a, S.G.af!.ab!)
  else {
    R.hp = Math.min(S.st.maxHp, R.hp + 1)
    credit(S, 20, 0, baseOf(st) + 1)
    emit(S, 'gate', 'open', 0, baseOf(st))
  }
  R.foes = R.foes.filter((f) => f.tag !== 'road' || Math.abs(f.y - S.P.y) < 12)
  tell(S, `road.solved:${st.id}`)
  R.check = 'due'
}

/** After the courier moved: rock, loot and the closed floor. */
export function roadMid(S: S): boolean {
  const st = stageHere(S)
  const w = roadOf(S)
  if (!st || !w || w.r.live?.id !== st.id) return false
  const L = w.r.live
  const { P, R } = S
  solid(S, st, L)
  const by = baseOf(st)
  // The shaft is narrower than a cavern. Nobody leaves one through the rock above it.
  if (st.by === undefined && Math.abs(P.x) > 14 - HX && P.y + HY > by + st.top + 2.4) {
    P.y = by + st.top + 2.4 - HY
    P.vy = Math.min(0, P.vy)
  }
  const g = pullOf(st)
  const floor = by + st.pieces[0]!.y
  if (!L.done && P.g === g && g * (P.y - floor) < HY - 0.05) {
    P.y = floor + g * HY
    P.vy = 0
    P.sup = pieceKey(0)
    P.mat = 'gate'
    P.drop = null
  } else if (st.by === undefined && L.done && P.y - HY < by - 0.05 && Math.abs(P.x) > HOLE + 9)
    P.x = Math.sign(P.x) * 13
  for (const e of S.ev)
    if (e.kind === 'af' && e.id.startsWith('abyss.road.')) {
      const what = e.id.slice(11).split(':')
      if (what[0] === 'loot' && what[1] !== 'sack') take(S, st, what[1]!, e.n, e.x, e.y)
      const at = attempt(S, st)
      if (!at) continue
      if (what[0] === 'hit') at.blows++
      if (what[0] === 'back') {
        at.back++
        const d = diaryOf(S.G)
        if (d) d.parts[partOf(S.G)]!.back++
      }
    }
  st.signs.forEach((q, i) => {
    if (Math.hypot(P.x - q.x, P.y - by - q.y) < 3) {
      const at = attempt(S, st)
      if (at) put(at.signs, i, 12)
    }
  })
  trail(S)
  if (R.over) L.back = false
  return true
}
/** Loot pays once in a save, or it would be earned again after every retry. */
function take(S: S, st: Stage, k: string, i: number, x: number, y: number) {
  const { k: atlas } = roadOf(S)!
  const id = `${st.id}.${i}`
  if (!put(atlas.loot, id, 400)) return
  if (k === 'lift') put(atlas.stops, 10 + st.c, 40)
  if (k === 'relic' || k === 'page' || k === 'lift') tell(S, `road.${k}:${st.id}`, x, y, i)
  reward(S, k, st.loot[i]!.n, x, y)
}

export function attempt(S: S, st: Stage) {
  const d = diaryOf(S.G)
  if (!d) return null
  return (d.stages[st.id] ??= { t: 0, back: 0, blows: 0, done: false, signs: [] })
}

/** Hooks of the present stage for the rope, and bells that throw a plunging courier up again. */
export function roadHooks(S: S): { id: string; x: number; y: number }[] | null {
  const st = stageHere(S)
  if (!st) return null
  const L = lifeOf(S, st)
  const by = baseOf(st)
  return st.hooks.flatMap((q, i) => {
    if (!all(L, q.when)) return []
    const p = placeOf(st, L, q)
    return [{ id: `rd:h${i}`, x: p.x, y: by + p.y }]
  })
}
export function roadSprings(S: S): { x: number; y: number; use: () => void }[] {
  const st = stageHere(S)
  if (!st) return []
  const L = lifeOf(S, st)
  return st.switches.flatMap((q, i) =>
    q.look === 'bell' && all(L, q.when) ? [{ ...switchAt(st, L, i), use: () => {} }] : [],
  )
}

/** Truths of a descent that a stage may ask for. */
export function fact(S: Pick<S, 'G' | 'R'>, id: string): number {
  const m = S.G.af!.ab!.memory!
  const k = S.G.af!.ab!.atlas!
  const many = (n: number) => (m.projects ?? []).filter((p) => p % 3 === n).length
  switch (id) {
    case 'mason':
      return +(many(0) > 0)
    case 'bell':
      return +(many(1) > 0)
    case 'baker':
      return +(many(2) > 0)
    case 'ally':
      return +(m.allegiance > 0)
    case 'rival':
      return +(m.allegiance < 0)
    case 'alone':
      return +(m.allegiance === 0)
    case 'duel':
      return +m.duel
    default:
      // A decision in the story of a pilgrim: 1 for the generous answer, 2 for the other one.
      return k.picks[id] ?? 0
  }
}
/** Steps into a room of the road. The courier starts on its first shelf, with the pull that rules there. */
export function enterStage(S: S, id: string): boolean {
  const st = byId.get(id)
  const w = roadOf(S)
  if (!st || !w) return false
  const { R, P } = S
  const tid = ROOM + id
  if (R.ord >= SIDE && R.af!.side.startsWith(ROOM) ? !nextSide(S, tid) : !enterSide(S, tid)) return false
  delete w.r.live
  R.shots = []
  const p = st.pieces[st.pieces.findIndex((q) => q.cp)]!
  P.g = pullOf(st)
  P.x = P.px = p.x
  P.y = P.py = baseOf(st) + p.y + P.g * HY
  P.vx = P.vy = 0
  R.cam = R.pcam = P.y
  refresh(S)
  P.sup = pieceKey(st.pieces.indexOf(p))
  P.mat = p.mat
  R.check = 'due'
  tell(S, `road.room:${id}`)
  return true
}
/** Out of a room, onward or back to the place where the courier left the shaft. */
export function leaveStage(S: S, st: Stage) {
  const w = roadOf(S)!
  const done = w.r.solved.includes(st.id)
  if (done && st.next && enterStage(S, st.next)) return
  // A trial can be run again and again.
  if (st.kind === 'trial') w.r.solved = w.r.solved.filter((id) => id !== st.id)
  S.P.g = 1
  leaveSide(S)
  delete w.r.live
  if (st.id === 'nadir.memory3') wake(S)
  S.R.check = 'due'
  tell(S, `road.left:${st.id}`)
}
/** The last guardian appears once the nine memories lie behind the courier. */
function wake(S: S) {
  const { R, P } = S
  const at = S.geo.props.find((p) => p.kind === 'entry')!
  const spawn = S.geo.spawns.find((e) => e.kind === 'boss')!
  R.foes = []
  P.x = P.px = at.x
  P.y = P.py = at.fy + HY
  P.vx = P.vy = 0
  P.face = 1
  refresh(S)
  R.boss = newBoss(S, 'nadir', spawn.x, spawn.y, R.ord)
  R.hold = 12
  R.cam = R.pcam = S.geo.top - 10
  emit(S, 'intro', 'nadir', spawn.x, spawn.y, 0)
}
/** The last letter is delivered. The world stays as this descent left it. */
function finish(S: S) {
  const { R, G } = S
  const p = G.profile
  const { r, k } = roadOf(S)!
  const m = G.af!.ab!.memory!
  const a = R.af!.ab!
  p.quantum = true
  p.clears++
  p.secured += R.pouch
  R.stats.banked += R.pouch
  R.pouch = 0
  R.over = 'won'
  R.check = null
  put(k.endings, m.duel ? 'duel' : m.allegiance > 0 ? 'ally' : m.allegiance < 0 ? 'rival' : 'alone', 12)
  k.world = {
    seed: R.seed,
    cleared: [...new Set(a.s.cleared)].filter((n) => n < LAST).slice(-90),
    solved: r.solved.filter((id) => !id.startsWith('trial.')),
    giants: [...(a.sin!.giants ?? [])],
  }
  tell(S, 'road.delivered')
}
/** Leaves a solved room through its open floor. */
export function roadTransit(S: S): boolean {
  if (S.R.ord < SIDE) return false
  const st = stageHere(S)
  if (!st) return false
  if (S.R.over) return true
  const g = pullOf(st)
  if (g * (S.P.y - baseOf(st) - st.pieces[0]!.y) < -3) leaveStage(S, st)
  return true
}

/** Notes time, trouble and the deepest place of this descent. Runs at the end of every tick. */
export function roadLate(S: S) {
  const w = roadOf(S)
  if (!w) return
  const { R, G } = S
  const { r, k } = w
  let d = diaryOf(G)
  if (!d) {
    k.diaries.push((d = newDiary(R.id)))
    if (k.diaries.length > 12) k.diaries.shift()
  }
  const part = d.parts[partOf(G)]!
  part.t++
  const st = stageHere(S)
  if (st && r.live?.id === st.id && !r.live.done) attempt(S, st)!.t++
  for (const e of S.ev) {
    if (e.kind === 'death') part.deaths++
    if (e.kind === 'af' && (e.id.startsWith('abyss.seal') || e.id.startsWith('abyss.grand'))) part.seals++
    if (e.kind === 'af' && /^abyss\.(found|chapel|scene\.new|road\.(relic|page|tale|hidden|hunt))/.test(e.id))
      part.stops++
  }
  if (
    R.ord === 46 &&
    R.boss?.id === 'nadir' &&
    R.boss.mode === 'dead' &&
    R.boss.t >= 200 &&
    !R.over &&
    !r.solved.includes('nadir.home')
  )
    enterStage(S, 'nadir.home')
  for (const e of S.ev) if (e.kind === 'victory' && R.ord % 5 === 4 && R.ord < 46) put(r.beaten, (R.ord - 4) / 5, 10)
  if (R.ord > 0 && R.ord < 46 && R.ord % 5 === 0) {
    put(r.beaten, R.ord / 5 - 1, 10)
    put(k.stops, R.ord / 5 - 1, 40)
  }
  if (R.over) d.end = R.over === 'won' ? 'won' : 'dead'
  else if (d.end) d.end = ''
  const row = isShaft(R.ord) ? rowNear(depthOf(S.P.y)) : r.far.row
  if (isShaft(R.ord) && row > r.far.row) r.far = { ord: R.ord, row }
  else if (R.ord < 47 && R.ord % 5 === 0 && R.ord > 0 && starts[R.ord / 5]! > r.far.row)
    r.far = { ord: R.ord, row: starts[R.ord / 5]! - 1 }
  // Outside of a stage a safe shelf keeps the way as well, about once in every hundred metres.
  if (!R.over && R.check === null && S.P.sup !== null && isShaft(R.ord) && !st) R.check = 'due'
}
/** Whether a fight is under way that a checkpoint protects. A checkpoint of the road is none. */
export const busy = (R: S['R']) => !!R.af?.ab?.sin?.titan || (!!R.boss && R.boss.mode !== 'dead')
export const circleNow = (S: S) => (isShaft(S.R.ord) ? circleOrd(S.R.ord) : -1)
export { liveOf, MARK, HX }
