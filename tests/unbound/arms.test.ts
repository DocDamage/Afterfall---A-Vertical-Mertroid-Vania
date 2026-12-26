import { chai, describe, expect, it } from 'vitest'
import { extras, forms, pairing, pairs, travel, weapons } from '../../src/unbound/kit/content.mjs'
import { FAMILY, isRelic, rankOf } from '../../src/unbound/state.ts'
import { CHARGES } from '../../src/unbound/arms.ts'
import { keyOf, slotOfKey, SLOTS, verbOf } from '../../src/unbound/tech.ts'
import { B, type Free, plainStart, range, ring, U, free, ord } from './util.ts'

chai.config.truncateThreshold = 0
/** A dummy in the ring that takes everything, and a weapon in the hand. */
const stand = (w: string, reserve = '') => {
  const L = ring()
  L.R.weapon = w as never
  Object.assign(L.a.s, { primary: w, reserve })
  L.R.foes = []
  L.R.soul = 100
  L.P.face = 1
  L.post(1.5)
  L.R.foes[0]!.hp = L.R.foes[0]!.max = 1e6
  return L
}
const last = (L: Free) => {
  const e = L.ev.filter((x) => x.kind === 'af' && x.id.startsWith('ub.slot:')).at(-1)
  return e ? Number(e.id.slice(8)) : -1
}
/** One press, then waiting until the swing has ended and the next press would count. */
const hit = (L: Free, keys = {}, more = 0, wait = true) => {
  const n = L.heard('slot')
  L.go(2, keys, more).go(1)
  if (wait) L.go(160, {}, 0, (r) => !r.P.atk)
  return L.heard('slot') > n ? last(L) : -1
}
/** Presses again as soon as the swing may continue. */
const string = (L: Free, n: number, keys: object, more = 0) =>
  range(n).map(() => {
    const was = L.heard('slot')
    for (let i = 0; i < 90 && L.heard('slot') === was; i++) L.go(1, i % 4 < 2 ? keys : {}, i % 4 < 2 ? more : 0)
    return last(L)
  })

describe('the arsenal on paper', () => {
  it('has 24 families with 25 named techniques each', () => {
    expect(weapons).toHaveLength(24)
    expect(FAMILY).toHaveLength(24)
    expect(SLOTS).toHaveLength(25)
    for (const w of weapons) expect(new Set(w.moves.map((m: { name: string }) => m.name)).size, w.name).toBe(25)
    expect(weapons.flatMap((w) => w.moves)).toHaveLength(600)
  })
  it('gives every technique its own record with a warning, a blow and an end', () => {
    for (const w of FAMILY)
      for (const k of range(25)) {
        if (k === 21) continue
        const m = U.moves[keyOf(w, k)]!
        expect(m, keyOf(w, k)).toBeTruthy()
        expect(slotOfKey(keyOf(w, k))).toBe(k)
        expect(Math.min(m.windup, m.active, m.recovery), keyOf(w, k)).toBeGreaterThan(1)
        expect(m.reach * m.width).toBeGreaterThan(0.5)
      }
  })
  it('keeps the records of the first twelve weapons as they were', () => {
    for (const w of ['scythe', 'fangs', 'cleaver', 'whip']) for (const v of ['open', 'return', 'launch', 'pogo']) expect(U.moves[`${w}.${v}`]!.id).toBe(v)
    expect(verbOf('scythe', 0)).toBe('open')
    expect(verbOf('unwritten', 1)).toBe('u1')
  }) // prettier-ignore
  it('knows 66 named pairs and an answer for all 276', () => {
    expect(pairs).toHaveLength(66)
    const seen = new Set<string>()
    for (const a of range(24)) for (const b of range(24, 0)) if (a < b) {
      const q = pairing(a, b)!
      expect(q, `${a}-${b}`).toBeTruthy()
      seen.add(q.id)
    }
    expect(seen.size).toBe(276)
    expect(forms).toHaveLength(8)
    expect(travel).toHaveLength(16)
    expect(extras).toBeTruthy()
  }) // prettier-ignore
})

describe.each(FAMILY.map((w) => [w]))('%s', (w) => {
  it('plays its light and its heavy string to the end', () => {
    expect(string(stand(w), 5, { strike: true })).toEqual([0, 1, 2, 3, 4])
    expect(string(stand(w), 3, {}, B.heavy)).toEqual([5, 6, 7])
  })
  it('answers every other situation with its own technique', () => {
    const slots: Record<string, number> = {}
    let L = stand(w)
    slots.up = hit(L, { strike: true, up: true })
    slots.down = hit(stand(w), { strike: true, down: true })
    slots.art = hit(stand(w), {}, B.art)
    L = stand(w)
    hit(L, { strike: true })
    // The branch opens about a third of a second after the blow.
    L.go(88, {}, 0, (r) => (r as Free).ub.link < 44)
    slots.pause = hit(L, { strike: true })
    CHARGES.forEach((n, i) => {
      const q = stand(w)
      // Without a blow there is no hit stop, which would also hold the clock of the charge.
      q.pin = null
      q.R.foes = []
      q.go(n + 4, {}, B.heavy).go(3)
      // The press itself opens the heavy string, and the held button then releases the charge.
      q.go(200, {}, 0, (r) => !r.P.atk && !(r as Free).ub.charge)
      slots[`charge${i + 1}`] = last(q)
    })
    L = stand(w)
    L.go(6, { dash: true, right: true })
    slots.dash = hit(L, { strike: true, right: true })
    const air = () => {
      const q = stand(w)
      q.pin = null
      q.R.foes = []
      q.go(12, { jump: true })
      return q
    }
    slots.air = hit(air(), { strike: true })
    slots.plunge = hit(air(), { strike: true, down: true })
    slots.spike = hit(air(), {}, B.heavy)
    L = stand(w)
    L.ub.counter = 40
    L.ub.kind = 1
    slots.riposte = hit(L, { strike: true })
    L = stand(w)
    L.ub.counter = 40
    L.ub.kind = 2
    slots.reversal = hit(L, { strike: true })
    L = stand(w)
    Object.assign(L.R.foes[0]!, { face: 1 })
    L.pin = null
    L.R.foes[0]!.mode = 'idle'
    slots.back = hit(L, {}, B.heavy)
    expect(
      Object.entries(slots)
        .map(([n, x]) => n + ' ' + x)
        .join(', '),
    ).toBe(
      'up 12, down 16, art 24, pause 8, charge1 9, charge2 10, charge3 11, dash 15, air 14, plunge 13, spike 23, riposte 17, reversal 18, back 19',
    )
  })
  it('hurts with every technique', () => {
    for (const k of range(25)) {
      // The execution needs a reeling enemy, and the thread pins a socket instead of striking.
      if (k === 21 || (w === 'thread' && k === 24)) continue
      const L = stand(w)
      const f = L.R.foes[0]!
      if (k === 13) {
        L.pin = [L.P.x, L.P.y]
        L.put(L.P.x, L.P.y + 1.9)
      }
      const was = f.hp
      L.ub.slot = k
      L.swing(k, -0.3, k === 13 ? [0, -1] : k === 12 ? [0, 0] : [1, 0])
      if (k === 12) L.pin = [L.P.x, L.P.y + 1.5]
      L.go(100)
      expect(f.hp, `${w} ${SLOTS[k]!.id}`).toBeLessThan(was)
    }
  })
})

describe.each([['scythe'], ['fangs'], ['cleaver'], ['whip']])('the classic moves of %s', (w) => {
  const verb = (L: Free) => L.P.atk?.key.split('.')[1] ?? ''
  /** Keeps the courier in the air beside the dummy and strikes as soon as the last blow allows it. */
  const aloft = (L: Free, n: number) => {
    const seen: string[] = []
    for (let i = 0; i < 400 && seen.length < n; i++) {
      Object.assign(L.P, { y: L.P.y, vy: 0, sup: null })
      L.pin = [L.P.x + 1.2, L.P.y]
      const was = L.heard('slot')
      L.go(1, i % 4 < 2 ? { strike: true } : {})
      if (L.heard('slot') > was) seen.push(verb(L))
    }
    return seen
  }
  const up = () => {
    const L = stand(w)
    L.go(14, { jump: true })
    return L
  }
  it('go on in the air, close a string on the ground and answer a wall kick', () => {
    expect(aloft(up(), 3)).toEqual(['air', 'turn', 'drop'])
    let L = stand(w)
    string(L, 2, { strike: true })
    string(L, 1, { strike: true, down: true })
    expect(verb(L)).toBe('end')
    // Without two hits the same press stays the low cut.
    L = stand(w)
    hit(L, { strike: true, down: true }, 0, false)
    expect(verb(L)).not.toBe('end')
    L = up()
    Object.assign(L.P, { kickT: 20, kickDir: -1 })
    L.go(2, { strike: true })
    expect([verb(L), L.P.atk!.face]).toEqual(['wall', -1])
  })
  it('stay out of a recording that was made without them', () => {
    const L = up()
    delete L.ub.kit
    expect(aloft(L, 2)).toEqual(['air', 'air'])
  })
})
describe('grapple and attack together', () => {
  it.each(FAMILY.slice(4, 12).map((w) => [w]))('are the skill of %s, whichever comes first', (w) => {
    for (const first of [{ hook: true, strike: true }, { hook: true }, { strike: true }]) {
      const L = stand(w)
      L.go(2, first).go(4, { hook: true, strike: true })
      expect(L.P.atk?.key, JSON.stringify(first)).toBe(`${w}.skill`)
      expect(L.R.soul).toBeLessThan(100)
    }
  })
  it('stay two separate actions for the other weapons', () => {
    const L = stand('scythe')
    L.go(3, { hook: true, strike: true })
    expect(L.P.atk?.key).toBe('scythe.open')
  })
})

describe('rules around the blows', () => {
  it('opens the hidden techniques with use and lends them in practice', () => {
    const L = free(ord('limbo.lesson'), { weapon: 'scythe', G: plainStart() }).stand(0, 1)
    expect(rankOf(L.vault, 'scythe')).toBe(0)
    L.vault.hits.scythe = 5000
    L.vault.used.scythe = 2 ** 25 - 1
    expect(rankOf(L.vault, 'scythe')).toBeGreaterThanOrEqual(2)
  })
  it('makes one technique of a trade in the middle of a string', () => {
    for (const [a, b] of [
      ['scythe', 'whip'],
      ['unwritten', 'scarf'],
      ['spear', 'zero'],
    ] as const) {
      const L = stand(a, b)
      hit(L, { strike: true })
      L.go(2, {}, 8192).go(1)
      expect(L.R.weapon).toBe(b)
      expect(L.heard('pair'), `${a} ${b}`).toBe(1)
      const hp = L.R.foes[0]!.hp
      L.go(120)
      expect(L.R.foes[0]!.hp).toBeLessThan(hp)
    }
  })
  it('spends Soul for arts, Overdrive, powers and ultimates and says when it is missing', () => {
    let L = stand('scythe')
    hit(L, {}, B.art)
    expect(L.R.soul).toBeLessThan(100)
    L = stand('scythe')
    L.a.ch!.endless = false
    L.R.soul = 0
    expect(hit(L, {}, B.art)).toBe(-1)
    expect(L.heard('dry')).toBe(1)
    L = stand('scythe')
    L.go(2, {}, B.overdrive)
    expect(L.ub.boost).toBeGreaterThan(400)
    L = stand('scythe')
    L.go(2, {}, B.power)
    expect(L.heard('power')).toBe(1)
    L = stand('unwritten')
    L.go(2, { super: true })
    expect(L.ub.judge).toBeTruthy()
    const hp = L.R.foes[0]!.hp
    L.go(130)
    expect(L.ub.judge).toBeNull()
    expect(L.R.foes[0]!.hp).toBeLessThan(hp)
  })
  it('never lets a string hold a creature for good', () => {
    for (const w of ['fangs', 'double', 'serpent']) {
      const L = stand(w)
      L.pin = null
      L.R.foes = []
      const f = L.creature(0, 1.5)
      f.hp = f.max = 1e6
      let free = 0
      for (let i = 0; i < 1500; i++) {
        L.go(1, i % 4 < 2 ? { strike: true } : {})
        if (f.mode !== 'stagger') free++
      }
      expect(free, w).toBeGreaterThan(120)
    }
  })
  it('finds relics only in the hands of someone who owns them', () => {
    const G = plainStart()
    G.af!.ub!.first = 'unwritten'
    const L = free(ord('limbo.lesson'), { G })
    expect(isRelic(L.R.weapon)).toBe(false)
  })
})
