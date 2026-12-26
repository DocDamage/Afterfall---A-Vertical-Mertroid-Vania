import { FORMS } from '../afterfall/state.ts'
import type { Content } from '../content/load.ts'
import type { GameEvent, GameState } from '../sim/types.ts'
import type { Hint, Press } from '../input/press.ts'
import { spaceId } from '../living/rooms.ts'
import { kinOf, type Kin } from '../unbound/kin.ts'
import { FAMILY } from '../unbound/state.ts'
import type { AfterAudio } from './after.ts'

/** One answer: sounds that take turns, parted by a bar, then loudness in dB and the shortest pause in seconds. */
export type Row = readonly [sounds: string, gain?: number, gap?: number]
/** The recordings are brought to one loudness, and this lays them beside the older libraries. */
const LEVEL = 0.66
const KEPT = 120
/** Melodies and signs of the interface keep their pitch. Every other take varies a little. */
const FIXED = /^(ui|effect)\./

/** Ground of a world. Planks keep the older sound, because no recording here has wood under a shoe. */
export const STEP: Record<string, Row> = {
  surface: ['movements.footstep-on-grass', -10], garden: ['movements.footstep-on-grass', -10], nursery: ['movements.footstep-on-grass', -10],
  violence: ['movements.footstep-on-grass-hard', -10], limbo: ['movements.footstep-in-boots', -10], library: ['movements.footstep-in-boots', -10], color: ['movements.footstep-in-boots', -10],
  gluttony: ['movements.step-in-wet', -11], cistern: ['movements.step-in-wet', -11], tidal: ['movements.step-in-wet-medium', -11], negative: ['movements.step-in-wet-medium', -11],
  greed: ['movements.step-on-steel', -12], clock: ['movements.step-on-steel', -12], mobius: ['movements.step-on-steel', -12],
  lust: ['movements.steps-in-heel', -12], fraud: ['movements.steps-in-heel', -12], heresy: ['movements.footstep-on-sand', -9], dream: ['movements.footstep-on-sand', -9],
  treachery: ['movements.footstep-crack', -10], refraction: ['movements.footstep-crack', -10], fractal: ['movements.footstep-crack', -10],
  echo: ['movements.hard-step-glitch', -13], observer: ['movements.hard-step-glitch', -13], reaper: ['movements.hard-step-glitch', -13],
  nadir: ['movements.footstep-armed', -10], station: ['movements.footstep-armed-in-boots', -10],
} // prettier-ignore

/** Swing and contact of the 24 weapons, in the order of their families. They lie below the tuned sound of the weapon. */
export const ARMS: readonly (readonly [swing: Row, hit: Row])[] = [
  [['weapon.long-swing', -12], ['fight.hit-enemy|gore.blood', -9]], [['weapon.light-swing|weapon.medium-quick-swing', -13], ['gore.hit|fight.hit-enemy', -9]],
  [['weapon.axe-swing|weapon.heavy-swing', -11], ['fight.hit-crunch-enemy', -8]], [['weapon.whip-swing', -12], ['fight.hit-tough-enemy', -10]],
  [['weapon.heavy-sword-swing|weapon.heavy-sword-slow-swing', -12], ['fight.hit-hard-enemy|fight.hit-crunch-enemy', -8]], [['weapon.stick-swing|weapon.sharp-spike', -13], ['gore.hit|gore.blood', -9]],
  [['weapon.bat-swing', -12], ['metal.hammer|metal.hit-hard', -13]], [['weapon.light-saber', -16], ['effect.spit-fire', -13]],
  [['weapon.bat-quick-swing|weapon.giant-quick-swing', -12], ['fight.hit-thick|fight.hit-hard-enemy', -8]], [['weapon.sharp-scrap', -18], ['fight.hit-tough-enemy|gore.hit', -10]],
  [['weapon.medium-swing', -13], ['glass.glass-break', -16]], [['weapon.sword-swing', -13], ['gore.blood|gore.hit', -9]],
  [['weapon.after-image-slash', -15], ['effect.energy-shield-break', -16]], [['weapon.whip-swing', -13], ['creature.hiss', -16]], [['weapon.giant-swing', -12], ['fight.hit-crunch-enemy', -9]],
  [['weapon.sword-swing', -14], ['item.gold|item.coin', -13]], [['weapon.giant-swing', -13], ['movements.step-in-wet-medium|water.water-drop', -11]], [['weapon.light-saber', -16], ['effect.fire-ball', -14]],
  [['weapon.giant-quick-swing', -12], ['objects.moveable-stone-pile|ceramics.tile', -10]], [['weapon.after-image-slash', -15], ['gore.hit', -10]], [['weapon.laser-gun-shot', -18], ['ice.cube|ice.ice-crack', -12]],
  [['weapon.after-image-slash', -15], ['electricity.electric-shock', -18, 0.4]], [['weapon.light-swing', -13], ['item.map', -13]], [['weapon.medium-quick-swing', -13], ['fight.hit-enemy', -9]],
] // prettier-ignore
/** The great blow of a weapon: ultimates, and what they strike with their waves. */
const GREAT = ['weapon.heavy-cannon-fire', 'weapon.cannon', 'effect.explode', 'effect.vacuum-bomb', 'weapon.charge-shot'] // prettier-ignore

/** How a creature sounds: it draws breath, it acts, it falls. */
export const KIN = {
  knight: [['creature.attacker', -13], ['weapon.sword-swing', -11], ['metal.cracky|creature.die', -10]],
  brute: [['creature.attacker-long', -13], ['weapon.giant-swing', -11], ['creature.die', -10]],
  hound: [['creature.beast', -12], ['creature.scream-and-attack', -13], ['creature.small-scream-long', -12]],
  beast: [['creature.low-roar', -11], ['creature.chuff', -11], ['creature.howling', -12]],
  bull: [['creature.slow-chuff', -12], ['movements.heavy-step', -9], ['creature.howling', -12]],
  bird: [['creature.bird-scream', -15], ['creature.flying', -11], ['creature.bird-scream-reverb', -16]],
  ghost: [['creature.whistling-reverb', -17], ['movements.go-through', -12], ['creature.whistling-tremolo', -16]],
  siren: [['creature.whistling', -16], ['weapon.after-image-slash', -14], ['creature.small-scream', -13]],
  swarm: [['creature.chatter', -14], ['creature.tongue-chatter', -13], ['creature.egg-shell-shatter', -11]],
  worm: [['creature.egg-incubation', -14], ['effect.spit-fire', -13], ['gore.blood', -9]],
  maw: [['creature.pig', -12], ['fight.hit-crunch-enemy', -9], ['creature.small-noise', -11]],
  mud: [['creature.medium-frog', -14], ['creature.small-frog', -11], ['movements.step-in-wet-medium', -9]],
  cat: [['creature.prusten', -11], ['creature.cat-noise', -12], ['creature.short-noise', -11]],
  fire: [['fire.fire-short-steam', -12], ['effect.fire-ball', -12], ['fire.fire-steam-element', -17]],
  mage: [['item.turning-page', -13], ['weapon.laser-blast', -14], ['creature.confused', -11]],
  archer: [['weapon.bow-pull-short|weapon.bow-pull-medium|weapon.bow-pull-long', -14], ['weapon.arrow-launch|weapon.cross-bow-launch', -10], ['creature.die', -10]],
  golem: [['doors.gate-lever', -14], ['movements.heavy-step-debris-medium', -8], ['ceramics.tile|metal.hit-hard', -9]],
  engine: [['effect.sci-fi-activated', -16], ['weapon.cannon', -11], ['effect.explode', -12]],
  prism: [['effect.hud-scan', -17], ['weapon.laser-gun-shot|weapon.laser-triple', -14], ['glass.glass-break', -10]],
  titan: [['creature.low-pulsated-trumpet', -10], ['movements.heavy-step-debris-large', -7], ['creature.pulsated-trumpet', -10]],
} as const satisfies Record<Kin, readonly [Row, Row, Row]> // prettier-ignore

/** Attacks of the guardians at the moment they are released. */
export const BLOW: Record<string, Row> = {
  rush: ['creature.beast-sound', -8], slam: ['movements.heavy-step-debris-large', -8], feathers: ['creature.flying', -8], dive: ['creature.bird-scream', -12], bile: ['effect.spit-fire', -10],
  bite: ['fight.hit-crunch-enemy', -6], brood: ['creature.hatching', -10], coins: ['item.gold', -8], imps: ['creature.small-scream', -11], reverse: ['effect.sci-fi-deactivated', -14], charge: ['creature.scream-and-attack', -10],
  return: ['weapon.long-swing', -8], curtain: ['effect.fire-ball', -9], fan: ['weapon.cross-bow-launch', -9], choir: ['creature.whistling-reverb', -14], inverse: ['effect.teleport', -13], spear: ['weapon.arrow-launch-hard', -7],
  cross: ['weapon.heavy-sword-swing', -8], darts: ['weapon.arrow-launch', -9], twins: ['weapon.after-image-slash', -10], swap: ['effect.teleport', -13], rime: ['ice.ice-crack', -7], wings: ['movements.giant-wings', -9],
  glacier: ['ice.ice-crack|ice.cube', -6], swarm: ['creature.chatter', -11], sweep: ['weapon.giant-swing', -7], toll: ['metal.hammer', -9], ribs: ['wood.cracky', -8], prism: ['weapon.laser-triple', -10], mirror: ['glass.glass-break', -9],
  mass: ['effect.vacuum-bomb', -10], echo: ['creature.whistling-tremolo', -14], canon: ['weapon.heavy-cannon-fire', -9], crescent: ['weapon.giant-quick-swing', -7], harvest: ['weapon.axe-swing', -7], eclipse: ['effect.thunder-short', -10],
} // prettier-ignore

/** Doors by world: opening, and falling shut behind the courier. */
const STONE: readonly [Row, Row] = [
  ['doors.giant-stone', -9],
  ['doors.close-hard', -7],
]
const IRON: readonly [Row, Row] = [
  ['doors.heavy-metal-gate', -11],
  ['doors.close-hard', -7],
]
const SLIDE: readonly [Row, Row] = [
  ['doors.automatic-open', -10],
  ['doors.automatic-open-quick', -8],
]
const WOOD: readonly [Row, Row] = [
  ['doors.squeaky', -10],
  ['doors.squeaky-close|doors.close', -10],
]
const GATE: Record<string, readonly [Row, Row]> = {
  surface: WOOD, lust: WOOD, wrath: WOOD, library: WOOD, nursery: WOOD, garden: WOOD, greed: IRON, violence: IRON, clock: IRON, nadir: IRON,
  station: SLIDE, mobius: SLIDE, fractal: SLIDE, refraction: SLIDE, observer: SLIDE,
} // prettier-ignore
/** What a wall or a loose shelf is made of. */
const RUIN: Record<string, Row> = {
  wrath: ['doors.breakable-wood-pile|wood.pile', -6], library: ['wood.pile|wood.piece', -6], nursery: ['wood.moveable-pile', -6], surface: ['wood.piece|wood.moveable-pile', -7],
  treachery: ['ice.ice-crack', -6], fraud: ['glass.glass-break', -8], refraction: ['glass.glass-break', -8], fractal: ['glass.glass-break', -8], greed: ['metal.plate|metal.cracky', -8], violence: ['metal.plate', -8],
} // prettier-ignore
const RUBBLE: Row = ['objects.moveable-stone-pile|ceramics.tile|movements.heavy-step-debris', -7]

/** Things that can be touched. */
const TOUCH: Record<string, Row> = {
  lantern: ['fire.fire-sparkling', -14], cache: ['objects.open-chest|objects.open-box', -6], memory: ['item.turning-page', -8], broker: ['item.open-bag', -8], forge: ['metal.hammer', -9],
  altar: ['effect.sci-fi-activated', -14], exit: ['doors.open', -8], entry: ['doors.open', -8], shrine: ['effect.energy-rise', -13], bellShell: ['metal.hammer', -9], observer: ['effect.hud-scan', -13],
  reaperGate: ['doors.heavy-metal-gate', -11], inverter: ['objects.switch', -5], ghost: ['creature.whistling-tremolo', -16], ribbon: ['item.map', -10], line: ['item.map', -12],
} // prettier-ignore

/** First words of a message of the expansions. The longest match answers. */
export const SIGN: Record<string, Row> = {
  // Weapons, parries and forms
  swap: ['metal.plate', -13], 'parry.perfect': ['weapon.heavy-parry', -8], 'parry.good': ['weapon.parry', -9], brace: ['weapon.parry', -11], perfect: ['movements.dodge', -8],
  execute: ['chains.small', -7], 'execute.strike': ['weapon.sharp-scrap', -10], 'boss.parried': ['weapon.heavy-parry', -7], 'dummy.parry': ['weapon.parry', -10], 'hunt.parry': ['weapon.parry', -9],
  reel: ['chains.small', -8], 'reel.none': ['chains.small', -14], 'power.fail': ['ui.option-locked', -12], 'power.none': ['ui.option-locked', -12], 'form.fail': ['ui.option-locked', -12], 'form.safe': ['ui.option-locked', -12],
  form: ['effect.energy-morph-sweep', -11], 'form.end': ['effect.sci-fi-deactivated', -15], 'form.unbound': ['effect.energy-shield-generate', -10], 'tech.land': ['movements.heavy-step-debris', -6], 'tech.reply': ['weapon.parry', -10], 'tech.caught': ['chains.small', -7], tech: ['weapon.medium-swing', -12],
  skill: ['weapon.charge-shot', -15], super: ['effect.energy-rise', -12], 'armor.break': ['effect.energy-shield-break', -9], heal: ['item.consuming-potion', -10], bolt: ['weapon.laser-blast', -14],
  // Powers
  'power.frost': ['ice.cube', -8], 'power.draft': ['creature.flying', -9], 'power.drain': ['movements.step-in-wet-medium', -9], 'power.weight': ['movements.heavy-step', -8], 'power.chain': ['chains.small', -8], 'power.ink': ['gore.blood', -12],
  'power.cut': ['weapon.sharp-spike', -10], 'power.truth': ['glass.glass-break', -12], 'power.garden': ['movements.footstep-on-grass-hard', -8], 'power.negative': ['effect.vacuum-bomb', -15], 'power.clock': ['effect.sci-fi-deactivated', -14], 'power.fractal': ['effect.energy-shield-generate', -14],
  'power.mobius': ['effect.teleport', -14], 'power.observer': ['effect.hud-scan', -12], 'power.library': ['item.open-heavy-book', -9], 'power.nursery': ['creature.egg-incubation', -13], 'power.color': ['effect.energy-rise', -14], 'power.dream': ['movements.go-through', -11],
  // Places, riddles and things
  rescue: ['effect.secret-found', -10], seal: ['doors.unlock', -6], latch: ['doors.gate-lever', -8], garden: ['movements.footstep-on-grass-hard', -8], trophy: ['effect.item-obtain', -11], hidden: ['effect.secret-found', -10], legend: ['creature.low-pulsated-trumpet', -9],
  note: ['item.turning-page', -8], page: ['item.turning-page', -8], law: ['item.turning-page', -8], desk: ['item.open-heavy-book', -8], ability: ['effect.item-obtain', -11], mode: ['effect.sci-fi-activated', -12], 'mode.expedition': ['effect.fast-travel', -13],
  lift: ['doors.heavy-moving', -13], 'lift.end': ['doors.close', -9], plate: ['objects.switch', -5], spring: ['doors.automatic-open-quick', -9], 'puzzle.step': ['objects.switch', -5], puzzle: ['effect.secret-found', -11], 'puzzle.reset': ['effect.error-sound', -14], 'puzzle.end': ['effect.error-sound', -14], 'puzzle.soon': ['effect.hud-scan', -14],
  'floor.reset': ['effect.error-sound', -15], 'door.wrong': ['doors.close', -8], weight: ['objects.moveable-stone-pile', -7], wrap: ['effect.teleport', -15], flood: ['movements.step-in-wet', -8], spill: ['water.water-drop', -9], spikes: ['objects.spike-trap', -8], 'thorn.warn': ['wood.cracky', -9],
  'reef.warn': ['ceramics.tile', -10], 'ink.warn': ['water.water-drop', -9], 'life.warn': ['creature.egg-incubation', -13], pupil: ['effect.hud-scan', -12], nest: ['creature.hatching', -10], cocoon: ['ice.ice-crack|creature.egg-shell-shatter', -9], spine: ['wood.piece|item.map', -10], rail: ['metal.hit-hard', -9],
  loom: ['wood.moveable-pile', -9], pollen: ['movements.footstep-on-grass', -9], gravity: ['effect.teleport', -14], 'annex.fall': ['movements.heavy-step-debris-medium', -7], 'climb.fall': ['movements.heavy-step-debris', -7], tack: ['item.map', -10], 'blood.mark': ['gore.hit', -9], charm: ['creature.prusten', -10],
  'charm.hit': ['creature.confused', -10], 'nightmare.pair': ['creature.beast-sound', -10], 'pride.counter': ['weapon.heavy-parry', -10], envy: ['weapon.after-image-slash', -12], 'room.again': ['effect.teleport', -15], season: ['movements.giant-wings', -13], anchors: ['chains.small', -8], silence: ['effect.sci-fi-deactivated', -12], 'silence.alarm': ['effect.error-sound', -11],
  feather: ['creature.flying', -11], feint: ['movements.dodge', -12], hunt: ['creature.howling', -10], 'arena.end': ['effect.boss-defeated', -11],
  'event.blood': ['gore.blood', -7], 'event.toll': ['metal.hammer', -8], 'event.flood': ['movements.step-in-wet', -6], 'event.hunt': ['creature.howling', -8], 'event.caravan': ['item.coin-box', -7], 'event.invasion': ['creature.scream-and-attack', -9], 'event.silence': ['effect.sci-fi-deactivated', -10], 'event.win': ['effect.item-obtain', -11], 'event.over': ['effect.sci-fi-deactivated', -15],
} // prettier-ignore

/** Messages of the Unbound layer. */
export const FREE: Record<string, Row> = {
  charge: ['effect.energy-rise', -13, 0.6], overdrive: ['effect.energy-morph-sweep', -7], quake: ['movements.heavy-step-debris-medium', -6], slammed: ['movements.heavy-step-debris-large', -6], wall: ['doors.breakable-wood-pile|movements.heavy-step-debris-large', -5], lid: ['doors.giant-stone', -8],
  part: ['effect.explode', -9], turned: ['weapon.parry', -10], pair: ['weapon.after-image-slash', -10], 'pair.new': ['effect.secret-found', -12], rank: ['effect.equipment-enchant', -8], mastered: ['effect.item-obtain', -11], new: ['effect.item-obtain', -10], solved: ['effect.secret-found', -10], route: ['effect.new-area-found', -11],
  'foe.answer': ['weapon.parry', -11], 'foe.ward': ['effect.energy-shield-generate', -15, 0.6], 'foe.caught': ['chains.small', -7], 'foe.stole': ['item.coin', -8], 'foe.rally': ['creature.pulsated-trumpet', -12], 'foe.rage': ['creature.beast-sound', -8], 'foe.blink': ['movements.go-through', -12, 0.3], 'foe.leap': ['movements.medium-dash', -12, 0.2],
  'foe.open': ['creature.confused', -11], 'foe.fed': ['item.consuming-potion', -12], 'foe.second': ['creature.beast-sound', -7], den: ['creature.noise', -9], legend: ['creature.low-pulsated-trumpet', -8], hunter: ['creature.howling', -9], hunt: ['creature.howling', -10], letter: ['item.map', -8], wave: ['doors.heavy-metal-gate', -12], 'wave.over': ['effect.secret-found', -12],
  dry: ['ui.option-chained', -13, 0.3], coin: ['item.coin', -13, 0.05], 'anchor.set': ['effect.sci-fi-activated', -13], 'anchor.back': ['effect.teleport', -12], gate: ['doors.unlock', -6], bell: ['metal.hammer', -10], 'bell.late': ['effect.error-sound', -13], seal: ['effect.energy-shield-generate', -12], 'seal.wrong': ['effect.error-sound', -12], choice: ['ui.option-confirm', -10],
  refill: ['item.potion', -9], home: ['doors.open', -9], slot: ['ui.gear-select', -9], heal: ['item.consuming-potion', -10], ally: ['creature.prusten', -10], guest: ['doors.squeaky', -12], harp: ['item.crystal', -9], rest: ['fire.fire-sparkling', -15], fox: ['creature.short-noise', -10], judge: ['effect.thunder-short', -11], 'judge.blow': ['effect.explode', -8, 0.3],
  landed: ['movements.slow-dash', -12], surfed: ['movements.quick-dash', -12], swallowed: ['item.potion', -11], bounced: ['weapon.gun-shot-quick', -16, 0.2], weak: ['item.crystal', -11, 0.3], power: ['effect.energy-shield-generate', -11], 'power.none': ['ui.option-locked', -12], 'form.fail': ['ui.option-locked', -12], 'finish.none': ['ui.option-locked', -12], 'form.unbound': ['effect.energy-morph-sweep', -8], slain: ['effect.boss-defeated', -13], 'hunt.lost': ['effect.sci-fi-deactivated', -12],
} // prettier-ignore
/** The sixteen ways to travel. */
export const TRAVEL: readonly Row[] = [
  ['weapon.whip-swing', -10], ['movements.go-through', -11], ['movements.quick-dash', -11], ['chains.small', -9], ['movements.dodge', -10], ['movements.slow-dash', -11], ['movements.medium-dash', -11], ['weapon.whip-swing|chains.small', -10],
  ['movements.dodge', -11], ['movements.go-through', -13], ['weapon.heavy-swing', -9], ['chains.small', -7], ['creature.flying', -12], ['weapon.bat-quick-swing', -10], ['effect.sci-fi-activated', -14], ['movements.giant-wings', -13],
] // prettier-ignore

/** Messages of the living world and of the shaft. */
export const HOME: Record<string, Row> = {
  lampSwitch: ['objects.switch', -6], sit: ['wood.piece', -13], key: ['item.keys', -7], coin: ['item.coin', -10], upDoor: ['doors.squeaky', -11], traversalExit: ['doors.squeaky-close', -12], 'weight.pull': ['doors.gate-lever', -9], 'weight.fall': ['movements.heavy-step', -7], target: ['wood.piece', -7], targets: ['effect.secret-found', -12],
  card: ['item.map', -8], star: ['item.crystal', -7], trophy: ['effect.item-obtain', -12], plant: ['movements.footstep-on-grass-hard', -8], bobber: ['water.water-drop', -9], catch: ['item.gem', -8], lens: ['effect.hud-scan', -11], shortcut: ['doors.unlock', -6], marker: ['item.update-map-short', -7], train: ['doors.automatic-open', -10], skim: ['water.water-drop', -9, 0.1],
  record: ['item.update-map-medium', -9], bow: ['weapon.bow-pull-short', -14], 'bow.knight': ['metal.plate', -12], 'mind.swipe': ['creature.cat-noise', -13], 'mind.wake': ['creature.attacker-long', -13], 'mind.duel': ['metal.plate', -11], reflectKill: ['weapon.parry', -10], alternate: ['effect.teleport', -14], recursive: ['effect.teleport', -14], ascent: ['effect.new-area-found', -12],
  footfall: ['movements.heavy-step-debris-large', -6], 'envBoss': ['doors.giant-stone', -7], step: ['movements.footstep-in-boots', -13], stride: ['movements.heavy-step', -10], lowered: ['chains.small', -9], chime: ['item.crystal', -9], breath: ['creature.slow-chuff', -17], do: ['ui.option-confirm', -15], solved: ['effect.secret-found', -11], title: ['effect.item-obtain', -13], spare: ['creature.small-noise', -13], gone: ['movements.go-through', -14],
} // prettier-ignore
export const DEEP: Record<string, Row> = {
  break: ['movements.heavy-step-debris-large|doors.breakable-wood-pile', -5], seal: ['effect.energy-shield-break', -10], grand: ['effect.vacuum-bomb', -10], answer: ['metal.hammer', -11], heal: ['item.consuming-potion', -10], armor: ['metal.cracky', -9], plate: ['metal.plate', -9], scene: ['effect.new-area-found', -14], relic: ['effect.item-obtain', -11], lock: ['doors.metal-fence', -8], found: ['doors.squeaky', -10], cross: ['effect.fast-travel', -15], back: ['effect.teleport', -14], omen: ['creature.whistling-reverb', -16], chapel: ['doors.open', -9],
} // prettier-ignore

/** Rare single sounds of a place, heard from afar between the fights. */
export const AIR: Record<string, Row> = {
  cistern: ['water.water-drop', -13], tidal: ['water.water-drop', -13], negative: ['water.water-drop|effect.digital-atmosphere', -19], gluttony: ['creature.medium-frog|gore.blood', -21], heresy: ['fire.fire-sparkling|fire.fire-steam-element', -19], violence: ['creature.howling|creature.noise', -22],
  lust: ['creature.bird-scream-reverb|creature.flying', -23], greed: ['item.coin|chains.small', -21], wrath: ['effect.thunder|wood.cracky', -17], treachery: ['ice.ice-crack|creature.whistling-tremolo', -21], fraud: ['glass.glass-break|item.crystal', -24], nadir: ['effect.thunder|creature.low-roar', -20], limbo: ['chains.small|creature.whistling', -23],
  surface: ['creature.bird-scream-reverb|creature.small-frog', -25], garden: ['creature.small-frog|creature.whistling', -22], nursery: ['creature.egg-incubation|creature.whistling', -23], mobius: ['effect.digital-atmosphere|metal.hit-hard', -21], fractal: ['effect.digital-atmosphere|item.crystal', -21], clock: ['objects.switch|metal.hammer', -20], library: ['item.turning-page|wood.cracky', -20],
  observer: ['effect.digital-atmosphere|effect.hud-scan', -22], refraction: ['effect.digital-atmosphere|item.crystal', -22], echo: ['creature.whistling-tremolo|effect.digital-atmosphere', -22], station: ['effect.sci-fi-starting-up|doors.metal-fence', -23], reaper: ['effect.thunder|creature.whistling-reverb', -19], dream: ['creature.whistling-reverb|item.crystal', -23], color: ['water.water-drop|item.crystal', -22],
} // prettier-ignore

/** The page that comes up. */
export const PAGE: Record<string, Row> = {
  map: ['item.update-map-medium|item.map', -10], stationMap: ['item.update-map-short', -10], routes: ['item.update-map-short', -10], journal: ['item.open-heavy-book', -10], book: ['item.open-heavy-book', -10], archive: ['item.open-heavy-book', -10], bestiary: ['item.open-heavy-book', -10], chronicle: ['item.update-map-long', -11], museum: ['doors.squeaky', -14], gallery: ['doors.squeaky', -14],
  loadout: ['item.open-bag', -10], arsenal: ['item.open-bag', -10], wardrobe: ['item.open-bag', -10], boonEdit: ['item.open-bag', -10], broker: ['objects.open-box', -11], stall: ['objects.open-box', -11], services: ['objects.open-box', -11], forge: ['metal.hammer', -13], workshop: ['metal.hammer', -13], altar: ['effect.energy-rise', -15], letter: ['item.map', -10], note: ['item.turning-page', -11], notes: ['item.turning-page', -11], write: ['item.update-map-short', -10],
  parcel: ['objects.open-chest', -11], photo: ['effect.hud-scan', -14], telescope: ['effect.hud-scan', -14], clock: ['effect.sci-fi-activated', -16], music: ['effect.sci-fi-activated', -16], lever: ['doors.gate-lever', -12], lift: ['doors.metal-fence', -12], gate: ['doors.gate-lever', -12], portal: ['effect.sci-fi-activated', -15], boon: ['effect.secret-found', -14], draft: ['ui.option-select', -12], mural: ['ceramics.tile', -13], fault: ['effect.error-sound', -13], saveError: ['effect.error-sound', -13],
  pause: ['ui.option-select-fuzzy', -15], victory: ['effect.boss-defeated', -12], result: ['effect.new-area-found', -14], summary: ['effect.sci-fi-deactivated', -16],
} // prettier-ignore
/** Pages of things, where the focus moves over cells instead of rows. */
const GRID = /^(loadout|arsenal|wardrobe|broker|stall|museum|bestiary|gallery|archive|boonEdit|pick|garden)$/
const LEAVES = /^(book|journal|archive|bestiary|chronicle|notes|museum|codex|moves)$/
const SHOP = /^(broker|stall|services|forge|workshop|altar|parcel)$/
const GEAR = /^(loadout|arsenal|wardrobe|boonEdit|pick|garden|scarfHook|den)$/

/** One fall of the living world is told without any sound. */
const silent = (R: NonNullable<GameState['run']>) => spaceId(R.rooms[R.ord]?.tid ?? '') === 'descent'

/** Plays the 561 supplied one-shots. It shares clock, sliders, limiter and voices with the other libraries. */
export class PackAudio {
  private readonly root: string
  private readonly after: AfterAudio
  /** Seconds of every take of every sound. */
  private index: Record<string, number[]> = {}
  private last = new Map<string, number>()
  private turn = new Map<string, number>()
  private kept: string[] = []
  private buses = new Map<string, GainNode>()
  private air = 0
  private room = ''
  private was = { key: '', t: 0 }
  constructor(root: string, after: AfterAudio) {
    this.root = root
    this.after = after
  }
  async attach() {
    if (!this.after.bank || this.ready) return
    try {
      const r = await fetch(`${this.root}sfx.json`)
      if (r.ok) this.index = (await r.json()) as Record<string, number[]>
    } catch {
      // Without its table the older libraries answer alone.
    }
    for (const id of ['ui.basic-navigate', 'ui.select', 'ui.basic-confirm', 'ui.cancel', 'ui.item-select', 'ui.option-confirm'])
      this.fetch(id)
  } // prettier-ignore
  get ready() {
    return Object.keys(this.index).length > 0
  }
  private fetch(id: string) {
    this.index[id]?.forEach((_, i) => void this.clip(`${id}-${i}`).catch(() => {}))
  }
  private clip(file: string): Promise<AudioBuffer> {
    const b = this.after.bank!
    const path = `pack:${file}`
    this.kept = [...this.kept.filter((k) => k !== path), path]
    while (this.kept.length > KEPT) b.cache.delete(this.kept.shift()!)
    if (!b.cache.has(path))
      b.cache.set(path, fetch(`${this.root}sfx/${file}.ogg`).then((r) => {
        if (!r.ok) throw new Error(path)
        return r.arrayBuffer()
      }).then((x) => b.ctx.decodeAudioData(x)).catch((e: unknown) => {
        b.cache.delete(path)
        throw e
      })) // prettier-ignore
    return b.cache.get(path)!
  }
  private bus(gain: number, air: boolean) {
    const key = `${air}${gain}`
    let g = this.buses.get(key)
    if (!g) {
      const b = this.after.bank!
      g = b.ctx.createGain()
      g.gain.value = LEVEL * 10 ** (gain / 20)
      g.connect(air ? b.buses.ambience! : b.buses.effects!)
      this.buses.set(key, g)
    }
    return g
  }
  /** The sound of this turn and its take. A sound is never followed by the same take. */
  private pick(sounds: string): string {
    const all = sounds.split('|')
    const n = this.turn.get(sounds) ?? 0
    this.turn.set(sounds, n + 1)
    const id = all[n % all.length]!
    const takes = this.index[id]?.length ?? 0
    if (!takes) return ''
    const k = (this.turn.get(`#${id}`) ?? Math.floor(Math.random() * takes)) + 1
    this.turn.set(`#${id}`, k)
    return `${id}-${k % takes}`
  }
  /** Plays one answer. Returns false when it cannot be heard, so that an older sound may take its place. */
  play([sounds, gain = 0, gap = 0.07]: Row, x = 0, o: { air?: boolean; rate?: number } = {}): boolean {
    const b = this.after.bank
    if (!b || !this.ready) return false
    const now = b.ctx.currentTime
    if (now - (this.last.get(sounds) ?? -1) < gap) return true
    this.last.set(sounds, now)
    const file = this.pick(sounds)
    if (!file) return false
    this.clip(file).then((buffer) => {
      // A take that had to be read from disk for too long would answer a moment that has passed.
      if (this.after.bank !== b || b.ctx.currentTime - now > 0.3) return
      // Decodes can finish together. Check capacity immediately before claiming a voice.
      if (this.after.full) {
        const low = b.voices.find((v) => v.rank < 1)
        if (!low || gain < -12) return
        low.node.stop()
        b.voices = b.voices.filter((v) => v !== low)
        if (this.after.full) return
      }
      const node = b.ctx.createBufferSource()
      const pan = b.ctx.createStereoPanner()
      pan.pan.value = Math.max(-1, Math.min(1, x / 14))
      node.buffer = buffer
      node.playbackRate.value = o.rate ?? (FIXED.test(file) ? 1 : 0.95 + Math.random() * 0.1)
      node.connect(pan)
      pan.connect(this.bus(gain, !!o.air))
      const voice = { node, rank: 0 }
      b.voices.push(voice)
      node.onended = () => {
        b.voices = b.voices.filter((v) => v !== voice)
        pan.disconnect()
      }
      node.start()
    }).catch(() => {}) // prettier-ignore
    return true
  }

  // Interface

  /** Answers a control. Returns false when the older sound has to answer. */
  ui(kind: Press, h: Hint = {}): boolean {
    const page = h.screen ?? ''
    switch (kind) {
      case 'Open':
        return !!PAGE[page] && this.play(PAGE[page])
      case 'Move':
        if (page === 'title' || page === 'settings') return this.play(['ui.select', -7, 0.03])
        if (GRID.test(page)) return this.play(['ui.item-select', -11, 0.03])
        if (h.over) return this.play(['ui.option-select-fuzzy', -14, 0.03])
        return this.play(['ui.basic-navigate', -10, 0.03])
      case 'Tab':
        return this.play(LEAVES.test(page) ? ['item.turning-page', -10] : ['ui.gear-select', -5, 0.03])
      case 'Adjust':
        return this.play(['ui.increase', -8, 0.04], 0, { rate: (h.dir ?? 1) < 0 ? 0.84 : 1.06 })
      case 'Back':
        return this.play(['ui.cancel', -14])
      case 'Locked':
        if (SHOP.test(page)) return this.play(['ui.error-sound', -9])
        return this.play(GEAR.test(page) ? ['ui.option-chained', -9] : ['ui.option-locked', -10])
      case 'Confirm':
        if (page === 'title' && /^(continue|proceed|resume)/.test(h.key ?? '')) return this.play(['ui.continue', -10])
        if (/^(begin|start|go|descend|new)$/.test(h.key ?? '')) return this.play(['ui.confirm-long', -9])
        if (SHOP.test(page)) return this.play(['item.buying-potion|item.coin-box', -7])
        if (GEAR.test(page)) return this.play(['ui.item-moving', -9])
        if (page === 'slots' || page === 'prepare') return this.play(['ui.confirm', -11])
        return this.play(h.over || h.danger ? ['ui.option-confirm', -11] : ['ui.basic-confirm', -11])
    }
  }

  // Play

  private world(G: GameState, C: Content) {
    const R = G.run!
    return C.rooms[R.rooms[R.ord]?.tid ?? '']?.world ?? ''
  }
  private say(table: Record<string, Row>, words: string[], x: number): boolean {
    for (let n = words.length; n > 0; n--) {
      const row = table[words.slice(0, n).join('.')]
      if (row) return this.play(row, x)
    }
    return false
  }
  /** Answers an event beside or in place of the older sound. Returns true when the older one stays out. */
  react(e: GameEvent, G: GameState, C: Content): boolean {
    const R = G.run
    if (!R || !this.ready || !this.after.bank || silent(R)) return false
    const world = this.world(G, C)
    switch (e.kind) {
      case 'jump':
        if (e.id) this.play(['movements.dodge', -15], e.x)
        break
      case 'land':
        if (e.n > 20) this.play(['movements.heavy-step', e.n > 30 ? -8 : -11], e.x)
        return this.step(world, e.x, 2)
      case 'dash':
        return this.play([R.af?.s.active ? 'movements.medium-dash' : 'movements.quick-dash', -9], e.x)
      case 'glide':
        this.play(['movements.giant-wings', -16, 1], e.x)
        break
      case 'move':
        if (e.id === 'mantle' || e.id === 'wallClimb') this.play(['movements.footstep-armed', -13], e.x)
        else if (e.id === 'swing' || e.id === 'airTurn') this.play(['weapon.light-swing', -16], e.x)
        else if (e.id === 'rail') this.play(['metal.plate', -14], e.x)
        break
      case 'hook':
        this.play(['chains.small', e.id === 'release' ? -14 : -8], e.x)
        break
      case 'hit':
        if (e.id === 'guard' || e.n <= 0) this.play(['metal.hit-hard|weapon.parry', -8], e.x)
        else if (R.p.atk?.impact && R.p.atk.impact.weight > 1 && R.p.atk.impact.x === e.x)
          this.play(['fight.hit-hard-enemy|fight.hit-crunch-enemy', -6], e.x)
        else this.play(ARMS[FAMILY.indexOf(R.weapon as string)]?.[1] ?? ['fight.hit-enemy', -9], e.x)
        break
      case 'bounce':
        this.play(['weapon.bat-swing', -12], e.x)
        break
      case 'parry':
        this.play(['weapon.parry', -9], e.x)
        break
      case 'hurt':
        this.play(e.n ? ['gore.hit|fight.hit-thick', -7] : ['effect.energy-shield-break', -11], e.x)
        break
      case 'death':
        this.play(['creature.die', -9], e.x)
        break
      case 'full':
        this.play(['effect.energy-rise', -14], e.x)
        break
      case 'soul':
        this.play(['weapon.charge-shot', -17, 1], e.x)
        break
      case 'super': {
        const [w = '', pulse] = e.id.split('.')
        this.play([GREAT[Math.max(0, FAMILY.indexOf(w)) % GREAT.length]!, pulse ? -14 : -11, 0.4], e.x)
        break
      }
      case 'telegraph': {
        const kin = kinOf(e.id)
        if (kin) this.play(KIN[kin][0], e.x)
        else if (e.id === 'flame') this.play(['fire.fire-short-steam', -10], e.x)
        else if (e.id === 'bile') this.play(['creature.egg-incubation', -14], e.x)
        break
      }
      case 'release': {
        const kin = kinOf(e.id)
        if (kin) this.play(KIN[kin][1], e.x)
        else if (BLOW[e.id]) this.play(BLOW[e.id]!, e.x)
        else this.play(['weapon.heavy-swing', -10], e.x)
        break
      }
      case 'kill':
        this.play(KIN[kinOf(e.id) ?? 'knight'][2], e.x)
        break
      case 'hazard':
        this.hazard(e)
        break
      case 'crumble':
        return this.play(RUIN[world] ?? RUBBLE, e.x)
      case 'break':
        return this.broken(e, world)
      case 'gate':
        if (e.id.startsWith('grate')) return this.play(['doors.metal-fence', -8], e.x)
        return this.play((GATE[world] ?? STONE)[0], e.x)
      case 'lock':
        this.play((GATE[world] ?? STONE)[1], e.x)
        break
      case 'intro':
        this.play(['effect.thunder', -13], e.x)
        break
      case 'phase':
        this.play(['creature.low-pulsated-trumpet|creature.pulsated-trumpet', -8], e.x)
        break
      case 'spawn':
        this.play(/leech|fly|imp/.test(e.id) ? ['creature.egg-shell-shatter', -13] : ['movements.go-through', -15], e.x)
        break
      case 'shatter':
        this.play(['glass.glass-break', -6], e.x)
        break
      case 'victory':
        this.play(['effect.boss-defeated', -10], e.x)
        break
      case 'refund':
        this.play(['item.gold', -9], e.x)
        break
      case 'payment':
        this.play(['item.coin-box', -9], e.x)
        break
      case 'recover':
        this.play(['item.consuming-potion', -11], e.x)
        break
      case 'purchase':
        if (e.id.startsWith('altar')) this.play(['effect.equipment-enchant', -10], e.x)
        else if (e.id.startsWith('rank')) this.play(['effect.equipment-enchant', -9], e.x)
        else this.play(['item.buying-potion', -9], e.x)
        break
      case 'shard':
        return this.play(e.n >= 9 ? ['item.gold|item.gem', -7, 0.08] : ['item.coin|item.crystal', -9, 0.08], e.x)
      case 'unlock':
        this.play(e.id.startsWith('tether') ? ['doors.unlock', -6] : ['effect.item-obtain', -10], e.x)
        break
      case 'draft':
        this.play(['effect.equipment-enchant', -10], e.x)
        break
      case 'journal':
        this.play(['item.update-map-short', -8], e.x)
        break
      case 'bell':
        this.play(['metal.hammer', -14], e.x)
        break
      case 'interact':
        if (TOUCH[e.id]) this.play(TOUCH[e.id]!, e.x)
        break
      case 'notice':
        if (e.id === 'sanctuary') this.play(['fire.fire-sparkling', -14], e.x)
        break
      case 'saveError':
        this.play(['effect.error-sound', -11], 0)
        break
      case 'room':
        // A new circle opens with its sign. Every further room of the same circle only counts for the map.
        if (e.n && world !== this.room) this.play(['effect.new-area-found', -13, 6], 0)
        this.room = world
        this.warm(G, C)
        break
      case 'af':
        this.message(e, G)
        break
      default:
    }
    return false
  }
  private swing(w: string, id: string, x: number) {
    const row = ARMS[FAMILY.indexOf(w)]?.[0] ?? ['weapon.sword-swing', -10]
    // A held or falling blow is heavier than the opening one.
    const heavy = /charge|drop|finish|launch|sweep/.test(id)
    this.play([row[0], (row[1] ?? -10) + (heavy ? 2 : 0)], x, { rate: heavy ? 0.9 : 0.97 + Math.random() * 0.08 })
  }
  private hazard(e: GameEvent) {
    const row: Row | undefined = {
      gust: ['movements.giant-wings', -14, 0.8] as const, impact: ['movements.heavy-step-debris-large', -5] as const, wave: ['movements.heavy-step-debris-medium', -7] as const, bile: ['gore.blood', -11] as const,
      spear: ['weapon.arrow-launch-hard', -9] as const, arch: ['doors.giant-stone', -9] as const, observed: ['effect.hud-scan', -14] as const, unobserved: ['effect.sci-fi-deactivated', -17] as const,
    }[e.id] // prettier-ignore
    if (row) this.play(row, e.id === 'gust' ? e.n * 8 : e.x)
  }
  private broken(e: GameEvent, world: string): boolean {
    switch (e.id) {
      case 'shot':
        return this.play(['item.crystal|metal.plate', -13], e.x)
      case 'cache':
        return this.play(['objects.open-chest|objects.open-box', -7], e.x)
      case 'seal':
        return this.play(['effect.energy-shield-break', -9], e.x)
      case 'phase':
        return this.play(['effect.teleport', -12], e.x)
      case 'wall':
        return this.play(['movements.heavy-step-debris-large', -5], e.x)
      case 'crackHit':
        return this.play(RUIN[world] ?? RUBBLE, e.x)
      default:
        this.play(['effect.explode', -12], e.x)
        return this.play(RUIN[world] ?? RUBBLE, e.x)
    }
  }
  private message(e: GameEvent, G: GameState) {
    const id = e.id
    if (id.startsWith('ub.')) {
      const [what = '', arg = ''] = id.slice(3).split(':')
      if (what === 'move') return void this.play(TRAVEL[Number(arg)] ?? TRAVEL[2]!, e.x)
      return void this.say(FREE, what.split('.'), e.x)
    }
    if (id.startsWith('living.')) return void this.say(HOME, id.slice(7).split(/[.:]/), e.x)
    if (id.startsWith('abyss.')) return void this.say(DEEP, id.slice(6).split(/[.:]/), e.x)
    const words = id.split('.')
    if (words[0] === 'form' && FORMS.includes(words[1] as never)) return void this.play(SIGN.form!, e.x)
    if (words[0] === 'super' && !G.run) return
    this.say(SIGN, words, e.x)
  }
  /** Footfall on the ground of this world. Returns false on planks. */
  step(world: string, x: number, more = 0): boolean {
    const row = STEP[world]
    if (!row) {
      // Old planks give way now and then.
      if (Math.random() < 0.08) this.play(['wood.cracky', -23, 3], x)
      return false
    }
    return this.play([row[0], (row[1] ?? -13) + more, 0.05], x)
  }
  /** Called once per tick: swings of the added weapons, and rare sounds from afar while nothing happens. */
  tick(G: GameState, C: Content) {
    const R = G.run!
    if (!this.ready || !this.after.bank || silent(R)) return
    const at = R.p.atk
    const m = at && C.moves[at.key]
    // The air is cut when the blow can hurt, not while the arm is drawn back.
    const from = at && this.was.key === at.key && this.was.t <= at.t ? this.was.t : -1
    if (at && m && from < m.windup && at.t >= m.windup) this.swing(m.weapon as string, m.id, R.p.x)
    this.was = at ? { key: at.key, t: at.t } : { key: '', t: 0 }
    if (R.boss || R.rooms[R.ord]?.lock === 1 || R.over) return void (this.air = 0)
    if (++this.air > 1100 && Math.random() < 1 / 700) {
      this.air = 0
      const row = AIR[this.world(G, C)]
      if (row) this.play(row, Math.random() < 0.5 ? -9 : 9, { air: true })
    }
  }
  /** Decodes what this room can need before it is heard. */
  warm(G: GameState, C: Content) {
    const R = G.run
    if (!R || !this.ready || !this.after.bank) return
    const world = this.world(G, C)
    const rows: (Row | undefined)[] = [STEP[world], RUIN[world], ...(GATE[world] ?? STONE), ['movements.quick-dash|gore.hit|weapon.parry|item.coin|movements.heavy-step']]
    rows.push(...(ARMS[FAMILY.indexOf(R.weapon as string)] ?? []), ...(ARMS[FAMILY.indexOf((R.af?.s.reserve as string | undefined) ?? '')] ?? []))
    for (const k of new Set(R.foes.filter((f) => f.ord === R.ord).map((f) => kinOf(f.kind)))) if (k) rows.push(...KIN[k])
    for (const r of rows) for (const id of r?.[0].split('|') ?? []) this.fetch(id)
  } // prettier-ignore
}
