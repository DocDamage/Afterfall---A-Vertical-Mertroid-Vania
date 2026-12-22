import type { Begin } from '../meta/profile.ts'
import { BIT } from '../input/frame.ts'
import { sweepArena } from '../sim/boss.ts'
import { defend, hitFoe, moveDamage, strikeBox, type Contact } from '../sim/combat.ts'
import { foeSize } from '../sim/foes.ts'
import type { Ask, Hooks } from '../sim/hooks.ts'
import { box, clamp, DT, hitBall, hitBox, HY, refresh, sign, type S } from '../sim/kit.ts'
import type { Intent } from '../sim/player.ts'
import { round } from '../sim/stats.ts'
import type { Foe, GameEvent, GameState, Run, Shot } from '../sim/types.ts'
import { loopOf, LOOP_HEIGHT, mirrored, floorOf, slotOf, REAPER_ORD } from '../world/route.ts'
import { act, answer, shed, stepOwn, struck, swing, wounded, zap } from './arms.ts'
import { beginHidden, harmHidden, hiddenId, spines, stepHidden } from './bosses.ts'
import { applyAf } from './commands.ts'
import { setRing, stepDummy } from './drill.ts'
import {
  enterCircle,
  eventRoom,
  hear,
  newTelling,
  onSpawn,
  owned,
  pogoed,
  rung,
  stallPrompt,
  stepEvent,
} from './events.ts'
import {
  enterFloor,
  floorDoor,
  floorHooks,
  floorHurts,
  floorRate,
  floorSprings,
  floorSups,
  stepFloor,
} from './floors.ts'
import { bits, D, events, hash, modifiers, quantumWorld, tick } from './kit/rules.ts'
import {
  addTally,
  armored,
  donorOf,
  finishMode,
  modeCam,
  modeDeath,
  modeFell,
  modeIs,
  modeRoom,
  modeSpawn,
  modeTransit,
  modeWound,
  nightmare,
  noTrade,
  squad,
  stepArena,
} from './modes.ts'
import { annexOf, enterSide, entryOf, leaveSide, sideCam, sideId, sideRef, standAt } from './pocket.ts'
import { annexHooks, annexPrompt, annexSups, routePrompt, selecting, stepAnnex, useAbility } from './powers.ts'
import {
  able,
  armory,
  award,
  isExtra,
  newKeep,
  newSess,
  plain,
  push,
  say,
  SIDE,
  story,
  syncKeep,
  tally,
} from './state.ts'
import { doorPrompt, grow, stationPrompt, stationSups, stepLifts } from './station.ts'

const SLOTS = ['0', '1', '2', '3', 'boss', 'draft']
const TOPS = [0, 56, 112, 168, 224, 244]
const BASE = new Set(['refraction', 'tidal', 'echo'])
const GUARD = Object.fromEntries(D.quantum.map((q, i) => [q.id, ['refraction', 'echo', 'tidal'][i % 3]!]))
/** World of a one-based loop. Practice pins one world. */
export const worldOf = (seed: number, route: string[], loop: number) => route[1] ?? quantumWorld(seed, loop)
const heard = new WeakSet<S>()
const natural = new WeakMap<S, Set<number>>()

/** Nearest prompt without any side effect, for the screen. */
export function peek(S: S, base: () => Ask | null): Ask | null {
  return ask(S, base, true)
}
function ask(S: S, base: () => Ask | null, dry: boolean): Ask | null {
  const side = sideId(S)
  if (side === 'station') return stationPrompt(S)
  if (side.startsWith('annex.')) return annexPrompt(S, dry) ?? base()
  if (side) return null
  let q = base()
  if (q && noTrade(S) && ['broker', 'forge', 'reaperGate', 'altar'].includes(q.kind)) q = null
  const d = floorDoor(S)
  const own =
    doorPrompt(S) ??
    stallPrompt(S, dry) ??
    routePrompt(S) ??
    (d && Math.hypot(S.P.x - d.x, S.P.y - d.y - HY) < 1.8
      ? { i: 907, kind: 'af.hidden', x: d.x, y: d.y + 0.9, p: d.id }
      : null)
  if (!own || !q) return own ?? q
  const far = (v: Ask) => Math.hypot(S.P.x - v.x, S.P.y - v.y)
  return far(own) <= far(q) ? own : q
}

/** Rail and spikes at one end of every trial gate. They only ever harm enemies. */
export function rail(S: S): { side: 1 | -1; y: number; broken: boolean } | null {
  const g = S.geo.gate
  if (S.geo.room.role !== 'combat' || !g || modeIs(S, 'daily')) return null
  const side = hash(S.geo.room.id) & 1 ? 1 : -1
  return { side, y: g.y, broken: (S.R.af!.rail[S.R.ord] ?? 0) >= 20 }
}
function spikes(S: S) {
  const { R, P } = S
  const a = R.af!
  const r = rail(S)
  if (!r) return
  if (!r.broken) {
    const k = P.atk
    if (!k || k.hits.includes('rail')) return
    const m = S.C.moves[k.key]!
    if (k.t < m.windup || k.t >= m.windup + m.active) return
    if (!hitBox(strikeBox(S, m), box(r.side * 12.6, r.y + 1.1, 0.5, 2.2))) return
    k.hits.push('rail')
    a.rail[R.ord] = (a.rail[R.ord] ?? 0) + moveDamage(S, m, false)
    say(S, a.rail[R.ord]! >= 20 ? 'rail.break' : 'rail.hit', r.side * 12.6, r.y + 1)
    return
  }
  for (const f of [...R.foes]) {
    const at = a.shove[f.id]
    if (f.ord !== R.ord || f.tag === 'dummy' || f.hp <= 0 || at === undefined || R.act - at > 120) continue
    if (f.x * r.side + foeSize(f.kind)[0] / 2 < 13 || Math.abs(f.y - r.y - 1.2) > 2) continue
    delete a.shove[f.id]
    say(S, 'spikes', f.x, f.y)
    const from = S.ev.length
    hitFoe(S, f, f.kind === 'sentinel' ? 25 : f.hp, { soul: 0, reso: false })
    const set = natural.get(S) ?? new Set<number>()
    for (const e of S.ev.slice(from)) set.add(e.seq)
    natural.set(S, set)
  }
}

/** Runs a base stepper on part of a list at a fractional rate and keeps the original order. */
function paced(S: S, rate: number, at: 'rate' | 'shotRate'): number {
  const a = S.R.af!
  if (rate === 1) return 1
  a[at] += rate
  const n = Math.floor(a[at] + 1e-9)
  a[at] -= n
  return n
}

function charmStep(S: S, f: Foe) {
  const { R, P } = S
  const c = R.af!.charm!
  f.px = f.x
  f.py = f.y
  if (f.hurtT > 0) f.hurtT--
  f.mode = 'idle'
  const prey = R.foes
    .filter((x) => x !== f && x.hp > 0 && x.ord === f.ord && x.tag !== 'dummy')
    .sort((x, y) => Math.abs(x.x - f.x) - Math.abs(y.x - f.x) || (x.id < y.id ? -1 : 1))[0]
  const to = prey ? prey.x : P.x
  const d = to - f.x
  if (Math.abs(d) > 1.6) f.x = clamp(f.x + sign(d) * 4 * DT, f.x0 + 0.7, f.x1 - 0.7)
  f.face = sign(d)
  if (prey && Math.hypot(prey.x - f.x, prey.y - f.y) < 2.6 && ++c.t % 60 === 0) {
    zap(S, () => true, 14, [], { quiet: true, only: prey.id })
    say(S, 'charm.hit', prey.x, prey.y)
  }
}

/** Progress, tallies and style read each finished batch once. */
function listen(S: S) {
  if (heard.has(S)) return
  heard.add(S)
  const { R, G, P } = S
  const a = R.af!
  const k = G.af!
  const t = a.tally
  const env = natural.get(S)
  const batch = S.ev
  const wins = k.p.wins.length
  const air = P.sup === null
  const mine = env ? batch.filter((e) => !env.has(e.seq)) : batch
  const r = events(k.p, a.s, mine, air)
  if (r.heal > 0 && R.hp > 0) {
    R.hp = Math.min(S.st.maxHp, R.hp + r.heal)
    say(S, 'heal', P.x, P.y, r.heal)
  }
  for (const e of batch) {
    if (e.kind === 'hit' && e.n > 0) t.given += e.n
    else if (e.kind === 'kill' && e.n > 0) t.kills++
    else if (e.kind === 'parry') t.parries++
    else if (e.kind === 'victory') {
      if (e.id === 'nadir' && push(k.p.wins, 'nadir')) say(S, 'desk')
      if (e.id === 'nadir' && story(S)) newTelling(k)
      award(S)
    }
  }
  if (k.p.wins.length > wins)
    for (const b of D.branches) if (b.source === k.p.wins.at(-1) && able(G, b.need)) say(S, `ability.${b.need}`)
  t.combo = Math.max(t.combo, a.s.combo)
  t.style = Math.max(t.style, a.s.style)
  hear(S, batch)
  if (R.act % 120 === 0) award(S)
}

/** What a successful parry gives to a form. */
function parried(S: S, list: Contact[]) {
  const { P, R } = S
  const a = R.af!
  const m = modifiers(a.s)
  const c = list.find((v) => v.x === P.parryX) ?? list[0]!
  if (m.parryDamage) {
    P.air = Math.max(P.air, 1)
    zap(S, (b) => hitBall(b, c.x, c.y, 1.6), m.parryDamage, [], { quiet: true })
    say(S, 'pride.counter', c.x, c.y)
  }
  if (m.copy && c.shot) {
    a.ammo = { ...c.shot }
    a.s.copied = 'held'
    say(S, 'envy.copy', P.x, P.y)
  }
}

function sideTransit(S: S): boolean {
  const { R, P } = S
  if (annexOf(S)) {
    if (P.y < S.geo.bottom + 1) {
      const at = entryOf(S)
      standAt(S, at.x, at.fy)
      say(S, 'annex.fall')
    }
  } else if (hiddenId(R.boss) && R.boss!.mode === 'dead' && R.boss!.t >= 180 && !R.ask) leaveSide(S)
  return true
}

/** Chord delay on Quantum floors: a held ability may still become the learned technique. */
function casting(S: S, I: Intent): boolean {
  const a = S.R.af!
  const press = (I.pressed & bits.ability) !== 0
  const held = (I.held & bits.ability) !== 0
  const k = S.G.af!
  if (!k.tech || !k.p.seals.includes(k.tech)) return press
  if (press) a.use.t = 1
  else if (a.use.t > 0) a.use.t++
  if (a.use.t > 0 && !(I.pressed & BIT.strike) && (a.use.t > 8 || !held)) {
    a.use.t = 0
    return true
  }
  return false
}

export const hooks: Hooks = {
  edge: bits.swap | bits.transform | bits.ability | bits.execute,

  ref(seed, route, ord) {
    if (ord >= SIDE) {
      const s = sideRef(ord)
      return s ? { id: `side:${s.tid}`, ord, tid: s.tid, top: s.top, mir: false, floor: -1, seed, rev: '' } : null
    }
    if (route[0] !== 'expanded') return undefined
    const loop = loopOf(ord)
    const slot = slotOf(ord)
    const w = worldOf(seed, route, loop + 1)
    const f = floorOf(ord)
    const own = BASE.has(w) || slot < 4 ? w : GUARD[w]!
    const tid = `${own}.${SLOTS[slot]!}`
    return {
      id: `quantum:${seed}:${ord}:${w}:${tid}`, ord, tid, top: -LOOP_HEIGHT * loop - TOPS[slot]!, mir: slot < 4 && mirrored(seed, f), floor: f, seed,
      rev: '',
    } // prettier-ignore
  },

  stats(st, G) {
    const a = G.run?.af
    const k = G.af
    if (!a || !k) return
    const m = modifiers(a.s)
    const has = (n: string) => k.p.skills[G.run!.weapon]?.includes(n) ?? false
    st.dmg *= m.damage * (has('edge') ? 1.05 : 1)
    st.shards *= m.shards
    st.fall *= m.terminal
    if (m.iframes !== 1) st.inv = Math.max(24, round(st.inv * m.iframes))
    st.parry = round((st.parry + (has('guard') ? 2 : 0)) * a.rules.guard)
    st.graceTicks += a.rules.ledge
    if (a.ch?.mode === 'expedition') st.bank = 1
  },
  refresh(S) {
    if (!S.R.af) return
    if (S.geo.room.id === 'station') S.half = 24
    S.pull *= modifiers(S.R.af.s).gravity
  },
  supports(S, out) {
    if (!S.R.af) return
    stationSups(S, out)
    annexSups(S, out)
    floorSups(S, out)
  },
  ceiling(S) {
    if (S.R.ord >= SIDE) return S.geo.room.role === 'boss' ? S.geo.top - 1 : S.geo.top
    const m = S.R.af?.ch
    return m && (m.mode === 'ascent' || m.practice === 'training') && S.geo.room.role !== 'boss' ? S.geo.top : undefined
  },

  begin(G: GameState, R: Run, o: Begin) {
    const k = (G.af ??= newKeep(G.profile))
    syncKeep(G)
    const own = armory({ ...G, run: null })
    const first = own.includes(k.primary) ? k.primary : G.profile.weapon
    const second = own.includes(k.reserve) && k.reserve !== first ? k.reserve : ''
    const a = (R.af = newSess(R, first, second))
    R.weapon = first as Run['weapon']
    a.tally.runs = 1
    const x = o.af
    if (!x) return
    if (x.route) R.route = [...x.route]
    if (x.expanded && R.mode === 'quantum') R.route = x.world ? ['expanded', x.world] : ['expanded']
    if (x.ch) a.ch = x.ch
    if (x.visit) a.visit = true
  },
  arena(S) {
    const id = S.geo.room.id
    if (!id.startsWith('hidden.')) return false
    sweepArena(S)
    S.R.foes = []
    S.R.waves = []
    standAt(S, -7, S.geo.plats[0]!.y)
    beginHidden(S, id.slice(7))
    S.R.cam = S.R.pcam = S.geo.top - 10
    return true
  },

  early(S) {
    const { R } = S
    const a = R.af!
    tick(a.s, R.act)
    a.cast = false
    a.tally.ticks++
    if (a.s.expired) {
      say(S, 'form.end')
      shed(S, false)
      a.s.expired = ''
    }
    if (a.charm && (R.act >= a.charm.until || !R.foes.some((f) => f.id === a.charm!.id))) a.charm = null
    if (stepLifts(S)) refresh(S)
    if (a.ch) {
      if (a.ch.practice && a.ch.endless) R.soul = 100
      stepArena(S)
    }
  },
  foes(S, list, step, boss) {
    const { R } = S
    const a = R.af!
    const w = floorRate(S)
    const slow = modifiers(a.s).foeRate
    const all = R.foes
    const still = (f: Foe) => w.held(f) || (R.act < a.frozen && Math.hypot(f.x - a.stat.x, f.y - a.stat.y) <= 6)
    const aside = new Set(all.filter((f) => f.tag === 'dummy' || f.id === a.charm?.id || still(f) || owned(S, f)))
    const n = paced(S, w.rate * slow, 'rate')
    R.foes = all.filter((f) => !aside.has(f))
    if (n === 0)
      for (const f of R.foes) {
        f.px = f.x
        f.py = f.y
      }
    for (let i = 0; i < n; i++) {
      // Faster local time never shortens a warning.
      const wait = i > 0 ? R.foes.filter((f) => f.mode === 'tell') : []
      if (wait.length) R.foes = R.foes.filter((f) => !wait.includes(f))
      step()
      if (wait.length) R.foes = [...R.foes, ...wait]
    }
    const live = new Set(R.foes)
    R.foes = [...all.filter((f) => aside.has(f) || live.has(f)), ...R.foes.filter((f) => !all.includes(f))]
    for (const f of aside) {
      if (still(f)) {
        f.px = f.x
        f.py = f.y
      } else if (f.tag === 'dummy') stepDummy(S, f, list)
      else if (f.id === a.charm?.id) charmStep(S, f)
    }
    stepEvent(S, list)
    const go = slow >= 1 || (a.feint.boss = (a.feint.boss ?? 0) + slow) >= 1
    if (go) {
      if (slow < 1) a.feint.boss!--
      if (hiddenId(R.boss)) stepHidden(S, list)
      else boss()
      nightmare(S)
    } else if (R.boss) {
      R.boss.px = R.boss.x
      R.boss.py = R.boss.y
    }
  },
  shots(S, _list, step) {
    const { R } = S
    const a = R.af!
    const w = floorRate(S)
    const slow = Math.min(1, modifiers(a.s).foeRate)
    const held = (q: Shot) => w.still(q) || (R.act < a.frozen && Math.hypot(q.x - a.stat.x, q.y - a.stat.y) <= 6)
    const n = paced(S, w.rate * slow, 'shotRate')
    const wait = R.shots.filter(held)
    const rest = wait.length ? R.shots.filter((q) => !held(q)) : R.shots
    for (const q of n === 0 ? R.shots : wait) {
      q.px = q.x
      q.py = q.y
    }
    if (n === 0) return
    R.shots = rest
    for (let i = 0; i < n; i++) step()
    if (wait.length) R.shots = [...wait, ...R.shots]
  },
  prompt: (S, base) => ask(S, base, false),

  control(S, I) {
    const { R, P } = S
    const a = R.af!
    if (selecting(S, I)) return true
    if (a.fx?.ord === R.ord) a.cast = casting(S, I)
    else if (S.geo.room.role !== 'sanctuary' && useAbility(S, I)) I.pressed &= ~bits.ability
    const moved = act(S, I)
    if (P.sup !== null) a.reeled = false
    return moved
  },
  strike: (S) => isExtra(S.R.weapon) || !!S.R.af!.guard || S.R.af!.whiff > 0,
  swing,
  reach: (S) => (S.P.atk?.hits.includes('far') ? 3 : 0),
  struck(S, f, m, first) {
    struck(S, f, m, first)
    if (f === 'boss') return
    if (m.id === 'pogo') pogoed(S, f)
    if (first && armored(S, f) && f.hp > 0) {
      delete S.R.af!.feint[`armor:${f.id}`]
      f.hp = f.max
      say(S, 'armor.break', f.x, f.y)
    }
  },
  bounced(S) {
    const { P, R } = S
    R.af!.reeled = false
    if (!isExtra(R.weapon)) return
    P.vy = P.g * 12
    P.air = Math.max(P.air, 1)
  },
  hookable(S, ord) {
    const a = S.R.af!
    const x = a.fx
    // The mooring rings take the place of the two plain hooks until they are linked.
    if (a.puz?.id === 'ferry' && !a.puz.done) return false
    return !(x && x.ord === ord && x.q.rule === 'paint' && !(x.q.bits & 4))
  },
  extraHooks(S) {
    const a = S.R.af!
    const out = [...floorHooks(S), ...annexHooks(S)]
    if (a.tack) out.push({ id: 'tack', x: a.tack.x, y: a.tack.y })
    if (hiddenId(S.R.boss) === 'distance') for (const x of [-6, 6]) out.push({ id: `rib${x}`, x, y: S.R.boss!.by + 6 })
    return out
  },
  springs: (S) => floorSprings(S),

  mid(S, list) {
    const { R } = S
    stepOwn(S)
    stepFloor(S, R.af!.cast)
    floorHurts(S, list)
    stepAnnex(S)
    spines(S)
    spikes(S)
  },
  defend(S, list) {
    const { R } = S
    // Nothing may hurt anybody in the Station.
    if (sideId(S) === 'station') return true
    const n = R.stats.parries
    if (!answer(S, list)) defend(S, list)
    if (R.stats.parries > n) parried(S, list)
    return true
  },
  wound(S, c, dmg) {
    void c
    const r = S.R.af!.rules.dmg
    dmg = modeWound(S, dmg)
    return r === 100 ? dmg : Math.ceil((dmg * r) / 100)
  },
  hurt(S, _c, dmg) {
    const a = S.R.af!
    wounded(S, dmg)
    a.tally.taken += dmg
    if (a.fx) a.fx.clean = false
    if (a.ch) a.ch.hits++
  },
  death(S) {
    const a = S.R.af!
    if (modeDeath(S)) return true
    a.tally.deaths++
    shed(S, true)
    a.s.active = ''
    return false
  },
  harm: (S, dmg, x, y) => (S.R.af ? harmHidden(S, dmg, x, y) : undefined),
  soul(S, n) {
    const a = S.R.af
    if (!a || a.s.active !== 'sloth' || n <= 0) return n
    a.soul += n * 0.5
    const whole = Math.floor(a.soul)
    a.soul -= whole
    return whole
  },
  flush: listen,
  transit(S) {
    const { R, P } = S
    if (R.ord >= SIDE) return sideTransit(S)
    if (modeTransit(S)) return true
    const x = R.af!.fx
    if (x && x.ord === R.ord && x.q.rule === 'fold' && x.q.wraps < 2 && P.y < S.geo.bottom + 1) {
      // The nave closes on itself until both wraps are done.
      const at = entryOf(S)
      standAt(S, at.x, at.fy)
      x.cross = true
      return true
    }
    return false
  },
  entered(S, first) {
    const { R, G } = S
    const a = R.af
    const k = G.af
    if (!a || !k) return
    const from = a.at >= 0 && a.at < REAPER_ORD ? (plain(R.route[a.at] ?? '').split('.')[1] ?? '') : ''
    shed(S, true)
    const role = S.geo.room.role
    if (!modeIs(S, 'style')) a.s.style = 0
    if (first && role === 'combat') a.s.masteryPaid = 0
    // Walking on from one room to the next completes it. A lift ride or a fresh start does not.
    if (first && a.at >= 0 && R.ord === a.at + 1) grow(S)
    const [w, part] = plain(S.geo.room.id).split('.')
    if (part === 'lesson' && w && story(S)) push(k.found, w)
    enterCircle(S)
    eventRoom(S, from)
    enterFloor(S, first)
    modeRoom(S, first)
    if (R.mode === 'quantum' && R.ord < REAPER_ORD) a.tally.loop = Math.max(a.tally.loop, loopOf(R.ord))
    // Infinite Descent carries wounds past the free rest.
    if (modeIs(S, 'infinite') && first && role === 'sanctuary') R.hp = Math.min(S.st.maxHp, (a.feint.hp ?? R.hp) + 1)
    a.at = R.ord
    if (a.ch?.practice === 'training' && first) setRing(S)
    if (a.visit && !a.stack.length) enterSide(S, 'station')
  },
  late(S) {
    const { R, P } = S
    const a = R.af!
    listen(S)
    a.feint.hp = R.hp
    if (R.act % 6 === 0 && P.sup !== null && P.stun <= 0 && P.contact <= 0) {
      a.safe.push(P.x, P.y, R.act)
      if (a.safe.length > 120) a.safe.splice(0, a.safe.length - 120)
    }
  },
  spawned(S, f) {
    if (!S.R.af) return
    modeSpawn(S, f)
    onSpawn(S, f)
  },
  defeated: (S, id) => (S.R.af ? modeFell(S, id) : false),
  camera: (S) => (S.R.af ? (modeCam(S) ?? sideCam(S)) : undefined),
  squad: (S, kind, seq) => squad(S, kind, seq),
  donor: (S, w) => donorOf(S, w),
  rang(S, key) {
    rung(S, key)
    if (modeIs(S, 'ascent') && S.geo.room.id === 'bridge') finishMode(S, 'won')
  },
  command: applyAf,
  refuse(G, type) {
    const a = G.run?.af
    const ch = a?.ch
    if (!ch) return ''
    const m = ch.mode
    if (type === 'phase' && !['plus', 'random', 'nightmare', 'expedition'].includes(m)) return 'This attempt allows no second try.'
    if (type === 'descend') return 'This challenge ends here.'
    if (['rank', 'blessing', 'weapon'].includes(type) && ['rush', 'ascent', 'daily', 'style', 'infinite'].includes(m)) return 'Nothing is sold during this challenge.'
    return ''
  },
  echoless: (G) => {
    const a = G.run?.af
    return !!a && (a.visit || (!!a.ch && a.ch.mode !== 'plus'))
  },
  ended(G, how) {
    const R = G.run
    const a = R?.af
    const k = G.af
    if (!R || !a || !k || a.visit || a.ch) return
    void how
    addTally((k.stats[R.mode] ??= tally()), a.tally)
  },
} // prettier-ignore
export type { GameEvent }
