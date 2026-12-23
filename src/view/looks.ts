import { D } from '../afterfall/kit/rules.ts'
import type { Place } from '../afterfall/looks.ts'

/** Scenery of a room. `kit` supplies walls and shelves, `paint` a painted plate and `layers` the added cutouts. */
export interface Borrow { kit: string; paint: string; layers: string; gray: number; tint: number; mote: string; drift: number; /** Complete painted plate outside the Afterfall folder, and its shade. */ plate?: string; shade?: number } // prettier-ignore
const row = (kit: string, id: string, mote: string, drift = -1, tint = 0xffffff, gray = 0): Borrow => ({ kit, paint: id, layers: id, gray, tint, mote, drift }) // prettier-ignore
export const BORROW: Record<string, Borrow> = {
  station: row('limbo', 'station', 'world.dust', 0.3),
  cistern: row('limbo', 'cistern', 'world.bubble', 1),
  mobius: row('fraud', 'mobius', 'world.dust', 0.6, 0xfff4e2),
  garden: row('gluttony', 'garden', 'world.petal', -0.8),
  fractal: row('refraction', 'fractal', 'world.spark', 0.5),
  library: row('wrath', 'library', 'world.ink', -0.7),
  negative: row('treachery', 'negative', 'world.bubble', 0.9),
  clock: row('reaper', 'clock', 'world.rain', -0.3),
  nursery: row('surface', 'nursery', 'world.pollen', 0.4),
  color: row('fraud', 'color', 'world.pigment', -0.8, 0xffffff, 1),
  dream: row('echo', 'dream', 'world.thread', 0.4),
  observer: row('heresy', 'observer', 'world.star', 0.3),
}
/** Painted places of the Unbound update. Walls and shelves come from the circle they belong to. */
const plate = (kit: string, file: string, shade = 0xffffff): Borrow => ({ kit, paint: file, layers: '', gray: 0, tint: 0xffffff, mote: '', drift: -1, plate: `unbound/art/${file}.webp`, shade }) // prettier-ignore
const SKIES = ['limbo', 'lust', 'gluttony', 'greed', 'wrath', 'heresy', 'violence', 'fraud', 'treachery', 'refraction', 'tidal', 'echo', 'heresy', 'reaper'] // prettier-ignore
SKIES.forEach((kit, i) => {
  BORROW[`ub.s${i}`] = plate(kit, `sky${i}`)
  if (i < 9) BORROW[`ub.u${i}`] = plate(kit, `sky${i}`, 0x8a93b0)
})
BORROW['ub.home'] = plate('limbo', 'location0')
BORROW['ub.gate'] = plate('limbo', 'location1')
BORROW['ub.hall'] = plate('wrath', 'location2')
/** The original circles with the cutouts that chapter 05 adds to their annexes. */
for (const b of D.branches)
  BORROW[`${b.from}+`] = { kit: b.from, paint: '', layers: b.from, gray: 0, tint: 0xffffff, mote: '', drift: 0 }
/** Name of the scenery that a place uses. Original rooms keep their own world. */
export const lookOf = (p: Place | null): string =>
  !p ? '' : p.annex ? (p.annex === 'bellspring' ? 'cistern' : `${p.world}+`) : p.world
