/**
 * Complete recordings through the real scheduler at 30, 60 and 120 pictures a second. The tests of moves, gravity, idle
 * thresholds, quiet places, secrets, foes, achievements and hidden guardians are repeated the same way in frames.*.test.ts,
 * one file for each part, so that they run side by side.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { Clock } from '../../src/app/clock.ts'
import { frameFrom, idle } from '../../src/input/frame.ts'
import { openTrace, stateDigest, type Trace } from '../../src/input/trace.ts'
import { applyCommand } from '../../src/meta/commands.ts'
import { context } from '../../src/sim/kit.ts'
import { step } from '../../src/sim/step.ts'
import { L } from './util.ts'

const DIR = 'tools/fixtures/living/'
test.each([30, 60, 120])(
  'every circle ends the same at %i pictures a second',
  (hz) => {
    const files = readdirSync(DIR)
    expect(files.length).toBeGreaterThanOrEqual(10)
    for (const f of files) {
      const t = JSON.parse(readFileSync(DIR + f, 'utf8')) as Trace
      const G = openTrace(L, t)
      const clock = new Clock()
      clock.advance(0)
      let now = 0
      let due = 0
      let prior = 0
      for (const it of t.items) {
        if (!Array.isArray(it)) {
          expect(applyCommand(G, it, L).ok).toBe(true)
          continue
        }
        for (let i = 0; i < it[1]; i++) {
          while (due < 1) {
            if (G.run) context(L, G, idle())
            now += 1000 / hz
            due += clock.advance(now)
          }
          due--
          step(G, frameFrom(G.run!.tick + 1, it[0], prior, it[2], it[3]), L)
          prior = it[0]
        }
      }
      expect(stateDigest(G), f).toBe(t.digest)
    }
  },
  60000,
)
