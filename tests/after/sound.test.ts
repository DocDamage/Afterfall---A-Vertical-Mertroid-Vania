import { expect, test, vi } from 'vitest'
import type { Voice } from '../../src/audio/verticalAudio.js'
import { F, story } from './util.ts'

const log: string[] = []
let open = () => {}
vi.mock('../../src/audio/verticalAudio.js', () => ({
  createAudio: async () => ({
    volumes() {},
    warm: async () => {},
    enter: async (w: string) => void log.push(`world ${w}`),
    leave: () => void log.push('leave'),
    setMode() {},
    status: () => ({ world: '', phase: 0, voices: 0 }),
    play: async (): Promise<Voice | undefined> => undefined,
  }),
}))
vi.mock('../../src/audio/after.ts', async (load) => {
  const real = await load<typeof import('../../src/audio/after.ts')>()
  return {
    ...real,
    AfterAudio: class {
      bank: object | null = null
      attach = () => new Promise<void>((ok) => (open = () => ((this.bank = {}), ok())))
      enter = async (s: { id: string; room: string | null }) => void log.push(`score ${s.id || '-'} ${s.room ?? '-'}`)
      leave() {}
      set() {}
      volumes() {}
      warm() {}
      release() {}
    },
  }
})
const { Jukebox } = await import('../../src/audio/jukebox.ts')
const { Director } = await import('../../src/audio/director.ts')
const mix = { master: 80, music: 80, effects: 80, ambience: 80, mute: false }
const turn = () => new Promise((r) => setTimeout(r, 0))
async function late(f: (d: InstanceType<typeof Director>) => void) {
  log.length = 0
  const d = new Director('/', mix)
  void d.enter('surface')
  await d.extend('/')
  const started = d.start()
  await turn()
  f(d)
  log.push('open')
  open()
  await started
  await turn()
  return log.join(', ')
}

test('a courier who reaches the Station before its sound is open still hears its score', async () => {
  const L = story(8, 'station')
  expect(await late((d) => d.place(L.G, F))).toBe('open, score station station')
})
test('an original room keeps its music, and an annex still gains its ambience', async () => {
  const L = story(8)
  const was = await late((d) => d.place(L.G, F))
  expect(was).toMatch(/^(leave, )?world \w+, open, score - -$/)
})
test('going back to the title before the sound is open leaves the title music', async () => {
  const L = story(8, 'station')
  const all = await late((d) => {
    d.place(L.G, F)
    d.leave()
    void d.enter('surface')
  })
  expect(all.split('open')[1]).toBe('')
  expect(all).toContain('world surface')
})
test('the music room mutes layers, plays one alone and brings the others back', async () => {
  const mixes: string[] = []
  const bank = {
    score: [{ id: 'station', title: 'Station', loopEnd: 48000 }],
    current: null, stop() {}, play: async (_: string, l: number[]) => void mixes.push(l.join('')), mix: (l: number[]) => void mixes.push(l.join('')),
  } // prettier-ignore
  const base = { manifest: { worlds: {} }, leave() {} }
  const jam = new Jukebox(base as never, { bank, leave() {}, release() {} } as never)
  jam.begin()
  const L = story(8, 'station')
  expect(jam.list(L.G).map((p) => p.id)).toEqual(['station'])
  await jam.play('station')
  jam.toggle(3)
  expect(jam.alone).toBe(-1)
  jam.solo(1)
  expect(jam.alone).toBe(1)
  jam.solo(1)
  jam.end()
  expect(mixes).toEqual(['1111', '1110', '0100', '1111'])
})
