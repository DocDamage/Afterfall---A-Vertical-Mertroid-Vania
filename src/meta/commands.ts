import type { Content } from '../content/load.ts'
import { setFirst, type AfCommand } from '../afterfall/commands.ts'
import type { BaseWeapon } from '../content/schema.ts'
import { idle } from '../input/frame.ts'
import { context, credit, emit, geoFor, HY, refresh, type S } from '../sim/kit.ts'
import { enterRoom, isDraft, leaveRest } from '../sim/rooms.ts'
import { depthOf, recordEcho, unlockRelic } from '../sim/shade.ts'
import { capacity, derive, price } from '../sim/stats.ts'
import type { Draft, GameEvent, GameState, RelicRef, Run } from '../sim/types.ts'
import { floorLabel, floorOf, REAPER_ORD, resolveCampaign } from '../world/route.ts'
import { ordWorld, startRun, tetherOrd, type Begin } from './profile.ts'

export type Command =
  | ({ type: 'begin'; abandon?: boolean } & Begin)
  | { type: 'close' }
  | { type: 'ring' }
  | { type: 'rank'; i: number; owned: number }
  | { type: 'weapon'; id: BaseWeapon }
  | { type: 'blessing'; i: number }
  | { type: 'relics'; equip: RelicRef[] }
  | { type: 'offer' }
  | { type: 'exit' }
  | { type: 'reaper' }
  | { type: 'draft'; i: number }
  | { type: 'boon'; i: number; equip: RelicRef[] }
  | { type: 'settle' }
  | { type: 'phase'; restart?: boolean }
  | { type: 'retire' }
  | { type: 'descend'; expanded?: boolean }
  | { type: 'finish' }
  | { type: 'hint'; id: string }
  | { type: 'assist'; rate: number; assist: boolean; noAim: boolean }
  | { type: 'net'; ord: number }
  | { type: 'rescan' }
  | AfCommand

export interface Summary {
  runId: string
  how: 'dead' | 'retired' | 'won'
  mode: Run['mode']
  seed: number
  depth: number
  place: string
  ticks: number
  kills: number
  peak: number
  secured: number
  lost: number
  recovery: string
  retry: { mode: Run['mode']; start: number }
}
export type Result = { ok: true; receipt: string; events: GameEvent[]; summary?: Summary } | { ok: false; why: string }

const no = (why: string): Result => ({ ok: false, why })
const EPS = 1e-9

export function bankable(C: Content, G: GameState): number {
  return Math.floor(derive(C, G).bank * G.run!.pouch + EPS)
}
export const equipCost = (C: Content, eq: RelicRef[]) =>
  eq.reduce((n, e) => n + (C.catalog.relics.find((r) => r.id === e.id)?.cost ?? 99), 0)

/** Explains why a relic set is illegal, or returns an empty string. */
export function checkEquip(C: Content, G: GameState, eq: RelicRef[], own: Draft | null = null): string {
  const p = G.profile
  if (new Set(eq.map((e) => e.id)).size !== eq.length) return 'Each relic can be equipped once.'
  for (const e of eq) {
    const boon = own && own.id === e.id
    if (!p.relics.includes(e.id)) return 'That relic has not been found.'
    if (e.taint && !p.tainted && !(boon && own.taint)) return 'Reversed relics unlock at an altar.'
    if (G.run?.gift?.kind === 'relic' && G.run.gift.id === e.id) return 'The draft already lends that relic.'
  }
  const cap = capacity(p.bossClears)
  const cost = equipCost(C, eq)
  return cost > cap ? `Needs ${cost} points, ${cap} available.` : ''
}

const askProp = (S: S) => {
  const [o, i] = S.R.askAt.split(':').map(Number)
  if (o !== S.R.ord) return null
  return S.geo.props.find((p) => p.i === i) ?? null
}

/** Applies one validated command. A refusal never changes state. */
export function applyCommand(G: GameState, cmd: Command, C: Content): Result {
  const R = G.run
  if (!R?.af?.ab?.sin?.road?.spine) return apply(G, cmd, C)
  if (['retire', 'settle', 'descend'].includes(cmd.type) && R.over !== 'won')
    return no('This campaign returns to its save room.')
  const checkpoint = R.check
  const result = apply(G, cmd, C)
  if (G.run === R) R.check = checkpoint
  return result
}
function apply(G: GameState, cmd: Command, C: Content): Result {
  const p = G.profile
  if (cmd.type === 'af') return C.x ? C.x.command(G, cmd, C) : no('The expansion is switched off.')
  const stop = C.x?.refuse(G, cmd.type)
  if (stop) return no(stop)
  if (cmd.type === 'begin') {
    if (G.run && !cmd.abandon) return no('A descent is already in progress.')
    if (cmd.mode === 'quantum' && !p.quantum) return no('Quantum opens after the last bell.')
    if (cmd.mode === 'campaign') {
      const w = ordWorld(cmd.start)
      if (tetherOrd(w) !== cmd.start || (cmd.start !== 0 && !p.tethers.includes(w)))
        return no('That bell has not been rung.')
    } else if (cmd.start !== 0 && !(p.echo?.mode === 'quantum' && p.echo.ord === cmd.start && p.echo.seed === cmd.seed))
      return no('No Echo is pinned to that floor.')
    const events = startRun(C, G, cmd)
    return { ok: true, receipt: `${cmd.id}/begin`, events }
  }
  const R = G.run
  if (cmd.type === 'hint') {
    if (!p.hints.includes(cmd.id)) p.hints.push(cmd.id)
    return { ok: true, receipt: `hint/${cmd.id}`, events: [] }
  }
  if (cmd.type === 'relics' && !R) {
    const why = checkEquip(C, G, cmd.equip)
    if (why) return no(why)
    p.equip = cmd.equip.map((e) => ({ ...e }))
    return { ok: true, receipt: 'equip', events: [] }
  }
  if (cmd.type === 'weapon' && !R) {
    if (!p.weapons.includes(cmd.id)) return no('Forge this weapon at a Sanctuary first.')
    p.weapon = cmd.id
    return { ok: true, receipt: 'equip', events: [] }
  }
  if (!R) return no('No descent is in progress.')
  if (cmd.type === 'rescan') {
    // The content passed in is the new selection. Rooms that already exist are never swapped or removed.
    // A lantern of the long road keeps a checkpoint as well. No fight waits behind it.
    const g = R.af?.ab?.sin
    const lantern = !!g?.road && !g.titan && (!R.boss || R.boss.mode === 'dead')
    if (R.over || (R.check && !lantern)) return no('Finish this guardian first.')
    const held = Object.keys(R.rooms).map(Number)
    if (held.some((o) => !C.rooms[R.rooms[o]!.tid]))
      return no('This part of the shaft belongs to that pack. Go deeper first.')
    if (R.mode === 'campaign') {
      const last = Math.max(R.ord, ...held.filter((o) => o < REAPER_ORD))
      const next = resolveCampaign(C, R.seed)
      R.route = R.route.map((id, o) => (o > last ? next[o]! : C.rooms[id] ? id : C.campaign[o]!))
    }
    R.rev = C.revision
    // The kept moment still knows the old rooms, so the next tick keeps a new one.
    if (R.check) R.check = 'due'
    return { ok: true, receipt: `${R.id}/${R.tick}/rescan`, events: [] }
  }
  const S = context(C, G, idle(R.tick))
  const done = (r: string, extra: { summary?: Summary } = {}): Result => ({
    ok: true, receipt: `${R.id}/${R.tick}/${r}`, events: S.ev, ...extra,
  }) // prettier-ignore
  const rest = S.geo.room.role === 'sanctuary'
  switch (cmd.type) {
    case 'close':
      if (R.ask === 'draft' || R.ask === 'reaper') return no('Choose one card first.')
      R.ask = ''
      return done('close')
    case 'assist':
      R.rate = cmd.rate
      R.assist = cmd.assist
      R.noAim = cmd.noAim
      return done('assist')
    case 'net':
      R.net = cmd.ord
      return done('net')
    case 'ring': {
      const q = askProp(S)
      if (R.ask !== 'bell' || !q || q.kind !== 'bell') return no('No bell is in reach.')
      const key = `${R.mode}:${R.ord}:${q.i}`
      if (R.banked.includes(key)) return no('This bell has already been rung.')
      const n = bankable(C, G)
      const st = S.st
      R.pouch -= n
      p.secured += n
      R.stats.banked += n
      R.banked.push(key)
      if (R.banked.length > 64) R.banked.shift()
      if (R.mode === 'campaign' && R.ord < REAPER_ORD) {
        const w = S.geo.room.world
        if (!p.tethers.includes(w)) {
          p.tethers.push(w)
          emit(S, 'unlock', `tether.${w}`)
        }
      }
      if (st.thumb) R.hp = Math.min(st.maxHp, R.hp + Math.ceil(0.2 * st.maxHp))
      if (st.rel(8)) R.p.suture = true
      R.p.ringT = 80
      R.ask = ''
      emit(S, 'bell', key, q.x, q.y, n)
      C.x?.rang(S, key)
      return done(`bell/${key}`)
    }
    case 'rank': {
      if (!rest) return no('Upgrades are sold at a Sanctuary.')
      const u = C.catalog.upgrades[cmd.i]
      const owned = p.ranks[cmd.i]
      if (!u || owned === undefined) return no('Unknown upgrade.')
      if (owned !== cmd.owned) return no('This offer has changed.')
      if (owned >= u.max) return no('Already at its highest rank.')
      const cost = price(u.base, u.growth, owned)
      if (p.secured < cost) return no(`Needs ${cost - p.secured} more secured shards.`)
      p.secured -= cost
      p.ranks[cmd.i] = owned + 1
      emit(S, 'purchase', `rank${cmd.i}`, R.p.x, R.p.y, cost)
      return done(`rank/${cmd.i}/${owned + 1}`)
    }
    case 'weapon': {
      if (!rest) return no('Weapons change at a Sanctuary.')
      const w = C.weapons[cmd.id]
      if (!p.weapons.includes(cmd.id)) {
        if (p.secured < w.cost) return no(`Needs ${w.cost - p.secured} more secured shards.`)
        p.secured -= w.cost
        p.weapons.push(cmd.id)
        emit(S, 'purchase', cmd.id, R.p.x, R.p.y, w.cost)
      }
      p.weapon = cmd.id
      R.weapon = cmd.id
      if (G.af) setFirst(G, cmd.id)
      if (G.af?.ub) G.af.ub.first = ''
      return done(`weapon/${cmd.id}`)
    }
    case 'blessing': {
      if (!rest) return no('Blessings are sold at a Sanctuary.')
      const b = C.catalog.blessings[cmd.i]
      if (!b) return no('Unknown blessing.')
      if (R.blessings.includes(b[0])) return no('This blessing is already active.')
      if (R.pouch < b[1]) return no(`Needs ${b[1] - R.pouch} more carried shards.`)
      if (b[0] === 'Glass Chalice' && S.st.maxHp - 1 < 1) return no('Your health cannot go lower.')
      R.pouch -= b[1]
      R.blessings.push(b[0])
      if (b[0] === 'Aegis Ward') R.aegis = 2
      R.hp = Math.min(R.hp, derive(C, G).maxHp)
      emit(S, 'purchase', b[0], R.p.x, R.p.y, b[1])
      return done(`blessing/${b[0]}`)
    }
    case 'relics': {
      if (!rest) return no('Edit at a Sanctuary.')
      const why = checkEquip(C, G, cmd.equip, R.boon)
      if (why) return no(why)
      R.equip = cmd.equip.map((e) => ({ ...e }))
      p.equip = R.equip.filter((e) => !e.taint || p.tainted).map((e) => ({ ...e }))
      R.hp = Math.min(R.hp, derive(C, G).maxHp)
      return done('relics')
    }
    case 'offer': {
      const q = askProp(S)
      if (R.ask !== 'altar' || !q || q.kind !== 'altar') return no('No altar is in reach.')
      const a = C.catalog.altars.find((x) => x.name === q.p)!
      if (S.room.prop[q.i]) return no('This altar is spent.')
      if (R.hp <= a.hp) return no(`Needs more than ${a.hp} health.`)
      R.hp -= a.hp
      S.room.prop[q.i] = 1
      credit(S, a.shards, q.x, q.y)
      const stacked = R.altars.includes(a.name)
      if (!stacked) R.altars.push(a.name)
      p.tainted = true
      unlockRelic(S, 11)
      R.ask = ''
      emit(S, 'purchase', `altar.${a.name}`, q.x, q.y, a.hp)
      return done(`altar/${R.ord}:${q.i}`)
    }
    case 'exit':
      if (!rest || R.ask !== 'exit') return no('The way down is not here.')
      if (isDraft(S) && R.offer) return no('Choose one card first.')
      R.ask = ''
      leaveRest(S)
      return done('exit')
    case 'reaper': {
      const q = askProp(S)
      if (R.ask !== 'reaperGate' || !q) return no('No gate is open here.')
      if (R.reaper === 'fighting' || R.reaper === 'won') return no('The gate opens once per descent.')
      R.reaper = 'fighting'
      R.reaperGate = { ord: R.ord, x: q.x, y: q.y }
      R.ask = ''
      enterRoom(S, REAPER_ORD, true)
      return done('reaper')
    }
    case 'draft': {
      if (R.ask !== 'draft' || !R.offer) return no('No draft is open.')
      const d = R.offer[cmd.i]
      if (!d) return no('Unknown card.')
      R.gift = d
      R.offer = null
      R.ask = ''
      emit(S, 'draft', `${d.kind}${d.id}`)
      return done(`draft/${R.offerFor}/${cmd.i}`)
    }
    case 'boon': {
      if (R.ask !== 'reaper' || !R.offer) return no('No reward is waiting.')
      const d = R.offer[cmd.i]
      if (!d && R.offer.length) return no('Unknown card.')
      const why = checkEquip(C, G, cmd.equip, d ?? null)
      if (why) return no(why)
      R.boon = d ?? null
      R.equip = cmd.equip.map((e) => ({ ...e }))
      R.offer = null
      R.ask = ''
      enterRoom(S, R.reaperGate!.ord, true)
      return done('boon')
    }
    case 'settle': {
      if (R.over !== 'dead') return no('The descent has not ended.')
      const at = shadeSpot(S)
      if (!C.x?.echoless(G)) p.echo = recordEcho(S, at, floorOf(at.ord))
      const s = summarize(C, G, 'dead', R.pouch)
      C.x?.ended(G, 'settle')
      G.run = null
      return done('settle', { summary: s })
    }
    case 'phase': {
      // A fight may also be given up from the pause page. It then begins again like after a defeat.
      if (!R.check || R.check === 'due' || (R.over !== 'dead' && !(cmd.restart && !R.over && R.af?.lw)))
        return no('No phase can be retried.')
      const text = R.check
      const back = JSON.parse(text) as GameState
      const life = G.af?.lw
      const automatic = G.af?.ab?.memory?.auto
      const diaries = G.af?.ab?.atlas?.diaries
      Object.assign(p, back.profile)
      if (back.af) G.af = back.af
      // The record of the living world remembers the defeat. Only the descent itself is restored.
      if (G.af && life && !R.af?.ab?.sin?.road?.spine) G.af.lw = life
      if (G.af?.ab?.memory && automatic !== undefined) G.af.ab.memory.auto = automatic
      // Neither does the diary of play forget the time that a failed attempt took.
      if (G.af?.ab?.atlas && diaries) G.af.ab.atlas.diaries = diaries
      G.run = back.run!
      G.run.check = text
      // Commit identity must keep advancing across retries.
      G.run.seq = Math.max(G.run.seq, R.seq) + 1
      const again = context(C, G, idle())
      refresh(again)
      C.x?.retried?.(again)
      return { ok: true, receipt: `${R.id}/${R.tick}/phase`, events: [] }
    }
    case 'retire': {
      const s = summarize(C, G, 'retired', R.pouch)
      C.x?.ended(G, 'retire')
      G.run = null
      return done('retire', { summary: s })
    }
    case 'descend': {
      if (R.over !== 'won') return no('The last bell still rings.')
      descend(S, !!cmd.expanded && !!R.af)
      return done('descend')
    }
    case 'finish': {
      if (R.over !== 'won') return no('The last bell still rings.')
      const s = summarize(C, G, 'won', 0)
      C.x?.ended(G, 'finish')
      G.run = null
      return done('finish', { summary: s })
    }
  }
}

/** Carries the finished campaign run into floor zero. */
function descend(S: S, expanded: boolean) {
  const { R } = S
  R.over = ''
  R.deep0 = depthOf(R)
  if (R.af?.ab?.sin) delete R.af.ab
  Object.assign(R, {
    mode: 'quantum', route: expanded ? ['expanded'] : [], rooms: {}, base: 0, low: 0, ord: 0, startOrd: 0, foes: [], shots: [], posts: [], decoys: [], waves: [],
    boss: null, shade: null, hist: [], cuts: [], check: null, reaper: '', reaperGate: null, banked: [], ask: '', loops: 0,
  }) // prettier-ignore
  refresh(S)
  enterRoom(S, 0, true)
  R.low = R.p.y
  R.cam = R.pcam = R.p.y - 3
}

export function placeName(C: Content, R: Run): string {
  if (R.ord === REAPER_ORD) return C.worlds.reaper!.title
  const g = geoFor(C, R, R.ord)!
  const w = C.worlds[g.room.world]!
  const f = R.mode === 'quantum' && R.ord < REAPER_ORD ? floorOf(R.ord) : -1
  return f >= 0 ? `${w.name} · ${floorLabel(f)}` : `${w.name} · ${w.title}`
}

function summarize(C: Content, G: GameState, how: Summary['how'], lost: number): Summary {
  const R = G.run!
  const e = how === 'dead' ? G.profile.echo : null
  let start = 0
  if (R.mode === 'campaign')
    for (const t of G.profile.tethers) {
      const o = tetherOrd(t)
      if (o > start && o >= R.startOrd && R.rooms[o]?.visited) start = o
    }
  if (R.mode === 'campaign' && start === 0 && R.startOrd > 0) start = R.startOrd
  start = C.x?.retry?.(G) ?? start
  return {
    runId: R.id,
    how,
    mode: R.mode,
    seed: R.seed,
    depth: depthOf(R),
    place: placeName(C, R),
    ticks: R.act,
    kills: R.stats.kills,
    peak: R.stats.peak,
    secured: R.stats.banked,
    lost,
    recovery: e ? echoPlace(C, e) : '',
    retry: { mode: R.mode, start },
  }
}
export function echoPlace(C: Content, e: { mode: string; ord: number; tid: string; floor: number }): string {
  const w = C.worlds[C.rooms[e.tid]?.world ?? 'surface']!
  const f = e.mode === 'quantum' ? floorOf(e.ord) : -1
  return f >= 0 ? `${w.name} · Floor ${f + 1} (${floorLabel(f)})` : `${w.name} · ${w.title}`
}

/** Nearest stable support before the death, with protected encounters redirected to safety. */
function shadeSpot(S: S) {
  const { C, R, P } = S
  const at = (ord: number, x: number, i: number) => {
    const g = geoFor(C, R, ord)!
    const s = R.rooms[ord] ?? { tid: g.room.id, mir: false }
    const pl = g.plats[i]!
    const px = Math.max(pl.x0 + 0.8, Math.min(pl.x1 - 0.8, x))
    return { ord, tid: s.tid, mir: s.mir, x: px, y: pl.y - g.top }
  }
  const role = S.geo.room.role
  // A side room gives the Echo back to the place where the courier left the route.
  const door = R.ord > REAPER_ORD ? R.af?.stack[0] : undefined
  if (door) {
    const g = geoFor(C, R, door.ord)!
    const i = g.plats.findIndex((q) => q.key === door.sup)
    return at(door.ord, door.x, Math.max(0, i))
  }
  if (R.ord === REAPER_ORD) return at(R.reaperGate!.ord, R.reaperGate!.x, 0)
  if (role === 'boss') {
    if (R.mode === 'quantum') return at(R.ord, -11, 0)
    const g = geoFor(C, R, R.ord - 1)!
    return at(R.ord - 1, 0, g.room.role === 'sanctuary' ? 0 : g.plats.length - 1)
  }
  if (role === 'combat' && S.room.lock === 1) return at(R.ord, 0, 0)
  let best = { ord: R.ord, x: P.x, i: 0 }
  let bd = Infinity
  for (const o of [R.ord - 1, R.ord]) {
    const s = R.rooms[o]
    if (!s) continue
    const g = geoFor(C, R, o)!
    for (const pl of g.plats) {
      if (!['stone', 'ice', 'rest'].includes(pl.mat)) continue
      if (pl.y > P.y + HY && o === R.ord && P.g < 0) continue
      if (P.g > 0 && pl.y < P.y - HY - 1e-3) continue
      const x = Math.max(pl.x0 + 0.8, Math.min(pl.x1 - 0.8, P.x))
      const d = Math.hypot(x - P.x, pl.y - P.y)
      if (d < bd - 1e-9) {
        bd = d
        best = { ord: o, x, i: pl.i }
      }
    }
  }
  return at(best.ord, best.x, best.i)
}
