import { it, expect } from 'vitest'
import { above, C } from '../../tools/road/pilot.ts'
import { tempered } from '../../src/content/feel.ts'
import { galleries } from '../../src/abyss/road/galleries.ts'
import { unwritten, barred, halls, cloisters, redpost, exits, visible } from '../../src/abyss/road/passages.ts'
import { epilogue, closed } from '../../src/abyss/road/mail.ts'
import { techniques, technique } from '../../src/abyss/road/techniques.ts'
import { ledger, level, enchant } from '../../src/abyss/road/ledger.ts'
import { apply } from '../../src/abyss/commands.ts'
import { BIT, frameFrom, idle } from '../../src/input/frame.ts'
import { step } from '../../src/sim/step.ts'
import { context } from '../../src/sim/kit.ts'
import { place } from '../../src/sim/player.ts'
import { hitFoe } from '../../src/sim/combat.ts'
import { enterStage, stageHere } from '../../src/abyss/road/road.ts'
import { baseOf } from '../../src/abyss/road/engine.ts'
import { checkRun } from '../../src/save/shape.ts'
import { readKeep } from '../../src/afterfall/save.ts'
import type { Stage } from '../../src/abyss/road/types.ts'
import { atlasSchema } from '../../src/abyss/road/state.ts'
const rules = tempered(C)
it('keeps sealed decisions at the correct address and writes consequences to the save', () => {
  const { g, r, go, k, state, stand } = start(halls[0]!, 20, 10)
  const send = (id: string, n = 0) => apply(g, { type: 'af', do: 'abyss', act: 'mail', id, n }, rules).ok
  expect(send('delivered')).toBe(false)
  expect(send('open')).toBe(true)
  expect(send('open')).toBe(false)
  expect(send('burned', 4)).toBe(false)
  expect(enterStage(state(), halls[2]!.id)).toBe(true)
  stand(halls[2]!, 10, 10)
  expect(send('delivered')).toBe(true)
  expect(send('burned')).toBe(false)
  go(0, 5)
  const b = ledger(k)
  expect(closed(b)).toBe(1)
  expect(b.feats).toContain('portal.0')
  expect(epilogue(b)).toContain('1 letter')
  expect(readKeep(g.af!).why).toBe('')
  expect(checkRun(rules, g.profile, structuredClone(r), g.af).errors).toEqual([])
})
it('hides the margin until three choices and the Postmaster, then makes all nine victories permanent', () => {
  const { g, r, k, go, state, stand } = start(redpost, -6, 0)
  const b = ledger(k),
    road = r.af!.ab!.sin!.road!
  const e = exits.get(redpost.id)!.find((q) => q.to.st === unwritten[0])!
  expect(visible(e, k)).toBe(false)
  b.feats.push('delivered.0', 'burned.1', 'diverted.2')
  expect(visible(e, k)).toBe(false)
  hitFoe(
    state(),
    r.foes.find((q) => q.tag === 'road')!,
    10000,
    { soul: 0, reso: false },
  )
  expect(visible(e, k)).toBe(true)
  for (const room of unwritten) {
    expect(enterStage(state(), room.id)).toBe(true)
    stand(room, -5, 0)
    const gate = exits.get(room.id)!.find((q) => q.x > 0)!
    expect(barred(gate, k, road)).toContain('keeper')
    go(0, 128)
    const f = r.foes.find((q) => q.tag === 'road' && q.seq === 0)!
    expect(f, room.id).toBeDefined()
    hitFoe(state(), f, f.hp, { soul: 0, reso: false })
    expect(b.feats).toContain(room.id)
    expect(readKeep(g.af!).why, room.id).toBe('')
    expect(checkRun(rules, g.profile, structuredClone(r), g.af).errors, room.id).toEqual([])
    expect(enterStage(state(), room.id)).toBe(true)
    stand(room, -5, 0)
    expect(r.foes.some((q) => q.seq === 0 && q.tag === 'road')).toBe(false)
  }
  expect(epilogue(b)).toContain('white margin')
})
it('can execute all 24 mastery actions and save their effects', () => {
  expect(Object.keys(techniques)).toHaveLength(24)
  for (const w of Object.keys(techniques) as (keyof typeof techniques)[]) {
    const { r, state, g } = start(halls[0]!, -15, 0)
    r.weapon = w
    technique(state(), r.af!.ab!.sin!.road!)
    expect(Number.isFinite(r.p.vy), w).toBe(true)
    expect(readKeep(g.af!).why, w).toBe('')
  }
})
it('lets an ordinary light attack connect with every named keeper and provoke a reaction', () => {
  for (const s of [redpost, unwritten[0]!, unwritten[1]!, unwritten[4]!, unwritten[6]!, unwritten[8]!]) {
    const { r, p, go } = start(s, -2.7, 0)
    const f = r.foes.find((q) => q.tag === 'road' && q.seq === 0)!
    const initial = f.hp
    if (s === unwritten[1]) {
      // The widow has fled to the intact west portrait. Follow her to its frame.
      expect(f.x).toBe(-13)
      for (let t = 0; t < 180 && p.x - f.x > 2.7; t++) go(BIT.left)
      expect(p.x - f.x).toBeLessThan(3)
    } else p.face = 1
    go(BIT.strike)
    go(0, 48)
    expect(f.hp, s.id).toBeLessThan(initial)
  }
})
it('requires the motion and six kills for a mastered attack, then observes its cooldown', () => {
  const { r, go, k } = start(halls[0]!, 26, 10)
  const b = ledger(k),
    road = r.af!.ab!.sin!.road!
  b.mastery[r.weapon] = 5
  const strike = () => {
    go(BIT.down, 3)
    go(BIT.right | BIT.strike)
    go(0, 12)
  }
  strike()
  expect(road.artUntil).toBeUndefined()
  b.mastery[r.weapon] = 6
  go(0, 65)
  strike()
  const end = road.artUntil
  expect(end).toBeGreaterThan(r.act)
  strike()
  expect(road.artUntil).toBe(end)
})
function start(s: Stage, x: number, y: number) {
  const g = above(galleries[0]!, 7, undefined, rules),
    r = g.run!,
    p = r.p
  let prev = 0
  function go(m = 0, n = 1) {
    while (n-- > 0) {
      step(g, frameFrom(r.tick + 1, m, prev), rules)
      prev = m
    }
  }
  for (let i = 0; i < 300 && !r.af!.ab!.sin!.road!.live; i++) go(BIT.down | (i % 36 === 0 ? BIT.jump : 0))
  expect(enterStage(context(rules, g, idle()), s.id)).toBe(true)
  function stand(s: Stage, x: number, y: number) {
    place(p, x, baseOf(s) + y + 0.9, 1)
    p.face = 1
    p.inv = 240
    r.cam = r.pcam = p.y + 1
    go(0, 32)
  }
  stand(s, x, y)
  const k = g.af!.ab!.atlas!
  const cmd = (act: 'adorn' | 'hero' | 'pin', id: string, n = 0) =>
    apply(g, { type: 'af', do: 'abyss', act, id, n }, rules)
  return { g, r, p, go, k, stand, cmd, here: () => stageHere({ R: r, P: p }), state: () => context(rules, g, idle()) }
}
it('walks through the high arch, settling inside the next room without a second crossing', () => {
  const { go, here, p } = start(halls[0]!, 39, 10)
  go(BIT.right, 72)
  expect(here()).toBe(halls[1])
  expect(p.x).toBeLessThan(-30)
})
it('keeps facing while stepping away and crouches on the lower shelf', () => {
  const { go, p } = start(halls[0]!, 26, 10)
  go(BIT.down)
  expect(p.small).toBe(true)
  go(BIT.stride, 4)
  expect(p.dash?.back).toBe(true)
  expect(p.face).toBe(1)
  expect(p.x).toBeLessThan(26)
})
it('lets Ember recover the return address, defeat the postmaster and share the seal after reload', () => {
  const s = cloisters[0]!,
    door = exits.get(s.id)!.find((e) => e.to.st === redpost)!
  const { go, here, k, cmd, stand, state, r, g } = start(s, 23, 10)
  expect(visible(door, k)).toBe(false)
  expect(cmd('hero', 'ember').ok).toBe(true)
  go(BIT.interact)
  expect(visible(door, k)).toBe(true)
  stand(s, door.x, 10)
  go(BIT.interact)
  go(0, 30)
  expect(here()).toBe(redpost)
  stand(redpost, -6, 0)
  const warden = r.foes.find((f) => f.tag === 'road')!
  expect(warden).toBeDefined()
  hitFoe(state(), warden, warden.hp, { soul: 0, reso: false })
  expect(ledger(k).bag).toContain('seal')
  expect(level(ledger(k).xp)).toBeGreaterThan(1)
  expect(cmd('adorn', 'seal', 1).ok).toBe(false)
  expect(cmd('adorn', 'seal', 4).ok).toBe(true)
  expect(cmd('pin', 'redpost.0.1').ok).toBe(true)
  const saved = atlasSchema.parse(JSON.parse(JSON.stringify(k)))
  expect(saved.ledger?.worn[4]).toBe('seal')
  expect(saved.ledger?.hero).toBe('ember')
  expect(saved.ledger?.pins).toContain('redpost.0.1')
  expect(cmd('hero', 'courier').ok).toBe(true)
  expect(visible(door, k)).toBe(true)
  expect(checkRun(rules, g.profile, structuredClone(r), g.af).errors).toEqual([])
  expect(readKeep(g.af!).why).toBe('')
})
it('applies both signets and keeps the clean-hit seal independent of life drain', () => {
  const { r, k, cmd, state, p } = start(halls[0]!, 26, 10)
  const b = ledger(k)
  b.bag = ['r0', 'r3', 'fang', 'seal']
  cmd('adorn', 'r0', 4)
  cmd('adorn', 'r3', 5)
  cmd('adorn', 'fang', 0)
  const foe = r.foes[0]!
  r.soul = 0
  r.hp = 1
  enchant(state(), foe, 10)!.landed()
  expect(r.soul).toBe(3)
  expect(r.af!.ab!.sin!.road!.echoes?.[0]?.damage).toBeGreaterThan(0)
  expect(r.hp).toBe(2)
  r.act += 48
  cmd('adorn', 'seal', 4)
  p.air = 0
  enchant(state(), foe, 10)!.landed()
  expect(r.hp).toBe(2)
  expect(p.air).toBeGreaterThan(0)
  expect(r.soul).toBe(6)
})
