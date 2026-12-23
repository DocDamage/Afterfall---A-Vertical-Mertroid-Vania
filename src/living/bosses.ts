import { beginHidden, harmHidden, hiddenId } from '../afterfall/bosses.ts'
import { enterSide, nextSide, sideId } from '../afterfall/pocket.ts'
import { threaten, type Contact } from '../sim/combat.ts'
import type { Ask } from '../sim/hooks.ts'
import { bossBox } from '../sim/boss.ts'
import { box, hitBox, HY, type S } from '../sim/kit.ts'
import { bossCue, stage } from './kit/scenes.ts'
import { bestCombo } from './kit/world.ts'
import { bump, tell } from './state.ts'
import type { Life, Live } from './types.ts'

export const ENTRY = -11
/** Way through the last approach room. Distance loses two units with every defeat. */
export function reachOf(k: Life, id: string): number {
  const q = bossCue(id, 0, 1, k.losses[id] ?? 0, []) as { length?: number }
  return id === 'distance' ? q.length! : 16
}
export const approachId = (tid: string): [string, number] => {
  const [, id = '', n = '0'] = tid.split('.')
  return [id, Number(n)]
}
export const doorX = (k: Life, tid: string) => {
  const [id, n] = approachId(tid)
  return ENTRY + (n === 1 ? reachOf(k, id) : 20)
}

/** Two rooms lead to a hidden guardian. Whoever met it before skips the first one. */
export function openArena(S: S, k: Life, a: Live, id: string): boolean {
  const met = (k.seen[`approach.${id}`] ?? 0) > 0
  if (!enterSide(S, `approach.${id}.${met ? 1 : 0}`)) return false
  a.scene = { id: `approach.${id}`, st: stage('approach'), rehearse: false, bits: 0, n: met ? 1 : 0, t: 0, on: false }
  a.seat = null
  tell(S, `approach:${id}`, S.P.x, S.P.y, met ? 1 : 0)
  return true
}
/** Walks on. The last door opens the fight at its ordinary anchors. */
export function onward(S: S, k: Life, a: Live): boolean {
  const [id, n] = approachId(sideId(S))
  if (!sideId(S).startsWith('approach.')) return false
  if (n === 0) {
    if (!nextSide(S, `approach.${id}.1`)) return false
    a.scene!.n = 1
    a.scene!.t = 0
    a.scene!.bits = 0
    tell(S, `approach:${id}`, S.P.x, S.P.y, 1)
    return true
  }
  if (!nextSide(S, `hidden.${id}`)) return false
  bump(k.seen, `approach.${id}`)
  a.scene = null
  a.replay = []
  a.run.hurt = 0
  a.weight =
    id === 'cathedral' && S.G.af!.p.seals.includes('cathedral') ? { pulls: 0, t: 0, x: 4, hit: false, hook: '' } : null
  beginHidden(S, id)
  S.R.cam = S.R.pcam = S.geo.top - 10
  if (id === 'courier' || id === 'ninth') tell(S, `alternate:${id}`)
  return true
}
export function approachPrompt(S: S, k: Life): Ask | null {
  const id = sideId(S)
  if (!id.startsWith('approach.')) return null
  const { P } = S
  const y = S.geo.plats[0]!.y
  const door = doorX(k, id)
  if (Math.abs(P.x - door) < 1.4) return { i: 950, kind: 'living.onward', x: door, y: y + 1 }
  if (P.x < -12.2) return { i: 951, kind: 'living.leave', x: -13, y: y + 1 }
  return null
}
/** Four beats at 90 BPM between two steps of the walking bell. */
export const FOOT = 320
export function stepApproach(S: S, k: Life, a: Live) {
  const s = a.scene!
  const [id, n] = approachId(sideId(S))
  const y = S.geo.plats[0]!.y
  s.t++
  if (id === 'cathedral' && s.t % FOOT < 1 && S.P.x < doorX(k, sideId(S)) - 3) tell(S, 'footfall', s.t % (2 * FOOT) ? 8 : -8, y, s.t % (2 * FOOT) ? 1 : -1)
  if (id === 'angel' && n === 1 && s.n < 4 && s.t % 180 === 60) {
    const v = [k.p.spared, k.p.executed, S.G.af!.p.letters.length][s.n - 1]
    if (v !== undefined) tell(S, `judge:${s.n - 1}`, S.P.x, S.P.y, v)
    s.n++
  }
  if (id === 'distance' && n === 1) {
    // A torn mile marker for every four units of the way.
    const left = Math.max(0, Math.ceil((doorX(k, sideId(S)) - S.P.x) / 4))
    if (left !== s.bits) {
      s.bits = left
      tell(S, 'marker', S.P.x, y, left)
    }
  }
} // prettier-ignore

/** Hook on the cracked counterweight above the marked lane. */
export const weightHook = (S: S, a: Live) =>
  a.weight && !a.weight.hit && a.weight.pulls < 2 ? [{ id: 'weight', x: a.weight.x, y: S.geo.plats[0]!.y + 7.5 }] : []
export const LANE = 1.7
export function stepWeight(S: S, a: Live, list: Contact[]) {
  const w = a.weight
  const b = S.R.boss
  if (!w || !b || w.hit || hiddenId(b) !== 'cathedral') return
  if (w.pulls < 2) {
    for (const e of S.ev)
      if (e.kind === 'hook' && e.id === 'weight') {
        w.pulls++
        w.t = 0
        tell(S, 'weight.pull', w.x, e.y, w.pulls)
      }
    return
  }
  // The rope is cut. The lane stays marked for 90 ticks before anything falls.
  if (++w.t < 90) return
  w.hit = true
  const lane = box(w.x, b.by + 2, LANE * 2, 4)
  tell(S, 'weight.fall', w.x, b.by)
  threaten(S, list, (o) => hitBox(o, lane), { id: 'world', dmg: 1, x: w.x, y: b.by + 1, parry: false, kind: 'world' })
  if (b.mode === 'dead' || !hitBox(bossBox(b), lane)) return
  harmHidden(S, 25, b.x, b.y)
  if (S.R.boss!.hp <= 0) tell(S, 'envBoss:cathedral', b.x, b.y)
}

/** Third phase of the Ninth: the visitor's own three strikes come back once, as read, counter and retrace. */
const ECHO = [2, 1, 3] as const
export function ninthTurn(S: S, a: Live): number | undefined {
  const h = S.R.af!.hb
  if (h?.id !== 'ninth' || h.phase !== 2 || a.replay.length >= 3) return undefined
  const i = a.replay.length
  const combo = bestCombo(a.run).split('|')
  a.replay.push(combo[i] || `${S.R.weapon}.${['open', 'return', 'finish'][i]!}`)
  tell(S, `echo:${a.replay[i]!}`, S.R.boss!.x, S.R.boss!.y, i + 1)
  return ECHO[i]
}
export { HY }
