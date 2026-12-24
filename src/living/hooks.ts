import { hooks } from '../afterfall/hooks.ts'
import { D as AF } from '../afterfall/kit/rules.ts'
import { sideCam, sideId } from '../afterfall/pocket.ts'
import { SIDE, story } from '../afterfall/state.ts'
import { bits } from '../afterfall/kit/rules.ts'
import { BIT } from '../input/frame.ts'
import { bilePhase, flamePhase } from '../sim/rooms.ts'
import type { Ask, Hooks } from '../sim/hooks.ts'
import { HY, sign, type S } from '../sim/kit.ts'
import { bossBox } from '../sim/boss.ts'
import { rise, type Intent } from '../sim/player.ts'
import type { Player } from '../sim/types.ts'
import { REAPER_ORD, slotOf } from '../world/route.ts'
import { approachPrompt, ninthTurn, onward, stepApproach, stepWeight, weightHook } from './bosses.ts'
import { command } from './commands.ts'
import { blocks, free, meet, pained, spare, think, yielding } from './foes.ts'
import { announce, counts, cues, foeKey, relate, roomKey, toll, translate } from './hear.ts'
import { arriveHub, hubPrompt, stepHub } from './hub.ts'
import { install, type Port } from './kit/adapter.ts'
import { respawn } from './kit/support.ts'
import {
  endSkim,
  follow,
  holdBank,
  LEISURE,
  motion,
  onSkim,
  resetMotion,
  settleMotion,
  skimSups,
  surf,
  wallJump,
} from './motion.ts'
import { arrive, keepPath, placePrompt, stepPlace, touch } from './places.ts'
import { isQuiet, spaceId } from './rooms.ts'
import { leave, scenePrompt, sceneSups, sceneTouch, stepScene } from './scene.ts'
import { active, newLife, newLive, OPEN_MODES, tell } from './state.ts'
import type { Life, Live } from './types.ts'

const intents = new WeakMap<S, Intent>()
const moved = new WeakMap<Player, string>()
const none: Intent = { ix: 0, iy: 0, dn: false, up: false, held: 0, pressed: 0 }

/** Hostile actors near by, a live guardian, a locked gate, a contest or moving ground. Rest never starts there. */
export function busy(S: S): boolean {
  const { R, P } = S
  if (S.room.lock === 1 || (R.boss && R.boss.mode !== 'dead') || S.geo.room.role === 'boss') return true
  if (R.af!.ch?.mode === 'ascent' || R.af!.lifting.some((v) => v !== 0)) return true
  if (P.sup?.includes(':a') || P.mat === 'crumble') return true
  const calm = R.af!.lw?.minds ?? {}
  if (R.foes.some((f) => f.hp > 0 && Math.hypot(f.x - P.x, f.y - P.y) < 9 && !['sleep', 'yield', 'neutral', 'leave'].includes(calm[f.id]?.as ?? '')))
    return true
  if (R.shots.some((q) => Math.hypot(q.x - P.x, q.y - P.y) < 6)) return true
  return S.geo.hazards.some(
    (h) =>
      ((h.kind === 'bile' && bilePhase(S.room.t) !== 'rest') || (h.kind === 'flame' && flamePhase(S.room.t) !== 'rest')) &&
      Math.hypot(h.x - P.x, h.y - P.y) < 4,
  )
} // prettier-ignore

const port: Port = {
  get(S) {
    const w = active(S)
    return w ? { profile: w.k.p, run: w.a.run, travel: w.a.travel, get pose() { return w.a.pose }, set pose(v) { w.a.pose = v } } : undefined // prettier-ignore
  },
  query(S) {
    const w = active(S)
    return {
      input: motion(S, intents.get(S) ?? none),
      beside: !!w?.a.seat?.key.startsWith('res:') && sideId(S) === 'station',
      combat: busy(S),
    }
  },
  cue(S, key) {
    if (key === 'wake' || key === 'fold') cues.set(S.P, [...(cues.get(S.P) ?? []), key])
    else moved.set(S.P, key)
  },
}

/** The original expansion behind the kit's adapter. Its two late steps run first, so the kit reads a finished batch. */
const inner: Hooks = install(
  {
    ...hooks,
    flush: () => undefined,
    late: () => undefined,
    control(S, I) {
      intents.set(S, I)
      return hooks.control(S, I)
    },
  },
  port,
)

/** Weighs everything that happened up to now against the ledger. */
function weigh(S: S, k: Life, a: Live, step: 'flush' | 'late') {
  relate(S, k, a)
  const was = counts(k)
  const hp = S.ev.some((e) => e.kind === 'victory') ? a.wonHp : S.R.hp
  const view = { ...S, ev: translate(S, a), R: { ...S.R, hp } } as S
  inner[step](view)
  announce(S, k, was)
  for (const c of cues.get(S.P) ?? []) tell(S, `moth:${c}`)
  cues.delete(S.P)
}

/** Prompt of this layer, nearest first. */
export function mine(S: S): Ask | null {
  const w = active(S)
  if (!w || S.P.sup === null) return null
  const f = yielding(S, w.a)
  if (f) return { i: 930, kind: 'living.spare', x: f.x, y: f.y + 0.6, p: f.id }
  const side = sideId(S)
  if (side === 'station') return hubPrompt(S, w.k)
  if (side.startsWith('approach.')) return approachPrompt(S, w.k)
  if (spaceId(side)) return scenePrompt(S, w.k, w.a)
  return side ? null : placePrompt(S, w.k, w.a)
}
const far = (S: S, q: Ask) => Math.hypot(S.P.x - q.x, S.P.y - q.y)
/** The one prompt that would answer, without side effects. Ordinary objects win a tie. */
export function choose(S: S, other: Ask | null): Ask | null {
  const q = mine(S)
  return q && (!other || q.kind === 'living.spare' || far(S, q) < far(S, other)) ? q : other
}

function leisureKey(S: S, I: Intent, a: Live): 1 | -1 | 0 {
  const { P, R } = S
  if (I.held & LEISURE) a.hush++
  else {
    if (a.hush > 0 && a.hush <= 14 && P.sup !== null && !P.atk && !busy(S)) {
      R.ask = 'living.leisure'
      R.askAt = `${R.ord}:939`
    }
    a.hush = 0
  }
  if (!a.hush || P.sup === null) return 0
  // A held key walks softly and keeps the view where it was from its first tick, so a step back stays a step back.
  if (a.hush > 14) I.ix *= 0.35
  return P.face
}

export const living: Hooks = {
  ...inner,
  edge: hooks.edge | LEISURE,

  begin(G, R, o) {
    hooks.begin(G, R, o)
    const m = R.af!.ch?.mode
    if (!G.af!.lw?.on || R.af!.ch?.practice || (m && !OPEN_MODES.includes(m))) return
    R.af!.lw = newLive(R)
    R.af!.lw.hpWas = R.hp
    R.af!.lw.run.one = R.hp === 1
  },
  supports(S, out) {
    hooks.supports(S, out)
    if (!active(S)) return
    skimSups(S, out)
    sceneSups(S, out)
  },
  ceiling: (S) => (active(S) && spaceId(sideId(S)) === 'descent' ? Infinity : hooks.ceiling(S)),
  early(S) {
    const w = active(S)
    if (!w) return hooks.early(S)
    const { a } = w
    a.hpWas = S.R.hp
    // A checkpoint may bring back an earlier copy of the latch.
    if (a.run.death && !S.R.over) respawn(a.run, w.k.p, S.R.hp)
    const pose = a.pose
    const was = counts(w.k)
    inner.early(S)
    // Long airtime and patience are counted here, outside the ledger of events.
    announce(S, w.k, was)
    // A chosen gesture stays until the courier does something else.
    const chosen = ['adjust', 'inspect', 'look', 'journal', 'sit', 'tea', 'sheathe', 'draw'].includes(pose) && a.leis !== -1
    if (a.pose === 'rest' && chosen && !S.fr.held && !S.fr.pressed && !S.fr.x && a.quiet < 480) a.pose = pose
    if (a.leis > 0) a.leis++
    if (a.seat) {
      a.quiet++
      if (S.fr.x || S.fr.y || S.fr.pressed || S.P.sup === null) a.seat = null
      else a.pose = 'sit'
    } else if (a.pose !== 'rest') a.quiet++
    else a.quiet = 0
  },
  foes(S, list, step, boss) {
    const w = active(S)
    if (!w) return hooks.foes(S, list, step, boss)
    const { R } = S
    const own = think(S, w.k, w.a, list)
    if (!own.length) return hooks.foes(S, list, step, boss)
    // Actors with their own mind stay in the room but leave the ordinary controllers alone.
    const set = new Set(own)
    const all = R.foes
    R.foes = all.filter((f) => !set.has(f))
    hooks.foes(S, list, step, boss)
    const live = new Set(R.foes)
    R.foes = [...all.filter((f) => set.has(f) || live.has(f)), ...R.foes.filter((f) => !all.includes(f))]
  },
  prompt(S, base) {
    const w = active(S)
    if (!w) return hooks.prompt(S, base)
    const q = mine(S)
    if (q) {
      const other = spaceId(sideId(S)) || sideId(S).startsWith('approach.') ? null : hookPeek(S, base)
      if (!other || q.kind === 'living.spare' || far(S, q) < far(S, other)) {
        if (q.kind === 'living.spare') {
          const f = S.R.foes.find((x) => x.id === q.p)
          if (f) spare(S, w.k, w.a, f)
          return null
        }
        if (q.kind === 'living.onward') {
          w.a.door = 'onward'
          return null
        }
        if (sideId(S) && sceneTouch(S, w.k, w.a, q)) return null
        return touch(S, w.k, w.a, q) ? null : q
      }
    }
    return hooks.prompt(S, base)
  },
  control(S, I) {
    const w = active(S)
    if (!w) return hooks.control(S, I)
    const { a } = w
    const { P } = S
    const before = { vx: P.vx, u: rise(P), g: P.g }
    const back = leisureKey(S, I, a)
    if (S.R.ask) return true
    intents.set(S, I)
    if (I.pressed & BIT.strike) a.leis = 0
    if (a.carry > 14) S.vmax = a.carry
    if (surf(S, I, a)) return true
    holdBank(S, I, a, motion(S, I))
    if (a.skim && (Math.abs(P.vx) < 12 || I.ix * sign(P.vx) < -0.2 || a.travel.skim >= 36)) endSkim(S, a)
    moved.delete(P)
    const held = P.sup
    const own = inner.control(S, I)
    const key = moved.get(P)
    if (key) {
      follow(S, a, key)
      tell(S, `move.${key}`, P.x, P.y, key === 'chain' ? a.travel.links : 0)
    }
    if (a.skim && key !== 'skim' && held && onSkim(S)) endSkim(S, a)
    if (back) {
      // The base turns toward the stick. Soft steps do not.
      steps.set(S, { face: back, before })
    } else steps.set(S, { face: 0, before })
    return own
  },
  blocks: (S, f, m) => {
    const w = active(S)
    return !!w && blocks(S, w.a, f, m)
  },
  turn: (S) => {
    const w = active(S)
    return w ? ninthTurn(S, w.a) : undefined
  },
  struck(S, f, m, first) {
    hooks.struck(S, f, m, first)
    const w = active(S)
    if (w && f !== 'boss' && first) pained(S, w.a, f)
  },
  extraHooks: (S) => {
    const w = active(S)
    return w ? [...hooks.extraHooks(S), ...weightHook(S, w.a)] : hooks.extraHooks(S)
  },
  springs(S) {
    const out = hooks.springs(S)
    const w = active(S)
    if (!w || !w.k.moves) return out
    for (const q of S.geo.props) {
      if (q.kind !== 'bell') continue
      const at = w.a.rings[`${S.R.ord}:${q.i}`]
      const pulse = `${S.R.ord}:${q.i}:${at}`
      if (at === undefined || S.R.act - at > 60 || w.a.skip === pulse) continue
      out.push({ x: q.x, y: q.fy + 1.5, use: () => {
        w.a.skip = pulse
        w.a.skipAt = S.R.act
      } })
    }
    return out
  }, // prettier-ignore

  mid(S, list) {
    const w = active(S)
    if (!w) return hooks.mid(S, list)
    const { k, a } = w
    const { R, P } = S
    const m = steps.get(S)
    if (m?.face && P.sup !== null && !P.atk) {
      P.face = m.face
      a.back = Math.abs(P.vx) > 0.5 && sign(P.vx) !== P.face ? a.back + 1 : 0
    } else a.back = 0
    if (m) {
      if (k.moves) wallJump(S, m.before)
      if (P.g !== m.before.g) a.flipAt = R.act
    }
    bellBlade(S, k, a)
    const own = R.af!.bolts.filter((q) => q.kind === 'reflect' && a.owns[q.id])
    const alive = new Set(R.foes.map((f) => f.id))
    const boss = !!R.boss && R.boss.mode !== 'dead'
    hooks.mid(S, list)
    for (const q of own) {
      const id = a.owns[q.id]!
      if (id === 'boss' ? boss && R.boss?.mode === 'dead' && q.hits.includes('boss') : alive.has(id) && q.hits.includes(id) && !R.foes.some((f) => f.id === id && f.hp > 0))
        tell(S, `reflectKill:${id}`, q.x, q.y)
    }
    for (const id of Object.keys(a.owns)) if (!R.af!.bolts.some((q) => q.id === id)) delete a.owns[id]
    stepWeight(S, a, list)
    const side = sideId(S)
    if (side === 'station') stepHub(S, a)
    else if (side.startsWith('approach.')) stepApproach(S, k, a)
    else if (spaceId(side)) stepScene(S, k, a)
  }, // prettier-ignore
  defend(S, list) {
    const w = active(S)
    if (!w) return hooks.defend(S, list)
    if (isQuiet(sideId(S))) return true
    const old = new Set(S.R.af!.bolts.map((q) => q.id))
    const out = hooks.defend(S, list)
    for (const q of S.R.af!.bolts) {
      if (q.kind !== 'reflect' || old.has(q.id)) continue
      const c = list.find((v) => v.shot)?.shot
      if (c) w.a.owns[q.id] = c.boss ? 'boss' : c.from
    }
    return out
  },
  hurt(S, c, dmg) {
    hooks.hurt(S, c, dmg)
    const w = active(S)
    if (!w) return
    resetMotion(w.a)
    w.a.seat = null
    w.a.killer = killer(S, c.id, c.shot?.from)
  },
  flush(S) {
    hooks.flush(S)
    const w = active(S)
    if (w) weigh(S, w.k, w.a, 'flush')
  },
  transit(S) {
    // Quiet spaces and approaches change rooms through their own doors only.
    const w = active(S)
    if (!w || !isQuiet(sideId(S))) return hooks.transit(S)
    const door = w.a.door
    w.a.door = ''
    if (door === 'leave') leave(S, w.k, w.a)
    else if (door === 'onward' && onward(S, w.k, w.a) && sideId(S).startsWith('hidden.')) guard(S)
    return true
  },
  entered(S, first) {
    const w = active(S)
    if (!w) return hooks.entered(S, first)
    const { k, a } = w
    const from = S.C.rooms[a.tid]
    // The way home allows ordinary exits. Any other jump between floors is a shortcut.
    if (from && S.R.af!.ch?.mode === 'ascent' && S.R.ord < SIDE && a.at < SIDE && S.R.ord !== a.at + 1) tell(S, 'shortcut')
    if (from && first && S.R.ord === a.at + 1) {
      if ((from.role === 'shaft' || from.role === 'quantum') && S.R.ord < SIDE) {
        tell(S, `traversalExit:${from.id}`)
        weigh(S, k, a, 'late')
      }
      k.fresh = true
      keepPath(k, a)
    }
    // The room name of the ledger is the plain one, so optional packs share it.
    a.run.room = roomKey(S) === a.run.room ? a.run.room : ''
    inner.entered(S, first)
    a.run.room = roomKey(S)
    enter(S, k, a, first)
    if (first && S.geo.room.role === 'boss' && S.R.boss?.mode === 'intro' && S.R.ord !== REAPER_ORD) guard(S)
  },
  late(S) {
    hooks.late(S)
    const w = active(S)
    if (!w) return
    const { k, a } = w
    // Side rooms open without the usual arrival, so a change is noticed here.
    if (a.tid !== S.geo.room.id || a.at !== S.R.ord) enter(S, k, a, false)
    const { R } = S
    // The way back to the arena door closes with the fight.
    if (R.check && R.check !== 'due' && !R.over && !R.af?.ab?.sin?.titan && !R.af?.ab?.sin?.road && (!R.boss || R.boss.mode === 'dead')) R.check = null
    if (sideId(S) === '') stepPlace(S, k, a)
    else {
      a.t++
      a.still = S.P.sup !== null && Math.abs(S.P.vx) < 0.05 && !S.fr.held && !S.fr.x ? a.still + 1 : 0
    }
    settleMotion(S, a)
    weigh(S, k, a, 'late')
  },
  camera(S) {
    const w = active(S)
    if (w && spaceId(sideId(S)) === 'descent') return S.P.y - 2
    return hooks.camera(S)
  },
  rang(S, key) {
    hooks.rang(S, key)
    const w = active(S)
    if (!w) return
    const was = counts(w.k)
    toll(S, w.k, w.a, Number(key.split(':')[2]))
    if (S.R.af!.ch?.mode === 'ascent' && S.R.af!.ch.over === 'won') tell(S, 'ascent')
    inner.late({ ...S, ev: translate(S, w.a) } as S)
    announce(S, w.k, was)
  },
  command,
  retried(S) {
    // The introduction was seen. One tick is left of it, so the first attack follows its ordinary path.
    const { boss: b, af } = S.R
    if (!active(S) || b?.mode !== 'intro') return
    b.t = Math.max(b.t, b.n - 2)
    if (af!.hb?.mode === 'intro') af!.hb.t = Math.max(af!.hb.t, af!.hb.n - 2)
    S.R.hold = Math.max(S.R.hold, 12)
  },
  ended(G, how) {
    const k = G.af?.lw
    const a = G.run?.af?.lw
    if (k && a && k.on) {
      const g = how === 'settle' ? k.p.ghost : a.run.trail
      const top = g[0]
      if (top) k.prior = g.slice(-60).flatMap((p) => [p[1]! - top[1]!, p[2]! - top[2]!])
      if (how === 'settle') memento(G.af!.p.letters, k)
    }
    hooks.ended(G, how)
  },
} // prettier-ignore

/** Remembers the doorstep of a guardian, unless the attempt forbids a second try. */
export function guard(S: S) {
  if (!hooks.refuse(S.G, 'phase')) S.R.check = 'due'
}

const steps = new WeakMap<S, { face: 1 | -1 | 0; before: { vx: number; u: number; g: 1 | -1 } }>()

function enter(S: S, k: Life, a: Live, first: boolean) {
  const warp = a.tid !== ''
  const scene = a.scene
  const weight = a.weight
  const replay = a.replay
  arrive(S, k, a, first)
  if (warp) resetMotion(a)
  const side = sideId(S)
  if (isQuiet(side)) a.scene = scene
  if (side.startsWith('hidden.')) Object.assign(a, { weight, replay })
  if (side && side !== 'station') {
    a.run.room = side
    a.run.hurt = 0
  }
  if (side === 'station') arriveHub(S, k, a)
  meet(S, a)
}

/** Every fifth death one rescued resident brings a keepsake that nobody claimed. It pays nothing. */
function memento(letters: string[], k: Life) {
  if (!k.p.deaths || k.p.deaths % 5) return
  const tx = `memento/${k.p.deaths}`
  if (k.tx.includes(tx)) return
  k.tx.push(tx)
  if (k.tx.length > 96) k.tx.shift()
  const id = AF.branches.map((b) => b.id).find((b) => letters.includes(b) && !k.mementos.includes(b))
  if (id) k.mementos.push(id)
}

function hookPeek(S: S, base: () => Ask | null): Ask | null {
  // The original prompt may answer at once in an annex. Those rooms have no prompts of this layer.
  return peekFn ? peekFn(S, base) : null
}
let peekFn: ((S: S, base: () => Ask | null) => Ask | null) | null = null
export const usePeek = (f: typeof peekFn) => void (peekFn = f)

/** A blade that meets a bell rings it. The keys of the Ledger are not touched. */
function bellBlade(S: S, k: Life, a: Live) {
  const { P, R } = S
  const t = P.atk
  if (!t || !k.moves || S.geo.room.role === 'boss') return
  const m = S.C.moves[t.key]!
  if (t.t < m.windup || t.t >= m.windup + m.active || t.hits.includes('toll')) return
  for (const q of S.geo.props) {
    if (q.kind !== 'bell') continue
    const reach = m.reach + 0.9
    if (Math.abs(q.x - P.x) > reach || Math.abs(q.fy + 1.5 - P.y) > (t.ay ? reach + 0.6 : 1.7)) continue
    const at = a.rings[`${R.ord}:${q.i}`]
    if (at !== undefined && R.act - at < 60) continue
    t.hits.push('toll')
    toll(S, k, a, q.i)
  }
}

/** Stable name of whatever dealt the last wound. */
function killer(S: S, id: string, from?: string): string {
  const { R, P } = S
  const f = R.foes.find((x) => x.id === from) ?? R.foes.filter((x) => x.kind === id).sort((x, y) => Math.hypot(x.x - P.x, x.y - P.y) - Math.hypot(y.x - P.x, y.y - P.y))[0]
  if (f) return foeKey(S, f)
  if (R.boss && R.boss.mode !== 'dead' && id !== 'world') return R.boss.id
  return id === 'world' ? '' : id
} // prettier-ignore
export { bits, bossBox, free, HY, newLife, sideCam, slotOf, story }
