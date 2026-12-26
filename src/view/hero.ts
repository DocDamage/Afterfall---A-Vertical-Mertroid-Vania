/**
 * The painted courier. Every pose of every action is chosen here, from full-size drawings that were all fitted to the
 * same head. Base weapons, the weapons of the expansion and the relics share one set of rules.
 */
import { extended, handFrame, hanging } from './whip.ts'
import { HY, type S } from '../sim/kit.ts'
import type { Run } from '../sim/types.ts'
import { FAMILY } from '../unbound/state.ts'
import { slotOfKey } from '../unbound/tech.ts'
import type { Pose } from './anim.ts'
import { sprite, type Ask, type Atlases, type Pack } from './atlas.ts'
import type { Batch, Look } from './batch.ts'

const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
export const ALL = Array.from({ length: 12 }, (_, i) => String(i))

/** One drawing with the way it is held. Hanging figures turn around the middle of the body, the others stand. */
export interface Figure { set: string; frame: string; hang: boolean; rot: number; dx: number; dy: number; face: number; size?: number; grip?: boolean } // prettier-ignore

/** Names for the twelve drawings of a weapon page. The older and the relic pages are ordered differently. */
export type P = 'stance' | 'wind' | 'cut' | 'low' | 'crouch' | 'rise' | 'over' | 'slam' | 'air' | 'plunge' | 'glow' | 'blast' | 'rest' // prettier-ignore
const OLD: Record<P, number> = { stance: 0, wind: 1, cut: 2, low: 3, crouch: 4, rise: 5, over: 6, slam: 7, air: 8, plunge: 9, glow: 10, blast: 11, rest: 0 } // prettier-ignore
const NEW: Record<P, number> = { stance: 0, wind: 1, cut: 2, low: 3, crouch: 3, rise: 5, over: 9, slam: 7, air: 4, plunge: 6, glow: 8, blast: 10, rest: 11 } // prettier-ignore
/** Poses that hang in the air by the middle of the body. */
const HANGS = new Set<P>(['air', 'plunge'])

/** Wind-up, active time and recovery of a blow, each with its own order of drawings and its own body work. */
interface Script { w: P[]; a: P[]; r: P[]; /** Turn of the body over the whole swing, in degrees. */ roll?: number; /** Lunge in metres. */ step?: number; /** Faces backwards for the middle of the active time. */ spin?: true; hop?: number } // prettier-ignore
const s = (w: P[], a: P[], r: P[], o: Omit<Script, 'w' | 'a' | 'r'> = {}): Script => ({ w, a, r, ...o })
/** The twenty-five techniques in the order of their slots. */
const SCRIPT: readonly Script[] = [
  s(['stance', 'wind'], ['cut'], ['cut', 'low', 'stance'], { step: 0.18 }),
  s(['low'], ['rise', 'cut'], ['cut', 'stance'], { step: 0.1 }),
  s(['wind', 'crouch'], ['low', 'cut', 'low'], ['low', 'stance'], { spin: true }),
  s(['wind', 'low'], ['cut', 'rise'], ['rise', 'stance'], { step: 0.35, spin: true }),
  s(['over', 'glow'], ['blast'], ['low', 'crouch', 'stance'], { step: 0.3 }),
  s(['over'], ['slam'], ['slam', 'low', 'stance'], { step: 0.12 }),
  s(['wind', 'over'], ['slam', 'blast'], ['slam', 'crouch'], { hop: 0.28 }),
  s(['glow', 'over'], ['slam', 'blast', 'slam'], ['slam', 'crouch', 'stance'], { hop: 0.5 }),
  s(['stance', 'glow'], ['cut', 'blast'], ['low', 'stance'], { step: 0.42 }),
  s(['glow'], ['cut', 'low'], ['low', 'stance'], { step: 0.3 }),
  s(['glow', 'over'], ['slam', 'low'], ['low', 'stance'], { step: 0.4 }),
  s(['glow', 'over'], ['blast'], ['blast', 'crouch', 'stance'], { step: 0.5, hop: 0.2 }),
  s(['crouch', 'low'], ['rise', 'over'], ['over', 'air'], { hop: 0.2 }),
  s(['air'], ['plunge'], ['plunge']),
  s(['air'], ['air', 'cut'], ['air'], { roll: 14 }),
  s(['low'], ['cut', 'low'], ['low', 'crouch', 'stance'], { step: 0.5 }),
  s(['crouch'], ['low', 'crouch'], ['crouch', 'stance'], { step: 0.35 }),
  s(['stance'], ['cut', 'rise'], ['rise', 'stance'], { step: 0.6 }),
  s(['crouch'], ['rise', 'blast'], ['low', 'stance'], { step: 0.5 }),
  s(['over'], ['cut', 'slam'], ['low', 'stance'], { step: 0.25 }),
  s(['air'], ['air', 'cut'], ['air'], { roll: -20 }),
  s(['glow', 'over'], ['slam', 'blast'], ['crouch', 'stance'], { step: 0.4 }),
  s(['wind', 'over'], ['cut', 'slam'], ['slam', 'low'], { step: 0.2 }),
  s(['over', 'air'], ['plunge'], ['plunge', 'slam']),
  s(['glow'], ['blast'], ['low', 'stance'], { hop: 0.12 }),
]
const SUPER = s(['stance', 'glow', 'over'], ['blast', 'cut', 'rise', 'slam', 'blast'], ['low', 'crouch', 'stance'], { step: 0.35 }) // prettier-ignore
/** Moves of the first four weapons that have no slot of their own. */
const CLASSIC: Record<string, Script> = {
  side: SCRIPT[0]!, up: SCRIPT[12]!, down: SCRIPT[13]!,
  end: s(['over', 'wind'], ['cut', 'slam'], ['low', 'stance'], { step: 0.35 }),
  turn: s(['low'], ['cut', 'rise'], ['low', 'stance'], { step: 0.25, spin: true }),
  drop: s(['over'], ['plunge', 'slam'], ['slam', 'crouch', 'stance']),
  wall: s(['wind'], ['rise', 'cut'], ['air']),
} // prettier-ignore
/** Actions that every weapon shares. */
const SPECIAL: Record<string, P[]> = {
  guard: ['stance', 'wind', 'stance'], riposte: ['wind', 'cut', 'rise', 'stance'], execute: ['glow', 'over', 'slam', 'blast', 'low', 'stance'], hookPull: ['wind', 'low', 'stance'],
  transform: ['crouch', 'glow', 'over', 'glow', 'stance'], swapIn: ['crouch', 'stance'], swapOut: ['stance', 'rest'],
  // Techniques of the eight hidden guardians.
  bronzeDrop: ['over', 'plunge', 'slam', 'slam', 'crouch'], marginGuard: ['stance', 'wind', 'glow', 'glow', 'stance'], borrowedReach: ['wind', 'cut', 'cut', 'low'],
  huskDouble: ['crouch', 'rise', 'air', 'low'], inkEcho: ['stance', 'glow', 'blast', 'blast', 'low'], mirrorReply: ['wind', 'rise', 'cut', 'cut', 'low'],
} // prettier-ignore

/** Movement and rest without a weapon in the hand. */
type Sheet = 'move' | 'air' | 'wall' | 'quiet'
interface Walk { set: Sheet; at: number[]; /** Drawings per second of a loop. Everything else follows the progress of the action. */ fps?: number; hang?: true; /** Whole turns of the body. */ turns?: number; dy?: number } // prettier-ignore
const WALK: Record<string, Walk> = {
  idle: { set: 'move', at: [0, 0, 0, 0, 0, 1, 1, 0], fps: 1.6 },
  run: { set: 'move', at: [4, 5, 6, 7, 8, 9, 10, 11], fps: 14 },
  rise: { set: 'air', at: [2], hang: true },
  apex: { set: 'air', at: [3, 3, 4], hang: true },
  fall: { set: 'air', at: [5], hang: true },
  dive: { set: 'air', at: [4, 5], hang: true },
  glide: { set: 'air', at: [3, 3, 4, 4], fps: 1.5, hang: true },
  glideOpen: { set: 'air', at: [2, 3], hang: true },
  updraft: { set: 'air', at: [2, 3], fps: 3, hang: true },
  rebound: { set: 'air', at: [1, 2], hang: true },
  airTurn: { set: 'air', at: [2, 7, 7, 7, 3], hang: true, turns: 1 },
  land: { set: 'air', at: [6, 0, 0] },
  roll: { set: 'air', at: [6, 7, 7, 7, 7, 7, 6], hang: true, turns: 1, dy: -0.32 },
  slide: { set: 'air', at: [10] },
  dash: { set: 'air', at: [8, 9, 9, 9, 8], hang: true, dy: -0.1 },
  kick: { set: 'wall', at: [4, 8, 8], hang: true },
  wallSlide: { set: 'wall', at: [7] },
  wallClimb: { set: 'wall', at: [5, 6], fps: 6 },
  hang: { set: 'wall', at: [1] },
  mantle: { set: 'wall', at: [1, 2, 2, 3, 3] },
  hook: { set: 'wall', at: [8, 10, 10, 10], hang: true },
  swing: { set: 'wall', at: [10], hang: true },
  hurt: { set: 'quiet', at: [8, 9, 9, 8] },
  death: { set: 'quiet', at: [8, 9, 9, 10, 10, 11, 11, 11] },
  ring: { set: 'quiet', at: [2, 3, 3, 3, 2] },
  dodge: { set: 'air', at: [8, 7, 7, 7, 10], hang: true, turns: 1, dy: -0.2 },
  returnStep: { set: 'air', at: [10, 7, 7, 6], hang: true, dy: -0.2 },
  momentOfRest: { set: 'quiet', at: [4, 5, 5, 5, 5, 4] },
} // prettier-ignore
export const poses = Object.keys(WALK)

/** Page of a weapon and the order of its drawings. */
const book = (w: string) => {
  const i = FAMILY.indexOf(w as never)
  return i < 0 ? null : { set: i < 12 ? `old${i}` : `w${i - 12}`, map: i < 12 ? OLD : NEW }
}
/** Sets that the courier needs in every kind of run. */
export function heroSets(R: Run, scale: number): Ask[] {
  const sets = ['hero_move', 'hero_air', 'hero_wall', 'hero_quiet']
  for (const w of [R.weapon as string, (R.af?.s.reserve ?? '') as string]) {
    const b = book(w)
    if (b && !sets.includes(b.set)) sets.push(b.set)
  }
  return sets.map((id) => ({ key: `ub.${id}`, rig: `ub:${id}`, clips: ALL, scale }))
}

/** One named drawing of the present weapon. */
export function held(S: S, p: P, o: Partial<Figure> = {}): Figure | null {
  const b = book(S.R.weapon as string)
  if (!b) return null
  return { set: b.set, frame: String(b.map[p]), hang: HANGS.has(p) && S.P.sup === null, rot: 0, dx: 0, dy: 0, face: S.P.atk?.face ?? S.P.face, ...o }
} // prettier-ignore
const pick = <T>(l: readonly T[], u: number): T => l[Math.min(l.length - 1, Math.floor(clamp(u, 0, 0.999) * l.length))]!

/** Normalised travel of the weapon back towards the shoulder, measured in active ticks.
 * The contact pose holds through hit stop, then springs back and settles into the follow-through. */
export function recoil(S: S, calm: boolean) {
  const a = S.P.atk
  if (!a?.impact || calm) return 0
  const age = a.t - a.impact.at - 1
  const peak = a.impact.guard ? 4 : 5
  const span = a.impact.guard ? 17 : 13
  if (age <= 0 || age >= span) return 0
  const k = age <= peak ? Math.sin(((age / peak) * Math.PI) / 2) : (span - age) / (span - peak)
  return a.impact.weight * k * k
}

function blow(S: S, calm: boolean): Figure | null {
  const { P: p } = S
  const { atk } = p
  const m = atk && S.C.moves[atk.key]
  if (!atk || !m) return null
  if (atk.lash) {
    const t = atk.t - m.windup
    if (extended(S,atk)) {
      const y = atk.lash.links ? 0 : atk.ay*p.g
      const low = !atk.lash.links && m.id==='sweep'
      const pose = low?'slam':y>0?'rise': y<0?'plunge':'cut'
      return held(S,pose,{grip:true,hang:false})
    }
    if(t<0) return held(S,t < -6 ? 'wind' : 'over',{rot:calm?0:0.12*(t+6)/4})
    const back=(t-m.active-12)/Math.max(1,m.recovery-12)
    return held(S,back<0.52 ? 'low' : 'stance',{rot:calm?0:-0.09*(1-back)})
  }
  const verb = atk.key.split('.')[1] ?? ''
  const slot = slotOfKey(atk.key)
  const q = verb === 'super' ? SUPER : (CLASSIC[verb] ?? SCRIPT[slot] ?? SCRIPT[0]!)
  const { t } = atk
  const u = t < m.windup ? -1 : (t - m.windup) / Math.max(1, m.active)
  const after = (t - m.windup - m.active) / Math.max(1, m.recovery)
  const name = u < 0 ? pick(q.w, t / m.windup) : u < 1 ? pick(q.a, u) : pick(q.r, after)
  // The body leans into the blow: it gathers, moves with the active time and comes back.
  const kick = recoil(S, calm)
  const swing = u < 0 ? -0.35 * (t / m.windup) : u < 1 ? lerp(atk.impact ? 0.95 : -0.35, 1, u) : Math.max(0, 1 - after)
  const lean = calm ? 0.35 : 1
  const full = m.windup + m.active + m.recovery
  return held(S, name, {
    rot: (-(q.roll ?? 5) * swing * lean * Math.PI) / 180 + kick * (atk.ay ? 0.11 : 0.28),
    dx: (q.step ?? 0) * swing * lean - (atk.ay ? 0 : kick * 0.23),
    dy: (p.sup !== null && q.hop ? q.hop * Math.sin(Math.min(1, t / (full * 0.55)) * Math.PI) : 0) - kick * atk.ay * p.g * 0.16,
    face: q.spin && u > 0.3 && u < 0.7 ? -atk.face : atk.face,
  })
} // prettier-ignore
/** Supers of the first four weapons, which keep their own clock. */
function great(S: S, k: number): Figure | null {
  const { sup2 } = S.P
  if (!sup2) return null
  if (sup2.w === 'cleaver') return held(S, k < 0.12 ? 'crouch' : k < 0.3 ? 'over' : k < 0.5 ? 'plunge' : pick(['slam', 'blast', 'slam', 'crouch', 'stance'], (k - 0.5) * 2)) // prettier-ignore
  return held(S, pick(sup2.w === 'fangs' ? ['crouch', 'glow', 'cut', 'rise', 'cut', 'blast', 'low', 'stance'] : ['crouch', 'glow', 'over', 'blast', 'blast', 'slam', 'low', 'stance'], k)) // prettier-ignore
}
/** True while somebody is close enough to keep the weapon out. */
const near = ({ R, P: p }: S) =>
  !!R.boss || R.foes.some((f) => f.ord === R.ord && f.hp > 0 && Math.abs(f.y - p.y) < 5 && Math.abs(f.x - p.x) < 9)

/** Drawing for the present action. */
export function figure(S: S, pose: Pose, special: string, k: number, calm: boolean): Figure | null {
  const { P: p, R } = S
  const face = p.atk?.face ?? p.face
  const alive = R.over !== 'dead' && p.stun <= 0
  if (alive && p.hook?.whip) return held(S, 'rise', hanging(p).pose)
  if (alive && p.sup2) return great(S, pose.k ?? 0)
  if (alive && special && SPECIAL[special]) return held(S, pick(SPECIAL[special], k))
  if (alive && p.atk && !special) return blow(S, calm)
  if (alive && !special && p.small && !p.slide && p.sup !== null) return held(S, 'crouch')
  if (alive && !special && ((pose.clip === 'idle' && near(S)) || pose.clip === 'parry')) {
    const breath = calm ? 1 : 1 + 0.006 * Math.sin(R.act / 26)
    return held(S, pose.clip === 'parry' && (pose.k ?? 0) < 0.6 ? 'wind' : 'stance', { size: breath })
  }
  const clip = special && WALK[special] ? special : pose.clip
  const w = WALK[clip] ?? WALK[clip.includes('.') ? 'idle' : 'rise']!
  const u = special === clip ? k : (pose.k ?? 0)
  const n = w.fps ? w.at[Math.floor(((pose.t ?? R.act) * w.fps) / 120) % w.at.length]! : pick(w.at, u)
  // Turning figures rotate only while the tucked drawing is shown.
  const turn = w.turns ? clamp((u - 0.15) / 0.7, 0, 1) * w.turns * Math.PI * 2 : 0
  const breath = clip === 'idle' && !calm ? 1 + 0.006 * Math.sin((pose.t ?? 0) / 26) : 1
  return { set: `hero_${w.set}`, frame: String(n), hang: !!w.hang, rot: turn ? -turn : 0, dx: 0, dy: w.dy ?? 0, face, ...(breath === 1 ? {} : { size: breath }) } // prettier-ignore
}

/** Draws one figure. Returns the world position of its fastening points, or null while the page is still loading. */
export function put(b: Batch, packs: Atlases, f: Figure, x: number, feet: number, face: number, g: number, o: Look): ((name: string) => [number, number]) | null {
  const p: Pack | null = packs.get(`ub.${f.set}`)
  if (!p?.clips[f.frame]) return null
  const X = x + f.dx * face
  const Y = feet + g * (f.hang ? HY + 0.12 + f.dy : f.dy)
  const size = f.size ?? 1
  const rot = f.rot * face * g
  const d = sprite(b, p, f.frame, { k: 0 }, X, Y, size, face, g, { ...o, rot }, f.hang ? 'body' : '', f.grip ? handFrame(p, f.frame) : undefined)
  if (!d) return null
  const at = d.sockets.body && f.hang ? d.sockets.body : d.pivot
  const wide = size * (d.size ?? 1)
  return (name) => {
    const { head, body } = d.sockets
    // Neck and hips lie on the line from the head to the middle of the coat.
    const q = !head || !body ? at : name === 'head' ? head : [lerp(head[0], body[0], name === 'scarf' ? 0.28 : 1.25), lerp(head[1], body[1], name === 'scarf' ? 0.28 : 1.25)] // prettier-ignore
    const dx = (q[0]! - at[0]) * wide * face
    const dy = -(q[1]! - at[1]) * wide * g
    const [c, n] = [Math.cos(rot), Math.sin(rot)]
    return [X + dx * c - dy * n, Y + dx * n + dy * c]
  }
} // prettier-ignore
