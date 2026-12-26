import { clamp, hitBall, HY, type S, type Sup } from '../sim/kit.ts'
import { threaten, type Contact } from '../sim/combat.ts'
import { addShot } from '../sim/shots.ts'
import { tell } from './state.ts'
import type { Sin } from './sin.ts'
export const memories = [
  'limbo',
  'lust',
  'gluttony',
  'greed',
  'wrath',
  'heresy',
  'violence',
  'fraud',
  'treachery',
] as const
export type Arena = NonNullable<Sin['arena']>
export const cues = [
  'Strike the serpent as it dives',
  'Ride the gale between the hands',
  'Freefall · steer in all directions',
  'Leave the marked stones before they break',
  'Gravity turns · jump from the ceiling',
  'Only the true face casts a gold ring',
  'Jump the thorn waves',
  'Watch the reflection · parry its shot',
  'The ice splits under the hammer',
  'Rise through the nine memories',
]
export function beginArena(S: S, g: Sin) {
  const { P, R } = S,
    b = R.boss!,
    // On the long road the nine memories already lie behind the courier. The last guardian asks two other things.
    c = b.id !== 'nadir' ? Math.floor(R.ord / 5) : !g.road ? 9 : b.phase < 2 ? 4 : 8
  g.arena = { c, t: 0, aim: P.x, ay: P.y, broken: 0, breakAt: 0, ascent: g.arena?.ascent ?? 0 }
  if (g.road?.spine) {
    // A full warning, an impact, then a punishable recovery. Later phases tighten the rhythm.
    g.arena.cycle = [252, 234, 216, 210, 234, 222, 224, 218, 202][c]! - Math.max(0, b.phase - 1) * 16
    if (b.phase > 0) {
      P.inv = Math.max(P.inv, 72)
      R.hp = Math.min(S.st.maxHp, R.hp + 1)
      P.dashCd = 0
    }
  }
  P.g = c === 4 ? -1 : 1
  P.sup = null
  P.vy = 0
  P.y = b.by + (c === 2 || c === 9 ? 6 : clamp(P.y - b.by, HY, 13 - HY))
  b.mode = 'recover'
  b.t = 0
  b.n = 120
  b.half = b.halfTo = 14
  tell(S, 'sin:' + cues[c])
}
export const flying = (a: Arena) => a.c === 2 || a.c === 9 || a.broken === 127
export const memoryIndex = (a: Arena) => 8 - Math.min(8, Math.floor(a.ascent / 132))
export function ledges(S: S, out: Sup[], a: Arena) {
  const b = S.R.boss!
  out.length = 0
  if (a.c === 2) return add(0, b.x, b.y - b.by - b.size / 2, 8.2, 'crumble')
  if (flying(a)) return
  function add(i: number, x: number, y: number, w: number, mat = 'stone') {
    out.push({ i, x0: x - w / 2, x1: x + w / 2, y: b.by + y, key: 'sin:' + i, ord: b.ord, mat })
  }
  if (a.c === 3 || a.c === 8) {
    for (let i = 0; i < 7; i++) if (!(a.broken & (1 << i))) add(i, 4 * i - 12, 0, 4, a.c === 8 ? 'iceGate' : 'stone')
  } else add(0, 0, a.c === 4 ? 13 : 0, 28)
  if (a.c === 1) for (let i = 1; i <= 2; i++) add(i, i === 1 ? -5 : 5, 4 + 2 * Math.sin(a.t / 85 + i * Math.PI), 7)
}
export function drift(S: S, a: Arena) {
  const { P, R } = S,
    y = R.boss!.by
  if (flying(a)) {
    P.vy += (S.fr.y * 0.082 - P.vy) * 0.1
    P.air = S.st.dashes
    P.y = clamp(P.y, y + 1, y + 13)
  } else if (P.y < y - 1.5 || P.y > y + 15) {
    P.y = y + 7
    P.vy = 0
    P.sup = null
    const safe: Sup[] = []
    ledges(S, safe, a)
    P.x = safe.reduce((p, q) => (Math.abs(q.x0 + 2 - P.x) < Math.abs(p.x0 + 2 - P.x) ? q : p)).x0 + 2
  }
}
export function beat(a: Arena) {
  if (a.cycle) return a.t % a.cycle
  return a.t % [210, 185, 165, 128, 160, 175, 184, 192, 118, 132][a.c]!
}
export function fight(S: S, list: Contact[], a: Arena) {
  const { P, R } = S,
    b = R.boss!,
    y = b.by
  a.t++
  if (a.c === 9) {
    if (a.ascent % 132 === 0 && a.ascent < 1188)
      tell(S, 'sin:Memory ' + (memoryIndex(a) + 1) + ' · ' + S.C.bosses[memories[memoryIndex(a)]!]?.name)
    a.ascent++
  }
  const t = beat(a),
    cycle = a.t - t,
    c = a.c === 9 ? memoryIndex(a) : a.c
  b.px = b.x
  b.py = b.y
  if (b.hurtT) b.hurtT--
  const round = a.cycle ? cycle / a.cycle : 0
  // The floor reforms between volleys. This brings grounded attacks back into play.
  if (a.cycle && a.broken === 127 && t === 1 && round % 10 === 0) a.broken = 0
  if (t === 1) {
    a.aim = clamp(P.x, -12, 12)
    a.ay = P.y
    let i = clamp(Math.floor((a.aim + 14) / 4), 0, 6)
    for (let k = 0; k < 7 && a.broken & (1 << i); k++) i = (i + 1) % 7
    a.breakAt = i
  }
  if ((a.c === 3 || a.c === 8) && t === 80 && a.broken !== 127) {
    a.broken |= 1 << a.breakAt
    if (a.broken === 127) tell(S, 'sin:Floor lost · steer through the debris')
  }
  const air = flying(a),
    wave = Math.sin(a.t / 78)
  const height = air ? 6 + 3 * wave : a.c === 4 ? 11.5 : a.c === 1 ? 4 + 2 * wave : 1.55
  let x = 7 * Math.sin(a.t / 134),
    h = y + height
  if (c === 0) {
    const dive = clamp((t - 30) / 52, 0, 1) * clamp((190 - t) / 50, 0, 1)
    x += (a.aim - x) * dive
    h += (y + 11 - h) * (1 - dive)
  } else if (c === 1) P.vx += 0.24 * wave
  else if (c === 2) {
    P.vx += clamp(b.x - P.x, -1, 1) * 0.17
    x *= 0.7
  } else if (c === 4) {
    x = 10 * Math.cos(a.t / 51)
  } else if (c === 5) x = (cycle % 2 ? 1 : -1) * (4 + 3 * wave)
  else if (c === 8 && t < 80) h += Math.sin((t * Math.PI) / 80) * 5
  b.x = x
  b.y = h
  b.face = P.x < x ? -1 : 1
  b.mode = t < 80 || (a.cycle && t < 92) ? 'tell' : 'recover'
  b.t = t
  b.n = t < 80 ? 80 : (a.cycle ?? 210)
  if (t === 80) {
    const sx = c === 7 ? -x : x,
      angle = Math.atan2(a.ay - h, a.aim - sx)
    // Every third volley has a lane down the middle. The next closes that lane.
    const fan =
      c === 6
        ? [0, Math.PI]
        : a.cycle && round % 3 === 1
          ? [-0.48, 0.48]
          : c === 2 || c === 5 || (a.cycle && round % 3 === 2)
            ? [-0.45, 0, 0.45]
            : [0]
    for (const d of fan) {
      const theta = c === 6 ? d : angle + d
      addShot(S, {
        src: b.id,
        art: ['ghost', 'crescent', 'bile', 'spear', 'ember', 'ghost', 'rime', 'crescent', 'rime'][c]!,
        form: 'ball',
        x: sx,
        y: c === 6 && !air ? y + 0.55 : h,
        vx: Math.cos(theta) * 11,
        vy: Math.sin(theta) * 11,
        life: 230,
        wait: a.cycle ? 24 : 14,
        dmg: 1,
        parry: true,
        soft: true,
      })
    }
  }
  if (t >= 80 && t < 92)
    threaten(S, list, (q) => hitBall(q, a.aim, a.ay, 1.65), {
      kind: 'strike',
      x: a.aim,
      y: a.ay,
      dmg: 1,
      id: b.id,
      parry: true,
    })
}
