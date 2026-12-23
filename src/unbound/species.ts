import bodies from './bodies.json' with { type: 'json' }
import { enemies } from './kit/content.mjs'

export type Way =
  | 'duel' | 'shoot' | 'blink' | 'guard' | 'sentinel' | 'flee' | 'dive' | 'dash' | 'parry' | 'charm' | 'swarm' | 'summon' | 'burrow' | 'eat'
  | 'throw' | 'hunt' | 'slam' | 'mimic' | 'pull' | 'trap' | 'web' | 'copy' | 'sting' // prettier-ignore
export type Trait =
  'brace' | 'rally' | 'phase' | 'regen' | 'leap' | 'enrage' | 'spines' | 'burst' | 'thief' | 'split' | 'none'
export interface Species {
  id: number
  name: string
  rank: 0 | 1 | 2 | 3
  world: number
  ways: Way[]
  trait: Trait
  fly: boolean
  body: [number, number]
  cell: number
}
/** Further attacks and the trait of every species. Together with the first attack no two species of a chapter fight alike. */
const HABITS = `
guard brace,trap rally,shoot phase,throw brace,pull regen,shoot thief,shoot leap,charm phase,web enrage,trap spines,swarm rally,dive burst,
throw regen,eat leap,throw burst,summon brace,eat enrage,throw burst,throw thief,slam brace,dash split,pull thief,trap leap,throw split,
web regen,slam enrage,duel enrage,web phase,dash leap,slam brace,shoot burst,blink phase,summon regen,sentinel rally,hunt leap,sentinel regen,
dash enrage,duel regen,summon rally,pull spines,duel enrage,guard brace,duel phase,shoot thief,copy split,pull rally,dash leap,burrow spines,
trap rally,sting split,duel split,shoot burst,charm phase,guard brace,sentinel spines,shoot brace,swarm leap,blink split,sentinel phase,pull regen,
web split,hunt leap,throw rally,dash enrage,swarm regen,swarm burst,blink thief,dive burst,throw brace,pull leap,slam rally,burrow thief,
sting spines,dive phase,sentinel rally,hunt brace,blink split,pull enrage,
trap blink rally,sentinel summon brace,trap duel spines,pull sting phase,dash throw enrage,eat swarm regen,throw guard brace,mimic summon thief,throw slam brace,
duel throw enrage,dive swarm split,sentinel slam brace,dash hunt enrage,trap web regen,blink charm phase,shoot trap phase,throw web leap,duel blink enrage,
sentinel duel brace,web duel leap,slam throw enrage,guard hunt brace,trap burrow leap,sentinel charm rally,shoot trap brace,dash blink leap,duel throw phase,
swarm trap leap,swarm charm regen,slam pull regen,dash throw brace,dash trap leap,shoot burrow burst,dive duel enrage,blink sentinel phase,dash trap brace`
  .replaceAll('\n', '')
  .split(',')
  .map((t) => t.trim().split(' '))
const FLYERS = new Set([2, 6, 11, 35, 38, 51, 52, 56, 58, 64, 65, 67, 70, 73, 106, 109])
const B = bodies as unknown as Record<string, [number, number, number]>

export const SPECIES: Species[] = enemies.map((e, i) => {
  const h = HABITS[i]!
  const [w, t, cell] = B[i]!
  return {
    id: i, name: e.name, rank: e.rank, world: e.world, ways: [e.ai as Way, ...(h.slice(0, -1) as Way[])], trait: h.at(-1) as Trait, fly: FLYERS.has(i),
    body: [Math.min(w, e.rank ? 3.2 : 1.8), Math.min(t, e.rank ? 3.4 : 2.1)], cell,
  } // prettier-ignore
})
/** Health on the scale of the existing weapons. */
export const healthOf = (i: number) => Math.round(enemies[i]!.hp * [1, 2.2, 1.7, 2.1][enemies[i]!.rank]!)
export const WAYS: Record<Way, string> = {
  duel: 'Two cuts with a step forward', shoot: 'A fan of three shots', blink: 'Appears beside you and cuts', guard: 'Waves along the floor from a braced stance',
  sentinel: 'A straight beam', flee: 'Keeps away and throws', dive: 'Swoops at your place', dash: 'A long charge', parry: 'Waits for a blow and answers it',
  charm: 'Draws you in', swarm: 'Shots in every direction', summon: 'Calls helpers', burrow: 'Breaks out of the ground below you', eat: 'A lunging bite that heals',
  throw: 'High throws', hunt: 'Leaps after you', slam: 'Jumps and shakes the floor', mimic: 'Snaps from a disguise', pull: 'A chain that drags you close',
  trap: 'Marks on the ground that burst', web: 'A slow net that holds', copy: 'Mirrors your steps, then charges', sting: 'A quick stab and a shot',
} // prettier-ignore
export const TRAITS: Record<Trait, string> = {
  brace: 'Its front turns light blows away. Heavy blows break the brace.', rally: 'Quickens others near it.', phase: 'Fades for a moment. Wait until it is solid.',
  regen: 'Heals when it is left alone.', leap: 'Follows from shelf to shelf.', enrage: 'Fights faster below half its health.', spines: 'Throws thorns when it is struck.',
  burst: 'Its remains burst after a short warning.', thief: 'A touch steals shards. Its fall returns them with interest.', split: 'Breaks into two small ones.', none: '',
} // prettier-ignore
export const HABIT_REV = 1
