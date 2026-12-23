/**
 * Photographs places of the shaft that a direct fall never shows, and every set piece while it is being answered.
 *   node tools/abyss/places.ts OUT [--only scenes,lanes,rooms,seals,relics] [--set '{"calm":true}']
 */
import { circleAt, starts } from '../../src/abyss/state.ts'
import { Campaign, deep, Descent, FAR, NEAR, type Deep } from '../../tests/abyss/util.ts'
import { copy, photograph, type Shot } from '../photo.ts'

const args = process.argv.slice(2)
const opt = (n: string, d: string) => (args.includes(n) ? args[args.indexOf(n) + 1]! : d)
const only = opt('--only', 'scenes,lanes,rooms,seals,relics').split(',')
const shot = (name: string, L: Deep): Shot => ({ name, G: copy(L.G), wait: 350 })
const at = (n: number, x?: number) => deep(1 + 5 * circleAt(n)).put(n, x)
const pad = (n: number) => String(n).padStart(2, '0')

const SETS: Record<string, () => Shot[]> = {
  scenes: () =>
    Campaign.anchors.map((a) => {
      const L = at(a.start)
      L.go(150)
      L.R.hp = 6
      return shot(a.id < 0 ? `epic-${a.i}` : `scene-${pad(a.id)}`, L)
    }),
  lanes: () => {
    const out: Shot[] = []
    for (let c = 0; c < 9; c++)
      for (const [key, m] of [
        ['far', FAR],
        ['near', NEAR],
      ] as const) {
        // The first ledge of the circle from which this way leads somewhere.
        for (let n = starts[c]! + 6; n < starts[c + 1]! - 3; n++) {
          if (Descent.rowAt(n).kind === 'trial') continue
          const L = at(n)
          L.press(m, 1)
          if (!L.s.crossing) continue
          L.press(0, 24)
          out.push(shot(`lane-${c}-${key}-go`, L))
          L.press(0, 90)
          out.push(shot(`lane-${c}-${key}`, L))
          break
        }
      }
    return out
  },
  rooms: () => {
    const out: Shot[] = []
    for (let c = 0; c < 9; c++) {
      const first = starts[c]! + 12
      const L = at(first)
      L.press(512, 1)
      L.press(0, 60)
      out.push(shot(`halls-${c}`, L))
      for (let n = first + 1; n < starts[c + 1]!; n++)
        if (Descent.rowAt(n).kind === 'chapel') {
          const K = at(n)
          K.press(512, 1)
          K.press(0, 60)
          out.push(shot(`chapel-${c}`, K))
          break
        }
    }
    return out
  },
  seals: () => {
    const out: Shot[] = []
    for (let c = 0; c < 9; c++) {
      let n = starts[c]!
      while (Descent.rowAt(n).kind !== 'trial') n++
      const L = at(n)
      for (const t of [40, 200, 60]) {
        L.press(0, t)
        out.push(shot(`seal-${c}-${out.length % 3}`, L))
      }
    }
    return out
  },
  relics: () =>
    Campaign.relics.map(([y], j) => {
      const L = at(Math.floor(y / 5))
      L.press(0, 60)
      return shot(`relic-${j}`, L)
    }),
}
for (const id of only) {
  const list = SETS[id]!()
  console.log(`${id}: ${list.length} pictures`)
  const errors = await photograph(list, { out: args[0] ?? 'reports/abyss', size: [1280, 720], set: JSON.parse(opt('--set', '{}')) as object, sheet: id, cols: 3 }) // prettier-ignore
  for (const e of errors) console.log(`! ${e}`)
}
