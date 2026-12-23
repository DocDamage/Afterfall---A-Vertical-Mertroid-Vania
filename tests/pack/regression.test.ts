import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { PackAudio } from '../../src/audio/pack.ts'
import { PackView } from '../../src/view/pack.ts'

const table = JSON.parse(readFileSync('public/pack/vfx.json', 'utf8'))
function storm(tile: number, flash: number, particles = 100, calm = false) {
  const brightness: number[] = []
  const view = new PackView({
    o: { particles, calm, flash, parallax: 100 },
    assets: { get: () => ({}) },
    b: {
      quad: (...args: unknown[]) => {
        if (args[3] === 150) brightness.push((args[9] as { a: number }).a)
      },
    },
    time: 0,
    mid: 0,
    y: 0,
    vw: 32,
    vh: 18,
  } as never)
  Object.assign(view, { table })
  view.sky = () => [tile, 0.4, 0]
  const bolt = vi.fn()
  view.onBolt = bolt
  for (let i = 0; i < 420; i++) view.weather({ R: {}, sups: [] } as never, 1 / 60, false)
  return { bolt, brightness }
}
it.each([8, 11])('respects flash strength on storm %i while keeping thunder separate', (tile) => {
  const full = storm(tile, 100)
  expect(full.bolt).toHaveBeenCalledOnce()
  expect(full.brightness.length).toBeGreaterThan(0)
  expect(storm(tile, 50).brightness[0]).toBe(full.brightness[0]! / 2)
  expect(storm(tile, 0).brightness).toEqual([])
  expect(storm(tile, 100, 0).bolt).not.toHaveBeenCalled()
  expect(storm(tile, 100, 100, true).bolt).not.toHaveBeenCalled()
})
it('limits concurrent decodes without stopping higher priority sounds', async () => {
  const stop = vi.fn()
  const ctx = {
    currentTime: 0,
    createBufferSource: () => ({ playbackRate: {}, connect() {}, start() {}, stop }),
    createStereoPanner: () => ({ pan: {}, connect() {} }),
  }
  const bank = { ctx, voices: Array.from({ length: 23 }, () => ({ rank: 2, node: { stop: vi.fn() } })) }
  const audio = new PackAudio('/', {
    bank,
    get full() {
      return bank.voices.length >= 24
    },
  } as never)
  Object.assign(audio, {
    index: JSON.parse(readFileSync('public/pack/sfx.json', 'utf8')),
    clip: async () => ({}),
    bus: () => ({}),
  })
  for (const key of ['ui.select', 'ui.cancel', 'ui.basic-confirm']) audio.play([key])
  await Promise.resolve()
  expect(bank.voices).toHaveLength(24)
  expect(stop).toHaveBeenCalledTimes(2)
  for (const v of bank.voices.slice(0, 23)) expect(v.node.stop).not.toHaveBeenCalled()
})
