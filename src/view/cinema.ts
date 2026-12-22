import { cast, illustrate, panelAt, portrait, type Card, type Mood, type Panel } from './story.js'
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
    const all = await Promise.allSettled(seq.map((id) => this.pic(this.root + this.book[id]!.path)))
    return all.every((r) => r.status === 'fulfilled')
  }
  async faces(id: string) {
    const list = (['neutral', 'doubt', 'relief'] as const).map((m) => `${this.root}portraits/${id}-${m}.webp`)
    await Promise.allSettled(
      [...list, `${this.media}art/shared/hud-0.webp`, `${this.root}cinema/open.webp`].map((u) => this.pic(u)),
    )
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
    if (im) illustrate(g, card, im, w, h, clock, low)
    else {
      g.fillStyle = '#0b1523'
      g.fillRect(0, 0, w, h)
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
    g.strokeStyle = '#ffe5ad'
    g.lineWidth = Math.max(1, h / 540)
    g.beginPath()
    g.arc(w / 2, h * 0.53, r, 0, Math.PI * 2)
    g.stroke()
  }
  /** Resident on the left inner third, Iri on the right one. */
  talk(c: HTMLCanvasElement, who: Speaker, iri: { mood: Mood; talking: boolean }, tick: number, low: boolean) {
    const w = c.width
    const h = c.height
    const g = c.getContext('2d')!
    g.clearRect(0, 0, w, h)
    const ease = low ? 0 : (1 - Math.min(tick / 36, 1)) ** 2
    const im = this.pics.get(`${this.root}portraits/${who.id}-${who.mood}.webp`)
    const t = low ? 0 : tick
    if (im && cast.includes(who.id)) {
      const ph = h * 0.96
      const pw = (ph * im.width) / im.height
      g.globalAlpha = who.talking ? 1 : 0.72
      portrait(g, im, who.id, who.mood, w / 3 - pw / 2 - w * 0.09 * ease, h - ph, pw, ph, t, who.talking && !low)
    }
    const sheet = this.pics.get(`${this.media}art/shared/hud-0.webp`)
    if (sheet) {
      const cell = sheet.width / 4
      const s = h * 0.74
      const bob = iri.talking && !low ? Math.sin(tick / 9) * h * 0.006 : 0
      g.globalAlpha = iri.talking ? 1 : 0.72
      const cx = (w * 2) / 3 + w * 0.09 * ease
      const cy = h - s / 2 - h * 0.05 + bob
      // Iri has no separate portrait, so the flower ring frames the face from the painting of the opened letter.
      const own = this.pics.get(`${this.root}cinema/open.webp`)
      if (own) {
        const side = own.height * 0.64
        g.save()
        g.beginPath()
        g.arc(cx, cy, s * 0.4, 0, Math.PI * 2)
        g.clip()
        g.drawImage(own, own.width * 0.46 - side / 2, 0, side, side, cx - s * 0.41, cy - s * 0.41, s * 0.82, s * 0.82)
        g.restore()
      }
      g.drawImage(sheet, 0, 0, cell, cell, (w * 2) / 3 - s / 2 + w * 0.09 * ease, h - s - h * 0.05 + bob, s, s)
    }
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
