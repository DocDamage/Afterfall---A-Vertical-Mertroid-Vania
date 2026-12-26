/**
 * Replay the checked-in campaign with the standard gamepad sampler.
 *   node tools/road/descent.ts
 * --plan --new searches for a new route. The search can try multiple actions
 * from a single position. The replay gets only the final presses and commands.
 * All durations use simulation ticks at 120 Hz.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { Sampler } from '../../src/input/devices.ts'
import { GAME_BINDS } from '../../src/app/settings.ts'
import { checkRun } from '../../src/save/shape.ts'
import { readKeep } from '../../src/afterfall/save.ts'
import { geoFor } from '../../src/sim/kit.ts'
import { step as simulate } from '../../src/sim/step.ts'
import { BIT as B, frameFrom } from '../../src/input/frame.ts'
import { newLife } from '../../src/living/state.ts'
import { newVault } from '../../src/unbound/state.ts'
import { newKeep } from '../../src/afterfall/state.ts'
import { newChart, isShaft, rowOf } from '../../src/abyss/state.ts'
import { startRun, newProfile } from '../../src/meta/profile.ts'
import { applyCommand, type Command } from '../../src/meta/commands.ts'
import type { GameState } from '../../src/sim/types.ts'
import type { Item } from '../../src/input/trace.ts'
import type { Stage } from '../../src/abyss/road/types.ts'
import { baseOf } from '../../src/abyss/road/engine.ts'
import { stageHere, stageAtRow } from '../../src/abyss/road/road.ts'
import { clone } from '../../src/world/prover.ts'
import { flying } from '../../src/abyss/arena.ts'
import { FAMILY } from '../../src/unbound/state.ts'
import { C, useCampaignHandling, step, recite, itemsOf, reach, type Knot } from './pilot.ts'
import { fall, rest, drop, leave, stretch } from './campaign.ts'
import { hunt } from './hunt.ts'
import { paths, wings } from '../../src/abyss/road/wings.ts'
import { galleries } from '../../src/abyss/road/galleries.ts'
import { stages } from '../../src/abyss/road/stages.ts'
import { DENS, stops } from '../../src/abyss/road/ways.ts'
import { visitor } from '../../src/abyss/road/visitors.ts'
import {
  exits,
  westSwitch,
  visible,
  thresholds,
  halls,
  refuges,
  cloisters,
  cracks,
  vaults,
  redpost,
  unwritten,
} from '../../src/abyss/road/passages.ts'
useCampaignHandling()
const dir = 'reports/descent/pass/'
mkdirSync(dir, { recursive: true })
const seed = 7
type Place = { G: GameState; items: Item[]; prior: number }
function fresh(): Place {
  const G: GameState = {
    profile: newProfile(),
    run: null,
    af: { ...newKeep(), lw: newLife(true), ub: newVault(true), ab: newChart(true) },
  }
  startRun(C, G, {
    id: 'campaign',
    seed,
    mode: 'campaign',
    start: 0,
    af: { gravity: true, tuning: 3, giants: true, road: true, spine: true },
  })
  return { G, items: [], prior: 0 }
}
const sin = (p: Place) => p.G.run!.af!.ab!.sin!
const road = (p: Place) => sin(p).road!
const atlas = (p: Place) => p.G.af!.ab!.atlas!
const here = (p: Place) => stageHere({ R: p.G.run!, P: p.G.run!.p })
const label = (p: Place) =>
  sin(p).titan
    ? 'giant' + sin(p).titan!.row
    : (here(p)?.id ?? (isShaft(p.G.run!.ord) ? 'row' + Math.round(-p.G.run!.p.y / 5) : 'room' + p.G.run!.ord))
const copy = (p: Place): Place => ({ G: clone(p.G), prior: p.prior, items: [] })
const state = (p: Place) => {
  const R = p.G.run!,
    s = here(p)
  return [
    label(p),
    R.hp,
    R.p.x.toFixed(2),
    (R.p.y - (s ? baseOf(s) : 0)).toFixed(2),
    R.p.sup,
    R.ask,
    R.over,
    R.weapon,
    R.tick,
  ].join(' ')
}
function press(p: Place, m: number, n = 1) {
  const R = p.G.run!
  for (let i = 0; i < n && !R.over; i++) {
    const last = p.items.at(-1)
    if (Array.isArray(last) && last[0] === m && last.length === 2) last[1]++
    else p.items.push([m, 1])
    step(p.G, frameFrom(R.tick + 1, m, p.prior), C)
    p.prior = m
    if (R.ask) break
  }
}
function cmd(p: Place, c: Command) {
  const ans = applyCommand(p.G, c, C)
  if (!ans.ok) throw Error(JSON.stringify([c, ans.why]))
  p.items.push(c)
}
function move(p: Place, x: number, y: number, goal?: (G: GameState) => boolean, act = 'go') {
  const st = here(p)!,
    ty = baseOf(st) + y
  const done = goal ?? ((G: GameState) => Math.hypot(G.run!.p.x - x, G.run!.p.y - ty) < 1.3)
  if (done(p.G)) return
  const q: Knot = { G: p.G, prior: p.prior, score: 0, from: null, segs: [] }
  for (const width of [1, 3, 6]) {
    const h = reach(q, { at: () => [x, ty], done, act }, { width, limit: width === 1 ? 18 : 25, N: 14 })
    if (!h) continue
    p.G = h.G
    p.prior = h.prior
    p.items.push(...itemsOf(h))
    return
  }
  throw Error('cannot reach ' + x + ',' + y + ' from ' + state(p))
}
const dirTo = (dx: number, t = 0.55) => (dx > t ? B.right : dx < -t ? B.left : 0)
function walk(p: Place, x: number, y = 0.8, close = 1.35, limit = 1800) {
  const st = here(p)!,
    by = baseOf(st)
  const R = p.G.run!
  let best = 1e4,
    wait = 0,
    leap = 0
  for (let i = 0; i < limit && !R.over && here(p) === st; i++) {
    const P = R.p,
      dx = x - P.x,
      dy = y + by - P.y,
      d = Math.hypot(dx, dy)
    if (process.argv.includes('--debug') && i % 40 === 0)
      console.log('at', state(p), x, y, P.vx.toFixed(1), P.vy.toFixed(1))
    if (P.ledge) {
      press(p, dy < -2 ? B.down : B.up)
      continue
    }
    if (d < close && !P.stun && !P.dash && (P.sup || y === 21.8)) return
    if (d < best - 0.2) {
      best = d
      wait = 0
    }
    if (Math.abs(dx) < 1.5) leap = 0
    if (++wait > (Math.abs(dx) > 10 ? 550 : 205)) break
    let m = dirTo(dx)
    const enemy = R.foes.find((f) => f.hp > 0 && Math.hypot(f.x - P.x, f.y - P.y) < 3.2)
    if (
      P.sup &&
      P.y - by < 3 &&
      Math.abs(P.x) < 8 &&
      P.x * dx < 0 &&
      Math.abs(dx) > 10 &&
      st.harms.some((h) => Math.abs(h.x) < 5) &&
      leap < 1
    )
      leap = 78
    if (wait > 15 && Math.abs(dx) > 1.5 && P.sup && Math.abs(P.vx) < 1 && !P.stun && leap < 1) leap = 105
    if (leap > 0) {
      if (leap !== 54) m |= B.up | B.jump
      leap--
    } else if (enemy && i % 16 === 1) m = dirTo(enemy.x - P.x, 0) | B.strike
    else if (dy < -1.2 && P.sup && i % 24 < 3) m = B.down | (i % 24 ? B.jump : 0)
    else if (dy > 1.6 && Math.abs(dx) < 11) {
      if (P.sup || P.vy > 2 || !(p.prior & B.jump)) m |= B.jump
      if (dy > 6) m |= B.up
    } else if (dy > 0 && !P.sup && P.vy > 0 && p.prior & B.jump) m |= B.jump
    else if (Math.abs(dx) > 7 && P.sup && P.dashCd === 0 && !(p.prior & B.dash)) m |= B.dash
    press(p, m)
  }
  if (here(p) === st) {
    console.log('climb', x, y, state(p))
    move(p, x, y, (G) => !!G.run!.p.sup && Math.hypot(G.run!.p.x - x, G.run!.p.y - by - y) < 1.55)
  }
}
function bell(p: Place, st: Stage) {
  const R = p.G.run!,
    q = st.switches[0]!,
    d = Math.sign(q.x),
    by = baseOf(st)
  if (st.id.endsWith('.gallery')) {
    const far = -q.x
    walk(p, far, 21.8, 2)
    walk(p, far, 12.8, 1.7)
  }
  for (let t = 0; t < 3200 && !R.over && !road(p).solved.includes(st.id); t++) {
    const P = R.p
    if ((st.c === 6 || st.c === 8) && P.x < -22 && P.x > -33 && P.y - by < 8 && P.sup) {
      press(p, B.right | B.jump, 60)
      press(p, B.right | B.jump | B.dash, 24)
      press(p, B.right, 66)
      continue
    }
    if (P.ledge) {
      press(p, B.down)
      continue
    }
    if (st.c === 2 && P.x > 18 && P.x < 25 && P.y - by < 2 && P.sup) {
      press(p, B.left | B.jump, 60)
      press(p, B.left | B.jump | B.dash, 24)
      press(p, B.left, 52)
      continue
    }
    const f = R.foes.find((f) => f.tag === 'road' && f.hp > 0 && f.x * d > 0 && Math.abs(f.y - by) < 6)
    const dx = (f?.x ?? q.x) - P.x
    let m = dirTo(dx, 1.05)
    if (dx * P.face < 0) m = dirTo(dx, 0)
    if (Math.abs(dx) < 4 && t % 14 === 0) m |= B.strike
    if (
      Math.abs(dx) > 9 &&
      P.sup &&
      P.dashCd === 0 &&
      P.y - by < 7 &&
      !(st.c === 2 && P.x < 31 && P.x > 18) &&
      !((st.c === 6 || st.c === 8) && P.x < -23)
    )
      m |= B.dash
    if (P.y - by > 2.4 && P.sup && t % 30 < 3) m = B.down | (t % 30 ? B.jump : 0)
    press(p, m)
  }
  if (!road(p).solved.includes(st.id))
    throw Error('bell ' + state(p) + ' ' + JSON.stringify(R.foes.map((f) => [f.x, f.y - by, f.hp])))
}
function duel(from: Place) {
  const p = copy(from),
    ord = p.G.run!.ord
  const start = p.G.run!.tick
  const phases: number[] = []
  let seen = -1
  const over = (q: Place) => q.G.run!.ord !== ord || q.G.run!.over || q.G.run!.ask
  const action = (q: Place) => {
    const r = q.G.run!,
      P = r.p,
      b = r.boss,
      a = sin(q).arena
    if (!b || b.mode === 'dead') return dirTo(-P.x, 1) || B.down
    const dx = b.x - P.x,
      dy = b.y - P.y
    let m = dirTo(dx, 0.87)
    if (dx * P.face < 0) m = dirTo(dx, 0)
    if (a && flying(a)) {
      if (Math.abs(dy) > 0.5) m |= dy > 0 ? B.up : B.down
    } else if (dy * P.g > 1.75 && P.sup && r.act % 7 === 0) m |= B.jump
    if (!a && b.mode === 'tell' && b.key === 'slam' && b.n - b.t <= 34) return B.jump | (dx > 0 ? B.left : B.right)
    if (!a && b.mode === 'act' && b.key === 'slam') return B.jump | (P.y > b.y ? B.strike : 0)
    if (ord === 34 && !a && b.key === 'spear' && b.mode === 'act' && b.t < 47) return P.x >= b.lx ? B.right : B.left
    if (ord === 34 && a && a.t % a.cycle! >= 76 && a.t % a.cycle! <= 114) return m | B.jump
    if (!a && b.mode === 'tell' && b.key === 'rush' && b.n - b.t <= 10) return B.parry
    if (dy > 1.6) m |= B.up
    if (dy < -1.6 && !P.sup) m |= B.down
    if (r.act % 12 === 1 && Math.abs(dx) < 4 && Math.abs(dy) < 4) m |= r.soul === 100 ? B.super : B.strike
    return m
  }
  for (let z = 0; z < 900 && !over(p); z++) {
    const r = p.G.run!,
      b = r.boss
    if (b && b.phase !== seen) {
      seen = b.phase
      phases.push(r.tick - start)
    }
    const chunk = (at: number, defense: number, duration: number, extend = 0) => {
      const q = copy(p),
        s = q.G.run!
      let hit = -1
      for (let t = 0; t < 45 + extend && !over(q); t++) {
        const before = s.hp
        let m = action(q)
        if (t >= at && t < at + duration) m = defense
        press(q, m)
        if (hit < 0 && s.hp < before) hit = t
      }
      return { q, hit }
    }
    let { q, hit } = chunk(-1, 0, 0)
    if (hit >= 0) {
      const away = r.p.x > 9 || (r.p.x >= -9 && r.p.x < (b?.x ?? 0)) ? B.left : B.right
      for (const [lead, defense, duration] of [
        [7, B.parry, 11],
        [10, B.stride, 5],
        [8, away | B.dash, 6],
        [19, away, 36],
        [13, B.parry, 18],
        [17, (away === B.left ? B.right : B.left) | B.dash, 8],
        [28, B.jump | away, 38],
      ] as const) {
        const alt = chunk(Math.max(0, hit - lead), defense, duration, hit > 35 ? 12 : 0)
        if (alt.hit < 0) {
          q = alt.q
          break
        }
      }
    }
    if (process.argv.includes('--hits') && q.G.run!.hp < r.hp)
      console.log('damage', r.ord, z, b?.key, b?.mode, b?.t, r.p.x.toFixed(1), r.p.y.toFixed(1), q.G.run!.hp)
    p.G = q.G
    p.prior = q.prior
    p.items.push(...q.items)
  }
  const r = p.G.run!
  console.log(
    'guardian',
    ord,
    r.weapon,
    'seconds',
    (r.tick - start) / 120,
    'phases',
    phases.map((n) => Math.round(n / 120)),
    'hp',
    r.hp,
    'left',
    r.boss?.hp,
    'parries',
    r.stats.parries - from.G.run!.stats.parries,
  )
  if (r.over === 'dead' || !over(p)) throw Error('guardian ' + state(p))
  return p
}
function advance(p: Place): Place {
  const R = p.G.run!,
    st = here(p),
    r = road(p),
    b = sin(p).titan
  if (b) {
    const q = hunt(b.row, R.weapon, true, false, p, true)
    if (!q.ok) throw Error(q.name + ' ' + q.why)
    return q
  }
  if (st?.id.startsWith('threshold.') && !r.solved.includes(st.id)) return explore(p, st.c)
  if (st?.id.startsWith('nadir.') && st.folk.length && !r.solved.includes(st.id)) return parting(p, st)
  if (st && (st.id === 'limbo.transept' || st.id.endsWith('.gallery')) && !r.solved.includes(st.id)) {
    const q = copy(p)
    bell(q, st)
    return q
  }
  if (st && r.solved.includes(st.id)) {
    const q = drop(p, st) ?? drop(p, st, B.up) ?? leave(p, st)
    if (q) return q
    throw Error('trapped ' + state(p))
  }
  if (!st && R.ord === 0) {
    const q = copy(p)
    for (let t = 0; t < 800 && q.G.run!.ord === 0; t++) press(q, B.down | (t % 12 === 1 ? B.jump : 0))
    return q
  }
  if (!st && !isShaft(R.ord)) {
    if (R.ord % 5 === 0) {
      if (R.ord === 45 && atlas(p).marks?.length !== 110) circuit(p)
      const q = rest(p)
      if (q) return q
    } else return duel(p)
    throw Error('room ' + state(p))
  }
  const n = rowOf(R.p.sup)
  const next = st ?? (n === null ? null : (stageAtRow(n + 1, r) ?? stageAtRow(n + 2, r)))
  if (
    next &&
    next.way.length &&
    !r.solved.includes(next.id) &&
    !next.id.endsWith('.gallery') &&
    next.id !== 'limbo.transept'
  ) {
    for (let k = 0; k < 3; k++) {
      const q = stretch(p, next, k)
      if (q) return q
    }
    throw Error('stage ' + next.id + ' ' + state(p))
  }
  let best: Place | null = null
  for (let k = 0; k < 24; k++) {
    const q = fall(p, k)
    if (q && q.G.run!.tick > R.tick && (!best || q.G.run!.hp > best.G.run!.hp)) best = q
    if (best && (best.G.run!.hp >= R.hp || (k > 3 && best.G.run!.hp >= 5))) return best
  }
  if (best) return best
  throw Error('fall ' + state(p))
}
function go(p: Place, to: Stage) {
  const st = here(p)!
  const door = exits.get(st.id)!.find((e) => e.to.st === to && visible(e, atlas(p)))
  if (!door) throw Error('no exit ' + st.id + ' to ' + to.id)
  const { x, y } = door
  for (let i = 0; i < 3 && here(p) === st; i++) {
    if (st.c > 0 && y === 10 && Math.abs(x) === 22 && p.G.run!.p.y - baseOf(st) < 8) {
      const d = Math.sign(x)
      walk(p, 34 * d, 8.8, 2.8)
      press(p, B.up | B.jump | dirTo(-d), 40)
    }
    walk(p, x, y + 0.8)
    if (here(p) !== st) break
    press(p, 0, 3)
    if (!p.G.run!.p.sup) continue
    press(p, B.interact)
    press(p, 0, 15)
  }
  console.log('to', to.id, state(p))
  if (here(p) !== to) throw Error('door ' + door.key + ' ' + state(p))
  press(p, 0, 20)
}
function change(p: Place, hero: string, weapon?: string) {
  cmd(p, { type: 'af', do: 'abyss', act: 'hero', id: hero } as Command)
  if (weapon && weapon !== p.G.run!.weapon)
    cmd(p, { type: 'af', do: 'slots', primary: weapon, reserve: weapon === 'scythe' ? 'whip' : 'scythe' })
}
function brawl(p: Place, won: () => boolean, x = 0) {
  const st = here(p)!,
    by = baseOf(st),
    R = p.G.run!
  for (let i = 0; i < 2400 && !R.over && !won(); i++) {
    const P = R.p,
      f = R.foes.filter((f) => f.hp > 0 && f.tag === 'road').sort((a, b) => Math.abs(x - a.x) - Math.abs(x - b.x))[0]
    const dx = (f?.x ?? x) - P.x,
      dy = (f?.y ?? by + 1) - P.y
    let m = dirTo(dx, f ? 1.5 : 0.2)
    if (P.face * dx < 0) m = dirTo(dx, 0)
    if (dy > 1.5 && P.sup && i % 6 === 0) m |= B.jump
    if (P.y - by > 2.6 && P.sup && i % 30 < 2) m = B.down | (i % 30 ? B.jump : 0)
    else if (Math.abs(dx) < 4 && i % 13 === 0) m |= R.soul === 100 && f && f.hp > 40 ? B.super : B.strike
    press(p, m)
  }
  if (!won()) throw Error('fight ' + state(p) + ' ' + JSON.stringify(R.foes.map((f) => [f.x, f.y - by, f.hp])))
  press(p, 0, 45)
}
function explore(from: Place, c: number): Place {
  const p = copy(from),
    gate = thresholds[c]!,
    east = halls[c * 6 + 4]!,
    west = halls[c * 6 + 2]!,
    room = cloisters[c]!
  go(p, refuges[c]!)
  go(p, gate)
  go(p, west)
  const sw = west.switches.find((_, i) => westSwitch(west, i))!
  walk(p, sw.x, sw.y)
  for (let i = 0; i < 80 && !atlas(p).journey!.west.includes(c); i++) press(p, i % 15 === 1 ? B.interact : 0)
  if (!atlas(p).journey!.west.includes(c)) move(p, sw.x, sw.y, (G) => G.af!.ab!.atlas!.journey!.west.includes(c), 'hit')
  press(p, 0, 36)
  change(p, 'ember', c === 0 ? 'whip' : FAMILY[4 + 2 * c])
  go(p, gate)
  go(p, east)
  go(p, room)
  walk(p, 23, 10.8)
  press(p, 0, 24)
  press(p, B.interact)
  press(p, 0, 24)
  if (!atlas(p).ledger!.feats.includes('letter.' + c)) throw Error('study ' + state(p))
  walk(p, 12, 10.8, 1.9)
  brawl(p, () => atlas(p).ledger!.feats.includes(room.id))
  walk(p, 13, 10.8)
  go(p, east)
  go(p, gate)
  change(p, 'courier', FAMILY[5 + 2 * c])
  go(p, refuges[c]!)
  go(p, gate)
  return p
}
function plan() {
  const file = dir + 'partial.json'
  const opt = process.argv.find((a) => a.startsWith('--from='))?.slice(7)
  if (opt) writeFileSync(file, readFileSync(dir + opt + '.json'))
  const path: Place =
    existsSync(file) && !process.argv.includes('--new') ? JSON.parse(readFileSync(file, 'utf8')) : fresh()
  let last = ''
  for (let k = 0; k < 3000 && !path.G.run!.over; k++) {
    const name = label(path)
    if (!name.startsWith('row') || k % 8 === 0 || !last.startsWith('row')) {
      console.log(state(path))
      writeFileSync(file, JSON.stringify(path))
    }
    if (!name.startsWith('row') && name !== last) writeFileSync(dir + name + '.json', JSON.stringify(path))
    last = name
    const q = advance(path)
    if (!q.items.length || q.G.run!.over === 'dead') throw Error('bad ' + state(q))
    path.items.push(...q.items)
    path.G = q.G
    path.prior = q.prior
  }
  console.log('END', state(path))
  writeFileSync(dir + 'route.gz', gzipSync(JSON.stringify(path.items)))
}
const capture = process.argv.includes('--photos')
const shots = new Map<string, GameState>()
function verify(input: Item[]) {
  const p = fresh(),
    sampler = new Sampler(GAME_BINDS)
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }))
  const pad = {
    axes: [0, 0, 0, 0],
    buttons,
    index: 0,
    connected: true,
    id: 'DualSense Wireless Controller (STANDARD GAMEPAD)',
    mapping: 'standard',
  }
  const down = (i: number, v: number) => {
    buttons[i]!.pressed = !!v
    buttons[i]!.value = +!!v
  }
  let last = '',
    damage = 0,
    hp = 6
  let checkpoint: string | null = null,
    saves = 0
  const log: unknown[] = [],
    uses: Record<string, number> = {}
  const seen = new Set<string>(),
    arms = new Set<string>()
  const fights: {
    id: string
    ord: number
    start: number
    seconds: number
    phases: number[]
    weapon: string
    hero: string
    parries: number
  }[] = []
  let current: (typeof fights)[number] | undefined,
    parries = 0
  for (const item of input) {
    if (!Array.isArray(item)) {
      const allowed =
        item.type === 'exit' ||
        (item.type === 'af' &&
          (item.do === 'slots' ||
            (item.do === 'abyss' && ['hero', 'mail', 'travel', 'tale', 'adorn'].includes(item.act))))
      if (!allowed) throw Error('Unexpected menu command ' + JSON.stringify(item))
      // Preserve the first late-game travel menu for the browser regression.
      // This is an output of the replay, never an input to it.
      if (
        item.type === 'af' &&
        item.do === 'abyss' &&
        item.act === 'travel' &&
        item.n === 80 &&
        atlas(p).hunts.length === 9 &&
        !atlas(p).ledger?.feats.includes('verse.0')
      )
        writeFileSync(dir + 'journal.json', JSON.stringify(p.G))
      cmd(p, item)
      continue
    }
    const [m, n] = item
    const use = m & B.interact
    pad.axes[1] = m & B.up ? -1 : m & B.down ? 1 : 0
    down(14, m & B.left)
    down(15, m & B.right)
    down(12, use)
    down(0, m & B.jump)
    down(1, m & B.stride)
    down(2, m & B.strike)
    down(3, m & (B.heavy | B.super))
    down(4, m & B.super)
    down(5, m & B.hook)
    down(6, m & B.parry)
    down(7, m & B.dash)
    down(11, m & B.swap)
    // Press the direction before the shoulder chord, even if both land in the same tick.
    if (m & B.super) {
      down(3, Number(sampler.isDown('Y')))
      down(4, 0)
      sampler.pad(pad)
      down(4, 1)
      down(3, 1)
    }
    sampler.pad(pad)
    for (let i = 0; i < n; i++) {
      const R = p.G.run!,
        f = sampler.sample(R.tick + 1, R.p.sup === null)
      if (f.held !== (use ? m | B.up | B.execute : m))
        throw Error('Unmapped input ' + m + ' ' + f.held + ' ' + state(p))
      if (f.pressed) for (const [a, v] of Object.entries(B)) if (f.pressed & v) uses[a] = (uses[a] ?? 0) + 1
      const boss = R.boss
      if (boss && boss.mode !== 'dead') {
        if (!current) {
          current = {
            id: boss.id,
            ord: boss.ord,
            start: R.tick,
            seconds: 0,
            phases: [],
            weapon: R.weapon,
            hero: atlas(p).ledger!.hero,
            parries: 0,
          }
          parries = R.stats.parries
          fights.push(current)
        }
        if (current.phases.length <= boss.phase) current.phases.push((R.tick - current.start) / 120)
        if (capture && boss.ord <= 46 && boss.phase === 1) {
          const arena = sin(p).arena
          if (arena?.t === 58 || arena?.t === 132) {
            const name = boss.id + (arena.t === 58 ? '-warning' : '-recovery')
            if (!shots.has(name)) shots.set(name, structuredClone(p.G))
          }
        }
      }
      if (f.pressed & (B.strike | B.heavy | B.super)) arms.add(R.weapon)
      simulate(p.G, f, C)
      if (current && (!R.boss || R.boss.mode === 'dead' || R.boss !== boss)) {
        current.seconds = (R.tick - current.start) / 120
        current.parries = R.stats.parries - parries
        current = undefined
      }
      if (R.check && R.check !== 'due' && checkpoint !== R.check) {
        const saved = JSON.parse(R.check) as GameState
        const errors = checkRun(C, saved.profile, saved.run!, saved.af).errors
        const { keep, why } = readKeep(saved.af)
        const restored = keep?.ab?.atlas
        if (errors.length || !restored?.journey || restored.loot.length !== atlas(p).loot.length)
          throw Error('Bad checkpoint at ' + state(p) + ' ' + why + ' ' + errors.join(' '))
        checkpoint = R.check
        saves++
      }
      const name = here(p)?.id ?? (sin(p).titan ? 'giant' + sin(p).titan!.row : 'room' + R.ord)
      if (hp > R.hp) damage += hp - R.hp
      hp = R.hp
      if (last !== name) {
        seen.add(name)
        log.push({ tick: R.tick, place: name, weapon: R.weapon, traveller: atlas(p).ledger?.hero, hp, damage })
        if (name.startsWith('threshold') || (name.startsWith('room') && !isShaft(R.ord))) console.log('pad', state(p))
        last = name
      }
      if (R.over === 'dead' || (R.ask && i + 1 < n)) throw Error('interrupted ' + state(p))
    }
  }
  const k = atlas(p)
  const report = {
    saves,
    memories: p.G.profile.memories,
    puzzles: p.G.profile.solved,
    combos: Object.keys(p.G.run!.af!.lw!.run.combos).length,
    fights,
    weapons: [...arms],
    chapels: p.G.af!.ab!.chapels,
    tales: k.tales,
    picks: k.picks,
    quests: k.quests,
    bag: k.ledger?.bag,
    endings: k.endings,
    solved: road(p).solved,
    result: p.G.run!.over,
    ticks: p.G.run!.tick,
    damage,
    uses,
    places: [...seen],
    giants: sin(p).giants,
    guardians: road(p).beaten,
    shrines: k.journey?.shrines,
    west: k.journey?.west,
    east: k.ledger?.feats.filter((s) => s.startsWith('cloister.')),
    marks: k.marks,
    hidden: k.hidden,
    gems: k.gems,
    letters: k.ledger?.feats,
    visitors: k.ledger?.visitors,
    hunts: k.hunts,
    loot: k.loot,
    log,
  }
  writeFileSync(dir + 'controller.json', JSON.stringify(report, null, 2))
  if (report.result === 'won') {
    const guardians = fights.filter((f) => f.ord <= 46)
    if (guardians.length !== 10 || guardians.some((f) => f.phases.length !== C.bosses[f.id]!.thresholds.length + 1))
      throw Error('Missing guardian phases')
    if (report.weapons.length !== FAMILY.length || new Set(fights.map((f) => f.hero)).size !== 2)
      throw Error('Missing weapon or traveller')
    if (
      report.chapels.length !== 111 ||
      report.visitors?.length !== 36 ||
      report.tales.length !== 21 ||
      report.bag?.length !== 48 ||
      report.memories.length !== 10
    )
      throw Error('Missing discoveries')
    if (
      !halls.every((s) => seen.has(s.id)) ||
      !vaults.every((s) => seen.has(s.id)) ||
      !refuges.every((s) => seen.has(s.id))
    )
      throw Error('Missing side rooms')
    for (let c = 0; c < 9; c++) {
      for (let i = 1; i <= 3; i++) if (!seen.has('room' + (5 * c + i))) throw Error('Missed old halls')
      if (!report.letters?.includes('delivered.' + c)) throw Error('Undelivered letter')
    }
  }
  console.log('controller', state(p), report.result, damage, seen.size, uses)
  return p
}
function travel(p: Place, n: number) {
  cmd(p, { type: 'af', do: 'abyss', act: 'travel', n } as Command)
  press(p, 0, 36)
  console.log('travel', n, state(p))
}
function use(p: Place, n = 30) {
  press(p, 0, 4)
  press(p, B.interact)
  press(p, 0, n)
}
function den(p: Place, c: number) {
  travel(p, 110 + c)
  const st = here(p)!
  if (st !== DENS[c]) throw Error('passage ' + state(p))
  use(p)
  const hidden = here(p)!
  if (hidden?.kind !== 'hidden') throw Error('hidden ' + state(p))
  const result = stretch(p, hidden, 0)
  if (!result) throw Error('secret puzzle ' + state(p))
  p.G = result.G
  p.prior = result.prior
  p.items.push(...result.items)
  const quest = hidden.folk.find((q) => q.id.startsWith('quest.'))!
  walk(p, quest.x, quest.y + 0.8)
  use(p)
  const out = drop(p, hidden) ?? leave(p, hidden)
  if (!out) throw Error('no exit ' + state(p))
  p.G = out.G
  p.prior = out.prior
  p.items.push(...out.items)
  press(p, 0, 35)
  if (here(p) !== st || !atlas(p).hidden.includes(c)) throw Error('missing relic ' + state(p))
  console.log('hidden', state(p), atlas(p).quests)
}
function visit(p: Place, st: Stage) {
  const v = visitor(st)
  if (!v || atlas(p).ledger!.visitors?.includes(st.id)) return
  walk(p, v.x, v.y + 0.8, 1.8)
  use(p)
  if (!atlas(p).ledger!.visitors?.includes(st.id)) throw Error('visitor ' + state(p))
}
function vault(p: Place, st: Stage) {
  const crack = cracks.get(st.id)!
  if (atlas(p).gems?.includes(crack.id)) return
  const x = crack.x
  if (!atlas(p).fissures?.includes(crack.id)) {
    const side = x > 0 ? -1 : 1
    walk(p, x + side * 2.6, 16.2, 1.6)
    const faces = side > 0 ? B.left : B.right
    for (let i = 0; i < 200 && !atlas(p).fissures?.includes(crack.id); i++)
      press(p, i % 24 === 0 ? faces | B.strike : 0)
    if (!atlas(p).fissures?.includes(crack.id))
      move(p, x, 16.65, (G) => G.af!.ab!.atlas!.fissures?.includes(crack.id) ?? false, 'hit')
    press(p, 0, 44)
  }
  go(p, vaults[crack.id]!)
  if (crack.id % 3 === 1) walk(p, -8, 0.8, 2)
  brawl(p, () => !!atlas(p).gems?.includes(crack.id))
  go(p, st)
}
function tour(p: Place, c: number) {
  const hall = (i: number) => halls[c * 6 + i]!
  const gate = thresholds[c]!,
    save = refuges[c]!
  travel(p, 80 + c)
  change(p, 'ember', ['fangs', 'cleaver', 'greatsword', 'letter', 'scarf'][c] ?? 'scythe')
  go(p, gate)
  go(p, hall(2))
  for (const i of [2, 1, 0]) {
    if (i !== 2) go(p, hall(i))
    visit(p, hall(i))
    vault(p, hall(i))
  }
  go(p, hall(1))
  go(p, hall(2))
  if (c === 0) {
    const by = baseOf(hall(2)),
      P = p.G.run!.p
    for (let i = 0; i < 800 && !(Math.abs(P.x) < 6 && P.y - by > 7); i++)
      press(p, dirTo(-P.x) | B.up | (i % 45 ? B.jump : 0))
    press(p, B.right | B.up | B.jump, 44)
  }
  walk(p, 12, 10.8, 1.7)
  cmd(p, { type: 'af', do: 'abyss', act: 'mail', n: c, id: 'delivered' } as Command)
  go(p, save)
  change(p, 'ember', 'scythe')
  if (!c) {
    for (const [n, id] of [
      [1, 'crown'],
      [2, 'shell'],
      [4, 'parry'],
    ] as const)
      cmd(p, { type: 'af', do: 'abyss', act: 'adorn', n, id } as Command)
  }
  go(p, hall(2))
  go(p, gate)
  go(p, hall(4))
  go(p, hall(3))
  visit(p, hall(3))
  if (!c) {
    go(p, redpost)
    brawl(p, () => atlas(p).ledger!.feats.includes('redpost'))
    go(p, hall(3))
  }
  go(p, hall(4))
  go(p, save)
  go(p, hall(4))
  go(p, hall(5))
  visit(p, hall(5))
  walk(p, -32, 0.8)
  use(p)
  if (!p.G.run!.boss) throw Error('duel missing ' + state(p))
  const q = duel(p)
  p.G = q.G
  p.prior = q.prior
  p.items.push(...q.items)
  press(p, 0, 40)
  if (here(p) !== hall(5) || !atlas(p).hunts.includes(c)) throw Error('duel exit ' + state(p))
  go(p, hall(4))
  go(p, save)
}
function crests(p: Place, c: number) {
  for (let i = c === 0 ? -1 : 0; i < 6; i++) {
    const st = i < 0 ? galleries[0]! : wings[6 * c + i]!,
      n = 21 + 6 * c + i
    for (const w of [...paths.get(st.id)!].reverse()) {
      if (atlas(p).marks?.includes(w.id)) continue
      if (p.G.run!.hp <= 5) travel(p, c)
      travel(p, n)
      change(p, 'ember', 'scythe')
      const d = w.d,
        side = d > 0 ? B.right : B.left
      if (i < 0) {
        walk(p, 14 * d, 0.8)
        brawl(p, () => !!road(p).live?.v[Number(d > 0)], 14 * d)
        walk(p, 80 * d, 0.8)
        walk(p, 86 * d, 10.25, 2)
      } else {
        const h = st.half
        const run = (x: number, y: number) => walk(p, x * d, y + 0.8, 1.7)
        run(w.drop - 4.5, 22)
        console.log('jump', state(p))
        press(p, side | B.up | B.jump, 32)
        press(p, side | B.dash, 24)
        press(p, side, 11)
        press(p, side | B.jump, 58)
        run(h - 14, 22)
        use(p, 34)
        if (!atlas(p).shortcuts?.includes(w.id)) throw Error('wheel ' + state(p))
        run(h - 8, 22)
        for (let t = 0; t < 600 && p.G.run!.p.y - baseOf(st) > 1.25; t++) {
          const P = p.G.run!.p
          const dx = (h - 7.2) * d - P.x
          press(p, dirTo(dx, 0.28) | B.down | (t % 26 === 2 ? B.jump : 0))
        }
        if (p.G.run!.p.y - baseOf(st) > 3) throw Error('lift ' + state(p))
      }
      const guard = st.foes.find((f) => f.opens === w.lock)!
      const target = st.pieces[guard.on]!.x
      const y = i < 0 ? 10.2 : 0.8
      if (w.route === 'Shaft') {
        const mid = (w.drop + w.turn) / 2
        walk(p, d * (mid + 7), y, 2)
        press(p, (d > 0 ? B.left : B.right) | B.jump, 65)
        press(p, (d > 0 ? B.left : B.right) | B.dash, 22)
      }
      walk(p, target + 5 * d, y, 2)
      if (!road(p).live?.v[w.lock]) brawl(p, () => !!road(p).live?.v[w.lock], target)
      walk(p, w.altar * d, y, 1)
      press(p, 0, 15)
      if (!atlas(p).marks?.includes(w.id)) throw Error('crest ' + w.id + ' ' + state(p))
      console.log('crest', w.id, state(p))
    }
  }
}
function parting(from: Place, st: Stage) {
  const p = copy(from)
  if (st.kind !== 'home') {
    const path = stretch(from, st, 0)
    if (!path) throw Error('no path to ' + st.id)
    const y = st.folk[0]!.y + 0.8 + baseOf(st)
    outer: for (const it of path.items) {
      if (!Array.isArray(it)) throw Error('unexpected command')
      for (let t = 0; t < it[1]; t++) {
        press(p, it[0])
        const P = p.G.run!.p
        if (P.sup && Math.abs(P.y - y) < 0.25) break outer
      }
    }
  } else press(p, 0, 45)
  for (const f of st.folk) {
    walk(p, f.x, f.y + 0.8, 0.95)
    use(p)
    cmd(p, { type: 'af', do: 'abyss', act: 'tale', id: f.id, n: 0 } as Command)
  }
  const s = st.switches.at(-1)!
  walk(p, s.x, s.y - 0.6, 1)
  for (let t = 0; t < 500 && !road(p).solved.includes(st.id) && !p.G.run!.over; t++) press(p, t === 5 ? B.interact : 0)
  if (!road(p).solved.includes(st.id)) throw Error('last bell ' + state(p))
  return p
}
function stories(p: Place, c: number) {
  for (const n of [130 + c, 140 + c]) {
    if (!stops(p.G).some((q) => q.n === n)) continue
    travel(p, n)
    const st = here(p)!
    for (const f of st.folk.filter((f) => !f.id.startsWith('door.') && !atlas(p).tales.includes(f.id))) {
      walk(p, f.x, f.y + 0.8, 1.1)
      use(p)
      cmd(p, { type: 'af', do: 'abyss', act: 'tale', id: f.id, n: f.id.endsWith('.pilgrim') ? 1 : 0 } as Command)
    }
    if (n < 140) continue
    const i = st.loot.findIndex((q) => q.k === 'page' || q.k === 'lift'),
      q = st.loot[i]!
    if (!atlas(p).loot.includes(st.id + '.' + i)) {
      move(p, q.x, q.y, (G) => G.af!.ab!.atlas!.loot.includes(st.id + '.' + i))
    }
    for (let t = 0; t < 200 && !p.G.run!.p.sup; t++) press(p, 0)
    if (!atlas(p).loot.includes(st.id + '.' + i)) throw Error('no keepsake ' + state(p))
  }
}
function verses(p: Place) {
  travel(p, 80)
  go(p, thresholds[0]!)
  go(p, halls[4]!)
  go(p, cloisters[0]!)
  go(p, redpost)
  walk(p, 12, 10.8)
  walk(p, 6, 13.8)
  for (const st of unwritten) {
    go(p, st)
    brawl(p, () => atlas(p).ledger!.feats.includes(st.id))
    if (st.c === 7) {
      walk(p, 17, 7, 3)
      walk(p, 8, 12.8, 1.8)
      walk(p, 0, 12.8)
      if (!atlas(p).ledger!.feats.includes('meeting.ember')) throw Error('missed meeting')
    }
  }
  go(p, halls[50]!)
  go(p, refuges[8]!)
}
function oldHalls(p: Place, c: number) {
  travel(p, 80 + c)
  travel(p, 10 + c)
  use(p)
  const R = p.G.run!
  for (const ord of [5 * c + 1, 5 * c + 2, 5 * c + 3]) {
    if (R.ord !== ord) throw Error('expected ' + ord + ' ' + state(p))
    const g = geoFor(C, R, ord)!,
      room = R.rooms[ord]!,
      wall = g.props.find((q) => q.kind === 'crack')
    const prizes = g.props.filter((q) => q.kind === 'cache' || q.kind === 'memory')
    console.log('explore', ord, g.room.id, R.hp)
    for (let i = 0; i < 4600 && R.ord === ord && !R.ask && !R.over; i++) {
      const P = R.p
      let m = B.down | (i % 22 === 1 ? B.jump : 0)
      const foe = R.foes
        .filter((q) => q.hp > 0 && q.ord === ord && q.tag === 'required')
        .sort((a, b) => Math.abs(P.x - a.x) - Math.abs(P.x - b.x))[0]
      if (foe) {
        const dx = foe.x - P.x,
          dy = foe.y - P.y
        m = dirTo(dx, dx * P.face < 0 ? 0 : 1.2)
        if (Math.abs(dx) < 4 && i % 14 === 0) m |= B.strike
        if (dy > 1.3) m |= B.up | (P.sup && i % 6 === 0 ? B.jump : 0)
        if (dy < -2.4 && P.sup) m |= B.down | (i % 20 === 1 ? B.jump : 0)
      } else if (!wall && prizes.some((q) => !room.prop[q.i])) {
        const q = prizes.find((q) => !room.prop[q.i])!
        m = dirTo(q.x - P.x, 0.25)
        if (P.y > q.fy + 2) m |= B.down | (i % 22 === 1 ? B.jump : 0)
      } else if (wall && prizes.some((q) => !q.p && !room.prop[q.i])) {
        const broken = room.prop[wall.i] === 2
        const d = Math.sign(wall.x)
        const dx = d * (broken ? 12 : 6.4) - P.x
        m = dirTo(dx, 0.2)
        if (P.y > wall.fy + 2.6) m |= B.down | (i % 22 === 1 ? B.jump : 0)
        else if (!broken && i % 14 === 0) m = dirTo(d) | B.strike
      } else if (wall && prizes.some((q) => q.p && !room.prop[q.i])) {
        const box = prizes.find((q) => q.p && !room.prop[q.i])!
        const q = g.props.find((q) => q.kind === box.p)!
        m = dirTo((room.prop[q.i] ? box.x : q.x) - P.x, 0.28)
        if (P.y > box.fy + 3.1) {
          if (q.kind !== 'phase' || P.x < 1) m |= B.down | (i % 20 === 1 ? B.jump : 0)
        } else if (!room.prop[q.i] && q.kind === 'phase' && P.sup && Math.abs(P.x - q.x) < 3) m |= B.dash
        else if (!room.prop[q.i] && q.kind === 'seal' && Math.abs(P.x - q.x) < 1) {
          if (P.sup) m |= B.jump
          else m |= B.down | (i % 8 === 1 ? B.strike : 0)
        }
      } else if (g.gate && room.lock === 2) m |= dirTo(-P.x)
      else m |= dirTo(-P.x, 1.3)
      if (process.argv.includes('--debug') && i % 180 === 0)
        console.log(state(p), P.y - g.bottom, room.lock, room.prop, foe?.kind)
      press(p, m)
    }
    console.log(
      'prizes',
      prizes.map((q) => [q.kind, room.prop[q.i]]),
    )
    if (R.ord === ord || prizes.some((q) => !room.prop[q.i])) throw Error('halls ' + state(p))
  }
  press(p, 0, 45)
}
function shrines(p: Place, c: number) {
  for (let i = 0; i < 24; i++) {
    const stop = stops(p.G).find((q) => q.n === 120 + c)
    if (!stop) return
    travel(p, stop.n)
    const R = p.G.run!,
      walkTo = (x: number) => {
        for (let t = 0; t < 580 && Math.abs(R.p.x - x) > 0.8; t++) press(p, dirTo(x - R.p.x))
      }
    use(p)
    if (!R.af!.side) throw Error('missing chapel ' + state(p))
    walkTo(8)
    use(p)
    if (!p.G.af!.ab!.chapels.includes(stop.row!)) throw Error('missed reward ' + state(p) + ' ' + R.af!.side)
    walkTo(-11)
    use(p)
    if (R.af!.side) throw Error('no exit ' + state(p))
  }
  throw Error('too many stops')
}

/** After the ninth guardian, keep the full trace and use only discovered lifts. */
function circuit(p: Place) {
  const rounds = [tour, verses, stories, shrines, den, crests, oldHalls]
  for (const visit of rounds) {
    press(p, 0, 40)
    for (let c = 0; c < (visit === verses ? 1 : 9); c++) {
      visit(p, c)
      console.log(visit.name, c, state(p))
      writeFileSync(dir + visit.name + c + '.json', JSON.stringify(p))
    }
  }
  press(p, 0, 40)
  travel(p, 88)
  change(p, 'courier', 'scythe')
  travel(p, 8)
}
const planned = process.argv.includes('--plan')
if (planned) {
  recite(gunzipSync(readFileSync('tools/fixtures/road-campaign/ways.hints.gz')).toString())
  plan()
}
const trace = planned ? dir + 'route.gz' : 'tools/fixtures/road-campaign/dualsense.inputs.gz'
const items: Item[] = JSON.parse(gunzipSync(readFileSync(trace)).toString())
const result = verify(items)
const k = atlas(result),
  r = road(result)
if (result.G.run!.over !== 'won') throw Error('No ending')
const all = [...stages, ...wings, ...galleries, ...thresholds]
const missing = all.filter((st) => !r.solved.includes(st.id)).map((st) => st.id)
if (missing.length) throw Error('Missing stages ' + missing.join(' '))
if (
  sin(result).giants?.length !== 27 ||
  r.beaten.length !== 9 ||
  k.journey?.west.length !== 9 ||
  !cloisters.every((st) => k.ledger!.feats.includes(st.id))
)
  throw Error('Incomplete main route')
if (
  k.gems?.length !== 27 ||
  k.marks?.length !== 110 ||
  k.hidden.length !== 9 ||
  k.hunts.length !== 9 ||
  !unwritten.every((st) => k.ledger!.feats.includes(st.id))
)
  throw Error('Incomplete side route')
if (capture) {
  const { photograph } = await import('../photo.ts')
  const pictures = Array.from(shots, ([name, G]) => ({ name, G }))
  const errors = await photograph(pictures, {
    out: dir + 'photos',
    size: [1280, 720],
    quality: 91,
    sheet: 'guardians',
    cols: 2,
    lanes: 1,
  })
  if (errors.length) throw Error(errors.join('\n'))
}
