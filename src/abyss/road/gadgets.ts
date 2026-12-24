import { zone, type Plan } from './plan.ts'
import type { Cond } from './types.ts'

/** Height that every machine lifts the courier. */
export const RISE = 8
/**
 * The machine of a circle between two ledges. It starts at height `y` on the side opposite of `s` and ends on a ledge at
 * `y + RISE` on the side of `s`. Both ledges reach from 2 to 13 metres beside the middle.
 */
export function gadget(p: Plan, c: number, y: number, s: 1 | -1, when?: Cond[]): string[] {
  const w = when ? { when } : {}
  const more = when ?? []
  switch (c) {
    case 0: {
      const a = p.swing(4, { push: 1.2, max: 1.2 })
      const b = p.switch(-s * 4, y + 1.5, a, 'push', 'bell', w)
      const k = p.hang(a, 0, y + 2.4, 3.8, 6.4, w)
      return [`s${b}`, `p${k}`]
    }
    case 1: {
      const a = p.lever(40)
      const b = p.switch(-s * 4.4, y + 1.5, a, 'set', 'sail', { n: 1, ...w })
      p.wind(zone(-2.8, y - 0.5, 2.8, y + RISE + 3), 0, 12, { when: [[a, 0.5], ...more] })
      const k = p.piece(0, y + 1.4, 2.4, { look: 'leaf', ...w })
      return [`s${b}`, `p${k}`]
    }
    case 2: {
      const a = p.lever(260, { back: 1500 })
      const b = p.switch(-s * 4.4, y + 1.5, a, 'set', 'valve', { n: 1, ...w })
      p.water(zone(-2.4, y - 0.6, 2.4, y - 0.5), { rise: { ch: a, dy: RISE - 0.3 }, ...w })
      return [`s${b}`, `c${a}>0.95`]
    }
    case 3: {
      const i = p.s.pieces.length
      const l = p.loot('sack', -s * 11, y + 1, 1, w)
      const a = p.load([i], { rate: 200, fall: 160, linger: 30, sacks: 1 })
      p.slide(a, 0, y + 0.5, 3.8, 0, RISE - 0.6, { look: 'pan', ...w })
      return [`l${l}`, `p${i}`, `c${a}>0.9`]
    }
    case 4: {
      const a = p.lever(30)
      const b = p.switch(-s * 4.4, y + 1.5, a, 'set', 'sluice', { n: 1, ...w })
      const q = p.clock(460, 0.75, { stop: [a, 0, 0.5] })
      const k = p.slide(q, 0, y + 4, 3.8, 0, 3.6, { look: 'wreck', ...w })
      return [`s${b}`, `p${k}`]
    }
    case 5: {
      const a = p.lever(60, { back: 700 })
      const b = p.switch(-s * 4.4, y + 1.5, a, 'set', 'mirror', { n: 1, ...w })
      const k = p.piece(0, y + 2.7, 3, { look: 'book', ...w })
      const q = p.piece(-s * 5, y + 5.4, 3, { look: 'book', ...w })
      p.piece(s * 5, y + 5.4, 3, { look: 'book', sham: true, tell: [a, 0.5], ...w })
      return [`s${b}`, `p${k}`, `p${q}`]
    }
    case 6: {
      const a = p.order(2)
      const b = p.switch(-s * 10.4, y + 1.5, a, 'order', 'anchor', { n: 0, ...w })
      const d = p.switch(-s * 4, y + 1.5, a, 'order', 'anchor', { n: 1, ...w })
      const up = { crumble: 90, look: 'tendon', when: [[a, 1.5], ...more] as Cond[] }
      const k = p.piece(0, y + 2.7, 3, up)
      const q = p.piece(-s * 4.6, y + 5.4, 3, up)
      return [`s${b}`, `s${d}`, `p${k}`, `p${q}`]
    }
    case 7: {
      const a = p.lever(110)
      const b = p.switch(-s * 4.4, y + 1.5, a, 'next', 'string', w)
      const k = p.slide(a, s * 8, y + 2.7, 3.2, -s * 8, 0, { look: 'glass', ...w })
      const q = p.slide(a, -s * 12, y + 5.4, 3.2, s * 7, 0, { look: 'glass', ...w })
      return [`s${b}`, `c${a}>0.95`, `p${k}`, `p${q}`]
    }
    default: {
      const a = p.lever(20, { back: 900 })
      const q = p.clock(420, 0, { stop: [a, 0.5] })
      p.switch(-s * 4.4, y + 1.5, a, 'next', 'crystal', w)
      const k = p.slide(q, 0, y + 2.7, 3.2, s * 4, 0, { look: 'floe', ...w })
      const m = p.slide(q, -s * 2, y + 5.4, 3.2, -s * 3.4, 0, { look: 'floe', ...w })
      return [`p${k}`, `p${m}`]
    }
  }
}
