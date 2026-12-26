import { it, expect } from 'vitest'
import { above, C } from '../../tools/road/pilot.ts'
import { tempered } from '../../src/content/feel.ts'
import { halls, cloisters, vaults } from '../../src/abyss/road/passages.ts'
import { nativeFall, fallFile, returnFilesFor } from '../../src/view/returns.ts'
import { MOON, heightOf, pattern, returned, returnOf, wardens, wardenTick } from '../../src/abyss/road/returns.ts'
import { visitor } from '../../src/abyss/road/visitors.ts'
import { atlasSchema } from '../../src/abyss/road/state.ts'
import { baseOf } from '../../src/abyss/road/engine.ts'
import type { Stage } from '../../src/abyss/road/types.ts'
import { idle } from '../../src/input/frame.ts'
import { targetBox } from '../../src/sim/foes.ts'
import { step } from '../../src/sim/step.ts'
import { context } from '../../src/sim/kit.ts'
import { place } from '../../src/sim/player.ts'
import { defend, type Contact, hitFoe } from '../../src/sim/combat.ts'
import { checkRun } from '../../src/save/shape.ts'
import { depthOf, travel } from '../../src/view/depth.ts'
import { outerProgress } from '../../src/ui/routes.ts'
import { newAtlas } from '../../src/abyss/road/state.ts'
import frames from '../../src/view/returns.json' with { type: 'json' }

const rules = tempered(C)
const visit = (s: Stage, x: number, h: number) => {
  const G = above(s, 7, undefined, rules),
    r = G.run!,
    y = baseOf(s) + h + 0.9
  place(r.p, x, y, 1)
  r.cam = r.pcam = y + 1
  r.p.inv = 240
  const tick = () => step(G, idle(), rules)
  for (let i = 0; i < 14; i++) tick()
  return { G, r, k: G.af!.ab!.atlas!, ctx: () => context(rules, G, idle()), tick }
}
const guardians = [...cloisters, ...vaults].filter((s) => returned(s.id, 0) !== undefined)
it.each(guardians)('plays both warden strikes and pays the original reward in $id', (s) => {
  const { G, r, ctx, tick } = visit(s, -4, 0)
  const f = r.foes.find((f) => f.tag === 'road' && f.seq === 0)!
  expect(f).toBeDefined()
  const who = returnOf(ctx(), f)!
  const box = targetBox(ctx(), f)
  expect(box.y0).toBeCloseTo(f.sy)
  expect(box.y1 - box.y0).toBeCloseTo(heightOf(who))
  const patterns = new Set<string>()
  let saved = false
  for (let i = 0; i < 550 && patterns.size < 2; i++) {
    r.p.inv = 240
    tick()
    if (f.mode === 'act') {
      patterns.add(pattern(who, f).style)
      if (!saved) {
        expect(checkRun(rules, G.profile, structuredClone(r), G.af).errors).toEqual([])
        saved = true
      }
    }
  }
  expect(patterns.size).toBe(2)
  const area = pattern(who, f).boxes[0]!
  place(r.p, (area.x0 + area.x1) / 2, area.y0 + 0.8, 1)
  r.p.parryT = 15
  r.p.inv = 0
  const contacts: Contact[] = []
  wardenTick(ctx(), f, contacts)
  const hp = r.hp
  defend(ctx(), contacts)
  expect(f.mode).toBe('stagger')
  expect(r.hp).toBe(hp)
  const killingBlow = ctx()
  hitFoe(killingBlow, f, f.max * 2, { soul: 0, reso: false })
  expect(r.foes).not.toContain(f)
  expect(killingBlow.ev.find((e) => e.kind === 'kill')?.fallen).toMatchObject({ guest: who, face: f.face, floor: f.sy })
  for (let i = 0; i < 3; i++) tick()
  expect(r.af!.ab!.sin!.road!.live!.v[s.foes[0]!.opens!]).toBe(1)
})
it('places every visitor on a safe landing and remembers a single reward', () => {
  const met = new Set<number>()
  for (const s of halls) {
    const v = visitor(s)
    if (!v) continue
    const { k, tick } = visit(s, v.x, v.y)
    const b = k.ledger!
    expect(b.visitors, s.id).toContain(s.id)
    expect(b.xp).toBe(18)
    for (let i = 0; i < 16; i++) tick()
    expect(b.xp).toBe(18)
    expect(atlasSchema.parse(k).ledger!.visitors).toEqual([s.id])
    met.add(v.i)
  }
  expect(met.size).toBe(36)
})
it('counts only rooms in the selected district without revealing other districts', () => {
  const atlas = newAtlas()
  atlas.routes = { 'walk.0.0.0': 1, 'walk.0.0.1': 2 }
  const limbo = outerProgress(atlas, 0)
  expect(limbo).toBeGreaterThan(outerProgress(atlas))
  expect(outerProgress(atlas, 1)).toBe(0)
  atlas.routes['walk.1.0.1'] = 2
  expect(outerProgress(atlas, 1)).toBeGreaterThan(0)
  expect(outerProgress(atlas, 0)).toBe(limbo)
})
it('uses the supplied cast and preserves each animation pivot', () => {
  expect(guardians.length).toBe(wardens.length)
  expect(new Set(halls.flatMap((s) => [returned(s.id, 0), returned(s.id, 2)])).size).toBe(15)
  expect(frames).toHaveLength(66)
  for (const [, , high, clips] of frames as [number, number, number, number[][][]][]) {
    expect(high).toBeGreaterThan(0)
    expect(clips[0]!.length).toBeGreaterThan(0)
    for (const clip of clips)
      for (const [page, x, y, w, h] of clip) {
        expect(page!).toBeLessThan(6)
        expect(x! + w!).toBeLessThan(2048)
        expect(y! + h!).toBeLessThan(2048)
      }
  }
})
it('keeps paintings inside their bleed on reversals, including reduced motion', () => {
  for (const x of [0, 1, 20, 47, 77, 104, 1000])
    for (const bleed of [0, 0.1, 0.5, 2, 8, 15])
      for (const rate of [0.03, 0.08, 0.14]) {
        const d = travel(x, rate, bleed, 1)
        expect(Math.abs(d)).toBeLessThanOrEqual(Math.max(0, bleed - 0.25))
        expect(travel(-x, rate, bleed, 1)).toBeCloseTo(-d)
        expect(travel(x, rate, bleed, depthOf({ calm: true, parallax: 100 }))).toBe(0)
        expect(travel(x, rate, bleed, depthOf({ calm: false, parallax: 0 }))).toBe(0)
      }
})

it('loads the skull and timed death sheets only in their own rooms', () => {
  expect(returned('vault.2', 0)).toBe(MOON)
  expect(heightOf(MOON)).toBeGreaterThan(10)
  expect(returnFilesFor('rd.vault.2')).toContain('road/moon.png')
  expect(returnFilesFor('rd.cloister.0')).not.toContain('road/moon.png')
  for (const i of [0, 1, 2, 3, 4, 7, 8]) {
    const clip = nativeFall(i)!
    expect(clip.delays.length).toBeGreaterThan(30)
    expect(clip.delays.every((t) => t > 0)).toBe(true)
    expect(returnFilesFor('rd.cloister.' + i)).toContain(fallFile(i))
    expect(returnFilesFor('rd.vault.2')).not.toContain(fallFile(i))
  }
})
