import { bosses, decor, extras, forms, travel, weapons } from './kit/content.mjs'
import { SPECIES } from './species.ts'
import { CHAPTER_NAMES, FAMILY } from './state.ts'

/** All copy of this layer. Names come from the source tables, everything else is written here. */

/** What the special action of a weapon does. It also ends the longer strings. */
export const WEAPON: Record<string, string> = {
  scythe: 'The harvest gives back a little health and cuts again where the enemy stood.',
  fangs: 'Four quick cuts land around the enemy after the blow.',
  cleaver: 'The floor breaks open ahead, step by step.',
  whip: 'Aim in eight directions. Hold the strike to swing the chain or catch an overhead ring.',
  greatsword: 'The weight runs on through the floor.',
  spear: 'Pins one enemy and sends a lance after it.',
  bells: 'Three rings of sound, each a little later.',
  grimoire: 'Three seals burst around the enemy after a moment. Every cut throws a drop of ink.',
  gauntlets: 'Throws an enemy up and follows it.',
  thread: 'Sews enemies together. Pain that one feels, all of them share.',
  hourglass: 'Everything but you runs slower for a while.',
  razor: 'Three rings fly out and come back to the hand.',
  unwritten: 'Draws a line that carries your feet and writes a seal over the enemy.',
  serpent: 'Two ribbons circle you and cut whatever comes close.',
  devourer: 'Swallows shots and throws them back as teeth. A full bite heals.',
  midas: 'Coins leap from wall to wall toward the next enemy. Every cut throws one.',
  leviathan: 'An anchor chain drags the light ones here and you to the heavy ones.',
  prophet: 'The last enemy that fell stands up and fights beside you.',
  labyrinth: 'Walls rise from the floor in a row. Brass seals cannot stand against it.',
  double: 'Your reflection repeats each blow a moment later.',
  zero: 'Leaves a bridge of ice and freezes what stands near.',
  paradox: 'A second you from a moment ago strikes with you.',
  letter: 'Reads the moment: wings in the air, a flurry in a string, a lance otherwise.',
  scarf: 'Opens like wings, lifts you out of danger and burns around you.',
}
/** Where a relic waits. */
export const RELIC_CLUE = (i: number): string =>
  i === 23
    ? 'It hangs in the first Sanctuary. It asks for every guardian power and three marks in each of the seven forms.'
    : i === 22
      ? 'In the undercroft below the Station, or at the end of the 88 Letters.'
      : `In the undercroft of ${CHAPTER_NAMES[i - 12] ?? 'the well'}.`

export const POWER_LINES = [
  'Three rings of sound', 'A storm that draws everything in', 'A bite that swallows shots', 'Coins that search for enemies', 'A chain that drags',
  'A helper from the last fallen enemy', 'A row of blows through the floor', 'A reflection that repeats your blows', 'A bridge of ice and a freezing breath', 'A cloud of cuts',
  'A second you from a moment ago', 'A throw into the air', 'Three seals that burst', 'Rings that come back', 'Whatever the moment needs', 'Walls that rise from the floor',
  'A pinning lance', 'Slow time', 'Threads that share pain', 'A written floor and a seal', 'Two circling ribbons', 'Wings and a ring of fire',
] as const // prettier-ignore

/** What the layer adds to each form: its own step, its finisher and one gift. */
export const FORM_LINES = [
  'Its step gives strength back.', 'Its step leaps from wall to wall.', 'Its step falls and breaks the floor.', 'Every blow repeats a little of the last enemy art.', 'Its step swings on the scarf.',
  'Every twelfth hit of a string heals.', 'Its step leaves a mark and returns to it.', 'All seven at once, a little softer. Gravity and time bend for as long as it lasts.',
] as const // prettier-ignore

export const DECOR_LINES = [
  'The weapons that rest today.', 'Somebody small insisted that it looks festive.', 'The valley as the moth remembers it.', 'Its strings know five short tunes.', 'It fits exactly one courier.',
  'Every answer you were given.', 'They ring when somebody comes home.', 'Kite sleeps here. Kite may be petted.', 'Every stair you have walked, drawn from memory.', 'Not opened yet. That is the best part.',
  'Books that nobody has to return.', 'Ink, paper and a lamp that never hurries.',
] as const // prettier-ignore
export const GUESTS = [
  'The Bellwright',
  'The Navigator',
  'The Cook',
  'The Notary',
  'The Ferry hand',
  'The Poet',
  'The Gardener',
  'The Twin',
  'The Keeper of names',
]
export const GUEST_LINES = [
  'The post has never looked so tidy.', 'Is that the map I gave you?', 'I brought you something from the market.',
] as const // prettier-ignore
/** One line per inscription. */
export const JOURNAL = [
  'The bell remembers every hand that pulled the rope.', 'Wind is a letter without a seal.', 'The hungry do not ask what you carry.', 'Weigh a promise against a mountain of gold.', 'An oar can be a bridge.',
  'The archive burned. Its words still walk.', 'A forest took root in a wound.', 'The mirror addressed its letter to me.', 'Some names survive even under ice.', 'In another well, I never left.', 'One last delivery. This one is addressed to you.',
] as const // prettier-ignore
/** Names of the undercrofts. */
export const UNDER = [
  'Below the Threshold', 'Below the Silk Mile', 'Below the Larder', 'Below the Counting Hall', 'Below the Ferry', 'Below the Archive', 'Below the Roots', 'Below the Gallery', 'Below the Ice', 'Below the Quantum Stair', 'Below the Last Station',
] as const // prettier-ignore

/** Prompts of the places. */
export const PROMPT: Record<string, string> = {
  'ub.mural': 'Read the inscription', 'ub.wall': 'The brass seal', 'ub.den': 'Enter the den', 'ub.run': 'Enter the hidden route', 'ub.star': 'Touch the fallen star', 'ub.refill': 'Four signs: restore yourself for 50 shards',
  'ub.scarf': 'The scarf on the hook', 'ub.exit': 'Go back', 'ub.mirror': 'Clothes and forms', 'ub.train': 'Practice', 'ub.guest': 'Say hello', 'ub.item0': 'Choose weapons', 'ub.item3': 'Play the harp', 'ub.item4': 'Sit down', 'ub.item7': 'Pet Kite',
  'ub.item10': 'Read', 'ub.item11': 'Arrange the room', 'ub.seal': 'Ring the seal', 'ub.parcel': 'The parcel', 'ub.pass': 'The passages', 'ub.goal': 'Take the marker', 'ub.bell': 'Ring the bell', 'ub.home': 'Go home for a while',
} // prettier-ignore

/** Short answers of the world. */
export const HEARD: Record<string, string> = {
  dry: 'Not enough Soul', turned: 'Shots turned around', 'power.none': 'No power chosen', 'finish.none': 'Only in a form', swallowed: 'Swallowed', weak: 'Weak point', bounced: 'Bounced', slammed: 'Against the wall', landed: 'Perfect landing',
  'anchor.set': 'This place is kept', 'anchor.back': 'Back again', 'hint.mural': 'An inscription near here explains this seal', 'hint.wall': 'It gives way to heavy blows', 'hint.seals': 'Three seals hold the parcel. Ring them from left to right',
  'hint.shards': 'Needs 50 carried shards', 'hint.lid': 'The lid only breaks under a Meteor Dive', 'hint.bell': 'The door listens to a bell at the bottom', 'seal.wrong': 'Wrong order. The seals fall silent', solved: 'The parcel is free', bell: 'The door above opens for twelve seconds',
  'bell.late': 'The door has closed', lid: 'The lid breaks', refill: 'Health, Soul and strength restored', 'hunt.lost': 'The hunter has lost your trail', 'foe.stole': 'It took some of your shards. Catch it', 'foe.answer': 'It answered your blow',
  'foe.second': 'It stops holding back', 'foe.caught': 'A chain holds you. Attack or dash to break free', surfed: 'Shot ridden', rest: 'Sitting down is allowed', 'stride.none': 'Only in a form',
} // prettier-ignore
/** Reason why a traversal technique did not start. */
export const WHY: Record<string, string> = {
  none: 'No technique learned yet', tired: 'Not enough strength', target: 'Needs an enemy near you', wall: 'Needs a wall beside you', roof: 'Needs a ceiling above', air: 'Only in the air', ground: 'Only just before the ground',
} // prettier-ignore

/** Lessons that appear once, at the first moment they are useful. */
export const LESSONS: { id: string; title: string; text: string }[] = [
  { id: 'heavy', title: 'Heavy attacks', text: '{heavy} strikes slower and breaks a stance. Hold it and let go for a charged blow with up to three steps.' },
  { id: 'string', title: 'Strings', text: 'A string goes on while blows keep landing. Mix {strike} and {heavy}, wait a moment between two cuts, or press {swap} in the middle to finish with both weapons.' },
  { id: 'art', title: 'Weapon arts', text: '{art} uses the special action of the weapon in hand and costs a little Soul.' },
  { id: 'guard', title: 'Guard', text: 'Tap {parry} just before a blow to turn it away. Hold it to soften blows that cannot be turned.' },
  { id: 'travel', title: 'Traversal', text: '{travel} uses the chosen technique, {cycle} changes it. Most of them cost strength, which returns on the ground.' },
  { id: 'power', title: 'Guardian powers', text: 'A fallen guardian leaves its power. {power} uses the chosen one for a little Soul.' },
  { id: 'overdrive', title: 'Overdrive', text: '{overdrive} spends 35 Soul for four seconds of faster and stronger attacks.' },
  { id: 'finish', title: 'Form finishers', text: 'In a form, {finish} ends the fight with a great blow for most of your Soul.' },
  { id: 'stride', title: 'Form steps', text: 'Every form has a traversal technique of its own. {stride} uses it for as long as the form lasts.' },
  { id: 'mural', title: 'Inscriptions', text: 'Old signs near the lessons of each circle teach a technique and tell where a brass seal can be broken.' },
  { id: 'den', title: 'Dens', text: 'A small door may lead to a den. Whoever keeps it leaves a crest, and crests help your strength to return faster.' },
  { id: 'hunter', title: 'Hunters', text: 'Reading an inscription wakes a hunter. It follows for seven rooms and keeps its wounds. A Sanctuary stops it.' },
  { id: 'parts', title: 'Breaking parts', text: 'Guardians have three parts: high, middle and low. A broken part opens a pause and takes away one of their attacks.' },
] // prettier-ignore

/** The nine ways a creature shows what comes next. */
export const RANK_NAME = ['', 'Den keeper', 'Hunter', 'Legend'] as const
export const speciesName = (i: number) => SPECIES[i]?.name.replace(' with ragged black scarf', '') ?? ''
export const weaponName = (w: string) => weapons[FAMILY.indexOf(w)]?.name ?? w

/** Names for a `new:` report: heading and line. */
export function found(what: string, n: number): { title: string; line: string } | null {
  switch (what) {
    case 'sign':
      return { title: `Inscription of ${CHAPTER_NAMES[n]}`, line: JOURNAL[n] ?? '' }
    case 'move':
      return { title: travel[n] ?? '', line: 'Learned' }
    case 'under':
      return { title: UNDER[n] ?? '', line: 'A new place' }
    case 'relic':
      return { title: weapons[n]?.name ?? '', line: 'A relic weapon joins the arsenal' }
    case 'decor':
      return { title: decor[n] ?? '', line: 'It waits in your room' }
    case 'route':
      return { title: 'Route mastered', line: 'Your strength grows by 5' }
    case 'crest':
      return { title: speciesName(n), line: 'Its crest helps your strength to return faster' }
    case 'hunter':
      return { title: speciesName(n), line: 'Its badge makes form finishers cost 3 Soul less' }
    case 'legend':
      return { title: speciesName(n), line: 'Its light makes powers cost 1 Soul less' }
    case 'power':
      return { title: bosses[n]?.spell ?? '', line: `Power of ${bosses[n]?.name ?? 'a guardian'}` }
    default:
      return null
  }
}
export const coatName = (i: number) => extras[i] ?? ''
export const SCARF = ['Post red', 'Bellflower blue', 'Candle gold', 'Moss', 'Violet hour', 'Ash white'] as const
export const formName = (i: number) => forms[i]?.name ?? ''
