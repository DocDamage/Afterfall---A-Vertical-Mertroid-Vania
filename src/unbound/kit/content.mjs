// Zero-based IDs are stable save keys. All durations are in 120 Hz ticks.
export const words = (s) => s.split('|')
export const worlds = words(
  'limbo|lust|gluttony|greed|wrath|heresy|violence|fraud|treachery|refraction|tidal|echo|nadir|reaper',
)
export const palette = words(
  '#ffcf80|#ff7391|#bcdc69|#ffb331|#58ded5|#ff744b|#e55340|#b29bff|#9eeafa|#e0beff|#90f4ff|#ffb8bf|#e4b76c|#a696ed',
)
export const travel = words(
  'Scarf Swing|Phantom Step|Wall Sprint|Ceiling Traverse|Enemy Vault|Weapon Surf|Meteor Dive|Grapple Redirect|Perfect Landing|Soul Skating|Gravity Kick|Chain Blink|Feather Fall|Ricochet Jump|Temporal Anchor|Scarf Parachute',
)
export const costs = [6, 12, 6, 5, 0, 4, 4, 4, 0, 8, 12, 9, 0, 3, 20, 2]
export const forms = words('Pride|Greed|Wrath|Envy|Lust|Gluttony|Sloth|Unbound').map((name, i) => ({
  name,
  travel: [1, 11, 6, 4, 0, 9, 14, 10][i],
  finish: words(
    'Ivory Tribunal|Weight of Gold|Eruption|Stolen Face|Wild Rose|Last Course|Still Midnight|Seven Witnesses',
  )[i],
  color: ['#fff6e1', '#ffca62', '#ff633c', '#62daba', '#ff80bc', '#cc86fe', '#8ca8ff', '#ffe8aa'][i],
}))
export const modes = words(
  'Campaign|Training|Boss practice|Boss rush|Survival|Traversal trial|Weapon challenge|Flawless|Daily|New Game+|Story replay|Eclipse',
)
export const names = words(
  'Scythe|Fangs|Cleaver|Whip|Greatsword|Spear|Bells|Grimoire|Gauntlets|Thread|Hourglass|Razor|The Unwritten|Serpent’s Kiss|Devourer|Midas|Leviathan|The False Prophet|Labyrinth|The Doppelgänger|Absolute Zero|Paradox|The First Letter|The Red Scarf',
)
const ultimate = words(
  'The Final Harvest|A Thousand Farewells|Continental Divide|Chains of the Damned|Heavenbreaker|Longinus|The Thirteenth Toll|Forbidden Chapter|Worldshaker|Severed Fate|The Last Second|Event Horizon|Black Testament|Garden of Thorns|Hunger Without End|Golden Rain|Drowned City|Choir of Ash|Walls of Knossos|Hall of Mirrors|Winter Without End|Two Futures|Return to Sender|Phoenix of the Well',
)
const arts = words(
  'Grave Spiral|Jackknife|Quarry|Latch|Falling Star|Pinpoint|Peal|Seal|Hammerfall|Baste|Rewind|Orbit|Footnote|Entwine|Consume|Ricochet|Dredge|Summon|Breach|Double|Snowbridge|Superpose|Fold|Spread',
)
const kit = words(
  'harvest|flurry|split|pull|crush|pin|pulse|glyph|launch|bind|stop|return|draw|ribbons|eat|coin|drag|raise|break|mirror|ice|splitTime|adapt|wings',
)
const stems = words(
  'Harvest|Ivory|Butcher|Chain|Royal|Lance|Bronze|Ink|Iron|Silk|Sands|Halo|Quill|Petal|Hunger|Mint|Tide|Heresy|Horn|Glass|Frost|Void|Post|Scarlet',
)
const moves = words(
  'cut|cross|wheel|turn|crescent|chop|hammer|breaker|pause|charge I|charge II|charge III|rise|plunge|juggle|sprint|slide|riposte|reversal|backstab|grapple|execution|wall slam|ground bounce|weapon art',
)
const axes = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, -1, 1, 0, -1, 0, 0, 0, 0, 0, 0, -1, 0]
const power = [
  1, 1.14, 1.2, 1.3, 1.9, 1.7, 2.1, 2.65, 2.15, 1.9, 2.6, 3.7, 1.35, 1.65, 1.1, 1.25, 1.2, 2.3, 2.1, 2.7, 1.35,
  5.2, 2.3, 1.8, 2.6,
]
const tech = words(
  'Harvest Moon|Widow’s Waltz|Crescent Reversal|Black Harvest|Endless Harvest|Guillotine|Bell Splitter|Gravestone|Late Harvest|Autumn|Fallow|Eclipse|Grave Spiral|Reaper’s Descent|Windmill|Reap|Low Moon|Last Rites|Reversal|Nightfall|Funeral Procession|Absolution|Wall of Thorns|Burial|Soul Hook',
)
export const weapons = names.map((name, i) => {
  let range = [3.9, 2, 3.2, 6, 4.3, 5.1, 4, 5.4, 2.1, 5.6, 3, 5, 5, 4.5, 2.4, 9, 5, 6, 3.4, 3.8, 5.5, 4.4, 4, 5.8][
    i
  ]
  let wind = [12, 6, 17, 11, 20, 10, 14, 16, 7, 9, 13, 8, 10, 8, 15, 9, 19, 16, 18, 11, 12, 13, 10, 9][i]
  return {
    id: i,
    name,
    range,
    wind,
    kit: kit[i],
    art: arts[i],
    ultimate: ultimate[i],
    color: palette[i % 14],
    moves: moves.map((key, k) => {
      let start = Math.round(wind * ([17, 18, 19].includes(k) ? 0.35 : k > 4 && k < 12 ? 1.4 : 1))
      return {
        key,
        name: i === 0 ? tech[k] : k === 24 ? arts[i] : stems[i] + ' ' + key,
        axis: axes[k],
        damage: Math.round(power[k] * (6 + wind * 0.57 - range * 0.42)),
        reach: range * (k === 15 ? 1.35 : k === 24 ? 1.6 : 1),
        start,
        active: 6 + (k % 3) * 2,
        end: start + 17 + (k % 4) * 3,
        knock: [4, 5, 6, 8, 15, 6, 10, 19, 9, 8, 11, 18, 3, 6, 4, 8, 3, 11, 8, 5, -12, 15, 21, 5, 10][k],
        pose: [2, 3, 2, 3, 11, 7, 6, 7, 2, 3, 6, 11, 5, 6, 4, 2, 3, 2, 3, 2, 4, 11, 7, 6, 10][k],
      }
    }),
  }
})
const specials = {
  '0-1': ['Widow’s Feast', 'pull', 'flurry'],
  '3-4': ['Pendulum', 'drag', 'crush'],
  '5-8': ['Sky Nail', 'launch', 'pin'],
  '6-7': ['Litany', 'glyph', 'pulse'],
  '10-11': ['Suspended Orbit', 'stop', 'return'],
  '2-9': ['Bound Sentence', 'bind', 'split'],
}
export function pairing(a, b) {
  if (a === b || !weapons[a] || !weapons[b]) return null
  let i = Math.min(a, b),
    j = Math.max(a, b),
    id = i + '-' + j
  let [name, first, last] = specials[id] || [stems[i] + ' & ' + stems[j], kit[i], kit[j]]
  return {
    name,
    id,
    first,
    last,
    delay: 10 + ((i * 7 + j) % 16),
    damage: weapons[i].moves[1].damage + weapons[j].moves[2].damage,
  }
}
export const pairs = weapons.slice(0, 12).flatMap((_, i) => weapons.slice(i + 1, 12).map((w) => pairing(i, w.id)))
export const roster = [
  'Forgotten Knight',
  'Lantern Keeper',
  'Ink Wraith',
  'Marble Scholar',
  'Silent Watcher',
  'Lost Pilgrim',
  'Rose Harpy',
  'Veiled Dancer',
  'Wind Serpent',
  'Thorn Duelist',
  'Siren',
  'Crimson Moth',
  'Carrion Priest',
  'Hunger Worm',
  'Living Stomach',
  'Bone Collector',
  'Maw Hound',
  'Bile Giant',
  'Coin Mimic',
  'Vault Guardian',
  'Golden Scarab',
  'Debt Collector',
  'Gilded Archer',
  'Treasure Golem',
  'Drowned Soldier',
  'River Leviathan',
  'Rage Berserker',
  'Mud Phantom',
  'Stygian Spearman',
  'Chain Brute',
  'Burning Bishop',
  'Ash Prophet',
  'Living Coffin',
  'Flame Scribe',
  'Cathedral Spider',
  'Blasphemous Angel',
  'Centaur Archer',
  'Blood Knight',
  'Harpy Matron',
  'Thorn Tree',
  'Executioner',
  'Iron Bull',
  'Mirror Assassin',
  'False Merchant',
  'Masquerade Demon',
  'Puppet Master',
  'Mimic Courier',
  'Scorpion Fiend',
  'Frozen Apostle',
  'Ice Widow',
  'Shattered Knight',
  'Frost Wyrm',
  'Betrayer Shade',
  'Cryogenic Titan',
  'Prism Crab',
  'Reflected Rook',
  'Helix Manta',
  'Split Monk',
  'Eventide Ray',
  'Orbit Eater',
  'Parallax Hydra',
  'Probability Cat',
  'Glass Librarian',
  'Inverted Stag',
  'Clock Squid',
  'Hollow Star',
  'Letter Thief',
  'Wax Bat',
  'Postal Golem',
  'Rail Widow',
  'Bell Diver',
  'Map Eater',
  'Bitter Quill',
  'Ink Owl',
  'Bone Conductor',
  'Seal Breaker',
  'Mercury Hound',
  'Station Giant',
  'The Last Philosopher animated marble statue and books',
  'Keeper of the Unsent giant envelope knight',
  'Queen of Thorns rose serpent',
  'The Silken Bride giant silk moth',
  'The Hunger Engine spider stomach',
  'Carrion Banquet living dining table',
  'The Golden Colossus vault golem',
  'King of Coins gold crowned rat swarm',
  'The Siege Barge demon ship',
  'Admiral of Chains anchor giant',
  'The Three Furies fused gorgons',
  'The Walking Reliquary bone cathedral',
  'The Centaur King horned centaur',
  'The Hanging Forest giant tree creature',
  'The Painted Lie ornate mask spider',
  'The Cardsharp playing card dragon',
  'The Frozen Armada ice ghost ship',
  'The Last Traitor chained ice ogre',
  'Hollow Magistrate',
  'Ribbon Huntress',
  'Butcher of Bells',
  'Golden Bailiff',
  'Marsh Tracker',
  'Blind Confessor',
  'Iron Huntsman',
  'False Iri with ragged black scarf',
  'White Reaver',
  'Moonlit Kirin',
  'Orchid Phoenix',
  'Feast Whale',
  'Beetle of Fortune',
  'Tempest Koi',
  'Ash Salamander',
  'Scarlet Griffin',
  'Mirage Sphinx',
  'Frost Crowned Mammoth',
]
const mini = words(
  'The Last Philosopher|Keeper of the Unsent|Queen of Thorns|The Silken Bride|The Hunger Engine|Carrion Banquet|The Golden Colossus|King of Coins|The Siege Barge|Admiral of Chains|The Three Furies|The Walking Reliquary|The Centaur King|The Hanging Forest|The Painted Lie|The Cardsharp|The Frozen Armada|The Last Traitor',
)
roster.splice(78, 18, ...mini)
const ai = words(
  'duel|shoot|blink|guard|sentinel|flee|dive|duel|dash|parry|charm|swarm|summon|burrow|eat|throw|hunt|slam|mimic|guard|swarm|hunt|shoot|slam|duel|dash|hunt|burrow|throw|pull|summon|shoot|mimic|trap|web|dive|shoot|parry|dive|trap|slam|dash|blink|mimic|duel|summon|copy|sting|throw|web|guard|dive|blink|slam|guard|parry|dive|copy|swarm|eat|shoot|blink|summon|burrow|pull|trap|hunt|swarm|slam|web|dive|eat|throw|shoot|summon|guard|dash|slam|shoot|guard|charm|web|eat|summon|slam|throw|dash|pull|sting|trap|shoot|summon|copy|blink|dive|parry|parry|pull|hunt|throw|dash|summon|slam|copy|blink|dash|dive|eat|guard|swarm|blink|hunt|copy|slam',
)
export const enemies = roster.map((name, i) => {
  const rank = i < 78 ? 0 : i < 96 ? 1 : i < 105 ? 2 : 3,
    world =
      i < 54 ? Math.floor(i / 6) : i < 66 ? 9 : i < 78 ? 10 : i < 96 ? Math.floor((i - 78) / 2) : (i - 96) % 9
  return {
    id: i,
    name,
    rank,
    world,
    ai: ai[i],
    hp: [30, 180, 116, 240][rank] + (i % 6) * 7,
    damage: rank ? 2 : 1,
    weak: (i * 5 + world) % 12,
    speed: 2.25 + ((i * 13) % 19) / 4,
    tell: [58, 84, 47, 68][rank] + ((i * 7) % 23),
    period: 70 + ((i * 19) % 65),
    drop:
      i < 78 ? 'shards' : i < 96 ? 'crest ' + (i - 77) : i < 105 ? 'warrant ' + (i - 95) : 'relic ' + (i - 104),
  }
})
export const bossIds = words(
  'limbo|lust|gluttony|greed|wrath|heresy|violence|fraud|treachery|nadir|refraction|tidal|echo|reaper|boss_courier|boss_cathedral|boss_angel|boss_distance|boss_unborn|boss_archivist|boss_ninth|boss_god',
)
export const bosses = [
  'The Bellwarden',
  'Zephyr Matriarch',
  'The Bloated Maw',
  'Arch-Usurer Aurum',
  'Stygian Juggernaut',
  'Cinder Inquisitor',
  'Crimson Phalanx',
  'The Glass Sovereign',
  'Sovereign of Cocytus',
  'Beelzebub',
  'Mirror Warden',
  'Double-Gravity Leviathan',
  'Phase Choir',
  'The Abyssal Reaper',
  'The First Courier',
  'The Bell That Walks',
  'The Angel of Unforgiveness',
  'The Devourer of Distance',
  'The Unborn King',
  'The Archivist',
  'The Ninth Reflection',
  'The Last God',
].map((name, i) => ({
  name,
  id: bossIds[i],
  index: i,
  part: words(
    'bell|fan|head|scale|prow|turret|horn|wing|mask|eye|prism|lure|pipe|blade|seal|leg|halo|ring|shell|book|mirror|palm',
  )[i],
  spell: words(
    'Toll|Cyclone|Furnace|Tax|Undertow|Pyre|Stampede|Prism|Avalanche|Swarm|Reflection|Riptide|Chorus|Crescent|Recall|Belfry|Edict|Fold|Cocoon|Index|Replica|Nova',
  )[i],
  hp: 340 + 22 * i,
  pattern: words(
    'pulse dash rain|pull dive shoot|hunt rain eat|throw trap slam|dash pull rain|rain summon shoot|dash slam throw|copy blink sting|dive web rain|swarm hunt shoot|copy shoot dash|pull dive pulse|summon pulse shoot|blink pull slam|throw blink hunt|slam rain trap|shoot dash pulse|eat pull blink|guard summon slam|summon trap throw|parry copy blink|pulse rain dive',
  )[i].split(' '),
}))
export const decor = words(
  'Weapon rack|Horned trophy|Painted valley|Harp|Velvet chair|Letters|Bellflowers|Kite the fox|Atlas|Gift|Bookcase|Writing desk',
)
export const extras = words('Courier blue|First frost|Rose ash|Gold leaf|Midnight|Iridescence')
