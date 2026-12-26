import { expect, it } from 'vitest'
import { ledger } from '../../src/abyss/road/ledger.ts'
import { above, C } from '../../tools/road/pilot.ts'
import { tempered } from '../../src/content/feel.ts'
import { galleries } from '../../src/abyss/road/galleries.ts'
import { wings } from '../../src/abyss/road/wings.ts'
import { vaults, exits, rooms, isPassage, barred, giftOf, halls, type Exit } from '../../src/abyss/road/passages.ts'
import { BIT, frameFrom, idle } from '../../src/input/frame.ts'
import { step } from '../../src/sim/step.ts'
import { checkRun } from '../../src/save/shape.ts'
import { readKeep } from '../../src/afterfall/save.ts'
import { stageHere, enterStage } from '../../src/abyss/road/road.ts'
import { newRoad, newAtlas } from '../../src/abyss/road/state.ts'
import { baseOf } from '../../src/abyss/road/engine.ts'
import { context } from '../../src/sim/kit.ts'
import { place } from '../../src/sim/player.ts'
const rules = tempered(C)
// The legacy route has no dedicated save rooms or guardian landings.
const legacy = (e: Exit) => e.kind !== 'save' && e.kind !== 'return'
const all = [...exits.values()].flat().filter(legacy)

it('links every outer road and court in both directions without the shaft', () => {
  const seen = new Set([galleries[0]!])
  for (const st of seen)
    for (const e of exits.get(st.id) ?? []) {
      if (!legacy(e) || e.kind === 'throne') continue
      const reverse = exits.get(e.to.st.id)?.find((d) => d.key === e.other)
      expect(reverse?.to.st).toBe(st)
      expect(reverse?.other).toBe(e.key)
      seen.add(e.to.st)
    }
  expect(seen.size).toBe(rooms.length + wings.length + galleries.length)
  expect(new Set(vaults.map((s) => s.foes[0]!.kind)).size).toBe(27)
  for (let i = 0; i < 9; i++) expect(vaults.filter((_, n) => giftOf(n) === i)).toHaveLength(3)
})

it('keeps the retreat open and requires three different pairs to take on the guardian', () => {
  const k = newAtlas(),
    r = newRoad(),
    [back, far] = exits.get(vaults[0]!.id)!
  r.landing = back!.key
  expect(barred(back!, k, r)).toBe('')
  expect(barred(far!, k, r)).not.toBe('')
  k.gems = [0]
  expect(barred(far!, k, r)).toBe('')
  const bridge = all.find((e) => e.kind === 'bridge')!
  expect(barred(bridge, k, r)).not.toBe('')
  k.shortcuts = [2]
  expect(barred(bridge, k, r)).toBe('')
  const gate = exits.get(halls[2]!.id)!.find((e) => e.kind === 'boundary')!
  k.marks = [2, 3, 4, 5]
  expect(barred(gate, k, r)).not.toBe('')
  k.marks.push(6, 10)
  expect(barred(gate, k, r)).toBe('')
})

it('walks from the bridge through a breakable wall, kills the Kirin and exits into the far court using only starter inputs', () => {
  const g = above(galleries[0]!, 7, undefined, rules),
    r = g.run!,
    p = r.p,
    road = r.af!.ab!.sin!.road!,
    k = g.af!.ab!.atlas!
  let prev = 0
  const here = () => stageHere({ R: r, P: p })
  let last = '',
    jump = -200
  const visited: string[] = []
  for (let i = 0; i < 6200 && !r.over; i++) {
    const st = here(),
      x = p.x,
      y = st ? p.y - baseOf(st) : 0
    if (last !== st?.id && st) {
      last = st.id
      visited.push(last)
      expect(r.af!.stack.length).toBeLessThanOrEqual(1)
      prev = 0
    }
    let m: number = 0
    const f = r.foes.find((f) => f.tag === 'road' && Math.abs(f.x - x) < 4.3 && Math.abs(f.y - p.y) < 2.4)
    if (!st) m = BIT.down | (i % 36 === 0 ? BIT.jump : 0)
    else if (st.id === 'limbo.transept') {
      m = BIT.left
      if (!road.live?.done && Math.abs(x + 35) < 1.6) m = i % 13 ? 0 : BIT.interact
      if (p.sup && x < -66 && x > -69) jump = i
      if (x < -92 && p.sup) {
        m = BIT.interact
      }
    } else if (st.id === 'walk.0.0') {
      m = BIT.right
      if (
        p.sup &&
        ((x < -34 && x > -37) || (x > -20 && x < -17) || (x > -12 && x < -9) || (x > -7 && x < -4 && y < 14))
      )
        jump = i
      if (x > 0 && y > 15 && !k.fissures?.length) {
        m = i % 14 ? 0 : BIT.strike
      }
      if (x > 2.8 && p.sup && k.fissures?.length) {
        m = BIT.interact
      }
    } else if (st.kind === 'vault') {
      const foe = r.foes.find((q) => q.tag === 'road')
      const dx = (foe?.x ?? 0) - x
      m = Math.abs(dx) > 3.25 || dx * p.face < 0 ? (dx < 0 ? BIT.left : BIT.right) : 0
      if (!foe) m = k.gems?.length || x < 0 ? BIT.right : BIT.left
      if (foe && i % 16 === 0) m |= BIT.strike
      if (k.gems?.length && p.sup && x > 24) m = BIT.interact
    } else if (st.id === 'walk.0.5') {
      m = BIT.right
      if (x > 42.6 && p.sup && y < 2) m = BIT.interact
      else if (x > 37 && y > 1.3) m = BIT.down | (i % 23 === 0 ? BIT.jump : 0)
    } else if (st.id === 'limbo.court5' && p.sup) {
      break
    }
    if (f && p.sup && st?.kind !== 'vault') {
      m = Math.abs(x - f.x) > 3.45 || (f.x - x) * p.face < 0 ? (f.x < x ? BIT.left : BIT.right) : 0
      if (i % 15 === 0) m |= BIT.strike
    }
    if (i === jump || (i - jump < 44 && p.vy > 0)) m |= BIT.jump
    if (p.ledge) m = BIT.down
    step(g, frameFrom(r.tick + 1, m, prev), rules)
    prev = m
  }

  expect(visited).toEqual(['limbo.transept', 'walk.0.0', 'vault.0', 'walk.0.5', 'limbo.court5'])
  expect(road.solved).toContain('limbo.transept')
  expect(road.solved).not.toContain('limbo.court0')
  expect(r.af!.ab!.s.cleared).toEqual([])
  expect(r.af!.stack).toHaveLength(0)
  expect(readKeep(structuredClone(g.af!)).keep?.ab?.atlas).toMatchObject({
    gems: [0],
    fissures: [0],
    crossed: k.crossed,
  })
  expect(checkRun(rules, g.profile, structuredClone(r), g.af).errors).toEqual([])
}, 20000)

// Place the test courier at each threshold in turn to check the real interaction, landing and save.
function exercise(e: Exit, fight: boolean, testVault = false) {
  const st = e.st

  const s = isPassage(st) ? wings[st.c * 6]! : st
  const g = above(s, 7, undefined, rules),
    r = g.run!,
    p = r.p,
    road = r.af!.ab!.sin!.road!,
    k = g.af!.ab!.atlas!
  let prev = 0
  const here = () => stageHere({ R: r, P: p })
  const tick = (m = 0) => {
    const ev = step(g, frameFrom(r.tick + 1, m, prev), rules)
    prev = m
    return ev
  }
  function wait(n: number) {
    for (let i = 0; i < n; i++) tick()
  }
  function aim(x: number, y: number) {
    place(p, x, y + 0.9, 1)
    p.inv = 80
    wait(25)
  }
  for (let i = 0; i < 250 && !here(); i++) tick(BIT.down | (i % 36 === 0 ? BIT.jump : 0))
  if (st.id.startsWith('verse.') || e.to.st.id.startsWith('verse.')) {
    const b = ledger(k)
    b.feats.push(
      'redpost',
      'delivered.0',
      'delivered.1',
      'delivered.2',
      ...Array.from({ length: 9 }, (_, i) => 'verse.' + i),
    )
    if (st.c > 0) road.beaten.push(st.c - 1)
  }
  if (e.x === 26 && e.to.x === 26) ledger(k).feats.push('diverted.' + st.c)
  if (e.to.st.id === 'redpost') ledger(k).feats.push('letter.0')
  if (e.kind === 'bridge') k.shortcuts = Array.from({ length: 110 }, (_, i) => i)
  if (e.kind === 'boundary' && e.to.st.c < st.c) road.beaten.push(e.to.st.c)
  if ((e.kind === 'boundary' && e.to.st.c > st.c) || e.kind === 'throne') {
    if (fight) k.marks = [2 + st.c * 12, 6 + st.c * 12, 10 + st.c * 12]
    else road.beaten.push(st.c)
  }
  if (isPassage(st)) {
    if (e.secret !== undefined) k.fissures = [e.secret]
    if (st.kind === 'vault' && !testVault) k.gems = [e.secret!]
    enterStage(context(rules, g, idle()), st.id)
  }
  aim(e.x, baseOf(st) + e.y)
  if (e.st.id.startsWith('walk.') && e.to.st.id.startsWith('cloister.')) {
    tick(BIT.interact)
    wait(25)
    expect(k.ledger?.feats).toContain('portal.' + st.c)
  }
  if (testVault) {
    for (let i = 0; i < 3800 && !k.gems?.length && !r.over; i++) {
      const foe = r.foes.find((q) => q.tag === 'road')
      const dx = (foe?.x ?? 0) - p.x
      // Keep the same tactic with different weapons by fighting at the edge of the opening stroke.
      const range = rules.moves[r.weapon + '.open']!.reach
      let m: number = Math.abs(dx) > range || dx * p.face < 0 ? (dx < 0 ? BIT.left : BIT.right) : 0
      if (!foe) m = p.x > 0 ? BIT.left : BIT.right
      if (foe && i % 16 === 0) m |= BIT.strike
      if (foe && ((p.sup && Math.abs(p.x) > 17 && Math.abs(p.x) < 20) || (!p.sup && p.vy > 0 && prev & BIT.jump)))
        m |= BIT.jump
      tick(m)
    }
    expect(k.gems, st.id).toEqual([e.secret])
    return
  }

  tick(BIT.interact)
  wait(35)
  if (fight && (e.kind === 'throne' || (e.kind === 'boundary' && e.st.c < e.to.st.c))) {
    expect(r.ord, e.key).toBe(st.c * 5 + 4)
    expect(r.boss, e.key).toBeTruthy()
  } else if (e.kind === 'throne') expect(r.ord).toBe(45)
  else {
    expect(here(), e.key).toBe(e.to.st)
    expect(Math.abs(p.x - e.to.x), e.key).toBeLessThan(2.3)
    expect(Math.abs(p.y - baseOf(e.to.st) - e.to.y), e.key).toBeLessThan(2.1)
    expect(p.sup, e.key).toBeTruthy()
  }
  expect(checkRun(rules, g.profile, structuredClone(r), g.af).errors, e.key).toEqual([])
  expect(readKeep(g.af!).why, e.key).toBe('')
}
it('tests every keeper with starter equipment', () => {
  for (const e of all) if (e.st.kind === 'vault' && e.x < 0) exercise(e, false, true)
}, 40000)
it('lands at paired arches and respects guardian progression', () => {
  const tested = process.env.ALL_COURTS
    ? all
    : all.filter((e) => e.st.c === 0 || e.kind === 'boundary' || e.kind === 'throne')
  for (const e of tested) {
    exercise(e, false)
    if (e.kind === 'boundary' || e.kind === 'throne') exercise(e, true)
  }
}, 120000)
