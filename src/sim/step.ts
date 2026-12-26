import type { Content } from '../content/load.ts'
import { BIT, type InputFrame } from '../input/frame.ts'
import type { GameEvent, GameState } from './types.ts'
import { context, emit, refresh, type S } from './kit.ts'
import { control, decay } from './player.ts'
import { defend, needle, stepAttack, stepSuper, stepWaves, type Contact } from './combat.ts'
import { stepFoes } from './foes.ts'
import { stepShots } from './shots.ts'
import { stepBoss } from './boss.ts'
import { stepShade } from './shade.ts'
import { camera, collect, depth, prompt, stepRooms, transitions, trials } from './rooms.ts'

const EDGE = BIT.jump | BIT.dash | BIT.strike | BIT.hook | BIT.super | BIT.interact | BIT.left | BIT.right

/** Advances exactly one 1/120 s tick. The state is mutated by this single writer. */
export function step(G: GameState, fr: InputFrame, C: Content): GameEvent[] {
  const R = G.run
  if (!R || R.over || R.ask) return []
  // Legacy checkpoints can fire on a phase, reward or room change. Only
  // the bridge, a save room and a sanctuary can save the new campaign.
  const road = R.af?.ab?.sin?.road
  const saved = R.check
  R.tick++
  const S = context(C, G, fr)
  const { P } = S
  if (R.hold > 0) {
    // Scripted placement: nothing moves and stale presses are dropped.
    R.hold--
    P.px = P.x
    P.py = P.y
    R.pcam = R.cam
    return S.ev
  }
  const X = C.x
  if (R.freeze > 0) {
    R.freeze--
    P.pend |= fr.pressed & (EDGE | (X?.edge ?? 0))
    P.px = P.x
    P.py = P.y
    R.pcam = R.cam
    if (R.boss) {
      R.boss.px = R.boss.x
      R.boss.py = R.boss.y
    }
    return S.ev
  }
  R.act++
  if (R.act % 120 === 0) G.profile.timePlayed++
  if (X?.interlude?.(S)) return S.ev
  const contacts: Contact[] = []
  X?.early(S)
  if (R.over) return S.ev
  stepRooms(S, contacts)
  trials(S)
  if (X)
    X.foes(S, contacts, () => stepFoes(S, contacts), () => stepBoss(S, contacts)) // prettier-ignore
  else {
    stepFoes(S, contacts)
    stepBoss(S, contacts)
  }
  refresh(S)
  const wants = (fr.pressed | P.pend) & BIT.interact
  if (wants && P.sup !== null && !P.atk) {
    const q = X ? X.prompt(S, () => prompt(S)) : prompt(S)
    if (q) {
      R.ask = q.kind
      R.askAt = `${R.ord}:${q.i}`
      emit(S, 'interact', q.kind, q.x, q.y)
      P.pend = 0
    }
  }
  if (!R.ask) control(S)
  if (P.sup2) stepSuper(S)
  else stepAttack(S)
  stepWaves(S)
  needle(S)
  X?.mid(S, contacts)
  if (X) X.shots(S, contacts, () => stepShots(S, contacts))
  else stepShots(S, contacts)
  stepShade(S, contacts)
  if (!R.over && !X?.defend(S, contacts)) defend(S, contacts)
  if (!R.over) {
    collect(S)
    resonance(S)
    depth(S)
    X?.flush(S)
    transitions(S)
  }
  X?.late(S)
  camera(S)
  history(S)
  decay(P)
  if (road?.spine && (!R.over || R.hp <= 0)) {
    R.check = saved
    R.reso = 1
    if (road.savePending && !R.over && !R.ask) {
      delete road.savePending
      R.hp = S.st.maxHp
      R.soul = 100
      R.check = 'due'
      emit(S, 'bell', 'saveRoom', P.x, P.y)
    }
  }
  if (R.check === 'due') {
    R.check = null
    R.check = JSON.stringify(G)
  }
  return S.ev
}

function resonance(S: S) {
  const { R, st } = S
  if (R.grace > 0) R.grace--
  else R.reso = Math.max(st.resoMin, R.reso - 0.001)
  if (R.reso < st.resoMin) R.reso = st.resoMin
  if (R.hp > st.maxHp) R.hp = st.maxHp
}

function history(S: S) {
  const { R, P } = S
  if (R.act % 4 !== 0) return
  R.hist.push(Math.round(P.x * 1000) / 1000 + 0, Math.round(P.y * 1000) / 1000 + 0)
  if (R.hist.length > 240) R.hist.splice(0, R.hist.length - 240)
  while (R.cuts.length && R.act - R.cuts[0]! > 480) R.cuts.shift()
}
