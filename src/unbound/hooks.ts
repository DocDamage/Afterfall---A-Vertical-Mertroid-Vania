import { scriptedDuel } from '../sim/foes.ts'
import { hostile } from '../afterfall/arms.ts'
import { bits } from '../afterfall/kit/rules.ts'
import { BIT } from '../input/frame.ts'
import { living } from '../living/hooks.ts'
import { bossBox } from '../sim/boss.ts'
import type { Contact } from '../sim/combat.ts'
import { foeBox } from '../sim/foes.ts'
import type { Ask, Hooks } from '../sim/hooks.ts'
import { addSoul, hitBall, sign, type S } from '../sim/kit.ts'
import type { Intent } from '../sim/player.ts'
import type { Foe, Shot } from '../sim/types.ts'
import { aftermath, clockwork, during, formOf, great, landed, pick, unboundForm } from './arms.ts'
import { effect, stepFx, stepJudge, unit } from './arts.ts'
import { command } from './commands.ts'
import { convert, mourn, stepCreature, stung, wards } from './foes.ts'
import { crown, stepGuardian, wearPart } from './guardians.ts'
import { isOwnMode, ownEntered, ownFell, ownTransit, stepModes } from './modes.ts'
import { batter, begin as arrive, fallen, follow, mine, stepPlaces, touch, weatherOf } from './places.ts'
import { FAMILY, isOwn, isRelic, newPost, newVault, on, OPEN, practice, tell } from './state.ts'
import { stepTravel, stopTravel, travelKeys } from './travel.ts'

/** Every new control. The base keeps these presses through hit stop. */
export const KEYS =
  BIT.heavy | BIT.art | BIT.travel | BIT.cycle | BIT.overdrive | BIT.finish | BIT.power | BIT.stride | BIT.parry
const inner = living

export const unbound: Hooks = {
  ...inner,
  edge: inner.edge | KEYS,

  begin(G, R, o) {
    inner.begin(G, R, o)
    const k = (G.af!.ub ??= newVault(false))
    const m = R.af!.ch?.practice ? 'practice' : R.af!.ch?.mode
    if (!k.on || (m && !OPEN.includes(m))) return
    R.af!.ub = newPost()
    R.af!.ub.weather = weatherOf(R.seed, k.visits)
    R.af!.ub.st = 100 + 5 * k.routes.length
    const own = (w: string) => isRelic(w) && (m === 'practice' || k.keys.includes(FAMILY.indexOf(w)))
    const s = R.af!.s
    if (own(k.first)) {
      if (!s.reserve && !own(k.second)) s.reserve = ''
      s.primary = R.weapon = k.first as never
    }
    if (own(k.second) && k.second !== s.primary) s.reserve = k.second as never
  },
  stats(st, G) {
    inner.stats(st, G)
    const a = G.run?.af?.ub
    if (!a) return
    if (a.boost > 0) st.dmg *= 1.25
    if (G.run!.af!.s.active === 'unbound') {
      st.dmg *= 1.15
      st.shards *= 1.25
    }
  },
  early(S) {
    inner.early(S)
    const w = on(S)
    if (!w) return
    // The eighth form turns gravity and time a little for as long as it lasts.
    if (formOf(S) === 7 && S.R.act % 240 === 0) {
      w.a.slow = Math.max(w.a.slow, 30)
      S.P.air = Math.max(S.P.air, 1)
    }
  },
  foes(S, list, step, boss) {
    const w = on(S)
    if (!w) return inner.foes(S, list, step, boss)
    const { a } = w
    const { R } = S
    const still = a.slow > 0 && R.act % 5 !== 0
    inner.foes(
      S,
      list,
      () => {
        if (still) {
          for (const f of R.foes) {
            f.px = f.x
            f.py = f.y
          }
          return
        }
        const all = R.foes
        const own = all.filter((f) => isOwn(f.kind) && !scriptedDuel(S, f))
        R.foes = all.filter((f) => !own.includes(f))
        step()
        const fresh = R.foes.filter((f) => !all.includes(f))
        const live = new Set([...R.foes, ...own])
        R.foes = [...all.filter((f) => live.has(f)), ...fresh]
        for (const f of own) if (R.foes.includes(f)) stepCreature(S, f, list)
      },
      () => {
        if (a.slow > 0 && R.act % 2 === 0) {
          if (R.boss) {
            R.boss.px = R.boss.x
            R.boss.py = R.boss.y
          }
          return
        }
        boss()
      },
    )
    if (!(a.slow > 0 && R.act % 2 === 0)) stepGuardian(S)
  },
  shots(S, list, step) {
    const w = on(S)
    if (w && w.a.slow > 0 && S.R.act % 5 !== 0) {
      for (const q of S.R.shots) {
        q.px = q.x
        q.py = q.y
      }
      return
    }
    inner.shots(S, list, step)
  },
  control(S, I) {
    const w = on(S)
    if (!w) return inner.control(S, I)
    const { a } = w
    const { P, R } = S
    if (a.leapt && (P.sup !== null || P.hook || P.ledge)) delete a.leapt
    if (stepJudge(S)) return true
    // Keep a tap made during hit stop until the first frame that can cancel into guard.
    const hit = P.atk?.impact
    if (I.pressed & BIT.parry && hit && P.atk!.t < hit.at + 5) P.pend |= BIT.parry
    // The guard has a button of its own. It plays the chord that older descents need.
    if (
      I.pressed & BIT.parry &&
      !R.af!.guard &&
      R.af!.whiff <= 0 &&
      (!P.atk || (P.atk.impact && P.atk.t >= P.atk.impact.at + 5))
    ) {
      P.atk = null
      a.q = null
      if (a.mt > 0) stopTravel(S)
      I.pressed |= BIT.strike | BIT.dash
    }
    if (unboundForm(S, I)) void 0
    if (great(S, I)) return true
    travelKeys(S, I)
    pick(S, I)
    // Older pickers see neither the presses that were answered here nor the buffer of the base.
    const ab = P.ab
    const swapped = I.pressed & bits.swap
    const strike = I.pressed & BIT.strike
    if (strike && !(I.pressed & BIT.dash) && !(P.dash && P.dash.t <= 3) && !(I.held & bits.ability))
      I.pressed &= ~BIT.strike
    I.pressed &= ~bits.swap
    P.ab = 0
    P.charged = 0
    const own = inner.control(S, I)
    P.ab = 0
    I.pressed |= swapped
    void ab
    if (own) {
      if (a.mt > 0) stopTravel(S)
      return true
    }
    if (P.ledge || P.stun > 0 || P.cur) {
      if (a.mt > 0) stopTravel(S)
      return false
    }
    return stepTravel(S, I)
  },
  prompt(S, base) {
    const q = choose(S, near(S, base))
    if (!q || !q.kind.startsWith('ub.')) return inner.prompt(S, base)
    return touch(S, q) ? null : q
  },
  leap(S) {
    const a = on(S)?.a
    if (!a || a.leapt || a.mt > 0) return false
    a.leapt = true
    return true
  },
  strike: (S, I) => (on(S) ? true : inner.strike(S, I)),
  swing(S, at, m) {
    if (on(S)) {
      during(S, at, m)
      batter(S, at, m)
    }
    return inner.swing(S, at, m)
  },
  blocks: (S, f, m) =>
    on(S) && !scriptedDuel(S, f) ? wards(S, f, m) || !!inner.blocks?.(S, f, m) : !!inner.blocks?.(S, f, m),
  struck(S, f, m, first) {
    inner.struck(S, f, m, first)
    if (!on(S)) return
    if (f === 'boss') {
      if (first) wearPart(S, m, unit(S) * m.damageFactor)
    } else if (first && !scriptedDuel(S, f)) stung(S, f)
    landed(S, f, m, first)
  },
  mid(S, list) {
    inner.mid(S, list)
    if (!on(S)) return
    stepFx(S)
    aftermath(S)
  },
  supports(S, out) {
    inner.supports(S, out)
    const w = on(S)
    if (!w) return
    for (const q of w.a.fx)
      if (q.k === 'floor')
        out.push({
          key: `ub:${q.id}`,
          y: q.y,
          x0: q.x - q.r,
          x1: q.x + q.r,
          mat: 'arch',
          ord: S.R.ord,
          i: 300 + (q.id % 90),
        })
  },
  defend(S, list) {
    const w = on(S)
    if (w && list.length) guardMoves(S, list)
    return inner.defend(S, list)
  },
  wound(S, c, dmg) {
    const n = inner.wound(S, c, dmg)
    // One wound is the whole attempt.
    return on(S) && S.R.af!.ch?.mode === 'flawless' && n > 0 ? Math.max(n, S.R.hp) : n
  },
  hurt(S, c, dmg) {
    inner.hurt(S, c, dmg)
    const w = on(S)
    if (!w) return
    stopTravel(S)
    w.a.q = null
    w.a.judge = null
    if (c.shot?.art === 'ub.web') S.P.stun += 26
    if (w.a.trial) w.a.trial.hits++
  },
  flush(S) {
    const w = on(S)
    if (w) {
      mourn(S)
      fallen(S)
      for (const e of S.ev) if (e.kind === 'victory') crown(S, w.k, e.id)
    }
    inner.flush(S)
  },
  entered(S, first) {
    inner.entered(S, first)
    const w = on(S)
    if (!w) return
    clearRoom(S)
    ownEntered(S, first)
  },
  transit(S) {
    if (on(S) && (isOwnMode(S) || S.R.af!.ch?.practice === 'story') && S.R.ord < 2_000_000) return ownTransit(S)
    return inner.transit(S)
  },
  defeated(S, id) {
    return on(S) && isOwnMode(S) ? ownFell(S) : inner.defeated(S, id)
  },
  command: command(inner.command),
  refuse(G, type) {
    const m = G.run?.af?.ub ? G.run.af.ch?.mode : ''
    if (m === 'letters' || m === 'eclipse') return type === 'descend' ? 'This challenge ends here.' : ''
    return inner.refuse(G, type)
  },
  late(S) {
    inner.late(S)
    // A wall or a bounce gives the second jump back.
    if (S.R.af?.ub?.leapt && S.ev.some((e) => e.kind === 'bounce' || (e.kind === 'jump' && e.id === 'wall')))
      delete S.R.af.ub.leapt
    const w = on(S)
    if (!w) return
    if (w.a.at !== `${S.R.ord}`) clearRoom(S)
    clockwork(S)
    stepPlaces(S)
    stepModes(S)
    // Practice points of the older weapons do not exist for a relic.
    const xp = S.G.af!.p.xp
    for (const id of Object.keys(xp)) if (isRelic(id)) delete xp[id]
  },
  spawned(S, f) {
    inner.spawned(S, f)
    if (S.R.af?.ub) convert(S, f)
  },
}

let near: (S: S, base: () => Ask | null) => Ask | null = () => null
/** The older layers tell which of their prompts would answer. */
export const useNear = (f: typeof near) => void (near = f)
const gap = (S: S, q: Ask) => Math.hypot(S.P.x - q.x, S.P.y - q.y)
/** The one prompt that would answer, without side effects. */
export function choose(S: S, other: Ask | null): Ask | null {
  const q = mine(S)
  return q && (!other || (other.kind !== 'living.spare' && gap(S, q) <= gap(S, other))) ? q : other
}
export { practice }

/** Leaves everything behind that belonged to the last room. */
function clearRoom(S: S) {
  const { a } = on(S)!
  const at = `${S.R.ord}`
  if (a.at === at) return
  const back = a.at !== ''
  a.at = at
  if (back) follow(S)
  arrive(S)
  stopTravel(S)
  a.fx = a.fx.filter((q) => q.k === 'ally' || q.k === 'double')
  for (const q of a.fx) {
    q.x = S.P.x
    q.y = S.P.y
  }
  a.anchor = null
  a.splat = {}
  a.drops = {}
}

/** Techniques that answer attacks: surfing bounces off shots, skating ignores the ground, open jaws eat shots. */
function guardMoves(S: S, list: Contact[]) {
  const { a } = on(S)!
  const { P, R } = S
  const drop = (test: (c: Contact) => boolean) => {
    for (let i = list.length - 1; i >= 0; i--) if (test(list[i]!)) list.splice(i, 1)
  }
  const eat = (q: Shot) => (R.shots = R.shots.filter((o) => o !== q))
  if (a.mt > 0 && a.move === 9) drop((c) => c.kind === 'world')
  if (a.mt > 0 && a.move === 5)
    drop((c) => {
      if (!c.shot?.soft) return false
      eat(c.shot)
      P.vy = P.g * 11
      P.sup = null
      P.air = Math.max(P.air, 1)
      stopTravel(S)
      tell(S, 'surfed', c.x, c.y)
      return true
    })
  const jaws = formOf(S) === 7 || (R.weapon === 'devourer' && !!R.af!.guard)
  if (jaws)
    drop((c) => {
      if (!c.shot?.soft || a.stored >= 5) return false
      eat(c.shot)
      a.stored++
      addSoul(S, 6)
      tell(S, 'swallowed', c.x, c.y)
      return true
    })
} // prettier-ignore
export { bossBox, effect, foeBox, hitBall, hostile, sign }
export type { Foe, Intent }
