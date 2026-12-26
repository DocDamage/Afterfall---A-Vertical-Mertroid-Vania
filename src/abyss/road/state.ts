import { z } from 'zod'
import type { S } from '../../sim/kit.ts'
import type { GameState } from '../../sim/types.ts'
import type { Live } from './types.ts'

/** Raised when the layout or the rules of the road change, so that a running descent is recognised. */
export const ROAD = 1

const int = z.number().int().nonnegative().max(1e12)
const id = z.string().max(40)
const ids = (n: number) => z.array(id).max(n).refine((a) => new Set(a).size === a.length, 'Contains a duplicate') // prettier-ignore
const real = z.number().finite()
export const liveSchema = z.strictObject({
  id, t: int, v: z.array(real).max(40), u: z.array(real).max(40), w: z.array(real).max(40), cr: z.array(z.number().int()).max(90),
  sw: z.array(int).max(40), got: z.array(int).max(40), cp: z.number().int().min(-1).max(90), carry: int.max(3), tries: int, came: int,
  done: z.boolean(), back: z.boolean(),
}) // prettier-ignore

/** Live part: how far this one descent has come. */
export const roadSchema = z.strictObject({
  v: z.literal(ROAD),
  /** Victories in this descent. Its presence also identifies the route with the cross galleries. */
  bounty: int.optional(),
  spine: z.literal(true).optional(),
  saveRoom: id.optional(),
  savePending: z.literal(true).optional(),
  landing: id.optional(),
  threshold: id.optional(),
  motion: int.optional(),
  artUntil: int.optional(),
  proc: int.optional(),
  infuse: int.optional(),
  drain: int.optional(),
  hunger: int.max(8).optional(),
  revenant: z.boolean().optional(),
  duel: z.strictObject({ tick: int, aim: real, phase: z.boolean(), repeat: int, high: int, low: int }).optional(),
  shields: z.record(z.string().max(128), int.max(3)).optional(),
  counter: int.optional(),
  captured: int.optional(),
  rewind: z.strictObject({ x: real, y: real, ord: int, at: int }).optional(),
  echoes: z
    .array(z.strictObject({ who: z.string().max(128), at: int, damage: int, ord: int }))
    .max(24)
    .optional(),
  lamp: z.strictObject({ id, x: real, at: int }).optional(),
  dropped: ids(9).optional(),
  rest: int.optional(),
  unlatched: ids(224).optional(),
  live: liveSchema.optional(),
  solved: ids(320),
  /** Guardians that fell in this descent. */
  beaten: z.array(int.max(9)).max(10),
  /** Deepest row and place, while the courier may be somewhere else. */
  far: z.strictObject({ ord: int, row: int.max(5999) }),
  /** Hunt under way. */
  side: z.string().max(40),
  /** Bread of the camps. It heals when it is needed most. */
  provisions: int.max(9),
  /** Steps of the first lesson on the bridge. */
  bridge: int.max(3),
  /** Used up in this jump: the recoil of a crafted weapon, and a rope that is still held. */
  kick: int.max(1),
  rope: int.max(1),
})
export type Road = z.infer<typeof roadSchema>

/** Time and trouble in one part of the way. */
const spell = z.strictObject({ t: int, deaths: int, back: int, seals: int, stops: int })
export type Spell = z.infer<typeof spell>
const attempt = z.strictObject({ t: int, back: int, blows: int, done: z.boolean(), signs: z.array(int).max(12) })
export type Attempt = z.infer<typeof attempt>
/** Record of one descent for play tests. It never leaves the save on its own. */
export const diarySchema = z.strictObject({
  run: z.string().max(80),
  /** Bridge, nine circles, Nadir. */
  parts: z.array(spell).length(11),
  stages: z.record(id, attempt),
  /** Ticks of story scenes, which the simulation does not count. */
  scenes: int,
  end: z.enum(['', 'won', 'dead', 'left']),
})
export type Diary = z.infer<typeof diarySchema>

export const GIFTS = ['', 'shock', 'glide'] as const
export const CRAFTS = ['rend', 'recoil', 'tether'] as const
/** Durable part: what stays true after the descent ends. */
export const atlasSchema = z.strictObject({
  heard: ids(140).optional(),
  v: z.literal(1),
  /** Lifts and sanctuaries that were reached. 0–8 are sanctuaries, 10–18 the chapel lifts. */
  journey: z.strictObject({ west:z.array(int.max(8)).max(9), entry:id, shrines:ids(9) }).optional(),
  ledger: z.strictObject({
    xp:int, kills:z.record(id,int), mastery:z.record(id,int),
    bag:ids(90), worn:z.array(id).length(6), feats:ids(120),
    visitors:ids(36).optional(), pins:ids(40), signs:z.record(id,int.max(3)).optional(), hero:z.enum(['courier','ember'])
  }).optional(),
  stops: z.array(int.max(40)).max(40),
  /** Loot, pages and rooms that pay only once. */
  loot: ids(1536),
  crossed: ids(768).optional(),
  routes: z.record(id,int.max(2147483647)).optional(),
  fissures: z.array(int.max(26)).max(27).refine(a=>new Set(a).size===a.length).optional(),
  gems: z.array(int.max(26)).max(27).refine(a=>new Set(a).size===a.length).optional(),
  survey: z.record(z.string().regex(/^[0-9]{1,4}$/),int.max(2147483647)).optional(),
  marks: z.array(int.max(109)).max(110).refine(a=>new Set(a).size===a.length).optional(),
  shortcuts: z.array(int.max(109)).max(110).refine(a=>new Set(a).size===a.length).optional(),
  /** Stories that were read, so they can be read again. */
  tales: ids(200),
  /** Decisions in the stories of the pilgrims. */
  picks: z.record(id, int.max(3)),
  hidden: z.array(int.max(8)).max(9),
  hunts: z.array(int.max(8)).max(9),
  quests: z.record(id, int.max(9)),
  /** Best times of the mastery routes in ticks. */
  trials: z.record(id, int),
  gift: z.enum(GIFTS),
  crafts: z.array(z.enum(CRAFTS)).max(3),
  craft: z.enum(['', ...CRAFTS]),
  endings: ids(12),
  diaries: z.array(diarySchema).max(12),
  /** The world as the last finished descent left it. */
  world: z.strictObject({ seed: int, cleared: z.array(int.max(5999)).max(90), solved: ids(320), giants: z.array(int.max(5999)).max(27) }).optional(),
}) // prettier-ignore
export type Atlas = z.infer<typeof atlasSchema>

export const newAtlas = (): Atlas => ({
  v: 1, stops: [], loot: [], tales: [], picks: {}, hidden: [], hunts: [], quests: {}, trials: {}, gift: '', crafts: [], craft: '', endings: [], diaries: [],
}) // prettier-ignore
export const newRoad = (): Road => ({
  v: ROAD, solved: [], beaten: [], far: { ord: 0, row: 0 }, side: '', provisions: 0, bridge: 0, kick: 0, rope: 0,
}) // prettier-ignore
export const newDiary = (run: string): Diary => ({
  run, parts: Array.from({ length: 11 }, () => ({ t: 0, deaths: 0, back: 0, seals: 0, stops: 0 })), stages: {}, scenes: 0, end: '',
}) // prettier-ignore

export function roadOf(S: Pick<S, 'G' | 'R'>): { r: Road; k: Atlas } | null {
  const r = S.R.af?.ab?.sin?.road
  const k = S.G.af?.ab?.atlas
  return r && k ? { r, k } : null
}
export const liveOf = (S: Pick<S, 'R'>): Live | undefined => S.R.af?.ab?.sin?.road?.live

/** Part of the way for the diary: bridge, circles, Nadir. */
export const partOf = (G: GameState): number => {
  const R = G.run
  if (!R || R.ord === 0) return 0
  if (R.ord === 46 || R.af?.side.startsWith('rd.nadir.')) return 10
  return Math.min(9, 1 + (R.af?.ab?.sin?.met ?? 0))
}
export const diaryOf = (G: GameState): Diary | undefined =>
  G.run ? G.af?.ab?.atlas?.diaries.find((d) => d.run === G.run!.id) : undefined
