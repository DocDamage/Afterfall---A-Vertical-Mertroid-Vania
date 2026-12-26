import { settlers } from './letters.ts'
import type { S } from '../sim/kit.ts'
import { kit } from './kit.ts'
import { chapel } from './hooks.ts'
import { circleAt, circleOrd, inShaft, isShaft, on } from './state.ts'

const { Descent, Journey, Campaign, Abyss, Matter, Omens, Life } = kit
export const { scenes, relics } = Campaign
export const { planes, links } = Journey
export const RARE = Omens.rare
export const CIRCLE = ['Limbo', 'Lust', 'Gluttony', 'Greed', 'Wrath', 'Heresy', 'Violence', 'Fraud', 'Treachery'] as const // prettier-ignore

/** The kit names the keys of its own preview. Players see the controls that they really use. */
const KEY: Record<string, string> = { X: 'strike', E: 'interact', Space: 'jump', Q: 'near', F: 'far', V: 'flood' }
const done = new Map<string, string>()
export function bound(text: string): string {
  let t = done.get(text)
  if (t === undefined) {
    t = text
      .replace(/(^|[^\p{L}\p{N}’'])(X|E|Q|F|V|Space)(?=$|[^\p{L}\p{N}’'])/gu, (_, a: string, k: string) => `${a}{${KEY[k]!}}`)
      .replace(/\s*[·•]\s*/g, '  ·  ')
      .replace(/ {3,}/g, '  ')
      .trim() // prettier-ignore
    done.set(text, t)
  }
  return t
}

/** What every seal asks for. Its own words, because a circle repeats its question eight times. */
export const SEALS = [
  'Strike both suspended bells with {strike}',
  'Hold {interact} to swing. Let go beyond the bright mark',
  'Strike the tongue with {strike} while the teeth stand open',
  'Stand on the bright pan until the counterweight rises',
  'Jump over the red wave as it crosses you',
  'Strike the three stars from left to right with {strike}',
  'Strike the root with {strike} just before its spear erupts',
  '{interact} at the mirror, then strike the true reflection',
  'Run right across the ice and jump before it breaks',
] as const
/** Shorter help that also counts for shelves without a set piece. */
const PLACE: Record<string, string> = {
  mirror: '{interact}  Step through the mirror',
  return: 'This arch leads back to the shaft',
  fracture: '{strike}  Break through the floor',
  fang: 'A tooth rises here. Do not stand on it',
}

/** One line of help for the shelf under the courier. `quiet` keeps only what a seal or a set piece asks. */
export function hint(S: S, quiet = false): string {
  const g = S.R.af?.ab?.sin
  if (g && !quiet && S.geo.room.role === 'sanctuary' && S.P.x < -6) {
    if (g.road?.spine) return 'Sanctuary · Progress saved · {map} Travel'
    const j = Math.max(0, Math.min(2, Math.round((S.P.x + 11.65) / 2.62)))
    const m = S.G.af!.ab!.memory!
    if (!m.camps.includes(g.met)) return 'Pause · Gravity of Sin · Settle the pilgrims'
    const [name, label, reply] = settlers[j]!
    return name + ' · ' + (m.projects?.includes(g.met * 3 + j) ? reply : 'Pause · Gravity of Sin · ' + label)
  }
  const w = inShaft(S)
  if (!w)
    return chapel(S) && on(S) && !on(S)!.a.s.found.includes(on(S)!.a.door) ? 'Something shines at the far end' : ''
  const s = w.a.s
  if (s.crossing) return `${links[s.crossing.link] ?? ''}  ·  ${planes[s.crossing.to + 1] ?? ''}`
  if (s.ride) return SEALS[1]
  if (s.on === null || S.R.boss) return ''
  const r = Descent.rowAt(s.on)
  if (r.kind === 'trial')
    return s.on !== s.gate ? '' : s.back ? 'Strike the true reflection with {strike}' : SEALS[r.i]!
  const lane = Journey.lane(s)
  if (lane) {
    if (r.kind === 'return') return PLACE.return!
    if (lane === -1) return bound('X  Break the press   ·   E  Raise the cage   ·   F  Return')
    if (r.n % 3) return bound('X  Fight   ·   Q  Move closer')
    return bound(`${lane === 1 ? 'E  Visit the village' : 'E  Explore the temple'}   ·   Q  Move closer`)
  }
  if (r.vision >= 0) return bound(Abyss.hint(s, r))
  if (r.anchor) return bound(Journey.instructions[r.i]!)
  const d = Campaign.at(r.n)
  if (d.story !== undefined || d.puzzles !== undefined) return bound(Omens.hint(s, r))
  if (PLACE[r.kind]) return PLACE[r.kind]!
  if (quiet) return ''
  const tip = Omens.hint(s, r) || Matter.hint(s, r)
  if (tip) return bound(tip)
  if (s.sites[r.n]?.openRoute) return bound('Pressure wall broken   ·   E  Take the spillway')
  if (r.matter !== null) return bound(`${Journey.materials[r.matter]!}   ·   ${Journey.actions[r.matter]!}`)
  const slot = (r.n - Descent.starts[r.i]!) % 50
  if (slot === 2) return bound('V  Divert jets to the wheel   ·   E  Valve   ·   X  Fracture')
  if (slot === 13) return bound('E  Release acid   ·   X  Stop the contraction')
  if (slot === 37) return bound('E  Pour lava and form a stone bridge')
  if (slot === 23) return bound('X  Cut the stretching slime')
  const help = Life.hint(s)
  return bound(slot === 3 || slot === 9 || slot === 16 ? `${help}   ·   V  Flood` : help)
}

/** Name of the present stretch: the set piece while it is near, else the region, and the plane when it is another one. */
export function region(S: S): string {
  const w = inShaft(S)
  if (!w) return ''
  const s = w.a.s
  const n = Math.max(0, Math.min(5999, Math.floor(s.y / 5)))
  const lane = Journey.lane(s)
  const e = Journey.epic(n)
  const name = Math.abs(e.offset) <= 10 ? e.title : Descent.rowAt(n).region.name
  return lane ? `${name} · ${planes[lane + 1]!}` : name
}
export const circleHere = (S: S) => (isShaft(S.R.ord) ? circleOrd(S.R.ord) : -1)

export const ASKS: Record<string, string> = {
  'ab.out': 'Leave the chapel', 'ab.relic': 'Take what was left here', 'ab.halls': 'Enter the old halls', 'ab.door': 'Enter the hidden chapel',
  'ab.back': 'Go back to the shaft', 'ab.road.door': 'Open the hidden door', 'ab.road.leave': 'Leave this room', 'ab.road.quest': 'Look closer',
  'ab.road.talk': 'Speak', 'ab.road.read': 'Read',
} // prettier-ignore
/** Short answers. An empty text says nothing. */
export const HEARD: Record<string, string> = {
  break: 'The floor gives way',
  answer: '',
  lock: 'The glyphs answer. Your armor is whole again',
  armor: 'A plate of armor',
  plate: 'A plate breaks instead of you',
}
export const sceneName = (id: number) => scenes[id]?.title ?? ''
export const sceneCircle = (id: number) => Math.floor(id / 6)
export const depthOfScene = (id: number) => 5 * (Campaign.anchors.find((a) => a.id === id)?.start ?? 0)
export const relicName = (j: number) => relics[j]?.[1] ?? ''
export const relicLine = (j: number) => relics[j]?.[2] ?? ''
export const relicDepth = (j: number) => relics[j]?.[0] ?? 0
export const relicCircle = (j: number) => circleAt(Math.min(5999, Math.floor(relicDepth(j) / 5)))

export const LESSONS: { id: string; title: string; text: string }[] = [
  {id:'look',title:'Look below',text:'Stand still and hold {down} to look below. The gold line marks your landing.'},
  {id:'falling',title:'Impact',text:'Hold {down} as you fall. Nine metres sends out a shockwave. Eighteen can break the shelf.'},
  {id:'flock',title:'Freefall',text:'Hold {down} and tap {flood} on a quiet shelf to dive. Release {down} and hold {jump} to glide.'},
  {id:'vows',title:'Cursed blessings',text:'Pause on a quiet shelf to choose a blessing in Gravity of Sin.'},
  { id: 'shaft', title: 'The shaft', text: 'Thirty kilometres in one fall. Every circle has its seals and a guardian. A broken seal is kept, so the next descent can begin below it.' },
  { id: 'seal', title: 'Seals', text: 'A closed seal holds until you do what its circle asks. Its marks show where and when.' },
  { id: 'planes', title: 'Planes', text: 'Some ledges lead to other planes. {far} goes deeper into the picture, {near} comes closer again.' },
  { id: 'pools', title: 'Pools', text: '{interact} works the valve on this ledge, {flood} floods it from above. Blood is slippery, slime throws you up and mud holds you.' },
  { id: 'halls', title: 'The old halls', text: 'The first chapel of a circle leads to its old rooms with their bell, cache and broker. The vault below them leads back.' },
  { id: 'relics', title: 'The angel', text: 'Seven things of one angel lie in the shaft. {interact} remembers them. Whether you do matters at the last.' },
] // prettier-ignore
