import type { Hint, Press } from '../input/press.ts'
import { h, picture } from './dom.ts'

interface Table { pages: [string, number, number][]; clips: Record<string, { w: number; h: number; f: (0 | number[])[] }> } // prettier-ignore
interface Spark { id: string; x: number; y: number; k: number; t: number; life: number; wait: number } // prettier-ignore
/** Pictures of the menus and of the display. Names parted by a bar take turns. */
export const SPARK = {
  pick: '6.15|5.7|1.9', choose: '4.8|5.6', begin: '11.8|5.8', buy: '4.31|5.14', wear: '1.6|5.2|2.32', locked: '3.24|3.30', turn: '5.3', adjust: '11.20', gift: '11.12', light: '5.18', win: '11.7', wound: '20.34', heal: '11.1', full: '6.24|2.35', purse: '1.10|5.19',
} // prettier-ignore
export type SparkName = keyof typeof SPARK
const SHOP = /^(broker|stall|services|forge|workshop|altar|parcel)$/
const GEAR = /^(loadout|arsenal|wardrobe|boonEdit|pick|garden|scarfHook|den)$/

/** Small lights over the menus and the display. They answer a press and are gone within a second. */
export class Sparks {
  readonly el = h('canvas', { id: 'sparks', width: '1920', height: '1080', hidden: true, 'aria-hidden': 'true' })
  /** Reduced motion and the particle setting switch them off. */
  on = true
  private table: Table | null = null
  private readonly img: HTMLImageElement[] = []
  private list: Spark[] = []
  private turns = 0
  private last = 0
  async load() {
    try {
      const r = await fetch(picture('pack/vfx.json'))
      if (!r.ok) return
      const t = (await r.json()) as Table
      for (const [file] of t.pages) {
        const i = new Image()
        i.src = picture(`pack/vfx/${file}`)
        this.img.push(i)
      }
      this.table = t
    } catch {
      // The menus work without them.
    }
  }
  /** One picture at a place of the 1920 by 1080 frame. */
  at(name: SparkName, x: number, y: number, k = 2, wait = 0) {
    if (!this.on || !this.table) return
    const all = SPARK[name].split('|')
    const id = all[this.turns++ % all.length]!
    const c = this.table.clips[id]
    if (!c) return
    if (this.list.length > 12) this.list.shift()
    this.list.push({ id, x, y, k, t: 0, life: c.f.length / (c.f.length > 22 ? 30 : 20), wait })
    if (this.list.length > 1 && !this.el.hidden) return
    this.el.hidden = false
    this.last = performance.now()
    requestAnimationFrame(this.draw)
  }
  /** At an element, measured from its left edge in shares of its width. */
  over(name: SparkName, el: Element | null | undefined, k = 2, across = 0.5) {
    const f = this.el.parentElement?.getBoundingClientRect()
    if (!el || !f?.width) return
    const r = el.getBoundingClientRect()
    if (r.width) this.at(name, ((r.left + r.width * across - f.left) * 1920) / f.width, ((r.top + r.height / 2 - f.top) * 1080) / f.height, k) // prettier-ignore
  }
  /** Answers a control of the menus. */
  press(kind: Press, s: Hint) {
    const me = document.activeElement
    const row = me instanceof HTMLElement && me.dataset.key ? me : null
    const page = s.screen ?? ''
    if (kind === 'Locked') this.over('locked', row, 1.8, 0.02)
    else if (kind === 'Tab') this.over('turn', row?.closest('.panel')?.querySelector('.tabs .on') ?? null, 2)
    else if (kind === 'Adjust') this.over('adjust', row?.querySelector('.val, .note') ?? row, 2)
    else if (kind === 'Open' && page === 'victory') this.at('win', 960, 420, 5)
    else if (kind === 'Open' && /^(boon|prize|parcel|result)$/.test(page)) {
      this.at('gift', 960, 430, 3.4)
      this.at('light', 960, 430, 5, 0.1)
    } else if (kind === 'Confirm') {
      if (SHOP.test(page)) this.over('buy', row, 2.4, 0.9)
      else if (GEAR.test(page)) this.over('wear', row, 2)
      else if (page === 'title' || page === 'prepare') this.over('begin', row, 2, 0.02)
      else this.over(s.over || s.danger ? 'choose' : 'pick', row, 1.8, 0.02)
    }
  }
  private draw = (now: number) => {
    const g = this.el.getContext('2d')
    const t = this.table
    if (!g || !t) return
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    g.clearRect(0, 0, 1920, 1080)
    if (!this.on) this.list = []
    for (const s of this.list) {
      if (s.wait > 0) {
        s.wait -= dt
        continue
      }
      s.t += dt
      const c = t.clips[s.id]!
      const f = c.f[Math.min(c.f.length - 1, Math.floor((s.t / s.life) * c.f.length))]
      if (!f) continue
      const [page, x, y, w, hh, dx, dy] = f as [number, number, number, number, number, number, number]
      const img = this.img[page]
      if (img?.complete && img.naturalWidth)
        g.drawImage(img, x, y, w, hh, s.x + (dx - c.w / 2) * s.k, s.y + (dy - c.h / 2) * s.k, w * s.k, hh * s.k)
    }
    this.list = this.list.filter((s) => s.t < s.life)
    if (this.list.length) requestAnimationFrame(this.draw)
    else this.el.hidden = true
  }
}
