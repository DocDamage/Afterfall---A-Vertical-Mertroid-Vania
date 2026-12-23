/** Tests of this folder once more at 30, 60 and 120 pictures a second. See frames.test.ts. */
import './rates.ts'
import './foes.test.ts'
import './goals.test.ts'
import { expect, test } from 'vitest'
import { Life } from './util.ts'

test('the repeated stretches were really compared', () => {
  expect(Life.repeats).toBeGreaterThan(200)
})
