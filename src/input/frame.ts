/** Bit order is part of the replay format. */
export const BIT = {
  left: 1, right: 2, up: 4, down: 8, jump: 16, strike: 32, dash: 64, hook: 128, super: 256, interact: 512, loadout: 1024,
  map: 2048, pause: 4096, swap: 8192, transform: 16384, ability: 32768, execute: 65536, photo: 131072, leisure: 262144,
  heavy: 524288, art: 1048576, travel: 2097152, cycle: 4194304, overdrive: 8388608, finish: 16777216, power: 33554432, stride: 67108864,
  parry: 134217728, near: 268435456, far: 536870912, flood: 1073741824,
} as const // prettier-ignore
export type Action = keyof typeof BIT
export const ACTIONS = Object.keys(BIT) as Action[]
/** Actions that only the expansion answers. */
export const EXTRA_ACTIONS: readonly Action[] = ['swap', 'transform', 'ability', 'execute', 'photo', 'leisure']
/** Actions of the Unbound layer. Other descents ignore them. */
export const UNBOUND_ACTIONS: readonly Action[] = [
  'heavy',
  'art',
  'travel',
  'cycle',
  'overdrive',
  'finish',
  'power',
  'stride',
  'parry',
]
/** Actions of the open shaft: a plane nearer, a plane farther, and the valve. */
export const ABYSS_ACTIONS: readonly Action[] = ['near', 'far', 'flood']
/** A control without a bit of its own. It presses Grapple and Slash together. */
export type Control = Action | 'skill'
export const CONTROLS: readonly Control[] = [...ACTIONS, 'skill']
export const maskOf = (c: Control): number => (c === 'skill' ? BIT.hook | BIT.strike : BIT[c])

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
  return { tick, x: ax, y: ay, held, pressed: (held & ~prior) >>> 0, released: (prior & ~held) >>> 0 }
}
