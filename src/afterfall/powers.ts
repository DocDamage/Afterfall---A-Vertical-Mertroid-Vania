import { BIT } from '../input/frame.ts'
import { strikeBox } from '../sim/combat.ts'
import { box, clamp, hitBox, HY, sees, sign, type S, type Sup } from '../sim/kit.ts'
import { detach, type Intent } from '../sim/player.ts'
import type { Ask } from '../sim/hooks.ts'
import { bits, D } from './kit/rules.ts'
import { able, BRANCH, say } from './state.ts'
import { annexInfo, annexOf, entryOf, latchAt, latchOpen, liftAt, openLatch, standAt, type Spot } from './pocket.ts'
import type { Puzzle } from './types.ts'

/** Lifts of an annex: beside the entry and at the lower end. */
export const annexLifts = [{ x: -7.5, y: -4 }, { x: 9, y: -42 }] // prettier-ignore
export const RESIDENT = { x: 1, y: -42 }
export const STEPS = [-14.5, -21.5, -28.5]
/** The stamped pan that a held weight power presses. */
export const PAN = -32
const near = (S: S, x: number, y: number, r: number) => Math.hypot(S.P.x - x, S.P.y - y) <= r

export const targets = (id: string) => annexInfo[id]!.targets
/** Touching point of a numbered target in world space. */
export function mark(S: S, id: string, i: number): { x: number; y: number } {
  const t = targets(id)[i]!
  const lift = id === 'balcony' ? 1 : id === 'ferry' ? 2 : 0.8
  return { x: t.x, y: S.geo.top + t.y + lift }
}
export const newPuzzle = (id: string, done: boolean): Puzzle => ({
  id, bits: done ? 7 : 0, n: 0, t: 0, done, pan: [0, 0, 0], sel: 0, fails: 0, low: [0, 0, 0],
}) // prettier-ignore

/** Harmless failure: the puzzle and its shelves start again and the courier returns to the entry. */
export function failPuzzle(S: S) {
  const a = S.R.af!
  const q = a.puz!
  a.puz = { ...newPuzzle(q.id, false), fails: q.fails + 1 }
  S.room.plat = S.room.plat.map(() => 0)
  detach(S)
  const at = entryOf(S)
  standAt(S, at.x, at.fy, 24)
  say(S, 'puzzle.reset', S.P.x, S.P.y, a.puz.fails)
}
function solve(S: S) {
  const q = S.R.af!.puz!
  q.done = true
  q.bits = 7
  q.sel = 0
  say(S, `puzzle.${q.id}`)
}
/** Marks the next target of an ordered puzzle. A wrong one resets. */
function next(S: S, i: number, order: readonly number[]) {
  const q = S.R.af!.puz!
  if (order[q.n] !== i) return failPuzzle(S)
  q.n++
  q.bits |= 1 << i
  say(S, 'puzzle.step', S.P.x, S.P.y, i + 1)
  if (q.n >= order.length) solve(S)
}
const DOWN = [0, 1, 2]
const PAGES = [1, 0, 2]
const CHORD = [0, 2, 1, 0]
/** Which side holds the honest shadow is fixed by the numbered target itself. */
export const decoy = (S: S, i: number) => ({ x: -mark(S, 'glass', i).x, y: mark(S, 'glass', i).y })

/** One action tick of the present annex. */
export function stepAnnex(S: S) {
  const { R, P } = S
  const a = R.af!
  const id = annexOf(S)
  if (!id) return
  a.puz ??= newPuzzle(id, S.G.af!.p.letters.includes(id))
  const q = a.puz
  if (q.done) return
  const order = id === 'ash' ? PAGES : id === 'lake' ? CHORD : DOWN
  const hot = [0, 1, 2].filter((i) => near(S, mark(S, id, i).x, mark(S, id, i).y, 1.5))
  if (q.t > 0 && --q.t === 0) {
    say(S, 'puzzle.end')
    if (id !== 'ash' && (q.n > 0 || q.bits) && id !== 'root' && id !== 'glass' && id !== 'kitchen') return failPuzzle(S)
  }
  if (q.t === 90) say(S, 'puzzle.soon', P.x, P.y, 90)
  switch (id) {
    case 'bellspring':
      // A street stays traced while the courier still stands on it.
      if (q.t > 0) for (const i of hot) if (!(q.bits & (1 << i))) return next(S, i, order)
      break
    case 'balcony':
      for (const i of hot)
        if (!(q.bits & (1 << i))) {
          if (!q.bits) q.t = 720
          q.bits |= 1 << i
          say(S, 'puzzle.step', P.x, P.y, i + 1)
          if (q.bits === 7) return solve(S)
        }
      break
    case 'kitchen':
      for (let i = 0; i < 3; i++) if (q.bits & (1 << i)) q.low[i] = Math.min(60, q.low[i]! + 1)
      break
    case 'mint':
      weigh(S, q)
      break
    case 'ferry': {
      // The knot stays tied while a rope is in hand. Ninety free ticks remain after each one.
      const h = P.hook?.id.match(/:ring(\d)$/)
      if (h) {
        const i = Number(h[1])
        if (!(q.bits & (1 << i))) {
          q.bits |= 1 << i
          q.n++
          q.low[i] = 1
          say(S, 'puzzle.step', P.hook!.x, P.hook!.y, i + 1)
        }
        q.t = 91
      } else if (q.bits && q.bits !== 7 && P.sup !== null) return failPuzzle(S)
      // Letting go of a ring for the first time makes the hook ready again. The same ring gives this only once.
      if (!h)
        for (let i = 0; i < 3; i++)
          if (q.low[i] === 1) {
            q.low[i] = 2
            P.hookCd = 0
          }
      if (q.bits === 7) q.t = Math.max(q.t, 2)
      if (q.bits === 7 && P.sup === S.geo.plats.at(-1)!.key) return solve(S)
      break
    }
    case 'root': {
      if (!P.atk) break
      const m = S.C.moves[P.atk.key]!
      if (P.atk.t < m.windup || P.atk.t >= m.windup + m.active) break
      const b = strikeBox(S, m)
      for (let i = 0; i < 3; i++) if (hitBox(b, wearer(S, i))) return failPuzzle(S)
      break
    }
    case 'glass': {
      const hit = swung(S, (i) => mark(S, id, i))
      const bad = swung(S, (i) => decoy(S, i))
      if (bad >= 0 && !(q.bits & (1 << bad))) return failPuzzle(S)
      if (hit >= 0 && a.use.until > R.act && !(q.bits & (1 << hit))) {
        q.bits |= 1 << hit
        say(S, 'puzzle.step', P.x, P.y, hit + 1)
        if (q.bits === 7) solve(S)
      }
      break
    }
    case 'lake': {
      if (q.t <= 0) break
      const i = swung(S, (j) => mark(S, id, j), 'bell')
      if (i >= 0) next(S, i, order)
      break
    }
  }
}
export const wearer = (S: S, i: number) => {
  const t = targets('root')[i]!
  return box(t.x, S.geo.top + t.y + 0.9, 1.4, 1.7)
}
/** Index of the marked object that the present swing touches for the first time. */
function swung(S: S, at: (i: number) => { x: number; y: number }, tag = 'mark'): number {
  const { P } = S
  const k = P.atk
  if (!k) return -1
  const m = S.C.moves[k.key]!
  if (k.t < m.windup || k.t >= m.windup + m.active) return -1
  const b = strikeBox(S, m)
  for (let i = 0; i < 3; i++) {
    const p = at(i)
    const id = `${tag}${i}`
    if (k.hits.includes(id) || !hitBox(b, box(p.x, p.y, 1.3, 1.7))) continue
    k.hits.push(id)
    return i
  }
  return -1
}

/** Weights 1, 2 and 3 on two pans. A held weight power counts as three on the empty side. */
function weigh(S: S, q: Puzzle) {
  const a = S.R.af!
  const p = S.geo.plats[4]!
  const on = S.P.sup === p.key && a.use.t > 0
  const sum = (side: number) => q.pan.reduce((n, v, i) => n + (v === side ? i + 1 : 0), 0)
  let [l, r] = [sum(-1), sum(1)]
  if (on) {
    if (l > r) r += 3
    else l += 3
  }
  if (q.sel === 0 && l === 3 && r === 3) return solve(S)
  if (q.sel === 0 && q.pan.every((v) => v !== 0) && l !== r) failPuzzle(S)
}
/** Weight selection runs inside the simulation so a recording contains it. */
export function selecting(S: S, I: Intent): boolean {
  const { P, R } = S
  const q = R.af!.puz
  if (!q || q.id !== 'mint' || q.sel === 0) return false
  const i = q.sel - 1
  // The press that picked the weight up must not put it down again.
  if (q.low[0] === R.tick) I.pressed &= ~(BIT.interact | BIT.jump)
  if (I.pressed & BIT.left) q.pan[i] = -1
  if (I.pressed & BIT.right) q.pan[i] = 1
  if (I.pressed & (BIT.interact | BIT.jump)) {
    q.sel = 0
    say(S, 'weight.set', P.x, P.y, q.pan[i])
  }
  P.vx = 0
  P.ab = P.jb = P.db = 0
  return true
}

/** Interact inside an annex. Returns a screen to open, or null after handling the press itself. */
export function annexPrompt(S: S, dry = false): Ask | null {
  const { R } = S
  const id = annexOf(S)
  const q = R.af!.puz
  if (!id || !q) return null
  const top = S.geo.top
  if (!q.done)
    for (let i = 0; i < 3; i++) {
      const m = mark(S, id, i)
      if (!near(S, m.x, m.y, 1.5)) continue
      if (dry && (id === 'mint' || id === 'ash')) return { i: 910 + i, kind: id === 'mint' ? 'af.weight' : 'af.page', x: m.x, y: m.y }
      if (id === 'mint') {
        q.sel = i + 1
        q.t = 0
        q.low[0] = S.R.tick
        say(S, 'weight.pick', m.x, m.y, i + 1)
        return null
      }
      if (id === 'ash') {
        if (q.t <= 0) say(S, 'page.blank', m.x, m.y)
        else if (!(q.bits & (1 << i))) next(S, i, PAGES)
        return null
      }
    }
  if (near(S, RESIDENT.x, top + RESIDENT.y + HY, 2.2)) return { i: 900, kind: 'af.resident', x: RESIDENT.x, y: top + RESIDENT.y + 0.9, p: id }
  const l = annexLifts.findIndex((v) => near(S, v.x, top + v.y + HY, 2.2))
  if (l >= 0) return { i: 901 + l, kind: 'af.lift', x: annexLifts[l]!.x, y: top + annexLifts[l]!.y + 0.9, p: id }
  return null
} // prettier-ignore

/** Latch and lift prompts on the main route. */
export function routePrompt(S: S): Ask | null {
  const at = (s: Spot | null, kind: string, i: number): Ask | null =>
    s && near(S, s.x, s.fy + HY, 2) ? { i, kind, x: s.x, y: s.fy + 0.9, p: s.branch } : null
  const l = latchAt(S)
  if (l) return at(l, latchOpen(S, l.branch) ? 'af.lift' : 'af.latch', 903)
  const r = liftAt(S)
  return r && S.G.af!.p.doors.includes(r.branch) ? at(r, 'af.lift', 904) : null
}

const LOOKS = 'frost draft drain weight chain ink cut truth'.split(' ')
export const lookOf = (need: string) => LOOKS.indexOf(need)

/** Press, hold and release of the contextual ability outside the Quantum floors. Returns true when used. */
export function useAbility(S: S, I: Intent): boolean {
  const { P, R, G } = S
  const a = R.af!
  const held = (I.held & bits.ability) !== 0
  const press = (I.pressed & bits.ability) !== 0
  const id = annexOf(S)
  a.use.t = held ? a.use.t + 1 : 0
  if (!id) {
    if (!press) return false
    const l = latchAt(S)
    if (!l || !near(S, l.x, l.fy + HY, 2) || latchOpen(S, l.branch)) return false
    if (!openLatch(S, l.branch)) say(S, 'power.fail')
    return true
  }
  const need = BRANCH[id]!.need
  if (!able(G, need)) {
    if (press) say(S, 'power.fail')
    return press
  }
  const q = a.puz
  if (!q) return false
  const cue = () => say(S, `power.${need}`)
  switch (need) {
    case 'frost':
      if (press && Math.abs(P.x) <= 2.4) {
        // A fresh sheet also clears an unfinished chord. The streets only need the ice to stay.
        if (id === 'lake' && !q.done) q.n = q.bits = 0
        q.t = 600
        cue()
        return true
      }
      break
    case 'draft':
      if (P.sup !== null) a.use.until = 0
      if (held && Math.abs(P.x) <= 4 && a.use.until < 120 && P.sup === null) {
        if (a.use.until === 0) cue()
        a.use.until++
        P.vy = P.g * 8
        P.glide = P.fast = 0
        P.climbed = false
        return false
      }
      if (press && P.sup !== null && Math.abs(P.x) <= 4) {
        P.vy = P.g * 8
        P.sup = null
        P.grace = 0
        cue()
        return true
      }
      break
    case 'drain':
      if (press)
        for (let i = 0; i < 3; i++)
          if (!(q.bits & (1 << i)) && near(S, mark(S, id, i).x, mark(S, id, i).y, 2)) {
            cue()
            next(S, i, DOWN)
            return true
          }
      break
    case 'weight':
      if (press) cue()
      return press
    case 'chain':
      return false
    case 'ink':
      if (press) {
        q.t = 360
        cue()
        return true
      }
      break
    case 'cut':
      if (press) {
        const i = [0, 1, 2]
          .filter((v) => !(q.bits & (1 << v)) && near(S, mark(S, id, v).x, mark(S, id, v).y, 2.5))
          .sort((m, n) => dist(S, id, m) - dist(S, id, n) || m - n)[0]
        if (i === undefined) break
        cue()
        q.bits |= 1 << i
        say(S, 'puzzle.step', P.x, P.y, i + 1)
        if (q.bits === 7) solve(S)
        return true
      }
      break
    case 'truth':
      // Shadows stay marked for two seconds after release, long enough to strike with the same hand.
      if (held) {
        if (press) cue()
        a.use.until = R.act + 240
      }
      return press
  }
  if (press) say(S, 'power.none')
  return press
}
const dist = (S: S, id: string, i: number) => Math.hypot(S.P.x - mark(S, id, i).x, S.P.y - mark(S, id, i).y)
export const exposed = (S: S, i: number) =>
  S.R.af!.use.until > S.R.act && near(S, mark(S, 'glass', i).x, mark(S, 'glass', i).y, 9)

/** Ice and ink stepping stones between the staggered shelves. */
export function annexSups(S: S, out: Sup[]) {
  const id = annexOf(S)
  const q = S.R.af!.puz
  if (!id || !q || !['bellspring', 'lake', 'ash'].includes(id) || q.t <= 0) return
  STEPS.forEach((y, i) =>
    out.push({ key: `${S.R.ord}:step${i}`, x0: -2, x1: 2, y: S.geo.top + y, mat: id === 'ash' ? 'arch' : 'ice', ord: S.R.ord, i: 310 + i }),
  )
} // prettier-ignore
export const annexHooks = (S: S) => {
  const id = annexOf(S)
  if (id !== 'ferry') return []
  return [0, 1, 2].map((i) => ({ id: `${S.R.ord}:ring${i}`, ...mark(S, 'ferry', i) }))
}
export { clamp, D, sees, sign }
