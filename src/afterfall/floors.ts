import {
  box, clamp, emit, ensureRoom, hitBall, hitBox, hitLine, HX, HY, refresh, sign, type Box, type S, type Sup,
} from '../sim/kit.ts' // prettier-ignore
import type { Contact } from '../sim/combat.ts'
import { threaten } from '../sim/combat.ts'
import { spawnFoe } from '../sim/foes.ts'
import { populate } from '../sim/rooms.ts'
import { addShot } from '../sim/shots.ts'
import type { Foe, Shot } from '../sim/types.ts'
import { loopOf } from '../world/route.ts'
import { fits, hostile, warp } from './arms.ts'
import { canFight, evolve, floor } from './kit/fields.ts'
import { D } from './kit/rules.ts'
import { note, push, say, WORLD } from './state.ts'
import type { FloorX } from './types.ts'

export const HAND = 480
/** World and index of an expansion floor template, or null. */
export function floorId(tid: string): { id: string; n: number } | null {
  const [id, n] = tid.split('.')
  return id && WORLD[id] && n && /^[0-3]$/.test(n) ? { id, n: Number(n) } : null
}
/** A local point of the running floor in world space. */
const at = (S: S, y: number) => S.geo.top + y
/** Centre of a target shelf in local space, after mirroring. */
export const target = (S: S, i: number) => {
  const p = S.geo.plats[i + 1]!
  return { x: (p.x0 + p.x1) / 2, y: p.y - S.geo.top }
}
export const blossom = (S: S, i: number, season: number) => ({ x: season ? 6 : -6, y: target(S, i).y + 1.6 })
/** Cocoon centre beside its shelf. */
export const cocoon = (S: S, i: number) => {
  const t = target(S, i)
  return { x: -sign(t.x) * 3.5, y: t.y + 3 }
}
export const hands = (n: number): { x: number; y: number }[] => (n === 1 ? [{ x: -9, y: -21.5 }, { x: 9, y: -28.5 }] : [{ x: 0, y: -21.5 }]) // prettier-ignore
export const realDoor = (x: FloorX) => (x.q.layout & 1 ? 1 : -1)

function create(S: S, id: string, n: number, was: FloorX | null): FloorX {
  const same = was?.id === id
  const jumps = same ? was.jumps : 0
  const dashes = same ? was.dashes : 0
  const q = floor(id, (S.R.seed ^ Math.imul(S.R.ord + 1, 0x9e3779b9)) >>> 0, jumps, dashes)
  return {
    ord: S.R.ord, id, n, q, snap: '', clean: false, cross: true, got: 0, season: -1, pollen: 0, nest: [], cocoon: [2, 2, 2], door: false, stop: 0,
    hand: 0, cones: 0, coneT: 0, gate: 0, plate: 0, fired: 0, keys: [], jumps: 0, dashes: 0, safe: [], anchorUse: 0, mark: '',
    resets: Math.min(3, jumps) * 10 + (dashes > 0 ? 1 : 0),
  } // prettier-ignore
}
/** Called when the current room changes. Leaving a floor always restores ordinary gravity. */
export function enterFloor(S: S, first: boolean) {
  const { R, P, G } = S
  const a = R.af!
  const f = R.mode === 'quantum' ? floorId(S.geo.room.id) : null
  if (!f) {
    if (a.fx && a.fx.ord !== R.ord && R.ord < 1e6) a.fx = null
    return
  }
  if (a.fx?.ord === R.ord) return
  a.fx = create(S, f.id, f.n, a.fx)
  // The previous segment decides the next layout. An inverted room is mirrored before anything rests on it.
  if (first && a.fx.q.rule === 'memory' && a.fx.q.layout & 1) {
    S.room.mir = !S.room.mir
    refresh(S)
  }
  a.fx.snap = JSON.stringify(a.fx.q)
  push(G.af!.p.seen, f.id)
  if (P.g !== S.geo.g) P.g = S.geo.g
}

/** Restores the puzzle of the current floor. Collected notes stay collected. */
export function resetFloor(S: S): boolean {
  const { R, P } = S
  const x = R.af!.fx
  if (!x || x.ord !== R.ord) return false
  const keep = { got: x.got, jumps: x.jumps, dashes: x.dashes, keys: x.keys, resets: x.resets }
  const snap = x.snap
  Object.assign(x, create(S, x.id, x.n, null), keep, { snap, q: JSON.parse(snap) as FloorX['q'] })
  S.room.plat = S.room.plat.map(() => 0)
  P.g = S.geo.g
  warp(S, 0, at(S, -4) + HY + 0.05)
  P.vx = P.vy = 0
  say(S, 'floor.reset')
  refresh(S)
  return true
}

const bottom = (S: S) => S.geo.plats[S.geo.plats.length - 1]!
const local = (S: S) => ({ x: S.P.x, y: S.P.y - S.geo.top })
const got = (S: S, x: FloorX, bit = 1) => {
  if (x.got & bit) return
  x.got |= bit
  if (bit === 1) note(S, `${x.id}.${x.n}`)
}

/** One action tick of the current floor. */
export function stepFloor(S: S, fire: boolean) {
  const { R, P } = S
  const a = R.af!
  const x = a.fx
  if (!x || x.ord !== R.ord) return
  const q = x.q
  const me = local(S)
  let touch: number | undefined
  for (let i = 0; i < 3; i++) {
    const t = target(S, i)
    if (Math.abs(me.x - t.x) < 1.25 && Math.abs(me.y - t.y - HY) < 1.25) touch = i
  }
  const was = {
    wraps: q.wraps,
    choice: q.choice,
    bits: q.bits,
    nest: q.nest,
    energy: q.energy,
    freeze: q.freeze,
    turn: q.lastTurn,
    anchors: q.anchors.join(),
  }
  let threshold = false
  if (q.rule === 'scale' && touch !== undefined && touch < 2 && !x.nest.includes(touch)) {
    x.nest.push(touch)
    threshold = true
  } // prettier-ignore
  if (q.rule === 'scale' && P.sup !== null) {
    // The twin of the present shelf is the next stable one.
    const i = S.geo.plats.findIndex((p) => p.key === P.sup)
    const to = S.geo.plats[i + 1]
    if (i > 0 && to) q.portal = { x: (to.x0 + to.x1) / 2, y: to.y - S.geo.top + HY + 0.02 }
  }
  if (me.y > -10) x.cross = true
  const cross = q.rule === 'fold' && me.y <= -49 && x.cross && q.wraps < 2
  const sweepFree = (to: { x: number; y: number }) =>
    q.rule !== 'branch' ||
    !R.foes.some((f) => hostile(S, f) && hitLine(box(f.x, f.y, 1.4, 1.4), P.x, P.y, to.x, at(S, to.y), 1.2))
  const trail = q.trail
  if (q.rule === 'memory') {
    // Recall sees only verified standing poses.
    q.trail = []
    for (let i = 0; i + 2 < a.safe.length; i += 3)
      if (R.act - a.safe[i + 2]! <= 240) q.trail.push({ x: a.safe[i]!, y: a.safe[i + 1]! - S.geo.top })
    if (!q.trail.length) q.trail.push({ x: 0, y: -4 + HY + 0.02 })
  }
  const r = evolve(q, {
    at: me, face: P.face, threshold, cross, trigger: fire && !(q.rule === 'void' && me.y > -2 - HY), safe: (p) => fits(S, p.x, at(S, p.y)) && sweepFree(p),
    ...(touch === undefined ? {} : { touch }),
  }) // prettier-ignore
  if (q.rule === 'memory') {
    trail.push({ ...me })
    if (trail.length > 240) trail.shift()
    q.trail = trail
  }
  if (r.destination) {
    const v = [P.vx, P.vy] as const
    warp(S, r.destination.x, at(S, r.destination.y))
    if (cross) {
      x.cross = false
      P.vx = q.freeze > q.time ? v[0] : -v[0]
      P.vy = v[1]
      R.cam = R.pcam = P.y - 3
      say(S, 'wrap', P.x, P.y, q.wraps)
      if (q.freeze > q.time) got(S, x, 2)
    } else {
      P.vx = P.vy = 0
      if (q.rule === 'branch') x.season = x.season < 0 ? 1 : 1 - x.season
      if (q.rule === 'scale') q.portal = null
      R.cam = R.pcam = clamp(R.cam, P.y - 6, P.y + 6)
    }
  }
  if (fire)
    if (r.spent) {
      say(S, `power.${x.id}`, P.x, P.y, q.energy)
      x.anchorUse++
    } else say(S, 'power.fail', P.x, P.y, q.energy)
  if (q.choice !== was.choice) {
    x.season = q.choice
    say(S, 'season', P.x, P.y, x.season)
  }
  if (q.bits !== was.bits) say(S, `law.${q.bits & ~was.bits}`, P.x, P.y, q.bits)
  if (q.nest !== was.nest) say(S, 'nest', P.x, P.y, q.nest)
  if (q.rule === 'watch' && q.anchors.join() !== was.anchors) {
    say(S, 'anchors')
    x.fired = 0
    if (x.n === 0) got(S, x)
  }
  LAW[q.rule]?.(S, x, r, touch, was.freeze)
  unlock(S, x)
}

type Result = ReturnType<typeof evolve>
const hazard = (S: S, o: { x: number; y: number; vx?: number; vy?: number; art: string; w?: number; life?: number; parry?: boolean }) =>
  addShot(S, {
    src: o.art, art: o.art, form: 'ball', x: o.x, y: o.y, vx: o.vx ?? 0, vy: o.vy ?? 0, w: o.w ?? 0.6, h: o.w ?? 0.6, life: o.life ?? 480, dmg: 1,
    parry: o.parry ?? false, soft: o.parry ?? false, boss: false, from: '',
  }) // prettier-ignore

const LAW: Record<string, (S: S, x: FloorX, r: Result, touch: number | undefined, froze: number) => void> = {
  fold(S, x) {
    const { R } = S
    const q = x.q
    if (x.n >= 2) {
      // The wisp belongs to the second orientation.
      if (q.wraps < 1) {
        R.foes = R.foes.filter((f) => f.ord !== x.ord)
        S.room.spawn = S.room.spawn.map((v) => (v === 2 ? 2 : 0))
      } else if (!x.fired) {
        x.fired = 1
        populate(S, x.ord)
      }
    }
    if (q.wraps === 2 && !x.plate) {
      x.plate = 1
      x.clean = true
    }
    if (q.wraps === 2 && S.P.sup === bottom(S).key) {
      if (x.n === 0 || x.n === 2 || (x.n === 1 && x.got & 2) || (x.n === 3 && x.clean)) got(S, x)
    }
  },
  branch(S, x, _r, touch) {
    const { P } = S
    const q = x.q
    if (x.season < 0) return
    if (x.n === 0) got(S, x)
    const me = local(S)
    for (let i = 0; i < 3; i++) {
      const p = blossom(S, i, x.season)
      if (Math.hypot(me.x - p.x, me.y - p.y) < 1.3 && !(x.pollen & (1 << (i + 3 * x.season)))) {
        x.pollen |= 1 << (i + 3 * x.season)
        say(S, 'pollen', P.x, P.y)
      }
      // Thorns fire only in autumn. Spring keeps the same vines asleep.
      if (x.season === 1 && x.n >= 2 && q.time % 240 === 80 * i + 60) say(S, 'thorn.warn', -6, at(S, p.y), 45)
      if (x.season === 1 && x.n >= 2 && q.time % 240 === (80 * i + 105) % 240)
        hazard(S, { x: -6, y: at(S, p.y), vx: P.x > -6 ? 9 : -9, art: 'thorn', life: 200, parry: true })
    }
    if (x.n === 1 && x.anchorUse && x.pollen) got(S, x)
    if (x.n === 2 && x.pollen >= 8) got(S, x)
    if (x.n === 3 && x.pollen & 7 && x.pollen >> 3) got(S, x)
    void touch
  },
  scale(S, x) {
    const q = x.q
    if (x.n === 0 && q.nest >= 1) got(S, x)
    if (x.n === 1 && q.portal) got(S, x)
    if (x.n === 2 && q.nest === 2) got(S, x)
    if (x.n === 3 && q.nest === 2 && x.anchorUse) got(S, x)
  },
  law(S, x, r) {
    const { P, R } = S
    const q = x.q
    if (r.wind && P.sup === null && !P.dash && !P.hook) P.x = clamp(P.x + 3 / 120, -S.half + HX, S.half - HX)
    if (r.ink) {
      if (q.time % 240 === 180) for (const s of [-5, 5]) say(S, 'ink.warn', s, S.geo.top - 1, 60)
      if (q.time % 240 === 0)
        for (const s of [-5, 5]) hazard(S, { x: s, y: S.geo.top - 0.5, vy: -11, art: 'inkfall', w: 0.7, life: 620 })
    }
    if (r.mirror && !x.door && P.y < bottom(S).y - 1.2 && sign(P.x) !== realDoor(x)) {
      x.door = true
      warp(S, 0, at(S, -4) + HY + 0.05)
      P.vx = P.vy = 0
      say(S, 'door.wrong')
    } // prettier-ignore
    if (r.stopShot) {
      if (!x.mark) {
        const near = R.shots.filter((s) => !s.boss && s.wait <= 0).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y))[0]
        if (near && Math.hypot(near.x - P.x, near.y - P.y) < 8) x.mark = near.id
      } // prettier-ignore
    } else x.mark = ''
    if (x.n === 0 && q.bits & 1) got(S, x)
    if (x.n === 1 && q.bits & 2) {
      if (!(q.bits & 1)) x.gate = 1
      if (x.gate) got(S, x)
    }
    if (x.n === 2 && q.bits & 4) got(S, x)
    if (x.n === 3 && q.bits === 7) got(S, x)
  },
  void(S, x, r, _t, froze) {
    const { P } = S
    const q = x.q
    const on = q.freeze > q.time
    if (on && P.g > 0) {
      P.g = -1
      P.sup = null
      P.grace = 0
      P.climbed = false
    } else if (!on && P.g < 0) {
      P.g = 1
      P.sup = null
      P.vy = clamp(P.vy, -8, 8)
      say(S, 'gravity.back')
    }
    void r
    void froze
    if (q.time % 240 === 150) say(S, 'reef.warn', 0, S.P.y, 90)
    if (x.n === 0 && q.time > 240 && P.sup === bottom(S).key) got(S, x)
    if (x.n === 1 && P.g < 0 && P.sup !== null) got(S, x)
    if (x.n === 2 && P.sup === bottom(S).key) got(S, x)
    if (x.n === 3 && P.g < 0 && P.y < bottom(S).y) got(S, x)
  },
  clock(S, x, _r, _t, froze) {
    const { P, R } = S
    const q = x.q
    const on = q.freeze > q.time
    if (on && froze !== q.freeze) {
      const f = R.foes.filter((e) => hostile(S, e) && Math.hypot(e.x - P.x, e.y - P.y) < 8).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y))[0]
      x.mark = f?.id ?? 'hand'
      if (x.mark === 'hand' && x.n === 2) got(S, x)
    } // prettier-ignore
    if (!on) x.mark = ''
    if (x.mark !== 'hand') x.hand += Math.abs(P.x) > 5 ? 1.5 : 0.5
    const side = P.x > 5 ? 2 : P.x < -5 ? 1 : 0
    if (side && !(x.cones & side)) {
      if (!x.cones) x.coneT = q.time
      x.cones |= side
      if (x.cones === 3 && x.n === 3 && q.time - x.coneT <= 480) got(S, x)
    }
    if (x.cones && x.cones !== 3 && q.time - x.coneT > 480) x.cones = 0
    if (P.sup === bottom(S).key && x.n < 2) got(S, x)
  },
  life(S, x, r) {
    const { P, R } = S
    const q = x.q
    for (let i = 0; i < 3; i++) {
      if (x.cocoon[i]! <= 0) continue
      const c = cocoon(S, i)
      if (x.n >= 2)
        R.shots = R.shots.filter((s) => {
          if (s.boss || s.wait > 0 || !hitBall(box(c.x, at(S, c.y), 1.8, 1.8), s.x, s.y, s.w / 2)) return true
          x.cocoon[i]!--
          say(S, x.cocoon[i] ? 'cocoon.hit' : 'cocoon.break', c.x, at(S, c.y))
          return false
        })
    }
    if (q.time % 720 === 660) say(S, 'life.warn', P.x, P.y, 60)
    // The echo and the courier press the same plate.
    const t = target(S, 1)
    const press = (p: { x: number; y: number }) => Math.abs(p.x - t.x) < 1 && Math.abs(p.y - t.y - HY) < 0.6
    if (r.ghost && press(r.ghost)) {
      if (x.gate <= 0) say(S, 'plate', t.x, at(S, t.y))
      x.gate = 360
      x.plate = 1
    } else if (press(local(S)) && P.sup !== null) x.gate = Math.max(x.gate, 24)
    if (x.gate > 0) x.gate--
    const d = target(S, 2)
    if (x.n === 1 && x.gate > 0 && x.plate && Math.hypot(local(S).x - d.x, local(S).y - d.y - HY) < 1.4) got(S, x)
    if (P.sup === bottom(S).key) {
      if (x.n === 2 && x.cocoon[1] > 0) got(S, x)
      if (x.n === 3 && x.cocoon.every((v) => v > 0)) got(S, x)
    }
  },
  paint(S, x, r) {
    const { P } = S
    const q = x.q
    const pad = springPad(S)
    if (q.bits & 1 && P.sup === pad.key && Math.abs(P.x - pad.x) < 1.1 && P.landT >= 12 && !P.atk) {
      P.vy = P.g * 17
      P.sup = null
      P.grace = 0
      P.cut = false
      say(S, 'spring', P.x, P.y)
    }
    if (q.bits & 2 && Math.abs(P.x) > 11.6 && P.sup === null && !(S.fr.y < -57)) P.draft = Math.max(P.draft, 2)
    if (r.merged) x.plate = 1
    if (r.merged && q.freeze - q.time === 90) say(S, 'merge.warn', P.x, P.y, 90)
    if (x.n === 0 && q.bits & 1) got(S, x)
    if (x.n === 1 && q.bits & 2 && q.bits & 4) got(S, x)
    if (x.n === 2 && x.plate) got(S, x)
    if (x.n === 3 && q.bits === 7 && P.sup === bottom(S).key) got(S, x)
  },
  memory(S, x, _r, _t) {
    const { R, P } = S
    const me = local(S)
    const row = target(S, 1).y
    // The loom records this segment. It decides the shelves and the chute of the next one.
    for (const e of S.ev) {
      if (e.kind === 'jump' && e.id !== 'drop' && e.id !== 'hook') {
        x.jumps++
        if (x.jumps <= 3) say(S, 'loom.shelf', P.x, P.y, x.jumps)
      } else if (e.kind === 'dash' && ++x.dashes === 1) say(S, 'loom.chute', P.x, P.y)
    }
    if (x.n === 0 && x.jumps > 0) got(S, x)
    if (x.n === 1 && P.dash && Math.abs(me.y - row - HY) < 2.6 && Math.abs(P.x) < 0.6) got(S, x)
    if (x.n === 2 && x.anchorUse) got(S, x)
    if (x.n === 3) {
      if (x.keys.length >= 6) got(S, x)
      else if (x.q.time % 240 === 1 && R.foes.filter((f) => hostile(S, f) && f.ord === x.ord).length < 2) {
        // The loom keeps weaving targets until six different attacks have landed.
        const t = target(S, 1)
        spawnFoe(S, { kind: 'sentinel', x: t.x, sy: at(S, t.y), ord: x.ord, tag: 'loom', seq: 0, summon: true })
      }
    }
  },
  watch(S, x) {
    const q = x.q
    x.fired++
    if (q.freeze <= q.time && q.time - q.lastTurn === 60) say(S, 'pupil', 0, S.P.y, 60)
    if (x.n === 1 && x.fired >= 480) got(S, x)
    if (x.n === 2 && x.anchorUse) got(S, x)
    if (x.n === 3 && S.P.sup === bottom(S).key) got(S, x)
  },
}
export const springPad = (S: S) => {
  const p = S.geo.plats[1]!
  return { key: p.key, x: p.x0 + p.x1 > 0 ? p.x0 + 1.4 : p.x1 - 1.4, y: p.y }
}

/** Opens a hidden entrance the first time its challenge is met. */
function unlock(S: S, x: FloorX) {
  if (x.n !== 3) return
  const { R, G, P } = S
  const k = G.af!
  const b = D.bosses.find((v) => v.world === x.id)
  if (!b || k.hidden.includes(b.id)) return
  const landed = P.sup === bottom(S).key
  const q = x.q
  const ok = canFight(b.id, k.p, {
    loop: loopOf(R.ord), clean: x.clean && q.wraps === 2 && landed,
    books: q.rule === 'law' ? [1, 2, 4].filter((v) => q.bits & v).length : 0, voidExit: q.rule === 'void' && P.g < 0 && P.y < bottom(S).y - 3,
    cocoons: q.rule === 'life' && landed ? x.cocoon.filter((v) => v > 0).length : 0, variety: q.rule === 'memory' ? x.keys.length : 0,
  }) // prettier-ignore
  if (!ok) return
  push(k.hidden, b.id)
  say(S, `hidden.${b.id}`, P.x + 4, P.y)
}

/** Rewrites the supports of a floor according to its law. */
export function floorSups(S: S, out: Sup[]) {
  const a = S.R.af!
  for (const { g, s } of S.near) {
    const f = floorId(g.room.id)
    if (!f) continue
    const x = a.fx?.ord === s.ord ? a.fx : null
    const rule = WORLD[f.id]!.rule
    if (rule === 'watch') {
      const xs = x ? x.q.anchors : [-7, 7, -7, 7]
      for (const p of out) {
        if (p.ord !== s.ord || p.i < 1 || p.i > 4) continue
        const w = (p.x1 - p.x0) / 2
        p.x0 = Math.max(-14, xs[p.i - 1]! - w)
        p.x1 = Math.min(14, xs[p.i - 1]! + w)
      }
      continue
    }
    if (!x) continue
    const q = x.q
    // The floor may be the neighbour of the present room.
    const T = { geo: g } as S
    const add = (k: string, x0: number, x1: number, y: number, mat = 'arch') =>
      out.push({ key: `${s.ord}:${k}`, x0: Math.max(-14, x0), x1: Math.min(14, x1), y: g.top + y, mat, ord: s.ord, i: 300 }) // prettier-ignore
    if (rule === 'void') {
      const phase = Math.floor(q.time / 240) % 2
      for (let i = out.length - 1; i >= 0; i--) {
        const p = out[i]!
        if (p.ord === s.ord && p.i >= 2 && p.i <= 5 && !reefSolid(p.i, phase)) out.splice(i, 1)
      }
      if (S.P.g < 0) for (const y of [-2, -40]) add(`rail${y}`, -14, 14, y, 'rail')
    } else if (rule === 'life') {
      if (Math.floor(q.time / 720) % 3 === 0)
        for (let i = 0; i < 3; i++) {
          const c = cocoon(T, i)
          if (x.cocoon[i]! > 0) add(`bud${i}`, c.x - 1.5, c.x + 1.5, c.y)
        }
    } else if (rule === 'paint') {
      if (q.freeze > q.time) {
        const [b, c] = [target(T, 0), target(T, 1)]
        add('merge', Math.min(b.x, c.x), Math.max(b.x, c.x), Math.max(b.y, c.y))
      }
    } else if (rule === 'memory') {
      const jumps = Math.floor(x.resets / 10)
      if (q.layout & 2) add('bridge', -3, 3, -14.5)
      for (let k = 0; k < jumps; k++) add(`shelf${k}`, -1.5, 1.5, -21.5 - 7 * k)
      if (x.resets % 10) {
        // One recorded dash opens a chute through the lower shelf.
        const i = out.findIndex((p) => p.ord === s.ord && p.i === g.plats.length - 1)
        const p = out[i]
        if (p) out.splice(i, 1, { ...p, x1: -2 }, { ...p, x0: 2 })
      }
    }
  }
}
export const reefSolid = (i: number, phase: number) => (i + phase) % 2 === 0

export function floorHooks(S: S): { id: string; x: number; y: number }[] {
  const x = S.R.af!.fx
  if (!x || x.ord !== S.R.ord) return []
  if (x.q.rule === 'clock' && x.mark === 'hand') return hands(x.n).map((h, i) => ({ id: `${x.ord}:hand${i}`, x: h.x, y: at(S, h.y) }))
  return []
} // prettier-ignore
export function floorSprings(S: S): { x: number; y: number; use: () => void }[] {
  const x = S.R.af!.fx
  if (!x || x.ord !== S.R.ord || x.q.rule !== 'life' || Math.floor(x.q.time / 720) % 3 !== 2) return []
  return [0, 1, 2].flatMap((i) => {
    if (x.cocoon[i]! <= 0) return []
    const c = cocoon(S, i)
    return [{ x: c.x, y: at(S, c.y), use: () => void (x.n === 0 && got(S, x)) }]
  })
}
/** Contacts created by the floor itself. */
export function floorHurts(S: S, list: Contact[]) {
  const x = S.R.af!.fx
  if (!x || x.ord !== S.R.ord || x.q.rule !== 'clock' || x.mark === 'hand') return
  for (const h of hands(x.n)) {
    const a = (x.hand / HAND) * Math.PI * 2
    const y = at(S, h.y)
    threaten(S, list, (b: Box) => hitLine(b, h.x, y, h.x + Math.cos(a) * 4, y + Math.sin(a) * 4, 0.35), {
      id: 'hand', dmg: 1, x: h.x, y, parry: false, kind: 'world',
    }) // prettier-ignore
  }
}
/** How fast enemies and shots run here, and who is held still. */
export function floorRate(S: S): { rate: number; held: (f: Foe) => boolean; still: (q: Shot) => boolean } {
  const x = S.R.af!.fx
  if (!x || x.ord !== S.R.ord) return { rate: 1, held: () => false, still: () => false }
  if (x.q.rule === 'clock') return { rate: Math.abs(S.P.x) > 5 ? 1.5 : 0.5, held: (f) => f.id === x.mark, still: () => false }
  if (x.q.rule === 'law') return { rate: 1, held: () => false, still: (q) => q.id === x.mark }
  return { rate: 1, held: () => false, still: () => false }
} // prettier-ignore
/** Side entrance on the lower shelf of the last floor, 4 units right of the exit. */
/** Where a hidden guardian waits whose condition is not met yet. Only the lantern of six letters shows it. */
export function hiddenSign(S: S): { id: string; x: number; y: number } | null {
  const x = S.R.af!.fx
  if (!x || x.ord !== S.R.ord || x.n !== 3) return null
  const b = D.bosses.find((v) => v.world === x.id)
  return b && !S.G.af!.hidden.includes(b.id) ? { id: b.id, x: 4, y: bottom(S).y } : null
}
export function floorDoor(S: S): { id: string; x: number; y: number } | null {
  const x = S.R.af!.fx
  if (!x || x.ord !== S.R.ord || x.n !== 3) return null
  const b = D.bosses.find((v) => v.world === x.id)
  return b && S.G.af!.hidden.includes(b.id) ? { id: b.id, x: 4, y: bottom(S).y } : null
}
export { ensureRoom, emit, hitBox }
