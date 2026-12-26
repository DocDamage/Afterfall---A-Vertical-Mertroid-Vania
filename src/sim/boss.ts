import type { Boss, Shot } from './types.ts'
import {
  addReso, box, clamp, credit, DT, emit, hitBox, sign, toward, type Box, type S,
} from './kit.ts' // prettier-ignore
import { round, type Quant } from './stats.ts'
import { threaten, type Contact } from './combat.ts'
import { addShot, type ShotInit } from './shots.ts'
import { spawnFoe } from './foes.ts'
import { unlockRelic } from './shade.ts'

export const bossBox = (b: Boss): Box => box(b.x, b.y, b.size, b.size)
const stand = (b: Boss) => b.by + b.size / 2

// Aerial arenas and the inverted ceiling offer fewer melee openings.
export const campaignVitality = [4800, 6400, 7800, 8800, 7400, 22800, 19300, 22000, 20800, 17500]
export function newBoss(S: S, id: string, x: number, by: number, ord: number): Boss {
  const def = S.C.bosses[id]!
  const size = id === 'nadir' ? 4 : 3
  // The shaft grants permanent arms and levels before the very first guardian.
  const main = S.R.af?.ab?.sin?.road?.spine && ord > 0 && ord <= 46 && (ord % 5 === 4 || ord === 46)
  const hp = round((main ? campaignVitality[ord === 46 ? 9 : Math.floor(ord / 5)]! : def.hp) * S.st.q.hp)
  const lift = id === 'nadir' ? 2 : 0
  const b: Boss = {
    id, ord, x, y: by + size / 2 + lift, px: x, py: by + size / 2, by, size, face: -1, hp, max: hp, phase: 0, step: 0, mode: 'intro',
    key: '', t: 0, n: 120, extra: 0, lx: x, ly: by, aim: 0, memo: [], hit: false, half: 14, halfTo: 14, sx: x, sy: by, pend: false,
    shatter: 0, shell: false, beat: 0, grate: 0, seq: 0, hurtT: 0, mass: 0, flies: [],
  } // prettier-ignore
  if (id === 'nadir')
    b.flies = S.geo.props
      .filter((p) => p.kind === 'flyPoint')
      .map((p) => ({ x: p.x, y: p.y, alive: true, t: 0, cd: 0 }))
  return b
}

const list = (S: S, b: Boss) => S.C.bosses[b.id]!.phases[b.phase]!
const RAD = Math.PI / 180

/**
 * Damage geometry of a pattern from the current lock. The view draws exactly this list during the warning and the
 * simulation releases exactly this list, so preview and hit area cannot drift apart.
 */
export function plan(b: Boss, key: string, q: Quant, dmg: number): ShotInit[] {
  const A = b.half
  const by = b.by
  const ex = b.x + b.face * (b.size / 2)
  const ey = b.y + b.size * 0.2
  const d = Math.max(0, round(dmg * q.dmg))
  const base = { src: key, dmg: d }
  const ray = (x: number, y: number, a: number, v: number, art: string, o: Partial<Shot> = {}): ShotInit => ({
    ...base, art, form: 'ball', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 360, parry: true, soft: true, ...o,
  }) // prettier-ignore
  const aim = Math.atan2(b.ly - ey, b.lx - ex)
  const lanes = (odd: number): ShotInit[] => {
    const w = (2 * A) / 7
    const out: ShotInit[] = []
    for (let i = odd; i < 7; i += 2)
      for (const k of [-1, 0, 1])
        out.push(ray(-A + (i + 0.5) * w + (k * w) / 3, by + 13, -Math.PI / 2, 10, 'flame', { parry: false, vx: 0 }))
    return out
  }
  const ghost = (dx: number, wait: number): ShotInit => ({
    ...base, art: 'ghost', form: 'ball', x: clamp((b.memo[0] ?? 0) + dx, -A + 0.6, A - 0.6), y: b.memo[1] ?? by, w: 1.2, h: 1.2,
    life: 120, wait, move: { k: 'path', pts: b.memo, dx, x0: -A + 0.6, x1: A - 0.6 },
  }) // prettier-ignore
  const blade = (h: number): ShotInit => ({
    ...base, art: 'crescent', form: 'ball', x: -A + 0.7, y: by + h, w: 1.3, h: 1.3, life: 144,
    move: { k: 'boom', x0: -A + 0.7, x1: A - 0.7, n: 72 },
  }) // prettier-ignore
  switch (key) {
    case 'feathers':
      return [-2, -1, 0, 1, 2].map((i) => ray(ex, ey, aim + i * 14 * RAD, 14, 'feather'))
    case 'fan':
      return [-1, 0, 1].map((i) => ray(ex, ey, aim + i * 22 * RAD, 12, 'page'))
    case 'coins':
      return [-2, -1, 0, 1, 2].map((i) => {
        const a = Math.atan2(b.ly - (b.y + 0.8), b.lx - (b.x - 1.2))
        return ray(b.x - 1.2, b.y + 0.8, a + i * 12 * RAD, 17, 'coin')
      })
    case 'reverse':
      return [-2, -1, 0, 1, 2].map((i) =>
        ray(b.x + 1.2, b.y + 0.8, Math.PI - (b.memo[0] ?? aim) + i * 12 * RAD, 17, 'coin'),
      )
    case 'darts':
      return [0, 1, 2].map((i) => ray(ex, ey, aim, 18, 'dart', { wait: i * 12, soft: false, parry: false }))
    case 'bile':
      return [-4, 0, 4].map((o, i) => ({
        ...base, art: 'bile', form: 'ball' as const, x: b.x, y: by + 6, w: 0.9, h: 0.9, life: 96, wait: i * 20, then: 'puddle' as const,
        move: { k: 'arc' as const, x0: b.x, y0: by + 6, x1: clamp(b.lx + o, -A + 1, A - 1), y1: by, h: 6, n: 96 },
      })) // prettier-ignore
    case 'bite':
      return [
        {
          ...base,
          art: 'bite',
          form: 'box',
          x: b.x + b.face * (b.size / 2 + 2.5),
          y: by + 1,
          w: 5,
          h: 2,
          life: 24,
          parry: true,
        },
      ]
    case 'curtain':
      return lanes(0)
    case 'inverse':
      return lanes(1)
    case 'spear':
      return [{
        ...base, art: 'spear', form: 'box', x: clamp(b.lx, -A + 0.6, A - 0.6), y: by + 14.2, w: 0.6, h: 2.4, vy: (-13 / 42) * 120,
        life: 42, parry: true, then: 'post',
      }] // prettier-ignore
    case 'cross':
      return [-1, 1].map((s) => {
        const dx = -13 * s
        const dy = -11
        const l = Math.hypot(dx, dy)
        const vx = (dx / 48) * 120
        const vy = (dy / 48) * 120
        const x = 10 * s
        return {
          ...base, art: 'spear', form: 'line' as const, x, y: by + 11, x2: x - (dx / l) * 2.4, y2: by + 11 - (dy / l) * 2.4, w: 0.8,
          h: 0.8, vx, vy, life: 48,
        } // prettier-ignore
      })
    case 'rime':
      return [0, -5, 5].map((o) => ({
        ...base, art: 'rime', form: 'box' as const, x: clamp(b.lx + o, -A + 0.5, A - 0.5), y: by, w: 0.8, h: 0, life: 36, parry: true,
        move: { k: 'grow' as const, n: 12, h: 4 },
      })) // prettier-ignore
    case 'swarm':
      return [1, 5, 9].map((h) => ({
        ...base, art: 'swarm', form: 'box' as const, x: -A - 2, y: by + h, w: 4, h: 1.4, vx: ((2 * A + 4) / 90) * 120, life: 90,
      })) // prettier-ignore
    case 'sweep':
      return [
        {
          ...base,
          art: 'claw',
          form: 'box',
          x: -A + 1,
          y: by + 1,
          w: 2,
          h: 2,
          vx: ((2 * A - 2) / 48) * 120,
          life: 48,
          parry: true,
        },
      ]
    case 'harvest':
      return [
        {
          ...base,
          art: 'harvest',
          form: 'box',
          x: A - 1.5,
          y: by + 3,
          w: 3,
          h: 1.2,
          vx: (-(2 * A - 3) / 54) * 120,
          life: 54,
          parry: true,
        },
      ]
    case 'ribs':
      return [-1, 1].map((s) => ({
        ...base,
        art: 'rib',
        form: 'box' as const,
        x: s * 0.58 * A,
        y: by + 8,
        w: 3,
        h: 16,
        life: 54,
      }))
    case 'prism':
      return beams(prismPath(b), base, 42)
    case 'mirror':
      return beams(
        b.memo.map((v, i) => (i % 2 ? v : -v)),
        base,
        36,
      )
    case 'echo':
      return [ghost(0, 0)]
    case 'canon':
      return [ghost(-3, 0), ghost(3, 60)]
    case 'crescent':
    case 'eclipse':
      return [blade(1), blade(5)]
    default:
      return []
  }
}
function prismPath(b: Boss): number[] {
  const x0 = b.x
  const y0 = b.y + b.size * 0.2
  const ty = b.by + clamp(b.ly - b.by, 2, 9)
  let dx = b.lx - x0
  let dy = ty - y0
  const l = Math.hypot(dx, dy) || 1
  dx /= l
  dy /= l
  const lo = b.by
  const hi = b.by + 16
  const cast = (x: number, y: number, ax: number, ay: number): [number, number, boolean] => {
    const tx = Math.abs(ax) < 1e-6 ? Infinity : ((ax > 0 ? b.half : -b.half) - x) / ax
    const tyy = Math.abs(ay) < 1e-6 ? Infinity : ((ay > 0 ? hi : lo) - y) / ay
    const t = Math.min(tx, tyy)
    return [x + ax * t, y + ay * t, tx <= tyy]
  }
  const [x1, y1, side] = cast(x0, y0, dx, dy)
  if (!side) return [x0, y0, x1, y1]
  const [x2, y2] = cast(x1, y1, -dx, dy)
  return [x0, y0, x1, y1, x2, y2]
}
function beams(pts: number[], base: { src: string; dmg: number }, life: number): ShotInit[] {
  const out: ShotInit[] = []
  for (let i = 0; i + 3 < pts.length; i += 2)
    out.push({
      ...base, art: 'beam', form: 'line', x: pts[i]!, y: pts[i + 1]!, x2: pts[i + 2]!, y2: pts[i + 3]!, w: 0.65, h: 0.65, life,
    }) // prettier-ignore
  return out
}

/** Areas swept by the guardian's own body, for warnings. */
export function bodyMarks(b: Boss, key: string, q: Quant): Box[] {
  const A = b.half
  const run = (v: number, n: number) => {
    const dir = key === 'return' ? -b.face : b.face
    const x1 = clamp(b.x + dir * (v * q.lunge * n * DT), -A + b.size / 2, A - b.size / 2)
    const lo = Math.min(b.x, x1) - b.size / 2
    const hi = Math.max(b.x, x1) + b.size / 2
    return [{ x0: lo, x1: hi, y0: b.by, y1: b.by + b.size }]
  }
  if (key === 'rush') return run(27, 48)
  if (key === 'charge' || key === 'return') return run(36, 60)
  if (key === 'slam') return [box(b.x, b.by + b.size / 2, b.size, b.size), { x0: -A, x1: A, y0: b.by, y1: b.by + 0.65 }]
  if (key === 'dive' || key === 'eclipse') return [box(b.lx, b.by + 5, 2.4, 10)]
  if (key === 'glacier') return [box(0, b.by + 5, 2.4, 10), { x0: -A, x1: A, y0: b.by, y1: b.by + 0.65 }]
  return []
}

const SUMMON: Record<string, [string, number, number]> = {
  brood: ['leech', 7, 0],
  imps: ['imp', 8, 0],
  choir: ['acolyte', 7, 5],
  twins: ['duelist', 8, 0],
  wings: ['valkyrie', 8, 7],
}

export function stepBoss(S: S, out: Contact[]) {
  const { R, P, C, st } = S
  const b = R.boss
  if (!b) return
  b.px = b.x
  b.py = b.y
  b.t++
  if (b.hurtT > 0) b.hurtT--
  if (b.mode === 'dead') return
  if (b.id === 'nadir') nadir(S, b)
  if (b.mode === 'intro') {
    b.face = sign(P.x - b.x)
    // A Shade waiting beside a guardian holds the fight until it is resolved or the courier crosses the centre.
    if (R.shade && !R.shade.gone && R.shade.ord === b.ord && P.x < 0) b.t = Math.min(b.t, 60)
    if (b.t >= b.n) {
      emit(S, 'intro', b.id, b.x, b.y, 1)
      nextAttack(S, b)
    }
    return
  }
  if (b.mode === 'phase') {
    settleDown(b, 0.06)
    b.half = toward(b.half, b.halfTo, (3.5 / 96) * 1)
    if (b.t >= b.n) {
      b.step = 0
      nextAttack(S, b)
    }
    return
  }
  if (b.mode === 'stagger') {
    settleDown(b, 0.05)
    if (b.t >= b.n) nextAttack(S, b)
    return
  }
  const a = C.attacks[b.key]!
  const A = b.half
  const lim = A - b.size / 2
  const q = st.q
  const airy = b.key === 'dive' || b.key === 'glacier' || b.key === 'eclipse'
  if (b.mode === 'tell') {
    if (b.t <= b.n / 2) lock(S, b)
    const k = b.t / b.n
    if (b.key === 'slam') b.y = b.sy + 3 * smooth(k)
    if (airy) {
      const tx = b.key === 'glacier' ? 0 : b.lx
      b.y = b.sy + (b.by + 10 + b.size / 2 - b.sy) * smooth(Math.min(1, k * 1.6))
      b.x = toward(b.x, clamp(tx, -lim, lim), Math.max(8, Math.abs(tx - b.x) * 6) * DT)
      if (k > 0.92) b.x = clamp(tx, -lim, lim)
    }
    if (b.t >= b.n) {
      if (b.pend) return beginPhase(S, b)
      release(S, b, a.damage, a.active)
    }
    return
  }
  if (b.mode === 'act') {
    act(S, b, a, out, lim, q)
    if (b.t >= b.n) {
      if (b.pend) return beginPhase(S, b)
      b.mode = 'recover'
      b.t = 0
      b.n = a.recovery + b.extra
      b.extra = 0
      b.sx = b.x
      b.sy = b.y
    }
    return
  }
  // Recovery: descend during the first half, stroll into range during the last.
  if (b.pend) return beginPhase(S, b)
  const embedded = b.key === 'eclipse' || b.key === 'glacier'
  const half = b.n / 2
  if (!embedded && b.t <= half) b.y = b.sy + (home(b) - b.sy) * smooth(b.t / half)
  if (b.t > half && Math.abs(P.x - b.x) > 6) {
    b.face = sign(P.x - b.x)
    b.x = clamp(b.x + b.face * 2 * DT, -lim, lim)
  }
  if (b.t >= b.n) {
    b.y = home(b)
    nextAttack(S, b)
  }
}
const home = (b: Boss) => stand(b) + (b.id === 'nadir' ? 2 : 0)
const smooth = (k: number) => {
  const x = clamp(k, 0, 1)
  return x * x * (3 - 2 * x)
}
const settleDown = (b: Boss, k: number) => {
  b.y += ((b.mode === 'stagger' ? stand(b) : home(b)) - b.y) * k
}

function lock(S: S, b: Boss) {
  const { P } = S
  const lim = b.half - 0.4
  b.lx = clamp(P.x, -lim, lim)
  b.ly = P.y
  if (b.key !== 'return' && b.key !== 'reverse') b.face = sign(b.lx - b.x)
  if (b.key === 'dive' || b.key === 'eclipse') b.lx = clamp(P.x, -b.half + b.size / 2, b.half - b.size / 2)
}

function nextAttack(S: S, b: Boss) {
  const seq = list(S, b)
  b.key = seq[b.step % seq.length]!
  b.step++
  b.mode = 'tell'
  b.t = 0
  b.n = Math.max(14, round(S.C.attacks[b.key]!.tell * S.st.q.tell))
  b.hit = false
  b.sx = b.x
  b.sy = b.y
  lock(S, b)
  thin(S)
  if (b.key === 'echo' || b.key === 'canon') b.memo = lastPath(S)
  if (b.key === 'eclipse') spawnPlan(S, b, S.C.attacks.crescent!.damage)
  emit(S, 'telegraph', b.key, b.x, b.y, b.n)
}
/** Keeps residual ground hazards from closing every lane. */
function thin(S: S) {
  const idx = S.R.shots.filter((q) => q.art === 'puddle' || (q.art === 'wave' && q.t > 60))
  while (idx.length > 2) {
    const o = idx.shift()!
    S.R.shots = S.R.shots.filter((q) => q !== o)
  }
}
function lastPath(S: S): number[] {
  const h = S.R.hist
  const pts = h.slice(-62)
  while (pts.length < 4) pts.push(S.P.x, S.P.y)
  return pts
}

function spawnPlan(S: S, b: Boss, dmg: number) {
  for (const o of plan(b, b.key, S.st.q, dmg)) addShot(S, o)
}

function release(S: S, b: Boss, dmg: number, active: number) {
  const { R, P } = S
  b.mode = 'act'
  b.t = 0
  b.n = active
  b.sx = b.x
  b.sy = b.y
  if (b.key === 'coins') b.memo = [Math.atan2(b.ly - (b.y + 0.8), b.lx - (b.x - 1.2))]
  if (b.key === 'prism') b.memo = prismPath(b)
  if (b.key !== 'eclipse') spawnPlan(S, b, dmg)
  if (b.key === 'return') b.face = -b.face as 1 | -1
  if (b.key === 'mass') b.mass = 144
  const sm = SUMMON[b.key]
  if (sm) {
    const [kind, x, lift] = sm
    for (const s of [-1, 1]) {
      if (R.foes.filter((f) => f.summon).length >= 2) break
      let px = s * x
      if (!lift && Math.abs(px - P.x) < 3) px = P.x + s * 3.2
      if (Math.abs(px) > b.half - 1) continue
      const f = spawnFoe(S, {
        kind,
        x: px,
        sy: b.by,
        ord: b.ord,
        tag: 'summon',
        seq: 0,
        summon: true,
        ...(lift ? { lift } : {}),
      })
      f.x0 = -b.half
      f.x1 = b.half
    }
  }
  if (b.key === 'swap') {
    const o = R.foes.find((f) => f.summon && f.kind === 'duelist')
    const x = b.x
    if (o) {
      b.x = clamp(o.x, -b.half + 1.5, b.half - 1.5)
      o.x = o.hx = clamp(x, -b.half + 0.7, b.half - 0.7)
    } else b.x = -b.x
    b.px = b.x
  }
  emit(S, 'release', b.key, b.x, b.y)
}

function act(
  S: S,
  b: Boss,
  a: { damage: number; parry: boolean; active: number },
  out: Contact[],
  lim: number,
  q: Quant,
) {
  const strike = (w: number, h: number) => {
    if (b.hit) return
    const area = {
      x0: Math.min(b.px, b.x) - w / 2,
      x1: Math.max(b.px, b.x) + w / 2,
      y0: b.y - b.size / 2,
      y1: b.y - b.size / 2 + h,
    }
    threaten(S, out, (p) => hitBox(p, area), {
      id: b.key,
      dmg: round(a.damage * q.dmg),
      x: b.x,
      y: b.y,
      parry: a.parry,
      kind: 'touch',
      onParry: () => void (b.hit = true),
      onHit: () => void (b.hit = true),
    })
  }
  switch (b.key) {
    case 'rush':
    case 'charge':
    case 'return': {
      const v = (b.key === 'rush' ? 27 : 36) * q.lunge
      const to = b.x + b.face * v * DT
      const wall = Math.abs(to) >= lim
      b.x = clamp(to, -lim, lim)
      strike(b.size, b.size)
      if (wall && b.t < b.n) {
        const seq = list(S, b)
        const follow = seq[b.step % seq.length] === 'return'
        if (b.key === 'charge' && !follow) {
          b.extra = 96
          emit(S, 'break', 'wall', b.x + b.face * 1.5, b.y)
        }
        b.t = b.n
      }
      break
    }
    case 'slam':
      if (b.t <= 10) {
        b.y = b.sy + (stand(b) - b.sy) * (b.t / 10)
        strike(b.size, b.size)
        if (b.t === 10) waves(S, b, a.damage)
      }
      break
    case 'dive':
    case 'eclipse':
    case 'glacier':
      if (b.t <= 36) {
        const k = b.t / 36
        b.y = b.sy + (stand(b) - b.sy) * k * k
        strike(2.4, b.size)
        if (b.t === 36) {
          emit(S, 'hazard', 'impact', b.x, b.by)
          if (b.key === 'glacier') waves(S, b, a.damage)
        }
      }
      break
    case 'toll':
      if (b.t === 1)
        threaten(S, out, () => true, {
          id: 'toll',
          dmg: round(a.damage * q.dmg),
          x: b.x,
          y: b.y,
          parry: true,
          kind: 'strike',
          onParry: () => shatter(S, b),
        })
      break
    case 'mass':
      if (b.mass > 0) b.mass--
      break
  }
  if (b.key === 'mass' && b.t >= b.n) b.mass = 0
}
function waves(S: S, b: Boss, dmg: number) {
  for (const s of [-1, 1])
    addShot(S, {
      src: b.key, art: 'wave', form: 'box', x: b.x + s * (b.size / 2), y: b.by + 0.325, w: 1, h: 0.65, vx: s * 12, life: 180,
      dmg: round(dmg * S.st.q.dmg),
    }) // prettier-ignore
  emit(S, 'hazard', 'wave', b.x, b.by)
}

function beginPhase(S: S, b: Boss) {
  const { P } = S
  b.pend = false
  b.phase++
  b.mode = 'phase'
  b.t = 0
  b.n = 96
  b.mass = 0
  b.grate = 0
  b.beat = 0
  b.shatter = 0
  sweepArena(S)
  P.air = Math.max(P.air, S.st.dashes)
  addReso(S, 0.35)
  if (b.id === 'nadir') {
    b.halfTo = 10.5
    if (b.phase === 2 && b.shell) S.R.check = 'due'
  }
  emit(S, 'phase', b.id, b.x, b.y, b.phase)
}
/** Removes every hostile object while keeping the courier's own state. */
export function sweepArena(S: S) {
  S.R.shots = []
  S.R.posts = []
  S.R.foes = S.R.foes.filter((f) => !f.summon)
}

export function hurtBoss(S: S, dmg: number, x: number, y: number): boolean {
  const { R, C } = S
  const own = C.x?.harm(S, dmg, x, y)
  if (own !== undefined) return own
  const b = R.boss
  if (!b || b.pend || b.mode === 'intro' || b.mode === 'phase' || b.mode === 'dead') {
    if (b && b.mode !== 'dead') emit(S, 'hit', 'guard', x, y, 0)
    return false
  }
  const thr = C.bosses[b.id]!.thresholds[b.phase]
  const floor = thr === undefined ? 0 : Math.ceil(b.max * thr)
  const was = b.hp
  if (R.af?.ab?.sin?.road?.spine && b.ord > 0 && b.ord <= 46) {
    // Reward answering a telegraph and unloading during recovery.
    const counter = R.p.parryPose > 0 || b.mode === 'stagger'
    const scale = counter ? 1.75 : b.mode === 'recover' ? 1.28 : b.mode === 'tell' ? 0.8 : 1
    dmg = Math.max(1, round(dmg * scale))
  }
  b.hp = Math.max(floor, b.hp - dmg)
  b.hurtT = 8
  R.stats.hits++
  emit(S, 'hit', 'boss', x, y, was - b.hp)
  if (b.hp <= 0) defeat(S, b)
  else if (thr !== undefined && b.hp <= floor) {
    b.pend = true
    if (b.mode !== 'act') beginPhase(S, b)
  }
  return true
}

function shatter(S: S, b: Boss) {
  b.shatter++
  emit(S, 'shatter', b.id, b.x, b.y, b.shatter)
  if (b.shatter < 3) return
  b.shatter = 0
  b.mode = 'stagger'
  b.t = 0
  b.n = 300
  b.grate = 0
  sweepArena(S)
}
/** One free transfer and a checkpoint, granted by a pogo on the opened shell. */
export function ringShell(S: S) {
  const { R, G } = S
  const b = R.boss!
  if (b.id !== 'nadir' || b.shell) return
  b.shell = true
  const n = R.pouch
  R.pouch = 0
  G.profile.secured += n
  R.stats.banked += n
  emit(S, 'bell', 'shell', b.x, b.y, n)
}

function defeat(S: S, b: Boss) {
  const { R, G, C, st } = S
  const p = G.profile
  b.hp = 0
  b.mode = 'dead'
  b.t = 0
  b.mass = 0
  b.grate = 0
  sweepArena(S)
  const def = C.bosses[b.id]!
  R.stats.kills++
  p.kills++
  if (b.id === 'reaper') credit(S, round(450 * st.q.drop), b.x, b.y)
  else {
    const base = R.mode === 'quantum' ? 120 + 45 * (st.q.loop - 1) : def.drop
    credit(S, round(base * R.reso * st.shards * st.q.drop), b.x, b.y)
  }
  if (!p.bossClears.includes(b.id)) p.bossClears.push(b.id)
  if (!p.memories.includes(b.id) && (b.id === 'nadir' || b.id === 'reaper')) p.memories.push(b.id)
  if (!p.bestiary.includes(b.id)) p.bestiary.push(b.id)
  for (const r of C.catalog.relics) if (r.unlock === b.id) unlockRelic(S, r.id)
  const room = R.rooms[b.ord]!
  if (b.id === 'reaper') {
    const t = R.mode === 'quantum' ? 'Eclipse Slayer' : 'Shrine Breaker'
    if (!p.titles.includes(t)) p.titles.push(t)
    R.reaper = 'won'
  } else if (R.mode === 'campaign' && b.id !== 'nadir') room.lock = 2
  if (R.gift && R.mode === 'quantum' && b.id !== 'reaper') R.gift = null
  emit(S, 'victory', b.id, b.x, b.y, R.stats.kills)
  if (C.x?.defeated(S, b.id)) return
  if (b.id === 'nadir') {
    p.quantum = true
    p.clears++
    p.secured += R.pouch
    R.stats.banked += R.pouch
    R.pouch = 0
    R.over = 'won'
    R.check = null
  }
}

function nadir(S: S, b: Boss) {
  const { P, R } = S
  for (const f of b.flies) {
    if (f.cd > 0) f.cd--
    const cap = b.half - 2
    const home = S.geo.props.find((p) => p.kind === 'flyPoint' && sign(p.x) === sign(f.x))
    f.x = clamp(home?.x ?? f.x, -cap, cap)
    if (!f.alive && --f.t <= 0) {
      f.alive = true
      f.t = 0
    }
  }
  if (b.phase === 1 && (b.mode === 'tell' || b.mode === 'act' || b.mode === 'recover')) {
    b.beat = (b.beat + 1) % 480
    const open = b.beat >= 360 ? 1 : 0
    if (open !== b.grate) emit(S, 'gate', open ? 'grateOpen' : 'grateShut', 0, b.by)
    b.grate = open
  } else b.grate = 0
  if (b.phase === 2 && b.mode !== 'phase') {
    const top = b.max * S.C.bosses.nadir!.thresholds[1]!
    const want = 6.5 + 4 * clamp(b.hp / top, 0, 1)
    // Closure waits while a crushing column could pin the courier.
    const pinned = R.shots.some((q) => q.art === 'rib') || (b.key === 'ribs' && b.mode === 'tell')
    if (!pinned) b.half = Math.max(want, b.half - DT)
    b.half = Math.max(6.5, Math.min(b.half, 10.5))
    const lim = b.half - b.size / 2
    if (Math.abs(b.x) > lim) b.x = clamp(b.x, -lim, lim)
  }
  // The catch current returns a fallen courier to the closest closed edge without damage.
  if (P.y < b.by - 1.2) {
    const to = sign(P.x) * 5.2
    P.vy = 15
    P.vx = clamp((to - P.x) * 6, -14, 14)
    P.sup = null
    P.air = Math.max(P.air, 1)
    P.dash = null
    P.hook = null
  }
}
