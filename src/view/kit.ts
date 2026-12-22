import { makeTex, type Tex } from './batch.ts'

/** Small shapes drawn once at startup: flat fill, hatching, glow, ring, dashes and arrows. */
export const KIT = {
  white: [4, 4, 56, 56],
  hatch: [64, 0, 128, 128],
  glow: [192, 0, 128, 128],
  ring: [320, 0, 128, 128],
  dash: [0, 128, 128, 32],
  arrow: [128, 128, 64, 64],
  hex: [192, 128, 128, 128],
  fade: [448, 0, 32, 128],
  dot: [320, 128, 32, 32],
} as const satisfies Record<string, readonly [number, number, number, number]>
export type KitName = keyof typeof KIT

export function makeKit(): Tex {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = g.strokeStyle = '#fff'
  g.fillRect(0, 0, 64, 64)
  // Hatching repeats exactly every tile.
  g.save()
  g.beginPath()
  g.rect(64, 0, 128, 128)
  g.clip()
  g.lineWidth = 11
  for (let i = -128; i < 256; i += 32) {
    g.beginPath()
    g.moveTo(64 + i, 132)
    g.lineTo(64 + i + 136, -4)
    g.stroke()
  }
  g.restore()
  const glow = g.createRadialGradient(256, 64, 0, 256, 64, 64)
  glow.addColorStop(0, 'rgba(255,255,255,1)')
  glow.addColorStop(0.35, 'rgba(255,255,255,.42)')
  glow.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = glow
  g.fillRect(192, 0, 128, 128)
  g.fillStyle = '#fff'
  g.lineWidth = 7
  g.beginPath()
  g.arc(384, 64, 56, 0, 7)
  g.stroke()
  g.fillRect(8, 136, 48, 16)
  g.fillRect(72, 136, 48, 16)
  g.beginPath()
  g.moveTo(132, 134)
  g.lineTo(160, 162)
  g.lineTo(188, 134)
  g.lineTo(188, 158)
  g.lineTo(160, 188)
  g.lineTo(132, 158)
  g.fill()
  g.lineWidth = 6
  g.beginPath()
  for (let i = 0; i <= 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6
    g[i ? 'lineTo' : 'moveTo'](256 + Math.cos(a) * 58, 192 + Math.sin(a) * 58)
  }
  g.stroke()
  const fade = g.createLinearGradient(0, 0, 0, 128)
  fade.addColorStop(0, 'rgba(255,255,255,0)')
  fade.addColorStop(1, 'rgba(255,255,255,1)')
  g.fillStyle = fade
  g.fillRect(448, 0, 32, 128)
  g.fillStyle = '#fff'
  g.beginPath()
  g.arc(336, 144, 13, 0, 7)
  g.fill()
  const image = new ImageData(new Uint8ClampedArray(g.getImageData(0, 0, 512, 256).data), 512, 256)
  // Premultiply by hand because this source skips the bitmap decoder.
  const d = image.data
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3]! / 255
    d[i] = d[i]! * a
    d[i + 1] = d[i + 1]! * a
    d[i + 2] = d[i + 2]! * a
  }
  return makeTex(image, false)
}
