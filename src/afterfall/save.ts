import { z } from 'zod'
import { armory, BOSS, BRANCH, FORMS, isExtra, MODE, newKeep, newSess, WORLD } from './state.ts'
import { D, techniques, weapons } from './kit/rules.ts'
import type { Keep } from './types.ts'
import { checkLive, lifeSchema, mergeLife } from '../living/save.ts'
import { checkPost, mergeVault, vaultSchema } from '../unbound/save.ts'
import { formReady, isRelic } from '../unbound/state.ts'
import { chartSchema, checkDive, mergeChart } from '../abyss/save.ts'

const count = z.number().int().min(0).max(1e12)
const real = z.number().finite()
const name = z.string().max(80)
const list = <T extends z.ZodType<string>>(t: T, n: number) =>
  z.array(t).max(n).refine((a) => new Set(a).size === a.length, 'Contains a duplicate') // prettier-ignore
const known = (what: string, ids: readonly string[]) => z.string().refine((v) => ids.includes(v), `Unknown ${what}`)
const branch = known('branch', Object.keys(BRANCH))
const boss = known('seal', Object.keys(BOSS))
const form = known('form', FORMS)
const weapon = known('weapon', weapons)
const node = z.enum(['edge', 'flow', 'guard', 'depth', 'legend'])
const TROPHIES = [
  'post',
  'station',
  'seals',
  'forms',
  'armory',
  'style',
  'observer',
  'omens',
  'rest',
  'archive',
] as const

const progress = z.strictObject({
  version: z.literal(1),
  wins: list(known('guardian', [...D.branches.map((b) => b.from), 'nadir']), 10), letters: list(branch, 9), doors: list(branch, 9),
  choices: z.partialRecord(branch, z.union([z.literal(0), z.literal(1)])), forms: list(form, 7), seals: list(boss, 8),
  xp: z.partialRecord(weapon, count), skills: z.partialRecord(weapon, list(node, 5)), unlocked: list(weapon, 12),
  bestStyle: count, trophies: list(z.enum(TROPHIES), 10), seen: list(known('world', Object.keys(WORLD)), 10),
  modeClears: list(known('challenge', Object.keys(MODE)), 24), daily: z.string().max(10), cosmetics: list(known('event', D.events.map((e) => e.id)), 7),
  endings: list(z.enum(['letter', 'chorus', 'rest']), 3), decor: z.enum(['linen', 'moss', 'midnight']),
}) // prettier-ignore
const best = z.strictObject({
  runs: count,
  clears: count,
  ticks: count,
  hits: count,
  score: count,
  assisted: z.boolean(),
})
const tally = z.strictObject({
  runs: count, ticks: count, deaths: count, falls: count, parries: count, dodges: count, given: count, taken: count, kills: count,
  rescues: count, combo: count, style: count, loop: count, by: z.record(name, count),
}) // prettier-ignore
const relic = z.strictObject({ id: z.number().int().min(1).max(12), taint: z.boolean() })
const slot = z.union([z.literal(''), weapon])

export const keepSchema = z.strictObject({
  v: z.literal(1), p: progress, letter: z.union([z.literal(0), z.literal(1)]), open: list(branch, 9),
  found: list(known('circle', D.branches.map((b) => b.from)), 9), hidden: list(boss, 8), tech: z.union([z.literal(''), boss]),
  form: z.union([z.literal(''), z.literal('unbound'), form]), primary: slot, reserve: slot, garden: list(branch, 9), pend: list(branch, 9),
  shown: list(name, 16), loadouts: z.array(z.strictObject({ name: z.string().max(24), equip: z.array(relic).max(12) }).nullable()).length(3),
  lever: z.boolean(), leg: z.number().int().min(-1).max(1e6), legs: list(name, 9), cycle: count, skip: z.number().int().min(-1).max(1e6),
  stamps: z.record(name, count), notes: list(name, 400), sight: list(name, 64),
  daily: z.array(z.strictObject({
    day: z.string().regex(/^\d{4}-\d\d-\d\d$/), seed: count, bosses: count, ticks: count, hits: count, official: z.boolean(), assisted: z.boolean(), done: z.boolean(),
  })).max(90),
  days: count, best: z.record(name, best), stats: z.record(name, tally), queue: list(z.enum(TROPHIES), 10), tx: list(z.string().max(120), 96),
  splits: z.record(name, z.array(count).max(64)),
  // Absent in every save from before the living world.
  lw: lifeSchema.optional(),
  // Absent in every save from before the Unbound update.
  ub: vaultSchema.optional(),
  // Absent in every save from before the open shaft.
  ab: chartSchema.optional(),
}) // prettier-ignore

/** Reads untrusted expansion progress. Impossible combinations are refused rather than repaired. */
export function readKeep(raw: unknown): { keep?: Keep; why: string } {
  const life = (raw as { lw?: unknown } | null)?.lw
  const vault = (raw as { ub?: unknown } | null)?.ub
  const chart = (raw as { ab?: unknown } | null)?.ab
  const r = keepSchema.safeParse({
    ...(raw as object), ...(life === undefined ? {} : { lw: mergeLife(life) }), ...(vault === undefined ? {} : { ub: mergeVault(vault) }),
    ...(chart === undefined ? {} : { ab: mergeChart(chart) }),
  }) // prettier-ignore
  if (!r.success) return { why: `Afterfall progress is damaged at ${r.error.issues[0]?.path.join('.') || 'its start'}` }
  const k = r.data as unknown as Keep
  // Recover older saves whose relic primary hid a duplicate base weapon.
  if (k.ub?.first && k.reserve && k.primary === k.reserve) k.primary = ''
  const bad =
    k.p.letters.some((id) => !(id in k.p.choices) || !k.p.doors.includes(id)) ||
    (k.p.seals.includes('god') && k.p.seals.length < 8) ||
    (!!k.reserve && k.reserve === k.primary) ||
    (k.form === 'unbound' ? !k.ub || !formReady(k.ub) : !!k.form && !k.p.forms.includes(k.form)) ||
    (!!k.tech && !k.p.seals.includes(k.tech))
  return bad ? { why: 'Afterfall progress contradicts itself' } : { keep: k, why: '' }
}

const armed = (w: unknown, relics: boolean) => weapons.includes(String(w)) || (relics && isRelic(String(w)))
const box = z.record(z.string(), z.unknown())
const loose = [
  's',
  'puz',
  'tack',
  'guard',
  'exec',
  'reel',
  'pull',
  'charm',
  'ammo',
  'pile',
  'fx',
  'ev',
  'ch',
  'hb',
  'stack',
  'bolts',
  'visits',
  'uniq',
  'keys',
  'safe',
  'paid',
]
/** Structural check of a live expansion session. The caller proves the rest by advancing a copy. */
export function checkSess(raw: unknown): string[] {
  const o = box.safeParse(raw)
  if (!o.success) return ['The expansion state is not readable']
  const a = o.data
  const ex = newSess({ id: 'shape' }, 'scythe', '') as unknown as Record<string, unknown>
  const out: string[] = []
  for (const k of Object.keys(ex)) if (!(k in a)) out.push(`run.af.${k} is missing`)
  for (const k of Object.keys(a)) if (!(k in ex) && k !== 'lw' && k !== 'ub' && k !== 'ab') out.push(`run.af.${k} is unknown`)
  if (a.lw !== undefined) out.push(...checkLive(a.lw))
  if (a.ub !== undefined) out.push(...checkPost(a.ub))
  if (a.ab !== undefined) out.push(...checkDive(a.ab))
  if (out.length) return out.slice(0, 8)
  for (const [k, v] of Object.entries(ex)) {
    const w = a[k]
    if (loose.includes(k)) {
      if (Array.isArray(v) !== Array.isArray(w) && w !== null) out.push(`run.af.${k} has the wrong type`)
      if (Array.isArray(w) && w.length > 600) out.push(`run.af.${k} is too long`)
    } else if (typeof w !== typeof v || Array.isArray(w) !== Array.isArray(v)) out.push(`run.af.${k} has the wrong type`)
  }
  const s = box.safeParse(a.s)
  if (!s.success || Object.keys(ex.s as object).some((k) => typeof s.data[k] !== typeof (ex.s as Record<string, unknown>)[k])) out.push('run.af.s is not readable')
  else if (!armed(s.data.primary, !!a.ub) || (s.data.reserve && !armed(s.data.reserve, !!a.ub))) out.push('run.af.s names an unknown weapon')
  if (Array.isArray(a.stack) && a.stack.length > 2) out.push('run.af.stack is too deep')
  const ch = a.ch as { mode?: unknown } | null
  if (ch && !(String(ch.mode) in MODE) && ch.mode !== 'practice') out.push('run.af.ch names an unknown challenge')
  return out
} // prettier-ignore
export { armory, isExtra, newKeep, real, techniques }
