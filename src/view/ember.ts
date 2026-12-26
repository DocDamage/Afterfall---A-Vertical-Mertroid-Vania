import sheet from '../content/ember.json' with { type: 'json' }
import type { S } from '../sim/kit.ts'
import { COURIER_HEIGHT_M, COURIER_SCALE, type Pose } from './anim.ts'
import type { Batch, Look, Tex } from './batch.ts'
import { extended } from './whip.ts'
import { recoil } from './hero.ts'
import { inkEdges } from './stamp.ts'
export const EMBER = 'road/ember.webp'
const frames = sheet as Record<string, number[][]>
const travel: Record<string, string> = {
  scythe: 'scythe',
  fangs: 'daggers',
  whip: 'whip',
  greatsword: 'greatsword',
  cleaver: 'greatsword',
  spear: 'halberd',
  bells: 'chakram',
  grimoire: 'fans',
  gauntlets: 'unarmed',
  thread: 'dual',
  hourglass: 'fans',
  razor: 'daggers',
  serpent: 'whip',
  devourer: 'halberd',
  midas: 'flintlock',
  leviathan: 'greatsword',
  prophet: 'fans',
  labyrinth: 'chakram',
  double: 'dual',
  zero: 'unarmed',
  paradox: 'scythe',
  letter: 'fans',
  scarf: 'whip',
}
const acts: Record<string, string> = {
  hurt: 'hurt',
  death: 'death',
  parry: 'parry',
  mantle: 'ledge_climb',
  hang: 'ledge_hang',
  wallClimb: 'wall_climb',
  swing: 'chaos_swing',
  hook: 'chaos_hook_pull',
  roll: 'travel_free_roll',
  slide: 'def_knee_slide_duck',
  dash: 'air_dash',
  returnStep: 'def_backhop_guard',
  airTurn: 'turn',
  kick: 'pk_wall_kick_back',
  wallSlide: 'chaos_wall_slide',
  dive: 'fast_fall',
  rebound: 'double_jump',
  land: 'land',
  fall: 'fall',
  ring: 'cast',
  updraft: 'air_up',
  glideOpen: 'air_up',
  glide: 'air_up',
}
// Measurements on the untrimmed source pages. Rest height is boot sole to
// crown, excluding horns, weapons and effects. Use one scale per loop so
// breathing, leaning and the flight phase of each stride are preserved.
const fit: Record<string, [height: number, centre: number, runCentre: number]> = {
  scythe: [83, -13, -9],
  whip: [71, -8, -10],
  daggers: [74, -11, -10],
  greatsword: [76, -19, -16],
  chakram: [74, -17, -25],
  dual: [74, -27, -25],
  fans: [80, -24, -21],
  flintlock: [72, -24, -20],
  halberd: [71, -20, -22],
  unarmed: [74, 3, -2],
}
// Four inches measured boot to crown, before the shared camera enlargement.
// Scale every pose and the whip wrist together, keeping the foot pivot fixed.
const stature = 1 - (4 * 0.0254) / COURIER_HEIGHT_M
export function emberFit(id: string) {
  const fit = pageFit(id)
  return { ...fit, scale: fit.scale * stature }
}

function pageFit(id: string) {
  const [, family, action] = /^travel_([^_]+)_(combat_ready_idle|run|walk)$/.exec(id) ?? []
  const row = fit[family ?? '']
  if (row) {
    if (action === 'combat_ready_idle') return { scale: 1.66 / row[0], centre: row[1], lift: 1 }
    const run = action === 'run'
    const height = family === 'greatsword' ? 70 : family === 'unarmed' ? 77 : 75
    return { scale: (run ? 1.55 : 1.63) / height, centre: run ? row[2] : row[1], lift: 1 }
  }
  if (id === 'idle') return { scale: 1.66 / 85, centre: 0, lift: -1 }
  if (id === 'run' || id === 'walk') return { scale: 1.55 / 82, centre: -32, lift: 2 }
  const tall = id === 'crouch_in' || id === 'jump' || id === 'fall' || id === 'hurt' || id === 'land'
  return { scale: 1.66 / (tall ? 85 : 79), centre: 0, lift: 0 }
}
const blows = Object.keys(frames).filter((id) => id.startsWith('weapon_'))
export function emberPose(S: S, pose: Pose): [string, number] {
  const { P, R, C } = S,
    key = travel[R.weapon],
    a = P.atk
  let name = acts[pose.clip] ?? 'idle',
    k = pose.k
  if (pose.clip === 'death') name = 'death'
  else if (P.stun) name = P.sup ? 'hurt' : 'air_hurt'
  else if (P.hook?.whip) {
    name = 'ledge_hang'
    k = 0
  } else if (P.sup2) name = 'sup_moonfall_slash'
  else if (a) {
    const m = C.moves[a.key]!
    const group = blows.filter((id) => id.startsWith('weapon_' + key + '_'))
    const hit = a.key.endsWith('.open') ? 0 : a.chained ? 1 : 2
    name = group[hit] ?? ['slash_2', 'slash_3', 'heavy_slash'][hit]!
    if (R.weapon === 'scythe')
      name = ['weapon_scythe_reverse_crescent', 'weapon_scythe_low_harvest', 'weapon_scythe_pole_drop_cleave'][hit]!
    if (R.weapon === 'cleaver') name = 'wpn_greataxe_cleave'
    if (R.weapon === 'spear') name = 'wpn_spear_thrust'
    if (a.ay > 0) name = 'air_up'
    if (a.ay < 0) name = 'down_strike'
    if (P.small) name = 'low_slash'
    const t = a.t - m.windup
    if (a.lash) {
      // While live, the painted chain is attached separately at the wrist.
      if (extended(S, a)) {
        const low = !a.lash.links && (a.ay * P.g < 0 || m.id === 'sweep')
        return low ? ['wpn_whip_sweep', 3.5 / 6] : ['wpn_whip_crack', (t < 0 ? 1.5 : 2.5) / 6]
      }
      name = 'weapon_whip_straight_snap'
    }
    k =
      t < 0
        ? (0.41 * a.t) / Math.max(1, m.windup)
        : t < m.active
          ? 0.41 + (0.23 * t) / m.active
          : 0.64 + (0.36 * (t - m.active)) / Math.max(1, m.recovery)
  } else if (P.small) {
    name = R.af?.ab?.sin?.road?.rest ? 'rpg_spin_chair_lean' : 'crouch_in'
    k = 1
  } else if (P.dash?.dy) name = P.dash.dy > 0 ? 'mv_air_dash_up_right' : 'mv_air_dash_down_right'
  else if (P.slide?.roll) name = 'travel_free_roll'
  else if (pose.clip === 'roll') name = 'double_jump'
  else if (['idle', 'run', 'apex', 'rise'].includes(pose.clip)) {
    const action =
      pose.clip === 'idle' ? 'combat_ready_idle' : pose.clip === 'run' ? (Math.abs(P.vx) < 4 ? 'walk' : 'run') : 'jump'
    name = 'travel_' + key + '_' + action
    if (action === 'jump') k = pose.clip === 'rise' ? 0.25 : 0.5
    if (!frames[name]) name = action === 'combat_ready_idle' ? 'idle' : action
  }
  if (!frames[name]) name = 'idle'
  return [name, k ?? -1]
}
export function ember(
  b: Batch,
  tex: Tex | null,
  S: S,
  pose: Pose,
  x: number,
  feet: number,
  face: number,
  g: number,
  o: Look,
  calm: boolean,
  main = false,
) {
  if (!tex) return
  const [id, k] = emberPose(S, pose)
  const clip = frames[id]!
  let i = Math.floor(Math.min(0.9999, k) * clip.length)
  if (k < 0) {
    let ms = (((pose.t ?? S.R.act) * 1000) / 120) % clip.reduce((a, f) => a + f[6]!, 0)
    i = 0
    while (i < clip.length - 1 && ms >= clip[i]![6]!) {
      ms -= clip[i]![6]!
      i++
    }
  }
  const [u, v, full, h, dx, dy] = clip[i]! as [number, number, number, number, number, number, number]
  const { scale, centre, lift } = emberFit(id)
  // The original whip snap moves across a large canvas during wind-up.
  const anchor = id === 'weapon_whip_straight_snap' ? [-9, -32, -46, -35, -2, -5, -11, -19][i]! : centre
  const kick = recoil(S, calm) * 0.18
  const wrist =
    id === 'wpn_whip_crack' ? (i === 1 ? [61, 53] : [58, 59]) : id === 'wpn_whip_sweep' ? [40, 35] : undefined
  const w = wrist?.[0] ?? full
  const left = dx - full / 2 - anchor
  const cx = x + face * ((left + w / 2) * scale - kick)
  const cy = feet + g * (dy + lift) * scale
  if (main && !calm) inkEdges(b, tex, S.R.act, u, v, w, h, cx, cy, scale, face, g, o.a ?? 1)
  b.quad(tex, u, v, w, h, cx, cy, w * scale, h * scale, { ...o, flipX: face < 0, flipY: g < 0 })
  if (wrist || (S.P.hook?.whip && id === 'ledge_hang')) {
    const hand = wrist ? left + w : 11
    return {
      x: S.P.x + face * (hand * scale - kick) * COURIER_SCALE,
      y: S.P.y + g * ((wrist?.[1] ?? 79) * scale * COURIER_SCALE - 0.8),
    }
  }
}
