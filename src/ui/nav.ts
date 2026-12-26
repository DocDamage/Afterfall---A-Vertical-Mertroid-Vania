import type { Hint, Press } from '../input/press.ts'
import { h } from './dom.ts'

export interface Screen {
  id: string
  /** Builds the whole screen. Called again by refresh, with focus restored by key. */
  build: () => HTMLElement
  back: () => void
  /** Left and right shoulder buttons, or arrows with nothing beside the focus. */
  tab?: (d: 1 | -1) => void
  /** Receives raw controls first. Returns true when it used one. */
  raw?: (code: string, pad: boolean) => boolean
  pan?: (d: Dir) => void
  /** Receives held up and down, for scrolling text. */
  scrub?: (d: number) => boolean
  first?: string
  /** Dialogs keep the screen below visible. */
  over?: boolean
  /** Shown over live play rather than a menu backdrop. */
  clear?: boolean
  onClose?: () => void
  /** Painted place behind the page, when it is not the usual one. Empty keeps live play in sight. */
  scene?: string
}
export type Dir = 'up' | 'down' | 'left' | 'right'
interface Layer { s: Screen; el: HTMLElement; focus: string } // prettier-ignore

/** A stack of screens where only the top one owns input. */
export class Nav {
  readonly root: HTMLElement
  private stack: Layer[] = []
  private held: { dir: Dir; since: number; next: number } | null = null
  sound: (k: Press, at: Hint) => void = () => {}
  changed: () => void = () => {}
  announce: (text: string) => void = () => {}
  constructor(root: HTMLElement) {
    this.root = root
    root.addEventListener('focusin', (e) => {
      const k = (e.target as HTMLElement).dataset.key
      const top = this.stack[this.stack.length - 1]
      if (k && top?.el.contains(e.target as Node)) top.focus = k
    })
    // A click on empty space must not leave the menu without a focused control.
    root.addEventListener('mousedown', (e) => {
      if (!(e.target as HTMLElement).closest('[data-key],input')) e.preventDefault()
    })
  }
  get top(): Screen | null {
    return this.stack[this.stack.length - 1]?.s ?? null
  }
  /** The open pages from the lowest to the topmost. */
  get layers(): readonly { s: Screen; el: HTMLElement }[] {
    return this.stack
  }
  /** Tells the sound which control of which page was used. */
  cue(k: Press, key = this.at()?.dataset.key ?? '', more: Hint = {}) {
    const s = this.top
    this.sound(k, { screen: s?.id ?? '', key, over: !!s?.over, ...more })
  }
  get open() {
    return this.stack.length > 0
  }
  has(id: string) {
    return this.stack.some((l) => l.s.id === id)
  }
  push(s: Screen) {
    const el = this.make(s)
    this.root.append(el)
    this.stack.push({ s, el, focus: s.first ?? '' })
    this.settle()
    this.cue('Open')
  }
  private make(s: Screen) {
    const body = s.build()
    return h(
      'div',
      {
        class: `screen ${s.over ? 'over' : ''} ${s.clear ? 'clear' : ''} s-${s.id}`,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': body.getAttribute('aria-label') ?? s.id,
      },
      body,
    )
  }
  pop(id?: string) {
    if (id && this.top?.id !== id) return
    const l = this.stack.pop()
    if (!l) return
    l.el.remove()
    l.s.onClose?.()
    this.settle()
  }
  /** Closes everything and opens one screen, or none. */
  reset(s?: Screen) {
    for (const l of this.stack.splice(0)) {
      l.el.remove()
      l.s.onClose?.()
    }
    if (s) this.push(s)
    else this.settle()
  }
  refresh() {
    for (const l of this.stack) {
      const scroll = l.el.querySelector('.scroll')?.scrollTop ?? 0
      const el = this.make(l.s)
      // Only a newly opened page moves in.
      el.classList.add('still')
      l.el.replaceWith(el)
      l.el = el
      const box = el.querySelector('.scroll')
      if (box) box.scrollTop = scroll
    }
    this.settle()
  }
  private settle() {
    this.stack.forEach((l, i) => {
      const top = i === this.stack.length - 1
      l.el.toggleAttribute('inert', !top)
      l.el.classList.toggle('under', !top && !this.stack[i + 1]?.s.over)
    })
    this.held = null
    this.refocus()
    this.changed()
  }
  private items(): HTMLElement[] {
    const l = this.stack[this.stack.length - 1]
    return l ? [...l.el.querySelectorAll<HTMLElement>('[data-key]')].filter((e) => e.offsetParent !== null) : []
  }
  refocus() {
    const l = this.stack[this.stack.length - 1]
    if (!l) {
      ;(document.activeElement as HTMLElement | null)?.blur?.()
      return
    }
    const all = this.items()
    const e = all.find((x) => x.dataset.key === l.focus) ?? all.find((x) => x.dataset.key === l.s.first) ?? all[0]
    e?.focus({ preventScroll: true })
    e?.scrollIntoView({ block: 'nearest' })
  }
  private at(): HTMLElement | null {
    const a = document.activeElement as HTMLElement | null
    return a?.dataset.key ? a : null
  }
  move(dir: Dir): boolean {
    const top = this.top
    if (!top) return false
    if (top.pan) {
      top.pan(dir)
      return true
    }
    if (dir === 'up' || dir === 'down') {
      if (top.scrub?.(dir === 'up' ? -1 : 1)) return true
    }
    const me = this.at()
    const all = this.items()
    if (!me) {
      this.refocus()
      return true
    }
    if ((dir === 'left' || dir === 'right') && me.dataset.adjust !== undefined) {
      me.dispatchEvent(new CustomEvent('adjust', { detail: dir === 'left' ? -1 : 1 }))
      return true
    }
    const a = me.getBoundingClientRect()
    const mx = (a.left + a.right) / 2
    const my = (a.top + a.bottom) / 2
    const home = me.closest('.scroll')
    let best: HTMLElement | null = null
    let bd = Infinity
    for (const e of all) {
      if (e === me) continue
      const b = e.getBoundingClientRect()
      // Rows scrolled out of another list are not neighbours of anything outside it.
      const box = e.closest('.scroll')
      if (box && box !== home) {
        const v = box.getBoundingClientRect()
        if (b.bottom <= v.top + 2 || b.top >= v.bottom - 2) continue
      }
      const cx = (b.left + b.right) / 2
      const cy = (b.top + b.bottom) / 2
      const across = dir === 'left' || dir === 'right'
      const ahead = dir === 'up' ? my - cy : dir === 'down' ? cy - my : dir === 'left' ? mx - cx : cx - mx
      if (ahead < 3) continue
      // Overlap on the other axis wins over plain distance, so columns and rows stay together.
      const lap = across
        ? Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        : Math.min(a.right, b.right) - Math.max(a.left, b.left)
      if (across && lap <= 0 && !e.closest('[data-column]')) continue
      const off = across ? Math.abs(cy - my) : Math.abs(cx - mx)
      // A list is walked to its end before the focus leaves it.
      const leave = !across && home && box !== home ? 1e5 : 0
      const d = leave + ahead + (lap > 2 ? off * 0.2 : off * 2 + 600)
      if (d < bd) {
        bd = d
        best = e
      }
    }
    if (best) {
      best.focus({ preventScroll: true })
      best.scrollIntoView({ block: 'nearest' })
      this.cue('Move')
      return true
    }
    if ((dir === 'left' || dir === 'right') && top.tab) {
      this.cue('Tab')
      top.tab(dir === 'left' ? -1 : 1)
      return true
    }
    return false
  }
  press(dir: Dir, now: number) {
    this.move(dir)
    this.held = { dir, since: now, next: now + 360 }
  }
  release(dir: Dir) {
    if (this.held?.dir === dir) this.held = null
  }
  tick(now: number) {
    const x = this.held
    if (x && now >= x.next) {
      x.next = now + 110
      this.move(x.dir)
    }
  }
  accept() {
    const me = this.at()
    if (!me) return this.refocus()
    me.click()
  }
  back() {
    const top = this.top
    if (!top) return
    this.cue('Back')
    top.back()
  }
  tab(d: 1 | -1) {
    if (!this.top?.tab) return
    this.cue('Tab')
    this.top.tab(d)
  }
}

export interface ButtonOptions {
  key: string
  label: string
  note?: string | undefined
  /** Reason the row cannot be used. The row stays reachable so the reason can be read. */
  why?: string | undefined
  on?: boolean
  danger?: boolean
  cls?: string
  icon?: HTMLElement | undefined
}
export function makeButton(nav: Nav) {
  return (o: ButtonOptions, act: () => void) => {
    const b = h(
      'button',
      {
        type: 'button', class: `btn ${o.on ? 'on' : ''} ${o.danger ? 'danger' : ''} ${o.cls ?? ''}`, 'data-key': o.key,
        'aria-disabled': o.why ? 'true' : undefined, 'aria-pressed': o.on === undefined ? undefined : String(o.on),
      },
      h('i', { class: 'mark', 'aria-hidden': 'true' }),
      o.icon,
      h('span', { class: 'lab' }, o.label, o.why ? h('small', { class: 'why' }, o.why) : null),
      o.note ? h('span', { class: 'note' }, o.note) : null,
    ) // prettier-ignore
    b.addEventListener('click', () => {
      if (o.why) {
        nav.cue('Locked', o.key)
        nav.announce(o.why)
        return
      }
      nav.cue('Confirm', o.key, { danger: !!o.danger })
      act()
    })
    return b
  }
}
