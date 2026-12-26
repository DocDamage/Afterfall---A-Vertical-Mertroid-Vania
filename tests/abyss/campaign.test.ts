import { expect, it } from 'vitest'
import { abyssContent } from '../../src/abyss/registry.ts'
import { tempered } from '../../src/content/feel.ts'
import { newKeep } from '../../src/afterfall/state.ts'
import { newLife } from '../../src/living/state.ts'
import { newProfile, startRun } from '../../src/meta/profile.ts'
import { newVault } from '../../src/unbound/state.ts'
import { newChart, ordAt, LAST } from '../../src/abyss/state.ts'
import { type GameState } from '../../src/sim/types.ts'
import { context } from '../../src/sim/kit.ts'
import { enterRoom } from '../../src/sim/rooms.ts'
import { frameFrom, idle, BIT } from '../../src/input/frame.ts'
import { step } from '../../src/sim/step.ts'
import { place } from '../../src/sim/player.ts'
import { checkRun } from '../../src/save/shape.ts'
import { readKeep } from '../../src/afterfall/save.ts'
import { applyCommand } from '../../src/meta/commands.ts'
import { ledger } from '../../src/abyss/road/ledger.ts'
import { baseOf } from '../../src/abyss/road/engine.ts'
import {
  ready,
  exits,
  halls,
  visible,
  barred,
  thresholds,
  refuges,
  westSwitch,
  cloisters,
} from '../../src/abyss/road/passages.ts'
import { cross, stageHere, enterStage } from '../../src/abyss/road/road.ts'
import { own } from '../../src/unbound/arsenal.ts'
import { stops } from '../../src/abyss/road/ways.ts'
import { campaignVitality, hurtBoss } from '../../src/sim/boss.ts'
import { COMBO_LIMIT, recordCombo, bestCombo } from '../../src/living/kit/world.ts'
import { checkLive } from '../../src/living/save.ts'
const C = tempered(abyssContent())
function world() {
  const G: GameState = {
    profile: newProfile(),
    af: { ...newKeep(), lw: newLife(true), ub: newVault(true), ab: newChart(true) },
    run: null,
  }
  startRun(C, G, {
    id: 'campaign',
    seed: 17,
    mode: 'campaign',
    start: 0,
    af: { gravity: true, road: true, giants: true, tuning: 3, spine: true },
  })
  const R = G.run!,
    k = G.af!.ab!.atlas!,
    r = R.af!.ab!.sin!.road!
  const ctx = () => context(C, G, idle())
  const tick = (n = 1, input = 0) => {
    for (let t = 0; t < n; t++) step(G, frameFrom(G.run!.tick + 1, input, t ? input : 0), C)
  }
  tick(25)
  return { G, R, k, r, ctx, tick }
}
it('accepts long campaigns and keeps frequent chains when combo history fills up', () => {
  const { R } = world()
  const live = R.af!.lw!
  const chain = 'scythe.rush|scythe.rush|scythe.finish'
  for (let i = 0; i < 8; i++) recordCombo(live.run, chain)
  for (let i = 1; i <= COMBO_LIMIT; i++) recordCombo(live.run, 'whip.u' + i + '|scythe.rush|scythe.finish')
  expect(Object.keys(live.run.combos).length).toBeGreaterThan(814)
  expect(Object.keys(live.run.combos).length).toBeLessThanOrEqual(COMBO_LIMIT)
  expect(bestCombo(live.run)).toBe(chain)
  expect(checkLive(JSON.parse(JSON.stringify(live)))).toEqual([])
  live.run.combos[chain] = -1
  expect(checkLive(live)).not.toEqual([])
})
it('limits return trips to cleared circles and advances each chapel destination only after collection', () => {
  const { G, r, k } = world()
  r.far.row = 1400
  expect(stops(G).some((s) => s.kind === 'relic' || s.kind === 'story' || s.kind === 'passage')).toBe(false)
  r.beaten.push(0, 1)
  r.solved.push('limbo.nave', 'limbo.procession')
  k.stops.push(10)
  expect(
    stops(G)
      .filter((s) => s.kind === 'lift')
      .map((s) => s.c),
  ).toEqual([0, 1])
  expect(
    stops(G)
      .filter((s) => s.kind === 'story' || s.kind === 'passage')
      .map((s) => s.id),
  ).toEqual(['limbo.nave', 'limbo.procession'])
  const relics = () => stops(G).filter((s) => s.kind === 'relic')
  expect(relics().map((s) => s.c)).toEqual([0, 1])
  const first = relics()[0]!.row!
  G.af!.ab!.chapels.push(first)
  expect(relics()[0]!.row).toBeGreaterThan(first)
})
it('can reload a relic paired with the previous primary as its reserve', () => {
  const { G } = world()
  G.af!.ub!.keys.push(22)
  expect(applyCommand(G, { type: 'af', do: 'slots', primary: 'scythe', reserve: 'whip' }, C).ok).toBe(true)
  expect(applyCommand(G, { type: 'af', do: 'slots', primary: 'letter', reserve: 'scythe' }, C).ok).toBe(true)
  expect(G.af!.primary).toBe('')
  for (const primary of ['', 'scythe']) {
    const restored = readKeep({ ...structuredClone(G.af!), primary }).keep
    expect(restored?.ub?.first).toBe('letter')
    expect(restored?.primary).toBe('')
    expect(restored?.reserve).toBe('scythe')
  }
})
it('starts with a whip, a single backup and no run management', () => {
  const { G, R, ctx, tick } = world()
  expect(own(G)).toContain('whip')
  expect(R.af!.s.reserve).toBe('whip')
  expect(R.af!.ab!.s.gate).toBe(LAST)
  expect(JSON.parse(R.check!).run.check).toBeNull()
  for (const act of ['craft', 'gift', 'vow', 'hunt', 'trial'] as const)
    expect(applyCommand(G, { type: 'af', do: 'abyss', act, n: 0 }, C).ok).toBe(false)
  const backup = R.check
  enterStage(ctx(), 'walk.0.0')
  tick(60)
  expect(R.check).toBe(backup)
  expect(G.profile.echo).toBeNull()
})
for (let c = 0; c < 9; c++) {
  it('saves and returns through all four red arches in circle ' + (c + 1), () => {
    const chapel = refuges[c]!
    const returns = exits.get(chapel.id)!
    expect(returns).toHaveLength(4)
    for (const back of returns) {
      const { R, k, ctx, tick } = world()
      const st = back.to.st
      if (halls.includes(st)) enterStage(ctx(), st.id)
      else {
        R.af!.ab!.from = st.first
        enterRoom(ctx(), ordAt(st.first), true)
      }
      const approach = (x: number) => {
        place(R.p, x, baseOf(stageHere(ctx())!) + 1, 1)
        R.hold = 0
        R.cam = R.pcam = R.p.y
        tick(20)
        tick(1, BIT.interact)
        tick(20)
      }
      const door = exits.get(st.id)!.find((e) => e.key === back.other)!
      const saved = R.check
      expect(stageHere(ctx())).toBe(st)
      approach(door.x)
      expect(stageHere(ctx())?.id, st.id).toBe(chapel.id)
      expect(R.check).not.toBe(saved)
      expect(returns.filter((e) => visible(e, k)).map((e) => e.key)).toEqual([back.key])
      approach(back.x)
      expect(stageHere(ctx())?.id).toBe(st.id)
    }
  })
  it('has a working two-sided guardian gate in circle ' + (c + 1), () => {
    const { R, k, r, ctx, tick } = world()
    const st = thresholds[c]!
    R.af!.ab!.from = st.first
    enterRoom(ctx(), ordAt(st.first), true)
    place(R.p, 4, baseOf(st) + 1, 1)
    R.hold = 0
    tick(4)
    expect(stageHere(ctx())).toBe(st)
    expect(r.live?.done).toBe(false)
    const arch = exits.get(st.id)!.find((e) => e.kind === 'return')!
    expect(visible(arch, k)).toBe(true)
    expect(cross(ctx(), arch)).toBe(true)
    tick(20)
    const west = halls[6 * c + 2]!
    expect(stageHere(ctx())).toBe(west)
    const i = west.switches.findIndex((_, i) => westSwitch(west, i))
    expect(i).toBeGreaterThanOrEqual(0)
    const q = west.switches[i]!
    place(R.p, q.x - 1.25, baseOf(west) + q.y - 0.2, 1)
    R.p.face = 1
    tick(1, BIT.strike)
    tick(24)
    expect(k.journey!.west).toContain(c)
    expect(ready(k, c)).toBe(false)
    const door = exits.get(west.id)!.find((e) => e.other === arch.key)!
    expect(barred(door, k, r)).toBe('')
    expect(cross(ctx(), door)).toBe(true)
    tick(20)
    expect(r.live?.done).toBe(false)
    const east = exits.get(st.id)!.find((e) => e.kind === 'return' && e.x > 0)!
    expect(cross(ctx(), east)).toBe(true)
    tick(20)
    const entrance = exits.get(east.to.st.id)!.find((e) => e.to.st === cloisters[c])!
    expect(cross(ctx(), entrance)).toBe(true)
    tick(20)
    place(R.p, -1, baseOf(cloisters[c]!) + 1, 1)
    tick(3)
    const warden = R.foes.find((f) => f.tag === 'road')!
    expect(warden).toBeDefined()
    C.x!.slain!(ctx(), warden)
    expect(ready(k, c)).toBe(true)
    expect(
      cross(
        ctx(),
        exits.get(cloisters[c]!.id)!.find((e) => e.other === entrance.key)!,
      ),
    ).toBe(true)
    tick(20)
    expect(
      cross(
        ctx(),
        exits.get(east.to.st.id)!.find((e) => e.other === east.key)!,
      ),
    ).toBe(true)
    tick(20)
    expect(r.live?.done).toBe(true)
    expect(r.solved).toContain(st.id)
    place(R.p, 0, baseOf(st) + 1, 1)
    for (let t = 0; t < 320 && R.ord !== 4 + 5 * c; t++) tick(1, BIT.down | (t % 36 === 0 ? BIT.jump : 0))
    expect(R.ord).toBe(4 + 5 * c)
    expect(R.boss?.max).toBe(campaignVitality[c])
    const b = R.boss!
    b.mode = 'tell'
    const before = b.hp
    hurtBoss(ctx(), 100, 0, 0)
    expect(before - b.hp).toBe(80)
    b.mode = 'recover'
    hurtBoss(ctx(), 100, 0, 0)
    expect(before - b.hp).toBe(208)
    expect(JSON.parse(R.check!).run.ord).toBe(0)
  })
  it('lets the courier cross a cleared gate and drop deliberately in circle ' + (c + 1), () => {
    const { R, k, r, ctx, tick } = world()
    const st = thresholds[c]!
    r.solved.push(st.id)
    r.beaten.push(c)
    k.journey!.west.push(c)
    ledger(k).feats.push('cloister.' + c)
    R.af!.ab!.from = st.first
    enterRoom(ctx(), ordAt(st.first), true)
    R.hold = 0
    place(R.p, 0, baseOf(st) + 1, 1)
    tick(80)
    expect(stageHere(ctx())).toBe(st)
    expect(R.p.sup).toBeTruthy()
    tick(1, BIT.down | BIT.jump)
    tick(120, BIT.down)
    expect(stageHere(ctx())).not.toBe(st)
    expect(R.boss).toBeNull()
  })
  it('restores inventory, map and exact exit of save room ' + (c + 1), () => {
    const { R, k, G, r, ctx, tick } = world()
    const st = halls[c * 6 + 2]!
    enterStage(ctx(), st.id)
    tick(20)
    const door = exits.get(st.id)!.find((e) => e.kind === 'save')!
    ledger(k).xp = 85
    expect(cross(ctx(), door)).toBe(true)
    tick(28)
    expect(stageHere(ctx())).toBe(refuges[c])
    expect(r.saveRoom).toBe(refuges[c]!.name)
    expect(
      stops(G)
        .filter((q) => q.kind === 'chapel')
        .map((q) => q.n),
    ).toEqual([80 + c])
    expect(applyCommand(G, { type: 'af', do: 'abyss', act: 'travel', n: 80 + ((c + 1) % 9) }, C).ok).toBe(false)
    expect(applyCommand(G, { type: 'af', do: 'abyss', act: 'travel', n: 80 + c }, C).ok).toBe(true)
    tick(26)
    expect(stageHere(ctx())).toBe(refuges[c])
    expect(readKeep(structuredClone(G.af!)).keep?.ab?.atlas?.journey?.shrines).toEqual([refuges[c]!.id])
    expect(checkRun(C, G.profile, structuredClone(R), G.af).errors).toEqual([])
    const back = exits.get(refuges[c]!.id)!.filter((e) => visible(e, k))
    expect(back.map((e) => e.other)).toEqual([door.key])
    const saved = R.check
    expect(cross(ctx(), back[0]!)).toBe(true)
    tick(20)
    ledger(k).xp = 300
    k.gems = [7]
    k.journey!.west.push(c)
    G.profile.weapons = ['scythe']
    tick()
    expect(R.check).toBe(saved)
    R.over = 'dead'
    expect(applyCommand(G, { type: 'phase' }, C).ok).toBe(true)
    expect(stageHere(ctx())).toBe(refuges[c])
    const restored = G.af!.ab!.atlas!
    expect(restored.ledger!.xp).toBe(85)
    expect(restored.journey!.west).toEqual([])
    expect(restored.gems).toBeUndefined()
    expect(G.profile.weapons).toContain('whip')
    expect(G.run!.check).toBe(saved)
  })
}
