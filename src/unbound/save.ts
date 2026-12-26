import { z } from 'zod'
import { RELICS } from '../content/schema.ts'
import { FAMILY, newPost, newVault } from './state.ts'

const count = z.number().int().min(0).max(1e12)
const id = z.string().max(80)
const nums = (max: number, n = max + 1) =>
  z.array(z.number().int().min(0).max(max)).max(n).refine((a) => new Set(a).size === a.length, 'Contains a duplicate') // prettier-ignore
const text = (n: number) => z.array(id).max(n).refine((a) => new Set(a).size === a.length, 'Contains a duplicate') // prettier-ignore
const table = (n: number, max = 1e12) =>
  z.record(z.string().max(60), z.number().int().min(0).max(max)).refine((o) => Object.keys(o).length <= n, 'Holds too many entries') // prettier-ignore
const relic = z.union([z.literal(''), z.enum(RELICS)])
const mark = z.strictObject({ ticks: count, score: count, hits: count, n: count })

export const vaultSchema = z.strictObject({
  v: z.literal(1), on: z.boolean(), keys: nums(23).refine((a) => a.every((k) => k >= 12), 'Names an older weapon'), moves: nums(15), move: z.number().int().min(0).max(15),
  power: nums(21), cast: z.number().int().min(-1).max(21), first: relic, second: relic, decoded: nums(10), walls: nums(10), found: nums(10), solved: nums(10),
  routes: nums(10), master: z.array(count).length(7), used: table(24, 2 ** 25), hits: table(24), pairs: text(300), slain: table(120), met: nums(113, 120), falls: table(24),
  parts: table(24, 7), kills: count, loot: nums(11), home: z.record(z.string().regex(/^(\d|1[01])$/), z.tuple([z.number().min(-14).max(14), z.number().min(0).max(8)])),
  coat: z.number().int().min(0).max(5), scarf: z.number().int().min(0).max(5), visits: count, visitors: z.number().int().min(0).max(511), pet: count,
  records: z.record(z.string().max(60), mark).refine((o) => Object.keys(o).length <= 256, 'Holds too many entries'), clears: count, stage: z.number().int().min(0).max(87),
  hunt: z.strictObject({ id: z.number().int().min(96).max(104), hp: count, rooms: count.max(9) }).nullable(), shown: text(200), tx: text(160), finds: text(24),
}) // prettier-ignore

/** Fills what an older version of this layer did not know. A value that exists is never changed. */
export function mergeVault(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw
  return { ...newVault(false), ...(raw as object) }
}

const NULLABLE = new Set(['q', 'judge', 'pair', 'rope', 'anchor', 'parts', 'trial'])
/** Structural check of the live part. The caller proves the rest by advancing a copy. */
export function checkPost(raw: unknown): string[] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return ['run.af.ub is not readable']
  const o = raw as Record<string, unknown>
  const out: string[] = []
  const ex = newPost() as unknown as Record<string, unknown>
  // The second jump is only written down while it is spent.
  if ('leapt' in o && typeof o.leapt !== 'boolean') out.push('run.af.ub.leapt has the wrong type')
  for (const k of Object.keys(o)) if (!(k in ex) && k !== 'leapt') out.push(`run.af.ub.${k} is unknown`)
  for (const [k, v] of Object.entries(ex)) {
    const w = o[k]
    if (!(k in o)) k !== 'kit' && out.push(`run.af.ub.${k} is missing`)
    else if (NULLABLE.has(k)) {
      if (w !== null && typeof w !== 'object') out.push(`run.af.ub.${k} has the wrong type`)
    } else if (typeof w !== typeof v || Array.isArray(w) !== Array.isArray(v) || w === null) out.push(`run.af.ub.${k} has the wrong type`)
    else if (Array.isArray(w) && w.length > 200) out.push(`run.af.ub.${k} is too long`)
    else if (w && typeof w === 'object' && Object.keys(w).length > 400) out.push(`run.af.ub.${k} is too long`)
  }
  return out.slice(0, 8)
} // prettier-ignore
export { FAMILY }
