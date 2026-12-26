import { type Drill, finishMode, newDrill, type Setup } from '../afterfall/modes.ts'
import { hash } from '../afterfall/kit/rules.ts'
import { armory, isExtra, newChallenge, newKeep, once, plain, push, tally } from '../afterfall/state.ts'
import { addTally } from '../afterfall/modes.ts'
import type { Best } from '../afterfall/types.ts'
import type { Content } from '../content/load.ts'
import type { WeaponId } from '../content/schema.ts'
import { newProfile, startRun } from '../meta/profile.ts'
import { spawnFoe } from '../sim/foes.ts'
import { HY, type S } from '../sim/kit.ts'
import { enterRoom } from '../sim/rooms.ts'
import type { GameState, Profile } from '../sim/types.ts'
import { bosses } from './kit/content.mjs'
import { MODES } from './list.ts'
import { trial } from './places.ts'
import { FLIGHT, LETTERS, stageOf } from './rooms.ts'
import { bump, CHAPTERS, FAMILY, isRelic, kindOf, newVault, on, tell } from './state.ts'
import type { Vault } from './types.ts'

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T
const CARD = Object.fromEntries(MODES.map((m) => [m.id, m]))
export const WAVE_GOAL = 15
const ORIGINAL = ['scythe', 'fangs', 'cleaver', 'whip']

/** Empty when a challenge may start, otherwise the reason. */
export function lockOf(G: GameState, mode: string): string {
  const need = CARD[mode]?.need
  const k = G.af
  if (!need || !k) return 'This challenge is not part of the present game.'
  if (need === 'limbo') return k.p.wins.includes('limbo') ? '' : 'Defeat the guardian of Limbo first.'
  if (need === 'letters') return (k.ub?.clears ?? 0) > 0 ? '' : 'Deliver all 88 letters first.'
  return ''
}
/** Guardians that Flawless offers: everyone who fell once, under any rules. */
export function beaten(G: GameState): number[] {
  const p = G.profile
  const k = G.af
  return bosses.flatMap((b, i) => {
    const id = b.id.replace('boss_', '')
    return p.bossClears.includes(b.id) || k?.p.wins.includes(b.id) || k?.p.seals.includes(id) || (k?.ub?.falls[i] ?? 0) > 0 ? [i] : []
  })
} // prettier-ignore
export const arenaOf = (i: number) => {
  const id = bosses[i]!.id
  return id.startsWith('boss_') ? `hidden.${id.slice(5)}` : `${id}.boss`
}
/** Weapons that a save can bring along, relics last. */
export const arsenal = (G: GameState): string[] => [...armory(G), ...(G.af?.ub?.keys ?? []).map((i) => FAMILY[i]!)]

export interface Order extends Setup { boss?: number; again?: boolean } // prettier-ignore
/** Builds the separate state of one attempt. The campaign is only read. */
export function newUnbound(C: Content, main: GameState, o: Order): GameState | string {
  const why = o.mode === 'post' ? '' : lockOf(main, o.mode)
  if (why) return why
  const G: GameState = { profile: copy(main.profile), run: null, af: copy(main.af!) }
  const k = (G.af!.ub ??= newVault())
  k.on = true
  G.profile.echo = null
  Object.assign(G.af!, { tx: [], queue: [] })
  const ch = newChallenge(o.mode, o.id, o.seed >>> 0)
  ch.day = o.day ?? ''
  ch.assisted = !!o.assist || (o.rate ?? 100) !== 100
  let route: string[]
  switch (o.mode) {
    case 'letters':
    case 'eclipse': {
      ch.start = o.mode === 'letters' && !o.again ? k.stage : 0
      if (o.mode === 'eclipse') k.stage = 0
      route = LETTERS.slice(ch.start)
      break
    }
    case 'flawless': {
      const list = beaten(main)
      const i = o.boss !== undefined && list.includes(o.boss) ? o.boss : list[0]
      if (i === undefined) return 'Beat a guardian first.'
      ch.rules = [String(i)]
      route = [arenaOf(i)]
      break
    }
    case 'flight':
      k.moves = Array.from({ length: 16 }, (_, i) => i)
      route = ['ub.flight']
      break
    case 'forge': {
      const w = o.weapon && arsenal(main).includes(o.weapon) ? o.weapon : G.profile.weapon
      choose(G, w, '')
      ch.rules = [w]
      route = ['ub.arena']
      break
    }
    default:
      route = ['ub.arena']
  }
  ch.score = [0]
  startRun(C, G, {
    id: o.id, seed: ch.picked, mode: 'campaign', start: 0, af: { ch, route }, ...(o.rate ? { rate: o.rate } : {}), ...(o.noAim ? { noAim: true } : {}),
  }) // prettier-ignore
  if (o.mode === 'flight') G.run!.af!.ub!.st = 100
  return G
}
/** Puts two weapons into the hands of a state. A relic lives in the vault, every other weapon in the older slots. */
export function choose(G: GameState, first: string, second: string) {
  const k = G.af!
  const u = (k.ub ??= newVault(false))
  u.first = isRelic(first) ? first : ''
  u.second = isRelic(second) ? second : ''
  if (!u.first) {
    k.primary = first as WeaponId
    if (!isExtra(first)) G.profile.weapon = first as Profile['weapon']
  }
  if (!u.second) k.reserve = second as WeaponId | ''
  // A relic can replace the primary at the same time that the former
  // primary moves to reserve. Do not serialize that weapon in both slots.
  if (k.reserve && k.reserve === k.primary) {
    if (u.first) k.primary = ''
    else k.reserve = ''
  }
}
/** Two weapons, one letter and six hearts, the same for everybody on one day. Nothing is carried in or out. */
export function letterOfTheDay(C: Content, o: Setup): GameState {
  const n = hash(`post:${o.day}`)
  const p = newProfile()
  const G: GameState = { profile: p, run: null, af: newKeep(p) }
  const base = FAMILY.slice(0, 12)
  const a = n % 12
  const b = (a + 1 + ((n >>> 5) % 11)) % 12
  p.weapons = [...new Set(['scythe', base[a]!, base[b]!])].filter((w) => ORIGINAL.includes(w)) as Profile['weapons']
  G.af!.p.unlocked = [...new Set(['scythe', base[a]!, base[b]!])]
  G.af!.ub = newVault()
  G.af!.ub.moves = [0, 1, 8, 12]
  choose(G, base[a]!, base[b]!)
  const ch = newChallenge('post', o.id, n >>> 0)
  ch.day = o.day ?? ''
  ch.assisted = !!o.assist || (o.rate ?? 100) !== 100
  ch.score = [0]
  let stage = (n >>> 9) % 88
  while (stageOf(LETTERS[stage]!) < 0) stage = (stage + 1) % 88
  ch.start = stage
  startRun(C, G, { id: o.id, seed: ch.picked, mode: 'campaign', start: 0, af: { ch, route: [LETTERS[stage]!] }, ...(o.rate ? { rate: o.rate } : {}) }) // prettier-ignore
  return G
}
export interface Lesson extends Drill { /** Species that stands in the ring. */ foe?: number } // prettier-ignore
/** A practice copy. It lends relics as well, and any creature can be called into the ring. */
export function practiceDrill(C: Content, main: GameState, o: Lesson): GameState {
  if (o.kind === 'story') return storyDrill(C, main, Number(o.id), o.run)
  const { arms, foe, ...rest } = o
  if (!main.af?.ub?.on) return newDrill(C, main, { ...rest, ...(arms ? { arms } : {}) })
  const from: GameState = { profile: main.profile, run: null, af: copy(main.af) }
  if (arms) {
    from.profile = copy(main.profile)
    choose(from, ...arms)
  }
  const G = newDrill(C, from, rest)
  if (foe !== undefined && G.run!.af!.ub) {
    G.run!.af!.ub.trial = trial(`call:${foe}`)
    G.run!.af!.ch!.endless = true
    G.run!.foes = []
  }
  return G
}
/** Reads one finished chapter again. Its rooms are empty and its lines are complete. */
export function storyDrill(C: Content, main: GameState, c: number, run: string): GameState {
  const G: GameState = { profile: copy(main.profile), run: null, af: copy(main.af!) }
  G.profile.echo = null
  G.af!.ub ??= newVault()
  G.af!.ub.on = true
  const ch = newChallenge('practice', run, 1)
  ch.practice = 'story'
  const route = LETTERS.slice(c * 8, c * 8 + 8).filter((id) => stageOf(id) >= 0)
  startRun(C, G, { id: run, seed: 1, mode: 'campaign', start: 0, af: { ch, route } })
  return G
}

// Rules that act during an attempt

const modeOf = (S: S) => S.R.af!.ch?.mode ?? ''
export const isOwnMode = (S: S) => modeOf(S) in CARD || modeOf(S) === 'post'
const letters = (S: S) => ['letters', 'eclipse'].includes(modeOf(S))
/** Number of the present letter, guardians included, or −1. */
export const stageAt = (S: S) =>
  letters(S) ? S.R.af!.ch!.start + S.R.ord : modeOf(S) === 'post' ? S.R.af!.ch!.start : -1

export function ownTransit(S: S): boolean {
  const { R } = S
  const m = modeOf(S)
  const b = R.boss
  const down = b?.mode === 'dead' && b.t >= 150
  if (R.af!.ch?.practice === 'story') {
    if (S.P.y < S.geo.bottom + 0.4 && R.ord >= R.route.length - 1) {
      enterRoom(S, 0, true)
      return true
    }
    return false
  }
  if (letters(S)) {
    if (S.geo.room.role !== 'boss') return false
    if (!down) return true
    if (R.ord >= R.route.length - 1) {
      const { k } = on(S)!
      k.clears++
      k.stage = 0
      if (!k.keys.includes(22)) {
        k.keys.push(22)
        tell(S, 'new:relic:22')
      }
      finishMode(S, 'won')
    } else enterRoom(S, R.ord + 1, true)
    return true
  }
  if (m === 'flawless') {
    if (down) finishMode(S, 'won')
    return true
  }
  if (m === 'post' && S.room.lock === 2) {
    finishMode(S, 'won')
    return true
  }
  return m in CARD || m === 'post'
}
/** Returns true when the ordinary consequences of a guardian must not follow. */
export function ownFell(S: S): boolean {
  const { R } = S
  R.af!.ch!.split.push(R.act)
  R.hp = Math.min(S.st.maxHp, R.hp + 3)
  R.rooms[R.ord]!.lock = 0
  return true
}
export function ownEntered(S: S, first: boolean) {
  const { R } = S
  const { k, a } = on(S)!
  if (R.af!.ch?.practice === 'story') {
    S.room.lock = 2
    S.room.spawn = S.room.spawn.map(() => 2)
    R.foes = []
    return
  }
  if (!letters(S)) {
    if (modeOf(S) in CARD && !a.trial) a.trial = { id: modeOf(S), n: 0, t: 0, clock: 0, score: 0, hits: 0, state: 'wait', gates: 0, best: 0 }
    return
  }
  const stage = stageAt(S)
  k.stage = stage
  tell(S, `letter:${stage}`, 0, S.geo.top, first ? 1 : 0)
} // prettier-ignore

const LINE = [5, 10, 1, -11, 8, -2, 12]
function wave(S: S, ids: number[]) {
  const floor = S.geo.plats[0]!.y
  const high = S.geo.plats.at(-1)!
  ids.forEach((id, i) => {
    let x = LINE[i % 7]!
    const up = i === 2 && id < 78
    if (!up && Math.abs(x - S.P.x) < 3) x = x > 0 ? x - 7 : x + 7
    const f = spawnFoe(S, { kind: kindOf(id), x: up ? (high.x0 + high.x1) / 2 : x, sy: up ? high.y : floor, ord: S.R.ord, tag: 'wave', seq: 60 + i })
    f.mode = 'move'
  })
} // prettier-ignore
/** Runs waves, gates and the hunters of the letters. */
export function stepModes(S: S) {
  const { R, P } = S
  const { k, a } = on(S)!
  const ch = R.af!.ch
  if (!ch || R.over) return
  const m = ch.mode
  if (letters(S)) {
    const stage = stageAt(S)
    const n = stage % 8
    const c = Math.floor(stage / 8)
    if (S.room.lock !== 1 || S.geo.room.role !== 'combat' || S.room.lockT !== 170) return
    if (n === 3 && c < 9 && !k.hunt && m === 'letters') k.hunt = { id: 96 + c, hp: 0, rooms: 0 }
    const id = m === 'eclipse' && n !== 2 && n !== 6 ? 96 + (c % 9) : (k.hunt?.id ?? -1)
    if (id < 0 || R.foes.some((f) => f.kind === kindOf(id))) return
    const f = spawnFoe(S, { kind: kindOf(id), x: P.x > 0 ? -11 : 11, sy: S.geo.plats[0]!.y, ord: R.ord, tag: m === 'eclipse' ? 'half' : 'hunter', seq: 71 }) // prettier-ignore
    f.mode = 'move'
    if (k.hunt?.hp && m === 'letters') f.hp = Math.min(f.max, k.hunt.hp)
    tell(S, `hunter:${f.kind}`, f.x, f.y)
    return
  }
  const t = a.trial
  if (!t || t.id !== m) return
  t.t++
  if (m === 'flight') {
    const [x, up] = FLIGHT[t.gates]!
    if (t.state === 'wait' && (Math.abs(P.vx) > 0.5 || P.sup === null) && t.t > 60) t.state = 'on'
    if (t.state === 'on') t.clock++
    if (Math.hypot(P.x - x, P.y - S.geo.plats[0]!.y - up) > 1.7) return
    t.gates++
    tell(S, `gate:${t.gates}`, x, S.geo.plats[0]!.y + up, t.gates)
    if (t.gates < FLIGHT.length) return
    ch.score[0] = t.clock
    t.state = 'done'
    t.gates = 0
    finishMode(S, 'won')
    return
  }
  if (m !== 'survival' && m !== 'forge') return
  if (m === 'forge' && t.state === 'on') {
    // Every technique counts once per wave, so the same cut twice is worth nothing.
    const at = P.atk
    if (at && at.hits.some((h) => h !== 'toll' && h !== 'brass')) {
      const key = `${t.n}:${at.key}`
      if (push(ch.rules, key)) ch.score[0]!++
    }
  }
  if (R.foes.some((f) => f.ord === R.ord && f.hp > 0)) return
  if (t.state === 'on') {
    t.state = 'wait'
    t.t = 0
    t.n++
    R.hp = Math.min(S.st.maxHp, R.hp + 2)
    if (m === 'survival') ch.score[0] = t.n
    tell(S, `wave.over:${t.n}`, P.x, P.y, t.n)
    if (m === 'survival' && t.n === WAVE_GOAL) push(ch.rules, 'goal')
    if (m === 'forge' && t.n >= 5) finishMode(S, 'won')
    return
  }
  if (t.t < 110) return
  t.state = 'on'
  t.hits = 0
  const n = m === 'forge' ? 3 : Math.min(7, 2 + Math.floor(t.n / 3))
  const ids = Array.from({ length: n }, (_, i) => hash(`${ch.seed}:${t.n}:${i}`) % 78)
  if (m === 'survival' && t.n % 5 === 4) ids.splice(0, ids.length - 1, 78 + (hash(`${ch.seed}:${t.n}`) % 18))
  wave(S, ids)
  tell(S, `wave:${t.n + 1}`, 0, S.geo.plats[0]!.y + 4, t.n + 1)
}

// Results

/** Everything that a vault gathers. Lists grow, counters never fall and choices stay with the campaign. */
export function absorb(k: Vault, o: Vault, lent = false) {
  for (const f of ['keys', 'power', 'decoded', 'walls', 'found', 'solved', 'routes', 'met', 'loot'] as const) for (const v of o[f]) if (!k[f].includes(v)) k[f].push(v)
  if (!lent) for (const v of o.moves) if (!k.moves.includes(v)) k.moves.push(v)
  for (const p of o.pairs) if (!k.pairs.includes(p)) k.pairs.push(p)
  for (const f of ['hits', 'slain', 'falls'] as const) for (const [id, n] of Object.entries(o[f])) k[f][id] = Math.max(k[f][id] ?? 0, n)
  for (const f of ['used', 'parts'] as const) for (const [id, n] of Object.entries(o[f])) k[f][id] = (k[f][id] ?? 0) | n
  k.master = k.master.map((n, i) => Math.max(n, o.master[i] ?? 0))
  k.kills = Math.max(k.kills, o.kills)
  if (k.cast < 0) k.cast = o.cast
} // prettier-ignore

/** Carries back what an attempt may give. Running it twice changes nothing. */
export function reportUnbound(main: GameState, side: GameState): boolean {
  const R = side.run
  const ch = R?.af?.ch
  const k = main.af
  if (!R || !ch || !k || ch.practice || !once(k, `mode/${R.id}`)) return false
  const u = (k.ub ??= newVault(false))
  const o = side.af!.ub!
  const m = ch.mode
  const won = ch.over === 'won' || (m === 'survival' && ch.rules.includes('goal'))
  const slow = ch.assisted || R.af!.rules.assisted
  if (m === 'post') {
    const id = `post.${ch.day}`
    if (won) keep(u, id, R.act, ch.hits, 1)
    for (const old of Object.keys(u.records).filter((x) => x.startsWith('post.')).sort().slice(0, -30)) delete u.records[old] // prettier-ignore
    return true
  }
  absorb(u, o, m === 'flight')
  if (m === 'letters') Object.assign(u, { stage: o.stage, clears: Math.max(u.clears, o.clears), hunt: o.hunt })
  if (m === 'flawless' && won) bump(u.falls, ch.rules[0]!)
  if (won) {
    push(main.profile.titles, CARD[m]!.title)
    push(k.p.modeClears, m)
  }
  const slot = (m === 'forge' || m === 'flawless' ? `${m}.${ch.rules[0]}` : m) + (slow ? '.assisted' : '')
  const score =
    m === 'survival' || m === 'forge'
      ? ch.score[0]!
      : m === 'letters' || m === 'eclipse'
        ? ch.start + R.ord
        : won
          ? 1
          : 0
  const ticks = m === 'flight' ? ch.score[0]! : R.act
  const now: Best = { runs: 1, clears: won ? 1 : 0, ticks, hits: ch.hits, score, assisted: slow }
  const old = k.best[slot]
  const better = !old || old.clears + old.score === 0 || (m === 'survival' || m === 'forge' ? score > old.score || (score === old.score && ticks < old.ticks) : won && (!old.clears || ticks < old.ticks)) // prettier-ignore
  k.best[slot] = { ...((won || score > 0) && better ? now : (old ?? { ...now, ticks: 0, score: 0, hits: 0 })), runs: (old?.runs ?? 0) + 1, clears: (old?.clears ?? 0) + now.clears } // prettier-ignore
  addTally((k.stats[m] ??= tally()), R.af!.tally)
  return true
}
function keep(k: Vault, id: string, ticks: number, hits: number, score: number) {
  const o = k.records[id]
  const n = (o?.n ?? 0) + 1
  k.records[id] = !o || ticks < o.ticks ? { ticks, hits, score, n } : { ...o, n }
}
export { CHAPTERS, HY, plain }
