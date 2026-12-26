/** The painted adapters and the supplied spirit sheets. They publish one name each and read the simulation half by its names. */
import type { Row, World } from '../../abyss/kit.ts'
import '../../abyss/kit.ts'
import './kit/spirits.js'
import './paint/viscera.js'
import './paint/pools.js'
import './paint/theatre.js'
import './paint/spectacle.js'
import type { Pen, Pic } from './pen.ts'

export type Images = Record<string, Pic>
type Glow = (c: Pen, x: number, y: number, r: number, color: string) => void
type Line = (c: Pen, x: number, y: number, u: number, v: number, color: string, width?: number) => void
type Tile = (c: Pen, key: string, i: number, x: number, y: number, w: number, h: number) => void
type Text = (c: Pen, s: string, x: number, y: number, size?: number, color?: string) => void
export interface Art {
  images: Images
  tile: Tile
  glow: Glow
  line: Line
  text: Text
  beast(c: Pen, i: number, a: number): void
  wild(c: Pen, i: number, a: number): void
  ledge(c: Pen, i: number, a: number, w: number, open?: number): void
  px(x: number): number
  screen(y: number): number
}
export interface Ghost { age: number; id: number; dir: number; x: number; y: number; z: number; scale: number; meet: boolean; layer: number; reaction: number; kind: number; u: number } // prettier-ignore
/** The state that a painter sees: the courier where the picture shows them, and no creatures, since the game draws those. */
export type Look = World & { noGhosts?: boolean; walk?: number }
export interface Painters {
  Spectacle: {
    background(c: Pen, s: Look, n: number, art: Art): void
    surface(c: Pen, s: Look, r: Row, w: number, art: Art): void
    middle(c: Pen, s: Look, n: number, art: Art): void
    hint(s: Look): string
  }
  Theatre: { front(c: Pen, s: Look, n: number, art: Art): void; room(c: Pen, s: Look, tile: Tile, i: number): void }
  Viscera: {
    terrain(c: Pen, s: Look, r: Row, w: number, images: Images, tile: Tile, glow: Glow, line: Line): void
    actors(c: Pen, s: Look, px: (x: number) => number, screen: (y: number) => number, images: Images, glow: Glow, line: Line, text: Text): void
    courier(c: Pen, s: Look, images: Images): void
  }
  Pools: { contact(c: Pen, s: Look, px: (x: number) => number, screen: (y: number) => number): void }
  Spirits: { names: string[]; sample(s: Look): Ghost | null; draw(c: Pen, g: Ghost | null, art: Pick<Art, 'tile' | 'glow'>, pass: number): void }
} // prettier-ignore
export const painters = globalThis as unknown as Painters
