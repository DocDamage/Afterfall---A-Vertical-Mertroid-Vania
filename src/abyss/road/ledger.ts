import { technique, techniques } from './techniques.ts'
import { BIT } from '../../input/frame.ts'
import { hitFoe } from '../../sim/combat.ts'
import { HY, type S } from '../../sim/kit.ts'
import type { Foe } from '../../sim/types.ts'
import type { Stats } from '../../sim/stats.ts'
import { SPECIES } from '../../unbound/species.ts'
import { familyOf } from '../../unbound/state.ts'
import { tell } from '../state.ts'
import { roadOf, type Atlas } from './state.ts'

export const elements = ['Fire', 'Ice', 'Lightning', 'Holy', 'Dark', 'Poison']
export const slots = ['Armament', 'Head', 'Body', 'Cape', 'Ring I', 'Ring II']
export const equipment: Record<string, [number, string, string]> = {
  widow: [0, 'Widow’s Promise', 'A second cut follows the first.'],
  bell: [0, 'Gravekeeper’s Bell', 'Twin shockwaves along the ground.'],
  fang: [0, 'Hollow Fang', 'Recover a heart on a clean hit.'],
  thorn: [0, 'Thorn Gospel', 'Thorns fork into nearby targets.'],
  star: [0, 'Mourning Star', 'A sweeping return blow hits behind you.'],
  glass: [0, 'Glass Testament', '+55% damage at full health.'],
  ash: [0, 'Ashen Covenant', 'At half health a shade repeats your strike twice.'],
  crown: [1, 'Crown of the Moth', '+1 heart'],
  mask: [1, 'Executioner’s Mask', '+8% damage'],
  shell: [2, 'Lacquered Bone', '+2 hearts'],
  veil: [2, 'Veil of Salt', 'Longer protection after damage'],
  silk: [3, 'Mourning Silk', 'Faster dodge recovery'],
  wind: [3, 'Wing of Brass', 'One more air dash'],
  luck: [4, 'Foxfire', 'Double the chance of rare finds'],
  magnet: [4, 'Lodestone', 'Pull distant shards to you'],
  parry: [4, 'Spiral Seal', 'Wider parry window'],
  tithe: [4, 'Mercy', '+30% Soul gain'],
  ...Object.fromEntries(
    elements.map((name, i) => ['r' + i, [4, name + ' signet', 'Infuse attacks with ' + name.toLowerCase()]]),
  ),
}
export const treasures = Object.keys(equipment).slice(0, 7)
equipment.seal = [4, 'Postmaster’s Seal', 'A clean hit recharges your air dash']
const common = Object.keys(equipment).slice(7, -1)
export const rarities: Record<string, [number, string, string]> = {
  threadhook: [0, 'Executioner’s Thread', 'Whip hits reel in small enemies or pull you toward giants.'],
  shadow: [0, 'Second Shadow', 'Your blow lands again after half a second.'],
  chime: [4, 'Bell of the Forgotten', 'A fallen foe strikes its nearest ally.'],
  lace: [2, 'Mourning Dress', 'Restless sentries leave their posts on the outer roads.'],
  hungry: [0, 'Hungry Blade', 'Kills add power until you are wounded.'],
  heart: [2, 'False Heart', 'Survive a fatal wound once per descent.'],
  portrait: [4, 'Unfinished Portrait', 'See the other road through sealed frames.'],
  quill: [4, 'Postmaster’s Quill', 'Open the far vault door before taking its relic.'],
  sheath: [0, 'Empty Scabbard', 'Gauntlet blows launch enemies and restore Soul.'],
  candle: [4, 'Last Candle', 'Reveal hidden wall openings on approach.'],
  timeglass: [4, 'Borrowed Time', 'Perfect parries refresh your technique.'],
  thorns: [1, 'Crown of Thorns', 'Wounds lash nearby enemies.'],
  fist: [0, 'Ghost Hand', 'Banish enemy shots on a clean hit.'],
  beads: [4, 'Pilgrim’s Rosary', 'Resting at the chairs also fills Soul.'],
  moth: [3, 'Waxwings', 'Vault from the air with Up and jump for 20 Soul.'],
  key: [4, 'Bellkeeper’s Key', 'Bypass locked skybridges.'],
  spur: [4, 'Returning Spurs', 'A finishing blow restores your jumps and dashes.'],
  chalice: [4, 'Scarlet Chalice', 'Trade 40 Soul for a heart on a kill.'],
  storm: [0, 'Storm in Glass', 'A lightning wave follows every dash.'],
  aegis: [4, 'Mirror Buckler', 'A parry sends a wave back.'],
  raven: [3, 'Raven Mantle', 'Hold jump while falling to slow the descent.'],
  sapphire: [4, 'Winter Eye', 'Parry to freeze nearby foes.'],
  book: [4, 'Book of Names', 'A new species grants a heart and full Soul.'],
  rose: [4, 'Sealed Rose', 'Killing with one heart left gives a moment of safety.'],
}
Object.assign(equipment, rarities)
export const oddities = Object.keys(rarities)
export type Ledger = NonNullable<Atlas['ledger']>
export const emptyLedger = (): Ledger => ({
  xp: 0,
  kills: {},
  mastery: {},
  bag: [],
  worn: Array<string>(6).fill(''),
  feats: [],
  pins: [],
  hero: 'courier',
})
export const ledger = (k: Atlas) => (k.ledger ??= emptyLedger())
export const level = (xp: number) => Math.min(60, 1 + Math.floor(Math.sqrt(xp / 24)))
export function monster(kind: string) {
  const index = kind.startsWith('ub')
    ? Number(kind.slice(2))
    : 1000 + [...kind].reduce((n, ch) => n + ch.charCodeAt(0), 0)
  const m = SPECIES[index]
  return {
    name: m?.name ?? kind,
    rank: m?.rank ?? 0,
    weak: index % 6,
    drop: common[index % common.length]!,
    rare: treasures[(index * 3 + 2) % 7]!,
  }
}
export function attributes(st: Stats, b?: Ledger) {
  if (!b) return
  const w = b.worn,
    l = level(b.xp) - 1
  st.maxHp += Math.floor(l / 6) + Number(w.includes('crown')) + 2 * Number(w.includes('shell'))
  st.dmg *= 1 + 0.009 * l + (w.includes('mask') ? 0.08 : 0)
  if (w.includes('veil')) st.inv += 16
  if (w.includes('silk')) st.dashCd = Math.round(st.dashCd * 0.8)
  if (w.includes('wind')) st.dashes++
  if (b.feats.includes('cloister.7')) st.dashes++
  if (b.feats.includes('cloister.8')) st.inv += 24
  if (b.hero === 'courier') st.parry += 3
  if (w.includes('magnet')) st.pickup += 3
  if (w.includes('parry')) st.parry += 5
  if (w.includes('tithe')) st.soul *= 1.3
}
export function findItem(S: S, b: Ledger, id: string) {
  if (b.bag.includes(id) || !Object.hasOwn(equipment, id)) return false
  b.bag.push(id)
  const [slot, name] = equipment[id]!
  const n = slot === 4 && b.worn[4] ? 5 : slot
  const equip = !b.worn[n]
  if (equip) b.worn[n] = id
  tell(S, 'sin:' + name + (equip ? ' equipped' : ' acquired') + ' · Pause / Equipment')
  return true
}
export function earn(S: S, f: Foe) {
  const a = S.G.af?.ab?.atlas
  if (!a || !S.C.feel?.impact) return
  const b = ledger(a),
    m = monster(f.kind),
    old = level(b.xp),
    weapon = S.R.weapon
  const n = (b.kills[f.kind] = (b.kills[f.kind] ?? 0) + 1)
  const count = (b.mastery[weapon] = (b.mastery[weapon] ?? 0) + 1)
  const road = S.R.af?.ab?.sin?.road
  const has = (id: string) => b.worn.includes(id)
  if (road && has('hungry')) road.hunger = Math.min(8, (road.hunger ?? 0) + 1)
  if (has('spur')) {
    S.P.air = S.st.dashes
    S.P.dashCd = 0
    S.P.turned = false
  }
  if (has('book') && n === 1) {
    S.R.soul = 100
    S.R.hp = Math.min(S.st.maxHp, S.R.hp + 1)
  }
  if (has('chalice') && S.R.soul >= 40 && S.R.hp < S.st.maxHp) {
    S.R.soul -= 40
    S.R.hp++
  }
  if (has('rose') && S.R.hp === 1) S.P.inv = Math.max(S.P.inv, 155)
  if (road && has('chime')) {
    const victim = S.R.foes
      .filter((t) => t !== f && t.ord === f.ord && t.hp > 0)
      .sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x))[0]
    if (victim && (road.echoes ??= []).length < 24)
      road.echoes.push({
        who: victim.id,
        ord: victim.ord,
        damage: Math.min(90, Math.ceil(f.max / 2)),
        at: S.R.act + 35,
      })
  }
  b.xp += 8 + m.rank * 4 + Math.min(24, Math.floor(f.max / 30))
  if (old < level(b.xp)) tell(S, 'sin:Level ' + level(b.xp) + ' · ' + b.xp + ' XP')
  if (count === 6) tell(S, 'sin:Mastered ' + weapon + ' · ' + techniques[weapon])
  // A deterministic per-species roll makes replays stable. Guarantee both drops eventually.
  const roll = (n * 37 + S.R.act * 13 + m.weak * 17) % 100,
    lucky = b.worn.includes('luck') ? 2 : 1
  if ((n >= 12 || roll < 4 * lucky) && findItem(S, b, m.rare)) return
  if (n >= 3 || roll < 23 * lucky || Object.keys(b.kills).length === 1) findItem(S, b, m.drop)
}
export function enchant(S: S, f: Foe | null, dmg: number) {
  const w = roadOf(S),
    b = w?.k.ledger
  if (!w || !b || w.r.bounty === undefined || !S.C.feel?.impact) return
  const { R, P, st } = S,
    { r } = w,
    weapon = b.worn[0],
    master = b.mastery[R.weapon] ?? 0
  const weak = f ? monster(f.kind).weak : -1
  const signets = b.worn
    .slice(4)
    .filter((i) => /^r\d$/.test(i))
    .map((i) => Number(i[1]))
  const elementsInUse = signets.length ? signets : [b.hero === 'ember' ? 0 : familyOf(R.weapon) % 6]
  const damage = Math.max(
    1,
    Math.round(
      dmg *
        (1 +
          (elementsInUse.includes(weak) ? 0.24 : 0) +
          (weapon === 'hungry' ? 0.11 * (r.hunger ?? 0) : 0) +
          (weapon === 'glass' && R.hp >= st.maxHp ? 0.55 : 0) +
          Math.min(0.15, 0.005 * master)),
    ),
  )
  return {
    damage,
    landed() {
      if (b.worn.includes('seal')) P.air = st.dashes
      const infuse = (r.infuse ?? 0) <= R.act
      if (infuse) r.infuse = R.act + 47
      const ready = weapon === 'fang' ? (r.drain ?? 0) <= R.act : (r.proc ?? 0) <= R.act
      if (ready && weapon === 'fang') r.drain = R.act + 340
      else if (ready && weapon) r.proc = R.act + 47
      const echo = (delay: number, d: number) => {
        if (!f || f.hp <= 0) return
        const list = (r.echoes ??= [])
        if (list.length < 24) list.push({ who: f.id, ord: f.ord, at: R.act + delay, damage: Math.ceil(damage * d) })
      }
      const wave = (dir: number) =>
        R.waves.push({ x: P.x, y: P.y - P.g * HY, dir, t: 0, dmg: Math.ceil(0.62 * damage), hits: [] })
      if (b.hero === 'ember' && !signets.length && infuse) echo(28, 0.15)
      if (ready) {
        if (weapon === 'shadow') echo(60, 0.85)
        if (weapon === 'fist')
          R.shots = R.shots.filter((q) => q.form !== 'ball' || Math.hypot(q.x - P.x, q.y - P.y) > 7)
        if (weapon === 'sheath' && R.weapon === 'gauntlets' && f) {
          f.vy = 14 * P.g
          f.lofted = true
          R.soul = Math.min(100, R.soul + 8)
        }
        if (weapon === 'threadhook' && R.weapon === 'whip' && f) {
          const d = Math.sign(f.x - P.x)
          if (f.max > 150) P.vx = d * 16
          else f.vx = -d * 15
        }
        if (weapon === 'widow') echo(22, 0.55)
        if (weapon === 'ash' && R.hp <= st.maxHp / 2) {
          echo(23, 0.7)
          echo(46, 0.7)
        }
        if (weapon === 'bell') {
          wave(1)
          wave(-1)
        }
        if (weapon === 'fang') R.hp = Math.min(st.maxHp, R.hp + 1)
        if (weapon === 'thorn' || weapon === 'star') {
          const star = weapon === 'star'
          for (const other of R.foes
            .filter(
              (q) =>
                q !== f &&
                q.ord === R.ord &&
                Math.hypot(q.x - P.x, q.y - P.y) < (star ? 5 : 8) &&
                (!star || (q.x - P.x) * P.face < 0),
            )
            .slice(0, 3))
            hitFoe(S, other, Math.ceil(damage * (star ? 0.95 : 0.45)), { soul: 0, reso: false })
        }
      }
      if (infuse)
        for (const element of signets) {
          if (element === 0) echo(30, 0.24)
          if (element === 1 && f) {
            f.vx *= 0.2
            f.hurtT += 14
          }
          if (element === 2) wave(P.face)
          if (element === 3) R.soul = Math.min(100, R.soul + 3)
          if (element === 4) P.dashCd = Math.max(0, P.dashCd - 20)
          if (element === 5) {
            echo(40, 0.16)
            echo(85, 0.16)
          }
        }
    },
  }
}
export function ledgerTick(S: S) {
  const w = roadOf(S)
  if (!w || !w.k.ledger || !S.C.feel?.impact) return
  const { r } = w,
    b = w.k.ledger,
    { R, P, fr } = S
  if (
    b.feats.includes('cloister.4') &&
    r.live?.id.match(/^(walk|cloister)\./) &&
    fr.y > 60 &&
    fr.held & BIT.jump &&
    !P.stun &&
    !P.dash &&
    !P.sup &&
    P.g > 0
  )
    P.vy = Math.max(8, P.vy)
  const has = (id: string) => b.worn.includes(id)
  const wave = () =>
    R.waves.push({ x: P.x, y: P.y - P.g * HY, dir: P.face, t: 0, dmg: Math.ceil(20 * S.st.dmg), hits: [] })
  if (has('moth') && !P.sup && !P.stun && fr.y * P.g > 60 && fr.pressed & BIT.jump && R.soul >= 20) {
    R.soul -= 20
    P.vy = P.g * 15
    P.cut = false
  }
  if (has('raven') && fr.held & BIT.jump && P.vy * P.g < -4) P.vy = -4 * P.g
  if (has('storm') && P.dash?.t === 1) wave()
  if (S.ev.some((e) => e.kind === 'parry' && e.id !== 'art')) {
    if (has('timeglass')) delete r.artUntil
    if (has('aegis')) wave()
    if (has('sapphire'))
      for (const f of R.foes)
        if (f.ord === R.ord && Math.hypot(f.x - P.x, f.y - P.y) < 8 && f.tag !== 'titan') {
          f.mode = 'stagger'
          f.t = 112
          f.vx = 0
        }
  }
  if (S.ev.some((e) => e.kind === 'hurt' && e.n > 0)) {
    delete r.hunger
    if (has('thorns'))
      for (const f of [...R.foes])
        if (f.ord === R.ord && Math.hypot(f.x - P.x, f.y - P.y) < 5) hitFoe(S, f, 28, { soul: 0, reso: false })
  }
  if (b.hero === 'ember' && P.dash?.t === 1) {
    if (!P.dash.back) P.dashCd = Math.round(P.dashCd * 0.8)
    for (const f of [...R.foes])
      if (f.ord === R.ord && Math.hypot(f.x - P.x, f.y - P.y) < 3.5)
        hitFoe(S, f, Math.ceil(12 * S.st.dmg), { soul: 0, reso: false })
  }
  if (r.echoes?.length) {
    r.echoes = r.echoes.filter((q) => {
      const f = R.foes.find((t) => q.ord === R.ord && q.who === t.id)
      if (!f) return false
      if (R.act < q.at) return true
      hitFoe(S, f, q.damage, { soul: 0, reso: false })
      return false
    })
  }
  if (r.counter && r.counter >= R.act && S.ev.some((e) => e.kind === 'parry' && e.id !== 'art')) {
    delete r.counter
    R.waves.push({ x: P.x, y: P.y - P.g * HY, dir: P.face, t: 0, dmg: Math.round(68 * S.st.dmg), hits: [] })
  }
  if ((b.mastery[R.weapon] ?? 0) < 6) return
  if (
    R.weapon === 'hourglass' &&
    P.sup &&
    !P.stun &&
    (!r.rewind || r.rewind.ord !== R.ord || R.act - r.rewind.at > 420)
  )
    r.rewind = { ord: R.ord, at: R.act, x: P.x, y: P.y }
  if (fr.y * P.g < -60) r.motion = R.act + 38
  else if (
    (r.motion ?? 0) >= R.act &&
    fr.x * P.face > 50 &&
    fr.pressed & BIT.strike &&
    R.act > (r.artUntil ?? 0) &&
    !P.stun &&
    !P.dash
  ) {
    delete r.motion
    r.artUntil = R.act + 98
    technique(S, r)
  }
}
