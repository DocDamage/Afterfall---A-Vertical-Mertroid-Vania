import { z } from 'zod'
import { COMBO_LIMIT } from './kit/world.ts'
import { D as AF } from '../afterfall/kit/rules.ts'
import { D, newLife, newLive } from './state.ts'
import type { Live } from './types.ts'

const count = z.number().int().min(0).max(1e12)
const real = z.number().finite().min(-1e7).max(1e7)
const id = z.string().max(80)
const known = (what: string, ids: readonly string[]) => z.string().refine((v) => ids.includes(v), `Unknown ${what}`)
const list = <T extends z.ZodType<string>>(t: T, n: number) =>
  z.array(t).max(n).refine((a) => new Set(a).size === a.length, 'Contains a duplicate') // prettier-ignore
const table = (n: number, v: z.ZodType<number> = count) =>
  z.record(z.string().max(120), v).refine((o) => Object.keys(o).length <= n, 'Holds too many entries') // prettier-ignore
/** Text that a player wrote. It is shown as text and never as markup. */
const note = z.string().max(120).refine((s) => !/[\p{Cc}\p{Cs}]/u.test(s), 'Contains control characters') // prettier-ignore

const ledger = z.strictObject({
  schema: z.literal(1), seen: list(id, 256), bells: list(id, 256), letters: z.array(known('letter', D.letters)).max(9), visits: table(1024), titles: list(known('title', D.titles), 7),
  achievements: list(known('goal', D.achievements), 15), passengers: count.max(9), kills: count, spared: count, executed: count, deaths: count, forms: count,
  fast: count, clean: count, cache: count, stations: count, coins: count, scars: table(2048, count.max(3)), mastery: table(64), notes: z.record(id, note).refine((o) => Object.keys(o).length <= 256),
  heat: table(2048), arrivals: count, ghost: z.array(z.tuple([count, real, real])).max(240), recents: z.array(id).max(20), personal: table(256),
}) // prettier-ignore
const house = z.strictObject({
  chairs: z.array(count).max(16), lamps: z.array(z.boolean()).length(9), discoveries: list(id, 64), pets: count.max(9), instrument: z.array(count.max(8)).max(10),
  furniture: list(id, 4).refine((v) => v.length === 4, 'Loses furniture'), activity: id, passenger: count,
}) // prettier-ignore
const extra = z.strictObject({
  batteryWarned: z.boolean(), pausedByDevice: z.boolean(), held: count, seat: id, capture: list(id, 64), ledger: list(id, 256),
  best: z.record(z.string().max(240), z.strictObject({ ticks: count.min(1), trace: z.string().max(200) })).refine((o) => Object.keys(o).length <= 64),
  // Raw input never reaches a save.
  history: z.array(z.never()).max(0), answers: table(512), eligibleVisits: table(64),
}) // prettier-ignore

export const lifeSchema = z.strictObject({
  v: z.literal(1), on: z.boolean(), moves: z.boolean(), slow: z.boolean(), p: ledger, h: house, q: extra, flags: list(id, 512), seen: table(512), rare: table(16),
  scenes: list(id, 64), cards: list(id, 128), marks: z.array(z.strictObject({ id, x: real, y: real, note })).max(128),
  last: z.strictObject({ tid: id, seed: count, top: real, mir: z.boolean(), weapon: id, cause: id, x: real, y: real, run: id }).nullable(),
  losses: table(64), victor: id, felled: z.array(id).max(2), habits: table(512), greet: count, heard: id,
  res: z.partialRecord(known('resident', AF.branches.map((b) => b.id)), z.strictObject({ greet: id, seat: id, keep: id })), mementos: list(id, 9), tx: list(z.string().max(120), 96),
  path: z.array(real).max(240), prior: z.array(real).max(240), fresh: z.boolean(), queue: list(z.string().regex(/^living\.(0[1-9]|1[0-5])$/), 32),
  finds: z.array(z.strictObject({ id, at: id, n: count })).max(20), cold: table(32), cycle: z.strictObject({ name: z.string().max(24), ending: id }).nullable(), bows: list(id, 64),
}) // prettier-ignore

/** Fills what an older version of this layer did not know. A value that exists is never changed. */
export function mergeLife(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw
  const base = newLife() as unknown as Record<string, unknown>
  const o = raw as Record<string, unknown>
  const out: Record<string, unknown> = { ...base, ...o }
  for (const k of ['p', 'h', 'q'])
    if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) out[k] = { ...(base[k] as object), ...(o[k] as object) }
  return out
} // prettier-ignore

const chains = table(COMBO_LIMIT)
/** Structural check of the live part. A nullable object is proven by running a copy, like everything else in a descent. */
export function checkLive(raw: unknown): string[] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return ['run.af.lw is not readable']
  const o = raw as Record<string, unknown>
  const ex = newLive({ id: 'shape' }) as unknown as Record<string, unknown>
  const out: string[] = []
  const free = new Set(['skim', 'surf', 'show', 'scene', 'noise', 'seat', 'weight'])
  const walk = (a: unknown, b: unknown, at: string) => {
    if (out.length > 6) return
    if (Array.isArray(a)) {
      if (!Array.isArray(b) || b.length > 600) out.push(`${at} is not a readable list`)
    } else if (a && typeof a === 'object') {
      if (!b || typeof b !== 'object' || Array.isArray(b)) return void out.push(`${at} is not readable`)
      if (at === 'run.af.lw.run.combos') {
        if (!chains.safeParse(b).success) out.push(`${at} has invalid counts or too many entries`)
        return
      }
      if (Object.keys(b).length > 600) return void out.push(`${at} is too long`)
      const keys = Object.keys(a)
      if (!keys.length) return
      for (const k of keys) walk((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${at}.${k}`)
      for (const k of Object.keys(b)) if (!(k in a)) out.push(`${at}.${k} is unknown`)
    } else if (typeof a !== typeof b) out.push(`${at} has the wrong type`)
  }
  for (const k of Object.keys(o)) if (!(k in ex)) out.push(`run.af.lw.${k} is unknown`)
  for (const [k, v] of Object.entries(ex)) {
    if (!(k in o)) out.push(`run.af.lw.${k} is missing`)
    else if (free.has(k)) {
      if (o[k] !== null && (typeof o[k] !== 'object' || Array.isArray(o[k]))) out.push(`run.af.lw.${k} has the wrong type`)
    } else walk(v, o[k], `run.af.lw.${k}`)
  }
  const run = (o as unknown as Live).run
  if (!out.length && run.trail.length > 240) out.push('run.af.lw.run.trail is too long')
  return out
} // prettier-ignore
