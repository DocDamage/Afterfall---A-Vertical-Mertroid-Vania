import { hash } from '../afterfall/kit/rules.ts'
import { enterSide, leaveSide, sideId, standAt } from '../afterfall/pocket.ts'
import { BIT } from '../input/frame.ts'
import type { Ask } from '../sim/hooks.ts'
import { DT, HY, type S, type Sup } from '../sim/kit.ts'
import { advance, stage } from './kit/scenes.ts'
import { flag, put, RARE, tell } from './state.ts'
import { CHAMBER, FALL, GROUND, PLINTHS, spaceId } from './rooms.ts'
import type { Life, Live, Scene } from './types.ts'

export const GATE = { x: -13, r: 1.3 }
/** Every place where a figure of the orchestra stands. */
export const FIGURES = Array.from({ length: 9 }, (_, i) => -12 + 3 * i)
export const SCARVES = Array.from({ length: 9 }, (_, i) => -9 + 2.4 * i)
export const STEP = { x: -4, w: 2.2, rise: 1.5, gap: 2.5 }
/** Seven steps that go up, turn after the fourth and end at a door. */
export const steps = Array.from({ length: 7 }, (_, i) => ({
  x: STEP.x + STEP.gap * (i < 4 ? i : 6 - i),
  y: STEP.rise * (i + 1),
}))
export const CATCH = 240
/** Path of the one letter that can be caught, new every two seconds. */
export function envelope(t: number): { x: number; y: number; n: number } {
  const n = Math.floor(t / CATCH)
  const k = (t % CATCH) / CATCH
  const x = -9 + (hash(`envelope:${n % 9}`) % 1000) * 0.018
  return { x: x + Math.sin(k * 9 + n) * 0.8, y: GROUND + 10.5 * (1 - k) + 0.4, n: n % 9 }
}
const VIEW = new Set(['letters', 'orchestra', 'names', 'descent', 'sunrise', 'recursive'])
export const isScene = (id: string) => VIEW.has(id)
const LEAVE_AT: Record<string, { x: number; y: number }> = { mothcity: { x: 0, y: -18 }, stairs: { x: -13, y: GROUND } }

export function begin(S: S, k: Life, a: Live, id: string, rehearse: boolean): boolean {
  if (!enterSide(S, `living.${id}`)) return false
  a.scene = { id, st: stage(id), rehearse, bits: 0, n: 0, t: 0, on: false }
  a.seat = null
  if (id === 'descent') fallFrom(S, FALL.top)
  if (id === 'mothcity') standAt(S, -4, S.geo.plats[0]!.y)
  tell(S, `scene:${id}`, S.P.x, S.P.y, rehearse ? 1 : 0)
  void k
  return true
}
function fallFrom(S: S, y: number) {
  const { P, R } = S
  standAt(S, 0, S.geo.top + y)
  P.sup = null
  P.vy = -12
  R.cam = R.pcam = P.y - 2
}

/** Steps of the secret stair and nothing else. Everything here is one-way, like every other shelf. */
export function sceneSups(S: S, out: Sup[]) {
  const a = S.R.af?.lw
  if (a?.scene?.id !== 'stairs' || spaceId(S.geo.room.id) !== 'stairs') return
  const y = S.geo.plats[0]!.y
  steps.slice(0, a.scene.n).forEach((s, i) => {
    out.push({ key: `${S.R.ord}:step${i}`, y: y + s.y, x0: s.x - STEP.w / 2, x1: s.x + STEP.w / 2, mat: 'rest', ord: S.R.ord, i: 340 + i })
  })
} // prettier-ignore

function finish(S: S, k: Life, a: Live, s: Scene) {
  s.on = true
  if (!s.rehearse) {
    put(k.scenes, s.id, 64)
    if (s.id in RARE) put(k.cards, `enc.${s.id}`, 128)
    if (s.id === 'again') tell(S, 'alternate:again')
  }
  tell(S, `done:${s.id}`)
}

export function stepScene(S: S, k: Life, a: Live) {
  const s = a.scene
  const { P, R } = S
  if (!s || spaceId(S.geo.room.id) !== s.id) return
  const y0 = S.geo.plats[0]!.y
  const floor = P.sup !== null
  s.t++
  let act = false
  switch (s.id) {
    case 'letters': {
      const e = envelope(s.st.tick)
      if (!s.st.done && !(s.bits & (1 << e.n)) && Math.hypot(P.x - e.x, P.y - (S.geo.top + e.y)) < 1.5) {
        s.bits |= 1 << e.n
        act = true
        tell(S, 'catch', P.x, P.y, e.n)
      }
      break
    }
    case 'orchestra':
      FIGURES.forEach((x, i) => {
        if (s.bits & (1 << i) || !floor || Math.abs(P.x - x) > 1.4) return
        s.bits |= 1 << i
        act = true
        tell(S, 'chime', x, y0 + 1.6, i + 1)
      })
      break
    case 'descent': {
      // The same stretch of shaft passes again and again. The fall itself is real.
      a.run.air = 0
      a.gt = 0
      const deep = S.geo.top - P.y
      if (s.st.tick < 2100 && deep > FALL.wrap + 20) {
        P.y += FALL.wrap
        P.py += FALL.wrap
        R.cam += FALL.wrap
        R.pcam += FALL.wrap
      }
      if (s.st.tick >= 2160 && deep < FALL.low) P.inv = Math.max(P.inv, 60)
      break
    }
    case 'stairs':
      if (s.n < 7 && s.t % 36 === 0) {
        s.n++
        tell(S, 'step', steps[s.n - 1]!.x, y0 + steps[s.n - 1]!.y, s.n)
      }
      if (P.sup === `${R.ord}:step6` && !s.on) {
        finish(S, k, a, s)
        if (!s.rehearse) tell(S, 'upDoor')
      }
      break
    case 'giant':
      if (s.t % 192 === 0 && s.t <= 576) tell(S, 'stride', -8 + 8 * (s.t / 192 - 1), y0, s.t / 192)
      break
    case 'truce':
      // Whoever stands still long enough is answered.
      s.n = floor && a.still > 0 ? s.n + 1 : Math.min(s.n, 239)
      if (s.n === 240) tell(S, 'lowered', 3, y0)
      break
    case 'fisher':
      if (s.t === 960) tell(S, 'bobber', 6, y0)
      break
    case 'sleeper':
      if (s.t % 480 === 240) tell(S, 'breath', 0, y0)
      if (s.t === 720) finish(S, k, a, s)
      break
  }
  if (!s.st.done && isScene(s.id) && s.id !== 'recursive') {
    advance(s.st, act, false)
    if (s.st.done) finish(S, k, a, s)
  }
  if (s.id === 'giant' && s.t === 780) finish(S, k, a, s)
  // A quiet place never turns into a fall.
  if (P.y < S.geo.bottom + 0.4) standAt(S, 0, y0)
}

const ask = (i: number, kind: string, x: number, y: number, p?: string): Ask => ({ i, kind, x, y, ...(p ? { p } : {}) })
/** Prompts inside a quiet space. */
export function scenePrompt(S: S, k: Life, a: Live): Ask | null {
  const id = spaceId(S.geo.room.id)
  const { P } = S
  const y0 = S.geo.plats[0]!.y
  if (!id || P.sup === null) return null
  const low = Math.abs(P.y - HY - y0) < 0.3
  if (id === 'chamber') return chamberPrompt(S, k)
  const s = a.scene
  if (!s) return ask(960, 'living.leave', P.x, P.y)
  const by = (x: number, r = 1.4) => low && Math.abs(P.x - x) <= r
  switch (id) {
    case 'names': {
      const i = plants(S).findIndex((x) => by(x, 0.9))
      if (i >= 0) return ask(970 + i, 'living.use', plants(S)[i]!, y0 + 1, String(i))
      break
    }
    case 'sunrise':
      if (by(3) && !a.seat && s.st.tick > 960) return ask(961, 'living.sit', 3, y0 + 1, 'sunrise')
      break
    case 'recursive':
      if (by(4, 1.8)) return ask(962, s.st.done ? 'living.lens' : 'living.use', 4, y0 + 1, String(s.st.level))
      break
    case 'coin':
    case 'bed':
      if (by(3)) return ask(963, 'living.use', 3, y0 + 1)
      break
    case 'again':
      if (by(3)) return ask(963, 'living.page', 3, y0 + 1)
      break
    case 'scarves': {
      const i = SCARVES.findIndex((x) => by(x, 1.1))
      if (i >= 0) return ask(980 + i, 'living.use', SCARVES[i]!, y0 + 2, String(i))
      break
    }
    case 'truce':
      if (by(3, 2) && s.n >= 240 && !s.on) return ask(964, 'living.use', 3, y0 + 1)
      break
    case 'fisher':
      if (by(6, 2) && !s.on) return ask(965, 'living.use', 6, y0 + 1)
      break
    case 'stairs':
      if (P.sup === `${S.R.ord}:step6`) return ask(966, 'living.leave', P.x, P.y + 0.6)
      break
    case 'mothcity':
      if (by(0, 1.6)) return ask(960, 'living.leave', 0, y0 + 1)
      return null
  }
  const g = LEAVE_AT[id]
  const gx = g?.x ?? GATE.x
  if (low && Math.abs(P.x - gx) <= GATE.r) return ask(960, 'living.leave', gx, y0 + 1)
  if (id !== 'recursive' && low && P.x >= 13 - 0.6) return ask(967, 'living.leave', 13, y0 + 1)
  return null
}
/** One planter per restored branch, in the order of the branches. */
export const plants = (S: S): number[] => {
  void S
  return Array.from({ length: 9 }, (_, i) => -9.6 + 2.4 * i)
}

/** Interactions of the quiet spaces that need no menu. */
export function sceneTouch(S: S, k: Life, a: Live, q: Ask): boolean {
  const s = a.scene
  const n = Number(q.p ?? 0)
  switch (q.kind) {
    case 'living.leave':
      a.door = 'leave'
      return true
    case 'living.plinth':
      return false
    case 'living.page':
      // The page is read by opening it. The words themselves need a menu.
      if (s && !s.on) finish(S, k, a, s)
      return false
    case 'living.sit':
      a.seat = { key: String(q.p), x: S.P.x }
      a.quiet = 0
      tell(S, `sit:${q.p}`)
      return true
    case 'living.use':
      if (!s) return true
      switch (s.id) {
        case 'names':
          s.bits |= 1 << n
          tell(S, `plant:${n}`, q.x, q.y, n)
          break
        case 'recursive': {
          const r = advance(s.st, true, false)
          tell(S, 'lens', q.x, q.y, s.st.level)
          if (r?.signal === 'recursive') {
            finish(S, k, a, s)
            if (!s.rehearse) {
              flag(S, k, 'living.quantum.recursive')
              tell(S, 'recursive')
              tell(S, 'alternate:recursive')
            }
          }
          break
        }
        case 'coin':
          // The coin is only looked at. It never leaves the pouch.
          s.n++
          tell(S, 'coin', q.x, q.y, s.n)
          if (!s.on) finish(S, k, a, s)
          break
        case 'bed':
          s.n++
          s.bits ^= 1
          tell(S, 'lampSwitch', q.x, q.y, s.bits & 1)
          if (!s.on && s.n >= 1) finish(S, k, a, s)
          break
        case 'scarves':
          s.bits |= 1 << n
          tell(S, `scarf:${n}`, q.x, q.y, n)
          if (!s.on) finish(S, k, a, s)
          break
        case 'truce':
          tell(S, 'bow.knight', q.x, q.y)
          finish(S, k, a, s)
          break
        case 'fisher':
          if (s.t < 960) {
            s.t = 0
            tell(S, 'early', q.x, q.y)
          } else {
            tell(S, 'star', q.x, q.y)
            finish(S, k, a, s)
          }
          break
      }
      return true
  }
  return false
}

/** Ends a sequence at any time. The courier stands again where the door was. */
export function leave(S: S, k: Life, a: Live): boolean {
  const s = a.scene
  if (s && !s.on && isScene(s.id)) advance(s.st, false, true)
  // Skipping a sequence still counts as having met it, so the museum can show it again.
  if (s && !s.rehearse && isScene(s.id)) put(k.scenes, s.id, 64)
  const id = s?.id ?? spaceId(S.geo.room.id)
  a.scene = null
  a.seat = null
  if (!leaveSide(S)) return false
  a.offer = ''
  if (id in RARE) a.offer = id
  tell(S, `left:${id}`)
  return true
}

/** The nine plinths, the way back and the recording on its dais. */
export function chamberPrompt(S: S, k: Life): Ask | null {
  const { P } = S
  const y0 = S.geo.plats[0]!.y
  const feet = P.y - HY
  if (feet > y0 + 1) return Math.abs(P.x) < 1.6 ? ask(990, 'living.prize', 0, feet + 1) : null
  if (P.x < -10.7) return ask(960, 'living.leave', -11, y0 + 1)
  let best: Ask | null = null
  let bd = 1.1
  PLINTHS.forEach((x, i) => {
    const d = Math.abs(P.x - x)
    if (d < bd) {
      bd = d
      best = ask(991 + i, 'living.plinth', x, y0 + 1, String(i + 1))
    }
  })
  void k
  return best
}
export { BIT, CHAMBER, DT, sideId }
