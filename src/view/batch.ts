import * as THREE from 'three'
import { DYE } from './dye.ts'

export interface Tex {
  w: number
  h: number
  map: THREE.Texture
  mat: THREE.ShaderMaterial
}
const VERT = `
attribute vec4 geo; attribute vec4 tint; attribute vec4 mode;
varying vec2 vUv; varying vec4 vTint; varying vec4 vMode;
void main(){ vUv = geo.zw; vTint = tint; vMode = mode; gl_Position = projectionMatrix * viewMatrix * vec4(geo.xy, 0.0, 1.0); }`
// Textures are premultiplied on upload. mode = additive, flash, desaturate, cloth colours.
const FRAG = `
uniform sampler2D map; uniform float sharp; varying vec2 vUv; varying vec4 vTint; varying vec4 vMode;
${DYE}
void main(){
  vec4 t = texture2D(map, vUv, sharp);
  if (vMode.w > 0.0 && t.a > 0.01) t.rgb = dye(t.rgb / t.a, floor(vMode.w * 255.0 + 0.5), vUv) * t.a;
  float g = dot(t.rgb, vec3(0.299, 0.587, 0.114));
  vec3 c = mix(t.rgb, vec3(g), vMode.z);
  c = mix(c, vec3(t.a), vMode.y) * vTint.rgb * vTint.a;
  float a = t.a * vTint.a;
  gl_FragColor = vec4(c, a * (1.0 - vMode.x));
}`

/** Picks a slightly larger copy than the graphics chip would. Measured with tools/fidelity.ts. */
const SHARP = -0.6
export function makeTex(
  source: TexImageSource & { width: number; height: number },
  mips: boolean,
  size?: [number, number],
  pixels = false,
): Tex {
  const map = new THREE.Texture(source as HTMLImageElement)
  map.flipY = false
  map.premultiplyAlpha = false
  map.colorSpace = THREE.NoColorSpace
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping
  map.magFilter = pixels ? THREE.NearestFilter : THREE.LinearFilter
  map.generateMipmaps = mips
  map.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter
  map.needsUpdate = true
  return texOf(map, size?.[0] ?? source.width, size?.[1] ?? source.height, mips ? SHARP : 0)
}
/** Lets the batch draw any texture, for example a picture that was rendered a moment ago. */
export function texOf(map: THREE.Texture, w: number, h: number, sharp = 0): Tex {
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { map: { value: map }, sharp: { value: sharp } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  })
  return { w, h, map, mat }
}
export function freeTex(t: Tex) {
  t.map.dispose()
  t.mat.dispose()
  ;(t.map.image as ImageBitmap | undefined)?.close?.()
}

export interface Look {
  rot?: number
  flipX?: boolean
  flipY?: boolean
  /** Packed 0xRRGGBB multiplier. */
  tint?: number
  a?: number
  /** 0 is ordinary, 1 is additive. */
  add?: number
  flash?: number
  gray?: number
  /** Cloth colours of the courier: coat + 8 × scarf. */
  dye?: number
}
const NONE: Look = {}
/** Highest number of corners that a 16 bit index can name, divided by four. */
const MAX = 16384

/** Immediate-mode quads. Draw order is call order and neighbours that share a texture share a draw. */
export class Batch {
  readonly mesh: THREE.Mesh
  readonly geometry = new THREE.BufferGeometry()
  private geo = new Float32Array(MAX * 16)
  private tint = new Uint8Array(MAX * 16)
  private mode = new Uint8Array(MAX * 16)
  private mats: THREE.ShaderMaterial[] = []
  private n = 0
  private from = 0
  private last: Tex | null = null
  /** Bends everything that follows: x' = ax + cy + e and y' = bx + dy + f. The planes behind the shaft stand further away. */
  lens: readonly number[] | null = null
  /** Quads and draws of the previous frame. */
  quads = 0
  draws = 0
  constructor() {
    const index = new Uint16Array(MAX * 6)
    for (let i = 0; i < MAX; i++)
      index.set(
        [0, 1, 2, 2, 1, 3].map((k) => i * 4 + k),
        i * 6,
      )
    this.geometry.setIndex(new THREE.BufferAttribute(index, 1))
    const add = (name: string, a: Float32Array | Uint8Array, norm: boolean) => {
      const b = new THREE.BufferAttribute(a, 4, norm)
      b.setUsage(THREE.DynamicDrawUsage)
      this.geometry.setAttribute(name, b)
    }
    add('geo', this.geo, false)
    add('tint', this.tint, true)
    add('mode', this.mode, true)
    this.mesh = new THREE.Mesh(this.geometry, this.mats)
    this.mesh.frustumCulled = false
    this.mesh.matrixAutoUpdate = false
  }
  begin() {
    this.n = 0
    this.from = 0
    this.last = null
    this.lens = null
    this.mats.length = 0
    this.geometry.clearGroups()
  }
  /** Scale a layered sprite around its anchor, before the current plane transform. */
  scaled(x: number, y: number, k: number, draw: () => void) {
    const outer = this.lens
    const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = outer ?? []
    this.lens = [a * k, b * k, c * k, d * k, e + (1 - k) * (a * x + c * y), f + (1 - k) * (b * x + d * y)]
    try {
      draw()
    } finally {
      this.lens = outer
    }
  }
  /** Draws upside down around a height, for places where everything falls upward. */
  upended(y: number, draw: () => void) {
    const outer = this.lens
    const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = outer ?? []
    this.lens = [a, b, -c, -d, e + 2 * c * y, f + 2 * d * y]
    try {
      draw()
    } finally {
      this.lens = outer
    }
  }
  private cut() {
    if (this.last && this.n > this.from) {
      this.geometry.addGroup(this.from * 6, (this.n - this.from) * 6, this.mats.length)
      this.mats.push(this.last.mat)
    }
    this.from = this.n
  }
  /** Source rectangle in pixels from the top left, centre and size in world units. */
  quad(
    t: Tex | null,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    cx: number,
    cy: number,
    w: number,
    h: number,
    o: Look = NONE,
  ) {
    if (!t || this.n >= MAX || (o.a ?? 1) <= 0.003) return
    if (t !== this.last) {
      this.cut()
      this.last = t
    }
    const e = 0.5
    let u0 = (sx + e) / t.w
    let u1 = (sx + sw - e) / t.w
    let v0 = (sy + e) / t.h
    let v1 = (sy + sh - e) / t.h
    if (o.flipX) [u0, u1] = [u1, u0]
    if (o.flipY) [v0, v1] = [v1, v0]
    const c = o.rot ? Math.cos(o.rot) : 1
    const s = o.rot ? Math.sin(o.rot) : 0
    const hw = w / 2
    const hh = h / 2
    const g = this.geo
    let k = this.n * 16
    for (let i = 0; i < 4; i++) {
      const px = i & 1 ? hw : -hw
      const py = i & 2 ? -hh : hh
      g[k++] = cx + px * c - py * s
      g[k++] = cy + px * s + py * c
      g[k++] = i & 1 ? u1 : u0
      g[k++] = i & 2 ? v1 : v0
    }
    if (this.lens) this.bend(this.lens)
    const rgb = o.tint ?? 0xffffff
    const a = Math.min(1, o.a ?? 1) * 255
    const add = (o.add ?? 0) * 255
    const flash = (o.flash ?? 0) * 255
    const gray = (o.gray ?? 0) * 255
    k = this.n * 16
    for (let i = 0; i < 4; i++, k += 4) {
      this.tint[k] = rgb >> 16
      this.tint[k + 1] = (rgb >> 8) & 255
      this.tint[k + 2] = rgb & 255
      this.tint[k + 3] = a
      this.mode[k] = add
      this.mode[k + 1] = flash
      this.mode[k + 2] = gray
      this.mode[k + 3] = o.dye ?? 0
    }
    this.n++
  }
  private bend(m: readonly number[]) {
    const g = this.geo
    for (let k = this.n * 16, i = 0; i < 4; i++, k += 4) {
      const x = g[k]!
      const y = g[k + 1]!
      g[k] = m[0]! * x + m[2]! * y + m[4]!
      g[k + 1] = m[1]! * x + m[3]! * y + m[5]!
    }
  }
  /**
   * Four free corners: top left, top right, bottom left, bottom right. `g` holds x, y in the world and u, v in pixels for
   * each of them, `c` one packed colour with alpha in the highest byte. The painters of the shaft shear and bend with it.
   */
  free(t: Tex | null, g: ArrayLike<number>, c: number, add = 0) {
    if (!t || this.n >= MAX || c >>> 24 === 0) return
    if (t !== this.last) {
      this.cut()
      this.last = t
    }
    let k = this.n * 16
    for (let i = 0; i < 16; i += 4) {
      this.geo[k++] = g[i]!
      this.geo[k++] = g[i + 1]!
      this.geo[k++] = g[i + 2]! / t.w
      this.geo[k++] = g[i + 3]! / t.h
    }
    if (this.lens) this.bend(this.lens)
    k = this.n * 16
    for (let i = 0; i < 4; i++, k += 4) {
      this.tint[k] = (c >> 16) & 255
      this.tint[k + 1] = (c >> 8) & 255
      this.tint[k + 2] = c & 255
      this.tint[k + 3] = c >>> 24
      this.mode[k] = add * 255
      this.mode[k + 1] = this.mode[k + 2] = this.mode[k + 3] = 0
    }
    this.n++
  }
  end() {
    this.cut()
    for (const name of ['geo', 'tint', 'mode']) {
      const b = this.geometry.getAttribute(name) as THREE.BufferAttribute
      b.clearUpdateRanges()
      b.addUpdateRange(0, this.n * 16)
      b.needsUpdate = true
    }
    this.quads = this.n
    this.draws = this.mats.length
  }
  dispose() {
    this.geometry.dispose()
  }
}
