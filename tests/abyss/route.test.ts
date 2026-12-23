import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Bot } from '../../tools/abyss/bot.ts'
import { pose } from '../../src/abyss/rows.ts'
import {
  after,
  chapelOf,
  circleAt,
  endOf,
  gateFrom,
  isShaft,
  LAST,
  MARK,
  ordAt,
  SHAFT,
  starts,
} from '../../src/abyss/state.ts'
import { SIDE } from '../../src/afterfall/state.ts'
import { CIRCLES, startRun } from '../../src/meta/profile.ts'
import { spawnFoe } from '../../src/sim/foes.ts'
import type { GameState } from '../../src/sim/types.ts'
import { unboundContent } from '../../src/unbound/registry.ts'
import { refAt } from '../../src/world/route.ts'
import { frameFrom } from '../../src/input/frame.ts'
import { step } from '../../src/sim/step.ts'
import { abyssContent } from '../../src/abyss/registry.ts'
import type { Pack } from '../../src/content/schema.ts'
import { Lab } from '../after/util.ts'
import { A, BUTTON, Campaign, Deep, deep, Descent, FAR, fresh, NEAR, readBack } from './util.ts'

readBack()

const circles = CIRCLES.slice(0, 9)
const root = new URL('../../../Abyss/', import.meta.url)

describe('the vendored kit', () => {
  it.skipIf(!existsSync(root))('equals the files of the delivered folder byte for byte', () => {
    const sum = (u: URL) => createHash('sha256').update(readFileSync(u)).digest('hex')
    for (const dir of ['../../src/abyss/kit/', '../../src/view/abyss/kit/'])
      for (const f of readdirSync(new URL(dir, import.meta.url)).filter((f) => f.endsWith('.js')))
        expect(sum(new URL(`${dir}${f}`, import.meta.url)), f).toBe(sum(new URL(f, root)))
  })
  it('places 63 set pieces and 76 seals, each once', () => {
    expect(new Set(Campaign.anchors.map((e) => e.start)).size).toBe(63)
    const seals = Array.from({ length: LAST }, (_, n) => n).filter((n) => Descent.rowAt(n).kind === 'trial')
    expect(seals).toHaveLength(76)
  })
})

describe('the continuous route', () => {
  const r = deep()
  const at = (o: number) => refAt(A, 'campaign', 7, r.R.route, o)!
  const low = (o: number) => at(o).top - A.rooms[at(o).tid]!.height
  it('carries thirty thousand metres without a gap or an overlap', () => {
    expect(low(0)).toBeCloseTo(at(SHAFT).top, 9)
    for (let o = SHAFT; o < ordAt(LAST - 1); o++) expect(low(o)).toBeCloseTo(at(o + 1).top, 9)
    expect(low(ordAt(LAST - 1))).toBeCloseTo(2.5 - 30000, 9)
    for (let c = 0; c < 9; c++) expect(at(4 + 5 * c).top - 17).toBeCloseTo(-5 * (endOf(c) - 1), 9)
  })
  it('knows the place that comes next, so its artwork is asked for in time', () => {
    const way = [0]
    while (way.at(-1) !== 46 && way.length < 700) way.push(after(way.at(-1)!))
    expect(way.filter(isShaft)).toHaveLength(LAST / 10)
    expect(way.filter((o) => !isShaft(o))).toEqual([0, ...circles.flatMap((_, c) => [4 + 5 * c, 5 + 5 * c]), 46])
    // Below the last of the old rooms waits the ledge in front of their chapel.
    expect([1, 2, 3].map(after)).toEqual([2, 3, ordAt(chapelOf(0))])
  })
  it('keeps every room of the older campaign', () => {
    const old = unboundContent()
    const G = fresh()
    delete G.af!.ab
    startRun(old, G, { id: 'old', seed: 7, mode: 'campaign', start: 0 })
    expect(r.R.route.slice(0, 47)).toEqual(G.run!.route)
    expect(r.R.route[47]).toBe(MARK)
    for (let o = 0; o < 47; o++) expect(at(o).tid).toBe(G.run!.route[o])
  })
  it('falls from the bridge into the shaft without a cut', () => {
    const q = deep()
    let far = 0
    for (let i = 0; i < 4000 && !(isShaft(q.R.ord) && q.P.sup); i++) {
      const y = q.P.y
      const c = q.R.cam
      q.R.hp = 6
      // Down through every shelf of the bridge.
      q.go(1, q.P.sup ? { down: true, jump: i % 20 < 2 } : {})
      far = Math.max(far, Math.abs(q.P.y - y), Math.abs(q.R.cam - c))
    }
    q.go(1)
    expect(isShaft(q.R.ord)).toBe(true)
    expect(q.s.on).not.toBeNull()
    expect(far).toBeLessThan(0.6)
  })
})

describe('trials', () => {
  it.each(circles.map((w, c) => [w, c] as const))(
    '%s: the first seal opens to its own act and grants the thread',
    (w, c) => {
      const r = deep(1 + 5 * c)
      expect(r.R.ord).toBe(ordAt(starts[c]!))
      const gate = r.s.gate
      const bot = new Bot()
      for (let i = 0; i < 3000 && r.s.gate === gate; i++) r.press(bot.next(r.G))
      expect(r.s.cleared).toEqual([gate])
      expect(r.chart.seals[c]).toBe(gate)
      expect(r.G.profile.tethers).toContain(w)
      expect(r.s.gate).toBe(gateFrom(gate + 1))
      expect(r.heard('seal')).toHaveLength(1)
    },
  )
  it('a closed seal holds, whatever is pressed', () => {
    for (let c = 0; c < 9; c++) {
      const r = deep(1 + 5 * c)
      r.put(starts[c]! + 4)
      const end = -5 * r.s.gate + 0.8 - 0.05
      // No key of an act here, so only the seal itself can stop the fall.
      for (let i = 0; i < 1500; i++) {
        r.press(
          (i % 9 < 2 ? BUTTON.J! | BUTTON.D! : i % 9 < 5 ? BUTTON.D! : 0) |
            (i % 160 < 80 ? BUTTON.R! : BUTTON.L!) |
            (i % 70 < 2 ? 64 : 0),
        )
        if (r.s.cleared.length) break
        expect(r.P.y).toBeGreaterThan(end)
      }
    }
  })
})

describe('planes', () => {
  it('a crossing carries the courier there and back, and creatures wait', () => {
    const r = deep().put(22)
    const S = r.ctx()
    const mine = spawnFoe(S, { kind: 'ub1', x: 3, sy: r.P.y - 0.8, ord: r.R.ord, tag: 'abyss', seq: 0 })
    r.press(FAR, 2).press(0, 100)
    expect(r.s.plane).toBe(1)
    expect(r.R.foes).toHaveLength(0)
    expect(r.dive.away.some((f) => f.id === mine.id)).toBe(true)
    expect(r.P.sup).toBe('ab:22')
    r.press(NEAR, 2).press(0, 100)
    expect(r.s.back).toBe(false)
    expect(r.R.foes.some((f) => f.id === mine.id)).toBe(true)
  })
  it('the mirror and the return row lead over and back', () => {
    const r = deep().put(20)
    r.press(BUTTON.E!, 2)
    expect(r.s.back).toBe(true)
    r.s.gate = 55
    for (let i = 0; i < 4000 && r.s.back; i++)
      r.press((r.P.sup && i % 14 < 2 ? BUTTON.J! | BUTTON.D! : 0) | (i % 14 < 5 ? BUTTON.D! : 0))
    expect(r.s.back).toBe(false)
  })
})

describe('moving shelves', () => {
  it('carry a courier who stands still, tick by tick', () => {
    for (const kind of ['shuttle', 'lift', 'pendulum']) {
      const n = Array.from({ length: 600 }, (_, n) => n).find((n) => n > 60 && Descent.rowAt(n).kind === kind && !Descent.rowAt(n).anchor && Descent.rowAt(n).vision < 0 && Descent.rowAt(n).matter === null && !Descent.rowAt(n).event && !Descent.rowAt(n).feature)
      if (n === undefined) continue
      const r = deep().put(n)
      let moved = 0
      for (let i = 0; i < 240; i++) {
        const dx = r.P.x - pose(r.s, n).x
        const y = r.P.y
        r.press(0)
        expect(r.P.sup).toBe(`ab:${n}`)
        expect(r.P.y).toBeCloseTo(0.8 - pose(r.s, n).y, 6)
        if (kind !== 'pendulum') expect(Math.abs(r.P.x - pose(r.s, n).x - dx)).toBeLessThan(0.05)
        moved += Math.abs(r.P.y - y) + Math.abs(pose(r.s, n).x - pose(r.s, n, r.s.tick - 1).x)
      }
      expect(moved, kind).toBeGreaterThan(0.5)
    }
  }) // prettier-ignore
})

describe('chapels and the older rooms', () => {
  it('the first chapel opens the lesson, and its vault leads back to the ledge', () => {
    const c = 2
    const r = deep(1 + 5 * c).put(chapelOf(c))
    r.press(BUTTON.E!, 2).press(0, 20)
    expect(r.R.ord).toBe(1 + 5 * c)
    expect(r.room()).toBe('gluttony.lesson')
    r.jump(3 + 5 * c)
    r.R.foes = []
    for (let i = 0; i < 3000 && r.R.ord !== ordAt(chapelOf(c)); i++)
      r.press((i % 24 < 2 ? BUTTON.J! | BUTTON.D! : 0) | (i % 400 < 200 ? BUTTON.R! : BUTTON.L!) | BUTTON.D!)
    expect(r.R.ord).toBe(ordAt(chapelOf(c)))
    expect(r.s.on).toBe(chapelOf(c))
  })
  it('a room pack fills the halls of its circle', () => {
    const pack = JSON.parse(readFileSync('tools/fixtures/packs/side-streets.json', 'utf8')) as Pack
    const P = abyssContent([pack])
    const G = fresh()
    startRun(P, G, { id: 'pack', seed: 5, mode: 'campaign', start: 6 })
    expect(G.run!.route[6]).toBe('side-streets/lust.lesson')
    const r = new Deep(G)
    r.C = P
    r.put(chapelOf(1)).press(BUTTON.E!, 2).press(0, 60)
    expect(r.room()).toBe('side-streets/lust.lesson')
    expect(r.P.sup).not.toBeNull()
    r.press(BUTTON.E!, 2).press(0, 10)
    expect(r.s.on).toBe(chapelOf(1))
  })
  it('the door of the lesson turns back at once', () => {
    const r = deep(6).put(chapelOf(1))
    r.press(BUTTON.E!, 2).press(0, 30)
    expect(r.R.ord).toBe(6)
    r.press(BUTTON.E!, 2).press(0, 10)
    expect(r.R.ord).toBe(ordAt(chapelOf(1)))
  })
  it('another chapel keeps one relic, once', () => {
    const n = Array.from({ length: 600 }, (_, n) => n).find((n) => Descent.rowAt(n).kind === 'chapel' && n > 20)!
    const r = deep().put(n)
    r.press(BUTTON.E!, 2).press(0, 30)
    expect(r.R.ord).toBeGreaterThanOrEqual(SIDE)
    for (let i = 0; i < 600 && r.P.x < 7.6; i++) r.press(BUTTON.R!)
    r.press(0, 10).press(BUTTON.E!, 2).press(0, 10)
    expect(r.s.found).toEqual([n])
    expect(r.chart.chapels).toEqual([n])
    for (let i = 0; i < 600 && r.P.x > -10.6; i++) r.press(BUTTON.L!)
    r.press(0, 10).press(BUTTON.E!, 2).press(0, 120)
    expect(r.R.ord).toBe(ordAt(n))
    // The ledge carries the courier again. Nobody falls through it after a visit.
    expect(r.s.on).toBe(n)
    expect(r.P.sup).toBe(`ab:${n}`)
  })
})

describe('guardians', () => {
  it.each(circles.map((w, c) => [w, c] as const))(
    '%s: ledge, arena, Sanctuary and the next circle follow each other',
    (_, c) => {
      const r = deep(1 + 5 * c).put(endOf(c) - 1)
      for (let i = 0; i < 2000 && r.R.ord !== 4 + 5 * c; i++) {
        const s = r.s
        // The last seal of a circle stands on this ledge or right above it.
        if (s.gate < endOf(c)) s.gate = gateFrom(s.gate + 1)
        r.press((i % 24 < 2 ? BUTTON.J! | BUTTON.D! : BUTTON.D!) | 0)
      }
      expect(r.R.ord).toBe(4 + 5 * c)
      expect(r.R.boss?.id).toBe(circles[c])
      r.jump(5 + 5 * c)
      const S = r.ctx()
      expect(S.geo.room.role).toBe('sanctuary')
      expect(A.x!.onward!(S)).toBe(c < 8 ? ordAt(starts[c + 1]!) : 46)
    },
  )
})

describe('older descents and choices', () => {
  const start = (edit: (G: GameState) => void, af?: object) => {
    const G = fresh(edit)
    startRun(A, G, {
      id: 'o',
      seed: 7,
      mode: 'campaign',
      start: af && 'route' in af ? 0 : 1,
      ...(af ? { af } : {}),
    } as never)
    return G
  }
  it('the older route stays available, and plays as before under the same inputs', () => {
    const G = start((g) => (g.af!.ab!.on = false))
    expect(G.run!.route).toHaveLength(47)
    expect(G.run!.af!.ab).toBeUndefined()
    const U = unboundContent()
    const H = fresh((g) => delete g.af!.ab)
    startRun(U, H, { id: 'o', seed: 7, mode: 'campaign', start: 1 })
    const m = (i: number) =>
      i < 0 ? 0 : (i % 150 < 90 ? 2 : 1) | (i % 47 < 6 ? 16 : 0) | (i % 31 < 3 ? 32 : 0) | (i % 211 < 9 ? 24 : 0)
    for (let i = 0; i < 4000 && !G.run!.over; i++) {
      step(G, frameFrom(G.run!.tick + 1, m(i), m(i - 1)), A)
      step(H, frameFrom(H.run!.tick + 1, m(i), m(i - 1)), U)
    }
    const bare = (x: GameState) => JSON.stringify({ ...x.run, rev: '' })
    expect(bare(G)).toBe(bare(H))
  })
  it('challenges, practice and seeded chapters keep the older rooms', () => {
    for (const af of [{ route: ['limbo.lesson'] }, { expanded: true }, { visit: true }])
      expect(start(() => {}, af).run!.af!.ab).toBeUndefined()
  })
  it('a deepest seal is offered as a start and nothing above it is asked again', () => {
    const n = gateFrom(gateFrom(0) + 1)
    const G = start((g) => (g.af!.ab!.seals[0] = n), { seal: true })
    expect(G.run!.ord).toBe(ordAt(n))
    expect(G.run!.af!.ab!.s.gate).toBe(gateFrom(n + 1))
    expect(start((g) => (g.af!.ab!.seals[0] = n)).run!.ord).toBe(SHAFT)
  })
  it('a defeat leaves the Echo on a shelf and offers the same circle again', () => {
    const r: Deep = deep(11).put(1300)
    r.G.profile.tethers.push('gluttony')
    r.R.pouch = 90
    r.R.hp = 1
    r.P.inv = 0
    const f = spawnFoe(r.ctx(), { kind: 'ub14', x: r.P.x + 0.4, sy: r.P.y - 0.8, ord: r.R.ord, tag: 'abyss', seq: 0 })
    for (let i = 0; i < 2000 && !r.R.over; i++) {
      r.R.hp = Math.min(r.R.hp, 1)
      f.x = r.P.x + 0.4
      r.go(1)
    }
    expect(r.R.over).toBe('dead')
    const done = r.cmd({ type: 'settle' } as never)
    expect(done.ok).toBe(true)
    const e = r.G.profile.echo!
    expect(isShaft(e.ord)).toBe(true)
    expect(circleAt(1300)).toBe(2)
    expect(JSON.stringify(done)).toContain('"start":11')
    // The next descent through the shaft meets it there.
    const again = JSON.parse(JSON.stringify(r.G)) as GameState
    startRun(A, again, { id: 'again', seed: 3, mode: 'campaign', start: 11 })
    const back = new Deep(again).put(1300)
    back.press(0, 5)
    expect(back.R.shade).toMatchObject({ ord: ordAt(e.ord === ordAt(1300) ? 1300 : 0), pouch: e.pouch })
    // Without the shaft it would wait where nobody comes, so it moves to the first room of its circle.
    expect(r.cmd({ type: 'af', do: 'abyss', act: 'on', n: 0 } as never).ok).toBe(true)
    expect(r.G.profile.echo).toMatchObject({ ord: 11, tid: 'gluttony.lesson', pouch: e.pouch })
    startRun(unboundContent(), r.G, { id: 'older', seed: 3, mode: 'campaign', start: 11 })
    expect(r.G.run!.route.length).toBe(47)
    const old = new Lab(r.G)
    old.C = unboundContent()
    old.go(5)
    expect(old.R.shade).toMatchObject({ ord: 11, pouch: e.pouch })
  })
})
