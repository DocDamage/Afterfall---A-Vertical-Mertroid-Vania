/* Painted cast */
import { PARTS } from './road-parts.ts'
import { WORKS } from './road-works.ts'
import { cast, panelAt, type Card, type Mood, type Panel } from './story.js'
import { fetchTwice } from './fetch.ts'

export interface Speaker { id: string; mood: Mood; talking: boolean } // prettier-ignore

/** Draws the illustrated story panels and the two portraits of a conversation on plain canvases. */
export class Cinema {
  readonly el: HTMLCanvasElement
  book: Record<string, Panel> = {}
  private readonly root: string
  private readonly media: string
  private pics = new Map<string, HTMLImageElement>()
  constructor(media: string) {
    this.media = media
    this.root = `${media}afterfall/`
    this.el = document.createElement('canvas')
    this.el.id = 'cinema'
    this.el.hidden = true
    this.el.setAttribute('aria-hidden', 'true')
  }
  async start() {
    this.book = (await (await fetchTwice(`${this.root}cinema.json`)).json()) as Record<string, Panel>
  }
  private async pic(url: string): Promise<HTMLImageElement> {
    const had = this.pics.get(url)
    if (had) return had
    const im = new Image()
    im.src = url
    await im.decode()
    this.pics.set(url, im)
    return im
  }
  /** Loads every panel of a sequence. A missing picture never blocks the story. */
  async panels(seq: readonly string[]): Promise<boolean> {
    if (!Object.keys(this.book).length) await this.start().catch(() => {})
    const all = await Promise.allSettled([
      ...seq.map((id) => this.pic(this.root + this.book[id]!.path)),
      this.pic(this.media + WORKS),
    ])
    return all.every((r) => r.status === 'fulfilled')
  }
  async faces(id: string) {
    await Promise.allSettled([id, 'hero'].map((k) => this.pic(`${this.media}painted/portraits/${k}.webp`)))
  }
  length(seq: readonly string[]) {
    return seq.reduce((n, id) => n + (this.book[id]?.ticks ?? 0), 0)
  }
  at(seq: string[], age: number): Card | null {
    return panelAt(this.book, seq, age)
  }
  picture(id: string): HTMLImageElement | undefined {
    const p = this.book[id]
    return p && this.pics.get(this.root + p.path)
  }
  /** One frame of a sequence. `hole` shows live play through a growing pinprick. */
  draw(card: Card, clock: number, low: boolean, hole?: { source: HTMLCanvasElement; size: number }) {
    const c = this.el
    const w = (c.width = Math.min(1920, Math.round(c.clientWidth * devicePixelRatio)) || 1280)
    const h = (c.height = Math.round((w * (c.clientHeight || 720)) / (c.clientWidth || 1280)))
    const g = c.getContext('2d')!
    const im = this.picture(card.id)
    g.fillStyle = '#0b1523'
    g.fillRect(0, 0, w, h)
    const sheet = this.pics.get(this.media + WORKS)
    if (im) {
      const u = Math.min(1, card.elapsed / 36)
      const zoom = low ? 1 : 1 + (card.id === 'rest' ? 0.21 : 0.045) * card.progress
      const z = zoom * Math.min(w / im.width, h / im.height)
      g.save()
      g.globalAlpha = low ? 1 : 0.34 + 0.66 * u * u * (3 - 2 * u)
      g.drawImage(im, (w - z * im.width) / 2, (h - z * im.height) / 2, z * im.width, z * im.height)
      if (sheet && card.id === 'chorus')
        for (let i = 0; i < 9 && i * 33 <= card.elapsed; i++) {
          const size = h * 0.105
          g.drawImage(
            sheet,
            ...PARTS.spark,
            w * (0.16 + 0.085 * i) - size / 2,
            h * (0.38 + 0.05 * Math.sin(i)) - size / 2,
            size,
            size,
          )
        }
      if (sheet && !low && card.id === 'moth')
        for (let k = 0; k < 17; k++) {
          const size = (0.017 + 0.005 * (k % 3)) * h
          const x = w * (0.5 + 0.19 * Math.sin(k * 2 + clock * 0.02)),
            y = h * (0.53 + 0.17 * Math.cos(k * 3 + clock * 0.01))
          g.drawImage(
            sheet,
            ...PARTS.butterfly,
            x - size / 2,
            y - size * 0.35,
            size * (0.72 + 0.28 * Math.cos(k + clock * 0.16)),
            size * 0.7,
          )
        }
      g.restore()
    }
    if (!hole || hole.size <= 0) return
    const r = hole.size * Math.hypot(w, h) * 0.5
    g.save()
    g.beginPath()
    g.arc(w / 2, h * 0.53, r, 0, Math.PI * 2)
    g.clip()
    // The bridge is seen whole and small at first, then it fills the frame.
    const z = Math.min(1, Math.max(0.22, (2.2 * r) / h))
    const cy = h * (0.5 + 0.03 * ((1 - z) / 0.78))
    g.drawImage(hole.source, w / 2 - (w * z) / 2, cy - h * 0.5 * z, w * z, h * z)
    g.restore()
    if (sheet) g.drawImage(sheet, ...PARTS.runes, w / 2 - r * 1.12, h * 0.53 - r * 1.12, r * 2.24, r * 2.24)
  }
  /** Resident on the left inner third, Iri on the right one. */
  talk(c: HTMLCanvasElement, who: Speaker, iri: { mood: Mood; talking: boolean }, tick: number, low: boolean) {
    const w = c.width
    const h = c.height
    const g = c.getContext('2d')!
    g.clearRect(0, 0, w, h)
    const ease = low ? 0 : (1 - Math.min(tick / 36, 1)) ** 2
    const draw = (id: string, actor: { mood: Mood; talking: boolean }, right: boolean) => {
      const im = this.pics.get(`${this.media}painted/portraits/${id}.webp`)
      if (!im || (!right && !cast.includes(id))) return
      const variant = actor.mood === 'doubt' ? [5, 4, 10] : actor.mood === 'relief' ? [15, 1, 3] : [0, 4, 11]
      const blink = !low && (tick + (right ? 190 : 0)) % 479 > 462
      const frame = blink ? 14 : variant[!low && actor.talking ? [0, 1, 0, 2][Math.floor(tick / 110) % 4]! : 0]!
      const ph = Math.min(h * 0.96, w * 0.36)
      const pw = ph * 0.9
      g.save()
      g.globalAlpha = actor.talking ? 1 : 0.72
      g.translate(w * (right ? 2 / 3 : 1 / 3) + w * 0.09 * ease * (right ? 1 : -1), h)
      if (right) g.scale(-1, 1)
      g.drawImage(im, (frame % 4) * 288, Math.floor(frame / 4) * 320, 288, 320, -pw / 2, -ph, pw, ph)
      g.restore()
    }
    draw(who.id, who, false)
    draw('hero', iri, true)
    g.globalAlpha = 1
  }
  show(on: boolean) {
    this.el.hidden = !on
    if (!on) this.el.getContext('2d')?.clearRect(0, 0, this.el.width, this.el.height)
  }
  /** Decoded panels are large, so they are dropped as soon as a scene is over. */
  release() {
    this.pics.clear()
  }
}
