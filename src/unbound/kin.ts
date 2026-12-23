import { isOwn, speciesOf } from './state.ts'

/** Nature of a creature. Its voice and the way it falls apart follow from it. */
export type Kin =
  | 'knight'
  | 'brute'
  | 'hound'
  | 'beast'
  | 'bull'
  | 'bird'
  | 'ghost'
  | 'siren'
  | 'swarm'
  | 'worm'
  | 'maw'
  | 'mud'
  | 'cat'
  | 'fire'
  | 'mage'
  | 'archer'
  | 'golem'
  | 'engine'
  | 'prism'
  | 'titan' // prettier-ignore
const CAST: Record<string, Kin> = {
  gargoyle: 'golem', wisp: 'ghost', sentinel: 'prism', leech: 'worm', imp: 'hound', acolyte: 'fire', duelist: 'knight', valkyrie: 'archer', fly: 'swarm',
} // prettier-ignore
/** Nature of the 114 creatures, in their order. */
const SPECIES = (
  'knight ghost ghost mage prism ghost bird siren worm knight siren swarm mage worm maw golem hound mud cat golem swarm brute archer golem knight worm brute mud archer brute ' +
  'fire fire golem fire swarm bird archer knight bird golem brute bull knight cat siren mage knight swarm ghost swarm knight worm ghost titan prism golem bird knight prism ghost worm cat mage beast swarm prism ' +
  'cat bird golem swarm brute maw archer bird golem brute hound titan mage mage siren siren engine maw titan mage engine brute siren titan beast golem siren cat engine knight brute hound brute golem mud mage bull ' +
  'knight hound beast bird titan swarm worm fire bird cat titan'
).split(' ') as Kin[] // prettier-ignore
export const kinOf = (kind: string): Kin | undefined => (isOwn(kind) ? SPECIES[speciesOf(kind)] : CAST[kind])
