import { tough } from '../content/feel.ts'
import { box, clamp, credit, emit, hitBox, HY, type S } from '../sim/kit.ts'
import { threaten, type Contact } from '../sim/combat.ts'
import { spawnFoe } from '../sim/foes.ts'
import { detach } from '../sim/player.ts'
import { kit } from './kit.ts'
import { depthOf, rowNear, standOn } from './rows.ts'
import { isShaft, tell } from './state.ts'
import type { Sin } from './sin.ts'
import { all, baseOf, fresh, micro, pieceKey, pieceOf, poseAt, solid, stageTick, trail } from './road/engine.ts'
import { giantAt } from './road/giants.ts'

export type Titan = NonNullable<Sin['titan']>
const names = [
  ['The Choir Below', 'Vesperwing', 'The First Reliquary'],
  ['The Thorn Bride', 'Silk Eater', 'The Rose Oracle'],
  ['The Bottomless Gut', 'Gullet of Flies', 'The Banquet Saint'],
  ['The Coin Serpent', 'The Vault Keeper', 'The Hollow Mint'],
  ['Chainbreaker', 'The Drowned Admiral', 'The Iron Judge'],
  ['The Ash Prophet', 'The Burning Choir', 'The False Sun'],
  ['The Flayed Root', 'The Crimson Host', 'The Blood Altar'],
  ['The Painted Maw', 'The Borrowed Face', 'The Mirror King'],
  ['The Deep Sleeper', 'The Pale Leviathan', 'The Last Oath'],
]
export const titanName = (b: Titan) => names[b.c]![b.form]!
export const floorY = (b: Titan) => -5 * b.row
/** Lair of a giant on the four-hour road, or nothing in an older descent. */
export const lairOf = (b: Titan) => (b.live ? giantAt(b.row)! : null)
const seat = (b: Titan) => {
  const q = lairOf(b)
  if (!q) return null
  const h = q.hearts[b.phase]!
  const p = poseAt(q.st, b.live!, h.on)
  return { x: micro(p.x + h.x), y: p.y }
}
export const coreX = (b: Titan) => seat(b)?.x ?? b.side * [6, -6, 0][(b.phase + b.form) % 3]!
/** Ground under the present heart. The strikes of a giant sweep along it. */
export const coreY = (b: Titan) => floorY(b) + (seat(b)?.y ?? 0)
/** Whether the present heart lies open. */
export const bare = (b: Titan) => {
  const q = lairOf(b)
  return !q || (!b.out && all(b.live!, q.hearts[b.phase]!.open))
}
export const goalOf = (b: Titan) => {
  const q = lairOf(b)
  return !q || bare(b) ? hint(b) : q.goals[b.out ? 3 : b.phase]!
}
export const coreHP = (b: Titan) => 110 + 8 * b.c + 15 * b.phase
export const period = (b: Titan) => 237 - 4 * b.c - 18 * b.phase
export const beatOf = (b: Titan) => b.tick % period(b)
// Beasts open with a sweep, wild creatures hunt the player, idols close the arena.
const orders = [
  [0, 1, 0, 2],
  [1, 2, 1, 0],
  [2, 0, 2, 1],
]
export const recipe = (b: Titan) => orders[b.form]![(Math.floor(b.tick / period(b)) + b.phase) % 4]!
export const hint = (b: Titan) => ['Leave the marked columns', 'Jump the low sweep', 'Move into the gap'][recipe(b)]!
// The renderer and contact tests use the same rectangles, including the safe lane.
export function strikes(b: Titan) {
  const t = beatOf(b),
    y = coreY(b),
    k = recipe(b)
  if (k === 0) {
    // Gluttony's jaws bite either side of the courier. Greed rains coins in a comb.
    if (b.c === 2) return [-1, 1].map((d) => box(b.aim + d * 4, y + 6, 5, 12))
    if (b.c === 3) return [-12, -6, 0, 6, 12].map((x) => box(x + b.side * (b.phase - 1), y + 6, 2.55, 12))
    const xs = [b.aim]
    if (b.c === 7) xs.push(-b.aim)
    if (b.phase > 0) xs.push(b.aim > 0 ? b.aim - 7 : b.aim + 7)
    if (b.phase === 2) xs.push(b.aim > 0 ? b.aim - 14 : b.aim + 14)
    return xs.map((x) => (b.c === 6 ? box(x, y + 0.78, 5, 1.56) : box(x, y + 6, 3 + b.c * 0.105, 12)))
  }
  if (k === 1) {
    const p = clamp((t - 88) / 70, 0, 1)
    // Wrath closes from both walls. Lust accelerates across the floor.
    const x = b.side * (15 - 30 * (b.c === 1 ? p * p : p))
    return (b.c === 4 ? [x, -x] : [x]).map((u) => box(u, y + 0.52, 2.4, 1.04))
  }
  // Heresy opens its refuge toward the centre. Ice slides away from the aim mark.
  const gap = clamp(b.c === 5 ? b.aim * 0.4 : b.c === 8 ? b.aim + b.side * clamp(t / 87, 0, 1) * 3 : b.aim, -10, 10),
    half = 4.9 - 0.55 * b.phase - 0.06 * b.c
  return [
    box((-16 + gap - half) / 2, y + 6, 16 + gap - half, 12),
    box((16 + gap + half) / 2, y + 6, 16 - gap - half, 12),
  ]
}
export const liveStrike = (b: Titan) =>
  !b.rest && bare(b) && beatOf(b) >= 88 && beatOf(b) < (recipe(b) === 1 ? 159 : 102)
export function awaken(S: S) {
  const { P, R } = S,
    a = R.af?.ab,
    g = a?.sin
  if (!a || !g?.giants || g.titan || !isShaft(R.ord) || a.s.back || a.s.crossing || a.s.ride) return
  const row = rowNear(depthOf(P.y)),
    form = kit.Campaign.at(row).giants
  if (form === undefined || row > a.s.gate || g.giants.includes(row)) return
  const c = kit.Descent.rowAt(row).i
  const b: Titan = (g.titan = { row, c, form, phase: 0, tick: 0, aim: P.x, side: P.x > 0 ? -1 : 1, rest: 0 })
  if (P.hook) detach(S)
  P.ledge = P.dash = P.drop = null
  P.vy = 0
  P.sup = null
  P.y = floorY(b) + HY
  if (g.road) {
    b.live = structuredClone(fresh(giantAt(row)!.st))
    P.sup = pieceKey(0)
    P.vx = 0
  }
  g.flight = a.s.chute = g.thorn = g.storm = 0
  a.s.on = null
  a.s.y = row * 5
  a.s.x = P.x
  a.away.push(...R.foes.filter((f) => f.tag !== 'flock'))
  R.foes = []
  R.shots = []
  tell(S, 'sin:' + titanName(b) + ' · Break all three gold hearts')
}
export function titanTick(S: S, list: Contact[], b: Titan) {
  const { P, R } = S,
    a = R.af!.ab!,
    g = a.sin!
  const lair = lairOf(b)
  if (lair) {
    const L = b.live!
    L.v[0] = b.out ? 3 : b.phase
    stageTick(S, list, lair.st, L)
    const i = pieceOf(P.sup)
    if (i >= 0 && i !== L.cp && lair.st.pieces[i]!.cp && !L.back) {
      L.cp = i
      if (!R.foes.some((q) => q.tag === 'titan')) R.check = 'due'
    }
    if (!R.over && L.t === 1) R.check = 'due'
  }
  const y = coreY(b)
  if (b.rest || b.out) {
    if (b.rest && --b.rest) return
    if (b.phase === 2) {
      if (lair?.escape) {
        if (!b.out) {
          b.out = true
          R.check = 'due'
          tell(S, 'sin:The hall is falling. Climb out')
          return
        }
        if (P.sup === null || P.y < baseOf(lair.st) + lair.st.win.in!.y0) return
      }
      g.giants!.push(b.row)
      delete g.titan
      R.foes.push(...a.away)
      a.away = []
      credit(S, 45 + 5 * b.c)
      // Give a hurt traveller room to explore the stretch beyond the arena.
      const recover = g.road?.spine ? Math.max(2, Math.ceil(S.st.maxHp / 2) - R.hp) : 1
      R.hp = Math.min(S.st.maxHp, R.hp + recover)
      P.inv = Math.max(120, P.inv)
      standOn(S, b.row, P.x)
      tell(S, 'sin:' + titanName(b) + ' fell · ' + g.giants!.length + '/27 giants')
      R.check = null
      return
    }
    b.phase++
    b.tick = 0
    if (lair) {
      b.live!.v[0] = b.phase
      R.check = 'due'
      return
    }
  }
  if (!bare(b)) return
  if (!b.tick) {
    const f = spawnFoe(S, { kind: 'sentinel', tag: 'titan', ord: R.ord, seq: 0, x: coreX(b), sy: y, summon: true })
    f.max = f.hp = tough(S.C, coreHP(b))
    R.check = 'due'
  }
  const f = R.foes.find((q) => q.tag === 'titan')
  if (!f) {
    b.rest = 55
    return
  }
  if (f.hurtT) f.hurtT--
  f.x = f.px = coreX(b)
  f.y = f.py = y + 1.1
  b.tick++
  const t = beatOf(b)
  if (t === 1) {
    b.aim = clamp(P.x, -12, 12)
    emit(S, 'telegraph', 'sentinel', b.aim, y + 1, 87)
  }
  if (t === 88) emit(S, 'release', 'sentinel', b.aim, y + 1)
  if (liveStrike(b))
    for (const area of strikes(b))
      threaten(S, list, (q) => hitBox(q, area), {
        kind: 'strike',
        x: (area.x0 + area.x1) / 2,
        y: y + 1,
        id: 'titan',
        parry: true,
        dmg: 1,
      })
}
export function contain(S: S, b: Titan) {
  const { P } = S,
    ground = floorY(b) + HY
  const lair = lairOf(b)
  if (lair) {
    solid(S, lair.st, b.live!)
    if (P.y < ground) {
      P.y = ground
      P.vy = 0
      P.sup = pieceKey(0)
      P.mat = 'gate'
      P.drop = null
    }
    if (P.y > ground + lair.st.top) {
      P.y = ground + lair.st.top
      P.vy = Math.min(P.vy, 0)
    }
    return trail(S)
  }
  if (P.y < ground) {
    P.y = ground
    P.vy = 0
    P.sup = 'titan'
    P.drop = null
  }
  if (P.y > ground + 10) {
    P.y = ground + 10
    P.vy = Math.min(P.vy, 0)
  }
}
