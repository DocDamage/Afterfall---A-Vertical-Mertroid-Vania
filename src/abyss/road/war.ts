import banter from './banter.json' with { type: 'json' }
import type { Atlas } from './state.ts'
import { circleOrd, isShaft } from '../state.ts'
import type { Run } from '../../sim/types.ts'
import { stageHere } from './road.ts'

export interface Script {
  id: string
  title: string
  lines: string[]
}
export const voice: Record<string, string> = {
  R: 'Ivo Rook',
  E: 'Ember',
  K: 'Kit Vale',
  D: 'Brin',
  M: 'Mother Fen',
  A: 'Mara',
  B: 'Beelzebub',
  N: 'Nell',
  O: 'Orra',
  G: 'God',
  V: 'A deserter',
  Y: 'The Matriarch',
  H: 'The hollow voice',
  T: 'The doctor',
}
export const company = [
  'Village Bridge',
  'Limbo',
  'Lust',
  'Gluttony',
  'Greed',
  'Wrath',
  'Heresy',
  'Violence',
  'Fraud',
  'Treachery',
  'Nadir',
  'The walk home',
]
export const chapters: Script[] = []
function scene(id: string, title: string, ...lines: string[]) {
  chapters.push({ id, title, lines })
}
scene(
  'muster',
  'The broken plank',
  '* Village Bridge. Evening muster. A little chalk skull marks the rotten plank. Kit Vale, the newest recruit, is trying to stand at attention.',
  'R Other heel, lad. There. When I call your name, speak up.',
  'K What if I miss my name?',
  'R I’ll call it again.',
  'K And if I miss it twice?',
  'R Then I’ll come and find you.',
  '* Inside the bell, a stranger clears his throat.',
)
scene(
  'crypt',
  'Somebody knocks back',
  'O Vale, Kit.',
  'K Here.',
  '* Kit’s heels snap together. For the first time all day he gets his feet exactly right.',
  'O Rook, Ivo.',
  'R Here.',
  '* Your hand bars the chapel door. Your voice orders the regiment to draw steel. The angel wearing your body corrects Kit’s stance.',
  '* The bridge gives way. You hit the floor of a crypt. Your sword turns slowly towards your throat.',
  '* You get your left hand free. Three knocks on a tomb. Three knocks come back.',
  'E Can I have your hand?',
  'R Which one?',
  'E The one you’re trying to keep out of your throat.',
  'E The rest of you, Captain. Quickly.',
  'R Yes.',
)
scene(
  'march',
  'The War Inside Your Skin',
  '* Ember tears the angel out by his halo. He escapes up the shaft, leaving a piece of it burning in her palm.',
  'R Get out.',
  'E I can. Take your hand off the wound first.',
  '* For a moment you do. There’s daylight through your chest.',
  '* Your dead regiment marches past. You can see the road through Kit’s ribs. A white thread runs from his jaw into the clouds.',
  'E Orra. Angel of Muster. He’s taking them to the first bell. When he rings it, every buried soldier will answer in your voice.',
  '* Kit taps his spear against the road. Three knocks. You tap back.',
  'R That boy’s still in there. We’re going down.',
)
scene(
  'pact',
  'A basin of blood',
  '* Beelzebub, commander of Hell, kneels beside a tub of bloody bandages. Across the lake, the dead have built a city.',
  'B We refused judgment until we could question our judge. Heaven sent an army. Now it’s sending yours.',
  'E You saw how I pulled Orra out.',
  'B A soldier who invites a demon in can throw an angel out. Teach my people. I’ll get you to your regiment.',
  'R Anybody who wants out of a pairing gets out.',
  'B You have my word.',
  'E Say it again. Loud enough for the wounded to hear.',
)
scene(
  '01',
  'Three knocks',
  '* The Bellwarden falls. The congregation starts to sing in a hundred borrowed voices.',
  'E He flooded the cathedral to keep the muster out. Hit the bronze between the beats.',
  '* Rook strikes. Three knocks answer. Then a dozen. Then the whole cathedral.',
  'R There are people inside the bastards we’ve been fighting.',
)
scene(
  '02',
  'A room of one’s own',
  'Y Two bodies, for a single dance. Another hour will cost you the sleeper in the next room.',
  '* For the first time, Rook sees Ember without a mirror. He sits down hard. She was holding his ribs together.',
  'E Two hundred years since I tasted an orange with my own mouth.',
  'R Want another hour?',
  '* Ember watches the stranger turn over in his sleep. She slips half the orange into Rook’s pocket.',
  'E Take my hand.',
)
scene(
  '03',
  'The mouths of Heaven',
  '* The Maw splits. Thousands of stoppered jars spill out. Vows. Dying prayers. The first breath of a child.',
  'R “I give my body to the service of Heaven, in this life and the next.” I made every one of them swear it.',
  'E That was how the angels got in.',
  '* A jar rolls against your boot. Inside, somebody is practising Kit’s name in your voice. Over and over. Learning to sound kind.',
)
scene(
  '04',
  'What a body costs',
  '* In Aurum’s vault, Rook finds a stack of deeds. Each promises a human body to a veteran of Hell. Each bears Beelzebub’s seal.',
  'R How long have you known?',
  'E They used to pay us that way.',
  'R You let me promise my lads they’d be safe.',
  'E How many of your men did you tell what it would cost to be one?',
  '* For the first time since the crypt they keep watch in silence.',
)
scene(
  'gun',
  'The order that saves nobody',
  '* The Stygian Juggernaut turns its cathedral gun towards the city. Kit and the regiment are chained across its front.',
  'B Blow the bridge, Captain. You have seconds.',
  'R Ember. Do it.',
  'E No.',
  'R We can’t get them clear.',
  'E Then we turn the fucking gun. Give me the powder train. You take the barrel.',
)
scene(
  '05',
  'Outside the tent',
  '* The blast tears through Heaven’s siege works. Sunlight hits the city of the dead. Ember gets up. Rook doesn’t answer.',
  'E What do you call an officer with half a brain?',
  '* Rain hisses on the barrel.',
  'E Rook. What do you call an officer with half a brain?',
  'R Sir.',
  '* She laughs so hard she has to sit down. Kit is free. He sees Rook’s face and backs away.',
  'R You talk to him, Em. I’ll stay outside.',
)
scene(
  '06',
  'I will follow',
  '* Inside the Burning Index a witness remembers Heaven’s first assault. Seventy-three years ago, God placed a hand on Orra’s shoulder.',
  'G Take the bodies of the faithful. Go into Hell. Bring the dead to heel. I will follow.',
  '* A mortal at the gate offered God his hand. God looked down at it and stepped back.',
  'E To come here He’d have to live inside a willing mortal. They could turn Him out. They could get Him killed.',
  '* Orra returns to the gate carrying a wounded angel. He calls for his Father until his voice goes.',
  'R He gave the order. Then He left them there.',
  'E He hasn’t spoken since. Every new order is stitched together out of the voices in those jars.',
)
scene(
  '07',
  'The first volunteer',
  '* Three taps inside the Crimson Phalanx. Kit recognises the footwork and opens a gap.',
  'K Captain, this little one wants to come with me. Can you show us the signal?',
  'R You’re too young to—',
  '* Rook stops. He knocks three times. The imp repeats it against Kit’s thumb.',
  'R It means let me go. Either of you can use it. Even in a fight.',
  '* Hell’s first company of volunteers cuts Beelzebub’s insignia off their coats.',
)
scene(
  '08',
  'The one who stayed',
  '* Two Embers stand in the glass. One promises never to leave Rook. The other is furious that he’d ask her to promise that.',
  '* The glass shows a younger Ember inside the body of Nessa, the field surgeon who taught her. Nessa knocks. Ember keeps her alive for six more days.',
  'E I told myself I was getting her home. We were already home. I was afraid of losing my friend.',
  'E Hell took my body for breaking my word. I locked the rest of me in that tomb.',
  '* Rook puts the mirror face down and sits beside her until she’s ready.',
)
scene(
  '09',
  'Two places at the fire',
  '* The ice breaks. Below the Sovereign’s palace lies the body Hell took from Ember.',
  'E Take your hand off the wound, Captain.',
  '* She’s been growing muscle across the gap for weeks. This time when she lets go, his heart keeps beating.',
  '* Rook sets two places at the fire. Ember takes the bigger bowl. The ice begins to vibrate.',
  'E Orra’s at the bell.',
  'R Race you.',
)
scene(
  'bell',
  'The last roll call',
  '* The first bell hangs upside down. The armies of every century are rising in its bronze.',
  'O Vale, Kit.',
  '* Kit’s jaw opens. A little black hand closes gently over his mouth. Orra calls again. Three knocks answer instead.',
  '* Beelzebub seizes the bell. One order could put Hell’s armies inside all those bodies.',
  'B I could get them all home.',
  'R I know.',
)
scene(
  'climb',
  'Both hands',
  '* Beelzebub’s last blow splits the bell. Orra dives after the falling clapper. He’s going to strike the bronze with his own body.',
  'E Can I have your hand?',
  'R Which one?',
  'E Both. I’m about to do something appalling.',
)
scene(
  'home',
  'The promise',
  '* The chain melts in their fist. Orra dangles from their other hand. Three knocks. Ember wants out.',
  '* Rook releases her immediately. His grip slips. Ember lands beside him in her own body and grabs his belt.',
  '* The clouds part. Orra looks up. Empty sky.',
  'O He said He would come.',
  'R I heard Him.',
  '* Together they haul him up. He will stand trial in the city he was sent to destroy.',
  '* On the bridge Kit tries to mend his collar. The needle passes through his fingers.',
  'K Missed it twice, Captain.',
  'R I know.',
  'K You came.',
  '* Rook sits down and takes the needle.',
)
scene(
  'refuge',
  'Sanctuary',
  '* Deserters queue at the ruined chapel. A young angel holds a broken spear.',
  'V Where can I go that my Father can’t reach me?',
  '* Ember tears a strip from Rook’s coat and binds the angel’s hand.',
  'E Go to Hell.',
  '* She points out the path through the broken floor.',
  'E God won’t follow.',
  '* Rook has found two horses. Ember takes the good one. He’s already adjusted the stirrups for her.',
)

export const conversations: Script[] = banter
export const scriptById = new Map([...chapters, ...conversations].map((row) => [row.id, row]))
export const locationOf = (R: Run) => {
  const here = stageHere({ R, P: R.p })
  if (here) return Math.min(10, here.c + 1)
  return R.ord === 0 ? 0 : isShaft(R.ord) ? circleOrd(R.ord) + 1 : Math.min(10, Math.ceil(R.ord / 5))
}

export const pageOf = (id: string) =>
  id === 'pact'
    ? 1
    : id === 'gun'
      ? 5
      : id === 'bell' || id === 'climb'
        ? 10
        : id === 'home' || id === 'refuge'
          ? 11
          : Number(id.slice(0, 2)) || 0
export const chapterKey = (page: number) => String(page).padStart(2, '0')
const late = new Set(
  '01-R5 02-R4 02-S2 03-R5 03-S2 04-R5 04-S2 05-R5 05-S2 06-R4 06-R5 06-R6 06-S2 07-R5 07-S1 07-S2 08-R5 08-S1 08-S2 09-R4 09-R5 09-R6 09-S2'.split(
    ' ',
  ),
)
export function offered(k: Atlas, id: string, automatic = false) {
  const page = pageOf(id),
    heard = k.heard ?? []
  if (page === 11) return !!k.world
  if (page === 10 && k.world && automatic) return false
  const past = !!k.world || heard.includes(chapterKey(page))
  if (late.has(id) && !past) return false
  if (automatic && page > 0 && page < 10 && past !== late.has(id)) return false
  if (automatic && page === 10 && heard.includes('bell')) return false
  return true
}
export function canTalk(R: Run) {
  const p = R.p
  const near = (x: number, y: number) => Math.abs(x - p.x) < 15 && Math.abs(y - p.y) < 9
  return !(
    R.ask ||
    R.hold ||
    R.freeze ||
    R.over ||
    p.stun ||
    R.af?.ab?.sin?.combat ||
    (R.boss && R.boss.mode !== 'dead') ||
    R.foes.some((f) => f.hp > 0 && near(f.x, f.y)) ||
    R.shots.some((f) => near(f.x, f.y) || near(f.x2, f.y2))
  )
}
