import { danger, directive, moveAt, readStyle } from './kit/fields.ts'
import { awardSeal, bits, D } from './kit/rules.ts'
import { BIT } from '../input/frame.ts'
import { sweepArena } from '../sim/boss.ts'
import { strikeBox, moveDamage, threaten, type Contact } from '../sim/combat.ts'
import { spawnFoe } from '../sim/foes.ts'
import { addSoul, box, clamp, DT, emit, hitBox, sign, type Box, type S } from '../sim/kit.ts'
import type { Boss } from '../sim/types.ts'
import { award, BOSS, once, push, say, story } from './state.ts'
import type { Hidden } from './types.ts'

/** Body boxes stay near one courier-scale so every fight remains reachable. The drawing has its own height. */
const SIZE: Record<string, number> = { courier: 1.7, cathedral: 4.2, angel: 3, distance: 3, unborn: 3, archivist: 3, ninth: 1.7, god: 4.2 } // prettier-ignore
export const PAUSE = 90
export const hiddenId = (b: Boss | null) => (b?.id.startsWith('hidden.') ? b.id.slice(7) : '')
export const thresholds = (max: number) => [Math.ceil(max * 0.65), Math.ceil(max * 0.3)] as const
export const phaseOf = (hp: number, max: number) =>
  hp <= Math.ceil(max * 0.3) ? 2 : hp <= Math.ceil(max * 0.65) ? 1 : 0
export const SPINES = [-7, 7] as const

/** Opens the fight in the present hidden arena. A chosen phase is only used by practice. */
export function beginHidden(S: S, id: string, phase = 0) {
  const { R } = S
  const d = BOSS[id]!
  const size = SIZE[id]!
  const by = S.geo.plats[0]!.y
  const hp = phase ? Math.ceil(d.hp * [1, 0.65, 0.3][phase]!) : d.hp
  R.boss = {
    id: `hidden.${id}`, ord: R.ord, x: 5, y: by + size / 2, px: 5, py: by + size / 2, by, size, face: -1, hp, max: d.hp, phase, step: 0,
    mode: 'intro', key: '', t: 0, n: 120, extra: 0, lx: 0, ly: 0, aim: 0, memo: [], hit: false, half: 14, halfTo: 14, sx: 5, sy: by, pend: false,
    shatter: 0, shell: false, beat: 0, grate: 0, seq: 0, hurtT: 0, mass: 0, flies: [],
  } // prettier-ignore
  R.af!.hb = {
    id, turn: 0, key: '', mode: 'intro', t: 0, n: 120, lx: 0, ly: 0, trace: [], read: 'open', hit: false, phase, books: [20, 20], shell: 3,
    label: d.phases[phase]!,
  } // prettier-ignore
  S.P.face = 1
  emit(S, 'intro', `hidden.${id}`, 5, by, 0)
}

function nextTurn(S: S, b: Boss, h: Hidden) {
  const own = S.C.x?.turn?.(S)
  const m = moveAt(h.id, b.hp, own ?? h.turn++)
  h.key = m.id
  h.mode = 'tell'
  h.t = 0
  h.n = m.tell
  h.hit = false
  h.label = m.label
  b.key = m.id
  b.mode = 'tell'
  b.t = 0
  b.n = m.tell
  b.face = sign(S.P.x - b.x)
  h.lx = S.P.x
  h.ly = S.P.y - b.by
  emit(S, 'telegraph', m.id, b.x, b.y, m.tell)
}

/** Damage boxes of the running attack in world space. The view draws this same list as the warning. */
export function reachAt(b: Boss, h: Hidden, t: number): (Box & { damage: number; parry: boolean })[] {
  const trace: { x: number; y: number }[] = []
  for (let i = 0; i + 1 < h.trace.length; i += 2) trace.push({ x: h.trace[i]!, y: h.trace[i + 1]! })
  return danger(h.key, t, { x: b.x, y: b.y - b.by }, { x: h.lx, y: h.ly }, trace, h.read).map((q) => ({
    ...box(q.x, b.by + q.y, q.w, q.h), damage: q.damage, parry: q.parry,
  })) // prettier-ignore
}

export function stepHidden(S: S, out: Contact[]) {
  const { R, P } = S
  const b = R.boss!
  const h = R.af!.hb
  if (!h) return
  b.px = b.x
  b.py = b.y
  b.t++
  h.t++
  if (b.hurtT > 0) b.hurtT--
  if (b.mode === 'dead') return
  if (h.mode !== 'act') {
    // Positions are frozen while a reversed path is being walked.
    h.trace.push(r3(P.x), r3(P.y - b.by))
    if (h.trace.length > 240) h.trace.splice(0, h.trace.length - 240)
  }
  const floor = b.by + b.size / 2
  if (h.mode === 'intro' || h.mode === 'phase') {
    b.face = sign(P.x - b.x)
    if (h.t >= h.n) {
      if (h.mode === 'intro') emit(S, 'intro', b.id, b.x, b.y, 1)
      h.turn = 0
      nextTurn(S, b, h)
    }
    return
  }
  const m = moveAt(h.id, b.hp, Math.max(0, h.turn - 1))
  const pat = patternOf(h.key) ?? m
  if (h.mode === 'tell') {
    // Aim follows until the final warning tick, then the drawn area is final.
    if (h.t < h.n) {
      h.lx = clamp(P.x, -13, 13)
      h.ly = P.y - b.by
      h.read = readStyle(R.af!.s)
      return
    }
    h.mode = 'act'
    h.t = 0
    b.mode = 'act'
    b.t = 0
    b.n = pat.active
    emit(S, 'release', h.key, b.x, b.y)
  }
  if (h.mode === 'act') {
    const t = h.t
    if (t < pat.active) {
      strike(S, b, h, t, out, pat.kind === 'cone')
      return
    }
    h.mode = 'recover'
    h.t = 0
    h.n = pat.recovery
    b.mode = 'recover'
    b.t = 0
    b.n = pat.recovery
  }
  if (b.pend) return change(S, b, h)
  const to = clamp(-sign(P.x) * 6, -6, 6)
  const d = 4 * DT
  b.x = Math.abs(to - b.x) <= d ? to : b.x + sign(to - b.x) * d
  b.x = clamp(b.x, -10, 10)
  b.y = floor
  b.face = sign(P.x - b.x)
  if (h.t >= h.n) nextTurn(S, b, h)
}
const r3 = (x: number) => Math.round(x * 1000) / 1000 + 0
const PATS = new Map(D.patterns.map((p) => [p.id, p]))
export const patternOf = (id: string) => PATS.get(id)

function strike(S: S, b: Boss, h: Hidden, t: number, out: Contact[], cone: boolean) {
  const { P, R } = S
  void cone
  const press = (S.fr.pressed & BIT.strike) !== 0 && (S.fr.pressed & bits.ability) === 0
  const q = directive(h.key, t, R.af!.s, press) as { forceToward?: number; spawn?: string[]; damage?: number }
  if (q.forceToward && !P.hook && !P.dash) P.vx = clamp(P.vx + sign(b.x - P.x) * q.forceToward * DT, -14, 14)
  if (q.spawn) copies(S, b, q.spawn)
  const hurt = (dmg: number, parry: boolean, x: number, y: number, kind: Contact['kind']): Contact => ({
    id: h.key, dmg, x, y, parry, kind,
    onParry: () => {
      h.hit = true
      say(S, 'boss.parried', b.x, b.y)
    },
    onHit: () => void (h.hit = true),
  }) // prettier-ignore
  if (q.damage && !h.hit) threaten(S, out, () => true, hurt(q.damage, false, b.x, b.y, 'world'))
  if (h.hit) return
  const areas = reachAt(b, h, t)
  if (!areas.length) return
  // One event for the whole pulse. A perfect dodge also answers all of it.
  const near = areas.reduce((m, v) => (dist(P.x, P.y, v) < dist(P.x, P.y, m) ? v : m))
  const x = clamp(P.x, near.x0, near.x1)
  threaten(S, out, (o) => areas.some((v) => hitBox(o, v)), {
    ...hurt(near.damage, near.parry, Math.abs(x - P.x) < 0.1 ? b.x : x, clamp(P.y, near.y0, near.y1), near.parry ? 'strike' : 'world'),
  }) // prettier-ignore
  if (P.dash && P.dodge > 0 && out.some((c) => c.id === h.key && c.real)) h.hit = true
}
const dist = (x: number, y: number, b: Box) => Math.hypot(x - clamp(x, b.x0, b.x1), y - clamp(y, b.y0, b.y1))

function copies(S: S, b: Boss, kinds: string[]) {
  const { R, C } = S
  const list = kinds.filter((k) => C.enemies[k] && k !== 'fly').slice(-2)
  const have = R.foes.filter((f) => f.summon).length
  ;(list.length ? list : ['wisp']).slice(0, 2 - have).forEach((kind, i) => {
    const f = spawnFoe(S, { kind, x: (i ? 1 : -1) * 6, sy: b.by, ord: R.ord, tag: 'copy', seq: 90 + i, summon: true })
    f.max = f.hp = Math.max(1, Math.ceil(f.max * 0.25))
  })
  R.af!.hb!.books = [20, 20]
}
/** Breaking either book spine sends every ink copy away. */
export function spines(S: S) {
  const { R, P } = S
  const h = R.af!.hb
  if (!h || h.id !== 'archivist' || !P.atk || h.mode === 'dead') return
  const m = S.C.moves[P.atk.key]!
  if (P.atk.t < m.windup || P.atk.t >= m.windup + m.active) return
  const area = strikeBox(S, m)
  for (const i of [0, 1] as const) {
    if (h.books[i] <= 0 || P.atk.hits.includes(`spine${i}`)) continue
    if (!hitBox(area, box(SPINES[i], R.boss!.by + 1.1, 1.2, 2.2))) continue
    P.atk.hits.push(`spine${i}`)
    h.books[i] -= moveDamage(S, m, false)
    say(S, h.books[i] > 0 ? 'spine.hit' : 'spine.break', SPINES[i], R.boss!.by + 1.1)
    if (h.books[i] <= 0) R.foes = R.foes.filter((f) => f.tag !== 'copy')
  }
}

function change(S: S, b: Boss, h: Hidden) {
  const { R, P } = S
  b.pend = false
  h.phase = b.phase = phaseOf(b.hp, b.max)
  if (R.af?.ab?.sin?.road?.spine) {
    R.hp = Math.min(S.st.maxHp, R.hp + 1)
    P.dashCd = 0
  }
  h.mode = 'phase'
  b.mode = 'phase'
  h.t = b.t = 0
  h.n = b.n = PAUSE
  h.label = BOSS[h.id]!.phases[h.phase]!
  h.shell = 3 - h.phase
  sweepArena(S)
  R.foes = R.foes.filter((f) => f.tag !== 'copy')
  P.air = Math.max(P.air, S.st.dashes)
  R.check = 'due'
  emit(S, 'phase', b.id, b.x, b.y, h.phase)
}

/** Damage to a hidden guardian. Undefined hands the hit back to the original rules. */
export function harmHidden(S: S, dmg: number, x: number, y: number): boolean | undefined {
  const { R } = S
  const b = R.boss
  const h = R.af?.hb
  if (!b || !hiddenId(b) || !h) return undefined
  if (b.mode === 'intro' || b.mode === 'phase' || b.mode === 'dead') {
    if (b.mode !== 'dead') emit(S, 'hit', 'guard', x, y, 0)
    return false
  }
  // These guardians can be challenged with a full set of campaign relics.
  // Keep their native HP scale because it also selects the next attack.
  if (R.af?.ab?.sin?.road?.spine) {
    const window = b.mode === 'stagger' || R.p.parryPose > 0 ? 0.29 : h.mode === 'recover' ? 0.21 : 0.14
    dmg = Math.max(1, Math.round(dmg * window))
  }
  const was = b.hp
  b.hp = Math.max(0, b.hp - dmg)
  b.hurtT = 8
  R.stats.hits++
  emit(S, 'hit', 'boss', x, y, was - b.hp)
  if (b.hp <= 0) fall(S, b, h)
  else if (phaseOf(b.hp, b.max) > h.phase) {
    // The present attack finishes first. A warning that was already shown is never replaced.
    b.pend = true
    if (h.mode === 'recover') change(S, b, h)
  }
  return true
}

function fall(S: S, b: Boss, h: Hidden) {
  const { R, G } = S
  const k = G.af!
  b.mode = 'dead'
  h.mode = 'dead'
  b.t = h.t = 0
  b.pend = false
  sweepArena(S)
  R.foes = R.foes.filter((f) => f.tag !== 'copy')
  R.stats.kills++
  G.profile.kills++
  R.check = null
  emit(S, 'victory', b.id, b.x, b.y, R.stats.kills)
  if (R.af!.ch?.practice) return
  push(k.hidden, h.id)
  if ((story(S) || R.af!.ch) && once(k, `seal/${h.id}`) && awardSeal(k.p, h.id)) {
    if (!k.tech) k.tech = h.id
    say(S, `seal.${h.id}`, b.x, b.y)
    award(S)
  }
  addSoul(S, 0)
}
