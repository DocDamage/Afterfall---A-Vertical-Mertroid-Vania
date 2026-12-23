/**
 * Collects the stored inputs of every practice route for the combination previews.
 *   node tools/previews.ts        searches the routes of the Station weapons and writes src/living/previews.json
 * The original 48 chains come from tools/fixtures/chains. tests/living/previews.test.ts replays all of them.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { Guide } from '../src/app/guide.ts'
import { baseContent } from '../src/content/base.ts'
import { fullContent } from '../src/afterfall/registry.ts'
import { BIT, frameFrom } from '../src/input/frame.ts'
import { hall, type Shown } from '../src/living/lab.ts'
import { step } from '../src/sim/step.ts'
import type { GameState } from '../src/sim/types.ts'
import { FILE } from './chains.ts'

const { left: L, right: R, up: U, down: D, jump: J, strike: X, hook: K, super: Z, swap: W } = BIT
type Seg = [number, number]
const base = baseContent()
const full = fullContent()
const out: Shown[] = Object.keys(base.weapons).flatMap((w) => JSON.parse(readFileSync(`${FILE}${w}.json`, 'utf8')) as Shown[]) // prettier-ignore

const copy = (G: GameState) => JSON.parse(JSON.stringify(G)) as GameState
/** Ways to ask for one attack. */
function asks(id: string, swap: boolean): Seg[][] {
  const list: Seg[][] = []
  for (const w of [2, 10, 18, 26, 34, 42, 54, 66])
    for (const d of [0, R, L]) {
      const lead: Seg[] = swap ? [[d, w], [W, 3], [0, 4]] : [[d, w]]
      if (id === 'launch') list.push([...lead, [U | X, 4]])
      else if (id === 'pogo') for (const j of [6, 14, 24]) list.push([...lead, [d | J, j], [d | D | X, 4]], [...lead, [d | D | X, 4]])
      else if (id === 'skill') list.push([...lead, [K | X, 4]])
      else if (id === 'super') list.push([...lead, [Z, 4]])
      else list.push([...lead, [d | X, 4]])
    } // prettier-ignore
  return list
}
let bad = 0
for (const r of full.routes.filter((v) => !(v.weapon in base.weapons))) {
  const other = r.steps.map((k) => k.split('.')[0]!).find((w) => w !== r.weapon) ?? ''
  let budget = 4000
  const dive = (G: GameState, prior: number, at: number, items: Seg[]): Seg[] | null => {
    if (at === r.steps.length) return items
    const [w = '', id = ''] = r.steps[at]!.split('.')
    for (const segs of asks(id, w !== G.run!.weapon)) {
      if (--budget < 0) return null
      const g = copy(G)
      const guide = new Guide(r.name, r.steps)
      guide.at = at
      ;(guide as unknown as { last: unknown }).last = g.run!.p.atk
      let held = prior
      const done: Seg[] = []
      let hit = false
      for (const [m, n] of [...segs, [0, at === r.steps.length - 1 ? 90 : 14] as Seg]) {
        let c = 0
        for (; c < n; c++) {
          step(g, frameFrom(g.run!.tick + 1, m, held), full)
          held = m
          guide.see(g.run!.p.atk)
        }
        done.push([m, c])
      }
      hit = at === r.steps.length - 1 ? guide.done > 0 : guide.at === at + 1
      if (!hit || g.run!.over) continue
      const next = dive(g, held, at + 1, [...items, ...done])
      if (next) return next
    }
    return null
  }
  const G = hall(full, r.weapon, other)
  const start: Seg[] = [[0, 40]]
  const g = copy(G)
  for (let i = 0; i < 40; i++) step(g, frameFrom(g.run!.tick + 1, 0, 0), full)
  const items = dive(g, 0, 0, start)
  console.log(`${items ? 'ok  ' : 'FAIL'} ${r.weapon} ${r.name}`)
  if (items) out.push({ weapon: r.weapon, name: r.name, layout: -1, items })
  else bad++
}
if (!bad) writeFileSync(new URL('../src/living/previews.json', import.meta.url), JSON.stringify(out) + '\n')
process.exit(bad ? 1 : 0)
