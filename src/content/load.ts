import {
  catalogSchema, movesSchema, packSchema, roomsSchema,
  type Catalog, type Move, type Pack, type RawRoom, type WeaponId,
} from './schema.ts' // prettier-ignore
import { digest } from './hash.ts'
// eslint-disable-next-line no-restricted-imports -- a type only, so no rule can be called from here
import type { Hooks } from '../sim/hooks.ts'
import type { Feel } from './feel.ts'

export type Material = 'stone' | 'gate' | 'rest' | 'iceGate' | 'crumble' | 'ice'
export interface Platform { x: number; y: number; w: number; mat: Material } // prettier-ignore
export interface Prop { kind: string; x: number; y: number; p?: string | number } // prettier-ignore
export interface Spawn { kind: string; x: number; y: number; tag: string } // prettier-ignore
export interface Hazard { kind: string; x: number; y: number; w: number; h: number; dir: number } // prettier-ignore
export interface Room {
  id: string
  world: string
  role: RawRoom['role']
  height: number
  platforms: Platform[]
  props: Prop[]
  spawns: Spawn[]
  hazards: Hazard[]
  /** Local positions of the three guide lozenges. */
  loz: [number, number][]
}
export type World = Catalog['worlds'][number]
export type EnemyDef = Catalog['enemies'][number]
export type BossDef = Catalog['bosses'][number]
export type AttackDef = Catalog['attacks'][string]
export type WeaponDef = Catalog['weapons'][number]
export interface Report { level: 'error' | 'notice'; path: string; message: string } // prettier-ignore

export interface Content {
  catalog: Catalog
  rooms: Record<string, Room>
  campaign: string[]
  quantum: string[][]
  optional: string
  worlds: Record<string, World>
  enemies: Record<string, EnemyDef>
  bosses: Record<string, BossDef>
  attacks: Record<string, AttackDef>
  weapons: Record<WeaponId, WeaponDef>
  moves: Record<string, Move>
  routes: { weapon: string; name: string; steps: string[] }[]
  locomotion: { id: string; input: string; action: string; exit: string }[]
  /** Pack candidates per replaceable campaign slot. */
  packs: Record<string, string[]>
  revision: string
  reports: Report[]
  /** Expansion rules, present only on content that was built with one. */
  x?: Hooks
  /** Weight, reach and strength of the present game. Older recordings are played without it. */
  feel?: Feel
}

const supported = new Set(['bell', 'broker', 'forge', 'exit', 'memory', 'cache', 'entry', 'start', 'altar', 'shrine', 'reaperGate', 'seal', 'phase', 'crack']) // prettier-ignore

export function normalizeRoom(r: RawRoom): Room {
  const platforms = r.platforms.map(([x, y, w, mat]) => ({ x, y, w, mat }))
  const loz: [number, number][] = []
  if (r.id === 'bridge' || /\.lesson$/.test(r.id) || r.role === 'combat' || r.role === 'quantum') {
    const [a, b] = platforms
    if (a && b) for (const t of [0.25, 0.5, 0.75]) loz.push([a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + 1])
  }
  return {
    id: r.id,
    world: r.world,
    role: r.role,
    height: r.height,
    platforms,
    props: r.props.map(([kind, x, y, p]) => (p === undefined ? { kind, x, y } : { kind, x, y, p })),
    spawns: r.spawns.map(([kind, x, y, tag]) => ({ kind, x, y, tag: tag ?? 'optional' })),
    hazards: r.hazards.map((h) => {
      const [kind, x, y, w] = h
      return { kind, x, y, w, h: (h as number[])[4] ?? 0.6, dir: (h as number[])[5] ?? 1 }
    }),
    loz,
  }
}

/** Semantic checks shared by the base library and imported packs. */
export function checkRoom(r: RawRoom, c: Catalog, out: Report[], at: string) {
  const err = (path: string, message: string) => out.push({ level: 'error', path: `${at}.${path}`, message })
  if (!c.worlds.some((w) => w.id === r.world)) err('world', `unknown world ${r.world}`)
  const holds = (x: number, y: number) => r.platforms.some(([cx, cy, w]) => cy === y && Math.abs(x - cx) <= w / 2)
  r.platforms.forEach(([x, y, w], i) => {
    if (Math.abs(x) + w / 2 > 14) err(`platforms[${i}]`, 'extends outside the shaft')
    if (y > 0 || y < -r.height) err(`platforms[${i}]`, 'lies outside the room height')
  })
  r.props.forEach(([k, x, y, p], i) => {
    if (Math.abs(x) > 14 || y > 0 || y < -r.height) err(`props[${i}]`, `${k} lies outside the room`)
    if (supported.has(k) && !holds(x, y)) err(`props[${i}]`, `${k} has no support beneath it`)
    if (k === 'altar' && !c.altars.some((a) => a.name === p)) err(`props[${i}]`, `unknown altar ${String(p)}`)
    if (k === 'cache' && p !== undefined && !r.props.some(([t, , my]) => t === p && my === y))
      err(`props[${i}]`, `lock ${String(p)} is not on the same shelf`)
  })
  r.spawns.forEach(([k, x, y, t], i) => {
    if (k === 'boss' ? !c.bosses.some((b) => b.id === t) || t !== r.world : !c.enemies.some((e) => e.id === k))
      err(`spawns[${i}]`, `unknown actor ${k}`)
    if (!holds(x, y)) err(`spawns[${i}]`, `${k} has no support beneath it`)
  })
  r.hazards.forEach((h, i) => {
    const [k, x, y, w] = h
    const hh = (h as number[])[4]
    if (Math.abs(x) + w / 2 > 14 || y > 0 || y < -r.height) err(`hazards[${i}]`, `${k} lies outside the room`)
    if (hh !== undefined && (y + hh / 2 > 0 || y - hh / 2 < -r.height)) err(`hazards[${i}]`, `${k} exceeds the room`)
    if (k === 'wind' && Math.abs((h as number[])[5] ?? 0) !== 1)
      err(`hazards[${i}]`, 'wind needs a direction of 1 or -1')
    if (k === 'bile' && !holds(x, y)) err(`hazards[${i}]`, 'bile has no shelf')
  })
  const count = (f: (s: RawRoom['spawns'][number]) => boolean) => r.spawns.filter(f).length
  if (r.role === 'sanctuary') {
    if (!r.props.some((p) => p[0] === 'exit')) err('props', 'rest room has no exit')
    if (r.spawns.length || r.hazards.length) err('spawns', 'rest room must stay safe')
  }
  if (r.role === 'combat') {
    if (count((s) => s[3] === 'required') !== 2) err('spawns', 'a trial needs two required enemies')
    if (!r.platforms.some((p) => p[3] === 'gate')) err('platforms', 'a trial needs a gate')
  }
  if (r.role === 'boss' && count((s) => s[0] === 'boss') !== 1) err('spawns', 'an arena needs one guardian')
}

export function issues(e: { issues: readonly { path: PropertyKey[]; message: string }[] }, at: string): Report[] {
  return e.issues.map((i) => ({
    level: 'error',
    path: at + i.path.map((p) => (typeof p === 'number' ? `[${p}]` : `.${String(p)}`)).join(''),
    message: i.message,
  }))
}

const byId = <T extends { id: string }>(xs: T[]) => Object.fromEntries(xs.map((x) => [x.id, x])) as Record<string, T>
const slot = /^(lust|gluttony|greed|wrath|heresy|violence|fraud|treachery)\.(lesson|trial)$/

/** Validates one pack against the protected base route. The pack is returned only when nothing was wrong with it. */
export function checkPack(raw: unknown, base: Content, bytes = 0): { pack?: Pack; reports: Report[] } {
  if (bytes > 2 * 1024 * 1024) return { reports: [{ level: 'error', path: 'pack', message: 'file exceeds 2 MiB' }] }
  const parsed = packSchema.safeParse(raw)
  if (!parsed.success) return { reports: issues(parsed.error, 'pack') }
  const pack = parsed.data
  const reports: Report[] = []
  const seen = new Set<string>()
  pack.rooms.forEach((r, i) => {
    const at = `pack.rooms[${i}]`
    if (seen.has(r.id)) reports.push({ level: 'error', path: `${at}.id`, message: `duplicate room ${r.id}` })
    seen.add(r.id)
    const target = slot.exec(r.id)
    if (!target) {
      reports.push({
        level: 'error',
        path: `${at}.id`,
        message: 'only lesson and trial slots of circles II–IX may be replaced',
      })
      return
    }
    const own = base.rooms[r.id]
    if (own && (own.world !== r.world || own.role !== r.role || own.height !== r.height))
      reports.push({ level: 'error', path: at, message: 'world, role and height must match the replaced room' })
    checkRoom(r, base.catalog, reports, at)
    if (own) {
      const gate = own.platforms.filter((p) => p.mat === 'gate' || p.mat === 'iceGate')
      const mine = r.platforms.filter((p) => p[3] === 'gate' || p[3] === 'iceGate')
      if (gate.length !== mine.length || gate.some((g, j) => mine[j]?.[1] !== g.y || mine[j]?.[2] !== g.w))
        reports.push({ level: 'error', path: `${at}.platforms`, message: 'gate rules must match the replaced room' })
      const bells = own.props.filter((p) => p.kind === 'bell').length
      if (r.props.filter((p) => p[0] === 'bell').length !== bells)
        reports.push({ level: 'error', path: `${at}.props`, message: 'the tether bell must be kept' })
    }
    if (r.props.some((p) => ['memory', 'altar', 'shrine', 'reaperGate', 'broker', 'forge'].includes(p[0])))
      reports.push({ level: 'error', path: `${at}.props`, message: 'protected props cannot be added by a pack' })
    const top = r.platforms[0]
    if (!top || Math.abs(top[0]) - top[2] / 2 > 0 || top[1] < -8)
      reports.push({ level: 'error', path: `${at}.platforms[0]`, message: 'the entry shelf must cover the centre' })
  })
  return reports.some((r) => r.level === 'error') ? { reports } : { pack, reports }
}

export interface BaseInput { catalog: unknown; rooms: unknown; moves: unknown } // prettier-ignore

export function loadContent(base: BaseInput, packs: Pack[] = []): Content {
  const reports: Report[] = []
  const cat = catalogSchema.safeParse(base.catalog)
  const lib = roomsSchema.safeParse(base.rooms)
  const mov = movesSchema.safeParse(base.moves)
  if (!cat.success) reports.push(...issues(cat.error, 'catalog'))
  if (!lib.success) reports.push(...issues(lib.error, 'rooms'))
  if (!mov.success) reports.push(...issues(mov.error, 'moves'))
  if (!cat.success || !lib.success || !mov.success) throw new ContentError(reports)
  const catalog = cat.data
  const err = (path: string, message: string) => reports.push({ level: 'error', path, message })
  const rooms: Record<string, Room> = {}
  lib.data.rooms.forEach((r, i) => {
    if (rooms[r.id]) err(`rooms[${i}].id`, `duplicate room ${r.id}`)
    checkRoom(r, catalog, reports, `rooms[${i}]`)
    rooms[r.id] = normalizeRoom(r)
  })
  for (const id of [...lib.data.campaign, ...lib.data.quantum.flat(), lib.data.optional])
    if (!rooms[id]) err('routes', `unknown room ${id}`)
  catalog.bosses.forEach((b, i) => {
    if (b.phases.length !== b.thresholds.length + 1) err(`bosses[${i}].thresholds`, 'phase count mismatch')
    b.phases.forEach((ph, j) =>
      ph.forEach((k, n) => {
        if (!catalog.attacks[k]) err(`bosses[${i}].phases[${j}][${n}]`, `unknown move ${k}`)
      }),
    )
  })
  const moves: Record<string, Move> = {}
  for (const m of mov.data.moves) moves[m.key] = m
  mov.data.moves.forEach((m, i) => {
    if (m.pulses !== m.pulseOffsets.length) err(`moves[${i}].pulseOffsets`, 'pulse count mismatch')
    for (const n of m.chainOnHit) if (!moves[`${m.weapon}.${n}`]) err(`moves[${i}].chainOnHit`, `unknown move ${n}`)
  })
  mov.data.routes.forEach((r, i) => {
    for (const s of r.steps) if (!moves[s]) err(`routes[${i}].steps`, `unknown move ${s}`)
  })
  if (reports.some((r) => r.level === 'error')) throw new ContentError(reports)
  const c: Content = {
    catalog,
    rooms,
    campaign: lib.data.campaign,
    quantum: lib.data.quantum,
    optional: lib.data.optional,
    worlds: byId(catalog.worlds.map((w) => (w.id === 'surface' ? { ...w, title: 'Village Bridge' } : w))),
    enemies: byId(catalog.enemies),
    bosses: byId(catalog.bosses),
    attacks: catalog.attacks,
    weapons: byId(catalog.weapons) as Record<WeaponId, WeaponDef>,
    moves,
    routes: mov.data.routes,
    locomotion: mov.data.locomotion,
    packs: {},
    revision: '',
    reports,
  }
  for (const p of [...packs].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    for (const r of p.rooms) {
      const id = `${p.id}/${r.id}`
      c.rooms[id] = { ...normalizeRoom(r), id }
      ;(c.packs[r.id] ??= []).push(id)
    }
  }
  for (const k in c.packs) c.packs[k]!.sort()
  c.revision = digest({ catalog, rooms: base.rooms, moves: base.moves, packs: packs.map((p) => p) })
  return c
}

export class ContentError extends Error {
  reports: Report[]
  constructor(reports: Report[]) {
    super(reports.map((r) => `${r.path}: ${r.message}`).join('\n'))
    this.reports = reports
  }
}
