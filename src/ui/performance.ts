type Ctx = CanvasRenderingContext2D
type Speaker = 'R' | 'K' | 'E'
const sat = (t: number) => Math.min(1, Math.max(0, t))
const smooth = (t: number) => sat(t) ** 2 * (3 - 2 * sat(t))

// Time each word separately. Stops, hesitations and the lift on a question
// come from the line on screen. Listeners keep breathing after the last word.
export function delivery(line: string, seconds: number) {
  let t = seconds
  const words = line.trim().split(/\s+/)
  for (const [index, word] of words.entries()) {
    if (!word) continue
    const syllables = Math.max(1, word.match(/[aeiouy]+/gi)?.length ?? 0)
    const len = 0.095 + 0.137 * syllables + 0.008 * word.length
    const pause = /[.!?…]$/.test(word) ? 0.37 : /[,—]$/.test(word) ? 0.17 : 0.048
    if (t < len + pause) {
      const p = sat(t / len),
        stress = Math.sin(Math.PI * p) ** 2
      const open = Math.abs(Math.sin(Math.PI * p * syllables)) * Math.min(1, word.length * 0.23 + 0.32)
      return {
        open,
        stress,
        lift: word.endsWith('?') ? -stress : stress * 0.54,
        speaking: true,
        release: index === words.length - 1 ? smooth((len + pause - t) / 0.26) : 1,
      }
    }
    t -= len + pause
  }
  return { open: 0, stress: 0, lift: 0, speaking: false, release: 0 }
}

// Source-space hinges keep the feet planted. The collar, palm and helmet
// have independent poses, with a little follow-through at the end of a line.
export function perform(
  c: Ctx,
  role: Speaker,
  image: HTMLImageElement,
  x: number,
  y: number,
  size: number,
  face: number,
  time: number,
  line: string,
  age: number,
  calm: boolean,
) {
  if (!image.naturalWidth) return
  const rook = role === 'R',
    kit = role === 'K'
  const w = rook ? 256 : kit ? 64 : 49,
    h = rook ? 256 : kit ? 64 : 93
  const u = rook ? 0 : kit ? 0 : 912,
    v = role === 'E' ? 4 : 0
  const scale = size * (rook ? 1.38 / 256 : kit ? 1 / 64 : 1 / 90)
  const t = calm ? 0 : time
  const { open, lift, stress, release } = delivery(calm ? '' : line, age)
  const beat = calm ? 0 : Math.sin((t + (rook ? 0 : 1.2)) * (kit ? 3.65 : 2.85))
  const shift = calm ? 0 : Math.sin(t * 1.73 + (rook ? 0 : 3))
  const breath = beat * (rook ? 2.6 : 0.7)
  const gesture = calm ? 0 : smooth(age / 0.35) * release
  const pulse = stress * 0.34 + gesture * (0.53 + 0.18 * Math.sin(age * 3.9))
  const incline = (kit ? 0.08 : 0.045) * lift + beat * 0.02 + shift * 0.018
  c.save()
  c.translate(x, y)
  c.scale(scale * face, scale)
  c.translate(-w / 2, rook ? -230 : -h)
  c.imageSmoothingEnabled = rook
  const part = (
    l: number,
    top: number,
    r: number,
    b: number,
    ax: number,
    ay: number,
    angle: number,
    dy = 0,
    dx = 0,
  ) => {
    c.save()
    c.translate(ax + dx, ay + dy)
    c.rotate(angle)
    c.drawImage(image, u + l, v + top, r - l, b - top, l - ax, top - ay, r - l, b - top)
    c.restore()
  }
  // Subtle coloured ink rims for the speaking sprites, as on the road.
  const ink = () => {
    if (!calm) {
      c.shadowColor = role === 'E' ? '#ff619595' : '#87d9ff7f'
      c.shadowOffsetX = face * 1.45
    }
  }
  ink()
  if (rook) {
    part(0, 145, 256, 256, 128, 200, 0)
    part(0, 54, 142, 151, 120, 150, shift * 0.012, breath * 0.55)
    part(0, 0, 100, 55, 97, 54, -beat * 0.026, breath * 0.55)
    part(100, 0, 156, 56, 121, 53, incline, breath * 0.55 + lift)
    part(140, 94, 186, 127, 141, 105, -0.31 * pulse + beat * 0.038, breath * 0.55)
    c.shadowOffsetX = 0
    c.translate(121, 53 + breath * 0.55 + lift)
    c.rotate(incline)
    if (open > 0.09) {
      c.fillStyle = '#662f2b'
      c.fillRect(8, -2.2, 4.6, 1 + open * 2.3)
      c.fillStyle = '#de8864'
      c.fillRect(8.8, -1.3 + open * 2, 3, 0.8)
    }
    if (t % 3.7 > 3.57) {
      c.fillStyle = '#ba785b'
      c.fillRect(7.7, -10.4, 3.6, 1.4)
    }
  } else if (kit) {
    // A closed helm answers with a quick nod and a shift of the axe.
    part(0, 45, 64, 64, 32, 52, 0)
    part(0, 34, 64, 47, 33, 46, 0.022 * shift, breath * 0.38)
    part(0, 0, 26, 34, 26, 33, 0.05 * beat - pulse * 0.12, breath * 0.38)
    part(39, 0, 64, 34, 39, 33, 0.05 * beat - pulse * 0.12, breath * 0.38)
    part(26, 0, 39, 35, 32, 34, incline + 0.035 * open, breath * 0.38 + lift * 0.88)
  } else {
    // Ember's mask stays rigid. Tilt it towards Rook on the stressed beat.
    part(0, 47, 49, 93, 23, 55, 0)
    part(0, 22, 49, 49, 23, 48, shift * 0.028, breath)
    part(0, 0, 49, 23, 22, 22, incline - 0.063 * pulse, breath + lift * 0.48, shift * 0.72)
    c.shadowOffsetX = 0
    c.translate(22 + shift * 0.72, 22 + breath + lift * 0.48)
    c.rotate(incline - 0.063 * pulse)
    c.globalAlpha *= 0.35 + 0.6 * open
    c.fillStyle = '#ff4359'
    c.fillRect(0, -8.8, 2.4, 1 + open * 0.85)
    if (open > 0.17) {
      c.fillStyle = '#712635'
      c.fillRect(2.65, -3.75, 1.8, open * 1.5)
    }
  }
  c.restore()
}
