import { expect, it } from 'vitest'
import { Batch, type Tex } from '../src/view/batch.ts'

it.each([1, -1])('keeps the courier planted under gravity %i on a transformed plane', (gravity) => {
  const batch = new Batch()
  const plane = [0.5, 0, 0, 0.5, 2, -3]
  batch.lens = plane
  const sprite = { w: 16, h: 16 } as Tex
  // Feet at (4, 8), head two units away, then a 25% increase.
  batch.scaled(4, 8, 1.25, () => {
    batch.quad(sprite, 0, 0, 16, 16, 4, 8 + gravity, 1, 2)
  })
  const geo = batch.geometry.getAttribute('geo')
  expect(geo.getY(gravity === 1 ? 2 : 0)).toBe(1)
  expect(geo.getY(gravity === 1 ? 0 : 2)).toBe(1 + gravity * 1.25)
  expect(geo.getX(1) - geo.getX(0)).toBe(0.625)
  expect(batch.lens).toBe(plane)
  batch.dispose()
})
