import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { baseContent } from '../../src/content/base.ts'
import { SPARK } from '../../src/ui/sparks.ts'
import { SKY } from '../../src/view/pack.ts'

interface Table { pages: [string, number, number][]; clips: Record<string, { w: number; h: number; f: (0 | number[])[] }>; tiles: Record<string, [number, number, number]> } // prettier-ignore
const file = (p: string) => new URL(`../../${p}`, import.meta.url)
const table = JSON.parse(readFileSync(file('public/pack/vfx.json'), 'utf8')) as Table
const source = readFileSync(file('src/view/pack.ts'), 'utf8')
/** Every name of an effect in the view: one, or some that take turns. */
const named = new Set([...source.matchAll(/'(\d+\.\w+(?:\|\d+\.\w+)*)'/g)].flatMap((m) => m[1]!.split('|')))

describe('supplied effects', () => {
  it('packs all 298 effects and 31 kinds of weather', () => {
    expect(Object.keys(table.clips).length + Object.keys(table.tiles).length).toBeGreaterThanOrEqual(298)
    expect(Object.keys(table.tiles)).toHaveLength(31)
    for (const [page] of table.pages) expect(existsSync(file(`public/pack/vfx/${page}`)), page).toBe(true)
    for (const n of Object.keys(table.tiles)) expect(existsSync(file(`public/pack/vfx/tile-${n}.webp`)), n).toBe(true)
  })
  it('keeps every frame inside its sheet', () => {
    for (const [id, c] of Object.entries(table.clips)) {
      expect(c.f.some(Boolean), id).toBe(true)
      for (const f of c.f) {
        if (!f) continue
        const [page, x, y, w, h] = f as [number, number, number, number, number]
        const [, pw, ph] = table.pages[page]!
        expect(x >= 0 && y >= 0 && x + w <= pw && y + h <= ph, id).toBe(true)
      }
    }
  })
  it('shows every effect somewhere in play and names none that is missing', () => {
    expect([...named].filter((id) => !table.clips[id])).toEqual([])
    expect(Object.keys(table.clips).filter((id) => !named.has(id))).toEqual([])
  })
  it('gives every world weather and uses every kind', () => {
    const wet = [
      ...source.slice(source.indexOf('const WET'), source.indexOf('const STORM')).matchAll(/\[(\d+), '/g),
    ].map((m) => Number(m[1]))
    const used = new Set([...Object.values(SKY).flatMap((l) => l.map(([tile]) => tile)), ...wet])
    expect(Object.keys(table.tiles).filter((n) => !used.has(Number(n)))).toEqual([])
    expect([...used].filter((n) => n && !table.tiles[n])).toEqual([])
    const worlds = new Set(Object.values(baseContent().rooms).map((r) => r.world))
    expect([...worlds].filter((w) => !SKY[w])).toEqual([])
  })
  it('finds every light of the menus', () => {
    for (const ids of Object.values(SPARK)) for (const id of ids.split('|')) expect(table.clips[id], id).toBeTruthy()
  })
})
