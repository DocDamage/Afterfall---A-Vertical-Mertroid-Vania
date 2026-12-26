import type { Batch, Tex } from './batch.ts'

/** Bleed the stamp's ink just outside its silhouette. These are faint
 * impressions of the same cel, underneath the intact, full-contrast drawing.
 * The travelling slivers move on game time, so hit stop holds them too. */
export function inkEdges(
  b: Batch,
  tex: Tex,
  tick: number,
  u: number,
  v: number,
  w: number,
  h: number,
  x: number,
  y: number,
  scale: number,
  face: number,
  g: number,
  alpha = 1,
) {
  const rose = 0xff86a5,
    blue = 0x80d9f6
  const flipX = face < 0,
    flipY = g < 0
  const drift = Math.sin(tick / 43)
  const print = (dx: number, dy: number, tint: number, a: number, row = 0, rows = h) => {
    const cy = y + g * (h / 2 - row - rows / 2 + dy) * scale
    b.quad(tex, u, v + row, w, rows, x + dx * scale, cy, w * scale, rows * scale, {
      flipX,
      flipY,
      flash: 1,
      tint,
      a: a * alpha,
      add: 0.26,
    })
  }
  // A feathered, two-ink fringe no more than two source pixels wide.
  print(-1.8, 0.65, rose, 0.095)
  print(1.8, -0.65, blue, 0.095)
  print(-0.92, 0.15, rose, 0.23 + drift * 0.035)
  print(0.92, -0.15, blue, 0.23 - drift * 0.035)
  // Only a few short rows slip out of register at once. No displacement
  // of the body, lighting flashes or copies of the simulation's whip.
  const phase = Math.floor(tick / 14)
  for (let i = 0; i < 3; i++) {
    const n = phase + i * 23
    const side = n % 2 ? 1 : -1
    const rows = 2 + (n % 2)
    const row = Math.floor((0.5 + 0.42 * Math.sin(n * 2.37 + i)) * (h - rows))
    print(side * (2.4 + 0.9 * Math.sin(n * 1.3)), 0, side > 0 ? blue : rose, 0.31, row, rows)
  }
}
