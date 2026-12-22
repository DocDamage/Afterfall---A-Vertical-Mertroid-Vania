import { z } from 'zod'
import type { Content } from '../content/load.ts'
import { canonical } from '../content/hash.ts'
import { idle } from '../input/frame.ts'
import { newProfile, startRun } from '../meta/profile.ts'
import { context } from '../sim/kit.ts'
import { checkSess } from '../afterfall/save.ts'
import type { Keep } from '../afterfall/types.ts'
import { step } from '../sim/step.ts'
import type { GameState, Profile, Run } from '../sim/types.ts'

const count = z.number().int().min(0).max(1e12)
const real = z.number().finite()
const name = z.string().max(80)
const weapon = z.enum(['scythe', 'fangs', 'cleaver', 'whip'])
const uniq = <T extends z.ZodType<string | number>>(t: T, n: number) =>
  z.array(t).max(n).refine((a) => new Set(a).size === a.length, 'Contains a duplicate') // prettier-ignore
const relic = z.strictObject({ id: z.number().int().min(1).max(12), taint: z.boolean() })
export const echoSchema = z.strictObject({
  runId: name, mode: z.enum(['campaign', 'quantum']), seed: count, rev: name, ord: count, tid: name, mir: z.boolean(), x: real, y: real,
  g: z.union([z.literal(1), z.literal(-1)]), floor: z.number().int().min(-1), depth: count, pouch: count, reso: real.min(1).max(3.5),
  path: z.array(real).max(240), cuts: z.array(z.number().int().min(0).max(480)).max(40),
}) // prettier-ignore
export const profileSchema = z.strictObject({
  secured: count, weapons: uniq(weapon, 4).refine((w) => w.includes('scythe'), 'Scythe is missing'),
  ranks: z.tuple([z.number().int().min(0).max(5), z.number().int().min(0).max(5), z.number().int().min(0).max(5), z.number().int().min(0).max(4)]),
  relics: uniq(z.number().int().min(1).max(12), 12), tainted: z.boolean(), weapon, equip: z.array(relic).max(12), tethers: uniq(name, 32),
  bossClears: uniq(name, 32), memories: uniq(name, 32), titles: uniq(name, 32), bestiary: uniq(name, 64), hints: uniq(name, 256),
  solved: uniq(name, 512), quantum: z.boolean(), clears: count, bestDepth: count, bestFloor: count, threads: count, kills: count,
  timePlayed: count, echo: echoSchema.nullable(),
}) // prettier-ignore

type Shape = unknown
/** Compares a value with a known-good example. Array items follow the first example item when one exists. */
function like(ex: Shape, v: unknown, at: string, items: Record<string, Shape>, out: string[]) {
  if (out.length > 8) return
  if (ex === null) return
  if (Array.isArray(ex)) {
    if (!Array.isArray(v)) return void out.push(`${at} should be a list`)
    if (v.length > 4096) return void out.push(`${at} is too long`)
    const e = items[at.replace(/^run\./, '')] ?? ex[0]
    if (e !== undefined) v.forEach((x, i) => like(e, x, `${at}[${i}]`, items, out))
    else if (v.some((x) => typeof x === 'object')) out.push(`${at} holds unexpected data`)
    return
  }
  if (typeof ex === 'object') {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return void out.push(`${at} should be an object`)
    const e = ex as Record<string, unknown>
    const o = v as Record<string, unknown>
    for (const k of Object.keys(e)) {
      if (!(k in o)) out.push(`${at}.${k} is missing`)
      else like(e[k], o[k], `${at}.${k}`, items, out)
    }
    for (const k of Object.keys(o)) if (!(k in e)) out.push(`${at}.${k} is unknown`)
    return
  }
  if (typeof v !== typeof ex) out.push(`${at} has the wrong type`)
}

const shot = {
  id: '', src: '', art: '', form: '', x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, w: 0, h: 0, x2: 0, y2: 0, wait: 0, t: 0, life: 0, dmg: 0,
  parry: false, soft: false, move: null, then: '', from: '', spent: false, boss: false,
} // prettier-ignore

/** Validates a suspended descent, then advances a copy to prove that it can continue. */
export function checkRun(C: Content, profile: Profile, raw: unknown, keep?: Keep): { run?: Run; errors: string[] } {
  const errors: string[] = []
  const G: GameState = { profile: newProfile(), run: null }
  const o = raw as Partial<Run> | null
  if (!o || typeof o !== 'object') return { errors: ['The descent is not readable'] }
  if (o.mode !== 'campaign' && o.mode !== 'quantum') return { errors: ['The descent has an unknown mode'] }
  startRun(C, G, { id: 'shape', seed: 1, mode: o.mode, start: 0 })
  const ex = JSON.parse(JSON.stringify(G.run)) as Record<string, unknown>
  const rooms = Object.values(ex.rooms as object)
  // Optional records are checked by their own examples when present.
  const free = [
    'rooms',
    'boss',
    'shade',
    'gift',
    'boon',
    'offer',
    'check',
    'reaperGate',
    'p',
    'foes',
    'shots',
    'route',
    'af',
  ]
  const flat = Object.fromEntries(Object.entries(ex).map(([k, v]) => [k, free.includes(k) ? null : v]))
  like(flat, o, 'run', {
    equip: { id: 0, taint: false }, posts: { id: '', x: 0, y: 0, t: 0 }, decoys: { x: 0, y: 0, t: 0 },
    waves: { x: 0, y: 0, dir: 0, t: 0, dmg: 0, hits: [] }, shards: { at: 0, n: 0 }, altars: '', blessings: '', banked: '', hist: 0, cuts: 0,
    trail: 0,
  }, errors) // prettier-ignore
  if (!errors.length && C.x) errors.push(...checkSess(o.af))
  if (!errors.length) {
    const p = ex.p as Record<string, unknown>
    const loose = ['dash', 'hook', 'ledge', 'slide', 'atk', 'chain', 'sup2', 'needleHit', 'sup', 'drop']
    like(
      Object.fromEntries(Object.entries(p).map(([k, v]) => [k, loose.includes(k) ? null : v])),
      o.p,
      'run.p',
      {},
      errors,
    )
    if (!Array.isArray(o.foes) || o.foes.length > 200) errors.push('run.foes is not readable')
    if (!Array.isArray(o.shots) || o.shots.length > 400) errors.push('run.shots is not readable')
    else o.shots.forEach((q, i) => like(shot, q, `run.shots[${i}]`, {}, errors))
    if (!Array.isArray(o.route) || o.route.length > 64) errors.push('run.route is not readable')
    if (!o.rooms || typeof o.rooms !== 'object') errors.push('run.rooms is not readable')
    else
      for (const [k, r] of Object.entries(o.rooms)) {
        like(rooms[0], r, `run.rooms.${k}`, {}, errors)
        if (!C.rooms[(r as { tid: string }).tid]) errors.push(`run.rooms.${k} names an unknown room`)
      }
  }
  if (errors.length) return { errors }
  try {
    canonical(o)
    const T: GameState = JSON.parse(JSON.stringify({ profile, run: o, ...(C.x ? { af: keep } : {}) })) as GameState
    context(C, T, idle())
    for (let i = 0; i < 12; i++) step(T, idle(T.run!.tick + 1), C)
    canonical(T.run)
  } catch (e) {
    return { errors: [`The descent cannot continue: ${e instanceof Error ? e.message : String(e)}`] }
  }
  return { run: o as Run, errors }
}
