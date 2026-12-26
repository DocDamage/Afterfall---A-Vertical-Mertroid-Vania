import { box, clamp, emit, hitBox, type S } from '../../sim/kit.ts'
import { threaten, type Contact } from '../../sim/combat.ts'
import type { Foe } from '../../sim/types.ts'

// The stamp left fragments of an older world in the outer roads. Reuse the
// encounter slot and reward key, including on existing saves.
export const wardens = [
  ['The Ossuary King', 'sweep', 'crown', 6.5, 4.8],
  ['Lady of the Veil', 'mirror', 'pillar', 6.8, 3.8],
  ['The Famished', 'claw', 'sweep', 6.3, 4.2],
  ['The Quarry Heart', 'pillar', 'quake', 6.8, 5.0],
  ['Red Knuckles', 'quake', 'claw', 6.6, 4.8],
  ['The Unburied', 'mirror', 'crown', 6.2, 4.2],
  ['Ashhorn', 'claw', 'quake', 6.4, 4.2],
  ['The False Angel', 'crown', 'mirror', 6.7, 4.1],
  ['The Last Thaw', 'sweep', 'mirror', 6.9, 5.2],
  ['The Eclipse', 'crown', 'sweep', 5.1, 5.1],
  ['The Coroner', 'mirror', 'claw', 5.4, 3.9],
  ['The Ferrier', 'sweep', 'claw', 4.3, 3.1],
  ['The Tithe', 'quake', 'pillar', 4.2, 3.2],
  ['The Hollow Moon', 'crown', 'pillar', 4.8, 4.3],
  ['The Undertow', 'sweep', 'quake', 4.5, 2.7],
] as const
const crypts: Record<string, number> = {
  'vault.2': 13,
  'vault.3': 11,
  'vault.8': 14,
  'vault.11': 12,
  'vault.16': 9,
  'vault.19': 10,
}
const watch = [
  [15, 20, 25],
  [16, 21, 22],
  [24, 27, 20],
  [23, 17, 28],
  [18, 24, 15],
  [22, 19, 26],
  [17, 18, 28],
  [19, 23, 16],
  [21, 25, 27],
] as const
export function returned(id: string, slot: number) {
  if (slot === 0) {
    if (id.startsWith('cloister.')) return Number(id.slice(9))
    if (id.startsWith('vault.')) return crypts[id]
  }
  if (!id.startsWith('walk.') || (slot !== 0 && slot !== 2)) return
  const c = Number(id[5]),
    j = Number(id[7])
  if (slot === 0 && (c + j) % 6 === 3) return 29
  return watch[c]?.[(j + slot) % 3]
}
export function returnOf(S: S, f: Foe) {
  if (f.tag !== 'road') return
  const road = S.R.af?.ab?.sin?.road
  if (road?.bounty !== undefined && road.live) return returned(road.live.id, f.seq)
}
export const heightOf = (n: number) =>
  wardens[n]?.[3] ?? (n === 29 ? 2.05 : n === 20 || n === 26 ? 2.3 : n === 24 ? 3.25 : 2.85)
export function pattern(n: number, f: Foe) {
  const w = wardens[n]!
  const special = f.seen % 2 === 1
  const style = w[special ? 2 : 1]
  const rage = f.hp * 2 <= f.max
  const warn = (style === 'quake' ? 99 : style === 'claw' ? 67 : 84) - (rage ? 12 : 0)
  const live = style === 'sweep' ? 29 : 21
  const strike = (x: number, y: number, width: number, height: number) => box(x, f.sy + y, width, height)
  const target = f.lx
  const boxes =
    style === 'quake'
      ? [strike(f.x, 0.76, 22, 1.52)]
      : style === 'sweep'
        ? [strike(f.x + f.face * 3.5, 1.03, 10.6, 2.06)]
        : style === 'claw'
          ? [strike(f.x + f.face * 2.8, 2.4, 6.5, 4.8)]
          : style === 'mirror'
            ? [strike(target, 3.1, 3.25, 6.2), strike(-target, 3.1, 3.25, 6.2)]
            : style === 'crown'
              ? [-5, 0, 5].map((x) => strike(target + x, 3.75, 2.35, 7.5))
              : [strike(target, 4.4, 4, 8.8)]
  return { special, style, warn, live, boxes, rage }
}
export function wardenTick(S: S, f: Foe, list: Contact[]) {
  const n = returnOf(S, f)
  if (n === undefined || !wardens[n]) return false
  const { P } = S
  const gap = Math.abs(P.x - f.x)
  if (f.mode === 'stagger' || f.mode === 'recover') {
    if (f.mode === 'stagger') {
      f.x = clamp(f.x + f.vx / 120, f.x0 + 2, f.x1 - 2)
      f.vx *= 0.92
    }
    if (--f.t <= 0) {
      f.t = 0
      f.mode = 'idle'
    }
    return true
  }
  const { style, boxes, warn, live, rage } = pattern(n, f)
  if (f.mode !== 'tell' && f.mode !== 'act') {
    if (gap > 21 || Math.abs(P.y - f.sy) > 12) return true
    f.face = P.x > f.x ? 1 : -1
    if (gap > 3.7) f.x = clamp(f.x + (f.face * (rage ? 4.8 : 3.3)) / 120, f.x0 + 2, f.x1 - 2)
    if (++f.t >= (gap < 5 ? 32 : 100)) {
      f.t = 0
      f.mode = 'tell'
      f.lx = clamp(P.x, -18, 18)
      emit(S, 'telegraph', f.kind, f.x, f.sy + 2, warn)
    }
    return true
  }
  if (f.mode === 'tell') {
    if (++f.t < warn) return true
    f.t = 0
    f.mode = 'act'
    emit(S, 'shatter', style === 'quake' ? 'guard' : 'stamp', f.x, f.sy + 1)
  }
  for (const b of boxes) {
    const x = (b.x0 + b.x1) / 2
    threaten(S, list, (q) => hitBox(q, b), {
      id: 'return.' + n,
      dmg: 1,
      x,
      y: (b.y0 + b.y1) / 2,
      parry: true,
      kind: 'strike',
      onParry: () => {
        if (f.mode === 'act') {
          f.mode = 'stagger'
          f.t = 65
          f.seen++
          f.vx = -f.face * 8
        }
      },
    })
  }
  if (++f.t >= live) {
    f.mode = 'recover'
    f.t = rage ? 36 : 56
    f.seen++
  }
  return true
}
