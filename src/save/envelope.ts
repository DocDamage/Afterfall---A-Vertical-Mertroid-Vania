import { z } from 'zod'
import type { Content } from '../content/load.ts'
import { canonical } from '../content/hash.ts'
import { mendSettings, type Settings } from '../app/settings.ts'
import { newProfile } from '../meta/profile.ts'
import type { Profile, Run } from '../sim/types.ts'
import { checkRun, profileSchema } from './shape.ts'

export const SCHEMA = 2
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
}
export interface Envelope {
  schema: 2
  gameVersion: string
  contentRevision: string
  slot: SlotId
  slotGeneration: number
  commitNumber: number
  savedAtUtc: string
  payload: Payload
  checksum: string
}
const head = z.strictObject({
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

export async function sha256(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
export async function seal(e: Omit<Envelope, 'checksum'>): Promise<string> {
  const body = JSON.parse(JSON.stringify(e)) as Omit<Envelope, 'checksum'>
  return JSON.stringify({ ...body, checksum: await sha256(canonical(body)) })
}

export type Opened =
  | { ok: true; env: Envelope; notes: string[]; stranded: boolean; migrated?: true }
  | { ok: false; why: string; kind: 'damaged' | 'newer' | 'large' }

const bad = (why: string): Opened => ({ ok: false, why, kind: 'damaged' })

/** Reads untrusted save text. Nothing in it is executed and no path in it is followed. */
export async function open(text: string, C: Content, slot: SlotId): Promise<Opened> {
  if (text.length > MAX_BYTES) return { ok: false, why: 'This file is larger than 8 MiB.', kind: 'large' }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return bad('This file is not a readable save.')
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return bad('This file is not a readable save.')
  const o = raw as Record<string, unknown>
  if (typeof o.schema === 'number' && o.schema > SCHEMA)
    return { ok: false, why: 'This save comes from a newer version of Vertical Vania.', kind: 'newer' }
  if (o.schema === undefined || o.schema === 1) return migrate(o, text, C, slot)
  const h = head.safeParse(o)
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
  let run: Run | null = null
  let stranded = false
  const saved = h.data.payload.run as Run | null
  if (saved) {
    if (saved.rev !== C.revision) {
      // Kept intact so the matching content pack can restore it.
      stranded = true
      run = saved
      notes.push('The saved descent needs a different content pack.')
    } else {
      const r = checkRun(C, profile, saved)
      if (!r.run) return bad(r.errors[0] ?? 'The saved descent is damaged.')
      run = r.run
    }
  }
  const payload: Payload = { profile, settings: mendSettings(h.data.payload.settings), run }
  if (h.data.payload.legacy) payload.legacy = h.data.payload.legacy
  return { ok: true, env: { ...h.data, payload } as Envelope, notes, stranded }
}

/** Version 1 kept only a few numbers. Everything recognized is carried over and the source stays attached. */
function migrate(o: Record<string, unknown>, text: string, C: Content, slot: SlotId): Opened {
  const src = (o.profile && typeof o.profile === 'object' ? o.profile : o) as Record<string, unknown>
  const known = ['bankedShards', 'deepestDepth', 'unlockedWeapons', 'settings']
  if (!known.some((k) => k in src)) return bad('This file is not a Vertical Vania save.')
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
