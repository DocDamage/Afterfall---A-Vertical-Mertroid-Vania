import { z } from 'zod'
import { ACTIONS, type Action } from '../input/frame.ts'

const level = z.number().int().min(0).max(100)
const code = z.string().max(24).regex(/^[A-Za-z0-9]*$/) // prettier-ignore
export const MENU = ['confirm', 'back', 'prev', 'next'] as const
export type MenuAction = (typeof MENU)[number]
export type Bind = [string, string, string]
const bind = z.tuple([code, code, code])

/** Two keyboard codes, then one gamepad control, for each gameplay action. */
export const GAME_BINDS: Record<Action, Bind> = {
  left: ['KeyA', 'ArrowLeft', 'DLeft'],
  right: ['KeyD', 'ArrowRight', 'DRight'],
  up: ['KeyW', 'ArrowUp', 'DUp'],
  down: ['KeyS', 'ArrowDown', 'DDown'],
  jump: ['Space', '', 'A'],
  strike: ['KeyJ', 'KeyZ', 'X'],
  dash: ['ShiftLeft', 'KeyK', 'RT'],
  hook: ['KeyL', 'KeyC', 'RB'],
  super: ['KeyQ', '', 'LT'],
  interact: ['KeyE', '', 'Y'],
  loadout: ['Tab', '', 'View'],
  map: ['KeyM', '', 'LB'],
  pause: ['Escape', 'F1', 'Start'],
}
export const MENU_BINDS: Record<MenuAction, Bind> = {
  confirm: ['Enter', 'Space', 'A'],
  back: ['Escape', 'Backspace', 'B'],
  prev: ['PageUp', '', 'LB'],
  next: ['PageDown', '', 'RB'],
}
const shape = <K extends string>(d: Record<K, Bind>) =>
  z.strictObject(Object.fromEntries(Object.keys(d).map((k) => [k, bind])) as unknown as Record<K, typeof bind>)

export const settingsSchema = z.strictObject({
  master: level,
  music: level,
  effects: level,
  ambience: level,
  mute: z.boolean(),
  captions: z.boolean(),
  musicCues: z.boolean(),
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
  rate: z.union([z.literal(100), z.literal(85), z.literal(70)]),
  half: z.boolean(),
  packs: z.array(z.string().max(80)).max(32),
  game: shape(GAME_BINDS),
  menu: shape(MENU_BINDS),
})
export type Settings = z.infer<typeof settingsSchema>

const copy = <K extends string>(d: Record<K, Bind>) =>
  Object.fromEntries(Object.entries<Bind>(d).map(([k, v]) => [k, [...v]])) as Record<K, Bind>
export const defaults = (calm = false): Settings => ({
  master: 80, music: 70, effects: 85, ambience: 70, mute: false, captions: true, musicCues: false, quality: 'high', fps: 0, fullscreen: false,
  text: 100, contrast: false, calm, shake: 40, flash: 30, glideToggle: false, autoAim: true, rate: 100, half: false, packs: [],
  game: copy(GAME_BINDS), menu: copy(MENU_BINDS),
}) // prettier-ignore

/** Keeps every recognizable value and replaces the rest with defaults. */
export function mendSettings(raw: unknown, calm = false): Settings {
  const out = defaults(calm) as Record<string, unknown>
  if (raw && typeof raw === 'object')
    for (const [k, s] of Object.entries(settingsSchema.shape)) {
      const v = (s as z.ZodType).safeParse((raw as Record<string, unknown>)[k])
      if (v.success) out[k] = v.data
    }
  return out as Settings
}

export type Context = 'game' | 'menu'
export interface Clash { action: string; slot: number } // prettier-ignore
/** Finds another action in the same context that already uses a control. */
export function clash(s: Settings, ctx: Context, action: string, slot: number, code: string): Clash | null {
  if (!code) return null
  const table = s[ctx] as Record<string, Bind>
  for (const [a, b] of Object.entries(table))
    for (let i = 0; i < 3; i++) if (b[i] === code && !(a === action && i === slot)) return { action: a, slot: i }
  return null
}
/** Assigns a control. With `swap`, the displaced action receives the old one. */
export function assign(s: Settings, ctx: Context, action: string, slot: number, code: string, swap: boolean): boolean {
  const table = s[ctx] as Record<string, Bind>
  const mine = table[action]!
  const hit = clash(s, ctx, action, slot, code)
  if (hit && !swap) return false
  if (!code && !mine.some((c, i) => i !== slot && c) && ['confirm', 'back', 'pause'].includes(action)) return false
  const old = mine[slot]!
  if (hit) table[hit.action]![hit.slot] = old
  mine[slot] = code
  return true
}
export const GAIN = (v: number) => (v / 100) ** 2
export { ACTIONS }
