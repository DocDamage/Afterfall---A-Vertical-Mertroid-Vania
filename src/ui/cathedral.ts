import type { Siege } from '../abyss/road/siege.ts'

/** The bore is on the left. Its pivot is the centre of the rear wheel. */
export function cathedralGun(
  c: CanvasRenderingContext2D,
  image: HTMLImageElement,
  m: Siege,
  time: number,
  calm: boolean,
) {
  if (!image.naturalWidth) return
  const fire = m.stage === 2
  const age = fire ? m.charge / 120 : 0
  const turn = fire ? 1 : m.stage === 1 && !m.enemies.length ? m.charge / 72 : 0
  const tension = m.stage === 0 ? m.charge / 72 : 1
  const kick = fire && !calm ? Math.sin(Math.min(1, age * 3) * Math.PI) * 57 : 0
  const pulse = calm ? 0.6 : Math.sin(time * 8) * 0.11 + 0.72
  const light = (x: number, y: number, r: number, col: string, a: number) => {
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha = Math.min(1, a)
    const glow = c.createRadialGradient(x, y, 0, x, y, r)
    glow.addColorStop(0, col)
    glow.addColorStop(1, col + '00')
    c.fillStyle = glow
    c.fillRect(x - r, y - r, r * 2, r * 2)
    c.restore()
  }
  c.save()
  c.translate(1334 + kick, 644)
  // The barrel lifts as Rook hauls the breech down against its stop.
  c.rotate(0.155 * turn)
  c.drawImage(image, -1037, -332, 1236, 412)
  for (let j = 0; j < 6; j++) light(-690 + j * 100, -146, 67, '#ff5e14', pulse * (0.12 + 0.53 * tension))
  light(-905, -222, 40, '#ff3914', pulse * 0.86)
  const x = -961,
    y = -145
  light(x, y, 128, '#ff470a', 0.16 + tension * 0.56)
  light(x, y, 50, '#ffcc57', pulse * tension)
  if (!calm)
    for (let j = 0; j < 28; j++) {
      const u = (j * 0.618 + time * (0.62 + (j % 5) * 0.11)) % 1
      const px = x - 31 - u * (68 + (j % 7) * 17),
        py = y + Math.sin(17 * j + u * 3) * 43 - u * u * 91
      light(px, py, 3 + (j % 6), '#ff9f2c', (1 - u) * (0.33 + tension))
    }
  if (fire) {
    const strength = Math.max(0, 1 - age * 1.62)
    if (!calm)
      for (let i = 0; i < 22; i++) {
        const d = i / 21
        light(x - 37 - i * 25, y, 135 - 67 * d, i % 2 ? '#ff611c' : '#ffeba4', strength * (1 - d * 0.43) * 0.62)
      }
    light(x - 32, y, calm ? 114 : 325, '#ffd274', strength * 0.6)
  }
  c.restore()
}
