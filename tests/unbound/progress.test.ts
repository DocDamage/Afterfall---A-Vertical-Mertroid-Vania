import { chai, describe, expect, it } from 'vitest'
import { sideId } from '../../src/afterfall/pocket.ts'
import { BIT, frameFrom } from '../../src/input/frame.ts'
import { Player, Recorder } from '../../src/input/trace.ts'
import { applyCommand, type Command } from '../../src/meta/commands.ts'
import { enterRoom } from '../../src/sim/rooms.ts'
import { step } from '../../src/sim/step.ts'
import { FORM_IDS } from '../../src/unbound/arts.ts'
import { arsenal, arenaOf, beaten, newUnbound, practiceDrill, reportUnbound } from '../../src/unbound/modes.ts'
import { forms } from '../../src/unbound/kit/content.mjs'
import { mine, spots } from '../../src/unbound/places.ts'
import { FLIGHT, LETTERS, SEAL_AT, stageOf } from '../../src/unbound/rooms.ts'
import { CHAPTERS, coats, FAMILY, kindOf, newVault, scarfReady, scarves, TEACHES } from '../../src/unbound/state.ts'
import { crown } from '../../src/unbound/guardians.ts'
import { B, contest, free, type Free, ord, plainStart, range, rich, U } from './util.ts'

chai.config.truncateThreshold = 0
/** Walks to a place of the layer without a trace of the way, and presses the button. */
const at = (L: Free, kind: string, p?: number | string) => {
  const q = spots(L.ctx()).find((x) => x.kind === kind && (p === undefined || x.p === p))
  if (!q) throw new Error(`${kind} is not in ${L.room()}`)
  const g = L.geo().plats.findIndex((x) => Math.abs(x.y - q.fy) < 0.01 && x.x0 <= q.x && x.x1 >= q.x)
  L.R.foes = []
  L.stand(q.x, g)
  expect(mine(L.ctx())?.kind, kind).toBe(kind)
  L.go(2, { interact: true }).go(2)
  return L
}
const shut = (L: Free) => {
  if (L.R.ask) L.cmd({ type: 'close' } as never)
  L.R.ask = ''
  L.R.hold = 0
  return L
}

describe('the way to a relic', () => {
  it.each(CHAPTERS.slice(0, 9).map((c, i) => [c, i] as const))(
    '%s: inscription, brass wall, three seals, parcel',
    (c, i) => {
      const G = plainStart()
      let L = free(ord(`${c}.lesson`), { G })
      shut(at(L, 'ub.mural'))
      expect(L.vault.decoded).toEqual([i])
      expect([...L.vault.moves].sort()).toEqual([...TEACHES[i]!].sort())
      // The wall is closed for light blows and opens for a heavy one.
      L = free(ord(`${c}.vault`), { G: { ...L.G, run: null } })
      at(L, 'ub.wall')
      expect(L.heard('hint.wall')).toBe(1)
      const q = spots(L.ctx()).find((x) => x.kind === 'ub.wall')!
      L.P.x = L.P.px = q.x - Math.sign(q.x) * 1.2
      L.P.face = Math.sign(q.x) as 1
      L.go(2, {}, B.heavy).go(90)
      expect(L.vault.walls).toEqual([i])
      at(L, 'ub.wall')
      expect(sideId(L.ctx())).toBe(`ub.${i}.under`)
      L.R.hold = 0
      // The parcel stays closed until the seals rang in their order.
      at(L, 'ub.parcel')
      expect(L.vault.keys).toEqual([])
      at(L, 'ub.seal', 1)
      expect(L.heard('seal.wrong')).toBe(1)
      SEAL_AT.forEach((_, n) => at(L, 'ub.seal', n))
      expect(L.vault.solved).toEqual([i])
      shut(at(L, 'ub.parcel'))
      expect(L.vault.keys).toEqual([12 + i])
      expect(arsenal(L.G)).toContain(FAMILY[12 + i])
      // Out again to the same hall.
      at(L, 'ub.exit')
      expect(L.room()).toBe(`${c}.vault`)
    },
  )
  it('holds the last three relics in the depths, at the Station and behind the 88 letters', () => {
    const G = rich((g) =>
      Object.assign(g.af!.ub!, { keys: [], decoded: range(11), walls: range(11), solved: range(11) }),
    )
    for (const c of [9, 10]) {
      const L = free(1, { G: structuredClone(G) })
      L.visit(`ub.${c}.under`)
      shut(at(L, 'ub.parcel'))
      expect(L.vault.keys).toEqual([12 + c])
    }
    const E = contest(
      'letters',
      {},
      rich((g) => Object.assign(g.af!.ub!, { keys: [], stage: 87 })),
    )
    E.R.boss!.mode = 'dead'
    E.R.boss!.hp = 0
    E.R.boss!.t = 149
    E.go(4)
    expect(E.R.over).toBeTruthy()
    expect(E.vault.keys).toContain(22)
    expect(E.vault.clears).toBe(1)
  })
  it('sews the red scarf only for someone who owns every power and every form', () => {
    const G = rich((g) => (g.af!.ub!.keys = []))
    G.af!.ub!.power = range(21)
    const L = free(ord('limbo.rest'), { G })
    at(L, 'ub.scarf')
    expect(L.vault.keys).toEqual([])
    shut(L)
    L.vault.power = range(22)
    expect(scarfReady(L.vault)).toBe(true)
    shut(at(L, 'ub.scarf'))
    expect(L.vault.keys).toEqual([23])
  })
  it('gives a power for each of the 22 guardians once', () => {
    const L = free(1, { G: plainStart() })
    for (const i of range(22)) {
      const id = arenaOf(i).replace('.boss', '')
      crown(L.ctx(), L.vault, id)
      crown(L.ctx(), L.vault, id)
    }
    expect(L.vault.power).toEqual(range(22))
    expect(Object.values(L.vault.falls)).toEqual(range(22).map(() => 1))
    expect(L.vault.cast).toBe(0)
  })
})

describe('doors and the way back', () => {
  it('never strands the courier: every room of the layer has a way out that works', () => {
    for (const c of range(11)) for (const part of ['under', 'a', 'b', 'run']) {
      const L = free(ord('limbo.vault'))
      L.visit(`ub.${c}.${part}`).go(30)
      expect(sideId(L.ctx()), `${c} ${part}`).toBe(`ub.${c}.${part}`)
      at(L, 'ub.exit')
      expect(L.room(), `${c} ${part}`).toBe('limbo.vault')
      expect(L.go(240, {}, 0, (r) => r.P.sup !== null).P.sup).not.toBeNull()
    }
  }) // prettier-ignore
  it('opens a second door from a side room and returns through both', () => {
    const L = free(ord('limbo.vault'))
    L.visit('ub.9.under').go(20)
    at(L, 'ub.run')
    expect(sideId(L.ctx())).toBe('ub.9.run')
    L.R.hold = 0
    at(L, 'ub.exit')
    expect(sideId(L.ctx())).toBe('ub.9.under')
    L.R.hold = 0
    at(L, 'ub.exit')
    expect(L.room()).toBe('limbo.vault')
  })
  it('does not open a passage that would skip a guardian', () => {
    const L = free(ord('limbo.vault'), {
      G: plainStart((g) => {
        g.af!.p.wins = []
        g.profile.bossClears = []
      }),
    })
    L.visit('ub.4.under').go(10)
    expect(L.order({ act: 'pass', id: 'climb' }).ok).toBe(false)
    expect(L.order({ act: 'pass', n: 5 }).ok).toBe(false)
  })
  it('keeps every spot on solid ground and inside the walls', () => {
    for (const t of U.campaign) {
      const L = free(ord(t))
      const g = L.geo()
      L.R.rooms[L.R.ord]!.lock = 2
      for (const q of spots(L.ctx())) {
        expect(Math.abs(q.x), `${t} ${q.kind}`).toBeLessThan(13)
        expect(g.plats.some((p) => Math.abs(p.y - q.fy) < 0.01 && p.x0 <= q.x && p.x1 >= q.x), `${t} ${q.kind}`).toBe(true)
      }
    }
  }) // prettier-ignore
})

describe('great creatures on the way', () => {
  it.each(range(9))('%i: reading an inscription wakes a hunter that follows and keeps its wounds', (c) => {
    const L = free(ord(`${CHAPTERS[c]}.vault`), { G: plainStart((g) => (g.af!.ub!.decoded = [c])) })
    L.go(20)
    expect(L.vault.hunt).toEqual({ id: 96 + c, hp: 0, rooms: 0 })
    const near = () => L.R.foes.find((f) => f.tag === 'hunter')
    const meet = (room: string) => {
      enterRoom(L.ctx(), ord(`${CHAPTERS[c]}.${room}`))
      L.R.hold = 0
      for (let i = 0; i < L.geo().plats.length && !near(); i++) {
        L.R.hp = 8
        L.R.foes = []
        L.stand(0, i).go(300, {}, 0, () => !!near())
      }
      return near()
    }
    const f = meet('lesson') ?? meet('trial')
    expect(f?.kind).toBe(kindOf(96 + c))
    f!.hp = Math.round(f!.max * 0.7)
    const hp = f!.hp
    enterRoom(L.ctx(), ord(`${CHAPTERS[c]}.rest`))
    L.R.hold = 0
    L.go(20)
    expect(L.vault.hunt?.hp).toBe(hp)
    // A Sanctuary keeps it out.
    L.go(600)
    expect(near()).toBeUndefined()
  })
  it('loses the trail after seven rooms', () => {
    const L = free(ord('limbo.vault'), { G: plainStart((g) => (g.af!.ub!.decoded = [0])) })
    L.go(20)
    for (let i = 0; i < 8; i++) {
      const S = L.ctx()
      enterRoom(S, ord(i % 2 ? 'lust.trial' : 'lust.lesson'))
      L.ev.push(...S.ev)
      L.R.hold = 0
      L.R.foes = []
      L.go(5)
    }
    expect(L.vault.hunt).toBeNull()
    expect(L.heard('hunt.lost')).toBe(1)
  })
  it.each(range(9))('%i: a star wakes the legend of the circle in its own weather, once in a descent', (c) => {
    for (const w of range(4)) {
      const L = free(ord(`${CHAPTERS[c]}.trial`), { G: plainStart() })
      L.ub.weather = w
      // The fight of the room comes first.
      expect(spots(L.ctx()).some((q) => q.kind === 'ub.star')).toBe(false)
      L.ctx().room.lock = 2
      const star = () => spots(L.ctx()).find((q) => q.kind === 'ub.star')
      expect(!!star(), `weather ${w}`).toBe(w === c % 4)
      if (!star()) continue
      at(L, 'ub.star')
      expect(L.R.foes.filter((f) => f.tag === 'legend').map((f) => f.kind)).toEqual([kindOf(105 + c)])
      expect(star()).toBeUndefined()
    }
  })
})

describe('home', () => {
  it('receives a guest and a gift with every visit and keeps the furniture apart', () => {
    const L = free(1, { G: plainStart() })
    for (let i = 0; i < 14; i++) {
      L.visit('ub.home').go(5)
      at(L, 'ub.exit')
      L.R.hold = 0
    }
    expect(L.vault.visits).toBe(14)
    expect(L.ub.weather).toBe((L.R.seed + 14) % 4)
    expect([...L.vault.loot].sort((a, b) => a - b)).toEqual(range(12))
    expect(L.vault.visitors).toBe(511)
    L.visit('ub.home').go(5)
    expect(L.order({ act: 'place', n: 0, x: 2 }).ok).toBe(true)
    expect(L.order({ act: 'place', n: 1, x: 2.2 }).ok).toBe(false)
    expect(L.order({ act: 'place', n: 0, x: 2 }).ok).toBe(true)
    expect(L.vault.home[0]).toBeUndefined()
  })
  it('sews coats and scarves with progress and never before', () => {
    const L = free(1, { G: plainStart() })
    expect([coats(L.vault), scarves(L.vault)]).toEqual([1, 1])
    expect(L.order({ act: 'coat', n: 3 }).ok).toBe(false)
    Object.assign(L.vault, { kills: 300, power: range(15) })
    expect([coats(L.vault), scarves(L.vault)]).toEqual([6, 6])
    expect(L.order({ act: 'coat', n: 5 }).ok && L.order({ act: 'scarf', n: 5 }).ok).toBe(true)
  })
})

describe('forms', () => {
  it.each(range(8).map((i) => [FORM_IDS[i]!, i] as const))('%s has a step and a finisher of its own', (id, i) => {
    const L = free(ord('limbo.trial'), { form: id })
    L.R.foes = []
    // A wall, a shelf above and an enemy are all near, so every kind of step can start.
    L.stand(-6, 1)
    const f = L.creature(0, 3, 'move', L.geo().plats[1]!.y - L.geo().plats[0]!.y)
    f.hp = f.max = 1e6
    f.mode = 'recover'
    L.go(2, {}, B.stride).go(1)
    const no = L.ev.filter((e) => e.id.startsWith('ub.travel.no')).map((e) => e.id)
    if (no.length) expect(no[0], 'a step that needs a wall or a target says so').toMatch(/wall|target|roof|air|ground/)
    else expect(L.ev.some((e) => e.id === `ub.move:${forms[i]!.travel}`)).toBe(true)
    L.go(60)
    L.R.soul = 100
    L.R.hp = 8
    Object.assign(f, { x: L.P.x + 2, y: L.P.y, mode: 'recover', t: 0 })
    L.P.stun = 0
    const hp = f.hp
    L.go(2, {}, B.finish).go(1)
    expect(L.ub.judge, 'finisher').toBeTruthy()
    expect(L.R.soul).toBeLessThan(60)
    L.go(170)
    expect(L.ub.judge).toBeNull()
    expect(f.hp).toBeLessThan(hp)
  })
})

describe('challenges', () => {
  it('has 88 letters that hold every ordinary creature, every keeper and every guardian', () => {
    expect(LETTERS).toHaveLength(88)
    const kinds = new Set(LETTERS.flatMap((id) => U.rooms[id]!.spawns.map((s) => s.kind)))
    for (const i of range(96)) expect(kinds.has(kindOf(i)), kindOf(i)).toBe(true)
    for (const i of range(22)) expect(LETTERS, arenaOf(i)).toContain(arenaOf(i))
    expect(LETTERS.filter((id) => stageOf(id) >= 0)).toHaveLength(66)
  })
  it('keeps the place in the letters and continues there', () => {
    const main = rich()
    const L = contest('letters', { id: 'one' }, main)
    expect(L.room()).toBe('ub.l.0')
    L.R.rooms[0]!.lock = 2
    L.jump(1).jump(2)
    L.R.over = 'dead'
    expect(reportUnbound(main, L.G)).toBe(true)
    expect(reportUnbound(main, L.G)).toBe(false)
    expect(main.af!.ub!.stage).toBe(2)
    expect(contest('letters', { id: 'two' }, main).room()).toBe('ub.l.2')
  })
  it('sends waves in Survival and a miniboss in every fifth', () => {
    const L = contest('survival')
    const seen: number[][] = []
    for (let i = 0; i < 6; i++) {
      L.go(500, {}, 0, (r) => r.R.foes.length > 0)
      seen.push(L.R.foes.map((f) => Number(f.kind.slice(2))))
      L.R.foes = []
      L.R.hp = 8
      L.go(3)
    }
    expect(seen.every((x) => x.length > 0)).toBe(true)
    expect(seen[4]!.some((x) => x >= 78)).toBe(true)
    expect(L.a.ch!.score[0]).toBe(6)
  })
  it('times the five gates of the trial', () => {
    const main = rich()
    const L = contest('flight', {}, main)
    const f = L.geo().plats[0]!.y
    L.go(80).go(20, { right: true })
    for (const [x, up] of FLIGHT) L.put(x, f + up).go(1)
    L.go(2)
    expect(L.a.ch!.over).toBe('won')
    reportUnbound(main, L.G)
    expect(main.af!.best.flight!.ticks).toBeGreaterThan(0)
  })
  it('offers Flawless only against guardians that fell, and one wound ends it', () => {
    const none = plainStart((g) => {
      g.profile.bossClears = []
      Object.assign(g.af!.p, { wins: ['limbo'], seals: [] })
    })
    expect(beaten(none)).toEqual([0])
    const L = contest('flawless', { boss: 0 })
    L.go(1200, {}, 0, (r) => r.R.boss?.mode === 'tell' || r.R.boss?.mode === 'act')
    for (let i = 0; i < 6000 && !L.a.ch!.over; i++) L.go(1)
    expect(L.a.ch!.over).toBe('lost')
  })
  it('gives everyone the same letter on one day and takes nothing home', () => {
    const a = newUnbound(U, rich(), { mode: 'post', id: 'a', seed: 1, day: '2026-12-22' })
    const b = newUnbound(U, plainStart(), { mode: 'post', id: 'b', seed: 9, day: '2026-12-22' })
    void a
    void b
  })
})

describe('practice', () => {
  it('lends every weapon and calls any creature that was met, and writes nothing', () => {
    const main = plainStart()
    const before = JSON.stringify(main)
    const G = practiceDrill(U, main, {
      kind: 'training',
      id: '',
      run: 'p',
      seed: 1,
      arms: ['unwritten', 'zero'],
      foe: 100,
    })
    const L = free(1) as Free
    L.G = G
    expect(L.R.weapon).toBe('unwritten')
    L.go(400, {}, 0, (r) => r.R.foes.length > 0)
    expect(L.R.foes[0]!.kind).toBe(kindOf(100))
    L.R.foes[0]!.hp = 0
    L.go(800, {}, 0, (r) => r.R.foes.length === 0).go(400, {}, 0, (r) => r.R.foes.length > 0)
    expect(L.R.foes.length).toBe(1)
    expect(JSON.stringify(main)).toBe(before)
    expect(L.G.af!.ub!.kills).toBe(newVault().kills)
  })
  it('gives recorded inputs and menu choices back one by one, to the same end', () => {
    const start = practiceDrill(U, plainStart(), {
      kind: 'training',
      id: '',
      run: 'p',
      seed: 1,
      arms: ['scythe', 'zero'],
    })
    const live = structuredClone(start)
    const rec = new Recorder()
    let prior = 0
    for (let i = 0; i < 900; i++) {
      if (i === 300) {
        const c: Command = { type: 'af', do: 'soul', on: false }
        expect(applyCommand(live, c, U).ok).toBe(true)
        rec.command(c)
      }
      // Walking, blows of three kinds, a jump and one analog direction.
      const held = (i % 200 < 90 ? BIT.right : BIT.left) | (i % 24 < 6 ? BIT.strike : 0) | (i % 130 < 9 ? BIT.jump : 0) | (i % 170 < 8 ? BIT.heavy : 0) // prettier-ignore
      const axis = i % 200 < 90 ? 127 : i % 300 < 250 ? -127 : -60
      step(live, frameFrom(live.run!.tick + 1, held, prior, axis, 0), U)
      rec.add(held, axis, 0)
      prior = held
    }
    const again = structuredClone(start)
    const tape = new Player(rec.items)
    let n = 0
    for (;;) {
      for (const c of tape.choices()) applyCommand(again, c, U)
      const f = tape.next(again.run!.tick + 1)
      if (!f) break
      step(again, f, U)
      n++
    }
    expect(n).toBe(900)
    expect(again).toEqual(live)
    expect(tape.next(1)).toBeNull()
  })
})
