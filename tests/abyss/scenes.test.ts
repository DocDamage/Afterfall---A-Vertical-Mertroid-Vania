import { describe, expect, it } from 'vitest'
import { BUTTON, Campaign, deep, Descent, Omens, readBack, type Deep } from './util.ts'

readBack()

/** The answers that ship with the kit: a tick and the button of that tick. R, L and E+ stay held. */
const SCRIPTS = ['190E', '0R', '', '1E 5E 9E', '242J', '270X', '0L 21X 36R 98S 201X', '87J', '125X', '0L 18X 24R 72X', '72E', '5V', '0L', '164V', '2X 60X', '110J', '10E 15V', '2E', '122J 251X', '2E 8X', '2E 6E 10E', '1X', '3X', '1E', '5V', '145J', '155X', '3E', '4E', '', '1X', '1X 30E 60X', '2J', '3V', '3E', '3E', '', '0E+', '1J', '0R', '3E', '119J 248E', '1X', '2E', '1L 7X', '2V', '2F', '1X 50X 100X 150X 200X', '0L', '153L', '2E', '2J', '2E', '2X'] // prettier-ignore

/** Plays a script. Every press is let go after two ticks, and a blow starts early enough to land on its tick. */
function perform(r: Deep, script: string, done: () => boolean, limit = 700) {
  const acts = script.split(' ').filter(Boolean).map((v) => /(\d+)(\w)(\+?)/.exec(v)!.slice(1) as [string, string, string]) // prettier-ignore
  let hold = 0
  for (let j = 0; j < limit && !done(); j++) {
    let m = hold
    for (const [at, c, on] of acts) {
      const d = j - Number(at)
      if (c === 'S' && d === 0) m = hold = 0
      else if ((c === 'R' || c === 'L' || on) && d === 0) m = hold = BUTTON[c]!
      else if (d >= 0 && d < 2) m |= BUTTON[c]!
    }
    r.press(m)
  }
}

describe('set pieces of the shaft, answered with buttons', () => {
  const list = Campaign.anchors.filter((e) => e.id >= 0)
  it.each(list.map((e) => [e.title, e] as const))('%s', (_, e) => {
    const r = deep()
    r.put(e.start)
    perform(r, SCRIPTS[e.id]!, () => r.s.chronicle.solved.includes(e.id))
    expect(r.s.chronicle.solved).toContain(e.id)
    expect(r.chart.solved).toContain(e.id)
  })
})
describe('the nine great halls', () => {
  const DONE = [
    (a: Row) => a.bells === 3, (a: Row) => !!a.silk, (a: Row) => !!a.cut, (a: Row) => !!a.lock, (a: Row) => !!a.wreck, (a: Row) => a.rubble === 3,
    (a: Row) => !!a.pruned, (a: Row) => !!a.reveal, (a: Row) => a.fracture > 0,
  ] // prettier-ignore
  const list = Campaign.anchors.filter((e) => e.id < 0)
  it.each(list.map((e) => [e.title, e] as const))('%s', (_, e) => {
    const r = deep()
    r.put(e.start)
    const done = () => DONE[e.i]!(r.s.sites[e.start] ?? {})
    for (let j = 0; j < 600 && !done(); j++)
      r.press(
        (j % 40 < 2 ? BUTTON.X! : 0) |
          (j % 40 > 30 && j % 40 < 33 ? BUTTON.E! : 0) |
          (e.i === 8 && j < 29 ? BUTTON.R! : 0),
      )
    expect(done()).toBe(true)
  })
})

describe('glyph locks', () => {
  const list = Array.from({ length: 6000 }, (_, n) => ({ n, j: Campaign.at(n).puzzles })).filter(
    (e) => e.j !== undefined,
  )
  it('are forty-five', () => expect(list).toHaveLength(45))
  it.each(list.map((e) => [e.n, e.j!] as const))('on row %i answers its order', (n, j) => {
    const r = deep()
    r.put(n)
    for (const c of Omens.puzzle(Descent.circle(n), j)) r.press(BUTTON[c]!, 2).press(0, 45)
    expect(r.s.sites[n]!.solved).toBe(true)
    expect(r.chart.locks).toEqual([n])
    expect(r.s.armor).toBeGreaterThan(0)
  })
})

describe('memories of the angel', () => {
  it('all seven are kept across descents, and the last one speaks', () => {
    const r = deep()
    // The substance on one of these shelves may throw the courier off first, so a second try is allowed.
    Campaign.relics.forEach(([m], id) => {
      for (let i = 0; i < 6 && !r.chart.kept.includes(id); i++)
        r.put(m / 5)
          .press(0, 40)
          .press(BUTTON.E!, 2)
          .press(0, 20)
    })
    expect(r.chart.kept).toHaveLength(7)
    expect(r.s.chronicle.deeds.ending).toBeTruthy()
    expect(r.chart.ends).toEqual([r.s.chronicle.deeds.ending])
  })
})
type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
