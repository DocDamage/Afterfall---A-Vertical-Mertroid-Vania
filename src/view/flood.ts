import * as THREE from 'three'
import type { Tex } from './batch.ts'
import type { View } from './scene.ts'

const PAINT = new URL('./gravity-art/breaker.png', import.meta.url).href
/** Deep water, its lit side and its foam, for the drowned aqueduct and for the burning river. */
const RIVER: Record<string, [number, number, number]> = {
  limbo: [0x05212b, 0x2c7f7d, 0xf1efdd],
  wrath: [0x1a0a10, 0x8d3a28, 0xffdfb8],
}
/** Depth of the water above the floor of the arena. */
export const DEPTH = 1.15
const VERT = `
attribute vec4 geo; attribute vec4 tint; attribute vec4 mode; varying vec2 at; varying float strength;
void main(){ at = geo.zw; strength = tint.a + mode.x * 0.0; gl_Position = projectionMatrix * viewMatrix * vec4(geo.xy, 0.0, 1.0); }`
/** Height of the river at x. The script below computes the same number, so the boat rides what is drawn. */
const FRAG = `
precision highp float;
varying vec2 at; varying float strength;
uniform sampler2D paint; uniform float time; uniform float level; uniform float front; uniform vec4 boat; uniform vec2 wader; uniform vec3 deep; uniform vec3 lit; uniform vec3 foam;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; } return s; }
float wave(float x, float lag){
  float t = time - lag, d = (x - boat.x) * boat.y;
  float h = 0.13 * sin(x * 0.55 - t * 1.3) + 0.075 * sin(x * 1.27 + t * 1.9) + 0.03 * sin(x * 3.1 - t * 3.1);
  float push = 0.55 + boat.z;
  h += push * 0.95 * exp(-(d - 3.3) * (d - 3.3) * 0.9);
  h += (0.7 + boat.z) * 1.7 * exp(-(d + 3.6) * (d + 3.6) * 0.32) * (1.0 + 0.16 * sin(t * 2.6));
  h -= 0.22 * exp(-d * d * 0.22);
  h += push * 0.26 * sin(d * 1.9 + t * 4.2) * exp(-abs(d + 5.5) * 0.3) * step(d, -3.4);
  return h;
}
// A piece of the painted wave without any gap. Mirrored, so that no seam shows.
vec3 stroke(vec2 p){ vec2 q = abs(fract(p * 0.5) * 2.0 - 1.0); vec4 c = texture2D(paint, vec2(mix(0.10, 0.31, q.x), mix(0.772, 0.842, q.y))); return c.a > 0.01 ? c.rgb / c.a : lit; }
vec4 page(vec2 u, float n){ vec2 q = vec2(u.x, 1.0 - u.y);
  return texture2D(paint, vec2((mod(n, 2.0) * 627.0 + 2.0 + q.x * 622.0) / 1254.0, ((n < 2.0 ? 144.0 : 750.0) + q.y * 340.0) / 1254.0)); }
void main(){
  float x = at.x, y = at.y, fade = strength;
  // The further surface lies a little higher and moves by itself, which gives the river its breadth.
  float top = level + (front > 0.5 ? wave(x, 0.0) * 0.72 - 0.42 * level : wave(x, 0.55) + 0.24);
  float side = smoothstep(13.95, 13.3, abs(x));
  top += (1.0 - side) * 0.35 * (0.5 + 0.5 * sin(time * 2.2 + sign(x)));
  float d = (x - boat.x) * boat.y;
  float churn = exp(-(d + 3.4) * (d + 3.4) * 0.16) + 0.85 * exp(-(d - 3.3) * (d - 3.3) * 0.7) + 0.55 * step(d, -3.0) * exp((d + 3.0) * 0.16);
  churn += 0.7 * exp(-(x - wader.x) * (x - wader.x) * 3.2) * step(0.0, wader.y);
  // Small water breaks the outline, most of all where the hull cuts it.
  top += (fbm(vec2(x * 1.9 - boat.y * time * 0.8, time * 0.9 + front * 5.0)) - 0.48) * (0.26 + 0.75 * min(1.0, churn));
  float px = fwidth(y) + 0.004;
  float body = smoothstep(top + px, top - px, y);
  float under = top - y;
  vec2 flow = vec2(x * 0.34 - boat.y * time * 0.22, under * 0.62);
  float warp = fbm(flow * 2.1 + vec2(time * 0.13, -time * 0.21));
  vec3 brush = stroke(flow * vec2(0.55, 0.9) + (warp - 0.5) * 0.85);
  float light = dot(brush, vec3(0.299, 0.587, 0.114));
  float down = clamp(under / max(0.4, level * 1.5), 0.0, 1.0);
  vec3 c = mix(lit, deep, smoothstep(0.0, 1.0, down * 0.85 + 0.12));
  c = mix(c, mix(deep, lit, smoothstep(0.08, 0.62, light)) * 0.95 + brush * 0.30, 0.78);
  c = mix(c, foam, smoothstep(0.5, 0.86, light) * 0.4 * (1.0 - down * 0.7));
  // Light that breaks through the surface and wanders below it.
  float web = abs(fbm(vec2(x * 1.1 + time * 0.35, under * 1.7 - time * 0.2)) - fbm(vec2(x * 1.1 - time * 0.3, under * 1.7 + 3.0)));
  c += lit * pow(1.0 - clamp(web * 4.2, 0.0, 1.0), 5.0) * (1.0 - down) * 0.3;
  // Reflections lie in long flat strokes just under the crest.
  float glint = smoothstep(0.62, 0.86, noise(vec2(x * 1.3 - time * 0.6, under * 9.0 + time * 0.4))) * exp(-max(0.0, under) * 2.4);
  c += mix(lit, foam, 0.6) * glint * 0.4;
  float slope = (wave(x + 0.12, front > 0.5 ? 0.0 : 0.55) - wave(x - 0.12, front > 0.5 ? 0.0 : 0.55)) / 0.24;
  // Foam hangs together in threads: ridges of the noise, dragged along by the water.
  vec2 drag = vec2(x * 1.7 - boat.y * time * 0.75 + slope * under * 1.4, under * 2.6 - time * 0.45);
  float lace = fbm(drag + (warp - 0.5) * 1.6);
  float web2 = 1.0 - abs(2.0 * fbm(drag * 1.7 + 4.0) - 1.0);
  float rim = exp(-max(0.0, under) * (4.2 - 2.9 * clamp(churn, 0.0, 1.0)));
  float white = rim * smoothstep(0.42, 0.72, lace * 0.75 + 0.16 * abs(slope) + 0.4 * churn * lace);
  white = max(white, rim * smoothstep(0.86, 0.98, web2) * (0.5 + 0.5 * churn));
  white = max(white, smoothstep(0.10, 0.0, under) * (0.45 + 0.4 * lace));
  white = max(white, (1.0 - side) * rim * smoothstep(0.35, 0.65, lace));
  c = mix(c, foam, clamp(white, 0.0, 1.0) * 0.92);
  float a = body * mix(0.93, mix(0.34, 0.62, down), front);
  a = max(a, body * white * 0.95);
  if (y < 0.0) {
    // What runs over the stones falls in threads and is lost in the dark.
    float thread = smoothstep(0.52, 0.74, fbm(vec2(x * 2.6, 1.7)) + 0.12 * noise(vec2(x * 9.0, y * 0.9 + time * 5.0)));
    float run = noise(vec2(x * 11.0, y * 1.3 + time * 7.5));
    a = front * thread * (0.35 + 0.5 * run) * smoothstep(-3.6, -0.2, y);
    c = mix(lit, foam, 0.35 + 0.55 * run);
  }
  if (front < 0.5) {
    // Behind the stern the river rears up and breaks. Painted water, bent by the same currents and grown out of the surface.
    float lean = time * 0.62, step4 = floor(mod(lean, 4.0)), mixer = smoothstep(0.55, 1.0, fract(lean));
    vec2 u = vec2((d + 9.2) / 9.6, (y - level * 0.55) / 4.3);
    u += (vec2(fbm(vec2(d * 0.9 + time * 0.8, y * 1.1 - time * 0.9)), fbm(vec2(d * 1.1 - time * 0.7, y * 0.9 - time * 1.1 + 9.0))) - 0.48) * vec2(0.05, 0.085) * smoothstep(0.0, 0.5, u.y + 0.2);
    if (u.x > 0.01 && u.x < 0.99 && u.y > 0.01 && u.y < 0.99) {
      vec4 one = page(u, step4), two = page(u, mod(step4 + 1.0, 4.0));
      vec4 w = mix(one, two, mixer) * smoothstep(0.02, 0.16, u.y) * smoothstep(0.0, 0.14, u.x) * smoothstep(1.0, 0.8, u.x) * side;
      vec3 own = w.a > 0.01 ? w.rgb / w.a : lit;
      float grey = dot(own, vec3(0.299, 0.587, 0.114));
      own = mix(own, mix(mix(deep, lit, smoothstep(0.02, 0.45, grey)), foam, smoothstep(0.4, 0.85, grey)), 0.55);
      c = mix(clamp(c, 0.0, 1.0), own, body > 0.5 ? w.a : 1.0);
      a = max(a, w.a * 0.96);
    }
  }
  // The last sheet only closes over the legs of whoever stands in the river.
  if (wader.y > 0.5) a *= smoothstep(1.35, 0.35, abs(x - wader.x)) * 0.85;
  a *= fade;
  gl_FragColor = vec4(c * a, a);
}`
const rgb = (n: number) => new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
/** The same surface as in the shader, for everything that floats. */
export function swell(x: number, t: number, lag: number, boat: readonly [number, number, number]): number {
  t -= lag
  const d = (x - boat[0]) * boat[1]
  const push = 0.55 + boat[2]
  const e = (u: number, k: number) => Math.exp(-u * u * k)
  let h = 0.13 * Math.sin(x * 0.55 - t * 1.3) + 0.075 * Math.sin(x * 1.27 + t * 1.9) + 0.03 * Math.sin(x * 3.1 - t * 3.1)
  h += push * 0.95 * e(d - 3.3, 0.9) + (0.7 + boat[2]) * 1.7 * e(d + 3.6, 0.32) * (1 + 0.16 * Math.sin(t * 2.6))
  h -= 0.22 * e(d, 0.22)
  if (d <= -3.4) h += push * 0.26 * Math.sin(d * 1.9 + t * 4.2) * Math.exp(-Math.abs(d + 5.5) * 0.3)
  return h
} // prettier-ignore

/** The river of the ferryman: two sheets of water from wall to wall, one behind the figures and one before their feet. */
export class Flood {
  private sheets: Tex[] = []
  private speed = 0
  private at = 0
  private clock = -1
  private make(map: THREE.Texture, front: number): Tex {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        paint: { value: map }, time: { value: 0 }, level: { value: 1 }, front: { value: front }, boat: { value: new THREE.Vector4() }, wader: { value: new THREE.Vector2(99, -1) },
        deep: { value: rgb(0) }, lit: { value: rgb(0) }, foam: { value: rgb(0) },
      },
    }) // prettier-ignore
    return { w: 1, h: 1, map, mat }
  }
  private spare: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null
  /**
   * Lets the graphics driver build the water in the background. That takes it almost a second, which would otherwise
   * stop the picture at the very moment the ferryman appears. The spare sheet keeps the result alive between fights.
   */
  warm(gl: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, quads: THREE.BufferGeometry) {
    this.spare?.material.dispose()
    this.spare = new THREE.Mesh(quads, this.make(new THREE.Texture(), 0).mat as THREE.ShaderMaterial)
    void gl.compileAsync(this.spare, cam, scene).catch(() => {})
  }
  /** Reads where the boat is. Returns how it lies in the water: its lift and its tilt. */
  steer(v: View, id: string, x: number, face: number, a: number): { lift: number; tilt: number } | null {
    const art = v.assets.get(PAINT)
    if (!art) return null
    if (this.sheets[0]?.map !== art.map) {
      this.dispose()
      this.sheets = [this.make(art.map, 0), this.make(art.map, 1), this.make(art.map, 1)]
    }
    const t = v.o.calm ? 2 : v.time
    const dt = t - this.clock
    // The bow wave grows with the way the boat makes and sinks back slowly.
    if (dt > 0 && dt < 0.2) this.speed += (Math.min(1, Math.abs(x - this.at) / dt / 9) - this.speed) * Math.min(1, dt * 5)
    else if (dt) this.speed = 0
    this.at = x
    this.clock = t
    const level = DEPTH * Math.min(1, a * 1.2)
    const [deep, lit, foam] = RIVER[id] ?? RIVER.limbo!
    for (const s of this.sheets) {
      const u = s.mat.uniforms
      u.time!.value = t
      u.level!.value = level
      ;(u.boat!.value as THREE.Vector4).set(x, face, this.speed, 0)
      u.deep!.value = rgb(deep)
      u.lit!.value = rgb(lit)
      u.foam!.value = rgb(foam)
    }
    const at = (d: number) => swell(x + d, t, 0.25, [x, face, this.speed])
    return { lift: level * 0.62 + 0.55 * swell(x, t, 0, [x, face, 0]) + 0.1, tilt: Math.max(-0.07, Math.min(0.07, (at(1.6) - at(-1.6)) * 0.05)) }
  } // prettier-ignore
  /** Somebody at x stands in the river, or nobody does. */
  wade(x: number, wet: boolean) {
    this.sheets.forEach((s, i) => (s.mat.uniforms.wader!.value as THREE.Vector2).set(x, i === 2 ? 1 : wet ? 0 : -1))
  }
  draw(v: View, floor: number, part: 0 | 1 | 2, a: number, x = 0) {
    const s = this.sheets[part]
    if (!s) return
    const x0 = part === 2 ? Math.max(-14.05, x - 1.5) : -14.05
    const x1 = part === 2 ? Math.min(14.05, x + 1.5) : 14.05
    const y0 = part === 1 ? -3.6 : part ? 0.02 : -0.02
    const y1 = DEPTH + 3.6
    // Texture coordinates are places in the world: metres from the middle and above the floor.
    v.b.free(s, [x0, floor + y1, x0, y1, x1, floor + y1, x1, y1, x0, floor + y0, x0, y0, x1, floor + y0, x1, y0], ((Math.round(255 * Math.min(1, a)) << 24) | 0xffffff) >>> 0) // prettier-ignore
  }
  /** Drops that the bow and the stern throw up. They fall back into the river. */
  spray(v: View, x: number, floor: number, face: number, a: number) {
    if (v.o.calm) return
    const t = v.time
    for (let i = 0; i < 46; i++) {
      const age = (t * (0.95 + 0.4 * ((i * 0.37) % 1)) + i * 0.618) % 1
      const bow = i % 3 === 0
      const dx = bow ? 3.4 + age * (1.2 + 1.5 * Math.abs(Math.sin(i * 5.1))) : -3.9 - age * (0.5 + 2.1 * Math.abs(Math.sin(i * 3.7)))
      const rise = (bow ? 3.1 : 4.6) * (0.55 + 0.45 * Math.abs(Math.cos(i * 2.3)) + 0.4 * this.speed)
      const dy = DEPTH + (bow ? 0.7 : 1.5) + age * rise - 6.4 * age * age
      if (dy < DEPTH * 0.5) continue
      const r = 0.07 + (i % 4) * 0.035
      v.kit('glow', x + face * dx, floor + dy, r * 1.6, r * 2.2, { tint: 0xeafff8, a: (1 - age) * 0.9 * a, add: 0.5 })
    }
  } // prettier-ignore
  dispose() {
    for (const s of this.sheets) s.mat.dispose()
    this.sheets = []
  }
}
