/** Every text of the living world that is not a name or a rule of the kit's catalog. Keyed by stable ids. */

/** Prompt of an object in the world. A part after the colon names one object of that kind. */
export const PROMPT: Record<string, string> = {
  'living.spare': 'Lower the blade and let them go',
  'living.leave': 'Go back',
  'living.onward': 'Go on',
  'living.sit': 'Sit down',
  'living.sit:dock': 'Sit at the dock',
  'living.look': 'Look closer',
  'living.look:scarves': 'Look at the lowest hook',
  'living.look:bed': 'Look at the silent loom',
  'living.look:again': 'Read the blank page',
  'living.show': 'Look at the glint',
  'living.card': 'Write this down',
  'living.scene': 'Follow the glint',
  'living.scene:descent': 'Take the long way',
  'living.scene:names': 'Walk through the garden of names',
  'living.scene:chamber': 'Open the side door',
  'living.scene:recursive': 'Step into the particle',
  'living.scene:mothcity': 'Follow the moth',
  'living.talk': 'Speak',
  'living.telescope': 'Look through the telescope',
  'living.window': 'Watch the railway',
  'living.lens': 'Look through the lens',
  'living.page': 'Read the page',
  'living.plinth': 'Ring this bell',
  'living.prize': 'Listen to the whole recording',
  'living.use': 'Touch',
}
/** What `living.use` does inside each quiet space. */
export const USE: Record<string, string> = {
  names: 'Read the name on the planter', recursive: 'Look through the telescope', coin: 'Hold the coin against the glass', bed: 'Switch the lamp',
  scarves: 'Unfold this scarf', truce: 'Bow', fisher: 'Bring in the line',
} // prettier-ignore

/** Title and first line of every quiet space. */
export const SPACE: Record<string, { name: string; line: string; how: string }> = {
  letters: { name: 'Rain of Letters', line: 'Every one of them was going to be sent tomorrow.', how: 'Stand under a glowing envelope to catch it.' },
  orchestra: { name: 'The Frozen Orchestra', line: 'Nine players, one held breath.', how: 'Walk past the players from left to right.' },
  names: { name: 'Garden of Forgotten Names', line: 'Someone has been watering these.', how: 'Stop at a planter to read it.' },
  descent: { name: 'The Silent Descent', line: '', how: 'There is nothing to do. Fall.' },
  sunrise: { name: 'The Smallest Sunrise', line: 'It is warm here, and it is the size of a seed.', how: 'Watch, or sit for as long as you like.' },
  recursive: { name: 'The Smallest Bridge', line: 'A courier stands at a telescope and looks down.', how: 'Look through the telescope three times.' },
  giant: { name: 'The Long Stride', line: 'The towers lean to let someone through.', how: 'Watch the shadow cross the three towers.' },
  coin: { name: 'The Last Coin', line: 'The display is locked. It has no price tag.', how: 'Hold the coin against the glass. It stays yours.' },
  scarves: { name: 'The Lost Ends', line: 'Three rows of hooks, and not one empty.', how: 'Walk along the rows and unfold a scarf.' },
  truce: { name: 'Lay Down Arms', line: 'The knight has not blinked since the war ended.', how: 'Stand still until the sword is lowered, then bow.' },
  bed: { name: 'Still Awake', line: 'The blanket is still warm.', how: 'Switch the lamp and look at its shadow.' },
  fisher: { name: 'Catch and Release', line: 'He makes room for you without turning around.', how: 'Wait until the bobber lifts, then bring in the line.' },
  stairs: { name: 'A Step Behind', line: 'They go up. Nothing here goes up.', how: 'Climb the seven steps as they appear.' },
  again: { name: 'First Names', line: 'The page was blank until you stood in front of it.', how: 'Read the page.' },
  sleeper: { name: 'Soft Ground', line: 'The hill takes a breath, and so do you.', how: 'Stand still and feel it breathe.' },
  mothcity: { name: 'Night Shift', line: 'The day shift has gone home.', how: 'Walk around. The bell takes you back.' },
  chamber: { name: 'The Bell Chamber', line: 'Ten notes, and a door that was always here.', how: 'Ring the nine plinths, or listen to the recording above.' },
} // prettier-ignore

/** Painted journal pages of the ten encounters carry their own line. These describe the rest of the archive. */
export const RARE_NOTE: Record<string, string> = {
  limbo: 'Envelopes fell past the lanterns for a while, all addressed in the same careful hand.',
  lust: 'One letter went the other way. It turned three times and rose out of sight.',
  gluttony: 'A teacup grew a tree. The cook asked it to keep the noise down.',
  greed: 'Every coin in the hall stopped in the air for two beats, as if someone had asked its price.',
  wrath: 'Something under the far bank opened one eye, looked, and let the river cover it again.',
  heresy: 'The burned pages folded themselves into a small chapel and stood until the candle leaned.',
  violence: 'Antlers opened along the path like doors in spring.',
  fraud: 'A second courier climbed out of the frame and walked the last room backward.',
  treachery: 'Nine musicians under the ice held the chord until I had walked past the last of them.',
  nadir: 'I took the long way down. It made no sound at all.',
  quantum: 'Inside the last lens a sun came up. It lit one chair.',
}
export const TELL_NOTE: Record<string, string> = {
  limbo: 'The lantern keeper waves twice to whoever waits by the bell.',
  lust: 'The wind still says goodbye in a voice I know.',
  gluttony: 'The plate on the shelf is never the way I left it.',
  greed: 'The carved heads look at my pouch, not at me.',
  wrath: 'When the lightning comes, the river is full of one single animal.',
  heresy: 'Books mend themselves as long as nobody watches.',
  violence: 'The trees lean away from a drawn blade.',
  fraud: 'My reflection starts first.',
  treachery: 'The three under the ice have changed places again.',
  nadir: 'The far lights keep time with my heart.',
  quantum: 'A whole city grew old inside a speck of dust.',
}
/** Short captions of the ambient sights while they happen. */
export const TELL_SAY: Record<string, string> = {
  limbo: 'A lantern swings twice in the dark', lust: '', gluttony: 'The plate has changed', greed: 'Stone heads turn', wrath: 'Something huge lies under the river',
  heresy: 'Paper settles behind you', violence: 'The trees lean back', fraud: 'The reflection moves first', treachery: 'The figures under the ice have moved', nadir: 'The far light beats', quantum: 'Lights go out in a tiny city',
} // prettier-ignore

/** Observation cards of the ten Quantum worlds. */
export const ODD_NOTE: Record<string, string> = {
  mobius: 'Seventeen stars keep the shape in which I last landed.',
  garden: 'Somebody walks the other branch, three beats ahead, and never looks back.',
  fractal: 'The crystal holds this room. That room holds a crystal.',
  library: 'The book on the lectern is about the person reading it.',
  negative: 'A wisp the size of my hand throws a shadow the size of a whale.',
  clock: 'This clock only counts the visits until the next train.',
  nursery: 'Two moths greet each other with the same wing.',
  color: 'My footprints arrive a moment before I do.',
  dream: 'Under the loom, somebody repeats the last steps of my last life.',
  observer: 'Inside the particle there is a station. Inside the station there is a window.',
}

/** Hints of the ten encounters: a circle at most, then the exact step when asked twice. */
export const CLUE: Record<string, [string, string]> = {
  limbo: [
    'The lesson of Limbo has more than one tower.',
    'Wait for eight seconds at the marked spot by the upper tower.',
  ],
  greed: [
    'Greed has a display that wants to see very little money.',
    'Reach the marked display in the vault with exactly one carried shard.',
  ],
  lust: ['Something hangs low in the vault of Lust.', 'Look at the lowest cloth hook in the vault.'],
  violence: [
    'Someone in Violence is tired of standing guard.',
    'Open the quiet actions, put the weapon away and wait three seconds by the knight.',
  ],
  dream: ['A loom in the Dream is not running.', 'Look at the silent loom on the first floor of the Dream.'],
  wrath: ['The river in Wrath has a quiet bank.', 'Sit at the dock in the vault and stay for twelve seconds.'],
  fraud: [
    'A silver shelf in Fraud does not like to be crossed forward.',
    'Hold the quiet control and walk backward for three seconds on the silver shelf.',
  ],
  heresy: ['Heresy keeps a page for whoever comes back.', 'Read the blank page in the vault during New Game+.'],
  gluttony: [
    'The ground in Gluttony is softer than it looks.',
    'Stand for five seconds on the breathing shelf of the lesson.',
  ],
  treachery: [
    'The moth knows a way through Treachery.',
    'Bring all nine residents home, then follow the moth in the vault.',
  ],
}

// The Station

export const LEISURE: Record<string, { name: string; note?: string }> = {
  draw: { name: 'Take the weapon in hand' }, sheathe: { name: 'Put the weapon away' }, look: { name: 'Look around' }, adjust: { name: 'Tighten the scarf' },
  inspect: { name: 'Look at the weapon' }, sit: { name: 'Sit down' }, journal: { name: 'Read the latest unsent letter' }, keys: { name: 'Play the bell keyboard' },
  tea: { name: 'Sit at the tea table' }, feed: { name: 'Feed the insects' }, candle: { name: 'Candle' }, rearrange: { name: 'Move' }, read: { name: 'Read what lies open here' },
} // prettier-ignore
export const FURNITURE: Record<string, string> = {
  linen: 'The linen chest',
  stool: 'The stool',
  planter: 'The planter',
  lamp: 'The lamp',
}
export const READING = [
  'Senn’s order book: “One scarf, red. Paid for twice. Never collected.”',
  'A timetable without years. Someone has ruled a line under every arrival and under no departure.',
  'A child’s drawing of the bridge. The courier on it is taller than the bell.',
  'Rin’s rehearsal notes: “Bar sixteen: do nothing. Do it well.”',
]
/** Conversations: a first line, one that remembers each answer, and what they say to each other. */
export const TALK: Record<string, { first: string; kept: [string, string]; pair: [string, string, string]; later: string }> = {
  bellspring: {
    first: 'I have started a map of this station. It keeps getting one door longer.',
    kept: ['You let the streets sleep. I drew them in pencil, so they can still turn over.', 'You woke the lower bells. I can hear which street I am drawing.'],
    pair: ['balcony', 'Does the map still fit?', 'Only when you fold it twice.'],
    later: 'North is wherever the train is not.',
  },
  balcony: {
    first: 'Sit. No, not on the coat. On the coat’s chair.',
    kept: ['You posted it without a name. The answer came anyway, addressed to “You know who”.', 'You signed it Iri. I have sewn the name where only you will feel it.'],
    pair: ['bellspring', 'You have a river on your sleeve.', 'It was a road this morning.'],
    later: 'Wind is just a customer that never pays.',
  },
  kitchen: {
    first: 'Eat something. Falling is no excuse.',
    kept: ['You fed the travelers. They left the plates clean and the door open.', 'You planted the last kernel. It is taller than Taro and complains less.'],
    pair: ['mint', 'You have not touched your soup.', 'It has not reached its value yet.'],
    later: 'A kettle knows when somebody is about to arrive.',
  },
  mint: {
    first: 'An hour here costs an hour. I have checked.',
    kept: ['You gave me back the old clock. It is slow. I have stopped correcting it.', 'You gave the time to the sick. One of them repairs clocks now.'],
    pair: ['kitchen', 'What do I owe you for the bread?', 'You could finish it.'],
    later: 'I weighed the silence between two trains. It is not nothing.',
  },
  ferry: {
    first: 'I ferry people across the platform now. The tip is better.',
    kept: ['You kept the last fare. I look at it when somebody asks why I stay.', 'You let them cross for free. The punt has not been empty since.'],
    pair: ['root', 'Your deer drank from my boat.', 'It says the boat drank first.'],
    later: 'Rivers do not end. They just stop explaining themselves.',
  },
  ash: {
    first: 'Clean hands, please. Or at least honest ones.',
    kept: ['You preserved the names. I read three of them aloud every morning.', 'You released the names. The shelf is empty, and it hums.'],
    pair: ['lake', 'Did the page survive?', 'The silence did.'],
    later: 'I found a book about tomorrow. The last chapter is wet.',
  },
  root: {
    first: 'He does not bite. The stag, I mean. I make no promises about myself.',
    kept: ['You led the stag home. He sleeps with his head on my good foot.', 'You opened the gate. Some nights they come back and look in at the window.'],
    pair: ['ferry', 'Your rope smells of river.', 'Everything I own smells of river.'],
    later: 'Most teeth are only a question about distance.',
  },
  glass: {
    first: 'Your guard is low. So is mine. Sit down before either of us has to prove it.',
    kept: ['You broke the mirror. I train against the pieces. Seven of them are left-handed.', 'You asked it for a name. It still answers, but only when I miss.'],
    pair: ['balcony', 'My sleeve is torn again.', 'Then stop winning so closely.'],
    later: 'A feint is a small lie with good manners.',
  },
  lake: {
    first: 'Listen. No. Before that.',
    kept: ['You finished the song. We sing it slowly, so that it lasts to the stairs.', 'You rested for one beat. It is the bar that everybody waits for.'],
    pair: ['ash', 'You turned two pages at once.', 'The music did not mind.'],
    later: 'The train is a quarter tone flat. I have written to them.',
  },
} // prettier-ignore
/** What somebody in the Station says about the guardian that won last. */
export const SURVIVOR: Record<string, string> = {
  courier: '“She stood the way you stand. I looked at her boots and they were mine.”',
  cathedral: '“Count the steps. When it stops walking, stop counting and run.”',
  angel: '“It read my name and then the things I had not done.”',
  distance: '“I walked for a day. It was the length of a table.”',
  unborn: '“It cried once. By the time I turned around, the trees were old.”',
  archivist: '“It had a drawing of me. The drawing was better at it.”',
  ninth: '“It hit me with my own three favorite swings. In order.”',
  god: '“The choir lost a voice for every step. In the end there was only my heart, and it was off beat.”',
}
export const SURVIVOR_ANY = '“I got away. Do not ask me how. Ask me how often.”'

export const VIEWS: { id: string; art: string; name: string; text: string }[] = [
  {
    id: 'surface',
    art: 'bridge',
    name: 'The surface',
    text: 'The village bridge, far above. Somebody has left a lantern on the rail.',
  },
  { id: 'train', art: 'train', name: 'The train', text: 'Lit windows cross the dark and make no hurry of it.' },
  {
    id: 'particle',
    art: 'recursive',
    name: 'A particle',
    text: 'A bright speck. It holds a bridge, and on the bridge stands somebody with a telescope.',
  },
]
export const WINDOW = {
  none: 'Rails, rain and one signal that has never been green.',
  empty: 'An empty carriage. The lamps are lit for nobody.',
  one: 'One passenger sits in the carriage and looks straight ahead.',
  some: (n: number) => `${n} passengers sit in the carriage. None of them reads.`,
  scarf: 'The sixth passenger wears a red scarf.',
  wave: 'One of the nine lifts a hand.',
}

export const CLUES: Record<string, { name: string; text: string }> = {
  'clue.garden': { name: 'Garden plaque', text: 'First, fifth, third, second, home.' },
  'clue.desk': { name: 'Back of the music desk', text: 'Sixth, fourth, seventh, eighth, ninth.' },
  'chamber.record': {
    name: 'The complete recording',
    text: 'Ten notes that knew each other before the bells were hung.',
  },
}
export const TONES = ['D', 'E', 'F', 'G', 'A', 'B♭', 'C', 'D', 'E']

// Hidden guardians

/** What stands on the way to each hidden guardian. */
export const APPROACH: Record<string, { first: string; last: string; mural: string }> = {
  courier: { first: 'Old footprints lead the way. Yours fit them.', last: 'Somebody waits ahead and shifts their weight the way you do.', mural: 'A courier hands a letter to a courier.' },
  cathedral: { first: 'Dust falls from the arch, then again, in step.', last: 'The steps have stopped.', mural: 'A village carries its bell to safety on its shoulders.' },
  angel: { first: 'Verdicts are nailed to the lecterns, all of them thrown away.', last: 'A voice begins to read.', mural: 'A scale with one pan. The other was judged too heavy.' },
  distance: { first: 'The mile markers are torn. The numbers go down.', last: 'The way is shorter than it was.', mural: 'A road that eats its own milestones.' },
  unborn: { first: 'A crown lies beside an egg. The crown is worn.', last: 'Seedlings push through the floor and wither at once.', mural: 'A cradle, a throne and a coffin in the same wood.' },
  archivist: { first: 'Shelf after shelf of sketched monsters, all labeled in ink.', last: 'Two drawings are still wet.', mural: 'A hand draws a beast. The beast draws the hand.' },
  ninth: { first: 'A silver pane swings a blade a moment after yours.', last: 'The pane is empty now.', mural: 'Nine mirrors. Only one of them faces the viewer.' },
  god: { first: 'A choir sings behind the wall. One voice leaves with every step.', last: 'Only a heartbeat is left. It may be yours.', mural: 'An empty chair with the light still on it.' },
} // prettier-ignore
export const JUDGE = ['Spared', 'Executed', 'Brought home']
export const ERA = ['Seedlings', 'Trees', 'Ruins']

// Goals

/** How each optional goal is reached, shown once it is done. Before that the journal keeps only its name. */
export const GOALS: string[] = [
  'Stay in the air for a full minute.', 'Defeat an enemy with its own returned shot.', 'Let the building finish a guardian.', 'Cross a whole shaft without landing.',
  'Finish ten loops in one Quantum descent.', 'Defeat the First Courier without being hurt.', 'Keep somebody company for five minutes.', 'Win a guardian fight with one health left.',
  'Leave through a door that leads up.', 'Fall to one health three times in one room, and recover twice.', 'Meet every other version of yourself.', 'Finish the campaign and accept every honest surrender.',
  'Ring every bell of the campaign.', 'Climb home without a single shortcut.', 'Look through the telescope until you see yourself look back.',
] // prettier-ignore
export const TITLE_HOW: string[] = [
  'Nine different bells', 'Three guardians without a wound', 'Five enemies spared', 'Eight executions', 'Fifteen caches opened', 'Ten deaths', 'The smallest bridge reached',
] // prettier-ignore

/** Causes of death with the sign that marks the place. */
export const CAUSE: Record<string, { text: string; sign: string }> = {
  world: { text: 'the shaft itself', sign: 'crack' },
}
export const DREAM_LINE = 'Who remembers the address?'

/** Names of the movement additions and how each one is asked for. */
export const MOVES: Record<string, { name: string; how: string; text: string }> = {
  bank: { name: 'Momentum Banking', how: 'Down + {dash} in a fast fall', text: 'Stores part of the speed of the fall. It is given back with the next step.' },
  thread: { name: 'Thread Cancel', how: 'Let go of {hook} at the lowest point of a swing', text: 'Leaves the swing faster than it was.' },
  skip: { name: 'Bell Skip', how: 'Down + {strike} on a ringing bell', text: 'A high bounce that also restores one action in the air.' },
  surf: { name: 'Blade Surf', how: 'Down + {strike} onto a marked slope', text: 'Slides along the blade until the slope ends or {jump} lets go.' },
  phantom: { name: 'Phantom Step', how: '{dash} into a live danger', text: 'Passing through at the last moment restores one action in the air.' },
  recoil: { name: 'Recoil Launch', how: 'A heavy {strike} against a wall', text: 'The wall pushes back, away and up.' },
  vault: { name: 'Enemy Vault', how: '{jump} forward over the head of an enemy', text: 'Carries on over them without a scratch on either side.' },
  skim: { name: 'Water Skim', how: 'Cross thin water at full speed', text: 'Water holds whoever does not stop.' },
  chain: { name: 'Chain Descent', how: 'Fall, {hook}, {strike} and slide without a rest', text: 'Four links tie a ribbon to the scarf.' },
  sling: { name: 'Gravity Slingshot', how: '{dash} right after gravity turns', text: 'Throws the courier against the new pull.' },
} // prettier-ignore

/** Captions of sounds that carry meaning. */
export const HEARD: Record<string, string> = {
  bell: 'A bell answers', footfall: 'A bronze footstep', train: 'A train passes below the platform', heart: 'A heartbeat', chamber: 'Ten notes, all together', hum: 'The moth hums',
  whisper: 'A whisper in the wind', rain: 'Paper falls like rain', thunder: 'Thunder over the river', bobber: 'The bobber lifts', chime: 'A frozen bell', solved: 'A door opens beside the organ',
} // prettier-ignore

/** Plain names of what dealt the last blow. */
export const FELL: Record<string, string> = {
  gargoyle: 'a Gargoyle', wisp: 'a Wisp', sentinel: 'a Sentinel', leech: 'a Leech', imp: 'an Imp', acolyte: 'an Acolyte', duelist: 'a Duelist', valkyrie: 'a Valkyrie', fly: 'a Bell Fly',
} // prettier-ignore
/** Folded names inside the lost scarves. */
export const SCARF_NAMES = ['Oda', 'Perrin', 'Iselin', 'Marrow', 'Tove', 'Anselm', 'Wick', 'Runa', 'Iri']
/** How an encounter ends: said once, on paper. */
export const RESTORED = 'A second key hangs beside it. It fits nothing here.'
