export interface KitMove { key: string; name: string; axis: number; damage: number; reach: number; start: number; active: number; end: number; knock: number; pose: number }
export interface KitWeapon { id: number; name: string; range: number; wind: number; kit: string; art: string; ultimate: string; color: string; moves: KitMove[] }
export interface KitPair { name: string; id: string; first: string; last: string; delay: number; damage: number }
export interface KitEnemy { id: number; name: string; rank: 0 | 1 | 2 | 3; world: number; ai: string; hp: number; damage: number; weak: number; speed: number; tell: number; period: number; drop: string }
export interface KitBoss { name: string; id: string; index: number; part: string; spell: string; hp: number; pattern: [string, string, string] }
export const worlds: string[]
export const palette: string[]
export const travel: string[]
export const costs: number[]
export const forms: { name: string; travel: number; finish: string; color: string }[]
export const modes: string[]
export const names: string[]
export const weapons: KitWeapon[]
export function pairing(a: number, b: number): KitPair | null
export const pairs: KitPair[]
export const roster: string[]
export const enemies: KitEnemy[]
export const bossIds: string[]
export const bosses: KitBoss[]
export const decor: string[]
export const extras: string[]
