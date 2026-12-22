/** Types for the supplied module, which is kept byte for byte. */
export interface MotionFrame { page: number; rect: [number, number, number, number]; pivot: [number, number]; sockets: Record<string, [number, number]> } // prettier-ignore
export interface MotionClip { frames: string[]; fps: number; loop: boolean; phases?: number[]; ticks?: number[] } // prettier-ignore
export interface MotionSheet { cell: number; pages: string[]; frames: Record<string, MotionFrame>; clips: Record<string, MotionClip>; pixelsPerUnit: number; height?: number } // prettier-ignore
export interface Rig {
  id: string
  rig: MotionSheet
  pages: HTMLImageElement[]
  sample(clip: string, time: number, ticks?: number[]): { f: MotionFrame; i: number }
  draw(g: CanvasRenderingContext2D, clip: string, age: number, x: number, y: number, scale?: number, sign?: number, ticks?: number[] | null, attach?: string | null): { sockets: Record<string, [number, number]>; i: number } // prettier-ignore
}
export function frameIndex(clip: MotionClip, age: number, ticks?: number[]): number
export function loadRig(id: string, root?: string, only?: string[] | null): Promise<Rig>
export function drawCourier(g: CanvasRenderingContext2D, body: Rig, form: Rig | null, clip: string, age: number, x: number, y: number, s?: number, dir?: number, ticks?: number[], clock?: number): void // prettier-ignore
export class Cloth {
  nodes: number[][]
  constructor(n: number, length: number, color: string)
  reset(x: number, y: number, dir?: number): void
  update(dt: number, x: number, y: number, dir?: number, wall?: (a: number, b: number) => [number, number], low?: boolean): void // prettier-ignore
  draw(g: CanvasRenderingContext2D, width: number): void
}
export function secondary(scale?: number): [Cloth, Cloth, Cloth]
export function bend(distance: number, ticksSinceTouch: number): number
