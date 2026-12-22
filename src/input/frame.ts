/** Bit order is part of the replay format. */
export const BIT = {
  left: 1, right: 2, up: 4, down: 8, jump: 16, strike: 32, dash: 64, hook: 128, super: 256, interact: 512, loadout: 1024,
  map: 2048, pause: 4096,
} as const // prettier-ignore
export type Action = keyof typeof BIT
export const ACTIONS = Object.keys(BIT) as Action[]

export interface InputFrame {
  tick: number
  /** Signed 8-bit axes, right and up positive. */
  x: number
  y: number
  held: number
  pressed: number
  released: number
}
export const idle = (tick = 0): InputFrame => ({ tick, x: 0, y: 0, held: 0, pressed: 0, released: 0 })

/** Builds edges from successive held masks. */
export function frameFrom(tick: number, held: number, prior: number, x?: number, y?: number): InputFrame {
  const ax = x ?? (held & BIT.right ? 127 : 0) - (held & BIT.left ? 127 : 0)
  const ay = y ?? (held & BIT.up ? 127 : 0) - (held & BIT.down ? 127 : 0)
  return { tick, x: ax, y: ay, held, pressed: held & ~prior, released: prior & ~held }
}
