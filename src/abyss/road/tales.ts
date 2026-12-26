import type { Memory } from '../sin.ts'

/** Words of the four-hour road. Everything here can be skipped at once and read again in the book of the road. */
export interface Tale {
  id: string
  who: string
  /** Circle, or 9 for the Nadir. */
  c: number
  /** Said first. A former decision may change it. */
  open: (o: Past) => string
  lines: string[]
  /** A decision. The first answer is the generous one. */
  ask?: { text: string; a: string; b: string; costA: string; gainB: string }
  /** Said after either answer, and on every later visit. */
  then?: [string, string]
}
export interface Past { m: Memory; picks: Record<string, number>; quests: Record<string, number> } // prettier-ignore
const say = (text: string) => () => text
/** A sentence that depends on what was decided one circle earlier. */
const since = (id: string, a: string, b: string, none: string) => (o: Past) =>
  o.picks[id] === 1 ? a : o.picks[id] === 2 ? b : none
const COST = '8 shards'
const GAIN = 'Gain 20 shards'

export const PEOPLE = [
  'Osric, the pilgrim', 'Ysolde, the dancer', 'Barnaby, the cook', 'Perpetua, the weigher', 'Corvin, the lock keeper',
  'Hesper, the reader', 'Aldous, the healer', 'Lisbet, the puppet maker', 'Ferran, the skater',
] as const // prettier-ignore

export const tales: Tale[] = [
  {
    id: 'limbo.pilgrim', who: PEOPLE[0], c: 0,
    open: say('You rang the lift down. I have been sitting here since the last bell fell.'),
    lines: ['My sister walks ahead of me. She thinks that I turned back.', 'I can walk, but I have no light.'],
    ask: { text: 'Osric looks at the lantern on your belt.', a: 'Fill his lantern', b: 'Sell him the oil', costA: COST, gainB: GAIN },
    then: ['Go on. I can see the stairs now.', 'A fair price. I will go slowly, then.'],
  },
  {
    id: 'lust.pilgrim', who: PEOPLE[1], c: 1,
    open: since('limbo.pilgrim', 'An old man passed with a bright lantern. He left a purse here for you.', 'An old man felt his way along the wall. He asked every one of us for a light.', 'Quiet. The music starts again when somebody speaks.'),
    lines: ['I danced so long that I forgot who had asked me.', 'My shoes are worn through. The palm would carry me out, if I dared to jump.'],
    ask: { text: 'Ysolde holds out a silver shoe.', a: 'Dance her to the edge', b: 'Take the shoe', costA: COST, gainB: GAIN },
    then: ['One, two, three. I had forgotten that dancing goes somewhere.', 'Keep it. It never fit.'],
  },
  {
    id: 'gluttony.pilgrim', who: PEOPLE[2], c: 2,
    open: since('lust.pilgrim', 'A barefoot woman danced through my kitchen. She laughed! She left you something by the pots.', 'A woman with one shoe sat here all night. She said that you had the other.', 'Mind the floor. It has been chewing since noon.'),
    lines: ['Cerberus eats whatever I cook, and then he eats the pot.', 'There is one loaf left. I baked it for somebody who never came.'],
    ask: { text: 'Barnaby breaks the loaf in two.', a: 'Pay for the hungry', b: 'Take the whole loaf', costA: COST, gainB: GAIN },
    then: ['Then I will light the stove again tomorrow.', 'Eat. Somebody should.'],
  },
  {
    id: 'greed.pilgrim', who: PEOPLE[3], c: 3,
    open: since('gluttony.pilgrim', 'It smells of bread up there. A cook sends his thanks, and I have weighed them.', 'A cook came down with empty hands. I had nothing to put on the other pan.', 'Do not touch the scales. They are the only honest thing here.'),
    lines: ['I weigh what people carry when they fall. Regret is heavier than gold.', 'My own pan has stood empty for eighty years.'],
    ask: { text: 'Perpetua points to the empty pan.', a: 'Put something on it', b: 'Empty the other one', costA: COST, gainB: GAIN },
    then: ['Look. It moves.', 'So it was worth that much to you. I will write it down.'],
  },
  {
    id: 'wrath.pilgrim', who: PEOPLE[4], c: 4,
    open: since('greed.pilgrim', 'The weigher sent word. She said that you may pass without paying, and that nobody ever did before.', 'The weigher sent word. She said that I should count my tools after you leave.', 'Stand still. The river hears footsteps.'),
    lines: ['Every gate here was built by two brothers. One shouted and the other left.', 'I am the one who shouted.'],
    ask: { text: 'Corvin holds a letter that was never sent.', a: 'Carry it to his brother', b: 'Read it aloud', costA: COST, gainB: GAIN },
    then: ['He keeps books, in the burnt library. He will pretend not to know me.', 'Yes. That is how I sounded.'],
  },
  {
    id: 'heresy.pilgrim', who: PEOPLE[5], c: 5,
    open: since('wrath.pilgrim', 'You have ink on your fingers. That is my brother’s hand. Give me a moment.', 'I know what my brother wrote. The whole river heard you read it.', 'Every face in this room is mine except one.'),
    lines: ['I burned the books that disagreed. Now I am looking for one line that I miss.', 'It said what to do when you were wrong.'],
    ask: { text: 'Hesper offers you the torch.', a: 'Help to search', b: 'Burn the last shelf', costA: COST, gainB: GAIN },
    then: ['Here it is. “Say so.” That is all that it says.', 'It is warm, at least.'],
  },
  {
    id: 'violence.pilgrim', who: PEOPLE[6], c: 6,
    open: since('heresy.pilgrim', 'A reader stopped here and said “I was wrong” to a tree. The tree let go of her.', 'There is ash in the wind. The thorns grow well in it.', 'Do not pull. The thorns only hold what struggles.'),
    lines: ['I came to cut people free. The forest learned my knife.', 'There is a stag in the bramble. He was kind to me once.'],
    ask: { text: 'Aldous gives you the knife.', a: 'Cut the stag free', b: 'Take the antlers', costA: COST, gainB: GAIN },
    then: ['He is limping, but he is walking away from here.', 'They will grow again. He will not trust us again.'],
  },
  {
    id: 'fraud.pilgrim', who: PEOPLE[7], c: 7,
    open: since('violence.pilgrim', 'A stag walked across my stage. It was the first honest entrance in years.', 'Somebody sold me antlers for the villain. I did not ask where they came from.', 'Which of us is holding the strings? No, look up first.'),
    lines: ['I carved a courier once. It learned to walk like you.', 'It asks me every night whether it is real.'],
    ask: { text: 'A wooden courier waits for your answer.', a: 'Give it your name', b: 'Sell it a mask', costA: COST, gainB: GAIN },
    then: ['It has gone to look for a door of its own.', 'It wears the mask well. Too well.'],
  },
  {
    id: 'treachery.pilgrim', who: PEOPLE[8], c: 8,
    open: since('fraud.pilgrim', 'A wooden fellow crossed the lake with your name and your walk. He held the ice open for me.', 'Somebody with your face took my skates. It was not you. I looked at the hands.', 'Stay on the pale ice. The clear ice is only pretending.'),
    lines: ['We were four on this lake. I knew that the ice was thin, and I said nothing.', 'They are still under it. They wave.'],
    ask: { text: 'Ferran cannot lift the hammer alone.', a: 'Break the ice with him', b: 'Take the hammer', costA: COST, gainB: GAIN },
    then: ['Three hands. I counted three hands.', 'Then I will stay and wave back.'],
  },
  {
    id: 'treachery.courier', who: 'The Fallen Courier', c: 8,
    open: (o) => o.m.duel ? 'The envelope is empty. The red scarf hangs from a spear of ice.' : o.m.allegiance > 0 ? 'I thought that you would be faster. I waited anyway.' : o.m.allegiance < 0 ? 'Every purse, every letter. I kept count, too.' : 'We never spoke, did we? Two couriers and one address.',
    lines: ['I wrote the last letter myself. I was afraid to arrive and find nobody.', 'It has no name on it yet.'],
  },
  {
    id: 'nadir.camps', who: 'The keeper of the ruins', c: 9,
    open: (o) => (o.m.projects?.length ?? 0) > 5 ? 'These stairs fell with you, and they still hold. You built well.' : (o.m.projects?.length ?? 0) > 0 ? 'I know this stone. You paid for it when you had little.' : 'You built nothing on the way. The bare rock carries you all the same.',
    lines: ['Whatever was made up there lands here in the end.'],
  },
  {
    id: 'nadir.parting', who: 'Footprints in the ash', c: 9,
    open: (o) => o.m.allegiance > 0 ? 'Two pairs of footprints. A rope is tied where the ledge ends.' : o.m.allegiance < 0 ? 'One pair of footprints. The rope is cut, and the cut is clean.' : 'No footprints but yours.',
    lines: ['Below, everything that you remember begins to fall upward.'],
  },
  ...(['limbo', 'lust', 'gluttony', 'greed', 'wrath', 'heresy', 'violence', 'fraud', 'treachery'] as const).map((c, i): Tale => ({
    id: `home.${c}`, who: PEOPLE[i]!, c: 9,
    open: since(`${c}.pilgrim`, HOME(i)[0], HOME(i)[1], '…'), lines: [],
  })),
  {
    id: 'school.master', who: 'Maren, who teaches', c: 5,
    open: say('You are early. Most of them come to me with the bell already ringing.'),
    lines: ['I carried letters for forty years. I fell every day, and I was never once lost.', 'Three things. Look before you drop. Rest where it is lit. And speak to people, for nobody else down there will.'],
  },
] // prettier-ignore
function HOME(i: number): [string, string] {
  return ([
    ['My sister was waiting on the bridge. She had kept my plate warm.', 'I found the bridge by its sound. My sister had already left.'],
    ['I dance on market days now. Both my shoes are ordinary.', 'I walk with one shoe. People ask, and I say that it was sold.'],
    ['Nobody goes home hungry from my door. Sit down.', 'I baked again, in the end. The first loaf was only for me.'],
    ['My pan is full. I stopped weighing.', 'I have written down what you owe. I will not ask for it.'],
    ['He wrote back. Four pages. He is furious, and he is coming to dinner.', 'My brother has not answered. I would not, either.'],
    ['I tell the children that I was wrong, and how to say so.', 'I remember the shelf that you burned. I write it down again, one line each night.'],
    ['The stag comes to the fence at dusk.', 'The fence is empty. I leave the gate open.'],
    ['The wooden fellow has a shop. He repairs strings.', 'He still wears the mask. Nobody here knows his face.'],
    ['We are three on the lake this winter, and we tie a rope.', 'I put up a sign by the lake. Somebody has to say it.'],
  ] as [string, string][])[i]!
} // prettier-ignore
export const taleOf = (id: string) => tales.find((t) => t.id === id)

/** Three errands. Each of them crosses three circles and ends in the hidden rooms. */
export interface Quest { id: string; name: string; at: [number, number, number]; steps: [string, string, string]; hints: [string, string, string]; end: string } // prettier-ignore
export const quests: Quest[] = [
  {
    id: 'bell', name: 'The Bell Founder’s Daughter', at: [0, 2, 6],
    steps: [
      'A mould for a small bell. Scratched into the clay: “For Agnes. Pour it where the fires never go out.”',
      'You pour the bell in the last oven of Gluttony. It is no larger than a cup, and it has no clapper.',
      'Agnes sleeps under the thorns. The bell rings once without a clapper, and she turns over and wakes.',
    ],
    hints: ['Search the hidden room of Limbo.', 'Carry the mould to the hidden room of Gluttony.', 'Carry the bell to the hidden room of Violence.'],
    end: 'Agnes hangs the little bell over your door. It rings before anybody knocks.',
  },
  {
    id: 'coin', name: 'Two Halves of a Coin', at: [1, 3, 7],
    steps: [
      'Half a coin on a ribbon. Two lovers cut it so that neither could spend it.',
      'The money changer of Greed has the other half in a drawer marked “worthless”. He lets you take it.',
      'Behind the mirror of Fraud two old people play cards. You put both halves on the table. Neither of them looks at the cards again.',
    ],
    hints: ['Search the hidden room of Lust.', 'Show the ribbon in the hidden room of Greed.', 'Bring both halves to the hidden room of Fraud.'],
    end: 'A card arrives without an address: two halves of a coin, glued together badly.',
  },
  {
    id: 'name', name: 'The Unwritten Name', at: [4, 5, 8],
    steps: [
      'A soldier’s tag, worn smooth. The one who dropped it still stands at the river and answers to nothing.',
      'The muster roll of Heresy is burned at the edge. One name is left between two holes: Tamsin.',
      'In the ice stands a soldier with an open mouth. You say “Tamsin”. The ice lets out one long breath.',
    ],
    hints: ['Search the hidden room of Wrath.', 'Look for the name in the hidden room of Heresy.', 'Say the name in the hidden room of Treachery.'],
    end: 'Tamsin answers the door of the inn. She says her name first, every time.',
  },
] // prettier-ignore
export const questAt = (c: number) => {
  const q = quests.find((v) => v.at.includes(c))!
  return { q, step: q.at.indexOf(c) }
}

/** Optional guardians, one for every circle. The first eight already live in the older halls. */
export const HUNTS = ['courier', 'cathedral', 'distance', 'archivist', 'angel', 'unborn', 'ninth', 'god', 'echo'] as const // prettier-ignore

export const giftText = {
  shock: ['Heavy landing', 'Impacts begin after seven metres and reach two metres farther.'],
  glide: ['Long glide', 'You sink a third slower while you glide.'],
} as const
export const craftText = {
  rend: ['Rend', 'Melee', 'Direct strikes right after a dash deal 25% more damage.'],
  recoil: ['Recoil', 'Ranged', 'A strike from beyond three metres lifts you once in every jump.'],
  tether: ['Tether', 'Rope', 'Letting go of the rope restores your dash.'],
} as const
export const CRAFT_COST = 60

/** The world at the end of the road: one line for every kind of decision. */
export function afterword(o: Past, giants: number): string[] {
  const kind = Object.entries(o.picks).filter(([k, n]) => k.endsWith('.pilgrim') && n === 1).length
  const built = o.m.projects?.length ?? 0
  return [
    kind >= 7 ? 'At the bridge they have set a table for ten.' : kind >= 4 ? 'Some of them wave from the bridge. Some look away.' : 'The bridge is quiet. You carried your own light, and it was enough.',
    built > 12 ? 'The camps have become villages. Smoke rises from every circle.' : built > 0 ? 'Here and there a lamp burns in the shaft where you built a camp.' : 'The camps stay dark for whoever falls next.',
    giants >= 27 ? 'No giant is left. The shaft breathes evenly.' : 'Something large still moves in the shaft.',
    ...quests.filter((q) => (o.quests[q.id] ?? 0) >= 3).map((q) => q.end),
  ]
} // prettier-ignore
