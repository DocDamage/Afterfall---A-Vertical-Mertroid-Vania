import { expect, test } from 'vitest'
import { giants } from '../../src/abyss/road/giants.ts'
import { stages } from '../../src/abyss/road/stages.ts'
import { checkSess, readKeep } from '../../src/afterfall/save.ts'
import { frameFrom } from '../../src/input/frame.ts'
import { applyCommand } from '../../src/meta/commands.ts'
import { step } from '../../src/sim/step.ts'
import type { GameState } from '../../src/sim/types.ts'
import { beside } from '../../tools/road/hunt.ts'
import { above, C, kept } from '../../tools/road/pilot.ts'

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T
const sin = (G: GameState) => G.run!.af!.ab!.sin!
/** One mask for every tick of a recording. */
const masks = (name: string) => (kept(name) as [number, number][]).flatMap(([m, n]) => Array<number>(n).fill(m))
/** Leaves the game and comes back: everything goes through the text of a save and its checks. */
function reopened(G: GameState): GameState {
  const back = copy(G)
  const { keep, why } = readKeep(back.af) as { keep: unknown; why?: string }
  expect(keep ? '' : why).toBe('')
  expect(checkSess(back.run!.af!)).toEqual([])
  return back
}
function run(G: GameState, ms: number[], from: number, each?: (i: number) => GameState | void): GameState {
  for (let i = from; i < ms.length && !G.run!.over; i++) {
    step(G, frameFrom(G.run!.tick + 1, ms[i]!, i ? ms[i - 1]! : 0), C)
    G = each?.(i) ?? G
  }
  return G
}

test('a giant can be left and resumed in every phase, and falls all the same', () => {
  for (const g of giants) {
    let G = beside(g.row)
    const seen = new Set<string>()
    G = run(G, masks(`giant-${g.row}-scythe`), 0, (i) => {
      const b = sin(G).titan
      if (!b) return
      const at = `${b.phase}${b.out ? 'out' : ''}${b.rest ? 'rest' : ''}`
      if (seen.has(at) && i % 400) return
      seen.add(at)
      return (G = reopened(G))
    })
    expect(seen.size, g.st.name).toBeGreaterThan(4)
    expect(sin(G).giants, g.st.name).toContain(g.row)
  }
}, 120_000)

test('every checkpoint of a giant brings back all that its phase needs', () => {
  for (const g of giants) {
    const ms = masks(`giant-${g.row}-scythe`)
    const G = beside(g.row)
    const checks = new Map<string, number>()
    run(G, ms, 0, (i) => {
      const c = G.run!.check
      if (sin(G).titan && c && c !== 'due' && !checks.has(c)) checks.set(c, i + 1)
    })
    expect(checks.size, g.st.name).toBeGreaterThanOrEqual(3)
    for (const [text, at] of checks) {
      const H = JSON.parse(text) as GameState
      const phase = sin(H).titan?.phase
      H.run!.check = text
      H.run!.over = 'dead'
      expect(applyCommand(H, { type: 'phase' }, C).ok).toBe(true)
      expect(H.run!.over).toBe('')
      expect(sin(H).titan?.phase).toBe(phase)
      const end = run(reopened(H), ms, at)
      expect(sin(end).giants, `${g.st.name}, phase ${phase}, tick ${at}`).toContain(g.row)
    }
  }
}, 240_000)

test('a stretch can be left and resumed anywhere', () => {
  for (const st of stages) {
    const ms = masks(`${st.id}-0`)
    let G = above(st)
    G = run(G, ms, 0, (i) => (i % 90 === 45 ? (G = reopened(G)) : undefined))
    expect(sin(G).road!.solved, st.id).toContain(st.id)
  }
}, 120_000)
