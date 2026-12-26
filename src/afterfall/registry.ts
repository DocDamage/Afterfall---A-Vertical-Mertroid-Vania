import { z } from 'zod'
import { baseContent } from '../content/base.ts'
import { digest } from '../content/hash.ts'
import type { Content, Room, WeaponDef } from '../content/load.ts'
import { materials, type Move, type Pack, type WeaponId } from '../content/schema.ts'
import { hooks } from './hooks.ts'
import { D, techniques } from './kit/rules.ts'
import { annexes, arenas, climbs, previewPack, worlds, type Room as KitRoom } from './kit/rooms.ts'

/** Raised whenever a rule change makes older expansion recordings differ. */
export const RULES = 1
const text = z.string().min(1).max(400)
const id = z.string().regex(/^[a-z][a-z0-9]{1,23}$/)
const tick = z.number().int().min(0).max(4000)
const real = z.number().finite()

/** Strict decoder for the expansion catalog. The base schema is not involved. */
export const catalog = z.strictObject({
  schema: z.literal(1),
  hz: z.literal(120),
  branches: z
    .array(
      z.strictObject({
        id, from: id, name: text, need: z.enum(['frost', 'draft', 'drain', 'weight', 'chain', 'ink', 'cut', 'truth']), source: id, to: id,
        rescue: text, job: text, facility: text, puzzle: text, token: text, memory: text, decision: text, left: text, right: text,
      }), // prettier-ignore
    )
    .length(9),
  weapons: z
    .array(
      z.strictObject({
        id, name: text, visual: text, damage: real.positive(), windup: tick.positive(), active: tick.positive(), recovery: tick.positive(),
        reach: real.positive().max(12), attack: text, launcher: text, plunge: text, skill: text, super: text,
      }), // prettier-ignore
    )
    .length(8),
  forms: z.array(z.strictObject({ id, name: text, look: text, advantage: text, price: text })).length(7),
  events: z.array(z.strictObject({ id, name: text, warning: text, effect: text, goal: text, reward: text })).length(7),
  modes: z.array(z.strictObject({ id, name: text, need: id, rules: text, finish: text, title: text })).length(10),
  quantum: z
    .array(
      z.strictObject({
        id, law: text, power: text, use: text, tell: text, name: text, art: text,
        rule: z.enum(['fold', 'branch', 'scale', 'law', 'void', 'clock', 'life', 'paint', 'memory', 'watch']),
      }), // prettier-ignore
    )
    .length(10),
  bosses: z
    .array(
      z.strictObject({
        id, name: text, art: text, world: id, hp: real.positive(), phases: z.array(text).length(3), moves: z.array(id).length(3),
        unlock: text, technique: text,
      }), // prettier-ignore
    )
    .length(8),
  patterns: z
    .array(
      z.strictObject({
        id, tell: tick.positive(), active: tick.positive(), recovery: tick.positive(), damage: tick.max(6),
        kind: z.enum(['parry', 'path', 'lane', 'wave', 'lanes', 'mark', 'force', 'cone', 'arc', 'ring', 'summon', 'zone', 'read', 'orbit', 'still']),
        action: text, response: text,
      }), // prettier-ignore
    )
    .length(18),
})
const roomShape = z.strictObject({
  id: z.string().regex(/^[a-z0-9.]{3,40}$/),
  world: id,
  role: z.enum(['shaft', 'quantum', 'boss']),
  height: real.min(8).max(96),
  shaftHalfWidth: z.literal(14),
  platforms: z.array(z.tuple([real, real, real.positive(), z.enum(materials)])).min(1).max(96),
  props: z.array(z.tuple([z.enum(['entry', 'lantern', 'hook', 'bell', 'memory', 'exit']), real, real])).max(96),
  spawns: z.array(z.union([z.tuple([z.string(), real, real]), z.tuple([z.string(), real, real, z.string()])])).max(32),
  hazards: z
    .array(z.union([z.tuple([z.literal('bile'), real, real, real.positive()]), z.tuple([z.enum(['wind', 'flame']), real, real, real.positive(), real.positive()]), z.tuple([z.enum(['wind', 'flame']), real, real, real.positive(), real.positive(), real])]))
    .max(16),
}) // prettier-ignore

/** Throws one readable list of everything wrong with the expansion data. */
export function decode(raw: unknown, rooms: readonly unknown[], base: Content): typeof D {
  const bad: string[] = []
  const note = (at: string, e: z.ZodError) =>
    bad.push(...e.issues.slice(0, 12).map((i) => `${at}.${i.path.join('.')}: ${i.message}`))
  const c = catalog.safeParse(raw)
  if (!c.success) note('catalog', c.error)
  else {
    const d = c.data
    const uniq = (what: string, xs: string[]) => {
      for (const x of xs) if (xs.indexOf(x) !== xs.lastIndexOf(x) && !bad.includes(`${what}: duplicate ${x}`)) bad.push(`${what}: duplicate ${x}`)
    } // prettier-ignore
    for (const k of ['branches', 'weapons', 'forms', 'events', 'modes', 'quantum', 'bosses', 'patterns'] as const)
      uniq(k, (d[k] as { id: string }[]).map((x) => x.id)) // prettier-ignore
    const pats = new Set(d.patterns.map((p) => p.id))
    const places = new Set(['station', ...d.quantum.map((q) => q.id)])
    for (const b of d.bosses) {
      for (const m of b.moves) if (!pats.has(m)) bad.push(`bosses.${b.id}: unknown pattern ${m}`)
      if (!places.has(b.world)) bad.push(`bosses.${b.id}: unknown world ${b.world}`)
    }
    for (const b of d.branches)
      for (const w of [b.from, b.to, b.source])
        if (!base.rooms[`${w}.lesson`] || !base.rooms[`${w}.vault`]) bad.push(`branches.${b.id}: unknown circle ${w}`)
    for (const w of d.weapons) if (w.id in base.weapons) bad.push(`weapons: ${w.id} replaces an original`)
  }
  const seen = new Set<string>()
  for (const [i, r] of rooms.entries()) {
    const p = roomShape.safeParse(r)
    if (!p.success) {
      note(`rooms[${i}]`, p.error)
      continue
    }
    const q = p.data
    const at = `rooms.${q.id}`
    if (seen.has(q.id) || base.rooms[q.id]) bad.push(`${at}: duplicate room`)
    seen.add(q.id)
    const holds = (x: number, y: number) => q.platforms.some(([cx, cy, w]) => cy === y && Math.abs(x - cx) <= w / 2)
    for (const [x, y, w] of q.platforms)
      if (Math.abs(x) + w / 2 > 14 || y >= 0 || y <= -q.height) bad.push(`${at}: a shelf lies outside the shaft`)
    for (const [k, x, y] of q.props) {
      if (Math.abs(x) > 14 || y > 0 || y < -q.height) bad.push(`${at}: ${k} lies outside the room`)
      if (['entry', 'bell', 'memory', 'exit'].includes(k) && !holds(x, y)) bad.push(`${at}: ${k} has no support`)
    }
    if (q.props.filter((x) => x[0] === 'entry').length !== 1) bad.push(`${at}: needs one entry`)
    const doors = q.props.filter((x) => ['entry', 'exit'].includes(x[0]))
    for (let a = 0; a < doors.length; a++)
      for (let b = a + 1; b < doors.length; b++)
        if (Math.hypot(doors[a]![1] - doors[b]![1], doors[a]![2] - doors[b]![2]) < 2) bad.push(`${at}: protected exits overlap`)
    for (const s of q.spawns) if (s[0] !== 'boss' && !base.enemies[s[0]]) bad.push(`${at}: unknown actor ${s[0]}`)
  } // prettier-ignore
  if (bad.length) throw new Error(`The expansion data was refused.\n${bad.join('\n')}`)
  return raw as typeof D
}

const room = (r: KitRoom | (typeof arenas)[number]): Room => ({
  id: r.id,
  world: r.world,
  role: r.role as Room['role'],
  height: r.height,
  platforms: r.platforms.map(([x, y, w, mat]) => ({ x, y, w, mat }) as Room['platforms'][number]),
  // The line on the lower shelf is a story object here. It must not count as one of the original memories.
  props: r.props.map(([kind, x, y]) => ({ kind: kind === 'memory' ? 'line' : kind, x, y }) as Room['props'][number]),
  spawns: r.spawns.map((s) => ({ kind: s[0], x: s[1], y: s[2], tag: String((s as unknown[])[3] ?? 'optional') }) as Room['spawns'][number]),
  hazards: r.hazards.map((h) => ({ kind: h[0], x: h[1], y: h[2], w: h[3], h: Number(h[4] ?? 0.6), dir: Number(h[5] ?? 1) }) as Room['hazards'][number]),
  loz: [],
}) // prettier-ignore

/** The Last Station, 48 by 22 units with a floor and a loft. */
const hub: Room = {
  id: 'station', world: 'station', role: 'sanctuary', height: 22,
  platforms: [{ x: 0, y: -18, w: 48, mat: 'rest' }, { x: 0, y: -11, w: 42, mat: 'stone' }],
  props: [{ kind: 'entry', x: 0, y: -18 }], spawns: [], hazards: [], loz: [],
} // prettier-ignore

/** Flat practice floor with one shelf, one hook and one lantern. */
const ring: Room = {
  id: 'training', world: 'station', role: 'shaft', height: 20,
  platforms: [{ x: 0, y: -17, w: 28, mat: 'gate' }, { x: -8, y: -11, w: 9, mat: 'stone' }],
  props: [{ kind: 'entry', x: 0, y: -17 }, { kind: 'hook', x: 3, y: -8 }, { kind: 'lantern', x: 8, y: -12 }], spawns: [], hazards: [], loz: [],
} // prettier-ignore

const PALETTES: Record<string, [string, string, string, string, string, string]> = {
  station: ['#121A2A', '#2A3A4F', '#6F7F86', '#F0D9A6', '#FFF1C9', '#D79345'],
  mobius: ['#0E1D3D', '#27457C', '#7F9CC6', '#EFE3C6', '#FFF5D6', '#C99042'],
  garden: ['#1A2622', '#3A5346', '#86A48A', '#D9E3B4', '#FFF2C6', '#B8514A'],
  fractal: ['#1A1130', '#3C2766', '#7E5BB5', '#CBB2F2', '#E8F4FF', '#5FA9E8'],
  library: ['#1D140F', '#473020', '#8C6239', '#E2BE86', '#FFEBC2', '#D98A35'],
  negative: ['#0B1428', '#22345A', '#7D8FB1', '#E9E6D8', '#FFFFF4', '#A9C4D8'],
  clock: ['#1C1830', '#403762', '#8475AC', '#D9C3E6', '#FFEFD0', '#B87A3C'],
  nursery: ['#13261C', '#2C5237', '#6FA35F', '#F2C79C', '#FFEFC4', '#EDB44A'],
  color: ['#1A1A1C', '#3B3B40', '#808086', '#CFCFD2', '#F6F6F2', '#C9453C'],
  dream: ['#151C35', '#2F3C66', '#7484B4', '#E4D5C4', '#FFF0CE', '#C6502F'],
  observer: ['#0D0B22', '#262050', '#5B4C99', '#C9A94E', '#FFE9A6', '#8E6BE0'],
}
const BPM: Record<string, number> = { station: 80, mobius: 90, garden: 80, fractal: 120, library: 75, negative: 60, clock: 120, nursery: 72, color: 96, dream: 100, observer: 60 } // prettier-ignore
const TITLES: Record<string, string> = { station: 'Between the stairs', mobius: 'One surface', garden: 'Two seasons', fractal: 'The smaller room', library: 'Rules in ink', negative: 'The outlined reef', clock: 'Uneven hours', nursery: 'Bud, leaf and ring', color: 'Three drops', dream: 'What the loom recalls', observer: 'The open eye' } // prettier-ignore

/** The two practice routes per new weapon from chapter 02. */
const ROUTES = D.weapons.flatMap((w, i) => {
  const next = D.weapons[(i + 1) % D.weapons.length]!
  return [
    { weapon: w.id, name: `${w.launcher} into ${next.attack}`, steps: [`${w.id}.launch`, `${w.id}.open`, `${w.id}.pogo`, `${next.id}.open`] },
    { weapon: w.id, name: `${w.skill} into ${w.super}`, steps: [`${w.id}.open`, `${w.id}.skill`, `${w.id}.super`] },
  ]
}) // prettier-ignore

/** Adds the expansion to a base library without changing anything that the base refers to. */
export function extend(base: Content): Content {
  const all = [...annexes.map((a) => a.room), ...worlds.flatMap((w) => w.rooms), ...climbs, ...arenas]
  const d = decode(D, all, base)
  const rooms: Record<string, Room> = { ...base.rooms, station: hub, training: ring }
  for (const r of all) rooms[r.id] = room(r)
  const weapons = { ...base.weapons }
  const moves: Record<string, Move> = { ...base.moves }
  for (const w of d.weapons) {
    const mine = techniques.filter((t) => t.weapon === w.id)
    weapons[w.id as WeaponId] = {
      id: w.id, name: w.name, cost: 0, damage: w.damage, windActiveRecovery: [w.windup, w.active, w.recovery], reach: w.reach,
      width: mine[0]!.width, pogoDamage: 1, freeze: w.damage >= 40 ? 8 : w.damage >= 20 ? 4 : 3, super: w.super,
    } as unknown as WeaponDef // prettier-ignore
    for (const t of mine) {
      const verb = t.key.split('.')[1]!
      moves[t.key] = {
        key: t.key, label: t.name, weapon: w.id, id: verb, input: verb, damageFactor: t.damage / w.damage, applyPogoModifier: verb === 'pogo',
        pulses: verb === 'super' ? 3 : 1, pulseOffsets: verb === 'super' ? [0, Math.floor(t.active / 3), Math.floor((2 * t.active) / 3)] : [0],
        windup: t.windup, active: t.active, recovery: t.recovery, reach: t.reach, width: t.width,
        effect: verb === 'skill' ? 'skill' : t.effect, staggerTicks: verb === 'launch' ? 36 : 18, chainOnHit: [], cancelFrom: t.windup + t.active,
        cancelThrough: t.windup + t.active + 13,
      } as unknown as Move // prettier-ignore
    }
  }
  const world = (id: string, name: string) => ({
    id, name, title: TITLES[id]!, palette: PALETTES[id]!, bpm: BPM[id]!, gravity: 1,
  }) // prettier-ignore
  const C: Content = {
    ...base,
    rooms,
    weapons,
    moves,
    routes: [...base.routes, ...ROUTES.map((r) => ({ ...r, preview: '' }))],
    worlds: { ...base.worlds, station: world('station', 'The Last Station') },
    bosses: { ...base.bosses },
    x: hooks,
  }
  for (const q of d.quantum) C.worlds[q.id] = world(q.id, q.name)
  for (const b of d.bosses)
    C.bosses[`hidden.${b.id}`] = {
      id: `hidden.${b.id}`,
      name: b.id === 'courier' ? 'The First Conscript' : b.name,
      hp: b.hp,
      thresholds: [0.65, 0.3],
      drop: 0,
      phases: [b.moves, b.moves, b.moves],
    }
  C.revision = digest({ base: base.revision, rules: RULES, catalog: D, techniques, rooms: all, station: hub, ring }) // prettier-ignore
  return C
}

/** Lessons of the optional pack. It is switched off unless the player turns it on. */
export const lessonPack = previewPack as unknown as Pack
export const fullContent = (packs: Pack[] = []): Content => extend(baseContent(packs))
