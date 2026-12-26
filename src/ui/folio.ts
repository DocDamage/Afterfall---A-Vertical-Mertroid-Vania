import { h, picture } from './dom.ts'
import type { Nav, Screen } from './nav.ts'

/** Painted place behind each page. A page that is missing here and lies over live play keeps the play in sight. */
const SCENES: Record<string, string> = {
  title: 'tower', slots: 'tower', copies: 'tower', boot: 'tower', noStorage: 'tower', fault: 'tower', letter: 'tower', summary: 'tower', result: 'tower', phase: 'tower',
  victory: 'nadir', credits: 'nadir', desk: 'nadir', gate: 'nadir', pass: 'nadir', portal: 'nadir',
  prepare: 'tower', map: 'tower', notes: 'tower', stationMap: 'tower', services: 'tower', board: 'tower', mode: 'tower', chronicle: 'tower', next: 'tower',
  journal: 'archive', archive: 'archive', stats: 'archive', bestiary: 'archive', book: 'archive', museum: 'archive', mural: 'archive', codex: 'archive', gallery: 'archive',
  broker: 'foundry', forge: 'foundry', workshop: 'foundry', lever: 'foundry', altar: 'foundry', parcel: 'foundry', stall: 'foundry',
  loadout: 'satchel', arsenal: 'satchel', boonEdit: 'satchel', garden: 'satchel', scarfHook: 'satchel', den: 'satchel',
  bell: 'cistern', draft: 'cistern', boon: 'cistern', arena: 'cistern', residence: 'cistern', rooms: 'cistern',
  training: 'mirror', routes: 'mirror', moves: 'mirror', previews: 'mirror', newControls: 'mirror', wardrobe: 'mirror',
  music: 'lake', settings: 'machine', clock: 'machine', pause: 'ferry',
} // prettier-ignore
/** Challenges have places of their own. The others share the tower. */
export const MODE_SCENE: Record<string, string> = {
  daily: 'cistern', post: 'cistern', infinite: 'cistern', survival: 'cistern', hardcore: 'lake', flawless: 'lake', letters: 'archive', nightmare: 'nadir', eclipse: 'nadir',
  random: 'foundry', forge: 'foundry', style: 'mirror', ascent: 'tower',
} // prettier-ignore
/** Pages that cannot be left by going back. */
const FIRM = new Set(['boot', 'title', 'noStorage', 'fault', 'saveError', 'artError', 'phase', 'victory'])

/** The picture behind a page and the controls below it. One layer serves every page, so nothing blinks while a page is rebuilt. */
export class Folio {
  readonly back = h('div', { id: 'backdrop', hidden: true, 'aria-hidden': 'true' }, h('div', { class: 'ink' }))
  readonly legend = h('div', { id: 'legend', hidden: true, 'aria-hidden': 'true' })
  private readonly nav: Nav
  private readonly glyph: (a: 'confirm' | 'back') => HTMLElement
  private now = ''
  private readonly kept: HTMLImageElement[] = []
  constructor(nav: Nav, glyph: (a: 'confirm' | 'back') => HTMLElement) {
    this.nav = nav
    this.glyph = glyph
    nav.root.addEventListener('focusin', () => this.keys())
  }
  private sceneOf(s: Screen) {
    return s.scene ?? SCENES[s.id] ?? (s.clear ? '' : 'tower')
  }
  /** Fetches every place once the title stands, one after another, so that a page opens with its picture. */
  private async warm() {
    for (const name of new Set(Object.values(SCENES))) {
      const img = new Image()
      img.src = picture(`ui/scene/${name}.webp`)
      this.kept.push(img)
      await img.decode().catch(() => {})
    }
  }
  /** Follows the pages that are open now. A dialog leaves the picture of the page below it alone. */
  update() {
    const base = this.nav.layers.findLast((l) => !l.s.over)
    const panel = base?.el.querySelector('.panel, .s-title > *, .boot')
    const name = base && panel ? this.sceneOf(base.s) : ''
    this.back.hidden = !panel
    if (base?.s.id === 'title' && !this.kept.length && 'decode' in Image.prototype) void this.warm()
    if (base && panel) {
      const wide = panel.classList.contains('wide') || panel.classList.contains('low')
      this.back.className = `b-${base.s.id} ${wide ? 'wide' : ''} ${name ? '' : 'live'}`
    }
    if (name !== this.now) {
      this.now = name
      void this.show(name)
    }
    this.keys()
  }
  /** The former picture stays until the new one is ready and has come up. */
  private async show(name: string) {
    const old = [...this.back.querySelectorAll('.pic')]
    if (name) {
      const url = picture(`ui/scene/${name}.webp`)
      const img = new Image()
      img.src = url
      await img.decode?.().catch(() => {})
      if (name !== this.now) return
      this.back.lastElementChild!.before(h('div', { class: 'pic', style: { backgroundImage: `url("${url}")` } }))
      await new Promise((r) => setTimeout(r, 260))
    }
    for (const e of old) e.remove()
  }
  private keys() {
    const l = this.nav.layers.at(-1)
    const show = !!l?.el.querySelector('.panel, .s-title > *') && l.s.id !== 'boot'
    this.legend.hidden = !show
    if (!show) return
    const turns = (document.activeElement as HTMLElement | null)?.dataset.adjust !== undefined
    const pair = (key: HTMLElement, text: string) => h('span', null, key, h('span', null, text))
    this.legend.replaceChildren(
      ...(turns ? [pair(h('kbd', { class: 'key' }, '◂ ▸'), 'Change')] : [pair(this.glyph('confirm'), 'Select')]),
      ...(FIRM.has(l!.s.id) ? [] : [pair(this.glyph('back'), l!.s.id === 'pause' ? 'Resume' : 'Back')]),
    )
  }
}
