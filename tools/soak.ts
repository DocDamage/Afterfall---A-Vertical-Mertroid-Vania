/**
 * Long-run stability.
 *   node tools/soak.ts              100 Quantum loops in the simulation and 10 on screen
 *   node tools/soak.ts --sim N      only the simulation
 *   node tools/soak.ts --view N     only the browser [--built]
 * The two halves run at the same time. The simulation half measures memory held by one descent; the browser half
 * measures script memory and texture memory after each identical loop.
 */
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { baseContent } from '../src/content/base.ts'
import { frameFrom } from '../src/input/frame.ts'
import { play, type Trace } from '../src/input/trace.ts'
import { applyCommand } from '../src/meta/commands.ts'
import { geoFor } from '../src/sim/kit.ts'
import { step } from '../src/sim/step.ts'
import type { GameState } from '../src/sim/types.ts'

const args = process.argv.slice(2)
const opt = (n: string, d: string) => (args.includes(n) ? (args[args.indexOf(n) + 1] ?? d) : d)
const C = baseContent()
const mb = (n: number) => (n / 1048576).toFixed(1)
/** The last loop may hold at most a tenth more than the first settled one. */
const LIMIT = 1.1

/** Walks through one whole loop: every room is entered, simulated, cleared and left through the real transitions. */
export function loop(G: GameState, each: () => void): string {
  const r = G.run!
  const from = Math.floor(r.ord / 6)
  let prior = 0
  const go = (m: number, n: number) => {
    for (let i = 0; i < n; i++) {
      step(G, frameFrom(G.run!.tick + 1, m, prior), C)
      prior = m
      each()
      r.hp = Math.max(r.hp, 6)
      if (r.over) return
    }
  }
  for (let guard = 0; Math.floor(r.ord / 6) === from; guard++) {
    if (guard > 400 || r.over) return `stuck in room ${r.ord} ${r.over}`
    if (r.ask === 'draft') {
      const x = applyCommand(G, { type: 'draft', i: 0 }, C)
      if (!x.ok) return x.why
    }
    // Guardians and trial enemies are removed by damage, as a strong player would, so the real clear logic runs.
    if (r.boss && r.boss.mode !== 'dead') r.boss.hp = Math.min(r.boss.hp, 1)
    for (const f of r.foes) f.hp = Math.min(f.hp, 1)
    go(32 | (guard % 2 ? 1 : 2), 6)
    go(guard % 2 ? 1 : 2, 24)
    const g = geoFor(C, r, r.ord)
    if (!g || r.hold > 0 || r.ask) continue
    if (r.boss?.ord === r.ord && r.boss.mode !== 'dead') {
      Object.assign(r.p, { x: Math.max(-12, Math.min(12, r.boss.x - 2)), y: r.boss.y })
      continue
    }
    if (g.room.role === 'sanctuary') {
      const q = g.props.find((p) => p.kind === 'exit')!
      Object.assign(r.p, { x: q.x, y: q.y })
      go(0, 40)
      go(512, 1)
      go(0, 1)
      const x = applyCommand(G, { type: 'exit' }, C)
      if (!x.ok) return x.why
      continue
    }
    if (guard % 3 === 2) {
      // Fall past the remaining shelves to the lower edge.
      Object.assign(r.p, { y: g.bottom + 1.2, sup: null, grace: 0, vy: -4 })
      go(0, 30)
    }
  }
  return ''
}

function sim(loops: number): boolean {
  const gc = (globalThis as { gc?: () => void }).gc
  if (!gc) throw new Error('Run with --expose-gc')
  const start = JSON.parse(readTrace()) as Trace
  const G = play(C, { ...start, items: [] })
  const t0 = performance.now()
  let ticks = 0
  let worst = 0
  const held: number[] = []
  const saves: number[] = []
  for (let i = 0; i < loops; i++) {
    const why = loop(G, () => {
      ticks++
      const r = G.run!
      worst = Math.max(
        worst,
        Object.keys(r.rooms).length + r.foes.length + r.shots.length + r.posts.length + r.decoys.length,
      )
    })
    if (why) {
      console.log(`FAIL simulation: loop ${i + 1} ${why}`)
      return false
    }
    gc()
    held.push(process.memoryUsage().heapUsed)
    saves.push(JSON.stringify(G).length)
  }
  const early = Math.max(...held.slice(2, 10))
  const late = Math.max(...held.slice(-8))
  const s1 = Math.max(...saves.slice(2, 10))
  const s2 = Math.max(...saves.slice(-8))
  const ok = late < early * LIMIT && s2 < s1 * 1.25 && Number.isFinite(G.run!.p.y) && Math.abs(G.run!.p.y) < 1e5
  console.log(`${ok ? 'ok  ' : 'FAIL'} simulation: ${loops} loops, ${ticks} ticks in ${((performance.now() - t0) / 1000).toFixed(1)} s, memory ${mb(early)} → ${mb(late)} MiB, stored descent ${(s1 / 1024).toFixed(0)} → ${(s2 / 1024).toFixed(0)} KiB, at most ${worst} live objects, world position ${G.run!.p.y.toFixed(0)}`) // prettier-ignore
  return ok
}
import { readFileSync } from 'node:fs'
const readTrace = () => readFileSync(new URL('./fixtures/witness/quantum-echo-1.json', import.meta.url), 'utf8')

if (args.includes('--sim')) process.exit(sim(Number(opt('--sim', '100'))) ? 0 : 1)
else if (args.includes('--view')) {
  const { view } = await import('./soak.view.ts')
  process.exit((await view(Number(opt('--view', '10')), args.includes('--built') ? 'built' : '')) ? 0 : 1)
} else {
  const self = fileURLToPath(import.meta.url)
  const run = (a: string[]) =>
    new Promise<number>((ok) => spawn(process.execPath, a, { stdio: 'inherit' }).on('close', (c) => ok(c ?? 1)))
  const codes = await Promise.all([
    run(['--expose-gc', self, '--sim', '100']),
    run([self, '--view', '10', ...(args.includes('--built') ? ['--built'] : [])]),
  ])
  process.exit(codes.some(Boolean) ? 1 : 0)
}
