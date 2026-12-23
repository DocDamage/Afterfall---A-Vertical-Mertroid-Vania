/** Types for the supplied module, which is kept byte for byte. */
import type { AfterfallSound } from './afterfall.js'

export interface LivingCue { bpm: number; loopEnd: number; files: string[]; gain: number } // prettier-ignore
export interface LivingBank {
  manifest: { audio: { music: Record<string, LivingCue>; effects: Record<string, { file: string; frames: number }> } }
  stop(): void
  mix(levels: number[]): void
  environment(underwater: boolean, hall: boolean): void
  play(id: string, levels?: number[]): Promise<void>
  effect(id: string, pan?: number): Promise<boolean>
}
export function createLiving(bank: AfterfallSound, root?: string): Promise<LivingBank>
type Picture = CanvasImageSource & { width: number; height: number }
export function drawScene(g: CanvasRenderingContext2D, im: Picture, w: number, h: number, clock: number, id: string, num: number, low?: boolean): void // prettier-ignore
export function drawTitle(g: CanvasRenderingContext2D, img: Picture, w: number, h: number, stage: number, tick: number, sprite: (id: string, x: number, y: number) => void): void // prettier-ignore
