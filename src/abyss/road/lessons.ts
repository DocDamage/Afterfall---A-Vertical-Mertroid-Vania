import { spawnFoe } from '../../sim/foes.ts'
import { BIT } from '../../input/frame.ts'
import { emit, HY, type S } from '../../sim/kit.ts'
import type { WeaponId } from '../../content/schema.ts'
import type { GameEvent } from '../../sim/types.ts'
import { tell } from '../state.ts'
import { all, baseOf } from './engine.ts'
import type { Lesson, Live, Stage } from './types.ts'

/** Rooms of the couriers' school are named like this. */
export const SCHOOL = 'school.'
export const isSchool = (st: Pick<Stage, 'id'> | null | undefined) => !!st?.id.startsWith(SCHOOL)

type Seen = (e: GameEvent, S: S) => boolean
interface Task {
  name: string
  /** What to do, with the player's own controls in braces. */
  text: string
  /** How often it has to work. */
  n?: number
  /** Counts events, */
  see?: Seen
  /** or holds at some moment. */
  now?: (S: S, y: number, L: Live) => boolean
  /** What the school lends while this is practised. Runs on every tick. */
  lend?: (S: S) => void
}

const kind =
  (k: GameEvent['kind'], id?: string): Seen =>
  (e) =>
    e.kind === k && (id === undefined || e.id === id)
const af =
  (...ids: string[]): Seen =>
  (e) =>
    e.kind === 'af' && ids.some((id) => e.id === id || (id.endsWith('*') && e.id.startsWith(id.slice(0, -1))))
const slot = (...n: number[]) => af(...n.map((i) => `ub.slot:${i}`))
const pressed = (b: number) => (S: S) => (S.fr.pressed & b) !== 0
const standing = (height: number) => (S: S, y: number) => S.P.sup !== null && y >= height - 0.1

const full = (S: S) => void (S.R.soul = 100)
/** Two weapons on loan. The one in hand stays in hand. */
const arm = (first: WeaponId, second: WeaponId) => (S: S) => {
  const { R, G } = S
  const k = G.af!
  for (const w of [first, second]) if (!k.p.unlocked.includes(w)) k.p.unlocked.push(w)
  if (R.weapon !== first && R.weapon !== second) R.weapon = first
  const other = R.weapon === first ? second : first
  k.primary = R.weapon
  k.reserve = other
  Object.assign(R.af!.s, { primary: R.weapon, reserve: other })
}
/** Puts one of the two into the hand once, for an exercise that only it can do. */
const hold = (w: WeaponId) => (S: S) => {
  const s = S.R.af!.s
  if (S.R.weapon === w || S.P.atk || S.P.sup2) return
  Object.assign(s, { primary: w, reserve: S.R.weapon })
  S.R.weapon = w
}
const both =
  (...f: ((S: S) => void)[]) =>
  (S: S) =>
    f.forEach((g) => g(S))
/** A traversal technique in hand, with the strength to use it. */
const travel =
  (...ids: number[]) =>
  (S: S) => {
    const k = S.G.af!.ub!
    const a = S.R.af!.ub!
    if (ids.some((i) => !k.moves.includes(i))) k.moves = ids.slice()
    if (!ids.includes(k.move)) k.move = ids[0]!
    a.st = Math.max(a.st, 60)
  }
const power = (i: number) => (S: S) => {
  const k = S.G.af!.ub!
  if (!k.power.includes(i)) k.power.push(i)
  k.cast = i
}
const form = (S: S) => {
  const { G, R } = S
  const k = G.af!
  if (!k.p.forms.includes('pride')) k.p.forms.push('pride')
  k.form = 'pride'
  const s = R.af!.s
  if (!s.active) Object.assign(s, { charge: 100, readyAt: 0 })
}
/** For the exercises that need a form: it does not run out while they are practised. */
const worn = (S: S) => {
  form(S)
  const s = S.R.af!.s
  if (s.active) s.until = Math.max(s.until, s.clock + 240)
}
const secret = (S: S) => {
  const k = S.G.af!
  if (!k.p.seals.includes('distance')) k.p.seals.push('distance')
  k.tech = 'distance'
  S.R.soul = 100
  if (S.R.act > S.R.af!.tech.at + 30) S.R.af!.tech.at = 0
}

/** Every exercise, in the order in which the halls ask for them. */
export const TASKS: Record<string, Task> = {
  // The Yard
  run: { name: 'Walk', text: 'Move with {left} and {right}.', now: (S) => S.P.x > -19.5 },
  jump: { name: 'Jump', text: 'Press {jump} to jump.', see: (e) => e.kind === 'jump' && e.id === '' },
  high: { name: 'Jump higher', text: 'Hold {jump} to rise higher. This wall needs all of it.', now: standing(39.3) },
  leap: { name: 'Second jump', text: 'Press {jump} again in the air. The second jump clears even this wall.', see: kind('jump', 'double') },
  dash: { name: 'Dash', text: '{dash} throws you forward, on the ground and in the air.', n: 2, see: kind('dash') },
  drop: { name: 'Drop through', text: 'Hold {down} and press {jump} to drop through a thin shelf.', see: kind('jump', 'drop') },
  glide: { name: 'Glide', text: 'Jump, then hold {jump} on the way down. The coat opens and carries you.', see: kind('glide') },
  wall: { name: 'Kick off a wall', text: 'Jump at the wall and hold toward it. {jump} kicks you away and up.', see: kind('jump', 'wall') },
  slide: { name: 'Slide', text: 'Hold {down} and press {dash} to slide under the blade.', see: kind('move', 'rail') },
  bell: { name: 'Strike', text: '{strike} strikes. Bells, levers and wheels answer to a blow, or to {interact}.', see: af('abyss.road.hit:*') },
  look: { name: 'Look below', text: 'Stand still and hold {down} to look below.', n: 60, now: (S) => S.P.sup !== null && (S.fr.held & BIT.down) !== 0 && Math.abs(S.P.vx) < 1 },
  // The Rope Loft
  hook: { name: 'Grapple', text: '{hook} throws the rope at a ring nearby and pulls you to it.', see: (e) => e.kind === 'hook' && e.id !== 'release' },
  swing: { name: 'Swing', text: 'Hold {hook} to stay on the rope. Swing with {left} and {right}, and let go with {jump}.', see: kind('move', 'swing') },
  mantle: { name: 'Climb an edge', text: 'Jump at the edge and hold toward it. {up} or {jump} pulls you onto it.', see: kind('move', 'mantle') },
  wind: { name: 'Ride the wind', text: 'Hold {jump} inside the wind. The open coat rises with it.', now: standing(37.9) },
  bounce: { name: 'Plunge', text: 'In the air, hold {down} and press {strike}. A bell or an enemy below throws you up again.', n: 2, see: kind('bounce') },
  fall: { name: 'Fall', text: 'Hold {down} as you fall, and land. The deeper the fall, the harder it hits.', now: (S, y) => S.P.vy < -20 && (S.fr.held & BIT.down) !== 0 && y < 24 },
  // The Fencing Hall
  string: { name: 'Five blows', text: 'Press {strike} again and again. The fifth blow is the strongest.', see: slot(4) },
  heavy: { name: 'Heavy blows', text: 'Press {heavy} three times. Heavy blows break shields.', see: slot(7) },
  rise: { name: 'Rising blow', text: 'Hold {up} and press {strike}. It throws an enemy into the air.', see: slot(12) },
  air: { name: 'Blows in the air', text: 'Jump and press {strike}. Every hit keeps you in the air.', n: 2, see: slot(14, 23) },
  charge: { name: 'Charged blow', text: 'Hold {heavy} until it flashes, then let go.', see: slot(9, 10, 11) },
  guard: { name: 'Guard', text: 'Stand beside the one with the blade. Press {parry} just before the blow lands.', n: 2, see: kind('parry') },
  answer: { name: 'Answer', text: 'Guard, then press {strike} at once.', see: slot(17) },
  dodge: { name: 'Dodge', text: 'Press {dash} into the blow at the last moment. Then {strike}.', see: slot(18) },
  finish: { name: 'Finish', text: 'It reels. Stand close and press {execute}.', see: (e) => e.kind === 'af' && (e.id === 'execute' || e.id === 'execute.strike' || e.id === 'ub.slot:21') },
  duel: { name: 'In earnest', text: 'These two fight back. Use what you know.', n: 2, see: kind('kill') },
  // The Armoury
  swap: { name: 'Second weapon', text: 'You carry two weapons. {swap} changes between them.', n: 2, see: af('swap.*'), lend: arm('scythe', 'greatsword') },
  art: { name: 'Weapon art', text: '{art} is the art of your weapon. It costs a little Soul.', see: slot(24), lend: both(arm('scythe', 'greatsword'), full) },
  super: { name: 'Super', text: 'Every hit fills your Soul. When it is full, press {super}.', see: (e) => e.kind === 'super' || (e.kind === 'af' && e.id.startsWith('super.')), lend: both(arm('scythe', 'greatsword'), full) },
  over: { name: 'Overdrive', text: '{overdrive} burns Soul. For a while, everything you do hits harder.', see: af('ub.overdrive'), lend: full },
  skill: { name: 'Weapon skill', text: 'The greatsword has a skill: {skill}. So do all newer weapons.', see: slot(24), lend: both(arm('scythe', 'greatsword'), hold('greatsword'), full) },
  loadout: { name: 'Loadout', text: '{loadout} opens your loadout: weapons, relics and forms.', now: pressed(BIT.loadout) },
  shards: { name: 'Shards', text: 'Walk over shards to take them. They pay for everything.', n: 3, see: af('abyss.road.loot:shard') },
  sack: { name: 'Weight', text: 'Carry the sack to the pan and stand on it. Weight moves the scales.' },
  // The Works
  cradle: { name: 'Bells', text: 'Strike the bell away from you. It swings the cradle. Ride it up.' },
  sail: { name: 'Sails', text: 'Set the sail, stand in its wind and hold {jump}.' },
  water: { name: 'Valves', text: 'Open the valve and rise with the water. In it, {jump} is a stroke.' },
  scale: { name: 'Scales', text: 'Bring the sack to the pan. It rises while you stand on it.' },
  press: { name: 'Presses', text: 'The press waits for the sluice. Open it, and ride the iron up.' },
  mirror: { name: 'Mirrors', text: 'One of these shelves is only a picture. The mirror shows which.' },
  anchor: { name: 'Order', text: 'Dots tell the order: strike one dot first, then two.' },
  strings: { name: 'Strings', text: 'Pull the string. The glass goes to the other side, and back again.' },
  frost: { name: 'Crystals', text: 'Strike the crystal, and the ice stands still for a few breaths.' },
  release: { name: 'Let go', text: 'Strike the bell. Then fall through everything you have climbed.' },
  // The Reading Room
  lantern: { name: 'Lanterns', text: 'Stand on a lit shelf. Whoever falls into thorns begins again there.', see: af('abyss.road.save') },
  crumble: { name: 'Broken shelves', text: 'These shelves break under you. Do not wait on them.', now: (S) => S.P.sup !== null && S.P.x > 13 },
  beat: { name: 'Danger', text: 'Red light warns you. Go while the iron rests, or {dash} through it.', now: (S) => S.P.x < 2 },
  signs: { name: 'Signs', text: 'Blue signs show the safe way, red ones the way that pays. Choose one.', now: (S, y) => S.P.sup !== null && S.P.x < -12 && y < 16 },
  talk: { name: 'People', text: 'Stand beside somebody and press {interact}.', see: af('abyss.road.talk:*') },
  swim: { name: 'Water', text: 'Every press of {jump} is a stroke. {down} dives.', now: (S) => S.P.x > 9.5 && S.P.sup !== null },
  turn: { name: 'Turned weight', text: 'The wheel turns gravity over. Walk along the ceiling, over the wall.', now: (S) => S.P.g < 0 },
  // The Gallery
  step: { name: 'Traversal', text: 'The school lends you a technique. {travel} steps through anything, even in the air.', n: 2, see: af('ub.move:1'), lend: travel(1) },
  cycle: { name: 'Another technique', text: 'Now you carry two. {cycle} chooses the next one.', see: af('ub.choice:*'), lend: travel(1, 0) },
  scarf: { name: 'The scarf', text: '{travel} throws the scarf ahead. Swing on it, and let go with {jump}.', see: af('ub.move:0'), lend: travel(0) },
  power: { name: 'Power of a guardian', text: 'Guardians leave you their power. {power} spends Soul on it.', see: af('ub.power:*'), lend: both(power(0), full) },
  form: { name: 'Forms', text: 'Hits also charge your form. {transform} puts it on.', see: af('form.pride'), lend: form },
  stride: { name: 'Step of a form', text: 'Every form has a step of its own: {stride}.', see: af('ub.move:*'), lend: both(worn, (S) => void (S.R.af!.ub!.st = 100)) },
  last: { name: 'Last blow of a form', text: '{finish} ends a form with its strongest blow.', now: (S) => !!S.R.af!.ub!.judge, lend: both(worn, full) },
  secret: { name: 'Hidden technique', text: 'Hidden guardians teach these. Hold {ability} and press {strike}.', see: af('tech.*'), lend: secret },
  // The Bell Tower
  map: { name: 'Map', text: '{map} opens the map. It shows how deep you are and what you passed.', now: pressed(BIT.map) },
  sit: { name: 'A quiet moment', text: '{leisure} shows quiet actions: sit, look around, call the fox.', now: pressed(BIT.leisure) },
  climb: { name: 'The tower', text: 'Rope, wall, wind and coat. Find your own way up.', now: standing(45.9) },
  guards: { name: 'The bell ringers', text: 'They guard the last bell. Beat them both.', n: 2, see: kind('kill') },
  ring: { name: 'The last bell', text: 'Ring it. The road is waiting.' },
} // prettier-ignore

/** Which exercise is asked for where the courier stands, and how far it has come from 0 to 1. */
export function lessonAt(st: Stage, L: Live, x: number, y: number): Lesson | null {
  return (
    st.lessons?.find(
      (q) => L.v[q.ch]! < 0.99 && x >= q.zone.x0 && x <= q.zone.x1 && y >= q.zone.y0 && y <= q.zone.y1,
    ) ?? null
  )
}
export function learned(S: S, L: Live, q: Lesson) {
  if (L.v[q.ch]! >= 0.99) return
  L.v[q.ch] = 1
  L.u[q.ch] = 0
  tell(S, `road.learned:${q.id}`)
  emit(S, 'gate', 'open', S.P.x, S.P.y)
}
/** Watches the present exercise. Runs at the end of a tick, when everything that happened is known. */
export function lessonLate(S: S, st: Stage, L: Live) {
  const { P } = S
  const y = P.y - HY - baseOf(st)
  const q = lessonAt(st, L, P.x, y)
  if (!q) return
  const t = TASKS[q.id]!
  if (q.when) {
    if (all(L, q.when)) learned(S, L, q)
    return
  }
  // A machine is mastered by whoever stands where it leads.
  if (!t.see && !t.now) {
    if (P.sup !== null && y > q.zone.y1 - 0.7) learned(S, L, q)
    return
  }
  const many = t.n ?? 1
  // The count so far lives in the unused half of the channel.
  let n = L.u[q.ch]!
  if (t.see) n += S.ev.filter((e) => t.see!(e, S)).length
  else if (t.now?.(S, y, L)) n++
  if (n >= many) return learned(S, L, q)
  L.u[q.ch] = n
}

/** The school keeps its pupils whole, lends what an exercise needs and calls its partners. */
export function lessonTick(S: S, st: Stage, L: Live) {
  const { R, P } = S
  const by = baseOf(st)
  if (L.t % 90 === 0 && R.hp < S.st.maxHp) R.hp++
  const q = lessonAt(st, L, P.x, P.y - HY - by)
  if (q) TASKS[q.id]!.lend?.(S)
  st.partners?.forEach((w, i) => {
    const id = `pupil${i}`
    const f = R.foes.find((e) => e.id === id)
    if (f) {
      if (w.k === 'weak') Object.assign(f, { mode: 'stagger', t: 420, hp: Math.max(1, Math.min(f.hp, f.max * 0.15)) })
      // A wall behind them would end a fight on its own.
      if (w.k === 'post' || w.k === 'blade' || w.k === 'air') f.calm = 60
      return
    }
    if (!all(L, w.when) || Math.abs(P.y - by - w.y) > 12) return
    const born = st.lessons?.length ? L.t % 90 === 0 : true
    // Whoever was beaten in earnest stays down.
    if (w.k === 'rival' && L.came & (1 << i)) return
    if (!born && L.came & (1 << i)) return
    L.came |= 1 << i
    const seq = w.k === 'blade' ? 61 : w.k === 'air' ? 62 : w.k === 'post' ? 60 : 0
    const n = spawnFoe(S, {
      kind: w.k === 'air' ? 'wisp' : 'duelist', x: w.x, sy: by + w.y, ord: R.ord, tag: w.k === 'rival' || w.k === 'weak' ? 'road' : 'dummy', seq,
      summon: w.k !== 'weak', ...(w.k === 'air' ? { lift: 4 } : {}),
    }) // prettier-ignore
    n.id = id
    if (n.tag === 'dummy') n.max = n.hp = 9999
    if (w.k === 'weak') Object.assign(n, { hp: n.max * 0.15, mode: 'stagger', t: 420 })
    n.x0 = Math.max(-st.half, w.x - 7)
    n.x1 = Math.min(st.half, w.x + 7)
  })
}
/** Nobody dies at school: a blow that would be the last one leads back to the lantern. */
export function spared(S: S, L: Live | undefined, n: number): number {
  if (n < S.R.hp || !L) return n
  S.R.hp = S.st.maxHp
  L.back = true
  return 0
}
export const pageOf = (id: string) => (id === 'map' || id === 'loadout' ? id : id === 'leisure' ? 'sit' : '')
