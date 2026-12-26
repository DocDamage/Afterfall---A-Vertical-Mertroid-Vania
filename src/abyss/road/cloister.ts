import { BIT } from '../../input/frame.ts'
import { emit, type S } from '../../sim/kit.ts'
import { hitFoe } from '../../sim/combat.ts'
import { put, tell } from '../state.ts'
import { arts, cracks, halls } from './passages.ts'
import { ledger, findItem } from './ledger.ts'
import type { Stage } from './types.ts'
import type { Atlas, Road } from './state.ts'

export const keepsakes = ['piano', 'scope', 'shelf'] as const
export const action = ['Sound the strings', 'Look through the telescope', 'Read the warden’s notes']
export function alcove(x: number, y: number) {
  if (Math.abs(y - 10.8) > 1.9) return
  if (Math.abs(x + 23) < 2.45) return 'chair'
  if (Math.abs(x - 23) < 2.45) return 'study'
}
export function quietRoom(S: S, st: Stage, k: Atlas, r: Road) {
  const { P, R, fr } = S,
    by = st.by!,
    c = st.c
  const at = alcove(P.x, P.y - by),
    ward = R.foes.find((f) => f.tag === 'road' && f.seq === 0 && f.ord === R.ord)
  if (r.lamp && r.lamp.id !== st.id) delete r.lamp
  if (r.lamp && R.act - r.lamp.at >= 47) {
    const { x } = r.lamp
    delete r.lamp
    emit(S, 'crumble', 'fall', x, by + 1)
    emit(S, 'bell', 'road.bell', x, by + 1)
    if (ward && Math.abs(ward.x - x) < 4.5) hitFoe(S, ward, Math.round(0.36 * ward.max), { soul: 0, reso: false })
  }
  if (!P.sup || P.stun || !at) return
  if (at === 'chair') {
    if (P.small && !P.atk && Math.abs(P.vx) < 0.3) {
      r.rest = (r.rest ?? 0) + 1
      if (r.rest % 60 === 0 && k.ledger?.worn.includes('beads')) R.soul = Math.min(100, R.soul + 15)
      if (r.rest % 120 === 0 && R.hp < S.st.maxHp) {
        R.hp++
        tell(S, 'heal', P.x, P.y)
      }
    } else delete r.rest
    return
  }
  if (!(fr.pressed & BIT.interact)) return
  const b = ledger(k)
  const key = 'study.' + c
  if (put(b.feats, key, 120)) {
    b.xp += 45
    R.check = 'due'
  }
  const kind = keepsakes[c % 3]!
  if (kind === 'piano') {
    emit(S, 'bell', 'road.bell', P.x, P.y)
    if (!r.lamp && !r.dropped?.includes(st.id)) {
      r.lamp = { id: st.id, x: ward?.x ?? 0, at: R.act }
      put((r.dropped ??= []), st.id, 9)
      tell(S, 'sin:A wire snaps above the warden.')
    } else tell(S, 'sin:Only the sound of rain remains.')
  } else if (kind === 'scope') {
    const st = halls[c * 6 + 2]!,
      crack = cracks.get(st.id)!
    put(b.pins, [st.id, Math.round(crack.x / 4), 1].join('.'), 40)
    tell(S, 'sin:A seam of light above ' + st.name + ' · Pinned on its map')
  } else {
    tell(S, 'sin:The warden’s art · ' + arts[c])
    R.soul = Math.min(100, R.soul + 35)
  }
  if (b.hero === 'ember' && put(b.feats, 'ward.' + c, 120)) {
    findItem(S, b, ['r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'mask', 'silk', 'luck'][c]!)
    tell(
      S,
      c === 0
        ? 'sin:Ember · “Three knocks. Nessa used to let me in here.” A door opens left of the piano.'
        : 'sin:Ember · “A field kit. I used to hide them where the officers wouldn’t look.”',
    )
  }
}
