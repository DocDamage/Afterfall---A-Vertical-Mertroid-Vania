import { z } from 'zod'

const num = z.number().finite()
export const materials = ['stone', 'gate', 'rest', 'iceGate', 'crumble', 'ice'] as const
export const propKinds = [
  'start', 'entry', 'lantern', 'hook', 'cache', 'memory', 'bell', 'ribbon', 'ghost', 'crack', 'altar', 'seal', 'phase',
  'shrine', 'reaperGate', 'bellShell', 'flyPoint', 'observer', 'arch', 'inverter', 'broker', 'forge', 'exit',
] as const // prettier-ignore
export const roles = ['shaft', 'combat', 'boss', 'sanctuary', 'quantum'] as const
export const hazardKinds = ['wind', 'flame', 'current', 'replay', 'bile'] as const

const platform = z.tuple([num, num, num.positive(), z.enum(materials)])
const prop = z.union([
  z.tuple([z.enum(propKinds), num, num]),
  z.tuple([z.enum(propKinds), num, num, z.union([num, z.string().max(48)])]),
])
const spawn = z.union([z.tuple([z.string(), num, num]), z.tuple([z.string(), num, num, z.string().max(48)])])
const hazard = z.union([
  z.tuple([z.literal('bile'), num, num, num.positive()]),
  z.tuple([z.enum(['wind', 'flame', 'current', 'replay']), num, num, num.positive(), num.positive()]),
  z.tuple([z.enum(['wind', 'flame']), num, num, num.positive(), num.positive(), num]),
])

export const roomSchema = z.strictObject({
  id: z.string().min(1).max(64),
  world: z.string(),
  role: z.enum(roles),
  height: num.min(8).max(96),
  shaftHalfWidth: z.literal(14),
  platforms: z.array(platform).min(1).max(96),
  props: z.array(prop).max(96),
  spawns: z.array(spawn).max(32),
  hazards: z.array(hazard).max(16),
})
export type RawRoom = z.infer<typeof roomSchema>

export const roomsSchema = z.strictObject({
  schema: z.literal(1),
  convention: z.string(),
  campaign: z.array(z.string()),
  quantum: z.array(z.array(z.string()).length(6)).length(3),
  optional: z.string(),
  rooms: z.array(roomSchema),
})

const tick = z.number().int().nonnegative()
export const catalogSchema = z.strictObject({
  schema: z.literal(1),
  hz: z.literal(120),
  controls: z.array(z.tuple([z.string(), z.string(), z.string()])),
  controller: z.strictObject({
    bodyWH: z.tuple([num, num]), hp: num, gravity: num, runSpeed: num, groundAcceleration: num, groundBrake: num,
    airAcceleration: num, airBrake: num, fallMax: num, glideMax: num, wallMax: num, jump: num, pogo: num, wallKickX: num,
    wallLock: tick, jumpGrace: tick, jumpBuffer: tick, dashBuffer: tick, dashSpeed: num, dashDuration: tick,
    dashCooldown: tick, grappleRadius: num, grappleSpeed: num, grappleCooldown: tick, grappleMaxTicks: tick,
    dropThroughTicks: tick, parry: tick, invulnerable: tick, damageLock: tick, hitKnockbackXY: z.tuple([num, num]),
    pogoSoul: num, hitSoul: num, killSoul: num,
  }), // prettier-ignore
  weapons: z
    .array(
      z.strictObject({
        id: z.enum(['scythe', 'fangs', 'cleaver', 'whip']),
        name: z.string(),
        cost: num,
        damage: num,
        windActiveRecovery: z.tuple([tick, tick, tick]),
        reach: num,
        width: num,
        pogoDamage: num,
        freeze: tick,
        super: z.string(),
      }),
    )
    .length(4),
  upgrades: z
    .array(z.strictObject({ name: z.string(), base: num, growth: num, max: tick, effect: z.string() }))
    .length(4),
  relics: z
    .array(z.strictObject({ id: tick, name: z.string(), cost: tick, effect: z.string(), unlock: z.string() }))
    .length(12),
  altars: z.array(z.strictObject({ name: z.string(), hp: tick, shards: tick, effect: z.string() })).length(3),
  blessings: z.array(z.tuple([z.string(), tick, z.string()])).length(4),
  worlds: z.array(
    z.strictObject({
      id: z.string(),
      name: z.string(),
      title: z.string(),
      palette: z.array(z.string().regex(/^#[0-9A-F]{6}$/)).length(6),
      bpm: num,
      gravity: num,
    }),
  ),
  enemies: z.array(
    z.strictObject({
      id: z.string(), hp: num, damage: num, drop: num, attack: z.string(), tell: tick, active: tick, recovery: tick,
    }), // prettier-ignore
  ),
  bosses: z.array(
    z.strictObject({
      id: z.string(),
      name: z.string(),
      hp: num,
      thresholds: z.array(num),
      drop: num,
      phases: z.array(z.array(z.string()).min(1)).min(1),
    }),
  ),
  attacks: z.record(
    z.string(),
    z.strictObject({
      tell: tick.positive(),
      active: tick.positive(),
      recovery: tick.positive(),
      damage: tick,
      parry: z.boolean(),
      behavior: z.string(),
    }),
  ),
})
export type Catalog = z.infer<typeof catalogSchema>
export type BaseWeapon = Catalog['weapons'][number]['id']
/** Hidden relics of the Unbound layer, in the order of the undercrofts. The last one waits at the first door. */
export const RELICS = [
  'unwritten', 'serpent', 'devourer', 'midas', 'leviathan', 'prophet', 'labyrinth', 'double', 'zero', 'paradox', 'letter', 'scarf',
] as const // prettier-ignore
export type RelicWeapon = (typeof RELICS)[number]
/** The strict base schema keeps four weapons. Expansion weapons are decoded separately. */
export type WeaponId =
  | BaseWeapon | 'greatsword' | 'spear' | 'bells' | 'grimoire' | 'gauntlets' | 'thread' | 'hourglass' | 'razor'
  | RelicWeapon // prettier-ignore

export const moveSchema = z.looseObject({
  key: z.string(),
  label: z.string(),
  weapon: z.enum(['scythe', 'fangs', 'cleaver', 'whip']),
  id: z.string(),
  input: z.string(),
  damageFactor: num,
  applyPogoModifier: z.boolean(),
  pulses: tick,
  pulseOffsets: z.array(tick),
  windup: tick,
  active: tick,
  recovery: tick,
  reach: num,
  width: num,
  effect: z.string(),
  staggerTicks: tick,
  chainOnHit: z.array(z.string()),
  cancelFrom: tick,
  cancelThrough: tick,
})
export type Move = z.infer<typeof moveSchema>
export const movesSchema = z.looseObject({
  schema: z.literal(1),
  hz: z.literal(120),
  moves: z.array(moveSchema).length(60),
  routes: z.array(z.looseObject({ weapon: z.string(), name: z.string(), steps: z.array(z.string()) })).length(48),
  locomotion: z.array(z.looseObject({ id: z.string(), input: z.string(), action: z.string(), exit: z.string() })),
})

export const packSchema = z.strictObject({
  schema: z.literal(1),
  id: z.string().regex(/^[a-z][a-z0-9-]{0,47}$/),
  version: z.string().max(32),
  rooms: z.array(roomSchema).min(1).max(64),
})
export type Pack = z.infer<typeof packSchema>
