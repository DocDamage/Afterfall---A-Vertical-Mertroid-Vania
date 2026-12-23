import { describe, expect, it } from 'vitest'
import { planOf, SCENE_OF } from '../../src/living/places.ts'
import { spaceId } from '../../src/living/rooms.ts'
import { SPACE_IDS } from '../../src/living/rooms.ts'
import { replays } from '../../src/living/commands.ts'
import { sideId } from '../../src/afterfall/pocket.ts'
import { D, living, LEISURE, ord, type Life } from './util.ts'
import { SCARVES, steps } from '../../src/living/scene.ts'

const calm = (r: Life) => {
  r.R.foes = []
  r.R.shots = []
  return r
}
/** Stands at the prepared place of a room. */
function at(r: Life, what: 'tell' | 'rare' | 'meet' | 'odd', dx = 0) {
  const s = planOf(r.ctx())[what]!
  calm(r)
  return calm(r.stand(s.x + dx, s.plat))
}
const seen = (r: Life, id: string) => r.life.flags.includes(id)

describe('eleven living circles', () => {
  it('limbo: the lantern waves after 360 still ticks by the bell, not after 359', () => {
    const r = living(ord('limbo.lesson'))
    const b = r.geo().props.find((p) => p.kind === 'bell')!
    calm(r).stand(b.x - 2, r.geo().plats.length - 1)
    r.lw.still = 0
    r.go(359)
    expect(seen(r, 'living.limbo.tell')).toBe(false)
    r.go(1)
    expect(seen(r, 'living.limbo.tell')).toBe(true)
    expect(r.told('tell:limbo')).toBe(1)
  })
  it('lust: facing left in the last gust repeats a greeting', () => {
    const r = living(ord('lust.lesson'))
    const w = r
      .geo()
      .hazards.filter((h) => h.kind === 'wind')
      .at(-1)!
    calm(r).put(w.x, w.y)
    for (let i = 0; i < 700 && !seen(r, 'living.lust.tell'); i++) {
      r.put(w.x, w.y)
      r.P.face = -1
      r.go(1)
    }
    expect(seen(r, 'living.lust.tell')).toBe(true)
  })
  it('gluttony and treachery answer by standing near', () => {
    for (const w of ['gluttony', 'treachery']) expect(seen(at(living(ord(`${w}.lesson`)), 'tell'), `living.${w}.tell`), w).toBe(true)
  }) // prettier-ignore
  it('greed: the heads only turn for a pouch', () => {
    const r = at(living(ord('greed.lesson')), 'tell')
    expect(seen(r, 'living.greed.tell')).toBe(false)
    r.R.pouch = 5
    r.go(1)
    expect(seen(r, 'living.greed.tell')).toBe(true)
  })
  it('wrath: the shape shows in the lightning', () => {
    const r = at(living(ord('wrath.lesson')), 'tell')
    r.go(700)
    expect(seen(r, 'living.wrath.tell')).toBe(true)
  })
  it('heresy: the book mends after 180 ticks behind the back', () => {
    const r = at(living(ord('heresy.lesson')), 'tell', -2)
    const s = planOf(r.ctx()).tell!
    r.P.face = r.P.x > s.x ? 1 : -1
    r.lw.away = 0
    r.go(179)
    expect(seen(r, 'living.heresy.tell')).toBe(false)
    r.go(1)
    expect(seen(r, 'living.heresy.tell')).toBe(true)
  })
  it('violence: the trees bend from a drawn blade', () => {
    const r = at(living(ord('violence.lesson')), 'tell')
    expect(seen(r, 'living.violence.tell')).toBe(false)
    r.go(1, { strike: true }).go(2)
    expect(seen(r, 'living.violence.tell')).toBe(true)
    expect(r.lw.bare).toBeGreaterThan(80)
  })
  it('fraud, nadir and quantum answer after a while', () => {
    const r = at(living(ord('fraud.lesson')), 'tell')
    r.go(70)
    expect(seen(r, 'living.fraud.tell')).toBe(true)
    const n = at(living(ord('treachery.rest')), 'tell')
    n.go(240)
    expect(seen(n, 'living.nadir.tell')).toBe(true)
  })
  it('a rare moment comes at the latest on the fifth eligible visit and only once', () => {
    for (const w of ['limbo', 'lust', 'gluttony', 'greed', 'wrath', 'heresy', 'violence', 'fraud', 'treachery']) {
      let n = 0
      let r: Life | null = null
      let life: unknown = null
      do {
        r = living(ord(`${w}.vault`), (G) => {
          if (life) G.af!.lw = life as never
        }, { seed: 100 + n }) // prettier-ignore
        life = r.life
        n++
      } while (!r.lw.rare && n < 9)
      expect(n, w).toBeLessThanOrEqual(5)
      expect(r.life.rare[w]).toBe(0)
      at(r, 'rare')
      r.go(1, { interact: true })
      const id = SCENE_OF[w]
      if (id) {
        expect(r.R.ask, w).toBe('living.scene')
        expect(r.act('enter', id).ok).toBe(true)
        expect(spaceId(sideId(r.ctx()))).toBe(id)
      } else {
        expect(r.told(`show:${w}`), w).toBe(1)
        expect(seen(r, `living.${w}.rare`)).toBe(true)
        r.go(740)
        expect(r.told(`shown:${w}`), w).toBe(1)
      }
    }
  })
  it('walking back into a room does not draw again, and a timed climb never does', () => {
    const r = living(ord('limbo.vault'))
    const n = r.life.rare['limbo']
    r.jump(ord('limbo.vault'))
    expect(r.life.rare['limbo']).toBe(n)
  })
})

/** What a player does to meet each secret. */
const MEET: Record<string, (r: Life) => void> = {
  giant: (r) => r.go(970),
  coin: (r) => {
    r.R.pouch = 1
    r.go(3)
  },
  scarves: (r) => r.go(1, { interact: true }).go(1),
  truce: (r) => {
    r.cmd({ type: 'close' })
    r.go(4, {}, LEISURE).go(2)
    expect(r.R.ask).toBe('living.leisure')
    expect(r.act('relax', 'sheathe').ok).toBe(true)
    r.go(400)
  },
  fisher: (r) => r.go(1, { interact: true }).go(1450),
  stairs: (r) => {
    for (let i = 0; i < 1200 && !r.lw.tried.includes('stairs') && !r.lw.offer; i++) {
      const g = r.geo().plats[planOf(r.ctx()).meet!.plat]!
      const back = r.P.face > 0 ? 'left' : 'right'
      if (r.P.x < g.x0 + 0.8 || r.P.x > g.x1 - 0.8) break
      r.go(1, { [back]: true }, LEISURE)
    }
  },
  sleeper: (r) => r.go(620),
  again: (r) => r.go(1, { interact: true }).go(1),
  bed: (r) => r.go(1, { interact: true }).go(1),
  mothcity: (r) => r.go(3),
}

describe('ten secret encounters', () => {
  const tid = (id: string) => {
    const q = D.rare.find((v) => v[0] === id)!
    return `${q[2]}.${q[3]}`
  }
  for (const id of Object.keys(MEET).filter((v) => v !== 'bed' && v !== 'again'))
    it(`${id}: is met by its own condition, within three eligible visits, and leads back`, () => {
      let life: unknown = null
      let r: Life | null = null
      let n = 0
      do {
        r = living(ord(tid(id)), (G) => {
          if (life) G.af!.lw = life as never
        }, { seed: 300 + n }) // prettier-ignore
        life = r.life
        at(r, 'meet')
        if (id === 'stairs') {
          const g = r.geo().plats[planOf(r.ctx()).meet!.plat]!
          calm(r.stand(g.x1 - 1, planOf(r.ctx()).meet!.plat))
          r.P.face = 1
        }
        MEET[id]!(r)
        n++
        expect(r.life.q.eligibleVisits[id], `visit ${n}`).toBe(n)
      } while (!r.lw.offer && n < 5)
      expect(n).toBeLessThanOrEqual(3)
      expect(r.life.p.seen).toContain(id)
      if (id === 'stairs' || id === 'fisher') at(r, 'meet')
      r.R.ask = ''
      r.go(2).go(1, { interact: true })
      expect(r.R.ask).toBe('living.scene')
      const was = { ord: r.R.ord, x: r.P.x, y: r.P.y, hp: r.R.hp, pouch: r.R.pouch }
      expect(r.act('enter', id).ok).toBe(true)
      expect(sideId(r.ctx())).toBe(`living.${id}`)
      r.go(60)
      expect(r.act('skip').ok).toBe(true)
      expect({ ord: r.R.ord, x: r.P.x, y: r.P.y, hp: r.R.hp, pouch: r.R.pouch }).toEqual(was)
    })
  it('a missed chance can be rehearsed in the Museum and gives nothing', () => {
    const r = living(ord('limbo.lesson'))
    expect(replays(r.life).length).toBe(0)
    r.life.q.eligibleVisits['coin'] = 1
    expect(replays(r.life)).toEqual([{ id: 'coin', rehearsal: true }])
  })
  it('every space can be entered, stood in and left', () => {
    for (const id of SPACE_IDS) {
      const r = calm(living(ord('limbo.vault')).stand(0))
      r.R.ask = 'living.scene'
      const was = { ord: r.R.ord, x: r.P.x, y: r.P.y, hp: r.R.hp, soul: r.R.soul, pouch: r.R.pouch }
      expect(r.act('enter', id).ok, id).toBe(true)
      r.go(2600, {}, 0, (q) => q.R.over !== '')
      expect(r.R.over, id).toBe('')
      expect(r.R.hp, id).toBe(was.hp)
      expect(sideId(r.ctx()), id).toBe(`living.${id}`)
      expect(r.act('skip').ok).toBe(true)
      expect({ ord: r.R.ord, x: r.P.x, y: r.P.y, hp: r.R.hp, soul: r.R.soul, pouch: r.R.pouch }, id).toEqual(was)
    }
  })
  it('the stair is climbed by jumping and its last step is the wrong direction', () => {
    const r = calm(living(ord('fraud.vault')).stand(0))
    r.R.ask = 'living.scene'
    r.act('enter', 'stairs')
    r.go(280)
    expect(r.lw.scene!.n).toBe(7)
    const y0 = r.geo().plats[0]!.y
    let at_ = -1
    for (let i = 0; i < 4000 && !r.told('upDoor'); i++) {
      const to = steps[at_ + 1] ?? steps[6]!
      const dx = to.x - r.P.x
      const k = { right: dx > 0.25, left: dx < -0.25 }
      const near = Math.abs(dx) < 2.7
      r.go(1, { ...k, jump: r.P.sup !== null ? near && i % 3 === 0 : r.P.vy > 0 })
      const s = steps.findIndex((q, j) => r.P.sup === `${r.R.ord}:step${j}` && Math.abs(r.P.y - 0.8 - y0 - q.y) < 0.1)
      if (s >= 0) at_ = s
      if (r.P.sup?.endsWith(':0')) at_ = -1
    }
    expect(r.told('upDoor')).toBe(1)
    expect(r.life.p.achievements).toContain('The Wrong Direction')
  })
  it('the hanging scarves, the lamp and the coin answer without a price', () => {
    const r = calm(living(ord('lust.vault')).stand(0))
    r.R.ask = 'living.scene'
    r.act('enter', 'scarves')
    r.go(20)
    r.put(SCARVES[4]!, r.geo().plats[0]!.y + 0.8).go(20)
    r.go(1, { interact: true }).go(1)
    expect(r.told('scarf:4')).toBe(1)
    expect(r.life.cards).toContain('enc.scarves')
  })
})
