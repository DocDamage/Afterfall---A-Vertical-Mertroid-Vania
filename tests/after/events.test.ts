import { describe, expect, test } from 'vitest'
import { currents, forecast, HUNT, offer, skipNext, stallAt } from '../../src/afterfall/events.ts'
import { eventAt } from '../../src/afterfall/kit/rules.ts'
import { geoFor, HY } from '../../src/sim/kit.ts'
import { D, F, full, Lab, story } from './util.ts'

/** Starts one circle with the wanted event by moving the leg counter to its place in the deck. */
function during(id: string, edit?: (L: Lab) => void): Lab {
  const cycle = 70
  let leg = 1
  while (eventAt(cycle, leg)?.id !== id) leg += 2
  const G = full()
  Object.assign(G.af!, { lever: true, leg: leg - 1, cycle, legs: [] })
  const L = story(6, '', (M) => Object.assign(M, G))
  edit?.(L)
  expect(L.a.ev?.id).toBe(id)
  return L
}
const won = (L: Lab, id: string) => {
  expect(L.k.p.cosmetics).toContain(id)
  expect(L.a.ev?.state ?? 'done').toBe('done')
  expect(L.said(`event.win.${id}`)).toBe(1)
}

describe('the seven events', () => {
  test('come every second circle, all seven before one repeats, always the same for one seed', () => {
    for (const seed of [1, 70, 4242]) {
      const list = Array.from({ length: 28 }, (_, i) => eventAt(seed, i))
      expect(list.filter((_, i) => i % 2 === 0).every((e) => e === null)).toBe(true)
      const real = list.filter(Boolean).map((e) => e!.id)
      expect(new Set(real.slice(0, 7)).size).toBe(7)
      expect(new Set(real.slice(7)).size).toBe(7)
    }
  })
  test('a raised lever and a skipped forecast bring none', () => {
    const L = story(6)
    expect(L.a.ev).toBeNull()
    const M = story(5, '', (G) => Object.assign(G.af!, { lever: true, leg: 0, cycle: 70, legs: ['limbo'] }))
    const next = forecast(M.ctx())
    expect(next?.id).toBe(eventAt(70, 1)!.id)
    skipNext(M.k)
    expect(forecast(M.ctx())).toBeNull()
    M.jump(6)
    expect(M.a.ev).toBeNull()
  })
  test('Blood Moon marks one foe with 1.4 times its health and pays twice', () => {
    const L = during('blood')
    L.jump(7)
    const gate = L.ctx().geo.gate!
    L.put(0, gate.y + HY).go(420, {}, 0, (r) => r.said('blood.mark') > 0)
    const f = L.R.foes.find((x) => x.id === L.a.ev!.ids[0])!
    const def = F.enemies[f.kind]!
    expect(f.max).toBe(Math.ceil(def.hp * 1.4 * (L.ctx().st.q.hp ?? 1)))
    const pouch = L.R.pouch
    f.hp = 1
    L.put(f.x - 1, f.y).go(4)
    L.R.foes = L.R.foes.filter((x) => x === f)
    f.x = L.P.x + 1.3
    f.mode = 'stagger'
    f.t = 60
    L.P.face = 1
    L.go(3, { strike: true }).go(40)
    won(L, 'blood')
    expect(L.R.pouch - pouch).toBeGreaterThanOrEqual(def.drop * 2)
  })
  test('The Great Toll counts two different bells', () => {
    const L = during('toll')
    const ring = (ord: number) => {
      L.jump(ord)
      const b = L.ctx().geo.props.find((p) => p.kind === 'bell')!
      L.put(b.x, b.fy + HY).settle()
      L.R.ask = ''
      L.R.foes = []
      L.go(2).go(1, { interact: true })
      const r = L.cmd({ type: 'ring' })
      L.R.ask = ''
      return r.ok
    }
    const with_ = [6, 7, 8].filter((o) => geoFor(F, L.R, o)?.props.some((p) => p.kind === 'bell') || F.rooms[L.R.route[o]!]!.props.some((p) => p.kind === 'bell'))
    expect(with_.length).toBeGreaterThanOrEqual(2)
    expect(ring(with_[0]!)).toBe(true)
    L.go(4)
    expect(L.a.ev!.n).toBe(1)
    expect(ring(with_[1]!)).toBe(true)
    L.go(4)
    won(L, 'toll')
  })
  test('The Flood lifts twice and never covers the next shelf', () => {
    const L = during('flood')
    for (const i of [0, 1]) {
      const c = currents(L.ctx())[i]!
      L.a.ev!.t = 0
      L.put(c.x, c.y - 1).go(2)
      expect(L.a.ev?.n ?? 2).toBe(i + 1)
    }
    won(L, 'flood')
    const M = during('flood')
    M.settle().go(3000)
    expect(M.a.ev!.y).toBeLessThan(M.P.y - HY)
    expect(M.R.hp).toBe(M.ctx().st.maxHp)
  })
  test('The Hunt is answered with three parries and leaves an opening after each dash', () => {
    const L = during('hunt')
    L.settle()
    for (let n = 1; n <= 3; n++) {
      const f = L.R.foes.find((x) => x.tag === 'hunter')!
      L.go(400, {}, 0, () => f.mode === 'act')
      expect(f.mode).toBe('act')
      L.P.face = f.x > L.P.x ? 1 : -1
      const near = () => Math.abs(f.x - L.P.x) < 2.2
      L.go(30, {}, 0, near)
      L.R.act = Math.max(L.R.act, L.P.parryAt)
      L.P.parryT = 10
      L.go(20, {}, 0, () => L.a.ev!.n >= n)
      expect(L.a.ev!.n).toBe(n)
      L.R.hp = L.ctx().st.maxHp
      L.go(20)
    }
    won(L, 'hunt')
    expect(HUNT).toEqual({ tell: 90, dash: 24, rest: 120 })
  })
  test('The Caravan sells the cheapest missing blessing at three quarters, looking is enough', () => {
    const L = during('caravan')
    const s = stallAt(L.ctx())!
    L.put(s.x, s.fy + HY).settle()
    L.go(2).go(1, { interact: true })
    won(L, 'caravan')
    expect(L.R.ask).toBe('af.stall')
    const o = offer(L.ctx())!
    const full = F.catalog.blessings[o.i]![1]
    expect(o.cost).toBe(Math.ceil(full * 0.75))
    L.R.pouch = o.cost - 1
    expect(L.cmd({ type: 'af', do: 'stall' }).ok).toBe(false)
    L.R.pouch = o.cost + 5
    expect(L.cmd({ type: 'af', do: 'stall' }).ok).toBe(true)
    expect(L.R.pouch).toBe(5)
    L.R.ask = 'af.stall'
    L.R.pouch = 9000
    expect(L.cmd({ type: 'af', do: 'stall' }).ok).toBe(false)
  })
  test('Heavenfall grounds two wings by pogo and opens no way up', () => {
    const L = during('invasion')
    L.jump(8)
    const two = L.R.foes.filter((f) => f.tag === 'feather')
    expect(two).toHaveLength(2)
    let n = 0
    for (const f of two) {
      L.P.atk = null
      L.put(f.x, f.y + 2.3)
      L.P.vy = -4
      L.go(1, { down: true }).go(60, { down: true, strike: true }, 0, () => (L.a.ev?.ids.length ?? 2) > n)
      expect(L.a.ev!.ids).toHaveLength(++n)
      const y = f.y
      L.go(40)
      if (n < 2) expect(f.y, 'comes down').toBeLessThan(y - 0.5)
    }
    won(L, 'invasion')
    expect(L.R.foes.some((f) => f.tag === 'feather')).toBe(false)
    expect(L.R.ord).toBe(8)
    expect(Object.keys(F.worlds).some((w) => /heaven|sky|celest/.test(w))).toBe(false)
  })
  test('The Silence rewards a trial that is left without a sound', () => {
    const L = during('silence')
    L.jump(7)
    L.put(0, L.ctx().geo.gate!.y + HY).go(300)
    expect(L.a.ev!.loud).toBe(false)
    L.jump(8)
    won(L, 'silence')
    const M = during('silence')
    M.jump(7)
    M.put(0, M.ctx().geo.gate!.y + HY).go(260)
    const f = M.R.foes[0]!
    M.put(f.x + (f.x > 0 ? -4 : 4), M.P.y).go(6)
    M.go(2, { strike: true }).go(20)
    expect(M.a.ev!.loud).toBe(true)
    M.jump(8)
    expect(M.k.p.cosmetics).not.toContain('silence')
  })
  test('a second success is stamped and an unfinished event ends with its circle', () => {
    const L = during('caravan', (r) => r.k.p.cosmetics.push('caravan'))
    const s = stallAt(L.ctx())!
    L.put(s.x, s.fy + HY).settle()
    L.go(2).go(1, { interact: true })
    expect(L.k.stamps.caravan).toBe(1)
    const M = during('flood')
    M.jump(9)
    expect(M.a.ev).toBeNull()
    expect(M.said('event.over.flood')).toBe(1)
    expect(D.events).toHaveLength(7)
  })
}) // prettier-ignore
