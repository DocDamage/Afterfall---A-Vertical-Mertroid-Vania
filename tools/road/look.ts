/**
 * Pictures of the stages of the road, taken where the pilot stands after each step.
 *   node tools/road/look.ts limbo.bell [every=2]
 *   node tools/road/look.ts limbo.bell still     stands on shelves of every height instead, without playing
 */
import { mkdirSync } from 'node:fs'
import { stages } from '../../src/abyss/road/stages.ts'
import { annexes } from '../../src/abyss/road/annex.ts'
import { idle } from '../../src/input/frame.ts'
import { step } from '../../src/sim/step.ts'
import { clone } from '../../src/world/prover.ts'
import { photograph, type Shot } from '../photo.ts'
import { frameFrom } from '../../src/input/frame.ts'
import { context } from '../../src/sim/kit.ts'
import { enterRoom } from '../../src/sim/rooms.ts'
import { ordAt } from '../../src/abyss/state.ts'
import { baseOf, fresh, poseAt } from '../../src/abyss/road/engine.ts'
import { above, C, kept, live, prove } from './pilot.ts'

const [want = 'limbo.bell', every = '2', count = '4'] = process.argv.slice(2)
const out = every === 'still' ? 'reports/road/stills' : 'reports/road/looks'
mkdirSync(out, { recursive: true })
if (every === 'still') {
  // Settle on shelves from the porch to the floor, so one picture shows each part of the room.
  const n = Number(count)
  const shots: Shot[] = []
  for (const w of want.split(','))
    for (const st of [...stages, ...annexes].filter((s) => s.id.startsWith(w)))
      for (let k = 0; k < n; k++) {
        const G = above(st)
        const R = G.run!
        const L = live(G) ?? fresh(st)
        const aim = st.top * (1 - (k + 0.4) / n)
        const best = st.pieces
          .map((_, i) => ({ i, q: poseAt(st, L, i) }))
          .filter((c) => c.i && c.q.on)
          .sort(
            (a, b) =>
              Math.abs(a.q.y - aim) -
              (k % 2 ? 0.1 : -0.1) * a.q.x -
              Math.abs(b.q.y - aim) +
              (k % 2 ? 0.1 : -0.1) * b.q.x,
          )[0]
        if (best) {
          const y = baseOf(st) + best.q.y
          if (st.by === undefined) {
            enterRoom(context(C, G, idle()), ordAt(Math.floor(-y / 5)), true)
            R.foes = []
            R.hold = 0
          }
          Object.assign(R.p, { x: best.q.x, px: best.q.x, y, py: y, vx: 0, vy: 0 })
        }
        for (let i = 0; i < 40; i++) step(G, idle(R.tick + 1), C)
        shots.push({ G: clone(G), name: `${st.id}-${k}` })
      }
  const bad = await photograph(shots, {
    out,
    size: [1280, 720],
    sheet: want.replaceAll(',', '+'),
    lanes: 4,
    cols: n > 3 ? 4 : 3,
  })
  console.log(shots.length, 'pictures', bad)
  process.exit(0)
}
for (const st of [...stages, ...annexes].filter((s) => s.kind !== 'trial' && s.id.startsWith(want))) {
  const shots: Shot[] = []
  const old = kept(`${st.id}-0`)
  const r = old ? { items: old, ok: true, why: '' } : prove(st, st.way[0]!)
  const G = above(st)
  let prior = 0
  let n = 0
  const gap = Number(every) * 120
  for (const it of r.items) {
    const [m, len] = it as [number, number]
    for (let i = 0; i < len; i++) {
      step(G, frameFrom(G.run!.tick + 1, m, prior), C)
      prior = m
      if (n++ % gap === gap - 1) shots.push({ G: clone(G), name: `${st.id}-${String(shots.length).padStart(2, '0')}` })
    }
  }
  if (!shots.length) shots.push({ G: clone(G), name: `${st.id}-00` })
  const bad = await photograph(shots, { out, size: [1280, 720], sheet: st.id, lanes: 3 })
  console.log(st.id, r.ok ? 'finished' : r.why, `${shots.length} pictures`, bad)
}
