import { z } from 'zod'
import type { Content } from '../content/load.ts'
import { canonical } from '../content/hash.ts'
import { mendSettings, type Settings } from '../app/settings.ts'
import { readKeep } from '../afterfall/save.ts'
import { MODE, newKeep } from '../afterfall/state.ts'
import type { Keep } from '../afterfall/types.ts'
import { newProfile } from '../meta/profile.ts'
import type { GameState, Profile, Run } from '../sim/types.ts'
import { checkRun, profileSchema } from './shape.ts'

/** Highest format of a build without the expansion, and of one with it. */
export const SCHEMA = 2
export const SCHEMA_AF = 3
/** Written only when a save holds progress of the living world, so an earlier build calls it newer and not damaged. */
export const SCHEMA_LW = 4
/** The same for the Unbound update. */
export const SCHEMA_UB = 5
/** The same for the open shaft of the Abyss. */
export const SCHEMA_AB = 6
/** Format that a set of durable progress needs. */
export const schemaOf = (k: Keep | undefined): 3 | 4 | 5 | 6 => (k?.ab ? 6 : k?.ub ? 5 : k?.lw ? 4 : 3)
export const MAX_BYTES = 8 * 1024 * 1024
export type SlotId = 1 | 2 | 3
export const SLOTS: SlotId[] = [1, 2, 3]
export interface Payload {
  profile: Profile
  settings: Settings
  /** Exact suspended state, or null between descents. */
  run: Run | null
  /** Untouched source of an older save, kept for the player. */
  legacy?: string
  /** Everything the expansion adds. The original profile above keeps its exact shape. */
  after?: After
}
export interface After {
  keep: Keep
  /** One separate state per challenge. None of them touches the campaign. */
  slots: Record<string, GameState>
}
/** Identity and ancestry of a save, used only to compare two devices. */
export interface Lineage { profile: string; id: string; ancestors: string[] } // prettier-ignore
/** Both rule sets. A build without the expansion passes the plain content alone. */
export interface Library {
  plain: Content
  full: Content
  /** The expansion with the living world on top. */
  living?: Content
  /** All of it with the Unbound update on top. */
  unbound?: Content
  /** Everything with the open shaft on top. */
  abyss?: Content
}
export interface Rules { plain: Content; full: Content | null; living: Content | null; unbound: Content | null; abyss: Content | null } // prettier-ignore
export const library = (c: Content | Library): Rules =>
  'plain' in c
    ? { living: null, unbound: null, abyss: null, ...c }
    : { plain: c, full: null, living: null, unbound: null, abyss: null }
/** Content that a stored descent needs, or null when it is not active here. */
export function contentFor(lib: Content | Library, run: Pick<Run, 'rev'>): Content | null {
  const { plain, full, living, unbound, abyss } = library(lib)
  return [plain, full, living, unbound, abyss].find((c) => c?.revision === run.rev) ?? null
}
export interface Envelope {
  schema: 2 | 3 | 4 | 5 | 6
  gameVersion: string
  contentRevision: string
  slot: SlotId
  slotGeneration: number
  commitNumber: number
  savedAtUtc: string
  payload: Payload
  lineage?: Lineage
  checksum: string
}
const head2 = z.strictObject({
  schema: z.literal(2),
  gameVersion: z.string().max(40),
  contentRevision: z.string().max(80),
  slot: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  slotGeneration: z.number().int().min(1),
  commitNumber: z.number().int().min(0),
  savedAtUtc: z.string().max(40),
  payload: z.strictObject({ profile: z.unknown(), settings: z.unknown(), run: z.unknown(), legacy: z.string().max(MAX_BYTES).optional() }),
  checksum: z.string().regex(/^[0-9a-f]{64}$/),
}) // prettier-ignore
const key = z.string().min(1).max(80)
const head3 = head2.extend({
  schema: z.literal(3),
  payload: head2.shape.payload.extend({ after: z.strictObject({ keep: z.unknown(), slots: z.record(z.string().max(20), z.unknown()) }) }),
  lineage: z.strictObject({ profile: key, id: key, ancestors: z.array(key).max(32) }),
}) // prettier-ignore
const head4 = head3.extend({ schema: z.literal(4) })
const head5 = head3.extend({ schema: z.literal(5) })
const head6 = head3.extend({ schema: z.literal(6) })
const HEADS = { 3: head3, 4: head4, 5: head5, 6: head6 } as const

export async function sha256(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
export async function seal(e: Omit<Envelope, 'checksum'>): Promise<string> {
  const body = JSON.parse(JSON.stringify(e)) as Omit<Envelope, 'checksum'>
  return JSON.stringify({ ...body, checksum: await sha256(canonical(body)) })
}

export type Opened =
  | { ok: true; env: Envelope; notes: string[]; stranded: boolean; migrated?: true; from?: 1 | 2 }
  | { ok: false; why: string; kind: 'damaged' | 'newer' | 'large' }

const bad = (why: string): Opened => ({ ok: false, why, kind: 'damaged' })

/** Reads untrusted save text. Nothing in it is executed and no path in it is followed. */
export async function open(text: string, lib: Content | Library, slot: SlotId): Promise<Opened> {
  const { plain, full, living, unbound, abyss } = library(lib)
  if (text.length > MAX_BYTES) return { ok: false, why: 'This file is larger than 8 MiB.', kind: 'large' }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return bad('This file is not a readable save.')
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return bad('This file is not a readable save.')
  const o = raw as Record<string, unknown>
  const top = abyss ? SCHEMA_AB : unbound ? SCHEMA_UB : living ? SCHEMA_LW : full ? SCHEMA_AF : SCHEMA
  if (typeof o.schema === 'number' && o.schema > top)
    return { ok: false, why: "This save comes from a newer version of Go to Hell : GOD Won't Follow.", kind: 'newer' }
  if (o.schema === undefined || o.schema === 1) {
    const r = migrate(o, text, plain, slot)
    if (r.ok && full) r.env.payload.after = { keep: newKeep(r.env.payload.profile), slots: {} }
    return r
  }
  const three = o.schema === 3 || o.schema === 4 || o.schema === 5 || o.schema === 6
  const h = (three ? HEADS[o.schema as keyof typeof HEADS] : head2).safeParse(o)
  if (!h.success) return bad(`This save has an invalid ${h.error.issues[0]?.path.join('.') || 'structure'}.`)
  const { checksum, ...body } = o
  let sum = ''
  try {
    sum = await sha256(canonical(body))
  } catch {
    return bad('This save contains invalid numbers.')
  }
  if (sum !== checksum) return bad('This save is damaged. Its checksum does not match.')
  const p = profileSchema.safeParse(h.data.payload.profile)
  if (!p.success) return bad(`This save has an invalid profile: ${p.error.issues[0]?.path.join('.')}.`)
  const notes: string[] = []
  const profile = p.data as Profile
  let after: After | undefined
  if (three) {
    const raw = (h.data.payload as { after: { keep: unknown; slots: Record<string, unknown> } }).after
    const k = readKeep(raw.keep)
    if (!k.keep) return bad(`${k.why}.`)
    after = { keep: k.keep, slots: {} }
    for (const [id, s] of Object.entries(raw.slots)) {
      // A damaged attempt is dropped alone. It can never take the campaign with it.
      const g = readSide(lib as Library, id, s)
      if (typeof g === 'string') notes.push(g)
      else after.slots[id] = g
    }
  } else if (full) after = { keep: newKeep(profile), slots: {} }
  let run: Run | null = null
  let stranded = false
  const saved = h.data.payload.run as Run | null
  if (saved) {
    const C = contentFor(lib, saved)
    if (!C) {
      // Kept intact so the matching content pack can restore it.
      stranded = true
      run = saved
      notes.push('The saved descent needs a different content pack.')
    } else {
      const r = checkRun(C, profile, saved, after?.keep)
      if (!r.run) return bad(r.errors[0] ?? 'The saved descent is damaged.')
      run = r.run
    }
  }
  const payload: Payload = { profile, settings: mendSettings(h.data.payload.settings), run }
  if (h.data.payload.legacy) payload.legacy = h.data.payload.legacy
  if (after) payload.after = after
  return { ok: true, env: { ...h.data, payload } as Envelope, notes, stranded, ...(three ? {} : { from: 2 as const }) }
}

/** One challenge slot. Returns a note for the player when it cannot be used. */
function readSide(lib: Library, id: string, raw: unknown): GameState | string {
  const name = MODE[id]?.name ?? 'A challenge'
  const gone = (why: string) => `${name}: ${why} The campaign is not affected.`
  const o = raw as Partial<GameState> | null
  if (!MODE[id] || !o || typeof o !== 'object') return gone('the attempt was damaged and left out.')
  const p = profileSchema.safeParse(o.profile)
  const k = readKeep(o.af)
  if (!p.success || !k.keep) return gone('the attempt was damaged and left out.')
  const G: GameState = { profile: p.data as Profile, run: null, af: k.keep }
  if (!o.run) return G
  const C = contentFor(lib, o.run)
  if (!C || C === lib.plain) return gone('the attempt belongs to another game version and has ended.')
  const r = checkRun(C, G.profile, o.run, k.keep)
  if (!r.run) return gone('the attempt was damaged and left out.')
  G.run = r.run
  return G
}

/** Version 1 kept only a few numbers. Everything recognized is carried over and the source stays attached. */
function migrate(o: Record<string, unknown>, text: string, C: Content, slot: SlotId): Opened {
  const src = (o.profile && typeof o.profile === 'object' ? o.profile : o) as Record<string, unknown>
  const known = ['bankedShards', 'deepestDepth', 'unlockedWeapons', 'settings']
  if (!known.some((k) => k in src)) return bad("This file is not a Go to Hell : GOD Won't Follow save.")
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(1e12, Math.floor(v)) : 0)
  const p = newProfile()
  p.secured = num(src.bankedShards)
  p.bestDepth = num(src.deepestDepth)
  const w = Array.isArray(src.unlockedWeapons) ? src.unlockedWeapons : []
  for (const id of ['fangs', 'cleaver', 'whip'] as const) if (w.includes(id)) p.weapons.push(id)
  const notes = ['An older save was converted.']
  const active = o.run ?? src.run ?? o.activeRun ?? src.activeRun
  if (active) notes.push('Its unfinished descent could not be continued. The original file is kept inside this save.')
  return {
    ok: true,
    notes,
    stranded: false,
    migrated: true,
    env: {
      schema: 2, gameVersion: 'v1', contentRevision: C.revision, slot, slotGeneration: 1, commitNumber: 0,
      savedAtUtc: new Date(0).toISOString(), payload: { profile: p, settings: mendSettings(src.settings), run: null, legacy: text }, checksum: '',
    }, // prettier-ignore
  }
}
