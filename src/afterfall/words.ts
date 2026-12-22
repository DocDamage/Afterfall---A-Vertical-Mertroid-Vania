/** Story and help text of the expansion, keyed by stable ids. Names and rules come from the catalog. */
export interface Branch {
  /** What the resident asks for, shown until the puzzle is done. */
  task: string
  /** Extra help that the route hint and the third failed try show. */
  help: string
  theirs: string
  mine: string
  /** Visible consequence of each answer. */
  after: [string, string]
  plant: string
  /** Short greeting in the Station. */
  hub: string
}
export const BRANCHES: Record<string, Branch> = {
  bellspring: {
    task: 'Three street names lie under the water. Trace them from the highest to the lowest while the ice holds.',
    help: 'Use {ability} near the fall to freeze three steps. Touch the signs in the order 1, 2, 3.',
    theirs: 'I drew that street. Why do I remember drowning in it?',
    mine: 'A child drew the route before the first bridge was built.',
    after: ['The city stays quiet. Its paper fish spell IRI.', 'A bell rings below at every return. Mira adds a second line to the route.'],
    plant: 'Bottle reed', hub: 'Every line on this map was a street before it was a line.',
  },
  balcony: {
    task: 'Three letters are leaving on one gust. Catch all of them before it turns.',
    help: 'Hold {ability} in the shaft of rising air to climb, and let go to coast. The gust lasts six seconds.',
    theirs: 'Your handwriting leans into the wind. Both times.',
    mine: 'Two letters in the same hand bear dates a century apart.',
    after: ['A blank tag hangs from the moth.', 'Senn stitches IRI into the inside of the scarf.'],
    plant: 'Mail poppy', hub: 'Hold still. No, the scarf. You may breathe.',
  },
  kitchen: {
    task: 'The three bowls are plugged. Drain them from the highest to the lowest.',
    help: 'Stand by a bowl and press {ability}. Begin at the top.',
    theirs: 'Your mother said you would come. You told me you had no mother.',
    mine: 'My favorite meal was waiting for me here before I arrived.',
    after: ['Three travelers gather at the tea table.', 'A climbing vine reaches the loft.'],
    plant: 'Kernel vine', hub: 'Eat first. The stairs were here yesterday too.',
  },
  mint: {
    task: 'Weights of one, two and three must hang level. Nothing may be left over.',
    help: 'Choose a weight with {interact}, send it with {left} or {right}, and set it down with {interact}. One and two balance three.',
    theirs: 'You bought this hour yesterday. I have sold it for a hundred years.',
    mine: 'The hour bell was melted after I heard it ring.',
    after: ['A ticking clock returns to the concourse.', 'A patient leaves the infirmary to help Venn.'],
    plant: 'Penny moss', hub: 'I weigh practice, not promises. Show me your hands.',
  },
  ferry: {
    task: 'The mooring needs one line through three rings, tied without setting a foot down.',
    help: 'Aim and use {hook} on each ring. Reach the next one before the rope goes slack, then land on the lowest shelf.',
    theirs: 'I saw the knot come loose. I still have the severed end.',
    mine: 'I cut the rope. The ferryman remembers watching me untie it.',
    after: ['Sol keeps the last fare in a glass case.', 'An empty punt brings a new passenger at every visit.'],
    plant: 'Rope lily', hub: 'Every door is a crossing. Some of them have water.',
  },
  ash: {
    task: 'One sentence survived the fire. Read its three pages in the order that makes sense.',
    help: 'Press {ability} to bring the ink back, then {interact} at the pages in the order 2, 1, 3.',
    theirs: 'The last word is yours. The silence after it is mine.',
    mine: 'Every version ends on the same unprinted beat.',
    after: ['Engraved names line the Museum.', 'Paper cranes cross the Museum ceiling.'],
    plant: 'Inkcap', hub: 'Please look with your eyes. The paper is older than the building.',
  },
  root: {
    task: 'Three animals wear iron collars. Cut the iron and touch nothing else.',
    help: 'Stand beside a collar and press {ability}. A blade that touches its wearer frightens all of them.',
    theirs: 'It knew your coat before it knew you.',
    mine: 'The oldest stag bowed to an empty coat.',
    after: ['The stag sleeps beside Taro.', 'Antler shadows wander where the cages stood.'],
    plant: 'Antler fern', hub: 'Everything that ever chased you is written down here. Mostly they were hungry.',
  },
  glass: {
    task: 'Six figures stand in the mirrors. Only three of them cast a shadow. Strike those.',
    help: 'Hold {ability} to see the true shadows, then strike each one. The figure on the other side is a copy.',
    theirs: 'You left first. I grew old on this side.',
    mine: 'My reflection stayed when I walked away.',
    after: ['The broken glass becomes a mosaic in the ring.', 'A sparring ghost signs its name: Iri.'],
    plant: 'Mirror ivy', hub: 'Again. This time without the part where you fall over.',
  },
  lake: {
    task: 'Four bells answer each other through the ice. Ring them in the same order before the chord dies.',
    help: 'Press {ability} at the resonator to hold the chord. Strike the bells in the order 1, 3, 2, 1.',
    theirs: 'Listen closely. Someone is climbing inside the note.',
    mine: 'The chord contains all the rooms I have fallen through.',
    after: ['The whole choir joins the theme of the Station.', 'One bar in sixteen falls silent.'],
    plant: 'Choir frost', hub: 'Sit. The rest is part of the song.',
  },
} // prettier-ignore

export const TALE = {
  letter: 'A letter with your name on it. The wax is still wet.',
  seal: 'A small hand seals a letter.',
  open: 'I remember posting this tomorrow.',
  moth: 'The stamp unfolds into a paper moth.',
  endings: {
    letter: { name: 'Deliver', lines: ['The moth folds itself around the bridge.', 'To the child who drew the first street.', 'The child opens the same envelope and begins to descend.'] },
    chorus: { name: 'Read aloud', lines: ['We remember different lives.', 'We carried the same letter.', 'One window lights for each voice. Iri stays.'] },
    rest: { name: 'Leave open', lines: ['A grain of sealing wax holds a very small star.', 'You can put it down now.', 'Iri puts the letter on the sill.'] },
  },
} as const // prettier-ignore

/** Rules and goal of each challenge as the player reads them. */
export const RULES: Record<string, [string, string]> = {
  plus: ['The story again with your weapons and relics. Waves arrive in the opposite order, every trial hides one armored elite, enemies have a quarter more health and hit for one more.', 'Ring the last bell in Nadir'],
  rush: ['Nine guardians, then Nadir. Two health return after each victory. The marathon adds the three Quantum guardians, the Reaper and every hidden guardian you have found.', 'Defeat every guardian on the list'],
  ascent: ['The way home. Nine shafts lead upward from Nadir to the bridge, and the floor below never comes back.', 'Ring the village bell'],
  daily: ['The same three circles for everybody on one day. Everyone carries the scythe, the Pendulum Ash and six health.', 'Defeat the three guardians of the day'],
  hardcore: ['One life in a slot of its own. No Echo, no second try at a guardian. Death ends this attempt and nothing else.', 'Ring the last bell without dying'],
  expedition: ['For exploring. Enemies deal half damage, bells secure everything, and a fall only restarts the room.', 'Answer all nine letters'],
  style: ['Three arenas of ninety seconds with enemies that keep returning. New moves, links in the air and counters score. Repetition does not.', 'Reach 1,500 in each arena'],
  random: ['The seed decides which vault holds which reward and which squad guards which trial. Everything you need stays in its place.', 'Ring the last bell in Nadir'],
  infinite: ['Quantum floors without a merchant and without bought ranks. Six health, a weapon of your choice and one card after each guardian.', 'Go as deep as you can. The title comes with loop five'],
  nightmare: ['Every third guardian attack is followed by a second marked one after half a second. Smaller enemies learn to feint.', 'Ring the last bell in Nadir'],
} // prettier-ignore

export const ABILITIES: Record<string, { name: string; text: string }> = {
  frost: { name: 'Frost', text: 'Freezes falling water and holds a note in the ice.' },
  draft: { name: 'Draft', text: 'Rides a column of rising air while you hold it.' },
  drain: { name: 'Drain', text: 'Pulls the plug from a basin.' },
  weight: { name: 'Weight', text: 'Leans on a stamped pan with the weight of three.' },
  chain: { name: 'Chain', text: 'Throws the hook from ring to ring without landing.' },
  ink: { name: 'Ink', text: 'Brings burned writing back for three seconds.' },
  cut: { name: 'Cut', text: 'Opens a marked collar and nothing else.' },
  truth: { name: 'Truth', text: 'Shows which reflection casts a shadow.' },
}

/** One clue for each kind of missing journal entry. */
export const CLUES = {
  letters: 'Look for the brass latch beside the first shelf of a circle’s vault.',
  weapons: 'Each resident gives a weapon with their letter.',
  forms: 'The first seven letters each wake one form.',
  worlds: 'Expanded Quantum passes through every small world once in thirteen loops.',
  seals: 'The last floor of a small world can open a door for those who play by its law.',
  events: 'Pull the red lever in the Station and listen at the Sanctuary bell.',
  endings: 'The letter desk in the Station waits for the guardian below.',
} as const

export const TROPHIES: Record<string, [string, string]> = {
  post: ['First Post', 'Answer the first letter.'],
  station: ['All Aboard', 'Answer all nine letters.'],
  seals: ['Eight Seals', 'Win every hidden seal.'],
  forms: ['Seven Faces', 'Wake every form.'],
  armory: ['Armory', 'Receive all eight new weapons.'],
  style: ['Triple S', 'Reach a style of 2,200.'],
  observer: ['Small Worlds', 'Visit all ten small worlds.'],
  omens: ['Forecast', 'Meet the goal of every event.'],
  rest: ['Open Letter', 'Leave the letter open.'],
  archive: ['Complete Archive', 'Fill all 52 journal entries.'],
}
export const ENDING_NAMES: Record<string, string> = { letter: 'Deliver', chorus: 'Read aloud', rest: 'Leave open' }

export const FACILITY: Record<string, { name: string; use: string }> = {
  bell: { name: 'Station bell', use: 'Ring for every service' },
  lever: { name: 'Red lever', use: 'Look at the weather lever' },
  desk: { name: 'Letter desk', use: 'Sit at the letter desk' },
  workshop: { name: 'Workshop', use: 'Work with Venn' },
  training: { name: 'Training ring', use: 'Train with Nyx' },
  portal: { name: 'Portal chamber', use: 'Ask Sol for a crossing' },
  map: { name: 'Map room', use: 'Read Mira’s map' },
  garden: { name: 'Greenhouse', use: 'Look at the garden' },
  clock: { name: 'Loft clock', use: 'Look behind the clock' },
  residence: { name: 'Residence', use: 'Go to your room' },
  museum: { name: 'Museum', use: 'Visit the pedestals' },
  research: { name: 'Research library', use: 'Open the bestiary' },
  music: { name: 'Music room', use: 'Listen with Rin' },
}

/** Prompt line for every request of the simulation. */
export const PROMPT: Record<string, string> = {
  'af.latch': 'Try the brass latch', 'af.lift': 'Use the lift', 'af.letter': 'Look at the sealed letter', 'af.door': 'Go to the Last Station',
  'af.hidden': 'Open the hidden door', 'af.stall': 'Look at the stall', 'af.weight': 'Take this weight', 'af.page': 'Read this page',
} // prettier-ignore

/** Short warnings of the hidden guardians: what comes, then what helps. */
export const CAPTIONS: Record<string, string> = {
  needle: 'Spear. Roll or parry', retrace: 'Your steps return. Leave the footprints', shear: 'Low blade. Jump', stomp: 'Two waves. Hop',
  rain: 'Falling glass. Stand under an arch', toll: 'Bell pulse. Parry on the ring', edict: 'Falling seal. Leave its column', pull: 'It breathes in. Hold away',
  bite: 'Bite in front. Cross behind', seam: 'The sides vanish. Stand in the middle', egg: 'Three eggs. Stand between the shadows', age: 'Growing ring. Dash through the rim',
  summon: 'Ink copies. Break the spine', ink: 'Ink pool. Use the hook', read: 'It has read you. Change height', counter: 'Silver line. Wait, then parry',
  orbit: 'Circling stars. Stay inside', silence: 'Silence. Do not attack',
} // prettier-ignore

/** Law, power and danger of each small world, shown on arrival and in the journal. */
export const LAWS: Record<string, [string, string]> = {
  mobius: ['Falling out of the bottom brings you back to the top, turned over. The third pass is real.', 'Anchor seam keeps one side through the next pass.'],
  garden: ['Two gardens share this place until you touch the first flower.', 'Exchange trades places with your mirror image.'],
  fractal: ['Two thresholds nest this room inside itself. Twice inward opens the way.', 'Pocket portal joins this ledge to the next one, once.'],
  library: ['Every book you touch writes a rule into the room.', 'Redact holds the nearest shot in the air.'],
  negative: ['The dark outline is solid. The bright shape is not.', 'Gravity turn makes you fall upward for a moment.'],
  clock: ['Time runs fast at the walls and slowly in the middle.', 'Time stop holds one enemy or one hand of the clock.'],
  nursery: ['Bud, leaf and ring take turns.', 'Echo body repeats your last two seconds and can hold a plate.'],
  color: ['Three pigments wake the spring, the wind and the hook.', 'Collapse lays two outlined stones into one shelf.'],
  dream: ['The loom remembers your jumps and dashes and builds the next room from them.', 'Recall returns to where you last stood.'],
  observer: ['Ledges move only when you turn away.', 'Still eye holds them where they are.'],
} // prettier-ignore
export const DECOR: Record<string, string> = { linen: 'Linen', moss: 'Moss', midnight: 'Midnight' }

/** Messages for events that carry no page of their own. */
export const NEWS: Record<string, string> = {
  desk: 'A letter desk waits in the Last Station', 'form.end': 'The form lets go', 'form.safe': 'Forms rest in safe rooms', 'power.fail': 'Not yet', 'power.none': 'Nothing here answers to that',
  'puzzle.reset': 'It begins again', 'puzzle.end': 'The effect fades', 'floor.reset': 'The room begins again', 'door.wrong': 'That door was ink',
  'annex.fall': 'The water carries you back', 'room.again': 'The room begins again', 'silence.alarm': 'Something heard you', 'feather.down': 'Grounded',
  'weight.pick': 'Choose a side', 'page.blank': 'The page is blank without ink', 'armor.break': 'The armor breaks', 'gravity.back': 'Down is down again',
  'plate': 'The plate holds', 'blood.mark': 'A crescent marks one of them', 'climb.fall': 'The step holds you',
} // prettier-ignore

/** New control lessons, given when the letter is accepted or when the first new weapon arrives. */
export const GUIDE: { id: string; title: string; text: string }[] = [
  { id: 'af.swap', title: 'Two weapons', text: '{swap} changes weapons. After a hit it also links the next attack.' },
  { id: 'af.ability', title: 'World ability', text: '{ability} uses what the place in front of you answers to.' },
  { id: 'af.transform', title: 'Forms', text: '{transform} takes on a form for a full charge. Techniques and parries fill it.' },
  { id: 'af.execute', title: 'Finishing', text: '{execute} beside a staggered enemy with little health ends it.' },
  { id: 'af.skill', title: 'Weapon skill', text: 'Hold {hook} and press {strike} for the weapon’s skill.' },
  { id: 'af.launch', title: 'Lifting', text: '{up} + {strike} lifts light enemies. {down} + {strike} in the air plunges.' },
  { id: 'af.guard', title: 'Directional parry', text: 'Aim toward a strike as you answer it. A very late answer sends shots back.' },
  { id: 'af.dodge', title: 'Perfect dodge', text: 'Dash at the last moment to slow the danger.' },
  { id: 'af.tech', title: 'Guardian techniques', text: 'Hold {ability} and press {strike} for the technique learned from a seal.' },
] // prettier-ignore

/** Plain-language rules for the challenge board. */
export const RECORD: Record<string, string> = {
  plus: 'Second story copy', rush: 'Best time', ascent: 'Best time', daily: 'Best day', hardcore: 'Best time', expedition: 'Best time',
  style: 'Best total', random: 'Best time', infinite: 'Best floor', nightmare: 'Best time',
} // prettier-ignore
