import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { Sheet } from '../src/view/assets.ts'
import type { Story } from '../src/view/scene.ts'

it('shows the loose sheet on the wax cue and never draws the sealed pickup over it', () => {
  const sheet = JSON.parse(readFileSync('public/art/shared/opening.json', 'utf8')) as Sheet & { timeline: Story }
  const { timeline } = sheet
  const cue = timeline.events.find(([name]) => name === 'wax')![1]
  expect(cue).toBe(168)
  expect(timeline.layers.some((layer) => layer.atlas === 'objects' && layer.frame === 'letter')).toBe(false)
  const picture = (tick: number) => {
    const layer = timeline.layers.findLast((layer) => !layer.atlas && layer.ticks[0] <= tick && tick < layer.ticks[1])
    return layer && sheet.pages[sheet.frames[layer.frame]!.page]
  }
  expect(picture(cue - 1)).toBe('opening-0.webp')
  expect(picture(cue)).toBe('opening-1.png')
  expect(picture(timeline.duration - 1)).toBe('opening-1.png')
})
