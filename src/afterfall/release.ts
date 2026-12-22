/** Shape of `public/afterfall/release.json`, the entry point for every runtime asset of the expansion. */
export interface Release {
  rigIndex: string
  paintings: string
  panels: string
  audio: { ambience: string; music: string; effects: string; root: string }
  branches: Record<string, { actor: string; portraits: Record<string, string>; props: string; facility: string; ending: [string, string]; plant: string; door: string }>
  combat: Record<string, { actor: string; sounds: string[]; arcs: string[]; moves: Record<string, { clip: string; effect: string }> }>
  bosses: Record<string, { actor: string; music: string; arena: string; seal: string; actions: Record<string, { clip: string; tell: string; active: string; warn: string; contact: string }> }>
  worlds: Record<string, { art: string; music: string; socket: string; power: string }>
  forms: Record<string, { actor: string; enter: string; exit: string }>
  events: Record<string, { cue: string; decor: string }>
  roles: Record<string, string>
  story: { station: string; opening: string[]; endings: string[]; hub: string }
  techniques: Record<string, string>
  animations: Record<string, string>
  arenaScale: number[]
} // prettier-ignore
export interface Painting {
  plate: string | null
  wide: string
  factor: number
  layers: { file: string; factor: number; alpha: number }[]
}
/** Residents in route order. */
export const cast = ['bellspring', 'balcony', 'kitchen', 'mint', 'ferry', 'ash', 'root', 'glass', 'lake'] as const
