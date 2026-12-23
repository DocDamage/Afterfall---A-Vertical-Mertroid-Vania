import { FORMS } from '../afterfall/state.ts'
import { kinOf, type Kin } from '../unbound/kin.ts'
import type { S } from '../sim/kit.ts'
import type { Boss, Foe, GameEvent, GameState, Shot } from '../sim/types.ts'
import { FAMILY } from '../unbound/state.ts'
import type { Look } from './batch.ts'
import type { View } from './scene.ts'

/** Frame of a drawing: page, place and size on it, and its shift inside the common box. Zero is an empty moment. */
type Cut = 0 | readonly [page: number, x: number, y: number, w: number, h: number, dx: number, dy: number]
export interface PackTable {
  pages: [file: string, w: number, h: number][]
  clips: Record<string, { w: number; h: number; f: Cut[] }>
  tiles: Record<string, [cols: number, rows: number, frames: number]>
}
/** One picture of a moment. Names parted by a bar take turns. */
export interface Row {
  id: string
  /** Size, where 1 draws one drawn pixel as a thirty-second of a unit. */
  k?: number
  /** Stands on the ground instead of around its middle. */
  up?: true
  dx?: number
  dy?: number
  tint?: number
  add?: number
  a?: number
  fps?: number
  /** Turned by chance. */
  spin?: true
  /** A wide light that stays away with reduced motion. */
  big?: true
  wait?: number
}
const PX = 1 / 32
const AMBER = 0xffcf7d
const ROSE = 0xff9ab8

// Blows

/** What a contact of the 24 weapons throws up, in the order of their families. */
export const HIT: readonly Row[] = [
  { id: '2.6|2.8|1.31' }, { id: '2.2|2.4|3.16', k: 1.1 }, { id: '3.11|3.2|1.30', k: 0.9, spin: true }, { id: '2.7|2.9|3.14' },
  { id: '1.29|1.30|3.13', k: 0.9 }, { id: '5.15|3.23|7.4', k: 0.8 }, { id: '6.21|5.6|2.10', k: 1.1 }, { id: '4.28|4.27|4.29', k: 1.2 },
  { id: '3.3|3.2|5.28', k: 1.1 }, { id: '6.23|7.11|1.32', k: 1.1 }, { id: '6.9|6.10|11.20', k: 0.9 }, { id: '3.19|7.14|2.3', k: 0.9 },
  { id: '7.31|11.14', k: 0.8 }, { id: '11.9|5.23', k: 0.8, spin: true }, { id: '7.4|7.14', k: 0.9 }, { id: '2.39|11.16|2.11', k: 1.2 },
  { id: '3.25|2.12|2.15', k: 1.3 }, { id: '7.15|2.5', k: 0.8 }, { id: '3.4|11.15', k: 0.9 }, { id: '1.3|1.5', k: 1.1 },
  { id: '6.22|7.7|5.20', k: 1.1 }, { id: '11.17|3.34|6.27', k: 1 }, { id: '6.1|7.6', k: 0.8 }, { id: '2.13|2.14|11.3', k: 1.2 },
] // prettier-ignore
/** The great blow of each weapon. */
export const GREAT: readonly Row[] = [
  { id: '5.22', k: 2.2, tint: AMBER }, { id: '3.31', k: 2 }, { id: '1.27', k: 2 }, { id: '6.26', k: 2.2, tint: ROSE }, { id: '7.2', k: 1.8 }, { id: '5.15', k: 2.4 }, { id: '5.26', k: 2.2 }, { id: '5.32', k: 2 },
  { id: '4.24', k: 2 }, { id: '6.12|6.13', k: 2 }, { id: '6.3', k: 2 }, { id: '6.26', k: 2.2 }, { id: '11.14', k: 1.8 }, { id: '5.23', k: 2.6 }, { id: '5.31', k: 1.8 }, { id: '5.27', k: 2.2 },
  { id: '3.17', k: 1.8 }, { id: '7.15', k: 1.8 }, { id: '3.11', k: 2.2 }, { id: '5.29', k: 1.6 }, { id: '5.9', k: 2.4 }, { id: '11.19', k: 2 }, { id: '11.7', k: 1.6 }, { id: '3.18', k: 1.6 },
].map((r) => ({ ...r, big: true, a: 0.85, add: 0.4 })) // prettier-ignore

// Creatures

/** The end of a creature by its nature. */
export const FALL: Record<Kin, Row> = {
  knight: { id: '1.7|2.29' }, brute: { id: '2.29|7.24', k: 1.2 }, hound: { id: '1.7|2.27' }, beast: { id: '6.14|1.7', k: 1.2 }, bull: { id: '7.24|2.29', k: 1.3 }, bird: { id: '7.6|2.27', k: 1.2 }, ghost: { id: '7.27|11.18' }, siren: { id: '7.15|7.31', k: 0.9 },
  swarm: { id: '2.20|2.27', k: 1.4 }, worm: { id: '11.9|5.4', k: 1.1 }, maw: { id: '6.14' }, mud: { id: '3.25|2.29' }, cat: { id: '7.6|7.27' }, fire: { id: '4.3|7.23|4.5' }, mage: { id: '11.14|7.31', k: 0.8 }, archer: { id: '1.7|2.27' },
  golem: { id: '3.4|6.1' }, engine: { id: '4.4|4.2|11.36', k: 1.1 }, prism: { id: '1.4|3.25', k: 1.2 }, titan: { id: '7.29|11.61', k: 1.4, big: true },
} // prettier-ignore
/** What leaves a creature at the moment of its attack. */
export const MUZZLE: Partial<Record<Kin, Row>> = {
  prism: { id: '2.30|4.8', a: 0.8 }, archer: { id: '2.9|11.16', k: 0.9, a: 0.8 }, fire: { id: '4.5|4.29', a: 0.8 }, engine: { id: '11.16|3.19', k: 1.2, a: 0.8 }, titan: { id: '3.9|3.5', k: 1.6, up: true }, golem: { id: '3.10|1.18', k: 1.2, up: true },
  bull: { id: '2.24|2.23', k: 1.1, up: true, a: 0.8 }, maw: { id: '7.14', k: 1, a: 0.8 }, mage: { id: '6.27|6.28', a: 0.8 }, siren: { id: '7.19', k: 1.3, a: 0.8, tint: ROSE }, worm: { id: '4.14', k: 0.8, a: 0.8 },
} // prettier-ignore

/** Attacks of the guardians at their release. */
export const BLOW: Record<string, Row> = {
  rush: { id: '2.25', k: 1.5, up: true }, slam: { id: '3.5|4.24', k: 2, up: true }, feathers: { id: '7.6', k: 1.6 }, dive: { id: '3.23', k: 2 }, bile: { id: '11.9', k: 1.2 }, bite: { id: '7.14', k: 2 }, brood: { id: '7.12', k: 1.2 }, coins: { id: '11.12', k: 1.2 },
  imps: { id: '7.31', k: 1.8 }, reverse: { id: '11.13', k: 1.6 }, charge: { id: '2.24', k: 1.6, up: true }, return: { id: '6.26', k: 1.8 }, curtain: { id: '11.10', k: 1.6 }, fan: { id: '3.19', k: 1.8 }, choir: { id: '5.5', k: 1.6 }, inverse: { id: '3.32', k: 1.8 },
  spear: { id: '3.13', k: 2 }, cross: { id: '6.11', k: 2 }, darts: { id: '2.30', k: 1.4 }, twins: { id: '3.21', k: 1.8 }, swap: { id: '7.27', k: 1.6 }, rime: { id: '6.8', k: 1.6, up: true }, wings: { id: '4.32', k: 2 }, glacier: { id: '7.5', k: 1.5, up: true },
  swarm: { id: '2.29', k: 1.4 }, sweep: { id: '6.26', k: 2.4 }, toll: { id: '5.24', k: 2.4 }, ribs: { id: '3.10', k: 2, up: true }, prism: { id: '11.19', k: 1.4 }, mirror: { id: '5.1', k: 1.6 }, mass: { id: '4.23', k: 2.6 }, echo: { id: '5.30', k: 1.6 },
  canon: { id: '5.16', k: 2 }, crescent: { id: '11.3', k: 2.4 }, harvest: { id: '5.22', k: 2.2 }, eclipse: { id: '6.13', k: 2.4 },
} // prettier-ignore

/** Pictures that a shot carries with it, by its drawn kind. They run in a circle for as long as it flies. */
export interface Trail { id: string; k?: number; turn?: true; fps?: number; a?: number; add?: number; tint?: number; stand?: true } // prettier-ignore
export const SHOT: Record<string, Trail> = {
  flame: { id: '4.6', k: 1.4, add: 0.6 }, ember: { id: '4.7', k: 1.3, add: 0.6 }, page: { id: '4.21', k: 1.2, add: 0.5 }, coin: { id: '4.15', k: 1.2, add: 0.5 }, dart: { id: '4.1', k: 1.1, turn: true, add: 0.5 }, bile: { id: '4.11', k: 1.3, add: 0.4 }, puddle: { id: '4.14', k: 0.7, stand: true, a: 0.5 },
  spear: { id: '4.13', k: 1.2, turn: true, a: 0.6, add: 0.6 }, feather: { id: '7.17', k: 0.9, a: 0.7, add: 0.4 }, crescent: { id: '2.40', k: 1.8, a: 0.8, add: 0.5 }, claw: { id: '7.14', k: 1.3, turn: true, a: 0.7 }, harvest: { id: '7.20', k: 2.2, a: 0.7 }, wave: { id: '7.13', k: 1.3, stand: true, a: 0.8 },
  slam: { id: '4.24', k: 1.5, stand: true, a: 0.7 }, rime: { id: '7.5', k: 0.9, stand: true, a: 0.8, fps: 24 }, swarm: { id: '7.8', k: 0.9, a: 0.6 }, bite: { id: '5.17', k: 1.6, stand: true, a: 0.7 }, ghost: { id: '7.28', k: 2, a: 0.6, add: 0.6 }, rib: { id: '3.9', k: 1.6, stand: true, a: 0.7 }, orb: { id: '7.26', k: 1.1, add: 0.5 },
  'ub.web': { id: '7.10', k: 1.4, a: 0.8 }, 'ub.lob': { id: '4.26', k: 1.6, add: 0.5 }, 'ub.quake': { id: '3.9', k: 1.1, stand: true, a: 0.8 }, 'ub.burst': { id: '4.25', k: 1.4, stand: true, a: 0.7, add: 0.4 }, 'ub.razor': { id: '4.16', k: 1.6, add: 0.5 }, 'ub.rain': { id: '4.34', k: 1.1, a: 0.8 },
  'ub.thorn': { id: '4.10', k: 1.6, turn: true, add: 0.4 }, 'ub.prism': { id: '4.17', k: 1.8, turn: true, add: 0.6 }, 'ub.heart': { id: '11.1', k: 1.2, tint: 0xffb0c8 }, 'ub.fire': { id: '4.6', k: 1.7, turn: true, add: 0.6 }, 'ub.echo': { id: '4.20', k: 1.4, a: 0.8, add: 0.5 }, 'ub.coin': { id: '7.32', k: 1.2, a: 0.9, add: 0.4 },
  ub: { id: '7.9', k: 1.4, turn: true, add: 0.4 },
} // prettier-ignore
/** Creatures whose plain shots look like themselves. */
const OWN: Partial<Record<Kin, Trail>> = {
  prism: { id: '6.18', k: 1.4, turn: true, add: 0.5 }, ghost: { id: '4.12', k: 1.4, a: 0.8, add: 0.5 }, siren: { id: '7.3', k: 0.7, turn: true, add: 0.4 },
} // prettier-ignore
/** Where a shot ends. */
const POP: Row = { id: '4.29|1.28|2.4|2.5|3.24', k: 0.9, a: 0.85 }

const FIRE: readonly Trail[] = [{ id: '4.7', k: 1.5, stand: true, add: 0.5 }, { id: '4.25', k: 1.1, stand: true, add: 0.4, a: 0.8 }] // prettier-ignore

// The courier

export const MOVE: Record<string, Row[]> = {
  jump: [{ id: '1.14|2.22', k: 0.8, up: true, a: 0.7 }], wall: [{ id: '1.16|1.23', a: 0.8 }], air: [{ id: '1.11|3.22', k: 1.1, a: 0.8, dy: -0.7 }],
  land: [{ id: '1.19|1.17|3.26', up: true, a: 0.7 }], heavy: [{ id: '1.12|1.1|7.24', k: 1.1, up: true, a: 0.85 }], dash: [{ id: '1.26|2.23', up: true, a: 0.8 }, { id: '3.21|3.20', k: 0.9, a: 0.6 }], airdash: [{ id: '3.7|5.3', a: 0.8 }],
  brake: [{ id: '1.8|1.21', up: true, a: 0.7 }], mantle: [{ id: '2.21|2.26', up: true, a: 0.7 }], step: [{ id: '5.10|5.11|5.13|2.20|1.20', k: 0.9, up: true, a: 0.5 }], run: [{ id: '5.12|1.8', up: true, a: 0.6 }],
  bounce: [{ id: '1.22|2.16', k: 1, a: 0.9 }], swing: [{ id: '7.19|1.13', k: 1.1, a: 0.6 }], hook: [{ id: '6.29', k: 0.8, a: 0.7 }], wet: [{ id: '20.32|20.33', k: 1.1, up: true, a: 0.7 }],
} // prettier-ignore

/** Light around the courier while a state lasts. */
export const AURA: Record<string, Trail> = {
  shield: { id: '4.9', k: 1.5, a: 0.45, add: 0.3 }, charge: { id: '2.31', k: 1.6, a: 0.8, add: 0.6 }, charged: { id: '4.30', k: 1.7, a: 0.8, add: 0.5 }, glide: { id: '7.18', k: 1.4, a: 0.5 }, fall: { id: '7.1', k: 1.1, a: 0.5, turn: true }, over: { id: '6.17', k: 1.5, a: 0.8, add: 0.5 }, dizzy: { id: '1.15', k: 1.1, a: 0.9 },
  pride: { id: '3.8', k: 1.3, a: 0.6, add: 0.4 }, greed: { id: '3.33', k: 1.2, a: 0.7, add: 0.4 }, wrath: { id: '11.23', k: 1.2, a: 0.7, add: 0.4 }, envy: { id: '5.23', k: 1.4, a: 0.45, add: 0.3 }, lust: { id: '7.8', k: 1.2, a: 0.5, add: 0.4 }, gluttony: { id: '2.39', k: 1.3, a: 0.6 }, sloth: { id: '6.7', k: 1.5, a: 0.5, add: 0.4 },
  thrust: { id: '4.flame', k: 0.7, a: 0.6, add: 0.5 }, swirl: { id: '5.21', k: 1.4, a: 0.5, add: 0.4 },
} // prettier-ignore

// Messages

/** Pictures of the events of play that are neither a blow nor a step. */
export const SCENE: Record<string, Row[]> = {
  parry: [{ id: '5.8|5.6|5.2', k: 1.3, add: 0.4 }], guard: [{ id: '2.10|2.11|1.32', k: 0.9 }], hurt: [{ id: '20.34', k: 2, a: 0.9 }, { id: '3.2', k: 1.2, tint: 0xff9a8a }], barrier: [{ id: '6.30', k: 1.5 }, { id: '3.24', k: 1.6 }], death: [{ id: '11.18', k: 1.8 }, { id: '6.4', k: 1.6 }],
  full: [{ id: '6.24', k: 1.2, add: 0.5 }], charge: [{ id: '4.22', k: 1.2, a: 0.7, add: 0.4 }], shard: [{ id: '1.9|5.7|2.32', k: 0.9, a: 0.9 }], shards: [{ id: '1.10|6.15|5.19', k: 1.2 }, { id: '4.31', k: 1 }], spawn: [{ id: '2.1', k: 1.1, a: 0.8 }], shatter: [{ id: '5.25', k: 1.2 }, { id: '3.4', k: 1.6 }],
  crumble: [{ id: '1.18|1.20', up: true, a: 0.7 }], crack: [{ id: '2.29|11.51', k: 1.3 }, { id: '3.10', k: 1.4, up: true }], cache: [{ id: '11.12', k: 1.1 }, { id: '5.18', k: 1.4 }], seal: [{ id: '6.31', k: 1, up: true, big: true, a: 0.8 }], phase: [{ id: '2.1', k: 1.8 }, { id: '7.27', k: 1.2 }],
  bell: [{ id: '5.26|5.24', k: 2, a: 0.6, add: 0.5 }], bossphase: [{ id: '11.7|5.29', k: 1.7, big: true, add: 0.4 }, { id: '3.6', k: 3, a: 0.7, add: 0.4 }], intro: [{ id: '11.35|11.60', k: 1.6, a: 0.7 }], gather: [{ id: '4.22|4.23|2.38', k: 1.8, a: 0.6, add: 0.5 }], stars: [{ id: '6.11|1.9|6.21', k: 0.9, a: 0.9 }], ground: [{ id: '3.1', k: 1.6, a: 0.7 }],
  refund: [{ id: '5.27', k: 1.4 }], buy: [{ id: '5.14|4.31', k: 1.4 }, { id: '6.15', k: 2, dy: 0.8 }], draft: [{ id: '11.8', k: 1.4 }, { id: '1.6', k: 1.6 }], unlock: [{ id: '11.8', k: 1.6 }, { id: '11.2', k: 1.8, add: 0.4 }], heal: [{ id: '11.1', k: 1.6, dy: 0.9 }, { id: '3.12', k: 1.4 }], bank: [{ id: '3.33', k: 1.6 }], journal: [{ id: '5.19|1.6', k: 1.5 }],
  lantern: [{ id: '11.21|11.26', k: 1.1, dy: 0.8 }, { id: '11.28', k: 1.2, dy: 0.6 }], gust: [{ id: '7.18', k: 2, a: 0.5 }], impact: [{ id: '3.5', k: 2.2, up: true }, { id: '1.12', k: 2, up: true }], wave: [{ id: '7.13', k: 1.6, up: true }], bile: [{ id: '11.9|5.4', k: 1 }], fallspear: [{ id: '3.23', k: 1.4 }], flash: [{ id: '4.8', k: 1.4 }],
  gate: [{ id: '4.32', k: 1.5, a: 0.6 }, { id: '6.29', k: 1.4, a: 0.6 }], lock: [{ id: '6.5|6.6', k: 2, a: 0.8, tint: 0xffa08c }], perfect: [{ id: '5.1', k: 1.2, add: 0.4 }], execute: [{ id: '3.13|5.28', k: 1.6 }, { id: '20.34', k: 2.4 }], swap: [{ id: '3.20|3.21', k: 1, a: 0.7 }], fail: [{ id: '3.30|3.24', k: 1, a: 0.7 }],
  storm: [{ id: '6.16', k: 1.1, a: 0.8, add: 0.4 }], form: [{ id: '3.31', k: 1.6, big: true, a: 0.7 }, { id: '3.6', k: 1.8, a: 0.7 }], formend: [{ id: '11.18', k: 1.3, a: 0.8 }], power: [{ id: '4.18', k: 1.3 }, { id: '5.9', k: 1.4, a: 0.7, add: 0.4 }], step: [{ id: '4.8|3.30', k: 1.4 }], solved: [{ id: '11.7', k: 1.2, big: true, a: 0.8 }, { id: '11.8', k: 2 }], legend: [{ id: '7.33', k: 1.2, up: true, big: true }],
  quake: [{ id: '3.9|3.10', k: 1.4, up: true }], part: [{ id: '5.31|4.3b', k: 1.6 }], anchor: [{ id: '6.19|3.12', k: 1.4 }], coin: [{ id: '11.20', k: 1.2 }], wall: [{ id: '11.60', k: 1.6 }, { id: '6.14', k: 2 }], ward: [{ id: '6.30|3.7', k: 1.3 }], caught: [{ id: '7.11', k: 1.5 }], blink: [{ id: '2.33|7.27', k: 0.9 }], rage: [{ id: '6.25', k: 1.3, add: 0.4 }],
  judge: [{ id: '6.31', k: 1.3, up: true, big: true, add: 0.4 }], blow: [{ id: '11.62', k: 1.2, big: true }], star: [{ id: '7.21|7.22', k: 0.9, add: 0.5 }], bolt: [{ id: '7.30|7.33', k: 1.6, up: true, big: true }], pages: [{ id: '7.6', k: 1.2 }], plant: [{ id: '11.9', k: 0.8 }], water: [{ id: '6.19|6.8', k: 1.2, up: true }], drop: [{ id: '2.35|11.29|11.30', k: 1.1 }],
  travel: [{ id: '5.3|3.22', k: 1.3, a: 0.7 }], teleport: [{ id: '7.12', k: 0.9 }, { id: '11.11', k: 1.1 }], rail: [{ id: '7.11|3.34', k: 1.1 }], ember: [{ id: '11.22|11.24|11.25|11.27', k: 1, dy: 0.5 }], candle: [{ id: '7.25', k: 1, dy: 0.7 }], smoke: [{ id: '11.54', k: 1.6, a: 0.7 }], wisp: [{ id: '2.34', k: 1.4, dy: 0.5 }], beam: [{ id: '11.64', k: 1.2 }],
} // prettier-ignore

/** First words of a message and its picture. The longest match answers. */
export const SAY: Record<string, string> = {
  swap: 'swap', 'parry.perfect': 'perfect', perfect: 'perfect', brace: 'ward', 'execute.strike': 'execute', execute: 'caught', 'boss.parried': 'perfect', reel: 'rail', 'reel.none': 'fail', 'power.fail': 'fail', 'power.none': 'fail', 'form.fail': 'fail', 'form.end': 'formend', form: 'form', power: 'power', 'puzzle.step': 'step', 'puzzle.reset': 'smoke', puzzle: 'solved',
  heal: 'heal', 'armor.break': 'barrier', legend: 'legend', hidden: 'legend', rescue: 'solved', seal: 'step', latch: 'step', trophy: 'unlock', garden: 'plant', note: 'pages', page: 'pages', spine: 'pages', desk: 'pages', rail: 'rail', cocoon: 'blink', flood: 'water', spill: 'drop', tack: 'step', plate: 'step', spring: 'gust', lift: 'gust', 'lift.end': 'land',
  'event.win': 'solved', event: 'bolt', 'tech.land': 'quake', 'tech.caught': 'caught', tech: 'star', skill: 'star', 'thorn.warn': 'crumble', nest: 'spawn', season: 'gust', weight: 'crumble', gravity: 'teleport', wrap: 'teleport', 'room.again': 'teleport', charm: 'blink', bolt: 'rail', ability: 'unlock', 'annex.fall': 'crack', 'climb.fall': 'crumble', pupil: 'flash', envy: 'blink', 'life.warn': 'plant',
  'ub.charge': 'charge', 'ub.overdrive': 'storm', 'ub.quake': 'quake', 'ub.slammed': 'impact', 'ub.wall': 'wall', 'ub.lid': 'crack', 'ub.part': 'part', 'ub.turned': 'guard', 'ub.pair': 'swap', 'ub.pair.new': 'unlock', 'ub.rank': 'unlock', 'ub.mastered': 'unlock', 'ub.new': 'unlock', 'ub.solved': 'solved', 'ub.route': 'solved', 'ub.foe.ward': 'ward', 'ub.foe.caught': 'caught', 'ub.foe.stole': 'coin', 'ub.foe.rally': 'rage', 'ub.foe.rage': 'rage', 'ub.foe.blink': 'blink', 'ub.foe.leap': 'gust', 'ub.foe.fed': 'heal', 'ub.foe.answer': 'guard', 'ub.foe.second': 'bossphase', 'ub.den': 'intro', 'ub.legend': 'legend', 'ub.hunter': 'intro', 'ub.wave': 'lock', 'ub.wave.over': 'solved',
  'ub.dry': 'fail', 'ub.coin': 'coin', 'ub.anchor.set': 'anchor', 'ub.anchor.back': 'teleport', 'ub.gate': 'gate', 'ub.bell': 'bell', 'ub.seal': 'step', 'ub.seal.wrong': 'smoke', 'ub.refill': 'full', 'ub.home': 'lantern', 'ub.rest': 'lantern', 'ub.heal': 'heal', 'ub.ally': 'wisp', 'ub.harp': 'bell', 'ub.judge': 'judge', 'ub.judge.blow': 'blow', 'ub.landed': 'quake', 'ub.surfed': 'travel', 'ub.swallowed': 'full', 'ub.bounced': 'coin', 'ub.weak': 'star', 'ub.power': 'power', 'ub.power.none': 'fail', 'ub.form.unbound': 'form', 'ub.slain': 'blow', 'ub.move': 'travel', 'ub.letter': 'pages', 'ub.fox': 'wisp',
  'living.lampSwitch': 'candle', 'living.star': 'star', 'living.coin': 'coin', 'living.trophy': 'unlock', 'living.targets': 'solved', 'living.target': 'step', 'living.plant': 'plant', 'living.skim': 'water', 'living.surf': 'gust', 'living.bobber': 'water', 'living.catch': 'drop', 'living.lens': 'flash', 'living.marker': 'step', 'living.shortcut': 'gate', 'living.weight.fall': 'crack', 'living.train': 'smoke', 'living.alternate': 'teleport', 'living.reflectKill': 'perfect', 'living.solved': 'solved', 'living.gone': 'blink', 'living.footfall': 'impact', 'living.move': 'travel', 'living.record': 'step', 'living.key': 'shards',
  'abyss.break': 'wall', 'abyss.seal': 'seal', 'abyss.grand': 'blow', 'abyss.answer': 'step', 'abyss.heal': 'heal', 'abyss.armor': 'guard', 'abyss.plate': 'guard', 'abyss.scene': 'ember', 'abyss.relic': 'unlock', 'abyss.lock': 'lock', 'abyss.found': 'gate', 'abyss.omen': 'smoke', 'abyss.cross': 'teleport', 'abyss.back': 'teleport', 'abyss.cue': 'beam',
} // prettier-ignore

/** The end of a guardian: a chain of bursts around its body, in seconds from the last blow. */
export const FINALE: readonly Row[] = [
  { id: '2.36', k: 2, fps: 12 }, { id: '4.2', k: 1.6, wait: 0.15, dx: -1.4, dy: 0.8 }, { id: '4.4', k: 1.7, wait: 0.35, dx: 1.5, dy: -0.4 }, { id: '3.28', k: 1.6, wait: 0.45, dx: 0.4, dy: 1.3 }, { id: '2.37', k: 2, wait: 0.5, fps: 12 }, { id: '4.3b', k: 1.6, wait: 0.7, dx: -0.8, dy: -1 }, { id: '7.2', k: 1.7, wait: 0.95, big: true }, { id: '11.62', k: 1.3, wait: 1.25, big: true }, { id: '3.15', k: 2.4, wait: 1.3, big: true, add: 0.5 }, { id: '5.30', k: 2.2, wait: 1.35, big: true, add: 0.4 },
] // prettier-ignore
/** The end of a guardian that belongs to water, ice or thought. */
export const COLD: readonly Row[] = [
  { id: '2.18|2.19', k: 2 }, { id: '3.17', k: 1.3, wait: 0.2, dx: -1.2, dy: 0.6 }, { id: '2.17', k: 2.4, wait: 0.4 }, { id: '3.25', k: 2.4, wait: 0.55, dx: 1.3 }, { id: '11.11', k: 2, wait: 0.8, big: true }, { id: '4.23', k: 3, wait: 1.1, big: true, add: 0.4 }, { id: '5.9', k: 3, wait: 1.4, big: true, add: 0.4 },
] // prettier-ignore

// Weather

/** Kinds of weather of a circle. A room keeps one of them. The first number is the tile, then strength and drift to the side. */
export const SKY: Record<string, readonly (readonly [tile: number, a: number, drift?: number])[]> = {
  surface: [[26, 0.6], [13, 0.4, 1.5]], limbo: [[1, 0.34, 0.6], [20, 0.6], [19, 0.5]], lust: [[25, 0.55, 1], [13, 0.4, 2]], gluttony: [[2, 0.37, 0.4], [21, 0.45]], greed: [[5, 0.43, 2], [15, 0.55, 2], [6, 0.37, 1.6]], wrath: [[8, 0.4], [10, 0.34], [9, 0.4]],
  heresy: [[31, 1], [30, 0.8], [7, 0.34, 1.4]], violence: [[22, 0.5], [14, 0.45, 1.4], [24, 0.6]], fraud: [[4, 0.28, 0.5], [27, 0.45]], treachery: [[16, 0.5, 2.4], [28, 0.9], [17, 0.5, 2]], nadir: [[18, 0.4, 2.4], [3, 0.31, 0.6]],
  refraction: [[29, 0.4], [27, 0.45]], tidal: [[9, 0.36], [19, 0.45]], echo: [[27, 0.45], [4, 0.25, 0.5]], reaper: [[11, 0.3], [7, 0.28, 1.4]], mobius: [[6, 0.31, 1.4], [15, 0.3, 1.6]], garden: [[25, 0.55, 0.8], [26, 0.6]], fractal: [[11, 0.26], [29, 0.35]], library: [[24, 0.5, 0.6]],
  negative: [[9, 0.3], [2, 0.25, 0.4]], clock: [[5, 0.31, 1.4], [20, 0.5]], nursery: [[26, 0.6], [14, 0.4, 1.2]], color: [[25, 0.5, 0.7]], dream: [[28, 0.6], [1, 0.28, 0.5]], observer: [[31, 0.9], [29, 0.35]],
} // prettier-ignore
/** Weather that reaches the ground: splashes along the shelves and single drops. */
const WET: Record<number, readonly [strip: number, drop: string]> = {
  8: [12, '20.32'], 9: [12, '20.33'], 10: [12, '20.32'], 19: [12, '20.33'], 20: [0, '20.33'], 21: [12, '20.33'], 22: [23, '20.34'],
} // prettier-ignore
/** Storms whose tiles hold a stroke of lightning, and their moments of plain rain. The stroke only comes now and then. */
const STORM = new Set([8, 11])
const RAIN = [2, 5, 6, 7, 8, 9]
const STROKE = [0, 1, 3, 4, 4]
/** Mist, flakes, embers and leaves are drawn larger than rain. */
const LARGE: Record<number, number> = {
  1: 2,
  2: 2,
  3: 2,
  4: 2,
  5: 1.7,
  6: 1.7,
  7: 1.7,
  24: 1.4,
  25: 1.3,
  26: 1.5,
  27: 1.3,
  28: 1.6,
  29: 1.4,
  30: 1.7,
  31: 1.9,
}
const TILE = 256
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}
const COLD_WORLDS = /^(treachery|tidal|refraction|echo|negative|dream|observer|fractal)$/

interface Pic { row: Row; id: string; x: number; y: number; vx: number; vy: number; rot: number; flip: boolean; t: number; life: number; low: boolean } // prettier-ignore

/** Pictures of the supplied pixel effects: blows, dust, light, shots and weather. Reads the simulation and changes nothing. */
export class PackView {
  readonly v: View
  private table: PackTable | null = null
  private list: Pic[] = []
  private turn = new Map<string, number>()
  private stride = 0
  private was = new Set<string>()
  private flash = 6
  private stroke = { t: 9, x: 0 }
  /** Lightning of the weather, so that thunder can follow it. */
  onBolt: (x: number) => void = () => {}
  constructor(v: View) {
    this.v = v
  }
  async load() {
    try {
      this.table = await this.v.assets.data<PackTable>('pack/vfx.json')
    } catch {
      // Without its table the painted effects stand alone.
    }
  }
  get ready() {
    return !!this.table
  }
  clear() {
    this.list = []
    this.was.clear()
    this.wet = false
    this.stride = 0
    this.flash = 6
    this.stroke.t = 9
  }
  shift(dy: number) {
    for (const p of this.list) p.y += dy
  }
  step(dt: number) {
    for (const p of this.list) {
      p.t += dt
      if (p.t > 0) {
        p.x += p.vx * dt
        p.y += p.vy * dt
      }
    }
    this.list = this.list.filter((p) => p.t < p.life)
  }
  private get cap() {
    return Math.round({ high: 90, medium: 56, low: 24 }[this.v.o.quality] * (0.35 + 0.0065 * this.v.o.particles))
  }
  /** Shows one picture. `low` marks decoration that gives way first and goes away with the particle setting. */
  show(row: Row, x: number, y: number, o: { rot?: number; flip?: boolean; vx?: number; vy?: number; low?: boolean; k?: number } = {}) {
    const { table, v } = this
    if (!table || !v.o.particles || (row.big && v.o.calm) || (o.low && Math.random() * 100 >= v.o.particles)) return
    const all = row.id.split('|')
    const n = this.turn.get(row.id) ?? 0
    this.turn.set(row.id, n + 1)
    const id = all[n % all.length]!
    const c = table.clips[id]
    if (!c) return
    if (this.list.length >= this.cap) {
      const i = this.list.findIndex((p) => p.low)
      if (i >= 0) this.list.splice(i, 1)
      else if (o.low) return
      else this.list.shift()
    }
    const flip = !!o.flip
    this.list.push({
      row: o.k ? { ...row, k: (row.k ?? 1) * o.k } : row, id, x: x + (row.dx ?? 0) * (flip ? -1 : 1), y: y + (row.dy ?? 0), vx: o.vx ?? 0, vy: o.vy ?? 0,
      rot: (o.rot ?? 0) + (row.spin ? Math.random() * 6.3 : 0), flip, t: -(row.wait ?? 0), life: c.f.length / (row.fps ?? (c.f.length > 22 ? 30 : 20)), low: !!o.low,
    })
  } // prettier-ignore
  private scene(name: string, x: number, y: number, o: Parameters<PackView['show']>[3] = {}) {
    for (const r of SCENE[name] ?? MOVE[name] ?? []) this.show(r, x, y, o)
  }

  // Drawing

  private cut(id: string, i: number, x: number, y: number, k: number, up: boolean, o: Look) {
    const c = this.table!.clips[id]
    const f = c?.f[i]
    if (!c || !f) return
    const [page, sx, sy, w, h, dx, dy] = f
    const s = k * PX
    let cx = (dx + w / 2 - c.w / 2) * s * (o.flipX ? -1 : 1)
    let cy = up ? (c.h - dy - h / 2) * s : (c.h / 2 - dy - h / 2) * s
    if (o.rot) [cx, cy] = [cx * Math.cos(o.rot) - cy * Math.sin(o.rot), cx * Math.sin(o.rot) + cy * Math.cos(o.rot)]
    const [file, pw] = this.table!.pages[page]!
    void pw
    this.v.b.quad(this.v.assets.get(`pack/vfx/${file}`), sx, sy, w, h, x + cx, y + cy, w * s, h * s, o)
  }
  draw() {
    if (!this.table || !this.v.o.particles) return
    // Decoration steps back while a warning is on the screen.
    const dim = this.v.warning ? 0.55 : 1
    for (const p of this.list) {
      if (p.t < 0) continue
      const { row } = p
      const n = this.table.clips[p.id]!.f.length
      this.cut(p.id, Math.min(n - 1, Math.floor((p.t / p.life) * n)), p.x, p.y, row.k ?? 1, !!row.up, {
        rot: p.rot,
        flipX: p.flip,
        tint: row.tint ?? 0xffffff,
        add: row.add ?? 0.15,
        a: (row.a ?? 1) * (p.low || row.big ? dim : 1),
      })
    }
  }
  /** A picture that runs in a circle: light around a figure, or the fire of a shot. */
  loop(t: Trail, x: number, y: number, o: { rot?: number; flip?: boolean; a?: number; k?: number; seed?: number } = {}) {
    const n = this.table?.clips[t.id]?.f.length
    if (!n) return
    const calm = this.v.o.calm
    const i = calm ? Math.floor(n / 2) : Math.floor(this.v.time * (t.fps ?? 14) + (o.seed ?? 0)) % n
    this.cut(t.id, i, x, y, (t.k ?? 1) * (o.k ?? 1), !!t.stand, {
      rot: t.turn ? (o.rot ?? 0) : 0,
      flipX: !!o.flip,
      tint: t.tint ?? 0xffffff,
      add: t.add ?? 0.15,
      a: (t.a ?? 1) * (o.a ?? 1),
    })
  } // prettier-ignore

  /** Fire, light or water that a shot carries. The marks of its reach are drawn over it. */
  shot(q: Shot, x: number, y: number) {
    if (!this.table || !this.v.o.particles || q.spent || q.wait > 0) return
    if (q.form === 'line') {
      if (/beam/.test(q.art)) this.beam(q)
      return
    }
    const known = SHOT[q.art]
    const t = (!known || q.art === 'ub' ? OWN[kinOf(q.src) as Kin] : undefined) ?? known ?? SHOT.orb!
    this.loop(t, x, t.stand ? y - q.h / 2 : y, { rot: Math.atan2(q.vy, q.vx), flip: !t.turn && q.vx < 0, seed: Math.floor(q.t / 3) % 7 })
  } // prettier-ignore
  private beam(q: Shot) {
    const l = Math.hypot(q.x2 - q.x, q.y2 - q.y)
    const c = this.table!.clips['3.27']!
    const n = this.v.o.calm ? 0 : Math.floor(this.v.time * 16) % c.f.length
    const f = c.f[n]
    if (!f || l < 0.1) return
    const rot = Math.atan2(q.y2 - q.y, q.x2 - q.x)
    const part = Math.max(1, Math.round(l / 5))
    const tex = this.v.assets.get(`pack/vfx/${this.table!.pages[f[0]]![0]}`)
    for (let i = 0; i < part; i++) {
      const at = ((i + 0.5) * l) / part
      this.v.b.quad(tex, f[1], f[2], f[3], f[4], q.x + Math.cos(rot) * at, q.y + Math.sin(rot) * at, l / part + 0.04, q.w * 2.6, { rot, a: 0.55, add: 0.7, tint: /ub/.test(q.art) ? 0xffffff : 0xffc8a0 })
    }
    this.loop({ id: '11.18', k: 1.2, a: 0.8, add: 0.6 }, q.x, q.y)
  } // prettier-ignore

  /** The surface of a pool and the fire along a burning floor, under the marks of their reach. */
  danger(kind: 'bile' | 'flame', x0: number, x1: number, y: number) {
    if (!this.table || !this.v.o.particles) return
    if (kind === 'flame') {
      for (let x = x0 + 0.5, i = 0; x < x1; x += 1.1, i++) this.loop(i % 3 ? FIRE[0]! : FIRE[1]!, x, y, { seed: i * 3 })
      return
    }
    const c = this.table.clips['6.2']!
    const f = c.f[this.v.o.calm ? 0 : Math.floor(this.v.time * 8) % c.f.length]
    if (!f) return
    const tex = this.v.assets.get(`pack/vfx/${this.table.pages[f[0]]![0]}`)
    for (let x = x0; x < x1 - 0.05; x += 1) {
      const w = Math.min(1, x1 - x)
      this.v.b.quad(tex, f[1], f[2], f[3] * w, f[4], x + w / 2, y + 0.3, w, 0.62, { a: 0.75, gray: 1, tint: 0xb8f07a })
    }
  }
  /** Light behind the courier. */
  courier(S: S, x: number, y: number) {
    if (!this.table || !this.v.o.particles) return
    const { P, R } = S
    if (R.over) return
    const af = R.af
    if (R.aegis > 0) this.loop(AURA.shield!, x, y)
    if (af?.s.active && FORMS.includes(af.s.active as never)) this.loop(AURA[af.s.active] ?? AURA.swirl!, x, y)
    if (af?.ub && af.ub.boost > 0) this.loop(AURA.over!, x, y - 0.2)
    if (P.charged > 0) this.loop(AURA.charged!, x, y)
    else if (P.charge > 6) this.loop(AURA.charge!, x, y)
    if (this.v.o.calm) return
    if (P.glide > 0) this.loop(AURA.glide!, x, y - P.g * 1.1)
    else if (P.sup === null && P.vy * P.g < -17) this.loop(AURA.fall!, x, y + P.g * 0.9, { rot: P.g > 0 ? -Math.PI / 2 : Math.PI / 2 })
    if (af?.ub?.slot === 15 && P.sup === null) this.loop(AURA.thrust!, x, y - P.g * 1.6)
  } // prettier-ignore
  /** Stars over a creature or a guardian that lost its balance. */
  dizzy(f: Foe | Boss, x: number, y: number) {
    if (this.table && this.v.o.particles && f.mode === 'stagger')
      this.loop(AURA.dizzy!, x, y + ('size' in f ? f.size / 2 + 0.7 : 1.3))
  }

  // Events

  react(events: readonly GameEvent[], G: GameState) {
    const R = G.run
    if (!this.table || !R) return
    const { v } = this
    const { calm } = v.o
    const P = R.p
    const feet = P.y - P.g * 0.8
    const ground = (x = P.x, y = feet) => [x, y] as const
    for (const e of events) {
      const side = { flip: P.face < 0 }
      switch (e.kind) {
        case 'jump':
          if (e.id === 'wall') this.scene('wall', P.x, P.y - 0.4, { flip: P.vx > 0, low: true })
          else if (P.sup === null && e.id) this.scene('air', P.x, P.y, { low: true })
          else this.scene('jump', ...ground(), { low: true })
          break
        case 'land':
          if (this.wet) this.scene('wet', ...ground(), { low: true })
          this.scene(e.n > 20 ? 'heavy' : 'land', ...ground(), { low: e.n <= 20 })
          break
        case 'dash':
          if (P.sup !== null) this.scene('dash', ...ground(), { flip: (P.dash?.dir ?? P.face) < 0 })
          else this.scene('airdash', P.x, P.y, { flip: (P.dash?.dir ?? P.face) < 0 })
          break
        case 'move':
          if (e.id === 'brake' || e.id === 'airTurn') this.scene('brake', ...ground(), { flip: P.face > 0, low: true })
          else if (e.id === 'mantle' || e.id === 'wallClimb') this.scene('mantle', ...ground(), { low: true })
          else if (e.id === 'swing') this.scene('swing', P.x, P.y, side)
          else if (e.id === 'rail') this.scene('rail', ...ground(), side)
          else if (e.id === 'current') this.scene('gust', P.x, P.y - 1, { low: true })
          break
        case 'hook':
          if (e.id !== 'release') this.scene('hook', e.x, e.y)
          break
        case 'bounce':
          this.scene('bounce', e.x, e.y)
          break
        case 'hit':
          if (e.id === 'guard' || e.n <= 0) this.scene('guard', e.x, e.y)
          else
            this.show(HIT[Math.max(0, FAMILY.indexOf(R.weapon as string))]!, e.x, e.y, { flip: e.x < P.x, k: e.id === 'boss' ? 1.35 : 1.1 }) // prettier-ignore
          break
        case 'parry':
          this.scene('parry', e.x, e.y)
          break
        case 'hurt':
          this.scene(e.n ? 'hurt' : 'barrier', P.x, P.y)
          break
        case 'death':
          this.scene('death', P.x, P.y)
          break
        case 'full':
          this.scene('full', P.x, P.y)
          break
        case 'soul':
          this.scene('charge', P.x, P.y, { low: true })
          break
        case 'super': {
          const [w = '', pulse] = e.id.split('.')
          const row = GREAT[Math.max(0, FAMILY.indexOf(w))]!
          this.show(row, e.x, e.y, { flip: P.face < 0, k: pulse ? Math.max(0.8, Math.min(1.8, e.n / 4)) : 1 })
          break
        }
        case 'telegraph':
          if (e.id === 'dive' || e.id === 'spear') this.scene('ground', ...ground())
          else if (/mass|canon|prism|eclipse|charge|mirror/.test(e.id)) this.scene('gather', e.x, e.y)
          else if (kinOf(e.id)) this.scene('stars', e.x, e.y + 1.1, { low: true })
          break
        case 'release': {
          const kin = kinOf(e.id)
          const row = kin ? MUZZLE[kin] : BLOW[e.id]
          const b = R.boss
          if (row)
            this.show(row, e.x, row.up ? (kin ? e.y - 0.7 : (b?.by ?? e.y)) : e.y, { flip: P.x < e.x, low: !!kin })
          break
        }
        case 'kill':
          this.show(FALL[kinOf(e.id) ?? 'knight'], e.x, e.y, { k: 1.2 })
          break
        case 'spawn':
          this.scene('spawn', e.x, e.y, { low: true })
          break
        case 'intro':
          this.scene('intro', e.x, e.y)
          break
        case 'phase':
          this.scene('bossphase', e.x, e.y)
          break
        case 'shatter':
          this.scene('shatter', e.x, e.y)
          break
        case 'victory': {
          const list = COLD_WORLDS.test(this.world(G)) ? COLD : FINALE
          for (const r of calm ? list.slice(1, 3) : list) this.show(r, e.x, e.y)
          break
        }
        case 'lock':
          this.scene('lock', P.x, P.y)
          break
        case 'gate':
          this.scene('gate', e.x || P.x, e.y + 1)
          break
        case 'crumble':
          this.scene(e.id === 'fall' ? 'crack' : 'crumble', e.x, e.y, { low: true })
          break
        case 'break':
          if (e.id === 'shot') this.show(POP, e.x, e.y)
          else this.scene(e.id === 'cache' || e.id === 'seal' || e.id === 'phase' ? e.id : e.id === 'crackHit' ? 'crumble' : 'crack', e.x, e.y) // prettier-ignore
          break
        case 'hazard':
          this.scene({ gust: 'gust', impact: 'impact', wave: 'wave', bile: 'bile', spear: 'fallspear', arch: 'crack' }[e.id] ?? 'flash', e.id === 'gust' ? P.x : e.x, e.y, { flip: e.n < 0 }) // prettier-ignore
          break
        case 'bell':
          this.scene('bell', e.x, e.y + 0.4)
          break
        case 'shard':
          this.scene(e.n >= 9 ? 'shards' : 'shard', e.x, e.y, { low: true })
          break
        case 'refund':
          this.scene('refund', e.x, e.y)
          break
        case 'payment':
          this.scene('bank', P.x, P.y)
          break
        case 'recover':
          this.scene('heal', P.x, P.y)
          break
        case 'purchase':
          this.scene(e.id.startsWith('altar') || e.id.startsWith('rank') ? 'draft' : 'buy', P.x, P.y)
          break
        case 'draft':
          this.scene('draft', P.x, P.y)
          break
        case 'unlock':
          this.scene('unlock', P.x, P.y)
          break
        case 'journal':
          this.scene('journal', e.x, e.y)
          break
        case 'interact':
          this.scene({ lantern: 'lantern', altar: 'candle', shrine: 'anchor', exit: 'teleport', reaperGate: 'teleport', ghost: 'wisp', observer: 'flash', forge: 'ember', inverter: 'anchor', memory: 'pages', cache: 'shards' }[e.id] ?? 'step', e.x, e.y) // prettier-ignore
          break
        case 'notice':
          if (e.id === 'sanctuary') this.scene('ember', e.x, e.y)
          break
        case 'af':
          this.message(e, P)
          break
        default:
      }
    }
  }
  private message(e: GameEvent, P: { x: number; y: number; face: number }) {
    const words = e.id.split(/[.:]/)
    for (let n = words.length; n > 0; n--) {
      const name = SAY[words.slice(0, n).join('.')]
      if (name)
        return this.scene(name, e.x || P.x, e.y || P.y, { flip: P.face < 0, low: name === 'coin' || name === 'charge' })
    }
  }

  // Weather

  private world(G: GameState) {
    const R = G.run!
    return this.v.C.rooms[R.rooms[R.ord]?.tid ?? '']?.world ?? ''
  }
  private wet = false
  /** Kind of weather of the present room. Rooms with a roof of their own have none. */
  sky(S: S): readonly [tile: number, a: number, drift?: number] | null {
    const id = S.geo.room.id
    if (/^(station|training|ub\.home|ub\.arena|living)/.test(id) || S.geo.room.role === 'sanctuary') return null
    const list = SKY[S.geo.room.world]
    return list ? list[Math.floor(hash(S.R.seed + Math.floor(S.R.ord / 2)) * list.length)]! : null
  }
  /** Rain, snow, leaves and mist in two depths, and splashes along the shelves. */
  weather(S: S, dt: number, front: boolean) {
    const { v, table } = this
    const kind = table && !v.o.calm && v.o.particles > 0 ? this.sky(S) : null
    if (!front) this.wet = !!kind && kind[0] in WET
    if (!kind) return
    const [tile, strong, drift = 0] = kind
    // Fights and warnings come first. The air thins out until they are over.
    const quiet = (S.R.boss ? 0.6 : 1) * (v.warning ? 0.55 : 1)
    // Mist in front of the figures stays thin, so that nobody can hide in it.
    const a = strong * (v.o.particles / 100) * quiet * (front ? (tile < 8 ? 0.3 : 0.45) : 1)
    const k = LARGE[tile] ?? 1
    this.air(tile, a, drift, front ? 1.6 * k : k, front ? 1.15 : 0.7, front)
    const wet = WET[tile]
    if (front) return
    if (wet)
      for (const p of S.sups) {
        if (p.ord !== S.R.ord || !v.onView(p.y)) continue
        if (wet[0]) this.splashes(wet[0], p.x0, p.x1, p.y, a * 0.9)
        if (Math.random() < dt * (p.x1 - p.x0) * 0.25)
          this.show({ id: wet[1], k: 0.9, up: true, a: 0.6 }, p.x0 + Math.random() * (p.x1 - p.x0), p.y, { low: true })
      }
    if (!STORM.has(tile)) {
      this.stroke.t = 9
      return
    }
    this.flash -= dt
    if (this.flash <= 0 && dt > 0) {
      this.flash = 8 + Math.random() * 10
      this.stroke = { t: 0, x: v.mid + (Math.random() - 0.5) * v.vw * 0.8 }
      this.onBolt(this.stroke.x - v.mid)
    } else this.stroke.t += dt
  }
  private air(tile: number, a: number, drift: number, k: number, near: number, front: boolean) {
    const { v } = this
    const [cols, , n] = this.table!.tiles[tile]!
    const tex = v.assets.get(`pack/vfx/tile-${tile}.webp`)
    if (!tex) return
    const storm = STORM.has(tile)
    const beat = Math.floor(v.time * 12)
    const i = storm ? RAIN[beat % RAIN.length]! : beat % n
    const [sx, sy] = [(i % cols) * TILE, Math.floor(i / cols) * TILE]
    const s = TILE * PX * k
    // The near layer runs ahead of the camera, the far one stays behind it.
    const depth = ((near - 1) * v.o.parallax) / 100
    const ox = (((v.time * drift - v.mid * depth) % s) + s) % s
    const oy = (((-v.y * depth) % s) + s) % s
    const x0 = Math.floor((v.mid - v.vw / 2 - ox) / s)
    const y0 = Math.floor((v.y - v.vh / 2 - oy) / s)
    for (let x = x0; x * s + ox < v.mid + v.vw / 2; x++)
      for (let y = y0; y * s + oy < v.y + v.vh / 2; y++)
        v.b.quad(tex, sx, sy, TILE, TILE, (x + 0.5) * s + ox, (y + 0.5) * s + oy, s, s, {
          a,
          add: tile === 31 ? 0.6 : 0,
        })
    const at = STROKE[Math.floor(this.stroke.t * 14)]
    if (!storm || front || !v.o.flash || at === undefined) return
    const [bx, by] = [(at % cols) * TILE, Math.floor(at / cols) * TILE]
    const big = v.vh * 0.72
    v.b.quad(tex, bx, by, 150, TILE, this.stroke.x, v.y + v.vh / 2 - big / 2, (big * 150) / TILE, big, { a: Math.min(0.7, a * 1.6) * v.o.flash / 100, add: 0.4 }) // prettier-ignore
  }
  /** The lower edge of a tile holds the splashes of that rain. */
  private splashes(tile: number, x0: number, x1: number, y: number, a: number) {
    const [cols, , n] = this.table!.tiles[tile]!
    const tex = this.v.assets.get(`pack/vfx/tile-${tile}.webp`)
    const i = Math.floor(this.v.time * 12) % n
    const h = 40
    for (let x = x0; x < x1 - 0.05; x += TILE * PX) {
      const w = Math.min(TILE * PX, x1 - x)
      this.v.b.quad(tex, (i % cols) * TILE, Math.floor(i / cols) * TILE + TILE - h, w / PX, h, x + w / 2, y + (h * PX) / 2, w, h * PX, { a }) // prettier-ignore
    }
  }
  /** Dust under running feet. Called once per picture. */
  feet(S: S, dt: number) {
    const { P } = S
    if (P.sup === null || Math.abs(P.vx) < 4) return void (this.stride = 0.8)
    this.stride += Math.abs(P.vx) * dt
    if (this.stride < 1.9) return
    this.stride = 0
    this.scene(this.wet ? 'wet' : Math.abs(P.vx) > 9 ? 'run' : 'step', P.x - P.face * 0.3, P.y - P.g * 0.8, { flip: P.face < 0, low: true }) // prettier-ignore
  }
  /** Files that have to stay on the graphics card. */
  keep(path: string) {
    return path.startsWith('pack/vfx/fx-')
  }
}
