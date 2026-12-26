import { it, expect } from 'vitest'
import { delivery } from '../../src/ui/performance.ts'
import { Siege, type Fight, fallTicks } from '../../src/abyss/road/siege.ts'
import {
  chapters,
  conversations,
  scriptById,
  voice,
  pageOf,
  offered,
  canTalk,
  chapterKey,
} from '../../src/abyss/road/war.ts'
import { atlasSchema, newAtlas } from '../../src/abyss/road/state.ts'
import { emptyLedger } from '../../src/abyss/road/ledger.ts'
import { epilogue, freePair, savedPairs } from '../../src/abyss/road/rescue.ts'
import { BIT, frameFrom } from '../../src/input/frame.ts'
import { above } from '../../tools/road/pilot.ts'
import { galleries } from '../../src/abyss/road/galleries.ts'

it('can remember every scene and both kinds of conversation across the entire route', () => {
  expect(conversations).toHaveLength(89)
  expect(scriptById.size).toBe(chapters.length + conversations.length)
  const k = newAtlas()
  for (let i = 0; i < 12; i++) {
    const set = conversations.filter((line) => pageOf(line.id) === i)
    expect(set.some((line) => line.id.includes('-R'))).toBe(true)
    expect(set.some((line) => line.id.includes('-S'))).toBe(true)
  }
  for (const script of scriptById.values()) {
    for (const line of script.lines) expect(line[0] === '*' || !!voice[line[0]!], line).toBe(true)
  }
  expect(offered(k, '09-S2')).toBe(false)
  expect(offered(k, '05-R5', true)).toBe(false)
  k.heard = [chapterKey(9), chapterKey(5)]
  expect(offered(k, '09-S2')).toBe(true)
  expect(offered(k, '05-R5', true)).toBe(true)
  expect(offered(k, '05-R1', true)).toBe(false)
  expect(offered(k, '11-S4')).toBe(false)
  k.heard = [...scriptById.keys()]
  expect(atlasSchema.parse(k).heard).toEqual(k.heard)
})

it('holds conversation during a stun, a menu or combat', () => {
  const r = above(galleries[0]!).run!
  r.foes = []
  r.shots = []
  r.hold = 0
  r.freeze = 0
  r.p.stun = 0
  r.af!.ab!.sin!.combat = 0
  expect(canTalk(r)).toBe(true)
  r.p.stun = 1
  expect(canTalk(r)).toBe(false)
  r.p.stun = 0
  r.af!.ab!.sin!.combat = 1
  expect(canTalk(r)).toBe(false)
  r.af!.ab!.sin!.combat = 0
  r.freeze = 1
  expect(canTalk(r)).toBe(false)
})

it('rescues each pair once and grants the matching route and a return in the finale', () => {
  const b = emptyLedger()
  for (let i = 0; i < 9; i++) {
    expect(freePair(b, i)).toBe(true)
    expect(freePair(b, i)).toBe(false)
    expect(b.feats).toContain('portal.' + i)
  }
  expect(savedPairs(b)).toHaveLength(9)
  expect(epilogue(b)).toContain('All nine')
  const m = new Siege('bell', savedPairs(b).length)
  m.hp = 3
  for (let t = 0; t < 240; t++) m.step(frameFrom(t, BIT.parry, 0))
  expect(m.aided).toBe(1)
  expect(m.hp).toBe(4)
})
for (const kind of ['bridge', 'gun', 'bell'] as Fight[])
  it('can complete the ' + kind + ' with movement, swap and combat inputs', () => {
    const m = new Siege(kind)
    let was = 0
    for (let t = 0; t < 3000 && !m.done && m.hp; t++) {
      let keys = 0,
        target = m.x
      if (kind === 'bridge') {
        if (!m.stage) m.swap()
        target = m.enemies[0]?.x ?? 1460
        keys = BIT.strike
      } else if (kind === 'gun') {
        if (m.stage === 1 && m.ember) m.swap()
        target = m.stage === 0 ? 480 : (m.enemies[0]?.x ?? 1260)
        keys = m.ember ? BIT.strike : BIT.art
      } else if (m.ready) m.swap()
      else if (m.latch === 0) {
        if (!m.ember) m.swap()
        target = m.ring
        keys = BIT.strike
      } else if (m.latch === 1) {
        if (m.ember) m.swap()
        keys = BIT.parry
      } else keys = BIT.hook
      if (Math.abs(m.x - target) > 54) keys |= m.x > target ? BIT.left : BIT.right
      m.step(frameFrom(t, keys, was))
      was = keys
    }
    expect(m.hp).toBeGreaterThan(0)
    expect(m.done).toBe(true)
    if (kind === 'bell') expect(m.floor).toBe(990)
  })

it.each(['bridge', 'gun'] as const)('removes %s combatants from combat while the last death plays', (kind) => {
  const m = new Siege(kind)
  if (kind === 'bridge') m.swap()
  m.x = 1420
  for (const e of m.enemies) {
    e.x = m.x + 30
    e.hp = 1
  }
  const cast = m.enemies.map((e) => e.kind)
  for (let i = 0; i < 6; i++) m.step(frameFrom(i, BIT.strike, i ? BIT.strike : 0))
  expect(m.enemies).toHaveLength(0)
  expect(m.fallen.map((e) => e.kind)).toEqual(cast)
  for (let i = 1; i < fallTicks; i++) m.step(frameFrom(i + 6, 0, 0))
  expect(m.done).toBe(false)
  expect(m.fallen).toHaveLength(cast.length)
  m.step(frameFrom(m.tick + 1, 0, 0))
  expect(m.fallen).toHaveLength(0)
  expect(m.done).toBe(kind === 'bridge')
})
it('articulates syllables, settles on punctuation and stops when the line ends', () => {
  expect(delivery('Kit?', 0.12).lift).toBeLessThan(0)
  expect(delivery('Kit. Here.', 0.41).open).toBeCloseTo(0)
  expect(delivery('Kit. Here.', 0.74).open).toBeGreaterThan(0.4)
  expect(delivery('Kit. Here.', 3)).toMatchObject({ open: 0, speaking: false })
  const poses = Array.from({ length: 30 }, (_, i) => delivery('Then I’ll come and find you.', i / 30).open.toFixed(3))
  expect(new Set(poses).size).toBeGreaterThan(20)
})
