import { z } from 'zod'
import { ACTIONS, type Control } from '../input/frame.ts'
import type { Bind } from '../input/devices.ts'

const level = z.number().int().min(0).max(100)
const part = /^[A-Za-z0-9]*(\+[A-Za-z0-9]+){0,2}$/
const code = z.string().max(60).regex(part)
export const MENU = ['confirm', 'back', 'prev', 'next'] as const
export type MenuAction = (typeof MENU)[number]
export type { Bind }
// Files from before the second controller slot hold three controls per action.
const bind = z
  .array(code)
  .min(3)
  .max(4)
  .transform((b): Bind => [b[0]!, b[1]!, b[2]!, b[3] ?? ''])

/** Two keyboard codes, then two gamepad controls, for each gameplay action. */
export const GAME_BINDS: Record<Control, Bind> = {
  left: ['KeyA', 'ArrowLeft', 'DLeft', ''],
  right: ['KeyD', 'ArrowRight', 'DRight', ''],
  up: ['KeyW', 'ArrowUp', 'DUp', ''],
  down: ['KeyS', 'ArrowDown', 'DDown', ''],
  jump: ['Space', '', 'A', ''],
  strike: ['KeyJ', 'KeyZ', 'X', 'LB+RB+X'],
  dash: ['ShiftLeft', 'KeyK', 'RT', ''],
  hook: ['KeyL', 'KeyC', 'RB', ''],
  super: ['KeyQ', '', 'LB+Y', ''],
  interact: ['KeyE', '', 'DUp', ''],
  loadout: ['Tab', '', 'RDown', ''],
  map: ['KeyM', '', 'View', ''],
  pause: ['Escape', 'F1', 'Start', ''],
  swap: ['KeyR', '', 'RS', ''],
  transform: ['KeyT', '', 'LS', ''],
  ability: ['KeyG', '', 'LB+RB', ''],
  execute: ['KeyF', '', 'DUp', ''],
  photo: ['F8', '', 'LB+Start', ''],
  skill: ['KeyV', '', '', ''],
  // V already belongs to the weapon skill, so the quiet actions start one key further.
  leisure: ['KeyB', '', 'LB+DRight', ''],
  // LB is the technique modifier. View opens the map without waiting for a release.
  heavy: ['KeyU', '', 'Y', ''],
  art: ['KeyX', '', 'LB+X', ''],
  travel: ['KeyI', '', 'LB+A', ''],
  cycle: ['KeyO', '', 'LB+B', ''],
  overdrive: ['KeyN', '', 'LB+LT', ''],
  finish: ['KeyY', '', 'LB+RS', ''],
  power: ['KeyP', '', 'LB+RT', ''],
  stride: ['Comma', 'ControlLeft', 'B', 'RSide'],
  parry: ['KeyH', '', 'LT', ''],
  // The open shaft. The digits are free, and the directions of the second hand are too.
  near: ['Digit1', '', 'LB+DUp', ''],
  far: ['Digit2', '', 'LB+DDown', ''],
  flood: ['Digit3', '', 'LB+DLeft', ''],
}
/** First choice of the expansion for keys that the original game already uses. The player decides who keeps them. */
export const WANTED: Partial<Record<Control, [slot: number, code: string][]>> = {
  swap: [[0, 'KeyQ']],
  ability: [
    [0, 'KeyE'],
    [2, 'DUp'],
  ],
  execute: [[2, 'DDown']],
}
/** D-pad up can aim and use a nearby object or staggered foe. Stick up stays pure aim. */
export const SHARED: readonly string[] = ['interact', 'execute', 'up']
export const MENU_BINDS: Record<MenuAction, Bind> = {
  confirm: ['Enter', 'Space', 'A', ''],
  back: ['Escape', 'Backspace', 'B', ''],
  prev: ['PageUp', '', 'LB', ''],
  next: ['PageDown', '', 'RB', ''],
}
const copy = <K extends string>(d: Record<K, Bind>) =>
  Object.fromEntries(Object.entries<Bind>(d).map(([k, v]) => [k, [...v]])) as Record<K, Bind>
const together = (a: string, b: string, key: string) =>
  a !== b && SHARED.includes(a) && SHARED.includes(b) && (key === 'DUp' || (a !== 'up' && b !== 'up'))

/** Fills actions that an older file does not know, and never takes a control away from one that it does. */
function table<K extends string>(base: Record<K, Bind>, raw: unknown): Record<K, Bind> {
  const out = copy(base)
  if (!raw || typeof raw !== 'object') return out
  const known = new Set<string>()
  for (const k of Object.keys(base) as K[]) {
    const v = bind.safeParse((raw as Record<string, unknown>)[k])
    if (!v.success) continue
    out[k] = v.data
    known.add(k)
  }
  const used = new Map<string, string>()
  for (const k of known) for (const c of out[k as K]) if (c) used.set(c, k)
  for (const k of Object.keys(base) as K[]) {
    if (known.has(k)) continue
    out[k] = base[k].map((c) => {
      const by = c && used.get(c)
      if (by && !together(by, k, c)) return ''
      if (c) used.set(c, by || k)
      return c
    }) as Bind
  }
  return out
}
const shape = <K extends string>(d: Record<K, Bind>) => z.unknown().transform((v) => table(d, v))

// Preferences of the living world. They carry their own version and never touch a descent.

export const HUD_PARTS = ['hp', 'soul', 'style', 'clock', 'quest', 'map', 'prompts'] as const
export type HudPart = (typeof HUD_PARTS)[number]
/** Colors a player may choose for the three kinds of warning. All of them stay apart for common color vision differences. */
export const SWATCHES = { ivory: '#fff1cf', gold: '#ffdda0', amber: '#ffb347', coral: '#ff7866', rose: '#ff8fb1', violet: '#c79bff', sky: '#8fd0ff', teal: '#55dfd7', lime: '#c8f08a' } as const // prettier-ignore
export type Swatch = keyof typeof SWATCHES
const swatch = z.enum(Object.keys(SWATCHES) as [Swatch, ...Swatch[]])
const size = z.number().int().min(80).max(160)
const odd = z.enum([
  'mobius',
  'garden',
  'fractal',
  'library',
  'negative',
  'clock',
  'nursery',
  'color',
  'dream',
  'observer',
])
const LIVING = {
  v: z.literal(1),
  parts: z.strictObject(Object.fromEntries(HUD_PARTS.map((p) => [p, z.boolean()])) as Record<HudPart, z.ZodBoolean>),
  sizes: z.strictObject(Object.fromEntries(HUD_PARTS.map((p) => [p, size])) as Record<HudPart, typeof size>),
  numbers: z.enum(['off', 'crit', 'all']),
  bars: z.enum(['off', 'aim', 'hurt', 'all']),
  bossBar: z.boolean(),
  /** Painted hearts on their sheet, or the same display drawn with plain signs. */
  look: z.enum(['painted', 'plain']),
  /** Picture behind the title. The village shows every sign of progress. */
  front: z.enum(['gate', 'village']),
  guard: swatch,
  avoid: swatch,
  special: swatch,
  capture: z.boolean(),
  hints: z.enum(['off', 'gentle', 'direct']),
  /** Shade of the last death on its way. */
  shade: z.boolean(),
  /** Own fastest descent as a translucent runner. */
  best: z.boolean(),
  battery: z.boolean(),
  /** Seen story scenes end with one press. */
  seen: z.boolean(),
  heart: level,
  moth: z.boolean(),
  idle: z.boolean(),
  dream: z.boolean(),
  blood: z.boolean(),
  scars: z.boolean(),
  /** Quantum details that were switched off one by one. */
  odd: z.array(odd).max(10),
}
export type LivingSettings = { [K in keyof typeof LIVING]: z.infer<(typeof LIVING)[K]> }
export const livingDefaults = (): LivingSettings => ({
  v: 1, parts: { hp: true, soul: true, style: true, clock: true, quest: true, map: true, prompts: true },
  sizes: { hp: 100, soul: 100, style: 100, clock: 100, quest: 100, map: 100, prompts: 100 }, numbers: 'all', bars: 'all', bossBar: true, look: 'painted', front: 'gate',
  guard: 'ivory', avoid: 'coral', special: 'violet', capture: false, hints: 'gentle', shade: true, best: false, battery: true, seen: true, heart: 70,
  moth: true, idle: true, dream: true, blood: false, scars: true, odd: [],
}) // prettier-ignore
/** Keeps every readable preference of an older or damaged file. */
const livingPart = z.unknown().transform((raw): LivingSettings => {
  const out = livingDefaults() as Record<string, unknown>
  if (raw && typeof raw === 'object')
    for (const [k, s] of Object.entries(LIVING)) {
      const v = (s as z.ZodType).safeParse((raw as Record<string, unknown>)[k])
      if (v.success) out[k] = v.data
    }
  return out as LivingSettings
})

export const settingsSchema = z.strictObject({
  master: level,
  music: level,
  effects: level,
  ambience: level,
  mute: z.boolean(),
  captions: z.boolean(),
  musicCues: z.boolean(),
  /** The forty pieces of the soundtrack lead. Without them every place keeps its older score. */
  ost: z.boolean(),
  quality: z.enum(['low', 'medium', 'high']),
  fps: z.union([z.literal(0), z.literal(30), z.literal(60)]),
  fullscreen: z.boolean(),
  text: z.union([z.literal(100), z.literal(125), z.literal(150)]),
  contrast: z.boolean(),
  calm: z.boolean(),
  shake: level,
  flash: level,
  glideToggle: z.boolean(),
  autoAim: z.boolean(),
  /** Older steps stay valid so a saved choice never changes by itself. */
  rate: z.union([z.literal(100), z.literal(85), z.literal(80), z.literal(70), z.literal(60)]),
  half: z.boolean(),
  packs: z.array(z.string().max(80)).max(32),
  game: shape(GAME_BINDS),
  menu: shape(MENU_BINDS),
  // Added with Afterfall
  dmg: z.union([z.literal(0), z.literal(50), z.literal(75), z.literal(100), z.literal(125)]),
  guard: z.union([z.literal(1), z.literal(1.5), z.literal(2)]),
  ledge: z.union([z.literal(0), z.literal(6), z.literal(12)]),
  repeat: z.boolean(),
  flipX: z.boolean(),
  flipY: z.boolean(),
  dead: z.number().int().min(5).max(40),
  hud: z.number().int().min(80).max(160),
  capSize: z.number().int().min(100).max(200),
  capBox: z.boolean(),
  speaker: z.boolean(),
  parallax: level,
  particles: level,
  rumble: level,
  timer: z.boolean(),
  ghost: z.boolean(),
  scale: z.union([z.literal(0), z.literal(100), z.literal(85), z.literal(70)]),
  locale: z.enum(['en', 'pseudo', 'mirror']),
  living: livingPart,
  // Added with Unbound
  /** Characters keep their full painted detail at every quality level and under every load. */
  crisp: z.boolean(),
  /** Show the name and the control of a technique when it lands for the first time. */
  coach: z.boolean(),
})
export type Settings = z.infer<typeof settingsSchema>

export const defaults = (calm = false): Settings => ({
  master: 80, music: 70, effects: 85, ambience: 70, mute: false, captions: true, musicCues: false, ost: true, quality: 'high', fps: 0, fullscreen: false,
  text: 100, contrast: false, calm, shake: 40, flash: 30, glideToggle: false, autoAim: true, rate: 100, half: false, packs: [],
  game: copy(GAME_BINDS), menu: copy(MENU_BINDS), dmg: 100, guard: 1, ledge: 0, repeat: false, flipX: false, flipY: false, dead: 18, hud: 100,
  capSize: 100, capBox: false, speaker: true, parallax: 100, particles: 100, rumble: 40, timer: false, ghost: false, scale: 0, locale: 'en',
  living: livingDefaults(), crisp: true, coach: true,
}) // prettier-ignore

// Upgrade factory controller layouts only. Even one custom pad binding keeps the entire layout intact.
const previousPad: Partial<Record<Control, string>> = {
  map: 'LB',
  stride: 'LB+LS',
  strike: 'X',
  heavy: 'LB+X',
  interact: 'Y',
  execute: 'Y',
  ability: 'B',
  super: 'LT',
  cycle: 'LB+RB',
  loadout: 'View',
  parry: 'LB+B',
  art: 'LB+RS',
  finish: 'LB+Y',
  leisure: 'LB+View',
}
function upgradePad(game: Settings['game']) {
  const actions = Object.keys(game) as Control[]
  if (
    !actions.every((a) => {
      const [, , primary, secondary] = game[a]
      return (
        (!secondary || (a === 'stride' && secondary === 'RSide')) &&
        (primary === (previousPad[a] ?? GAME_BINDS[a][2]) || (!primary && (a === 'photo' || a === 'leisure')))
      )
    })
  )
    return
  for (const a of actions) {
    game[a][2] = GAME_BINDS[a][2]
    game[a][3] = GAME_BINDS[a][3]
  }
}

/** Keeps every recognizable value and replaces the rest with defaults. */
export function mendSettings(raw: unknown, calm = false): Settings {
  const out = defaults(calm) as Record<string, unknown>
  if (raw && typeof raw === 'object') {
    for (const [k, s] of Object.entries(settingsSchema.shape)) {
      const v = (s as z.ZodType).safeParse((raw as Record<string, unknown>)[k])
      if (v.success) out[k] = v.data
    }
    // Older files only know one kind of damage assist.
    if (!('dmg' in raw) && out.half) out.dmg = 50
  }
  const game = (out as Settings).game
  upgradePad(game)
  if (game.stride[0] === 'Comma' && game.stride[2] === 'LB+LS') {
    if (!game.stride[1] && !Object.values(game).some((b) => b.includes('ControlLeft'))) game.stride[1] = 'ControlLeft'
    if (!game.stride[3]) game.stride[3] = 'RSide'
  }
  return out as Settings
}
/** True when an attempt started now belongs to the assisted records. */
export const assisted = (s: Settings) => s.rate !== 100 || s.dmg < 100 || s.guard > 1 || s.ledge > 0

export type Context = 'game' | 'menu'
export interface Clash { action: string; slot: number } // prettier-ignore
/** Finds another action in the same context that already uses a control. */
export function clash(s: Settings, ctx: Context, action: string, slot: number, code: string): Clash | null {
  if (!code) return null
  const all = s[ctx] as Record<string, Bind>
  for (const [a, b] of Object.entries(all))
    for (let i = 0; i < 4; i++)
      if (b[i] === code && !(a === action && i === slot) && !together(a, action, code)) return { action: a, slot: i }
  return null
}
const vital = (a: string) => ['confirm', 'back', 'pause'].includes(a)
/**
 * Assigns a control. On a clash, `true` or 'swap' hands the old control to the other action, 'replace' leaves that one
 * empty, and `false` refuses. The last Confirm, Back or Pause can never be taken away.
 */
export function assign(s: Settings, ctx: Context, action: string, slot: number, code: string, how: boolean | 'swap' | 'replace'): boolean {
  const all = s[ctx] as Record<string, Bind>
  const mine = all[action]!
  const hit = clash(s, ctx, action, slot, code)
  if (hit && !how) return false
  if (!code && !mine.some((c, i) => i !== slot && c) && vital(action)) return false
  const old = mine[slot]!
  if (hit) {
    const give = how === 'replace' ? '' : old
    const other = all[hit.action]!
    if (!give && vital(hit.action) && !other.some((c, i) => i !== hit.slot && c)) return false
    other[hit.slot] = give
  }
  mine[slot] = code
  return true
} // prettier-ignore
/** Expansion actions with no control on one of the two devices. */
export const unbound = (s: Settings, pad: boolean): Control[] =>
  (['swap', 'transform', 'ability', 'execute'] as Control[]).filter(
    (a) => !(pad ? s.game[a][2] || s.game[a][3] : s.game[a][0] || s.game[a][1]),
  )
export const GAIN = (v: number) => (v / 100) ** 2
export { ACTIONS }
