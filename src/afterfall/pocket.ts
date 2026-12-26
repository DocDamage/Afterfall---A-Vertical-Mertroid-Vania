import { clamp, emit, ensureRoom, HX, HY, refresh, sign, type S } from '../sim/kit.ts'
import { place } from '../sim/player.ts'
import { enterRoom } from '../sim/rooms.ts'
import { shed } from './arms.ts'
import { D } from './kit/rules.ts'
import { annexes } from './kit/rooms.ts'
import { able, BRANCH, plain, push, say, SIDE, SIDE_TOP } from './state.ts'
import type { Frame } from './types.ts'

const OWN = new Map<string, number>()
const ARENA = (id: string) => 200 + 10 * D.bosses.findIndex((b) => b.id === id)
/** Every side room has one fixed ordinal, so its state survives a return. */
export function sideOrd(tid: string): number {
  if (tid === 'station') return SIDE
  const own = OWN.get(tid)
  if (own !== undefined) return own
  const [kind, id] = tid.split('.') as [string, string]
  if (kind === 'annex') return SIDE + 10 + 10 * D.branches.findIndex((b) => b.id === id)
  if (kind === 'hidden') return SIDE + ARENA(id)
  return SIDE + 400
}
const NAMES = new Map<number, string>()
for (const id of ['station', 'training', ...D.branches.map((b) => `annex.${b.id}`), ...D.bosses.map((b) => `hidden.${b.id}`)])
  NAMES.set(sideOrd(id), id) // prettier-ignore
/** Gives another side room its fixed ordinal. The rooms of this module keep theirs. */
export function register(tid: string, ord: number) {
  if (NAMES.has(ord)) throw new Error(`Side room ${tid} collides`)
  NAMES.set(ord, tid)
  OWN.set(tid, ord)
}
export const sideRef = (ord: number) => {
  const tid = NAMES.get(ord)
  return tid ? { tid, top: SIDE_TOP } : null
}
export const sideId = (S: S) => (S.R.ord >= SIDE ? S.geo.room.id : '')
export const annexOf = (S: S) => (sideId(S).startsWith('annex.') ? S.geo.room.id.slice(6) : '')
export const annexInfo = Object.fromEntries(annexes.map((a) => [a.room.id.slice(6), a])) as Record<string, (typeof annexes)[number]> // prettier-ignore

/** Rests the courier on a support without touching cooldowns. */
export function standAt(S: S, x: number, fy: number, hold = 12) {
  const { P, R } = S
  place(P, clamp(x, -S.half + HX, S.half - HX), fy + S.geo.g * HY, S.geo.g)
  const on = S.sups.find((p) => Math.abs(p.y - fy) < 1e-6 && x > p.x0 && x < p.x1)
  P.sup = on?.key ?? null
  P.mat = on?.mat ?? 'stone'
  P.air = S.st.dashes
  P.dashCd = P.hookCd = 0
  R.hold = Math.max(R.hold, hold)
}
export const entryOf = (S: S) => S.geo.props.find((p) => p.kind === 'entry') ?? { x: 0, fy: S.geo.plats[0]!.y }

/** Suspends the present room and opens a side room. Depth is limited to two. */
export function enterSide(S: S, tid: string, x?: number, fy?: number): boolean {
  const { R, P, C } = S
  const a = R.af!
  if (a.stack.length >= 2 || !C.rooms[tid]) return false
  const f: Frame = {
    ord: R.ord, x: P.x, y: P.y, g: P.g, sup: P.sup, hp: R.hp, side: a.side, foes: R.foes, decoys: R.decoys, shots: R.shots, posts: R.posts,
    boss: R.boss, air: P.air, cam: R.cam,
  } // prettier-ignore
  a.stack.push(f)
  arrive(S, tid)
  const at = entryOf(S)
  standAt(S, x ?? at.x, fy === undefined ? at.fy : S.geo.top + fy)
  snap(S)
  return true
}
/** Walks on from one side room to the next. The suspended parent stays where it is. */
export function nextSide(S: S, tid: string, x?: number): boolean {
  const { R, C } = S
  if (!R.af!.stack.length || !C.rooms[tid]) return false
  const here = R.ord
  arrive(S, tid)
  delete R.rooms[here]
  refresh(S)
  const at = entryOf(S)
  standAt(S, x ?? at.x, at.fy)
  snap(S)
  return true
}
function arrive(S: S, tid: string) {
  const { R, C } = S
  const a = R.af!
  shed(S, true)
  Object.assign(R, { foes: [], shots: [], posts: [], decoys: [], waves: [], boss: null })
  a.hb = null
  a.puz = null
  a.side = tid
  R.ord = sideOrd(tid)
  const s = ensureRoom(C, R, R.ord)!
  const first = !s.visited
  s.visited = true
  refresh(S)
  emit(S, 'room', tid, 0, S.geo.top, first ? 1 : 0)
}
const snap = (S: S) => {
  S.R.cam = S.R.pcam = sideCam(S) ?? S.P.y - 3
}
/** Returns to the suspended room exactly as it was left. */
export function leaveSide(S: S): boolean {
  const { R, P } = S
  const a = R.af!
  const f = a.stack.pop()
  if (!f) return false
  shed(S, true)
  const here = R.ord
  Object.assign(R, {
    ord: f.ord,
    foes: f.foes,
    shots: f.shots,
    posts: f.posts,
    decoys: f.decoys,
    waves: [],
    boss: f.boss,
  })
  a.side = f.side
  a.hb = null
  a.puz = null
  // Arenas and annexes start fresh next time. Nothing in them is a reward ledger.
  delete R.rooms[here]
  refresh(S)
  place(P, f.x, f.y, f.g)
  P.sup = S.sups.some((p) => p.key === f.sup) ? f.sup : null
  P.air = Math.max(f.air, 1)
  P.inv = Math.max(P.inv, 60)
  R.hold = 12
  R.cam = R.pcam = f.cam
  emit(S, 'room', S.geo.room.id, 0, S.geo.top, 0)
  return true
}

/** Route ordinal of an original template, pack variants included. */
export const ordOf = (S: S, tid: string) => S.R.route.findIndex((r) => plain(r) === tid)
/** Travels along the main route by lift. Skipped rooms stay unfinished. */
export function rideTo(S: S, tid: string, latch: boolean): boolean {
  const { R } = S
  const a = R.af!
  const ord = ordOf(S, tid)
  if (ord < 0) return false
  shed(S, true)
  if (a.stack.length) {
    // The parent stays as it was. Only its live actors return to the shared list.
    const f = a.stack[0]!
    delete R.rooms[R.ord]
    Object.assign(R, { foes: f.foes, shots: [], posts: [], decoys: [], waves: [], boss: null, ord: f.ord })
    a.stack = []
    a.side = ''
    a.puz = null
    a.hb = null
  }
  R.startOrd = Math.min(R.startOrd, ord)
  enterRoom(S, ord, true)
  const at = latch ? latchAt(S) : liftAt(S)
  if (at) standAt(S, at.x, at.fy)
  R.cam = R.pcam = S.P.y - 3
  return true
}

export interface Spot { x: number; fy: number; branch: string } // prettier-ignore
/** Brass latch on the entry shelf of a source vault. */
export function latchAt(S: S): Spot | null {
  if (S.R.af?.ab?.sin?.road?.spine) return null
  const id = plain(S.geo.room.id)
  const b = S.R.ord < SIDE ? D.branches.find((v) => `${v.from}.vault` === id) : undefined
  if (!b) return null
  const p = S.geo.plats[0]!
  return { x: p.x1 - 1.5, fy: p.y, branch: b.id }
}
/** Lift on the entry shelf of the lesson where a restored branch ends. */
export function liftAt(S: S): Spot | null {
  if (S.R.af?.ab?.sin?.road?.spine) return null
  const id = plain(S.geo.room.id)
  const b = S.R.ord < SIDE ? D.branches.find((v) => `${v.to}.lesson` === id) : undefined
  if (!b) return null
  const p = S.geo.plats[0]!
  return { x: p.x1 - 1.5, fy: p.y, branch: b.id }
}
export const latchOpen = (S: S, branch: string) => S.G.af!.open.includes(branch) && able(S.G, BRANCH[branch]!.need)
export function openLatch(S: S, branch: string): boolean {
  const k = S.G.af!
  if (!able(S.G, BRANCH[branch]!.need)) return false
  if (push(k.open, branch)) say(S, `latch.${branch}`)
  return true
}

/** Camera inside side rooms. Undefined keeps the ordinary one. */
export function sideCam(S: S): number | undefined {
  const { R, P, geo } = S
  if (R.ord < SIDE) return undefined
  const role = geo.room.role
  if (role === 'boss') return geo.top - 10
  if (role === 'sanctuary') return geo.top - 11.5
  const to = clamp(P.y - clamp(-P.vy * 0.14, -1.5, 4), geo.bottom + 7.5, geo.top - 5)
  return clamp(R.cam + (to - R.cam) * 0.095, P.y - 6, P.y + 6)
}
export { sign }
