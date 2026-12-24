import { memorySchema, sinSchema } from './sin.ts'
import { z } from 'zod'
import { atlasSchema } from './road/state.ts'
import { kit } from './kit.ts'
import { LAST, newChart, newDive } from './state.ts'

const count = z.number().int().min(0).max(1e12)
const nums = (max: number, n: number) =>
  z.array(z.number().int().min(0).max(max)).max(n).refine((a) => new Set(a).size === a.length, 'Contains a duplicate') // prettier-ignore
const text = (n: number) => z.array(z.string().max(80)).max(n).refine((a) => new Set(a).size === a.length, 'Contains a duplicate') // prettier-ignore
/** A mark for the deepest seal names a real seal of its own circle. */
const seals = z
  .array(z.number().int().min(-1).max(LAST - 1))
  .length(9)
  .refine((a) => a.every((n, c) => n < 0 || (kit.Descent.circle(n) === c && kit.Descent.rowAt(n).kind === 'trial')), 'Names no seal') // prettier-ignore

export const chartSchema = z.strictObject({
  memory:memorySchema.optional(), atlas: atlasSchema.optional(), v: z.literal(1), on: z.boolean(), seals, seen: nums(62, 63), kept: nums(62, 63), solved: nums(511, 512), omens: nums(511, 512), locks: nums(LAST, 512),
  chapels: nums(LAST, 512), ends: text(16), opened: count, shown: text(200),
}) // prettier-ignore

/** Fills what an older version of this layer did not know. A value that exists is never changed. */
export function mergeChart(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw
  return { ...newChart(false), ...(raw as object) }
}

/** Fields that the kit adds while it runs, with an example of their type. */
const LATER: Record<string, unknown> = {
  climb: 0, mute: true, omen: {}, flow: {}, fluids: {}, chunks: [], strand: {}, tether: {}, beatAt: 0, lastBeat: 0, lastCry: 0, cryAt: 0,
} // prettier-ignore
const NULLABLE = new Set(['on', 'plane', 'crossing', 'stain', 'tether', 'omen', 'strand', 'flow'])
const LONG = 4000
const plain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
/** Every number is finite, nothing is nested without end, and no list grows past its use. */
function sound(v: unknown, deep = 0): boolean {
  if (typeof v === 'number') return Number.isFinite(v)
  if (typeof v === 'string') return v.length <= 400
  if (v === null || typeof v !== 'object') return typeof v !== 'function'
  const all = Object.values(v)
  return deep < 7 && all.length <= LONG && all.every((x) => sound(x, deep + 1))
}
/** Structural check of the live part. The caller proves the rest by advancing a copy. */
export function checkDive(raw: unknown): string[] {
  if (!plain(raw)) return ['run.af.ab is not readable']
  const out: string[] = []
  const match = (ex: Record<string, unknown>, o: Record<string, unknown>, at: string, more: Record<string, unknown> = {}) => {
    for (const k of Object.keys(o)) if (!(k in ex) && !(k in more)) out.push(`${at}.${k} is unknown`)
    for (const [k, v] of [...Object.entries(ex), ...Object.entries(more)]) {
      if (!(k in o)) {
        if (k in ex) out.push(`${at}.${k} is missing`)
        continue
      }
      const w = o[k]
      if (NULLABLE.has(k) && w === null) continue
      const kind = v === null ? (k === 'on' || k === 'plane' ? 'number' : k === 'stain' ? 'string' : 'object') : typeof v
      if (typeof w !== kind || w === null || (v !== null && Array.isArray(w) !== Array.isArray(v))) out.push(`${at}.${k} has the wrong type`)
    }
  }
  match(newDive(0, 1) as unknown as Record<string, unknown>, raw, 'run.af.ab', {sin:{}})
  if(raw.sin!==undefined&&!sinSchema.safeParse(raw.sin).success)out.push('Invalid Gravity of Sin state')
  if (out.length) return out.slice(0, 8)
  const s = raw.s as Record<string, unknown>
  match(newDive(0, 1).s as unknown as Record<string, unknown>, s, 'run.af.ab.s', LATER)
  if (!out.length && !sound(raw)) out.push('run.af.ab holds invalid numbers')
  if (out.length) return out.slice(0, 8)
  const row = (n: unknown, max = LAST) => Number.isInteger(n) && Number(n) >= 0 && Number(n) <= max
  if (!row(s.gate) || (s.on !== null && !row(s.on, LAST - 1)) || !row(raw.from, LAST - 1)) out.push('run.af.ab.s names no shelf')
  else if (Number(s.gate) < LAST && kit.Descent.rowAt(Number(s.gate)).kind !== 'trial') out.push('run.af.ab.s.gate is no seal')
  if (!(s.cleared as unknown[]).every((n) => row(n, LAST - 1)) || !(s.broken as unknown[]).every((n) => row(n, LAST - 1))) out.push('run.af.ab.s names no shelf')
  if ((s.foes as unknown[]).length > 60 || (raw.away as unknown[]).length > 60) out.push('run.af.ab holds too many creatures')
  return out
} // prettier-ignore
