/**
 * Cloth colours. Only the navy pixels of the coat and the red pixels of the scarf change, so skin, hair, leather,
 * gold trim and the painted shading stay as they are. The same rule exists for the graphics card and for menu pictures.
 */
export const COAT_RGB = [[0.2, 0.235, 0.33], [0.56, 0.68, 0.82], [0.55, 0.34, 0.4], [0.66, 0.49, 0.2], [0.1, 0.1, 0.19], [0.5, 0.45, 0.62]] as const // prettier-ignore
export const SCARF_RGB = [[0.7, 0.21, 0.18], [0.3, 0.42, 0.86], [0.94, 0.68, 0.24], [0.38, 0.55, 0.28], [0.56, 0.35, 0.8], [0.86, 0.84, 0.8]] as const // prettier-ignore
/** Mean brightness of the painted cloth. */
const COAT_L = 0.235
const SCARF_L = 0.33
const pack = (c: readonly number[]) =>
  (Math.round(c[0]! * 255) << 16) | (Math.round(c[1]! * 255) << 8) | Math.round(c[2]! * 255)
/** Colour of the loose scarf end behind the body. */
export const CLOTH = [0xba3e2e, ...SCARF_RGB.slice(1).map(pack)]
export const coatTint = (i: number) => (i > 0 && COAT_RGB[i] ? pack(COAT_RGB[i]) : 0x33415d)

const v3 = (c: readonly number[]) => `vec3(${c.map((x) => x.toFixed(3)).join(',')})`
const pick = (list: readonly (readonly number[])[]) =>
  list
    .slice(1)
    .map((c, i) => `if (i < ${(i + 1.5).toFixed(1)}) return ${v3(c)};`)
    .join(' ')
export const DYE = `
vec3 coatOf(float i){ ${pick(COAT_RGB)} return vec3(0.5); }
vec3 scarfOf(float i){ ${pick(SCARF_RGB)} return vec3(0.5); }
vec3 dye(vec3 c, float n, vec2 at){
  float coat = mod(n, 8.0); float scarf = floor(n / 8.0);
  float mx = max(c.r, max(c.g, c.b)) + 0.001;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  if (coat > 0.5) {
    float k = smoothstep(0.13, 0.26, (c.b - c.r) / mx) * (1.0 - smoothstep(0.42, 0.6, l)) * smoothstep(0.03, 0.09, l);
    vec3 to = coatOf(coat);
    if (coat > 4.5) to = 0.5 + 0.3 * cos(6.2832 * (l * 1.6 + at.y * 5.0 + vec3(0.0, 0.33, 0.62)));
    c = mix(c, clamp(to * (0.28 + 0.72 * l / ${COAT_L}), 0.0, 1.0), k);
  }
  if (scarf > 0.5) {
    float k = smoothstep(0.44, 0.58, (c.r - max(c.g, c.b)) / mx) * (1.0 - smoothstep(0.12, 0.22, (c.g - c.b) / mx));
    c = mix(c, clamp(scarfOf(scarf) * (0.2 + 0.8 * l / ${SCARF_L}), 0.0, 1.0), k);
  }
  return c;
}`

const step = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** The same rule for a still picture, in place. */
export function dyePixels(d: Uint8ClampedArray, n: number, width: number, height: number) {
  const coat = n % 8
  const scarf = Math.floor(n / 8)
  if (!coat && !scarf) return
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue
    let c = [d[i]! / 255, d[i + 1]! / 255, d[i + 2]! / 255]
    const mx = Math.max(...c) + 0.001
    const l = 0.299 * c[0]! + 0.587 * c[1]! + 0.114 * c[2]!
    const blend = (to: readonly number[], m: number, k: number) => {
      c = c.map((x, j) => x + (Math.max(0, Math.min(1, to[j]! * m)) - x) * k)
    }
    if (coat) {
      const k = step(0.13, 0.26, (c[2]! - c[0]!) / mx) * (1 - step(0.42, 0.6, l)) * step(0.03, 0.09, l)
      const y = Math.floor(i / 4 / width) / height
      const to =
        coat > 4 ? [0, 0.33, 0.62].map((p) => 0.5 + 0.3 * Math.cos(6.2832 * (l * 1.6 + y * 2 + p))) : COAT_RGB[coat]!
      if (k > 0) blend(to, 0.28 + (0.72 * l) / COAT_L, k)
    }
    if (scarf) {
      const k = step(0.44, 0.58, (c[0]! - Math.max(c[1]!, c[2]!)) / mx) * (1 - step(0.12, 0.22, (c[1]! - c[2]!) / mx))
      if (k > 0) blend(SCARF_RGB[scarf]!, 0.2 + (0.8 * l) / SCARF_L, k)
    }
    for (let j = 0; j < 3; j++) d[i + j] = c[j]! * 255
  }
}
