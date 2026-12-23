/** One run of the bot through a circle.  node tools/abyss/walk.ts [circle] [seconds] [god] */
import { kit } from '../../src/abyss/kit.ts'
import { newChart } from '../../src/abyss/state.ts'
import { abyssContent } from '../../src/abyss/registry.ts'
import { newKeep } from '../../src/afterfall/state.ts'
import { frameFrom } from '../../src/input/frame.ts'
import { newLife } from '../../src/living/state.ts'
import { newProfile, startRun } from '../../src/meta/profile.ts'
import { step } from '../../src/sim/step.ts'
import type { GameState } from '../../src/sim/types.ts'
import { newVault } from '../../src/unbound/state.ts'
import { Bot } from './bot.ts'

const C = abyssContent()
const c = Number(process.argv[2] ?? 0)
const secs = Number(process.argv[3] ?? 60)
const god = process.argv[4] === 'god'
const G: GameState = { profile: newProfile(), run: null, af: newKeep() }
G.af!.lw = newLife()
G.af!.ub = newVault(true)
G.af!.ab = newChart(true)
startRun(C, G, { id: 'walk', seed: 7, mode: 'campaign', start: 1 + 5 * c })
const b = new Bot()
let prior = 0
let hurt = 0
const why: Record<string, number> = {}
const t0 = performance.now()
let i = 0
let lastGate = -1
let slow = 0
for (; i < secs * 120; i++) {
  const R = G.run!
  if (R.over || R.ask || R.boss) break
  const m = b.next(G)
  const hp = R.hp
  const n = R.af!.ab!.s.on
  const t = performance.now()
  const ev = step(G, frameFrom(R.tick + 1, m, prior), C)
  slow = Math.max(slow, performance.now() - t)
  prior = m
  for (const e of ev)
    if (e.kind === 'hurt' && e.id !== 'barrier') {
      const r = n === null ? null : kit.Descent.rowAt(n)
      const k = `${e.id} ${r ? `${r.kind}/${r.feature ?? ''}/${r.pool ?? ''}/${r.matter ?? ''}/${r.vision}/${r.event}/${r.anchor}` : 'air'}`
      why[k] = (why[k] ?? 0) + 1
    }
  if (R.hp < hp) hurt += hp - R.hp
  if (god) R.hp = 6
  const s = R.af!.ab!.s
  if (s.gate !== lastGate) {
    if (lastGate >= 0)
      console.log(
        `${(i / 120).toFixed(1)} s  gate ${lastGate} open, next ${s.gate}, hp ${R.hp}, hurt ${hurt}, foes ${R.foes.length}`,
      )
    lastGate = s.gate
  }
}
const ms = performance.now() - t0
const R = G.run!
const s = R.af!.ab!.s
console.log(
  `end ${i / 120} s, ord ${R.ord}, over '${R.over}', ask '${JSON.stringify(R.ask)}', boss ${R.boss?.id}, hurt ${hurt}, ${((ms / i) * 1000).toFixed(0)} us per tick, worst ${slow.toFixed(1)} ms`,
)
console.log(
  Object.entries(why)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14),
)
console.log(
  'state',
  JSON.stringify(R.af!.ab).length,
  'run',
  JSON.stringify(R).length,
  'on',
  s.on,
  'row',
  s.on === null ? '-' : kit.Descent.rowAt(s.on).kind,
  'gate',
  s.gate,
  'y',
  R.p.y,
  'x',
  R.p.x,
)
