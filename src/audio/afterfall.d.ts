/** Types for the supplied module, which is kept byte for byte. */
export interface Cue { id: string; bpm: number; gain: number; frames: number; loopStart: number; loopEnd: number; stems: Record<string, string>; title?: string } // prettier-ignore
export interface Fx { path: string; bus: string; caption?: string; symbol?: string } // prettier-ignore
export interface Heard { text: string; symbol: string; direction: 'left' | 'right' | 'center' } // prettier-ignore
export type AfBus = 'master' | 'music' | 'effects' | 'ambience' | 'speech' | 'warning' | 'duck' | 'silence' | 'rumble'
export class AfterfallSound {
  ctx: AudioContext
  score: Cue[]
  fx: Record<string, Fx>
  buses: Record<string, GainNode>
  cache: Map<string, Promise<AudioBuffer>>
  voices: { node: AudioBufferSourceNode; rank: number }[]
  current: { cue: Cue; start: number; tracks: { source: AudioBufferSourceNode; gain: GainNode }[] } | null | undefined // prettier-ignore
  rumble: number
  static load(context: AudioContext, root?: string, caption?: (h: Heard) => void, vibrate?: (strength: number, ms: number) => void): Promise<AfterfallSound> // prettier-ignore
  buffer(path: string): Promise<AudioBuffer>
  level(bus: AfBus, value: number): void
  fade(node: GainNode, value: number, seconds: number, at?: number): void
  play(id: string, levels?: number[]): Promise<void>
  mix(levels: number[]): void
  rescues(n: number): void
  boss(hp: number, engaged?: boolean): void
  silence(active: boolean): void
  finish(): number | undefined
  stop(duration?: number, cancel?: boolean): void
  ambience(id: string | null): Promise<void>
  prepare(ids: string[]): Promise<void>
  effect(id: string, pan?: number, take?: number): Promise<boolean>
}
