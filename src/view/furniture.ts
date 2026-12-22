import type { Batch, Look } from './batch.ts'
import { freeTex, makeTex, type Tex } from './batch.ts'

/**
 * Furniture of the Station and the annexes. The art package holds the figures, letters, seals and windows but no
 * tables or shelves, so these small pieces are painted once, on first use, in the ink, wood and brass of the package.
 */
type G2 = CanvasRenderingContext2D
interface Piece {
  /** Size in metres. The lowest edge of a piece stands on the ground. */
  w: number
  h: number
  draw: (g: G2, w: number, h: number) => void
}
const PX = 96
const INK = '#1a1411'
const WOOD = ['#5a3a24', '#7d5433', '#a97a4a'] as const
const BRASS = ['#7c5524', '#c08f43', '#f1cf7f'] as const
const STONE = ['#4b5a62', '#71838a', '#a9b9b8'] as const

/** A filled shape with a dark line around it, as in the painted sheets. */
function shape(g: G2, fill: string | CanvasGradient, path: () => void, line = 4) {
  g.beginPath()
  path()
  g.fillStyle = fill
  g.fill()
  if (!line) return
  g.lineWidth = line
  g.strokeStyle = INK
  g.stroke()
}
const box = (g: G2, x: number, y: number, w: number, h: number, r = 3) => g.roundRect(x, y, w, h, r)
function ramp(g: G2, y0: number, y1: number, c: readonly [string, string, string]) {
  const f = g.createLinearGradient(0, y0, 0, y1)
  f.addColorStop(0, c[2])
  f.addColorStop(0.35, c[1])
  f.addColorStop(1, c[0])
  return f
}
function across(g: G2, x0: number, x1: number, c: readonly [string, string, string]) {
  const f = g.createLinearGradient(x0, 0, x1, 0)
  f.addColorStop(0, c[1])
  f.addColorStop(0.3, c[2])
  f.addColorStop(1, c[0])
  return f
}
/** Fine lines of grain. They repeat exactly, because nothing here is random. */
function grain(g: G2, x: number, y: number, w: number, h: number, n: number) {
  g.lineWidth = 1.5
  g.strokeStyle = 'rgba(40,22,12,.42)'
  for (let i = 0; i < n; i++) {
    const at = y + ((i + 0.6) * h) / n
    g.beginPath()
    g.moveTo(x + ((i * 37) % 19), at)
    g.bezierCurveTo(x + w * 0.3, at - 3, x + w * 0.6, at + 3, x + w - ((i * 23) % 21), at)
    g.stroke()
  }
}
function leg(g: G2, x: number, y: number, h: number) {
  shape(g, across(g, x - 7, x + 7, WOOD), () => {
    g.moveTo(x - 7, y)
    g.lineTo(x + 7, y)
    g.lineTo(x + 5, y + h * 0.62)
    g.lineTo(x + 8, y + h)
    g.lineTo(x - 8, y + h)
    g.lineTo(x - 5, y + h * 0.62)
    g.closePath()
  })
}
function table(g: G2, w: number, h: number, cloth: string) {
  leg(g, 20, 18, h - 20)
  leg(g, w - 20, 18, h - 20)
  shape(g, WOOD[0], () => box(g, 22, h * 0.6, w - 44, 9), 3)
  shape(g, ramp(g, 2, 26, WOOD), () => box(g, 3, 3, w - 6, 20, 4))
  grain(g, 8, 6, w - 16, 14, 3)
  // A runner with a scalloped hem hangs over the edge.
  const [a, b] = [w * 0.3, w * 0.7]
  shape(
    g,
    cloth,
    () => {
      g.moveTo(a, 3)
      g.lineTo(b, 3)
      g.lineTo(b, 44)
      const n = 5
      for (let i = 0; i < n; i++) {
        const x = b - ((i + 1) * (b - a)) / n
        g.quadraticCurveTo(x + (b - a) / n / 2, 58, x, 44)
      }
      g.closePath()
    },
    3,
  )
  g.strokeStyle = BRASS[2]
  g.lineWidth = 2
  g.beginPath()
  g.moveTo(a + 3, 37)
  g.lineTo(b - 3, 37)
  g.stroke()
}
function books(g: G2, x: number, y: number, w: number, h: number, seed: number) {
  const hue = ['#a8463f', '#2b7d78', '#c98a3c', '#5a6ba5', '#7c5a8c', '#dcc48d']
  let at = x
  for (let i = 0; at < x + w - 9; i++) {
    const k = (i * 7 + seed * 5) % 11
    const bw = Math.min(10 + (k % 4) * 3, x + w - at)
    const bh = h * (0.7 + ((k * 3) % 5) * 0.06)
    shape(g, hue[(k + seed) % hue.length]!, () => box(g, at, y + h - bh, bw, bh, 1), 2)
    g.fillStyle = 'rgba(255,226,150,.8)'
    g.fillRect(at + 2, y + h - bh + 6, bw - 4, 2)
    g.fillRect(at + 2, y + h - 9, bw - 4, 2)
    at += bw + 1
  }
}

const PIECES = {
  table: { w: 2.5, h: 1.05, draw: (g, w, h) => table(g, w, h, '#2b6f70') },
  market: { w: 3, h: 1.05, draw: (g, w, h) => table(g, w, h, '#9c3f43') },
  desk: {
    w: 2.5,
    h: 1.05,
    draw(g, w, h) {
      leg(g, 18, 18, h - 20)
      shape(g, ramp(g, 20, h, WOOD), () => box(g, w * 0.56, 18, w * 0.38, h - 22))
      for (const y of [28, 56]) {
        shape(g, WOOD[1], () => box(g, w * 0.6, y, w * 0.3, 22), 2.5)
        shape(g, BRASS[2], () => g.arc(w * 0.75, y + 11, 3.5, 0, 7), 1.5)
      }
      shape(g, ramp(g, 2, 26, WOOD), () => box(g, 3, 3, w - 6, 20, 4))
      grain(g, 8, 6, w - 16, 14, 3)
    },
  },
  target: {
    w: 1.7,
    h: 2.4,
    draw(g, w, h) {
      for (const s of [-1, 1]) {
        g.lineCap = 'round'
        for (const [c, l] of [
          [INK, 17],
          [WOOD[1], 10],
        ] as const) {
          g.strokeStyle = c
          g.lineWidth = l
          g.beginPath()
          g.moveTo(w / 2 + s * 6, h * 0.4)
          g.lineTo(w / 2 + s * 46, h - 9)
          g.stroke()
        }
      }
      const y = w * 0.47
      const rings = ['#c79a55', '#e9d9ae', '#b8443f', '#e9d9ae', '#b8443f']
      rings.forEach((c, i) => shape(g, c, () => g.arc(w / 2, y, 68 - i * 14, 0, 7), i ? 2 : 4))
      // Straw shows in the rim, and old cuts cross the face.
      g.strokeStyle = 'rgba(70,40,14,.6)'
      g.lineWidth = 2
      for (let i = 0; i < 26; i++) {
        const a = (i * Math.PI * 2) / 26
        g.beginPath()
        g.moveTo(w / 2 + Math.cos(a) * 57, y + Math.sin(a) * 57)
        g.lineTo(w / 2 + Math.cos(a + 0.07) * 66, y + Math.sin(a + 0.07) * 66)
        g.stroke()
      }
      g.strokeStyle = 'rgba(38,20,12,.75)'
      g.lineWidth = 3
      for (const [ax, ay, bx, by] of [
        [-34, -26, -6, 4],
        [10, -36, 30, -8],
        [-18, 22, 16, 34],
      ] as const) {
        g.beginPath()
        g.moveTo(w / 2 + ax, y + ay)
        g.lineTo(w / 2 + bx, y + by)
        g.stroke()
      }
    },
  },
  quadrant: {
    w: 1.3,
    h: 0.8,
    draw(g, w, h) {
      shape(g, ramp(g, h - 22, h, STONE), () => box(g, 4, h - 22, w - 8, 19))
      shape(g, ramp(g, 4, h, BRASS), () => {
        g.arc(w / 2, h - 22, 46, Math.PI, 0)
        g.closePath()
      })
      g.strokeStyle = INK
      g.lineWidth = 2.5
      for (let i = 1; i < 8; i++) {
        const a = Math.PI + (i * Math.PI) / 8
        g.beginPath()
        g.moveTo(w / 2 + Math.cos(a) * 36, h - 22 + Math.sin(a) * 36)
        g.lineTo(w / 2 + Math.cos(a) * 43, h - 22 + Math.sin(a) * 43)
        g.stroke()
      }
    },
  },
  arm: {
    w: 0.42,
    h: 1.6,
    draw(g, w, h) {
      shape(g, across(g, w / 2 - 6, w / 2 + 6, BRASS), () => box(g, w / 2 - 6, 26, 12, h - 30, 5))
      const f = g.createRadialGradient(w / 2 - 5, 13, 1, w / 2, 18, 17)
      f.addColorStop(0, '#ffb3a4')
      f.addColorStop(0.4, '#d9484f')
      f.addColorStop(1, '#7d2029')
      shape(g, f, () => g.arc(w / 2, 19, 15, 0, 7))
    },
  },
  board: {
    w: 2.6,
    h: 2.8,
    draw(g, w, h) {
      for (const x of [30, w - 30]) leg(g, x, h * 0.6, h * 0.4 - 2)
      shape(g, ramp(g, 4, h * 0.72, WOOD), () => box(g, 4, 4, w - 8, h * 0.68, 6))
      const [x, y, bw, bh] = [18, 18, w - 36, h * 0.68 - 28] as const
      const f = g.createRadialGradient(w / 2, h * 0.34, 20, w / 2, h * 0.34, w * 0.62)
      f.addColorStop(0, '#f2e4bd')
      f.addColorStop(1, '#c9a96c')
      shape(g, f, () => box(g, x, y, bw, bh, 2), 3)
      // The descent as an old engraver would show it: ring below ring, narrowing.
      g.strokeStyle = 'rgba(98,62,32,.7)'
      g.lineWidth = 2
      for (let i = 0; i < 7; i++) {
        g.beginPath()
        g.ellipse(w / 2, y + 18 + i * 19, bw * 0.45 - i * 13, 9 - i * 0.7, 0, 0, 7)
        g.stroke()
      }
      for (const [cx, cy] of [
        [x + 5, y + 5],
        [x + bw - 5, y + 5],
        [x + 5, y + bh - 5],
        [x + bw - 5, y + bh - 5],
      ] as const)
        shape(g, BRASS[2], () => g.arc(cx, cy, 4, 0, 7), 1.5)
    },
  },
  bed: {
    w: 2.5,
    h: 1.35,
    draw(g, w, h) {
      shape(g, ramp(g, 4, h, WOOD), () => {
        g.moveTo(4, h - 3)
        g.lineTo(4, 26)
        g.quadraticCurveTo(14, 2, 24, 26)
        g.lineTo(24, h - 3)
        g.closePath()
      })
      shape(g, ramp(g, h * 0.45, h, WOOD), () => box(g, w - 22, h * 0.42, 17, h * 0.58 - 3))
      shape(g, WOOD[0], () => box(g, 22, h - 38, w - 42, 24))
      shape(g, '#eee3cb', () => box(g, 22, h - 60, w - 42, 26, 6), 3)
      shape(g, '#fff7e4', () => box(g, 28, h - 80, 54, 27, 12), 3)
      const [a, b] = [78, w - 20]
      shape(g, '#8d3f4d', () => {
        g.moveTo(a, h - 66)
        g.quadraticCurveTo((a + b) / 2, h - 78, b, h - 64)
        g.lineTo(b, h - 26)
        g.quadraticCurveTo((a + b) / 2, h - 18, a, h - 26)
        g.closePath()
      })
      g.save()
      g.clip()
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 2; j++) {
          g.fillStyle = (i + j) % 2 ? '#c98a4b' : '#2f7472'
          g.fillRect(a + 6 + i * 23, h - 64 + j * 20, 18, 15)
        }
      g.restore()
    },
  },
  plinth: {
    w: 0.8,
    h: 1,
    draw(g, w, h) {
      shape(g, ramp(g, 14, h, STONE), () => box(g, 14, 18, w - 28, h - 34, 1))
      g.strokeStyle = 'rgba(20,30,36,.5)'
      g.lineWidth = 2
      for (const x of [26, w / 2, w - 26]) {
        g.beginPath()
        g.moveTo(x, 26)
        g.lineTo(x, h - 22)
        g.stroke()
      }
      shape(g, STONE[2], () => box(g, 5, 4, w - 10, 16))
      shape(g, STONE[1], () => box(g, 5, h - 20, w - 10, 17))
    },
  },
  shelf: {
    w: 2.3,
    h: 2.9,
    draw(g, w, h) {
      shape(g, WOOD[0], () => box(g, 6, 16, w - 12, h - 20))
      shape(g, ramp(g, 2, 24, WOOD), () => {
        g.moveTo(2, 24)
        g.lineTo(2, 14)
        g.quadraticCurveTo(w / 2, -8, w - 2, 14)
        g.lineTo(w - 2, 24)
        g.closePath()
      })
      const n = 4
      const tall = (h - 40) / n
      for (let i = 0; i < n; i++) {
        const y = 28 + i * tall
        g.fillStyle = '#2a1a12'
        g.fillRect(17, y, w - 34, tall - 9)
        books(g, 19, y + 4, i === 1 ? w * 0.5 : w - 40, tall - 13, i + 1)
        // A globe stands where one row ends early.
        if (i === 1) {
          shape(g, '#3b8a8d', () => g.arc(w * 0.76, y + tall * 0.46, 17, 0, 7), 3)
          shape(g, BRASS[1], () => box(g, w * 0.76 - 9, y + tall - 18, 18, 7, 2), 2)
        }
        shape(g, WOOD[1], () => box(g, 12, y + tall - 9, w - 24, 8, 1), 2.5)
      }
    },
  },
  organ: {
    w: 2.5,
    h: 3.3,
    draw(g, w, h) {
      const n = 7
      const pw = 26
      for (let i = 0; i < n; i++) {
        const k = 1 - Math.abs(i - 3) / 3
        const x = w / 2 + (i - 3) * (pw + 3) - pw / 2
        const y = 8 + (1 - k) * 74
        shape(g, across(g, x, x + pw, BRASS), () => {
          g.moveTo(x, h * 0.66)
          g.lineTo(x, y + 9)
          g.quadraticCurveTo(x + pw / 2, y - 7, x + pw, y + 9)
          g.lineTo(x + pw, h * 0.66)
          g.closePath()
        })
        shape(g, INK, () => g.ellipse(x + pw / 2, h * 0.52, 6, 10, 0, 0, 7), 0)
      }
      shape(g, ramp(g, h * 0.62, h, WOOD), () => box(g, 8, h * 0.62, w - 16, h * 0.38 - 4))
      grain(g, 16, h * 0.76, w - 32, h * 0.18, 5)
      shape(g, '#f5ead0', () => box(g, 28, h * 0.68, w - 56, 14, 1), 2.5)
      g.fillStyle = INK
      for (let i = 0; i < 15; i++) if (i % 7 !== 2 && i % 7 !== 6) g.fillRect(36 + i * 12, h * 0.68, 6, 8)
      shape(g, WOOD[2], () => box(g, 18, h * 0.68 + 15, w - 36, 8, 2), 2.5)
    },
  },
  post: {
    w: 0.6,
    h: 3.1,
    draw(g, w, h) {
      const x = w / 2
      shape(g, across(g, x - 5, x + 5, BRASS), () => box(g, x - 5, 8, 10, h - 26, 3), 3)
      shape(g, BRASS[1], () => {
        g.moveTo(x - 22, h - 3)
        g.quadraticCurveTo(x - 8, h - 14, x - 7, h - 42)
        g.lineTo(x + 7, h - 42)
        g.quadraticCurveTo(x + 8, h - 14, x + 22, h - 3)
        g.closePath()
      })
      for (const y of [58, h * 0.55]) shape(g, BRASS[2], () => box(g, x - 9, y, 18, 8, 3), 2.5)
      g.strokeStyle = BRASS[1]
      g.lineWidth = 5
      g.beginPath()
      g.moveTo(x - 20, 24)
      g.quadraticCurveTo(x, 46, x + 20, 24)
      g.stroke()
    },
  },
  lift: {
    w: 2.7,
    h: 3.4,
    draw(g, w, h) {
      const arch = (m: number) => {
        g.moveTo(m, h - 2)
        g.lineTo(m, h * 0.38)
        g.bezierCurveTo(m, m + 6, w * 0.3, m, w / 2, m)
        g.bezierCurveTo(w * 0.7, m, w - m, m + 6, w - m, h * 0.38)
        g.lineTo(w - m, h - 2)
        g.closePath()
      }
      shape(g, ramp(g, 0, h, BRASS), () => arch(4), 5)
      const f = g.createLinearGradient(0, 0, 0, h)
      f.addColorStop(0, '#22405c')
      f.addColorStop(1, '#0f1a28')
      shape(g, f, () => arch(25), 4)
      for (const s of [-1, 1])
        for (const y of [h * 0.45, h * 0.64, h * 0.83])
          shape(g, BRASS[2], () => g.arc(w / 2 + s * (w / 2 - 15), y, 4.5, 0, 7), 2)
    },
  },
  grille: {
    w: 2.2,
    h: 3,
    draw(g, w, h) {
      g.lineWidth = 6
      for (const c of [INK, BRASS[1]]) {
        g.strokeStyle = c
        g.beginPath()
        for (let i = 0; i < 5; i++) {
          const x = 14 + (i * (w - 28)) / 4
          g.moveTo(x, h - 2)
          g.lineTo(x, 46 - Math.sin((i * Math.PI) / 4) * 34)
        }
        for (let i = 0; i < 4; i++)
          for (let y = 70; y < h - 40; y += 56) {
            const x = 14 + (i * (w - 28)) / 4
            const d = (w - 28) / 4
            g.moveTo(x, y)
            g.lineTo(x + d / 2, y + 28)
            g.lineTo(x + d, y)
          }
        g.stroke()
        g.lineWidth = 3
      }
    },
  },
  plaque: {
    w: 2,
    h: 1.05,
    draw(g, w, h) {
      shape(g, ramp(g, 2, h, ['#8d8d8d', '#d2d2d2', '#ffffff']), () => box(g, 4, 4, w - 8, h - 8, 14))
      g.strokeStyle = 'rgba(30,24,18,.55)'
      g.lineWidth = 3
      g.beginPath()
      box(g, 13, 13, w - 26, h - 26, 8)
      g.stroke()
      for (const x of [22, w - 22]) shape(g, '#fff', () => g.arc(x, h / 2, 4, 0, 7), 2)
    },
  },
  pot: {
    w: 2.7,
    h: 1.35,
    draw(g, w, h) {
      const c = across(g, 10, w - 10, ['#6d351d', '#b46a3a', '#f0a868'])
      for (const s of [0, 1]) {
        g.strokeStyle = INK
        g.lineWidth = 13
        g.beginPath()
        g.arc(s ? w - 18 : 18, h * 0.42, 14, 0, 7)
        g.stroke()
        g.strokeStyle = '#b46a3a'
        g.lineWidth = 6
        g.stroke()
      }
      shape(g, c, () => {
        g.moveTo(20, 16)
        g.lineTo(w - 20, 16)
        g.quadraticCurveTo(w - 18, h - 6, w - 64, h - 6)
        g.lineTo(64, h - 6)
        g.quadraticCurveTo(18, h - 6, 20, 16)
        g.closePath()
      })
      // A glass front shows how full the pot is.
      shape(g, '#17212c', () => box(g, 34, 28, w - 68, h - 54, 9), 4)
      shape(g, '#f0a868', () => box(g, 12, 5, w - 24, 15, 6))
    },
  },
  weight: {
    w: 0.8,
    h: 0.95,
    draw(g, w, h) {
      g.lineWidth = 12
      g.strokeStyle = INK
      g.beginPath()
      g.arc(w / 2, 20, 11, 0, 7)
      g.stroke()
      g.lineWidth = 5
      g.strokeStyle = BRASS[2]
      g.stroke()
      shape(g, across(g, 6, w - 6, BRASS), () => {
        g.moveTo(17, 30)
        g.lineTo(w - 17, 30)
        g.lineTo(w - 5, h - 4)
        g.lineTo(5, h - 4)
        g.closePath()
      })
      g.fillStyle = 'rgba(60,34,8,.5)'
      g.fillRect(12, h - 20, w - 24, 4)
    },
  },
  page: {
    w: 1.2,
    h: 1.5,
    draw(g, w, h) {
      const f = g.createLinearGradient(0, 0, w, h)
      f.addColorStop(0, '#fff8e2')
      f.addColorStop(1, '#cdb98c')
      shape(g, f, () => {
        g.moveTo(5, 8)
        g.quadraticCurveTo(w / 2, 1, w - 6, 6)
        g.quadraticCurveTo(w - 11, h / 2, w - 4, h - 26)
        g.lineTo(w - 26, h - 5)
        g.quadraticCurveTo(w / 2, h - 10, 6, h - 4)
        g.quadraticCurveTo(11, h / 2, 5, 8)
        g.closePath()
      })
      shape(
        g,
        '#e9dab2',
        () => {
          g.moveTo(w - 4, h - 26)
          g.lineTo(w - 26, h - 5)
          g.lineTo(w - 24, h - 27)
          g.closePath()
        },
        2.5,
      )
    },
  },
  fulcrum: {
    w: 1.1,
    h: 2.8,
    draw(g, w, h) {
      const x = w / 2
      shape(g, across(g, x - 7, x + 7, BRASS), () => box(g, x - 7, 14, 14, h - 34, 3))
      shape(g, ramp(g, h - 34, h, BRASS), () => {
        g.moveTo(5, h - 3)
        g.quadraticCurveTo(x - 10, h - 12, x - 9, h - 36)
        g.lineTo(x + 9, h - 36)
        g.quadraticCurveTo(x + 10, h - 12, w - 5, h - 3)
        g.closePath()
      })
      shape(g, BRASS[2], () => g.arc(x, 13, 10, 0, 7))
    },
  },
} as const satisfies Record<string, Piece>
export type PieceName = keyof typeof PIECES

export class Furniture {
  private tex: Tex | null = null
  private at = {} as Record<PieceName, [number, number, number, number]>
  private make() {
    const side = 1024
    const c = document.createElement('canvas')
    c.width = side
    let x = 0
    let y = 0
    let row = 0
    // Tall pieces first keep the rows full.
    const list = (Object.entries(PIECES) as [PieceName, Piece][]).sort((a, b) => b[1].h - a[1].h)
    for (const [id, p] of list) {
      const w = Math.round(p.w * PX)
      const h = Math.round(p.h * PX)
      if (x + w > side) {
        x = 0
        y += row + 4
        row = 0
      }
      this.at[id] = [x, y, w, h]
      x += w + 4
      row = Math.max(row, h)
    }
    c.height = y + row
    const g = c.getContext('2d')!
    g.lineJoin = 'round'
    for (const [id, p] of list) {
      const [ax, ay, w, h] = this.at[id]
      g.save()
      g.translate(ax, ay)
      p.draw(g, w, h)
      g.restore()
    }
    const im = g.getImageData(0, 0, c.width, c.height)
    const d = im.data
    for (let i = 0; i < d.length; i += 4) {
      const k = d[i + 3]! / 255
      d[i] = d[i]! * k
      d[i + 1] = d[i + 1]! * k
      d[i + 2] = d[i + 2]! * k
    }
    return makeTex(im, true)
  }
  clear() {
    if (this.tex) freeTex(this.tex)
    this.tex = null
  }
  /** Draws a piece with the middle of its lowest edge on a point. A turned piece keeps that point in place. */
  put(b: Batch, id: PieceName, x: number, fy: number, o: Look = {}, size = 1) {
    this.tex ??= this.make()
    const [ax, ay, w, h] = this.at[id]
    const tall = PIECES[id].h * size
    const r = o.rot ?? 0
    b.quad(
      this.tex,
      ax,
      ay,
      w,
      h,
      x - (Math.sin(r) * tall) / 2,
      fy + (Math.cos(r) * tall) / 2,
      PIECES[id].w * size,
      tall,
      o,
    )
  }
}
