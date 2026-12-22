import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { Clock } from '../../src/app/clock.ts'
import { fullContent } from '../../src/afterfall/registry.ts'
import { frameFrom, idle } from '../../src/input/frame.ts'
import { openTrace, stateDigest, type Trace } from '../../src/input/trace.ts'
import { applyCommand, type Command } from '../../src/meta/commands.ts'
import { context } from '../../src/sim/kit.ts'
import { step } from '../../src/sim/step.ts'

const F = fullContent()
const DIR = 'tools/fixtures/after/'
const files = readdirSync(DIR).filter((f) => f.endsWith('.json'))
type Beat = { cmds: Command[]; m: number; x?: number | undefined; y?: number | undefined }

/** Plays a recording through the real scheduler and reads the state after every displayed frame, as drawing does. */
function shown(t: Trace, frames: number[], rate = 100): string {
  const beats: Beat[] = []
  let cmds: Command[] = []
  for (const it of t.items)
    if (Array.isArray(it)) {
      for (let i = 0; i < it[1]; i++) {
        beats.push({ cmds, m: it[0], x: it[2], y: it[3] })
        cmds = []
      }
    } else cmds.push(it)
  const G = openTrace(F, t)
  const clock = new Clock()
  clock.rate = rate
  clock.advance(0)
  let prior = 0
  for (let now = 0, k = 0, i = 0; i < beats.length;) {
    now += frames[k++ % frames.length]!
    for (let n = clock.advance(now); n > 0 && i < beats.length; n--) {
      const b = beats[i++]!
      for (const c of b.cmds) expect(applyCommand(G, c, F).ok).toBe(true)
      step(G, frameFrom(G.run!.tick + 1, b.m, prior, b.x, b.y), F)
      prior = b.m
    }
    if (G.run) context(F, G, idle())
  }
  for (const c of cmds) applyCommand(G, c, F)
  return stateDigest(G)
}

test.each([
  ['30 frames a second', [1000 / 30], 100],
  ['60 frames a second', [1000 / 60], 100],
  ['120 frames a second', [1000 / 120], 100],
  ['uneven frames at reduced speed', [7, 31, 16, 95], 60],
] as [string, number[], number][])(
  'I every annex, climb, floor and arena recording ends the same at %s',
  (_n, frames, rate) => {
    expect(files).toHaveLength(66)
    for (const f of files) {
      const t = JSON.parse(readFileSync(DIR + f, 'utf8')) as Trace
      expect(shown(t, frames, rate), f).toBe(t.digest)
    }
  },
  120000,
)
