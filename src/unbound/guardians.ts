import { tough } from '../content/feel.ts'
import { hiddenId } from '../afterfall/bosses.ts'
import { spawnFoe } from '../sim/foes.ts'
import { addSoul, clamp, sign, type S } from '../sim/kit.ts'
import type { Move } from '../content/schema.ts'
import { addShot } from '../sim/shots.ts'
import { round } from '../sim/stats.ts'
import type { Boss, Shot } from '../sim/types.ts'
import { bosses } from './kit/content.mjs'
import { SPECIES } from './species.ts'
import { bossIndex, bump, discover, kindOf, on, once, practice, put, tell } from './state.ts'
import type { Post, Vault } from './types.ts'

/** Breakable parts, from the head down. Which one a blow reaches depends on its direction. */
export const PARTS = ['high', 'middle', 'low'] as const
export const partHealth = (b: Boss) => Math.max(24, Math.round(b.max * 0.075))
/** Place of a part on the drawn body, relative to its feet and in body heights. */
export const PART_AT = [[-0.12, 0.84], [0.16, 0.55], [-0.06, 0.2]] as const // prettier-ignore
/** The last form begins with the last phase. */
export function lastForm(S: S, b: Boss): boolean {
  if (S.R.af?.ch?.mode === 'eclipse') return true
  const n = hiddenId(b) ? 3 : S.C.bosses[b.id]!.phases.length
  return b.phase >= n - 1
}
const present = (b: Boss | null) => !!b && b.mode !== 'dead'

/** Keeps the parts of the guardian in the room and starts its further attacks. */
export function stepGuardian(S: S) {
  const { k, a } = on(S)!
  const { R } = S
  const b = R.boss
  if (!b) {
    a.parts = null
    a.guard = ''
    return
  }
  const name = `${b.id}@${b.ord}`
  if (a.guard !== name || (b.mode === 'intro' && b.t <= 1)) {
    const n = partHealth(b)
    a.guard = name
    a.parts = [n, n, n]
    a.step = 0
    a.bt = 0
  }
  if (!present(b) || b.mode === 'intro' || b.mode === 'phase') return
  const mode = hiddenId(b) ? (R.af!.hb?.mode ?? '') : b.mode
  if (mode !== 'recover') {
    a.bt = 0
    return
  }
  if (a.bt++ > 0) return
  a.step++
  const i = bossIndex(b.id)
  if (i < 0) return
  const again = (k.falls[i] ?? 0) > 0 || R.af!.ch?.mode === 'eclipse'
  const last = lastForm(S, b)
  // The first form fights as it always did. Every later form adds its own answer, the last one after every attack.
  if (b.phase === 0 && !again) return
  if (!last && !again && a.step % 2) return
  extra(S, a, b, i, last)
  if (again && a.step % 3 === 0) mark(S, b, clamp(-S.P.x, -12, 12), 62, 1.8)
}

const push = (S: S, b: Boss, o: Partial<Shot> & Pick<Shot, 'form' | 'x' | 'y' | 'life'>) =>
  addShot(S, { src: `ub.${bossIndex(b.id)}`, art: 'ub', dmg: round(1 * S.st.q.dmg), w: 0.56, h: 0.56, parry: true, soft: true, from: 'boss', boss: false, wait: 26, ...o }) // prettier-ignore
/** A place on the floor that bursts after its warning. */
function mark(S: S, b: Boss, x: number, wait: number, r = 1.5) {
  push(S, b, { form: 'box', art: 'ub.burst', x: clamp(x, -b.half + r, b.half - r), y: b.by + 1.2, w: r * 2, h: 2.4, wait: Math.round(wait * S.st.q.tell), life: 14, parry: false, soft: false })
} // prettier-ignore
function extra(S: S, a: Post, b: Boss, i: number, last: boolean) {
  const { P, R } = S
  const parts = a.parts!
  const f = sign(P.x - b.x)
  const aim = Math.atan2(P.y - b.y, P.x - b.x)
  const v = last ? 11 : 9
  const fan = (at: number, n: number, gap = 0.25, art = 'ub') => {
    for (let j = 0; j < n; j++) {
      const r = at + (j - (n - 1) / 2) * gap
      push(S, b, { form: 'ball', art, x: b.x, y: b.y, vx: Math.cos(r) * v, vy: Math.sin(r) * v, life: 260 })
    }
  }
  const rain = (x: number, vx = 0, wait = 34) => push(S, b, { form: 'ball', art: 'ub.rain', x: clamp(x, -b.half + 0.5, b.half - 0.5), y: b.by + 13, vx, vy: -9, wait, life: 220, parry: false })
  const call = (id: number) => {
    if (R.foes.filter((q) => q.summon).length >= 2) return
    const q = spawnFoe(S, { kind: kindOf(id), x: clamp(b.x - f * 3, -b.half + 1, b.half - 1), sy: b.by, ord: b.ord, tag: 'half', seq: 95, summon: true })
    q.max = q.hp = tough(S.C, 18)
    q.x0 = -b.half
    q.x1 = b.half
  }
  tell(S, `guard:${i}`, b.x, b.y, last ? 1 : 0)
  switch (i) {
    case 0: // Three tolls run through the place where the courier stood.
      for (let j = 0; j < 3; j++) mark(S, b, P.x + (j - 1) * 3, 48 + j * 22)
      break
    case 1: // A gust, then feathers in its lee.
      P.vx = clamp(P.vx - f * -7, -13, 13)
      fan(aim, 4, 0.17)
      break
    case 2: // One flame from every whole head.
      parts.forEach((hp, j) => {
        if (hp > 0) push(S, b, { form: 'ball', art: 'ub.fire', x: b.x + f, y: b.y + 1 - j, vx: f * 11, vy: (1 - j) * 3, life: 200 })
      })
      break
    case 3:
      for (let j = 0; j < 5; j++) push(S, b, { form: 'ball', art: 'ub.coin', x: b.x, y: b.y, vx: f * (5 + j * 1.6), vy: j - 1, life: 240 })
      break
    case 4: // The swell lifts everybody, the oars come from below.
      if (P.sup !== null) {
        P.vy = P.g * 9
        P.sup = null
      }
      for (let j = 0; j < 3; j++) mark(S, b, P.x + f * j * 2.2, 56 + j * 12)
      break
    case 5:
      parts.forEach((hp, j) => hp > 0 && rain(P.x + (j - 1) * 4, 1 - j))
      break
    case 6:
      mark(S, b, b.x, 48, 3)
      mark(S, b, b.x + f * 6, 70, 2)
      break
    case 7:
      for (const s of [-1, 1]) push(S, b, { form: 'ball', art: 'ub.prism', x: s * (b.half - 0.6), y: b.by + 1, vx: -s * 12, wait: 48, life: 240 })
      break
    case 8:
      for (let j = 0; j < 6; j++) if (j !== a.step % 6) rain(-11 + 4.4 * j, 0, 46)
      break
    case 9:
      call(11)
      fan(aim, 5)
      break
    case 10:
      mark(S, b, -P.x, 64, 2.1)
      mark(S, b, P.x, 64, 2.1)
      break
    case 11:
      fan(Math.PI / 2, 7, 0.36)
      break
    case 12: // Four beats of one bar.
      for (let j = 0; j < 4; j++) mark(S, b, P.x + (j - 1.5) * 2.6, 44 + j * 23, 1.2)
      break
    case 13:
      for (const s of [-1, 1]) push(S, b, { form: 'ball', art: 'ub.razor', x: b.x, y: b.by + 0.9, w: 1, h: 1, vx: s * 13, life: 180, soft: false })
      break
    case 14: // Steps that were walked return in reverse.
      for (let j = 0; j < 4; j++) mark(S, b, P.x - P.face * j * 2, 95 - 10 * j, 1.2)
      break
    case 15:
      mark(S, b, b.x, 60, 3.6)
      rain(P.x)
      break
    case 16:
      fan(aim, 6, 0.3)
      break
    case 17:
      P.vx = clamp(P.vx + sign(b.x - P.x) * 8, -13, 13)
      mark(S, b, b.x + f * 2, 54, 2.2)
      break
    case 18:
      if (parts.some((n) => n > 0)) call(73)
      else fan(aim, 3)
      break
    case 19:
      call(62)
      fan(aim, 3)
      break
    case 20:
      push(S, b, { form: 'ball', art: 'ub.echo', x: clamp(-b.x, -12, 12), y: b.by + 1.1, vx: sign(P.x + b.x) * 13, w: 0.9, h: 1.4, wait: 44, life: 180 })
      mark(S, b, P.x, 70)
      break
    case 21:
      for (let j = 0; j < 7; j++) if (j !== 2 + (a.step % 3)) mark(S, b, j * 4 - 12, 48 + 9 * j, 1.25)
      break
  }
} // prettier-ignore

/** Part that a blow of the present swing reaches. */
export function partOf(S: S, m: Move): 0 | 1 | 2 {
  const at = S.P.atk
  if (at && at.ay * S.P.g > 0) return 0
  if ((at && at.ay * S.P.g < 0) || m.effect === 'trip' || m.effect === 'spike') return 2
  return S.P.sup === null && S.P.y > (S.R.boss?.y ?? 0) + 0.8 ? 0 : 1
}
export function wearPart(S: S, m: Move, dmg: number) {
  const { a, k } = on(S)!
  const b = S.R.boss
  if (!b || !a.parts || !present(b)) return
  const i = partOf(S, m)
  if (a.parts[i] <= 0) return
  a.parts[i] = Math.max(0, a.parts[i] - dmg)
  if (a.parts[i] > 0) return
  const n = bossIndex(b.id)
  tell(S, `part:${n}:${i}`, b.x + PART_AT[i][0] * b.size, b.by + PART_AT[i][1] * b.size)
  addSoul(S, 14)
  if (n >= 0 && !practice(S)) k.parts[n] = (k.parts[n] ?? 0) | (1 << i)
  open(S, b, 94)
}
/** Leaves a guardian open. A form change that is already due comes first. */
function open(S: S, b: Boss, n: number) {
  if (b.pend || b.hp <= 0) return
  const h = S.R.af!.hb
  if (hiddenId(b) && h) {
    if (h.mode !== 'tell' && h.mode !== 'act' && h.mode !== 'recover') return
    h.mode = b.mode = 'recover'
    h.t = b.t = 0
    h.n = b.n = n
    S.R.af!.ub!.bt = 1
  } else if (b.mode === 'tell' || b.mode === 'act' || b.mode === 'recover') {
    b.mode = 'stagger'
    b.t = 0
    b.n = n
    b.sx = b.x
    b.sy = b.y
  }
}

/** What stays after a victory: the power of the guardian and a trophy. */
export function crown(S: S, k: Vault, id: string) {
  const i = bossIndex(id)
  if (i < 0 || practice(S)) return
  if (!once(k, `fall/${S.R.id}/${S.R.ord}/${i}`)) return
  bump(k.falls, String(i))
  if (put(k.power, i)) {
    if (k.cast < 0) k.cast = i
    discover(S, k, `power:${i}`)
  }
  if (put(k.loot, 1)) discover(S, k, 'decor:1')
}
export const guardianName = (i: number) => bosses[i]?.name ?? ''
export { SPECIES }
