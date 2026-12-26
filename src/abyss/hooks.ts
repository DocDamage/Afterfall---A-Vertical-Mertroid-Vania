import { awaken, contain, floorY, lairOf, titanTick } from './titans.ts'
import { supportsOf } from './road/engine.ts'
import { enterSide, leaveSide, sideId } from '../afterfall/pocket.ts'
import { SIDE, FORMS } from '../afterfall/state.ts'
import { TEACHES } from '../unbound/state.ts'
import { BIT } from '../input/frame.ts'
import { CIRCLES } from '../meta/profile.ts'
import type { Ask, Hooks } from '../sim/hooks.ts'
import { emit, credit, ensureRoom, HY, type S } from '../sim/kit.ts'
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

import { course } from './course.ts'
import { campaignDamage, signature } from './styles.ts'
import { freshSin, memory } from './sin.ts'
import { beforeGravity, gravity, aftermath } from './gravity.ts'
import { drift, fight, flying, ledges } from './arena.ts'
import {
  cross,
  exitAt,
  enterStage,
  gateOn,
  grantWeapon,
  leaveStage,
  lifeOf,
  onRoad,
  roadHooks,
  roadLate,
  roadMid,
  roadSprings,
  roadSupports,
  roadTick,
  roadTransit,
  stageHere,
} from './road/road.ts'
import { exitLabel, giftOf, isPassage, relics } from './road/passages.ts'
import { empower, paths } from './road/wings.ts'
import { newAtlas, newRoad } from './road/state.ts'
import { all, baseOf, swims } from './road/engine.ts'
import { isSchool, spared } from './road/lessons.ts'
import { comforts, crafted, errand, hunting, guardianDuel } from './road/ways.ts'
import { arts } from './road/passages.ts'
import { attributes, earn, enchant, ledgerTick, ledger, findItem, treasures } from './road/ledger.ts'
const inner = unbound
/** Controls of this layer. The base keeps their presses through hit stop. */
export const KEYS = BIT.near | BIT.far | BIT.flood

export const abyss: Hooks = {
  ...inner,
  edge: inner.edge | KEYS,
  stats(st, G) {
    inner.stats(st, G)
    const k = G.af?.ab?.atlas
    if (k && G.run?.af?.ab?.sin?.road?.bounty !== undefined) {
      empower(st, k)
      relics(st, k)
      attributes(st, k.ledger)
    }
  },
  harm(S, dmg, x, y) {
    const a = S.R.af?.ab?.sin?.arena,
      b = S.R.boss
    if (a?.c === 9 && a.ascent < 1188 && b && dmg >= b.hp && S.C.bosses[b.id]!.thresholds[b.phase] === undefined) {
      b.hp = 1
      return true
    }
    return inner.harm(S, dmg, x, y)
  },
  weaponDamage(R, weapon, base) {
    const revision = R.af?.ab?.sin?.tuning
    if (!revision) return base
    const road = R.af?.ab?.sin?.road
    const victories = road?.spine ? 0 : (road?.bounty ?? 0)
    const power = campaignDamage(weapon, base) * (1 + 0.04 * Math.min(6, Math.floor(victories / 5)))
    // Apply the shared boost before rounding individual moves, including arts and supers.
    return revision >= 2 ? power * 1.05 : power
  },
  directDamage(S, f, dmg) {
    const q = signature(S, f, dmg)
    const more = onRoad(S.R) ? crafted(S, f?.x ?? S.R.boss?.x ?? S.P.x, q?.damage ?? dmg) : null
    const magic = enchant(S, f, more?.damage ?? q?.damage ?? dmg)
    if (!more && !magic) return q
    return {
      damage: magic?.damage ?? more!.damage,
      landed() {
        q?.landed?.()
        more?.landed?.()
        magic?.landed()
      },
    }
  },
  leap(S) {
    const st = stageHere(S)
    if (st && swims(S, st, lifeOf(S, st))) return false
    return inner.leap?.(S) ?? false
  },
  arena(S) {
    // The last guardian waits until the way through the Nadir is done.
    if (onRoad(S.R) && S.geo.room.role === 'boss' && S.R.ord < 47) {
      const r = S.R.af!.ab!.sin!.road!
      if (S.R.ord === 46 && !r.solved.includes('nadir.memory3')) return true
      if (S.R.ord < 46 && r.beaten.includes(Math.floor(S.R.ord / 5))) {
        S.room.lock = 2
        return true
      }
    }
    return inner.arena(S)
  },
  defeated(S, id) {
    if (inner.defeated(S, id)) return true
    return id === 'nadir' && onRoad(S.R) && !S.R.af!.ab!.sin!.road!.solved.includes('nadir.home')
  },
  retried(S) {
    inner.retried?.(S)
    // Nobody has to watch the same entrance twice.
    const b = S.R.boss
    if (onRoad(S.R) && b?.mode === 'intro') b.t = Math.max(b.t, b.n - 24)
  },
  interlude(S) {
    const g = S.R.af?.ab?.sin
    if (!g?.course) return false
    course(S, g)
    return true
  },
  slain(S, f) {
    const m = S.G.af?.ab?.memory
    if (!m || !S.R.af?.ab?.sin) return
    const road = S.R.af.ab.sin.road
    if (road && road.bounty !== undefined && !f.summon && (f.tag === 'abyss' || f.tag === 'road')) {
      earn(S, f)
      const live = road.live
      const stage = stageHere(S)
      if (f.tag === 'road' && live && stage?.id === live.id) {
        const key = stage.foes[f.seq]?.opens
        if (key !== undefined) {
          live.v[key] = 1
          if (stage.id.startsWith('verse.')) {
            const b = ledger(S.G.af!.ab!.atlas!)
            if (put(b.feats, stage.id, 120)) {
              b.xp += 180 + stage.c * 20
              findItem(
                S,
                b,
                ['chime', 'portrait', 'timeglass', 'moth', 'lace', 'book', 'shadow', 'quill', 'rose'][stage.c]!,
              )
              if (!road.spine) S.R.check = 'due'
              emit(S, 'shatter', 'keeper', f.x, f.y)
              tell(
                S,
                stage.c === 8
                  ? 'sin:The last sentry falls. Orra is at the first bell.'
                  : 'sin:Page restored · The next arch opens.',
              )
            }
          }
          if (stage.id === 'redpost') {
            const b = ledger(S.G.af!.ab!.atlas!)
            if (put(b.feats, stage.id, 120)) findItem(S, b, 'seal')
          }
          if (stage.id.startsWith('cloister.')) {
            const b = ledger(S.G.af!.ab!.atlas!)
            if (put(b.feats, stage.id, 120)) {
              findItem(S, b, treasures[stage.c % 7]!)
              if (road.spine) {
                const a = S.G.af!
                grantWeapon(S, 5 + 2 * stage.c)
                const form = FORMS[stage.c]
                if (form) put(a.p.forms, form, 7)
                for (const move of TEACHES[stage.c]!) put(a.ub!.moves, move, 16)
              }
              tell(S, 'sin:' + arts[stage.c])
              if (!road.spine) S.R.check = 'due'
            }
          }
          if (paths.has(stage.id) || isPassage(stage) || stage.id.endsWith('.gallery'))
            put((road.unlatched ??= []), stage.id + '.' + key, 224)
          const wing = paths.get(stage.id)?.find((q) => q.lock === key)
          if (!road.spine || !stage.id.startsWith('cloister.'))
            tell(S, stage.kind === 'vault' ? 'road.relicFree' : wing ? 'road.unguarded' : 'road.unbarred', f.x, f.y)
        }
      }
      if (isShaft(S.R.ord) || isPassage(stage)) {
        for (const n of S.G.af!.ab!.atlas?.gems ?? []) if (giftOf(n) === 1) S.R.soul = Math.min(100, S.R.soul + 4)
        if (S.G.af!.ab!.atlas?.marks?.includes(0)) {
          S.P.dashCd = 0
          S.P.air = Math.max(S.P.air, S.st.dashes)
        }
        const count = road.spine ? -1 : ++road.bounty
        if (count % 5 === 0) {
          const heal = S.R.hp < S.st.maxHp
          if (heal) S.R.hp++
          else S.R.soul = Math.min(100, S.R.soul + 25)
          tell(S, heal ? 'road.mend' : 'road.surge', f.x, f.y, count)
        }
      }
    }
    if (f.tag === 'titan' && S.R.af.ab.sin.titan) S.R.af.ab.sin.titan.rest = 55
    if (f.tag === 'fallen') {
      m.duel = true
      credit(S, 100, f.x, f.y)
      tell(S, 'sin:The last deserter points down at the bell.')
    }
    if (f.tag === 'scavenger') {
      credit(S, 25, f.x, f.y)
      S.R.aegis++
    }
  },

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
    // App launches opt in. Earlier suspended runs and traces contain no live sin state.
    if (x?.gravity) {
      k.memory ??= memory()
      R.af!.ab.sin = freshSin()
      if (x.giants) R.af!.ab.sin.giants = []
      if (x.tuning) R.af!.ab.sin.tuning = x.tuning
      if (x.road) {
        k.atlas ??= newAtlas()
        R.af!.ab.sin.road = newRoad()
        if (x.spine) {
          k.atlas = { ...newAtlas(), journey: { west: [], entry: '', shrines: [] } }
          k.memory = memory()
          R.af!.ab.s.gate = LAST
          Object.assign(R.af!.ab.sin.road, { spine: true, bounty: 0, saveRoom: 'Village Bridge', savePending: true })
          G.profile.weapons = ['scythe', 'fangs', 'cleaver', 'whip']
          if (R.af!.s.primary !== 'whip') R.af!.s.reserve = 'whip'
          R.shade = null
          G.profile.echo = null
        }
        if (x.again && k.atlas.world) {
          // The finished world opens again. Its seals and guardians stay as they were left.
          const w = k.atlas.world
          if (k.atlas.journey) {
            R.af!.ab.s.gate = LAST
            Object.assign(R.af!.ab.sin.road, { spine: true, bounty: 0, saveRoom: 'Village Bridge', savePending: true })
          }
          R.af!.ab.s.cleared.push(...w.cleared)
          R.af!.ab.sin.giants = [...w.giants]
          Object.assign(R.af!.ab.sin.road, {
            solved: [...w.solved],
            beaten: [0, 1, 2, 3, 4, 5, 6, 7, 8],
            far: { ord: ordAt(LAST - 1), row: LAST - 1 },
            bridge: 3,
          })
          k.atlas.stops = [...new Set([...k.atlas.stops, 0, 1, 2, 3, 4, 5, 6, 7, 8])]
        }
      }
      R.af!.ab.s.broken.push(...k.memory.ruins)
    }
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
    const arena = S.R.af?.ab?.sin?.arena
    if (arena && flying(arena)) S.pull = 0
    const { R, C } = S
    if (!shaftRun(R)) return
    const wide = stageHere(S)
    if (wide) S.half = wide.half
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
    const titan = S.R.af?.ab?.sin?.titan
    if (titan) {
      out.length = 0
      const lair = lairOf(titan)
      if (lair) return supportsOf(lair.st, titan.live!, out, floorY(titan), S.R.ord)
      out.push({ key: 'titan', i: 0, x0: -15, x1: 15, y: floorY(titan), mat: 'stone', ord: S.R.ord })
      return
    }
    const arena = S.R.af?.ab?.sin?.arena
    if (arena && S.R.boss) return ledges(S, out, arena)
    inner.supports(S, out)
    if (onRoad(S.R) && S.R.ord >= SIDE) roadSupports(S, out)
    else if (shaftRun(S.R)) {
      supports(S, out)
      if (onRoad(S.R)) roadSupports(S, out)
    }
  },
  camera(S) {
    const titan = S.R.af?.ab?.sin?.titan
    return titan ? floorY(titan) + Math.max(5, titan.live ? S.P.y - floorY(titan) + 1 : 0) : inner.camera(S)
  },
  ceiling(S) {
    if (!inShaft(S)) return inner.ceiling(S)
    // Nobody climbs back into a finished circle. The bridge stays open above the first row.
    if (S.R.ord !== ordAt(starts[circleOrd(S.R.ord)]!) || (S.R.ord === SHAFT && S.R.startOrd === 0)) return Infinity
    return S.geo.top + 4
  },
  foes(S, list, step, boss) {
    awaken(S)
    const titan = S.R.af?.ab?.sin?.titan
    if (titan) {
      titanTick(S, list, titan)
      if (S.R.af?.ab?.sin?.titan) return
    }
    if (!roadTick(S, list)) world(S, list)
    if (S.R.af?.ab?.sin) beforeGravity(S)
    const arena = S.R.af?.ab?.sin?.arena
    if (arena && S.R.boss && S.R.boss.mode !== 'dead') {
      const before = S.P.sup?.startsWith('sin:') ? S.sups.find((p) => p.key === S.P.sup) : null
      fight(S, list, arena)
      if (before && (arena.c === 1 || arena.c === 2)) {
        const platforms: typeof S.sups = []
        ledges(S, platforms, arena)
        const after = platforms.find((p) => p.key === before.key)
        if (after) {
          S.P.y = after.y + HY
          S.P.x += after.x0 - before.x0
        }
      }
      return
    }
    inner.foes(S, list, step, boss)
  },
  prompt(S, base) {
    if (S.R.af?.ab?.sin?.titan) return null
    const q = mine(S)
    if (!q) return inner.prompt(S, base)
    touch(S, q)
    return null
  },
  control: (S, I) =>
    S.R.af?.ab?.sin?.titan || stageHere(S) ? inner.control(S, I) : steer(S, I, () => inner.control(S, I)),
  mid(S, list) {
    inner.mid(S, list)
    const titan = S.R.af?.ab?.sin?.titan
    if (titan) return contain(S, titan)
    const arena = S.R.af?.ab?.sin?.arena
    if (arena && S.R.boss) drift(S, arena)
    const staged = roadMid(S)
    if (!staged) after(S, list)
    if (S.R.af?.ab?.sin) gravity(S, list, staged)
    if (chapel(S)) strike(S)
  },
  wound(S, c, dmg) {
    const st = stageHere(S)
    const n = isSchool(st) ? spared(S, S.R.af?.ab?.sin?.road?.live, inner.wound(S, c, dmg)) : inner.wound(S, c, dmg)
    const s = on(S)?.a.s
    if (!s?.armor || n <= 0) return n
    s.armor--
    tell(S, 'plate', S.P.x, S.P.y, s.armor)
    return 0
  },
  extraHooks: (S) =>
    S.R.af?.ab?.sin?.titan
      ? []
      : (roadHooks(S) ?? (inShaft(S) ? [...inner.extraHooks(S), ...anchors(S)] : inner.extraHooks(S))),
  springs: (S) => (onRoad(S.R) ? [...inner.springs(S), ...roadSprings(S)] : inner.springs(S)),
  transit(S) {
    if (S.R.af?.ab?.sin?.titan) return true
    const w = on(S)
    const { R, P, geo } = S
    if (w && roadTransit(S)) return true
    if (!w || R.ord >= SIDE) return inner.transit(S)
    if (isShaft(R.ord)) {
      const c = circleOrd(R.ord)
      // A turned courier crosses from one stretch to the next without being set upright.
      const g = P.g
      P.g = 1
      if (P.y < geo.bottom) enterRoom(S, R.ord === ordAt(endOf(c) - 1) ? 4 + 5 * c : R.ord + 1)
      else if (P.y > geo.top) {
        if (R.ord > ordAt(starts[c]!)) enterRoom(S, R.ord - 1)
        else if (R.ord === SHAFT && R.startOrd === 0) enterRoom(S, 0)
      }
      if (isShaft(R.ord)) P.g = g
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
    const road = S.R.af?.ab?.sin?.road
    if (road && S.C.feel?.impact) road.bounty ??= 0
    const w = on(S)
    if (!w) return
    const { R, C } = S
    if (R.ord === 0) ensureRoom(C, R, SHAFT)
    if (road?.spine && R.ord > 0 && R.ord <= 45 && R.ord % 5 === 0) {
      road.saveRoom = 'Sanctuary ' + R.ord / 5
      road.savePending = true
    }
    if (R.ord === 46 && onRoad(R) && !R.af!.ab!.sin!.road!.solved.includes('nadir.memory3'))
      return void enterStage(S, 'nadir.camps')
    if (!isShaft(R.ord)) return
    const { a } = w
    const s = a.s
    const here = firstRow(R.ord)
    const c = circleAt(here)
    if (S.P.sup === S.geo.plats[0]!.key) {
      const n = ordAt(a.from) === R.ord ? a.from : here
      if (circleAt(s.gate) !== c || s.gate < n)
        s.gate = (onRoad(R) ? (m: number) => gateOn(S, m) : gateFrom)(n === s.gate ? n : Math.max(n, starts[c]!))
      standOn(S, n, s.cleared.includes(n) ? -6 : undefined)
    }
    for (const o of Object.keys(R.rooms).map(Number)) if (isShaft(o) && Math.abs(o - R.ord) > 1) delete R.rooms[o]
    prune(S, a, R.ord - 1, R.ord + 1)
  },
  late(S) {
    const w = inShaft(S)
    if (w && S.R.act % 120 === 0) forget(w.a.s)
    inner.late(S)
    if (S.R.af?.ab?.sin) aftermath(S)
    if (onRoad(S.R)) {
      ledgerTick(S)
      hunting(S)
      if (!S.R.af?.ab?.sin?.road?.spine) comforts(S)
      roadLate(S)
    }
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
  const st = stageHere(S)
  if (st) {
    if (a.sin?.road?.spine && st.id === 'walk.' + st.c + '.5' && !S.G.af!.ab!.atlas!.hunts.includes(st.c)) {
      const locked = st.c === 7 && S.G.af!.p.seals.length < 7
      const duel = ask(
        998,
        'ab.road.duel',
        -32,
        baseOf(st),
        locked ? 'Collect seven guardian seals' : 'Challenge the hidden guardian',
      )
      if (duel) return duel
    }
    const exit = exitAt(st, S)
    if (exit)
      return {
        i: 999,
        kind: 'ab.road.cross',
        x: exit.x,
        y: baseOf(st) + exit.y + 0.9,
        p: exitLabel(exit, S.G.af!.ab!.atlas!, a.sin!.road!),
      }
    const L = lifeOf(S, st)
    for (const [i, f] of st.folk.entries()) {
      if (!all(L, f.when)) continue
      const kind = f.id === 'leave' ? 'leave' : f.id.startsWith('door.') ? 'door' : f.id.startsWith('quest.') ? 'quest' : f.look === 'altar' ? 'read' : 'talk' // prettier-ignore
      const q = ask(1000 + i, `ab.road.${kind}`, f.x, baseOf(st) + f.y, f.id)
      if (q) return q
    }
    return null
  }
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
  if (q.kind.startsWith('ab.road.')) {
    const id = String(q.p)
    if (q.kind === 'ab.road.duel') {
      const c = stageHere(S)!.c
      if (c !== 7 || S.G.af!.p.seals.length >= 7) guardianDuel(S, a.sin!.road!, c)
    } else if (q.kind === 'ab.road.cross') {
      const exit = exitAt(stageHere(S)!, S)
      if (exit) cross(S, exit)
    } else if (q.kind === 'ab.road.door') enterStage(S, id.slice(5))
    else if (q.kind === 'ab.road.leave') leaveStage(S, stageHere(S)!)
    else if (q.kind === 'ab.road.quest') errand(S, Number(id.slice(6)))
    else tell(S, `road.talk:${id}`)
    return
  }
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
  credit(S, a.sin?.stolen ? 40 : 45, RELIC_X, S.geo.plats[0]!.y + 1.5)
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
