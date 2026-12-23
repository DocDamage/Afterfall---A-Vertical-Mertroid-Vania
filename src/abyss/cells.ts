/** Where the painted cells of the shaft lie on their pages. The order has to match tools/abyss/art.mjs. */
const OWN = ['epics', 'vision0', 'vision1', 'vision2', 'vision3', 'vision4', 'vision5', 'chapels']
const SHARED = ['viscera', 'organic', 'relicArt', 'flesh', 'angel', 'spirits', 'wild', 'beasts', 'idols', 'relics', 'ledges'] // prettier-ignore
export const CELL_W = 512
export const CELL_H = 341
const COLS = 4
const ROWS = 6
const PAGE = COLS * ROWS
const CELLS = SHARED.length * 9
export const COMMON = Array.from({ length: Math.ceil(CELLS / PAGE) }, (_, i) => `abyss/common-${i}.webp`)
export const SWARM = 'abyss/swarm.webp'

export interface Cell { page: string; x: number; y: number; cols: number; rows: number } // prettier-ignore
const known = new Map<string, Cell>()
export function cellOf(key: string, i: number): Cell {
  const name = `${key}${i}`
  let c = known.get(name)
  if (!c) {
    const own = OWN.indexOf(key)
    const n = own >= 0 ? own : SHARED.indexOf(key) * 9 + i
    const m = n % PAGE
    c = { page: own >= 0 ? `abyss/circle-${i}.webp` : COMMON[Math.floor(n / PAGE)]!, x: m % COLS, y: Math.floor(m / COLS), cols: COLS, rows: own >= 0 ? 2 : ROWS } // prettier-ignore
    known.set(name, c)
  }
  return c
}
