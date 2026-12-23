import type { Content } from '../content/load.ts'
import { idle } from '../input/frame.ts'
import type { GameEvent, GameState, Profile, Run } from '../sim/types.ts'
import { context } from '../sim/kit.ts'
import { newPlayer } from '../sim/player.ts'
import { enterRoom } from '../sim/rooms.ts'
import { derive } from '../sim/stats.ts'
import type { Launch } from '../afterfall/modes.ts'
import { resolveCampaign, type Mode } from '../world/route.ts'

export function newProfile(): Profile {
  return {
    secured: 0, weapons: ['scythe'], ranks: [0, 0, 0, 0], relics: [1], tainted: false, weapon: 'scythe', equip: [{ id: 1, taint: false }],
    tethers: [], bossClears: [], memories: [], titles: [], bestiary: [], hints: [], solved: [], quantum: false, clears: 0,
    bestDepth: 0, bestFloor: 0, threads: 0, kills: 0, timePlayed: 0, echo: null,
  } // prettier-ignore
}

export interface Begin {
  id: string
  seed: number
  mode: Mode
  start: number
  rate?: number
  assist?: boolean
  noAim?: boolean
  /** Expansion settings for this descent. */
  af?: Launch
}

export const CIRCLES = [
  'limbo',
  'lust',
  'gluttony',
  'greed',
  'wrath',
  'heresy',
  'violence',
  'fraud',
  'treachery',
] as const
/** Campaign ordinal of a tether's start. */
export const tetherOrd = (id: string) =>
  id === 'surface' ? 0 : 1 + 5 * CIRCLES.indexOf(id as (typeof CIRCLES)[number])
export const ordWorld = (ord: number) =>
  ord === 0 ? 'surface' : ord === 46 ? 'nadir' : CIRCLES[Math.floor((ord - 1) / 5)]!

export function startRun(C: Content, G: GameState, o: Begin): GameEvent[] {
  const p = G.profile
  const R: Run = {
    id: o.id, seed: o.seed >>> 0, mode: o.mode, rev: C.revision, route: o.mode === 'campaign' ? resolveCampaign(C, o.seed >>> 0) : [],
    startOrd: o.start, tick: 0, act: 0, freeze: 0, hold: 0, ord: o.start, base: 0, deep0: 0, low: 0, cam: 0, pcam: 0, rooms: {},
    p: newPlayer(0, 0), hp: 6, soul: 0, pouch: 0, reso: 1, grace: 0, weapon: p.weapon, equip: p.equip.map((e) => ({ ...e })),
    altars: [], blessings: [], aegis: 0, gift: null, boon: null, offer: null, offerFor: '', foes: [], shots: [], posts: [], decoys: [],
    waves: [], boss: null, shade: null, shadeDone: false, hist: [], cuts: [], trail: [],
    stats: { kills: 0, peak: 1, banked: 0, hits: 0, parries: 0, bounces: 0 }, ask: '', askAt: '', over: '', banked: [], reaper: '',
    reaperGate: null, shards: [], loops: 0, seq: 0, serial: 0, rate: o.rate ?? 100, assist: o.assist ?? false, noAim: o.noAim ?? false,
    net: -1, check: null, wonAt: 0, first: false,
  } // prettier-ignore
  G.run = R
  C.x?.begin(G, R, o)
  R.ord = C.x?.first?.(R) ?? o.start
  const S = context(C, G, idle())
  enterRoom(S, R.ord, true)
  R.hp = derive(C, G).maxHp
  R.low = R.p.y - R.base
  R.hold = 0
  R.cam = R.pcam =
    S.geo.room.role === 'boss' ? S.geo.top - 10 : S.geo.room.role === 'sanctuary' ? S.geo.top - 8 : R.p.y - 3
  return S.ev
}
