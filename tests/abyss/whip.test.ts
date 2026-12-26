import { expect, it } from 'vitest'
import { above, C } from '../../tools/road/pilot.ts'
import { galleries } from '../../src/abyss/road/galleries.ts'
import { heavier, tempered } from '../../src/content/feel.ts'
import { BIT, frameFrom, idle } from '../../src/input/frame.ts'
import { box, context, hitBall, hitBox } from '../../src/sim/kit.ts'
import { place } from '../../src/sim/player.ts'
import { step } from '../../src/sim/step.ts'
import { strikeBox, stepAttack } from '../../src/sim/combat.ts'
import { addShot } from '../../src/sim/shots.ts'
import { spawnFoe } from '../../src/sim/foes.ts'
import { checkRun } from '../../src/save/shape.ts'

const rules = tempered(C)
const { strike, heavy, up, down, left, right, jump } = BIT
/** Step off the opening bridge into the first gallery, then use its unobstructed west floor. */
function start(x = -38) {
  const G = above(galleries[0]!, 7, undefined, rules)
  const r = G.run!,
    p = r.p
  let prev = 0
  const run = (mask: number, n = 1) => {
    for (let i = 0; i < n; i++) {
      step(G, frameFrom(r.tick + 1, mask, prev), rules)
      prev = mask
    }
  }
  for (let i = 0; i < 300 && !r.af!.ab!.sin!.road!.live; i++) run(down | (i % 36 === 0 ? jump : 0))
  expect(r.af!.ab!.sin!.road!.live?.id).toBe('limbo.transept')
  r.weapon = 'whip'
  r.af!.s.primary = 'whip'
  G.profile.weapons.push('whip')
  const balcony = x === -86
  place(p, x, balcony ? -9.75 : -19.2, 1)
  p.sup = balcony ? 'rd:11' : 'rd:0'
  r.cam = r.pcam = p.y + 2
  prev = 0
  return { run, G, r, p }
}

it('extends every swing in the live rules exactly once and keeps old recordings on their own rules', () => {
  const old = heavier(C)
  for (const [key, m] of Object.entries(old.moves)) {
    expect(rules.moves[key]!.reach, key).toBeCloseTo(m.reach * (m.weapon === 'whip' ? 1.1 : 1.05))
  }
  expect(tempered(rules)).toBe(rules)
  expect(heavier(C).moves['whip.open']!.reach).toBe(6.38)
  expect(rules.weapons.whip.reach).toBe(7.02)
})

it('locks all eight aim directions on press and keeps the corners outside a diagonal strike', () => {
  for (const x of [-1, 0, 1])
    for (const y of [-1, 0, 1]) {
      if (!x && !y) continue
      const { G, p, run } = start()
      if (y < 0) place(p, -38, -13, 1)
      run(strike | (x < 0 ? left : x ? right : 0) | (y < 0 ? down : y ? up : 0))
      run(0, 4)
      const a = p.atk!
      expect([a.ax || 0, a.ay || 0]).toEqual([x, y])
      const b = strikeBox(context(rules, G, idle()), rules.moves[a.key]!)
      if (x && y) {
        const q = box(p.x + x * 3.5, p.y + y * 3.5, 0.5, 0.5)
        const miss = box(p.x + x * 4.5, p.y + y * 0.5, 0.5, 0.5)
        expect(hitBox(b, q)).toBe(true)
        expect(hitBox(b, miss)).toBe(false)
        expect(hitBall(b, p.x + x * 4.5, p.y + y * 0.5, 0.35)).toBe(false)
      }
    }
})

it('lets a travelling diagonal hit a foe without hitting a second one directly below it', () => {
  const { G, r, p, run } = start()
  run(strike | right | up)
  const s = context(rules, G, idle())
  const add = (height: number) =>
    spawnFoe(s, {
      kind: 'imp',
      tag: 'road',
      x: p.x + 4.75,
      sy: p.y + height - 0.7,
      ord: r.ord,
      seq: 50 + height,
      summon: true,
    })
  const high = add(4),
    low = add(0)
  p.atk!.t = rules.moves[p.atk!.key]!.windup
  stepAttack(s)
  expect(high.hp).toBeLessThan(high.max)
  expect(low.hp).toBe(low.max)
  expect(r.freeze).toBeGreaterThan(0)
})

it('holds a slack chain, flicks it across the body, bats away only fragile shots, and releases without a charge', () => {
  const { G, r, p, run } = start()
  run(strike, 43)
  const a = p.atk!
  const h = a.lash!.links!
  expect(h.length).toBeGreaterThan(8)
  expect(h.at(-1)!.y).toBeLessThan(h[0]!.y)
  const saved = checkRun(rules, G.profile, JSON.parse(JSON.stringify(r)), G.af!)
  expect(saved.errors).toEqual([])
  run(strike | left | up, 45)
  expect(h.at(-1)!.x).toBeLessThan(p.x - 2)
  expect(h.at(-1)!.y).toBeGreaterThan(p.y + 2)
  const s = context(rules, G, frameFrom(r.tick + 1, strike | left | up, strike | left | up))
  const { x, y } = h[7]!
  for (const soft of [true, false])
    addShot(s, { x, y, w: 0.3, h: 0.3, vx: 0, vy: 0, soft, life: 90, form: 'ball', src: 'wisp', art: 'orb', dmg: 1 })
  stepAttack(s)
  expect(r.shots.map((q) => q.soft)).toEqual([false])
  run(0)
  expect(p.atk?.lash?.retract).toBe(1)
  run(0, 21)
  expect(p.atk).toBeNull()
  expect(p.charged).toBe(0)
  run(heavy, 66)
  run(0, 3)
  expect(p.atk?.key).toBe('whip.charge')
})

it('catches a real Twin Bells ring by holding the upward stroke, reels, and carries momentum on release', () => {
  const { p, run } = start(-86)
  run(strike | up, 32)
  expect(p.hook?.id).toBe('rd:h1')
  expect(p.hook?.swing).toBe(true)
  const length = p.hook!.r
  run(strike | up | right, 22)
  expect(p.hook!.r).toBeLessThan(length)
  run(strike | down | right, 17)
  const vx = p.vx
  expect(vx).toBeGreaterThan(0)
  run(0)
  expect(p.hook).toBeNull()
  expect(p.vx).toBeCloseTo(vx)
  const tap = start(-86)
  tap.run(strike | up)
  tap.run(0, 32)
  expect(tap.p.hook).toBeNull()
})
