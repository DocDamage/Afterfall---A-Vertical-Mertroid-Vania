import { BIT } from '../input/frame.ts'
import type { Contact } from '../sim/combat.ts'
import { addSoul, clamp, credit, DT, emit, HX, HY, type S } from '../sim/kit.ts'
import { detach, type Intent } from '../sim/player.ts'
import { kit, type Keys, type Row, type World } from './kit.ts'
import { carry, mirror, settle, shelve } from './mobs.ts'
import { depthOf, heightOf, holds, micro, pose, rowNear, standOn } from './rows.ts'
import { circleAt, gateFrom, inShaft, put, rowOf, starts, supKey, tell } from './state.ts'
import type { Chart, Dive } from './types.ts'

const { Descent, Journey, Campaign, Abyss, Matter, Omens, Life, Flow, Fluid } = kit
/** Gravity is a little stronger here than in the kit. The same launch still reaches the same height. */
const LAUNCH = Math.sqrt(38 / 34)
/** The courier of the kit runs 12 m/s, this one 9. Pushes and thresholds shrink by the same share. */
const PACE = 9 / 12
/** A steady push of the kit works against its strong grip. This is what is left of it, per tick. */
const DRIFT = ((1 - 0.19) / 0.19) * PACE * DT
/** Stronger changes of speed are blows and not wind. */
const BLOW = 6
const NOTES = 10

interface Now { keys: Keys; hurt: boolean; why: string; x: number; y: number; launched: boolean; act: number } // prettier-ignore
const ticks = new WeakMap<object, Now>()
/** What the shaft noted in this tick. On the road a stretch may have taken the tick, and then older notes are worthless. */
const nowOf = (S: S) => {
  const now = ticks.get(S.P)
  return now && (now.act === S.R.act || !S.R.af!.ab!.sin?.road) ? now : undefined
}

function read(S: S, a: Dive): Keys {
  const { P, fr } = S
  const pressed = fr.pressed | P.pend
  const down = fr.y < -57
  const jump = (pressed & BIT.jump) !== 0
  const k = P.atk
  const live = !!k && k.t >= S.C.moves[k.key]!.windup
  const hit = live && !a.live
  a.live = live
  const drop = jump && down
  return {
    hit, use: (pressed & BIT.interact) !== 0, jump: jump && !drop, drop, hold: ((fr.held | pressed) & BIT.interact) !== 0,
    near: (pressed & BIT.near) !== 0, far: (pressed & BIT.far) !== 0, flood: (pressed & BIT.flood) !== 0,
  } // prettier-ignore
}

/** Copies the courier into the kit. Its axis points down and starts at the feet. */
function enter(S: S, a: Dive) {
  const { P, R, st } = S
  const s = a.s
  const was = s.on
  s.x = P.x
  s.y = depthOf(P.y)
  s.vx = P.vx
  s.face = P.face
  s.flash = Math.max(0, P.inv)
  s.hits = Math.max(0, st.maxHp - R.hp)
  s.on = rowOf(P.sup)
  if (s.on !== null && was !== s.on) touch(S, a, s.on)
  s.v = P.sup !== null ? 0 : -P.vy
}
/** Feet meet a row. */
function touch(S: S, a: Dive, n: number) {
  const s = a.s
  const r = pose(s, n)
  s.v = a.fall
  const pool = s.back ? r : Flow.wet(s, r)
  if (pool?.pool) splash(s, pool, 'land')
  if (r.kind === 'return' || r.kind === 'trial') {
    if (s.back) tell(S, 'cross', S.P.x, S.P.y, 0)
    s.back = false
    s.plane = null
  }
  s.v = 0
}
function splash(s: World, r: Row, action: string) {
  s.splashes.push({ tick: s.tick, n: r.n, x: s.x, action, power: Fluid.impact(s, r, action), kind: r.pool! })
}

/** One tick of the shaft: its liquids, substances, set pieces and signs. Runs before the creatures move. */
export function world(S: S, list: Contact[]) {
  const w = inShaft(S)
  if (!w) return
  const { a, k } = w
  const { P } = S
  const s = a.s
  const keys = read(S, a)
  const now: Now = { keys, hurt: false, why: '', x: P.x, y: P.y, launched: false, act: S.R.act }
  ticks.set(P, now)
  if (s.crossing) return void pass(S, a, now)
  enter(S, a)
  const old = { on: s.on, v: s.v, hits: s.hits, armor: s.armor ?? 0, lane: Journey.lane(s), notes: s.soundEvents.length }
  const count = counts(s)
  const hurt = (q: World) => {
    if (q.flash > 0) return
    now.hurt = true
  }
  s.prev = { flood: keys.flood }
  s.tick++
  while (s.splashes.length && s.tick - s.splashes[0]!.tick >= 90) s.splashes.shift()
  if (s.attack) s.attack--
  if (keys.hit) s.attack = 26
  const was = mirror(S, a)
  let push = 0
  a.drag = 1
  /** Runs a part of the kit and splits its answer into wind and blows. */
  const run = (f: () => void, keep = 1) => {
    const v = s.vx
    f()
    const d = s.vx - v * keep
    s.vx = v
    if (Math.abs(d) > BLOW) P.vx = s.vx = clamp(micro(v + d * PACE), -20, 20)
    else push += d
  }
  run(() => Omens.step(s, keys, hurt))
  if (s.secret) {
    s.secret = false
    a.door = -2
  }
  if (Journey.cross(s, keys)) {
    settle(S, a, was)
    write(S, k, s, count)
    return void begin(S, a)
  }
  const floor = s.on === null ? null : pose(s, s.on)
  Flow.step(s, floor, keys.use)
  life(s, floor, keys, hurt, run)
  // The torn curtain of one row slows a body that walks through it.
  const veil = !!floor && !s.back && (floor.n - starts[floor.i]!) % 50 === 23 && !s.sites[floor.n]?.cut && !keys.hit && Math.abs(s.x - Descent.rowAt(floor.n).x) < 1
  if (veil) a.drag *= 0.4
  run(() => Journey.tick(s, floor, keys, hurt), veil ? 0.4 : 1)
  if (floor && !s.back && s.on !== null) {
    Campaign.mark(s, floor, keys)
    const crowd = floor.vision === 1 && s.vx < -5 && !s.sites[floor.n]?.resolved
    if (crowd) a.drag *= 0.35
    if (floor.vision >= 0) run(() => Abyss.step(s, floor, keys, hurt), crowd ? 0.35 : 1)
    if (Matter.active(floor.n)) run(() => Matter.step(s, floor, keys, hurt))
  }
  if (floor) {
    const at = pose(s, floor.n)
    const before = pose(s, floor.n, s.tick - 1)
    if (s.on !== null) {
      P.x = clamp(P.x + at.x - before.x, -S.half + HX, S.half - HX)
      P.y = heightOf(at.y)
    }
    if (keys.use && floor.kind === 'mirror') {
      s.back = !s.back
      s.plane = s.back ? 1 : null
    }
    if (keys.hit && floor.kind === 'fracture') {
      s.broken.push(floor.n)
      s.on = null
      s.v = 28
      s.chute = Math.min(floor.n + 7, s.gate)
      tell(S, 'break', at.x, -at.y)
    }
    if (floor.kind === 'fang' && s.tick % 300 > 250 && Math.abs(P.x - at.x) < 1) hurt(s)
    if (floor.kind === 'wind') push += 0.04 / DRIFT
  }
  liquid(s, a, floor, keys)
  settle(S, a, was)
  leave(S, a, now, old.on, old.v, push, list)
  // Healing, plates and new lines in the chronicle.
  if (s.hits < old.hits) {
    S.R.hp = Math.min(S.st.maxHp, S.R.hp + Math.ceil(old.hits - s.hits))
    tell(S, 'heal')
  }
  s.armor = clamp(s.armor ?? 0, 0, 7)
  if (s.armor > old.armor) tell(S, 'armor', P.x, P.y, s.armor)
  else if (s.armor < old.armor && s.flash === 65) emit(S, 'hurt', 'barrier', P.x, P.y, 0)
  if (Journey.lane(s) !== old.lane) tell(S, 'cross', P.x, P.y, Journey.lane(s))
  write(S, k, s, count)
  const { ending } = s.chronicle.deeds
  if (keys.use && floor && Campaign.at(floor.n).story === 6 && typeof ending === 'string') put(k.ends, ending)
  shelve(S, a)
  carry(S, a)
  rest(s)
  s.soundEvents = s.soundEvents.slice(-NOTES)
  if (!s.mute) for (const c of s.soundEvents) if (c.tick === s.tick) tell(S, `cue.${c.key}`, P.x, P.y, Math.round(c.gain * 100))
} // prettier-ignore

type Counts = Record<'solved' | 'events' | 'kept' | 'seen', number>
const counts = (s: World): Counts => {
  const b = Campaign.memory(s)
  return { solved: b.solved.length, events: b.events.length, kept: b.fragments.length, seen: b.seen.length }
}
/** Copies new lines of the chronicle of this descent into the durable one. */
function write(S: S, k: Chart, s: World, was: Counts) {
  const b = s.chronicle
  for (const id of b.solved.slice(was.solved)) solved(S, k, id)
  for (const id of b.events.slice(was.events)) {
    if (put(k.omens, id)) tell(S, `omen.new:${id}`)
    tell(S, `omen:${id}`)
  }
  for (const j of b.seen.slice(was.seen)) if (put(k.seen, j)) tell(S, `relic.seen:${j}`)
  for (const j of b.fragments.slice(was.kept)) kept(S, k, j, b.deeds.ending)
  for (const key of Object.keys(b.deeds)) if (key.startsWith('lock') && put(k.locks, Number(key.slice(4)))) tell(S, 'lock')
} // prettier-ignore

/** The features of nearby rows. The creatures fight by the rules of the game, so the kit does not see them here. */
function life(s: World, floor: Row | null, k: Keys, hurt: (s: World) => void, run: (f: () => void) => void) {
  const list = s.foes
  const spent = new Set(Object.keys(s.sites).filter((n) => s.sites[n]!.spent))
  s.foes = []
  const grab = (s.grab ?? 0) > 1 && !k.jump && !k.drop && !k.hit
  const v = s.vx
  if (grab) s.vx = 0
  run(() => Life.step(s, floor, k, hurt))
  if (grab) s.vx = v
  s.foes = [...list, ...s.foes]
  // A gas lantern takes everyone near it along.
  for (const n of Object.keys(s.sites)) {
    if (!s.sites[n]!.spent || spent.has(n)) continue
    const r = Descent.rowAt(Number(n))
    if (r.feature === 'gas') for (const m of list) if (Math.hypot(m.x - r.x, m.y - r.y) < 6) m.health = 0
  }
}

/** Pools slow, carry and splash. */
function liquid(s: World, a: Dive, floor: Row | null, k: Keys) {
  const wet = s.back ? floor : Flow.wet(s, floor)
  const pool = wet?.pool
  Fluid.step(s, wet)
  const sink = clamp(Fluid.depth(s, wet, s.x), 0, 0.5)
  if ((s.grab ?? 0) > 0) a.drag = Math.min(a.drag, 0.09)
  if (pool === 'mud') a.drag = Math.min(a.drag, Math.max(0.3, (5 - 5 * sink) / 12))
  else if (pool === 'slime') a.drag = Math.min(a.drag, 8 / 12)
  if (floor && !s.back) {
    // Steady speed under the friction of the substance, as a share of free running.
    const v = s.vx
    s.vx = 1
    Matter.drag(s, floor)
    const m = s.vx
    s.vx = v
    if (m < 1) a.drag = Math.min(a.drag, (m * 0.19) / (1 - 0.81 * m))
  }
  a.wet = pool && s.on !== null ? (pool === 'mud' ? `mud:${sink.toFixed(3)}` : pool) : ''
  if (wet && pool && (k.jump || k.hit || k.drop || (Math.abs(s.vx) > 1 && s.tick % 21 === 0)))
    splash(s, wet, k.jump ? 'jump' : k.hit ? 'strike' : 'step')
}

/** Liquids rest on whole micrometres. Their waves would carry a differing last digit on for minutes. */
function rest(s: World) {
  for (const f of Object.values(s.fluids ?? {}))
    for (let j = 0; j < f.h.length; j++) {
      f.h[j] = micro(f.h[j]!)
      f.v[j] = micro(f.v[j]!)
    }
  if (!s.flow) return
  for (const d of s.flow.drops) for (const k of ['x', 'vx', 'vy', 'volume']) if (typeof d[k] === 'number') d[k] = micro(d[k]) // prettier-ignore
  for (const b of Object.values(s.flow.basins)) for (const k of ['blood', 'slime', 'mud', 'charge'] as const) b[k] = micro(b[k]) // prettier-ignore
  s.flow.drained = micro(s.flow.drained)
  s.flow.added = micro(s.flow.added)
}

/** Copies what the kit did back into the courier. */
function leave(S: S, a: Dive, now: Now, on: number | null, v: number, push: number, list: Contact[]) {
  const { P } = S
  const s = a.s
  if (Math.abs(s.x - now.x) > 1e-9) {
    P.x = clamp(micro(s.x), -S.half + HX, S.half - HX)
    now.x = P.x
  }
  if (push) P.x = clamp(P.x + micro(push * DRIFT), -S.half + HX, S.half - HX)
  if (on !== null && s.on === null) {
    P.sup = null
    P.grace = 0
    P.y += 0.002 * (s.v < 0 ? 1 : -1)
    P.cut = false
    P.glide = P.fast = 0
    P.slide = null
    P.small = false
    if (P.dash) P.dash = null
    now.launched = true
  }
  if (Math.abs(s.v - v) > 1e-9 && s.on === null) {
    P.vy = clamp(micro(-s.v * (s.v < 0 ? LAUNCH : 1)), -28, 30)
    if (s.v < 0) P.air = Math.max(P.air, S.st.dashes)
  }
  P.inv = Math.max(P.inv, s.flash)
  if (now.hurt) list.push(wound(S))
  if (s.chute && s.y >= s.chute * 5) s.chute = 0
  if (P.sup === null) meet(S, s)
}
const wound = (S: S, id = 'abyss'): Contact => ({
  id, dmg: 1, x: S.P.x - S.P.face * 0.5, y: S.P.y - HY, parry: false, kind: 'world',
}) // prettier-ignore

/** A shelf that rises through the feet of a falling courier still catches them. */
function meet(S: S, s: World) {
  const { P } = S
  if (P.vy > 0 || P.hook || P.ledge) return
  const feet = depthOf(P.y)
  const at = Math.floor(feet / 5)
  for (let n = Math.max(0, at - 1); n <= at + 1; n++) {
    if (!holds(s, n) || P.drop === supKey(n)) continue
    const r = pose(s, n)
    if (feet <= pose(s, n, s.tick - 1).y + 1e-6 && feet > r.y && feet - r.y < 0.5 && Math.abs(P.x - r.x) < r.w / 2 + HX - 0.01) {
      P.y = heightOf(r.y)
      return
    }
  }
} // prettier-ignore

/** Leaves the main plane or comes back to it. The whole body follows the link. */
function begin(S: S, a: Dive) {
  const { P } = S
  if (P.hook) detach(S)
  P.atk = null
  P.dash = null
  P.slide = null
  P.small = false
  P.ledge = null
  a.live = false
  tell(S, `link:${a.s.crossing?.link ?? 0}`)
  follow(S, a)
}
function pass(S: S, a: Dive, now: Now) {
  const s = a.s
  s.prev = {}
  s.tick++
  now.launched = false
  Journey.cross(s, now.keys)
  follow(S, a)
  shelve(S, a)
  carry(S, a)
  if (!s.crossing) tell(S, 'cross', S.P.x, S.P.y, Journey.lane(s))
}
function follow(S: S, a: Dive) {
  const { P } = S
  const s = a.s
  P.x = clamp(micro(s.x), -S.half + HX, S.half - HX)
  P.y = heightOf(s.y)
  P.vx = P.vy = 0
  P.inv = Math.max(P.inv, 3)
  P.sup = s.crossing ? null : supKey(s.on!)
  if (!s.crossing) P.y = heightOf(pose(s, s.on!).y)
}

/** Moves the courier while a link or a ribbon holds them. Otherwise it only limits the speed. */
export function steer(S: S, I: Intent, inner: () => boolean): boolean {
  const w = inShaft(S)
  const now = w && nowOf(S)
  if (!w || !now) return inner()
  const { P } = S
  const s = w.a.s
  if (s.crossing || s.ride) {
    P.px = P.x
    P.py = P.y
    P.jb = P.ab = P.db = 0
    P.vx = P.vy = 0
    return true
  }
  if (now.launched) {
    // The shelf already threw the courier. The same press must not become a wall kick.
    P.jb = 0
    I.pressed &= ~BIT.jump
  }
  if (inner()) return true
  if (w.a.drag < 1 && P.sup !== null) S.vmax = Math.min(S.vmax ?? 14, Math.max(0.8, 9 * w.a.drag))
  return false
}

/** Runs after the courier moved: weak jumps out of pools, the closed seal and its trial. */
export function after(S: S, list: Contact[]) {
  const w = inShaft(S)
  const now = w && nowOf(S)
  if (!w || !now) return
  const { a, k } = w
  const { P } = S
  const s = a.s
  if (!s.crossing) {
    if (now.keys.jump && a.wet && P.sup === null && P.vy > 12 && !now.launched) {
      P.vy *= a.wet === 'slime' ? 10 / 14 : a.wet.startsWith('mud') ? 1 - (Number(a.wet.slice(4)) * 8) / 14 : 1
      a.wet = ''
    }
    // Nothing passes a closed seal, whatever carries the courier.
    if (
      !s.ride &&
      s.gate < 6000 &&
      depthOf(P.y) > s.gate * 5 + 0.03 &&
      circleAt(rowNear(depthOf(P.y))) === circleAt(s.gate)
    ) {
      const keep = P.vx
      standOn(S, s.gate, P.x)
      P.vx = keep
    }
    if (s.gate < 6000) trial(S, a, k, now, list)
  }
  if (P.sup === null) a.fall = Math.max(0, -P.vy)
  // The picture moves from where the last tick left the courier, belts and lifts included.
  P.px = now.x
  P.py = now.y
}

/** Gates of the nine circles. Each one asks for its own act. */
function trial(S: S, a: Dive, k: Chart, now: Now, list: Contact[]) {
  const { P } = S
  const s = a.s
  const n = s.gate
  const r = Descent.rowAt(n)
  if (r.kind !== 'trial') return
  const y = depthOf(P.y)
  if (!s.ride && (y < r.y - 3.5 || y > r.y + 0.5)) return
  s.age++
  const { hit, jump, use, hold } = now.keys
  const i = r.i
  const p = Descent.phase(s)
  const at = Descent.targets(i, n)
  const x = P.x
  const near = (t: number | undefined) => t !== undefined && Math.abs(x - t) < 2
  const on = P.sup === supKey(n)
  const hurt = () => void (P.inv <= 0 && list.push(wound(S)))
  const was = s.progress
  let win = false
  switch (i) {
    case 0:
      at.forEach((t, j) => {
        if (hit && near(t)) s.progress |= 1 << j
      })
      win = s.progress === 3
      break
    case 1:
      if (hold) {
        s.ride++
        P.x = s.x = micro(9 * Math.sin(s.ride / 75))
        s.y = micro(r.y - 3 * (1 - Math.cos(s.ride / 75)) - 0.02)
        P.y = heightOf(s.y)
        P.vx = P.vy = 0
        P.sup = null
        P.atk = null
        P.dash = null
        P.slide = null
        P.small = false
        if (P.hook) detach(S)
      } else if (s.ride) {
        win = x > at[0]!
        s.ride = 0
      }
      break
    case 2:
      win = hit && near(0) && p < 160
      break
    case 3:
      s.progress = near(at[0]) && on ? Math.min(120, s.progress + 1) : Math.max(0, s.progress - 2)
      win = s.progress === 120
      break
    case 4:
      if (Math.abs(Descent.wave(s) - x) < 0.65) {
        win = y < r.y - 1
        if (!win) hurt()
      }
      break
    case 5:
      if (hit) s.progress = near(at[s.progress]) ? s.progress + 1 : 0
      win = s.progress === 3
      break
    case 6:
      win = hit && near(0) && p >= 220 && p < 305
      if (p >= 305 && near(0)) hurt()
      break
    case 7:
      if (use && near(0)) s.back = !s.back
      win = s.back && hit && near(at[0])
      break
    case 8:
      if (x < -6 && on) s.progress = Math.round((180 - r.region.zone * 7) / PACE)
      else if (s.progress) s.progress--
      win = s.progress > 0 && jump && x > 4 && P.vx > 8 * PACE
  }
  if (i !== 3 && i !== 8 && s.progress > was) tell(S, 'answer', x, P.y, s.progress)
  if (win) unseal(S, a, k)
}
/** Opens the present seal and moves on to the next one. */
export function unseal(S: S, a: Dive, k: Chart) {
  const { P, R, G } = S
  const s = a.s
  const n = s.gate
  const r = Descent.rowAt(n)
  s.cleared.push(n)
  s.back = false
  s.plane = null
  P.inv = Math.max(P.inv, 42)
  s.progress = s.age = s.ride = 0
  s.gate = gateFrom(n + 1)
  if (n > k.seals[r.i]!) k.seals[r.i] = n
  k.opened++
  R.hp = Math.min(S.st.maxHp, R.hp + (r.grand ? S.st.maxHp : 2))
  credit(S, r.grand ? 120 : 30, 0, -r.y + 1)
  addSoul(S, r.grand ? 60 : 25)
  const w = S.geo.room.world
  // The first seal of a circle holds the thread, as its bell did before.
  if (!G.profile.tethers.includes(w)) {
    G.profile.tethers.push(w)
    emit(S, 'unlock', `tether.${w}`)
  }
  emit(S, 'gate', 'open', 0, -r.y)
  tell(S, r.grand ? 'grand' : 'seal', 0, -r.y, s.cleared.length)
}

function solved(S: S, k: Chart, id: number) {
  tell(S, `scene:${id}`)
  if (!put(k.solved, id)) return
  credit(S, 25)
  tell(S, `scene.new:${id}`)
}
function kept(S: S, k: Chart, j: number, end: unknown) {
  if (typeof end === 'string') put(k.ends, end)
  tell(S, `relic:${j}`)
  if (put(k.kept, j)) credit(S, 40)
}
/** Drops memory of rows that lie far behind. */
export function forget(s: World) {
  const n = rowNear(s.y)
  const near = (k: string | number) => Math.abs(Number(k) - n) <= 60
  for (const key of Object.keys(s.sites)) if (!near(key) || !Object.keys(s.sites[key]!).length) delete s.sites[key]
  for (const key of Object.keys(s.routes)) if (!near(key.split('/')[1]!)) delete s.routes[key]
  s.broken = s.broken.filter(near)
  s.tracks = s.tracks.slice(-120)
}
