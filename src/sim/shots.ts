import type { Shot } from './types.ts'
import { clamp, DT, emit, hitBall, hitBox, hitLine, hitSweep, uid, type S } from './kit.ts'
import { shotBox, threaten, type Contact } from './combat.ts'

export type ShotInit = Partial<Shot> & Pick<Shot, 'src' | 'art' | 'form' | 'x' | 'y' | 'life' | 'dmg'>
export function addShot(S: S, o: ShotInit): Shot {
  const q: Shot = {
    id: uid(S.R, 'q'), px: o.x, py: o.y, vx: 0, vy: 0, w: 0.64, h: 0.64, x2: 0, y2: 0, wait: 0, t: 0, parry: false, soft: false,
    move: { k: 'lin' }, then: '', from: '', spent: false, boss: true, ...o,
  } // prettier-ignore
  S.R.shots.push(q)
  return q
}

/** Position of a scripted mover at tick t since release. */
export function shotAt(q: Shot, t: number): [number, number] {
  const m = q.move
  if (m.k === 'arc') {
    const k = clamp(t / m.n, 0, 1)
    return [m.x0 + (m.x1 - m.x0) * k, m.y0 + (m.y1 - m.y0) * k + 4 * m.h * k * (1 - k)]
  }
  if (m.k === 'boom') {
    const k = t <= m.n ? t / m.n : 2 - t / m.n
    return [m.x0 + (m.x1 - m.x0) * clamp(k, 0, 1), q.y]
  }
  if (m.k === 'path') {
    const n = m.pts.length / 2 - 1
    const f = clamp((t / Math.max(1, q.life)) * n, 0, n)
    const i = Math.min(n - 1, Math.floor(f))
    const a = f - i
    const x = m.pts[i * 2]! * (1 - a) + (m.pts[i * 2 + 2] ?? m.pts[i * 2]!) * a
    const y = m.pts[i * 2 + 1]! * (1 - a) + (m.pts[i * 2 + 3] ?? m.pts[i * 2 + 1]!) * a
    return [clamp(x + m.dx, m.x0, m.x1), y]
  }
  return [q.x, q.y]
}

export function stepShots(S: S, list: Contact[]) {
  const { R } = S
  const keep: Shot[] = []
  const all = R.shots
  R.shots = keep
  for (const q of all) {
    if (q.wait > 0) {
      q.wait--
      if (q.wait === 0 && q.boss) emit(S, 'release', q.src, q.x, q.y, 1)
      q.px = q.x
      q.py = q.y
      keep.push(q)
      continue
    }
    q.px = q.x
    q.py = q.y
    q.t++
    const m = q.move
    if (m.k === 'lin') {
      q.x += q.vx * DT
      q.y += q.vy * DT
      if (q.form === 'line') {
        q.x2 += q.vx * DT
        q.y2 += q.vy * DT
      }
    } else if (m.k === 'grow') {
      const h = m.h * Math.min(1, q.t / m.n)
      q.y += (h - q.h) / 2
      q.h = h
    } else {
      const [x, y] = shotAt(q, q.t)
      q.x = x
      q.y = y
      if (q.t === 1) {
        q.px = x
        q.py = y
      }
    }
    const done = q.t > q.life
    const outside = m.k === 'lin' && q.form === 'ball' && Math.abs(q.x) > (q.boss ? S.half : 14) - q.w / 2
    const below = q.boss && R.boss && m.k === 'lin' && q.form === 'ball' && q.vy < 0 && q.y < R.boss.by + q.h / 2
    if (done || outside || below) {
      finish(S, q)
      continue
    }
    keep.push(q)
    if (q.dmg <= 0 || q.spent) continue
    const c: Contact = {
      id: q.src,
      dmg: q.dmg,
      x: q.form === 'line' ? S.P.x : q.x - q.vx * 0.02,
      y: q.y,
      parry: q.parry,
      kind: q.src === 'world' ? 'world' : 'shot',
      shot: q,
      onParry: () => {
        q.spent = true
        // One parry answers a whole volley arriving on the same tick.
        if (q.soft || q.form !== 'box') S.R.shots = S.R.shots.filter((o) => o !== q)
      },
      onHit: () => {
        if (q.soft) q.spent = true
      },
    }
    if (q.form === 'ball')
      threaten(S, list, (b) => hitSweep(b, q.px, q.py, q.x, q.y, q.w / 2) || hitBall(b, q.x, q.y, q.w / 2), c)
    else if (q.form === 'line') threaten(S, list, (b) => hitLine(b, q.x, q.y, q.x2, q.y2, q.w), c)
    else threaten(S, list, (b) => hitBox(b, shotBox(q)), c)
  }
  R.shots = R.shots.filter((q) => !(q.spent && q.soft))
  // Anything created while iterating was pushed on R.shots and is kept.
}

function finish(S: S, q: Shot) {
  if (q.then === 'puddle') {
    emit(S, 'hazard', 'bile', q.x, q.y)
    addShot(S, { src: q.src, art: 'puddle', form: 'box', x: q.x, y: q.y + 0.3, w: 2, h: 0.6, life: 120, dmg: q.dmg })
  } else if (q.then === 'post') {
    S.R.posts.push({ id: uid(S.R, 'post'), x: q.x, y: R0(S), t: 0 })
    emit(S, 'hazard', 'spear', q.x, q.y)
  }
}
const R0 = (S: S) => S.R.boss?.by ?? S.P.y
