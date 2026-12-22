/** Types for the supplied module, which is kept byte for byte. */
export type Mood = 'neutral' | 'doubt' | 'relief'
export interface Panel { path: string; ticks: number; choice?: string } // prettier-ignore
export interface Card extends Panel { id: string; elapsed: number; progress: number } // prettier-ignore
export interface Actor { img: HTMLImageElement; id: string; mood: Mood; talking: boolean } // prettier-ignore
export const cast: string[]
export function portrait(g: CanvasRenderingContext2D, img: CanvasImageSource, key: string, mood: Mood, left: number, top: number, width: number, height: number, tick: number, talking: boolean, mirror?: boolean): void // prettier-ignore
export function cinemaSequence(choices: Record<string, number>, ending?: string): string[]
export function panelAt(book: Record<string, Panel>, sequence: string[], age: number): Card | null
export function illustrate(g: CanvasRenderingContext2D, card: Card, im: HTMLImageElement, w: number, h: number, clock: number, low?: boolean): void // prettier-ignore
export function dialogue(g: CanvasRenderingContext2D, actors: Actor[], width: number, height: number, tick: number): void // prettier-ignore
