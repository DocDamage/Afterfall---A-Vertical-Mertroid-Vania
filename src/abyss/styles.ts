import { beatOf } from './titans.ts'
import { addReso, addSoul, type S } from '../sim/kit.ts'
import type { Foe } from '../sim/types.ts'
import { familyOf } from '../unbound/state.ts'

// Campaign-only base power. Replays and suspended campaigns without a tuning revision retain their old damage.
export function campaignDamage(weapon: string, base: number) {
  switch (weapon) {
    case 'whip':
      return 18
    case 'gauntlets':
      return 15
    case 'razor':
      return 21
    default:
      return base
  }
}

// The bonus is applied to direct strikes only. Echoes and splash damage cannot retrigger it.
const styles: [string, (s: S, f: Foe | null) => boolean][] = [
  ['Catch two targets in one sweep.', (s) => (s.P.atk?.hits.length ?? 0) > 1],
  ['Stay within two metres.', (s, f) => Math.abs(s.P.x - (f?.x ?? s.R.boss!.x)) < 2],
  ['Break a staggered opponent.', (s, f) => (f ?? s.R.boss)?.mode === 'stagger'],
  ['Strike from beyond three metres.', (s, f) => Math.abs(s.P.x - (f?.x ?? s.R.boss!.x)) > 3],
  ['Commit to a heavy attack.', (s) => [5, 6, 7, 9, 10, 11].includes(s.R.af!.ub!.slot)],
  ['Strike at a run.', (s) => Math.abs(s.P.vx) > 6],
  ['Answer an attack during its warning.', (s, f) => (f ?? s.R.boss)?.mode === 'tell'],
  ['Keep at least half your Soul.', (s) => s.R.soul >= 50],
  ['Drive your opponent into a wall.', (s, f) => Math.abs(f?.x ?? s.R.boss!.x) > 10],
  ['Strike from a grapple.', (s) => !!s.P.hook || s.P.hookT > 0],
  ['Riposte after a perfect dodge.', (s) => !!s.R.af!.ab!.sin!.slow],
  ['Attack while airborne.', (s) => s.P.sup === null],
  [
    'Open on a foe at full health.',
    (s, f) => {
      const q = f ?? s.R.boss!
      return q.hp === q.max
    },
  ],
  ['Hit your opponent from behind.', (s, f) => s.P.face === (f ?? s.R.boss)?.face],
  [
    'Finish a wounded foe.',
    (s, f) => {
      const q = f ?? s.R.boss!
      return q.hp <= q.max * 0.3
    },
  ],
  ['Carry at least fifty shards.', (s) => s.R.pouch >= 50],
  ['Attack on the way down.', (s) => s.P.vy < 0],
  ['Strike as the enemy recovers.', (s, f) => (f ?? s.R.boss)?.mode === 'recover'],
  ['Fight from a different plane.', (s) => s.R.af!.ab!.s.back],
  ['Chain one swing into the next.', (s) => !!s.P.atk?.chained],
  ['Fight with an empty Soul gauge.', (s) => s.R.soul < 10],
  ['Attack during a parry or counter.', (s) => s.P.parryPose > 0 || s.P.counterT > 0],
  ['Fight with two hearts or fewer.', (s) => s.R.hp <= 2],
  ['Attack on the way up.', (s) => s.P.vy > 0],
]
const effects = [
  'Reap Soul from the second target',
  'Cut dash recovery',
  'Launch the broken foe',
  'Reel the target in',
  'Send enemies flying',
  'Keep your momentum',
  'Silence the attack',
  'Spend five Soul for a stronger curse',
  'Bounce the target off the wall',
  'Refresh the grapple',
  'Extend slow motion',
  'Recover one air dash',
  'Erase the opening guard',
  'Slip behind the next blow',
  'Consume the kill for Soul',
  'Spend two shards to amplify the hit',
  'Drive the target downward',
  'Prolong the opening',
  'Refill dash on the far plane',
  'Build Resonance',
  'Draw Soul from nothing',
  'Reset dash and grapple together',
  'Gain a brief shield',
  'Ride the updraft',
]
export const advice = (w: string) => {
  const i = familyOf(w)
  return styles[i] ? styles[i][0] + ' ' + effects[i] + '.' : ''
}
export function signature(S: S, f: Foe | null, dmg: number) {
  const g = S.R.af?.ab?.sin
  if (!g) return
  // The chained heart has no foe AI, second target or grappling anchor.
  if (g.tuning === 3 && g.titan && f?.tag === 'titan') {
    if (S.R.weapon === 'bells' && beatOf(g.titan) < 88) return { damage: Math.round(dmg * 1.5) }
    if (S.R.weapon === 'thread' && f.hp < f.max) return { damage: Math.round(dmg * 1.2) }
  }
  const style = styles[familyOf(S.R.weapon)]
  if (!style || !style[1](S, f)) return
  const { R, P, st } = S
  let bonus = Math.max(dmg + 1, Math.round(dmg * 1.25))
  if (!g.living) return { damage: bonus }
  const index = familyOf(R.weapon)
  if (index === 7) bonus += Math.ceil(dmg * 0.25)
  if (index === 15) bonus += 8
  return {
    damage: bonus,
    landed() {
      function throwFoe(x: number, y: number, t: number) {
        if (!f) {
          addReso(S, 0.04)
          return
        }
        f.vx = x
        f.vy = y
        f.lofted = true
        f.mode = 'stagger'
        f.t = t
      }
      switch (index) {
        case 0:
          addSoul(S, 4)
          break
        case 1:
          P.dashCd = Math.max(0, P.dashCd - 12)
          break
        case 2:
          throwFoe(P.face * 6, 17, 40)
          break
        case 3:
          throwFoe(-P.face * 13, 6, 20)
          break
        case 4:
          throwFoe(P.face * 18, 8, 36)
          break
        case 5:
          P.vx = P.face * 11
          break
        case 6:
          throwFoe(0, 2, 55)
          break
        case 7:
          R.soul = Math.max(0, R.soul - 5)
          break
        case 8:
          throwFoe(-P.face * 16, 10, 48)
          break
        case 9:
          P.hookCd = 0
          break
        case 10:
          g.slow = Math.min(52, g.slow + 14)
          break
        case 11:
          P.air = Math.min(st.dashes, P.air + 1)
          break
        case 12:
          throwFoe(P.face * 2, 1, 30)
          break
        case 13:
          P.inv = Math.max(14, P.inv)
          break
        case 14:
          if ((f ?? R.boss)!.hp <= 0) addSoul(S, 15)
          break
        case 15:
          R.pouch = Math.max(0, R.pouch - 2)
          break
        case 16:
          throwFoe(P.face * 4, -18, 30)
          break
        case 17:
          if (f) f.t += 22
          else addReso(S, 0.09)
          break
        case 18:
          P.air = st.dashes
          P.dashCd = 0
          break
        case 19:
          addReso(S, 0.1)
          break
        case 20:
          addSoul(S, 12)
          break
        case 21:
          P.hookCd = P.dashCd = 0
          break
        case 22:
          P.inv = Math.max(P.inv, 25)
          break
        case 23:
          P.vy = Math.min(17, P.vy + 5)
          break
      }
    },
  }
}
