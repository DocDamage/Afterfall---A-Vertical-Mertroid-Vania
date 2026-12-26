import type { Content } from '../content/load.ts'
import type { WeaponId } from '../content/schema.ts'
import { newProfile, startRun, type Begin } from '../meta/profile.ts'
import { spawnFoe } from '../sim/foes.ts'
import { ensureRoom, HY, refresh, sign, type S } from '../sim/kit.ts'
import { detach } from '../sim/player.ts'
import { enterRoom } from '../sim/rooms.ts'
import { round } from '../sim/stats.ts'
import type { Foe, GameState } from '../sim/types.ts'
import { loopOf } from '../world/route.ts'
import { beginHidden, hiddenId } from './bosses.ts'
import { achievements } from './kit/records.ts'
import { challenge, D, shuffle } from './kit/rules.ts'
import { climbs } from './kit/rooms.ts'
import { standAt } from './pocket.ts'
import { isExtra, MODE, newChallenge, newKeep, once, plain, push, say, tally } from './state.ts'
import type { Best, Challenge, Keep, Tally } from './types.ts'

export const ARENA_TICKS = 10800
export const STYLE_GOAL = 1500
const CIRCLES = D.branches.map((b) => b.from)
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

/** Empty when the mode may start, otherwise the reason that the board shows. */
export function modeLock(G: GameState, mode: string): string {
  const k = G.af
  const m = MODE[mode]
  if (!k || !m) return 'This challenge is not part of the present game.'
  const clear = G.profile.clears > 0 || k.p.wins.includes('nadir')
  switch (m.need) {
    case 'start':
      return ''
    case 'clear':
      return clear ? '' : 'Defeat Nadir first.'
    case 'quantum':
      return G.profile.quantum ? '' : 'Opens together with Quantum Depths.'
    case 'plus':
      return k.p.modeClears.includes('plus') ? '' : 'Finish New Game+ first.'
    default:
      return k.p.wins.includes(m.need)
        ? ''
        : `Defeat the guardian of ${m.need[0]!.toUpperCase()}${m.need.slice(1)} first.`
  }
}

export interface Setup {
  mode: string
  id: string
  seed: number
  /** UTC day, decided outside the simulation. */
  day?: string
  marathon?: boolean
  official?: boolean
  weapon?: string
  rate?: number
  assist?: boolean
  noAim?: boolean
}
/** Expansion part of a new descent. */
export interface Launch { route?: string[]; ch?: Challenge; expanded?: boolean; world?: string; visit?: boolean; gravity?: boolean; tuning?: 1 | 2 | 3; giants?: boolean; road?: boolean; spine?: boolean; again?: boolean; seal?: boolean } // prettier-ignore

/** Squad donors of the Randomizer. Identity is the verified default. */
export function donors(seed: number): string[] {
  return seed === 0 ? CIRCLES.slice() : challenge('random', seed, '').rewardOrder.map(String)
}
/** Every donor squad must fit the two gate arrivals of its new trial. */
export function fitsSeed(C: Content, seed: number): boolean {
  const list = donors(seed)
  if (new Set(list).size !== CIRCLES.length) return false
  return CIRCLES.every((c, i) => {
    const own = C.rooms[`${c}.trial`]?.spawns.filter((s) => s.tag === 'required')
    const from = C.rooms[`${list[i]!}.trial`]?.spawns.filter((s) => s.tag === 'required')
    const room = C.rooms[`${c}.trial`]
    if (!own || !from || !room || own.length !== from.length) return false
    return own.every((s, j) => !!C.enemies[from[j]!.kind] && room.platforms.some((p) => p.y === s.y && p.w >= 6 && Math.abs(s.x - p.x) <= p.w / 2 - 1))
  })
} // prettier-ignore
export function pickSeed(C: Content, seed: number): number {
  for (let i = 0; i < 16; i++) if (fitsSeed(C, (seed + i) >>> 0)) return (seed + i) >>> 0
  return 0
}

export function rushRoute(k: Keep, marathon: boolean): string[] {
  const list = challenge('rush', 1, '').bosses.map((w) => `${w}.boss`)
  if (marathon) {
    list.push('refraction.boss', 'tidal.boss', 'echo.boss', 'reaper.boss')
    for (const b of D.bosses) if (k.p.seals.includes(b.id)) list.push(`hidden.${b.id}`)
  }
  return list
}
export const climbRoute = () => [...climbs.flatMap((c) => [`${c.world}.boss`, c.id]), 'bridge']
export const STYLE_ROUTE = ['limbo.trial', 'wrath.trial', 'fraud.trial']

/** Builds the separate state of one attempt. The campaign is only read. `prev` is an earlier state of the same slot. */
export function newAttempt(C: Content, main: GameState, o: Setup, prev?: GameState): GameState | string {
  const why = modeLock(main, o.mode)
  if (why) return why
  const k = main.af!
  let G: GameState
  if (o.mode === 'daily' || o.mode === 'infinite') {
    G = { profile: newProfile(), run: null }
    G.af = newKeep(G.profile)
    if (o.mode === 'infinite') {
      G.profile.quantum = true
      const w = o.weapon && [...G.profile.weapons, ...k.p.unlocked].includes(o.weapon as never) ? o.weapon : 'scythe'
      G.af.p.unlocked = [...new Set(['scythe', w])]
      if (!isExtra(w)) {
        G.profile.weapons = [...new Set(['scythe', w])] as typeof G.profile.weapons
        G.profile.weapon = w as typeof G.profile.weapon
      }
      G.af.primary = w as WeaponId
    }
  } else if (o.mode === 'plus' && prev?.af) {
    G = { profile: copy(prev.profile), run: null, af: copy(prev.af) }
  } else {
    G = { profile: copy(main.profile), run: null, af: copy(k) }
    G.profile.echo = null
    if (o.mode === 'plus') {
      G.profile.tethers = []
      Object.assign(G.af!, { open: [], found: [], garden: [], pend: [], legs: [], hidden: [], letter: k.letter })
      Object.assign(G.af!.p, { letters: [], doors: [], choices: {}, endings: [], cosmetics: copy(k.p.cosmetics) })
    }
  }
  Object.assign(G.af!, { tx: [], queue: [] })
  const ch = newChallenge(o.mode, o.id, o.seed >>> 0)
  ch.day = o.day ?? ''
  ch.official = !!o.official
  ch.marathon = !!o.marathon
  ch.assisted = !!o.assist || (o.rate ?? 100) !== 100
  const c = challenge(o.mode, o.seed >>> 0, C.revision, o.day)
  let route: string[] | undefined
  let mode: Begin['mode'] = 'campaign'
  switch (o.mode) {
    case 'rush':
      route = rushRoute(k, ch.marathon)
      break
    case 'ascent':
      route = climbRoute()
      break
    case 'daily':
      ch.picked = c.seed
      route = c.route.flatMap((w) => [`${w}.lesson`, `${w}.trial`, `${w}.boss`])
      break
    case 'style':
      route = STYLE_ROUTE
      ch.score = [0, 0, 0]
      break
    case 'random':
      ch.picked = pickSeed(C, o.seed >>> 0)
      ch.rules = donors(ch.picked)
      break
    case 'infinite':
      mode = 'quantum'
      ch.endless = true
      break
    case 'hardcore':
      ch.suspends = 1
      break
  }
  const launch: Launch = { ch, ...(route ? { route } : {}), ...(mode === 'quantum' ? { expanded: true } : {}) }
  startRun(C, G, {
    id: o.id, seed: ch.picked, mode, start: 0, af: launch, ...(o.rate ? { rate: o.rate } : {}),
    ...(o.noAim ? { noAim: true } : {}),
  }) // prettier-ignore
  return G
}

// Rules that act during an attempt

export const chal = (S: S) => S.R.af!.ch
export const modeIs = (S: S, ...m: string[]) => m.includes(S.R.af!.ch?.mode ?? '')
/** Modes without traders. */
export const noTrade = (S: S) => modeIs(S, 'rush', 'ascent', 'daily', 'style', 'infinite')

export function finishMode(S: S, over: 'won' | 'lost', why = '') {
  const ch = chal(S)
  if (!ch || ch.over) return
  ch.over = over
  ch.why = why
  if (over === 'won') {
    S.R.over = 'won'
    S.R.check = null
    say(S, `mode.${ch.mode}`)
  }
}

export function modeRoom(S: S, first: boolean) {
  const { R, P } = S
  const ch = chal(S)
  if (!ch) return
  ch.back = JSON.stringify({ hp: R.hp })
  if (ch.mode === 'ascent') {
    if (S.geo.room.id === 'bridge') standAt(S, 0, S.geo.plats.at(-1)!.y)
    if (S.geo.room.role !== 'boss') R.cam = R.pcam = P.y + 4
    R.af!.stat = { x: P.x, y: P.y }
  }
  if (ch.mode === 'style' && first) arenaStart(S)
  if (ch.mode === 'infinite') ch.arena = Math.max(ch.arena, loopOf(R.ord))
}

/** Room changes that a challenge owns. */
export function modeTransit(S: S): boolean {
  const { R, P } = S
  const ch = chal(S)
  if (!ch) return false
  const last = R.route.length - 1
  const b = R.boss
  const down = b?.mode === 'dead' && b.t >= 150
  if (ch.practice === 'boss') {
    if (down && !R.ask) R.ask = 'af.drill'
    return true
  }
  if (ch.practice && R.mode === 'campaign' && R.route.length === 1) {
    // A practice room is one room. Its lower edge leads back to its entry.
    if (P.y < S.geo.bottom + 0.5) {
      const at = S.geo.props.find((p) => p.kind === 'entry' || p.kind === 'start')
      standAt(S, at?.x ?? 0, at?.fy ?? S.geo.plats[0]!.y)
      R.cam = R.pcam = P.y - 3
    }
    return S.geo.room.role !== 'sanctuary'
  }
  if (ch.mode === 'rush') {
    if (down && !R.ask) {
      if (R.ord >= last) finishMode(S, 'won')
      else R.ask = 'af.next'
    }
    return true
  }
  if (ch.mode === 'daily' && down && R.ord >= last) {
    finishMode(S, 'won')
    return true
  }
  if (ch.mode === 'style') {
    if (P.y < S.geo.bottom) standAt(S, 0, S.geo.gate!.y)
    return true
  }
  if (ch.mode === 'ascent') {
    if (S.geo.room.role === 'boss') {
      if (down) enterRoom(S, R.ord + 1, true)
      return true
    }
    const exit = S.geo.props.find((p) => p.kind === 'exit')
    if (exit && Math.hypot(P.x - exit.x, P.y - exit.y) < 1.6 && P.sup !== null) {
      enterRoom(S, R.ord + 1, true)
      return true
    }
    if (P.sup !== null) R.af!.stat = { x: P.x, y: P.y }
    if (P.y < R.cam - 10 || P.y < S.geo.bottom + 0.5) {
      const at = R.af!.stat
      detach(S)
      standAt(S, at.x, at.y - HY, 18)
      R.cam = R.pcam = Math.min(R.cam, P.y + 4)
      P.inv = Math.max(P.inv, 60)
      R.af!.tally.falls++
      say(S, 'climb.fall', P.x, P.y)
      R.hp--
      if (R.hp <= 0) {
        R.hp = 0
        R.over = 'dead'
        finishMode(S, 'lost')
      }
    }
    return true
  }
  return false
}
/** The climb never scrolls back down. */
export function modeCam(S: S): number | undefined {
  if (!modeIs(S, 'ascent') || S.geo.room.role === 'boss') return undefined
  const { R, P } = S
  const to = Math.min(P.y + 1.5, S.geo.top - 5)
  return R.cam + Math.max(0, to - R.cam) * 0.08
}

/** Returns true when the original consequences of a guardian must not follow. */
export function modeFell(S: S, id: string): boolean {
  const { R } = S
  const ch = chal(S)
  if (!ch) return false
  ch.split.push(R.act)
  if (ch.practice) return id === 'nadir'
  if (ch.mode === 'rush') {
    R.hp = Math.min(S.st.maxHp, R.hp + 2)
    R.rooms[R.ord]!.lock = 0
    return true
  }
  if (id === 'nadir') {
    if (ch.mode !== 'expedition') finishMode(S, 'won')
    return false
  }
  return false
}

export function modeWound(S: S, dmg: number): number {
  const ch = chal(S)
  if (ch?.mode === 'plus') dmg += 1
  if (ch?.mode === 'expedition') dmg = Math.ceil(dmg * 0.5)
  return dmg
}

/** Restarts the present room. Defeated enemies and claimed rewards stay claimed. */
export function restartRoom(S: S) {
  const { R, C } = S
  const ord = R.ord
  const s = R.rooms[ord]!
  R.hp = S.st.maxHp
  R.af!.tally.deaths++
  Object.assign(R, { shots: [], posts: [], decoys: [], waves: [], freeze: 0 })
  R.foes = R.foes.filter((f) => f.ord !== ord && !f.summon)
  s.spawn = s.spawn.map((v) => (v === 1 ? 0 : v))
  if (s.lock === 1) s.lock = s.lockT = 0
  s.plat = s.plat.map(() => 0)
  const id = hiddenId(R.boss)
  const phase = R.af!.hb?.phase ?? 0
  if (S.geo.room.role === 'boss' && R.boss?.mode !== 'dead') {
    s.visited = false
    R.boss = null
    if (id) {
      standAt(S, -7, S.geo.plats[0]!.y)
      beginHidden(S, id, R.af!.ch?.practice ? phase : 0)
      s.visited = true
    } else enterRoom(S, ord, true)
  } else {
    const at = S.geo.props.find((p) => p.kind === 'entry' || p.kind === 'start')
    standAt(S, at?.x ?? 0, at?.fy ?? S.geo.plats[0]!.y)
    for (const e of S.geo.spawns)
      if (e.tag !== 'required' && s.spawn[e.i] === 0) {
        s.spawn[e.i] = 1
        spawnFoe(S, { kind: e.kind, x: e.x, sy: e.y, ord, tag: e.tag, seq: e.i })
      }
  }
  S.P.inv = 120
  ensureRoom(C, R, ord)
  refresh(S)
  say(S, 'room.again')
}
/** Turns a death into a restart where the mode promises one. */
export function modeDeath(S: S): boolean {
  const ch = chal(S)
  if (!ch) return false
  if (ch.mode === 'expedition' || ch.practice) {
    restartRoom(S)
    return true
  }
  if (ch.mode === 'style') {
    arenaEnd(S)
    S.R.hp = S.st.maxHp
    return true
  }
  finishMode(S, 'lost')
  return false
}

// Style Trials

const SQUADS = [['imp', 'leech', 'gargoyle'], ['wisp', 'valkyrie', 'acolyte'], ['sentinel', 'duelist', 'imp']] // prettier-ignore
export function arenaStart(S: S) {
  const { R } = S
  const ch = chal(S)!
  const s = S.room
  const gate = S.geo.gate!
  s.lock = 1
  s.lockT = 5000
  s.spawn = s.spawn.map((_, i) => (S.geo.spawns[i]!.tag === 'required' ? 1 : 2))
  R.foes = []
  R.shots = []
  R.hp = S.st.maxHp
  R.soul = 0
  ch.arena = R.ord
  ch.clock = 0
  ch.spare = 60
  Object.assign(R.af!.s, { style: 0, combo: 0, trick: [], charge: 0 })
  standAt(S, 0, gate.y, 30)
  R.cam = R.pcam = S.P.y - 3
}
function arenaEnd(S: S) {
  const { R } = S
  const ch = chal(S)!
  const s = R.af!.s
  ch.score[ch.arena] = Math.max(ch.score[ch.arena] ?? 0, s.style)
  R.foes = []
  R.shots = []
  R.ask = 'af.arena'
  say(S, 'arena.end', S.P.x, S.P.y, s.style)
  if (ch.score.every((v) => v >= STYLE_GOAL)) push(ch.rules, 'goal')
}
export function stepArena(S: S) {
  const { R, P } = S
  const ch = chal(S)
  if (ch?.mode !== 'style' || R.ask) return
  const s = S.room
  s.spawn = s.spawn.map((v, i) => (S.geo.spawns[i]!.tag === 'required' ? 1 : v))
  if (++ch.clock >= ARENA_TICKS) return arenaEnd(S)
  if (R.foes.some((f) => f.ord === R.ord && f.hp > 0)) return
  if (--ch.spare > 0) return
  ch.spare = 60
  const kinds = shuffle(SQUADS[ch.arena] ?? SQUADS[0]!, `squad${ch.seed}:${ch.arena}:${R.stats.kills}`)
  const req = S.geo.spawns.filter((e) => e.tag === 'required')
  for (const i of [0, 1]) {
    const x = Math.abs(P.x - (i ? 8 : -8)) < 3 ? (i ? 11 : -11) : i ? 8 : -8
    spawnFoe(S, { kind: kinds[i]!, x, sy: S.geo.gate!.y, ord: R.ord, tag: 'required', seq: req[i]!.i })
  }
}

// Trial squads and Nightmare

/** Kind of a trial arrival after Randomizer or New Game+ has reordered it. */
export function squad(S: S, kind: string, seq: number): string {
  const ch = chal(S)
  if (!ch) return kind
  const req = S.geo.spawns.filter((e) => e.tag === 'required')
  const i = req.findIndex((e) => e.i === seq)
  if (i < 0) return kind
  if (ch.mode === 'plus') return req[req.length - 1 - i]!.kind
  if (ch.mode === 'random') {
    const [c] = plain(S.geo.room.id).split('.')
    const from = ch.rules[CIRCLES.indexOf(c!)]
    return S.C.rooms[`${from}.trial`]?.spawns.filter((e) => e.tag === 'required')[i]?.kind ?? kind
  }
  return kind
}
export const donorOf = (S: S, w: string) => (modeIs(S, 'random') ? (chal(S)!.rules[CIRCLES.indexOf(w)] ?? w) : w)

export function modeSpawn(S: S, f: Foe) {
  if (!modeIs(S, 'plus')) return
  f.max = f.hp = Math.ceil(f.hp * 1.25)
  // The first arrival of each trial wears armor that takes one extra break.
  const req = S.geo.spawns.filter((e) => e.tag === 'required')
  if (f.tag === 'required' && req[0]?.i === f.seq) S.R.af!.feint[`armor:${f.id}`] = 1
}
/** Armor absorbs one confirmed hit. */
export const armored = (S: S, f: Foe) => S.R.af!.feint[`armor:${f.id}`] === 1

const LIGHT = new Set(['gargoyle', 'leech', 'imp', 'duelist'])
/** Extra guardian pressure and foe feints. Runs right after the ordinary step. */
export function nightmare(S: S) {
  if (!modeIs(S, 'nightmare')) return
  const { R } = S
  const m = R.af!.feint
  const b = R.boss
  if (b && !hiddenId(b)) {
    const key = `boss:${b.phase}`
    if (b.mode === 'recover' && b.t === 0) {
      m[key] = (m[key] ?? 0) + 1
      if (m[key] % 3 === 0) {
        // The second attack keeps its full warning. Only the rest before it is short.
        b.n = Math.min(b.n, 60)
        say(S, 'nightmare.pair', b.x, b.y, 60)
      }
    }
  }
  for (const f of R.foes) {
    if (f.mode !== 'act' || f.t !== 0 || f.ord !== R.ord) continue
    const def = S.C.enemies[f.kind]!
    if (LIGHT.has(f.kind)) {
      const n = (m[f.id] = (m[f.id] ?? 0) + 1)
      if (n % 4 !== 3) continue
      // The swing retracts for 24 ticks, then the full warning is shown again.
      f.mode = 'stagger'
      f.t = 24
      f.seen = 60
      say(S, 'feint', f.x, f.y)
    } else if (def.attack === 'dive' && m[`bank:${f.id}`] !== 1) {
      m[`bank:${f.id}`] = 1
      f.mode = 'tell'
      f.t = Math.max(0, round(def.tell * S.st.q.tell) - 12)
      f.vx = -sign(f.lx - f.x) * 5
    } else if (def.attack === 'dive') m[`bank:${f.id}`] = 0
  }
}

// Results

export function better(a: Best | undefined, b: Best, mode: string): boolean {
  if (!a || a.clears + a.score === 0) return true
  if (mode === 'infinite') return b.score > a.score || (b.score === a.score && b.ticks < a.ticks)
  if (mode === 'daily') return b.score > a.score || (b.score === a.score && (b.ticks < a.ticks || (b.ticks === a.ticks && b.hits < a.hits)))
  if (mode === 'style') return b.score > a.score
  return b.ticks < a.ticks || (b.ticks === a.ticks && b.hits < a.hits)
} // prettier-ignore
export function mergeTally(into: Tally, t: Tally) {
  for (const k of ['runs', 'ticks', 'deaths', 'falls', 'parries', 'dodges', 'given', 'taken', 'kills', 'rescues'] as const) into[k] += t[k]
  for (const k of ['combo', 'style', 'loop'] as const) into[k] = Math.max(into[k], t[k])
  for (const [w, n] of Object.entries(t.by)) into.by[w] = (into.by[w] ?? 0) + n
} // prettier-ignore

/** Carries only what a mode may give back. Running it twice changes nothing. */
export function reportBack(main: GameState, side: GameState): boolean {
  const R = side.run
  const ch = R?.af?.ch
  const k = main.af
  if (!R || !ch || !k || ch.practice || !once(k, `mode/${R.id}`)) return false
  const a = R.af!
  const won = ch.over === 'won' || (ch.mode === 'style' && ch.score.every((v) => v >= STYLE_GOAL))
  const deep = ch.mode === 'infinite' && R.loops >= 5
  const m = MODE[ch.mode]!
  // Only the first attempt of a day is official. Later ones are practice.
  const counts = ch.mode !== 'daily' || ch.official
  if ((won || deep) && counts) {
    push(main.profile.titles, m.title)
    push(k.p.modeClears, ch.mode)
  }
  const key = ch.mode === 'rush' && ch.marathon ? 'rush.marathon' : ch.mode
  const slot = ch.assisted || a.rules.assisted ? `${key}.assisted` : key
  const score = ch.mode === 'infinite' ? side.profile.bestFloor : ch.mode === 'daily' ? ch.split.length : ch.mode === 'style' ? ch.score.reduce((x, y) => x + y, 0) : won ? 1 : 0
  const now: Best = { runs: 1, clears: (won || deep) && counts ? 1 : 0, ticks: R.act, hits: ch.hits, score, assisted: slot !== key }
  const old = k.best[slot]
  const ranks = counts && (won || ['infinite', 'daily', 'style'].includes(ch.mode))
  k.best[slot] = {
    ...(ranks && better(old, now, ch.mode) ? now : (old ?? { ...now, score: 0, ticks: 0, hits: 0 })), runs: (old?.runs ?? 0) + 1,
    clears: (old?.clears ?? 0) + now.clears,
  }
  if (ch.mode === 'style') ch.score.forEach((v, i) => {
    const o = k.best[`style.${i}`]
    if (v > (o?.score ?? 0)) k.best[`style.${i}`] = { runs: 1, clears: v >= STYLE_GOAL ? 1 : 0, ticks: ARENA_TICKS, hits: 0, score: v, assisted: false }
  })
  const d = ch.mode === 'daily' ? k.daily.find((x) => x.day === ch.day && x.official && ch.official) : undefined
  if (d && !d.done) Object.assign(d, { bosses: ch.split.length, ticks: R.act, hits: ch.hits, done: true, assisted: now.assisted })
  mergeTally((k.stats[ch.mode] ??= tally()), a.tally)
  const p = side.af!.p
  for (const id of p.seen) push(k.p.seen, id)
  if (ch.mode === 'expedition') commitStory(main, side)
  for (const id of achievements(k.p)) push(k.queue, id)
  return true
} // prettier-ignore

/** Story and rescue progress of an Expedition. Existing answers of the campaign always win. */
export function commitStory(main: GameState, side: GameState) {
  const k = main.af!
  const s = side.af!
  for (const id of s.p.letters) {
    if (!push(k.p.letters, id)) continue
    k.p.choices[id] = s.p.choices[id] ?? 0
    push(k.p.doors, id)
    push(k.pend, id)
  }
  for (const key of ['unlocked', 'forms', 'wins', 'seen'] as const) for (const v of s.p[key]) push(k.p[key], v)
  for (const key of ['open', 'found', 'notes'] as const) for (const v of s[key]) push(k[key], v)
  if (s.letter === 1) k.letter = 1
}

/** Registers the day before the first controllable tick. Only the first attempt of a UTC day is official. */
export function claimDaily(k: Keep, day: string, seed: number): boolean {
  if (k.daily.some((d) => d.day === day)) return false
  k.daily.push({ day, seed, bosses: 0, ticks: 0, hits: 0, official: true, assisted: false, done: false })
  k.days++
  if (k.daily.length > 90) k.daily.splice(0, k.daily.length - 90)
  k.p.daily = day
  return true
}

/** Compact text for sharing: mode, revision and unsigned seed. It is parsed as data only. */
export const shareCode = (mode: string, rev: string, seed: number) =>
  `AF1-${mode}-${rev.slice(0, 8)}-${(seed >>> 0).toString(36)}`
export function readCode(text: string): { mode: string; rev: string; seed: number } | null {
  const m = /^AF1-([a-z]{4,10})-([0-9a-z]{8})-([0-9a-z]{1,7})$/.exec(text.trim())
  if (!m || !MODE[m[1]!]) return null
  const seed = Number.parseInt(m[3]!, 36)
  return Number.isSafeInteger(seed) && seed <= 0xffffffff ? { mode: m[1]!, rev: m[2]!, seed } : null
} // prettier-ignore

// Practice clones

export interface Drill { kind: 'training' | 'boss' | 'room' | 'world' | 'story'; id: string; phase?: number; run: string; seed?: number; arms?: [first: string, second: string] } // prettier-ignore
/** A detached copy for training, rematches and portals. The original is never written. */
export function newDrill(C: Content, main: GameState, o: Drill): GameState {
  const G: GameState = { profile: copy(main.profile), run: null, af: copy(main.af!) }
  G.profile.echo = null
  if (o.arms) [G.af!.primary, G.af!.reserve] = o.arms as [Keep['primary'], Keep['reserve']]
  const ch = newChallenge('practice', o.run, o.seed ?? 1)
  ch.practice = o.kind === 'boss' ? 'boss' : o.kind === 'training' ? 'training' : 'portal'
  const quantum = o.kind === 'world'
  const route = o.kind === 'training' ? ['training'] : quantum ? undefined : [o.id]
  startRun(C, G, {
    id: o.run, seed: o.seed ?? 1, mode: quantum ? 'quantum' : 'campaign', start: 0,
    af: { ch, ...(route ? { route } : {}), ...(quantum ? { expanded: true, world: o.id } : {}) },
  }) // prettier-ignore
  const R = G.run!
  R.soul = 100
  if (o.kind === 'boss' && o.phase) {
    const b = R.boss!
    const h = R.af!.hb
    const cut = h ? [1, 0.65, 0.3][o.phase]! : (C.bosses[b.id]!.thresholds[o.phase - 1] ?? 1)
    b.hp = Math.ceil(b.max * cut)
    b.phase = o.phase
    if (h) h.phase = o.phase
    if (b.id === 'nadir') b.half = b.halfTo = 10.5
  }
  return G
}
export { mergeTally as addTally }
