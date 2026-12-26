import { emit, type S } from '../../sim/kit.ts'
import { hitFoe } from '../../sim/combat.ts'
import { tell } from '../state.ts'
import type { Road } from './state.ts'
import type { WeaponId } from '../../content/schema.ts'

export const techniques: Record<WeaponId, string> = {
  scythe: 'Reaping hook · Toss a foe behind you',
  fangs: 'Red trail · Execute wounded foes',
  whip: 'Turn the chain · Reel in a foe and reflect shots',
  cleaver: 'Butcher’s stroke · Split a guard',
  greatsword: 'Iron vigil · Parry into a crushing counter',
  spear: 'Skewer · Pin and vault',
  bells: 'Peal · Stun the room',
  grimoire: 'Marginalia · Catch a shot, then cast it',
  gauntlets: 'Ascension · Launch and pursue',
  thread: 'Basting · Gather enemies',
  hourglass: 'Reprise · Return to your last foothold',
  razor: 'Razor fan · Cut in both directions',
  unwritten: 'Blank page · Erase shots for Soul',
  serpent: 'Viper · Poison three targets',
  devourer: 'Feed · Heal on execution',
  midas: 'Toll · Shatter shields for Soul',
  leviathan: 'Undertow · Drag and drown',
  prophet: 'Foretell · Extend your guard',
  labyrinth: 'Dead end · Stop enemy movement',
  double: 'Twinned · Echo a cut',
  zero: 'Stillness · Arrest an attack',
  paradox: 'Contrary · Attack behind you',
  letter: 'Dispatch · Seek a distant enemy',
  scarf: 'Red silk · Restore flight',
}
export function technique(S: S, r: Road) {
  const { P, R, st } = S,
    w = R.weapon,
    d = P.face,
    power = Math.ceil(24 * st.dmg)
  const nearby = R.foes
    .filter(
      (f) =>
        f.ord === R.ord &&
        f.hp > 0 &&
        Math.hypot(f.x - P.x, f.y - P.y) < (w === 'letter' ? 17 : 8) &&
        f.tag !== 'titan',
    )
    .sort((a, b) => Math.abs(a.x - P.x) - Math.abs(b.x - P.x))
  const first = nearby.find((f) => (f.x - P.x) * d >= -0.5) ?? nearby[0]
  const wave = (dir: number, m = 1) =>
    R.waves.push({ x: P.x, y: P.y - P.g * 0.9, dir, t: 0, dmg: Math.ceil(power * m), hits: [] })
  const leap = (v: number) => {
    P.vy = P.g * v
    P.sup = null
    P.grace = 0
    P.cut = false
  }
  const catchShots = () => {
    let n = 0
    R.shots = R.shots.filter((q) => {
      if (q.form !== 'ball' || q.wait || Math.hypot(q.x - P.x, q.y - P.y) > 6) return true
      ++n
      emit(S, 'break', 'shot', q.x, q.y)
      return false
    })
    return n
  }
  emit(S, 'parry', 'art', P.x, P.y)
  switch (w) {
    case 'hourglass': {
      const a = r.rewind
      if (a && a.ord === R.ord && R.act - a.at <= 420) {
        P.px = P.x = a.x
        P.py = P.y = a.y
        P.sup = null
        P.vx = P.vy = 0
        P.inv = Math.max(P.inv, 36)
        delete r.rewind
      } else tell(S, 'sin:Stand on solid stone to mark a return.')
      return
    }
    case 'greatsword':
    case 'prophet':
      P.parryT = w === 'greatsword' ? 45 : 70
      r.counter = R.act + P.parryT
      return
    case 'grimoire':
      if (r.captured) {
        wave(d, 2 + r.captured)
        delete r.captured
      } else {
        r.captured = Math.min(3, catchShots())
        tell(S, r.captured ? 'sin:Spell bound · Cast again to release' : 'sin:Catch an incoming projectile')
      }
      return
    case 'unwritten':
      R.soul = Math.min(100, R.soul + catchShots() * 12)
      return
    case 'razor':
      wave(-d)
      wave(d)
      return
    case 'paradox':
      wave(-d, 2)
      return
    case 'scarf':
      P.air = st.dashes
      P.dashCd = 0
      leap(10)
      return
    case 'whip':
      if (catchShots()) wave(d, 1.8)
      break
  }
  if (!first) {
    wave(d)
    return
  }
  const group = ['thread', 'bells', 'labyrinth', 'leviathan', 'fangs', 'serpent'].includes(w)
    ? nearby.slice(0, 3)
    : [first]
  for (const f of group) {
    const small = f.max <= 120 && f.kind !== 'sentinel'
    const away = f.x > P.x ? 1 : -1
    let damage = power
    const move = (x: number) => {
      f.x = Math.max(f.x0, Math.min(f.x1, x))
    }
    f.mode = 'stagger'
    f.t = 30
    f.vx = 0
    switch (w) {
      case 'scythe':
        if (small) {
          move(P.x - away * 1.7)
          f.vy = 10 * P.g
          f.lofted = true
          f.vx = -away * 7
        } else damage *= 2
        break
      case 'whip':
        if (small) {
          f.vx = -away * 15
          f.t = 48
        } else {
          P.vx = away * 14
          P.inv = Math.max(P.inv, 20)
        }
        break
      case 'cleaver':
      case 'midas':
        ;(r.shields ??= {})[f.id] = 3
        damage *= w === 'cleaver' ? 2 : 1
        if (w === 'midas') R.soul = Math.min(100, R.soul + 14)
        break
      case 'spear':
        f.vx = away * 17
        f.t = 96
        leap(14)
        P.vx = away * 9
        break
      case 'gauntlets':
        f.vy = P.g * 17
        f.lofted = true
        leap(14)
        break
      case 'bells':
      case 'labyrinth':
      case 'zero':
        f.t = w === 'zero' ? 175 : w === 'bells' ? 72 : 100
        break
      case 'thread':
      case 'leviathan':
        f.vx = -away * 14
        if (w === 'leviathan') f.vy = -P.g * 16
        break
      case 'fangs':
      case 'devourer':
        if (f.hp <= f.max * 0.32) {
          damage = f.hp
          if (w === 'devourer') R.hp = Math.min(st.maxHp, R.hp + 1)
          else P.inv = Math.max(P.inv, 26)
        }
        break
      case 'serpent':
      case 'double':
        for (const delay of w === 'double' ? [30] : [50, 100]) {
          const a = (r.echoes ??= [])
          if (a.length < 24)
            a.push({ who: f.id, at: R.act + delay, ord: R.ord, damage: w === 'double' ? power : Math.ceil(power / 3) })
        }
        break
      case 'letter':
        damage *= 2
        break
    }
    hitFoe(S, f, damage, { soul: 0, reso: false })
  }
}
