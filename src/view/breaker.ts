import type { View } from './scene.ts'
const art = new URL('./gravity-art/breaker.png', import.meta.url).href
// The back crest rolls up behind the stern. A second, lower breaker washes over the keel.
export function breaker(v: View, x: number, feet: number, face: number, time: number, front: boolean, alpha: number) {
  const tex = v.assets.get(art)
  if (!tex) return
  const motion = v.o.calm ? 0 : 1
  const phase = time * 0.81 + (front ? 0.38 : 0)
  const cycle = phase - Math.floor(phase)
  const frame = v.o.calm ? 1 : cycle * 4
  const blend = frame % 1
  const width = front ? 8.8 : 11.8
  const h = (front ? 1.86 : 5.85) * (1 + 0.08 * motion * Math.sin(phase * 2 * Math.PI))
  const cx = x + face * ((front ? 1.25 : -2.45) - motion * 0.52 * Math.cos(phase * 2 * Math.PI))
  const base = feet - (front ? 0.48 : 0.26) + motion * 0.08 * Math.sin(phase * 2 * Math.PI)
  // Coordinates are measured from the painted foam bounds, excluding the gutters.
  const scale = tex.w / 1254
  const layer = (f: number, a: number) =>
    v.b.quad(
      tex,
      (f % 2) * 627 * scale,
      (f < 2 ? 144 : 750) * scale,
      626 * scale,
      344 * scale,
      cx,
      base + h / 2,
      width,
      h,
      { flipX: front ? face > 0 : face < 0, a: alpha * a },
    )
  layer(Math.floor(frame), 1 - blend * blend)
  if (blend) layer((Math.floor(frame) + 1) % 4, blend)
  if (!motion || front) return
  for (let i = 0; i < 22; i++) {
    const age = (time * 1.52 + i * 0.618) % 1
    const dx = -5.1 + age * (2.25 + Math.sin(i) * 1.6)
    const dy = 2.2 + age * (5.1 + 1.2 * Math.cos(i * 21)) - 7 * age * age
    const r = 0.065 + (i % 4) * 0.024
    v.kit('glow', x + face * dx, feet + dy, r, r * 1.48, { tint: 0xb9ffff, a: (1 - age) * alpha, add: 1 })
  }
}
