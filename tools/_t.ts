import { fullContent } from '../src/afterfall/registry.ts'
import { newDrill } from '../src/afterfall/modes.ts'
import { jobs } from './after-witness.ts'
import { solve, type Node } from '../src/world/prover.ts'
const C = fullContent()
const id = process.argv[2]!
const G = jobs().find((j) => j.id === id)!.make()
void newDrill
const max = G.run!.boss!.max
let d = 0
const t0 = Date.now()
solve(C, { G, prior: 0, parent: null, segs: [], score: 0, hurt: 0, key: '' } as Node, {
  name: '', fight: true, limit: 260, done: (g) => g.run!.boss?.mode === 'dead',
  score: (g) => { const r = g.run!, o = r.boss!; return (o.hp / max) * 200 + Math.max(0, Math.abs(o.x - r.p.x) - 2.5) * 0.3 + Math.abs(o.y - r.p.y) * 0.1 + r.af!.tally.deaths * 1e5 - r.soul * 0.02 },
}, 16, 10, (n) => {
  if (d++ % 12) return
  const r = n.G.run!, b = r.boss!, h = r.af!.hb!
  console.log(r.tick, 'score', n.score.toFixed(0), 'hp', r.hp, 'boss', b.hp, b.mode, h.key, h.mode, h.t, 'bx', b.x.toFixed(1), (b.y - b.by).toFixed(1), 'p', r.p.x.toFixed(1), (r.p.y - b.by).toFixed(1), r.p.atk?.key ?? '', r.p.stun, 'foes', r.foes.length)
})
console.log(Date.now() - t0, 'ms')
import { frameFrom } from '../src/input/frame.ts'
import { step } from '../src/sim/step.ts'
{
  let last: Node | null = null
  solve(C, { G, prior: 0, parent: null, segs: [], score: 0, hurt: 0, key: '' } as Node, {
    name: '', fight: true, limit: 60, done: () => false,
    score: (g) => { const r = g.run!, o = r.boss!; return (o.hp / max) * 200 + Math.max(0, Math.abs(o.x - r.p.x) - 2.5) * 0.3 + Math.abs(o.y - r.p.y) * 0.1 + r.af!.tally.deaths * 1e5 - r.soul * 0.02 },
  }, 16, 10, (n) => void (last = n))
  const n = last! as Node
  const H = n.G
  const show = () => { const r = H.run!, p = r.p, a = r.af!; console.log(r.tick, p.x.toFixed(1), p.sup, 'atk', p.atk?.key, 'ab', p.ab, 'stun', p.stun, 'hook', !!p.hook, 'dash', !!p.dash, 'whiff', a.whiff, 'guard', JSON.stringify(a.guard), 'w', r.weapon, 'supQ', a.supQ, a.hookQ, 'swapQ', a.swapQ, 'hold', r.hold, 'fz', r.freeze, 'boss', r.boss!.hp, 'ask', r.ask, 'exec', a.exec, a.reel, a.pull, 'g', p.g, 'sel', a.puz?.sel, 'sup2', p.sup2) }
  show()
  for (let i = 0; i < 60; i++) { const m = i % 30 < 3 ? 32 : 0; step(H, frameFrom(H.run!.tick + 1, m, i ? (( i - 1) % 30 < 3 ? 32 : 0) : n.prior), C); if (i % 6 === 0) show() }
}
