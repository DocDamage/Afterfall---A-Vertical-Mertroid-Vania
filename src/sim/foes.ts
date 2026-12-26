import { returnOf, wardenTick, wardens, heightOf } from '../abyss/road/returns.ts'
import { keeperTick, keeper } from '../abyss/road/keepers.ts'
import type { Foe } from './types.ts'
import { box, clamp, DT, emit, hitBox, sees, sign, toward, uid, type Box, type S } from './kit.ts'
import { round } from './stats.ts'
import { threaten, type Contact } from './combat.ts'
import { addShot } from './shots.ts'

/** Some road guardians inherit a creature's rewards but have their own fight. */
export function scriptedDuel(S: S, f: Foe) {
  if (f.tag !== 'road') return false
  const id = returnOf(S, f)
  return (id !== undefined && !!wardens[id]) || keeper(S, f) !== undefined
}
export const FLYING = new Set(['wisp', 'acolyte', 'valkyrie', 'fly'])
/** Bodies of creatures that a later layer adds. Their kinds never occur in older content. */
export const BODIES = new Map<string, readonly [number, number]>()
const SIZE = (k: string): readonly [number, number] =>
  BODIES.get(k) ?? (k === 'sentinel' ? [1.8, 2.2] : FLYING.has(k) ? [1.1, 1.1] : [1.4, 1.4])
export const foeSize = SIZE

export function foeBox(S: S, f: Foe): Box {
  const [w, h] = SIZE(f.kind)
  void S
  return box(f.x, f.y, w, h)
}

/** The larger painted target accepts hits above the old head and on the shoulders.
 * Keep the smaller touch box for damage to the player. */
export function targetBox(S: S, f: Foe): Box {
  const who = returnOf(S, f)
  if (who !== undefined) {
    const h = heightOf(who),
      boss = wardens[who]
    const width = boss?.[4] ?? (who === 20 || who === 24 ? 2.8 : 1.95)
    return box(f.x, boss ? f.sy + h / 2 : FLYING.has(f.kind) ? f.y : f.y + (h - SIZE(f.kind)[1]) / 2, width, h)
  }
  if (keeper(S, f) !== undefined) return box(f.x, f.sy + 1.9, 2.55, 3.8)
  const b = foeBox(S, f)
  if (!S.C.feel?.impact || f.tag === 'titan' || f.kind === 'fly' || f.tag === 'perch') return b
  const extra = Math.max(0, Math.min(0.95, 2.65 - (b.y1 - b.y0)))
  const fly = FLYING.has(f.kind)
  return {
    x0: b.x0 - 0.22,
    x1: b.x1 + 0.22,
    y0: b.y0 - (fly ? extra / 2 : S.geo.g < 0 ? extra : 0),
    y1: b.y1 + (fly ? extra / 2 : S.geo.g > 0 ? extra : 0),
  }
}

export interface SpawnAt { kind: string; x: number; sy: number; ord: number; tag: string; seq: number; lift?: number; summon?: boolean } // prettier-ignore
export function spawnFoe(S: S, o: SpawnAt): Foe {
  const { R, C, st } = S
  const g = S.near.find((n) => n.s.ord === o.ord)?.g.g ?? 1
  const [, h] = SIZE(o.kind)
  const def = C.enemies[o.kind]!
  const sup = S.near
    .find((n) => n.s.ord === o.ord)
    ?.g.plats.find((p) => p.y === o.sy && o.x >= p.x0 - 1e-6 && o.x <= p.x1 + 1e-6)
  const y = o.sy + g * (FLYING.has(o.kind) ? (o.lift ?? 2.5) : h / 2)
  const hp = Math.max(1, round(def.hp * st.q.hp))
  const f: Foe = {
    id: o.summon ? uid(R, 's') : `${o.ord}:e${o.seq}`, kind: o.kind, ord: o.ord, tag: o.tag, x: o.x, y, px: o.x, py: y, vx: 0, vy: 0,
    sy: o.sy, x0: Math.max(sup?.x0 ?? -13.5, -13.9), x1: Math.min(sup?.x1 ?? 13.5, 13.9), hx: o.x, hy: y, hp, max: hp,
    face: sign(R.p.x - o.x), mode: 'idle', t: 0, seen: 0, lx: 0, ly: 0, sx: 0, lofted: false, hurtT: 0, stag: [], calm: 0,
    summon: !!o.summon, seq: o.seq,
  } // prettier-ignore
  R.foes.push(f)
  C.x?.spawned(S, f)
  emit(S, 'spawn', o.kind, f.x, f.y)
  return f
}

export function stepFoes(S: S, list: Contact[]) {
  const { R, P, C, st } = S
  const arena = R.boss?.ord === R.ord || S.room.lock === 1
  for (const f of [...R.foes]) {
    if (f.hp <= 0 || Math.abs(f.ord - R.ord) > 1) continue
    const g = S.near.find((n) => n.s.ord === f.ord)?.g.g ?? 1
    const def = C.enemies[f.kind]!
    const [w, h] = SIZE(f.kind)
    const fly = FLYING.has(f.kind)
    f.px = f.x
    f.py = f.y
    if (f.hurtT > 0) f.hurtT--
    f.calm++
    if (wardenTick(S, f, list) || keeperTick(S, f, list)) continue
    // Decoys divert ordinary aim only.
    let tx = P.x
    let ty = P.y
    for (const d of R.decoys)
      if (Math.hypot(d.x - f.x, d.y - f.y) < Math.hypot(tx - f.x, ty - f.y)) {
        tx = d.x
        ty = d.y
      }
    const dist = Math.hypot(tx - f.x, ty - f.y)
    const view = arena || Math.abs(f.y - R.cam) < 11
    const lo = f.x0 + w / 2
    const hi = f.x1 - w / 2
    const mid = lo > hi ? (f.x0 + f.x1) / 2 : 0
    const hold = (x: number) => (lo > hi ? mid : clamp(x, lo, hi))
    const tell = Math.max(12, round(def.tell * st.q.tell))
    const speed = st.q.lunge

    if (f.kind === 'fly') {
      f.y = f.hy + Math.sin(R.act * 0.05) * 0.15
      continue
    }
    switch (f.mode) {
      case 'idle':
        if (dist <= 10 && view && (arena || sees(S, f.x, f.y, tx, ty))) {
          f.mode = 'move'
          f.seen = 0
        }
        break
      case 'move': {
        f.seen++
        f.face = sign(tx - f.x)
        const dx = Math.abs(tx - f.x)
        if (dx > 5) f.x = hold(f.x + f.face * 2.6 * DT)
        if (dist > 13 && !arena) {
          f.mode = 'idle'
          break
        }
        if (view && ((f.seen >= 24 && dist <= 5.5) || (f.seen >= 60 && (dist <= 10 || arena)))) {
          f.mode = 'tell'
          f.t = 0
          f.lx = tx
          f.ly = ty
          f.sx = f.x
          f.face = sign(tx - f.x)
          emit(S, 'telegraph', f.kind, f.x, f.y, tell)
        }
        break
      }
      case 'tell':
        if (++f.t >= tell) {
          f.mode = 'act'
          f.t = 0
          f.sx = f.x
          f.lofted = false
          emit(S, 'release', f.kind, f.x, f.y)
          if (def.attack === 'bolt' || def.attack === 'fan') {
            const a = Math.atan2(f.ly - f.y, f.lx - f.x)
            for (const d of def.attack === 'fan' ? [-18, 0, 18] : [0]) {
              const r = a + (d * Math.PI) / 180
              addShot(S, {
                src: f.kind, art: def.attack === 'fan' ? 'page' : 'ember', form: 'ball', x: f.x, y: f.y, vx: Math.cos(r) * 12,
                vy: Math.sin(r) * 12, w: 0.46, h: 0.46, life: 360, dmg: round(def.damage * st.q.dmg), parry: true, soft: true,
                from: f.id, boss: false,
              }) // prettier-ignore
            }
          }
          if (def.attack === 'slam')
            addShot(S, {
              src: f.kind, art: 'slam', form: 'box', x: f.x, y: f.sy + g * 0.7, w: 5, h: 1.4, life: def.active,
              dmg: round(def.damage * st.q.dmg), from: f.id, boss: false,
            }) // prettier-ignore
        }
        break
      case 'act': {
        const n = def.active
        if (def.attack === 'rush') f.x = hold(f.x + f.face * 15 * speed * DT)
        else if (def.attack === 'leap') {
          const k = Math.min(1, (f.t + 1) / n)
          f.x = hold(f.sx + (hold(f.lx) - f.sx) * k)
          f.y = f.sy + g * (h / 2 + 12 * k * (1 - k))
        } else if (def.attack === 'dive') {
          const d = Math.hypot(f.lx - f.x, f.ly - f.y)
          const step = 19 * speed * DT
          if (d > step) {
            f.x += ((f.lx - f.x) / d) * step
            f.y += ((f.ly - f.y) / d) * step
          }
        }
        if (++f.t >= n) {
          f.mode = 'recover'
          f.t = 0
          f.sx = f.x
          f.lx = f.y
        }
        break
      }
      case 'recover':
        if (def.attack === 'dive') {
          const k = Math.min(1, f.t / (def.recovery * 0.8))
          f.x = f.sx + (f.hx - f.sx) * k
          f.y = f.lx + (f.hy - f.lx) * k
        }
        if (++f.t >= def.recovery) {
          f.mode = 'move'
          f.seen = 0
        }
        break
      case 'stagger':
        if (--f.t <= 0) {
          f.mode = 'move'
          f.seen = 20
          f.lofted = false
        }
        break
    }
    settle(S, f, g, h, fly, hold)
    const active = f.mode === 'act' && ['rush', 'leap', 'dive'].includes(def.attack)
    const staggered = f.mode === 'stagger'
    if (!staggered)
      threaten(S, list, (b) => hitBox(b, foeBox(S, f)), {
        id: f.kind,
        dmg: round((active ? def.damage : 1) * st.q.dmg),
        x: f.x,
        y: f.y,
        parry: active,
        kind: 'touch',
        onParry: () => {
          f.mode = 'stagger'
          f.t = 60
          f.vx = sign(f.x - P.x) * 4
        },
      })
  }
}

/** Knockback, launch and return to the authored shelf or perch. */
function settle(S: S, f: Foe, g: 1 | -1, h: number, fly: boolean, hold: (x: number) => number) {
  if (Math.abs(f.vx) > 0.01) {
    const span = S.C.feel?.impact ? S.half - 0.6 : 13.4
    f.x = fly ? clamp(f.x + f.vx * DT, -span, span) : hold(f.x + f.vx * DT)
    f.vx = toward(f.vx, 0, 26 * DT)
  }
  if (fly) {
    if (f.vy) {
      f.y += f.vy * DT
      f.vy = toward(f.vy, 0, 40 * DT)
    }
    if (f.mode === 'move' || f.mode === 'idle' || f.mode === 'tell') {
      f.y += (f.hy + Math.sin(S.R.act * 0.05 + f.hx) * 0.15 - f.y) * Math.min(1, 4 * DT)
    }
    return
  }
  const rest = f.sy + (g * h) / 2
  if (f.mode === 'act' && S.C.enemies[f.kind]!.attack === 'leap') return
  if (f.vy || Math.abs(f.y - rest) > 1e-6) {
    f.vy -= g * 38 * DT
    f.y += f.vy * DT
    if ((f.y - rest) * g <= 0) {
      f.y = rest
      f.vy = 0
      f.lofted = false
    }
  }
}
