import { tr } from './locale.ts'

/** Tiny element builder. Text is always set as text, never as markup. */
type Child = Node | string | number | false | null | undefined | Child[]
type Props = Record<string, unknown>
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props?: Props | null,
  ...kids: Child[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue
    if (k === 'class') e.className = String(v)
    else if (k === 'style') Object.assign(e.style, v)
    else if (k.startsWith('on')) e.addEventListener(k.slice(2).toLowerCase(), v as EventListener)
    else if (k.startsWith('--')) e.style.setProperty(k, String(v))
    else if (k === 'aria-label' || k === 'alt') e.setAttribute(k, tr(String(v)))
    else e.setAttribute(k, v === true ? '' : String(v))
  }
  // Names of keys and typed text are never translated.
  add(e, kids, props?.class !== 'key' && props?.lang === undefined)
  return e
}
export function add(e: Element, kids: Child[], words = true) {
  for (const c of kids) {
    if (c === false || c === null || c === undefined) continue
    if (Array.isArray(c)) add(e, c, words)
    else e.append(c instanceof Node ? c : words ? tr(String(c)) : String(c))
  }
}

let media = './'
export const setMedia = (base: string) => {
  media = base
}
/** Full address of a supplied picture. A style that is read from a variable needs one. */
export const picture = (path: string) => new URL(media + path, document.baseURI).href
type Cell = [string, number, number]
/** Cells of the 512-pixel sheets used by the interface. */
const HUD = [
  'portrait',
  'corner',
  'rule',
  'lock',
  'journal',
  'compass',
  'button',
  'selected',
  'panel',
  'tooltip',
  'meter',
]
const OBJ = ['bell', 'lantern', 'hook', 'cache', 'memory', 'altar', 'letter', 'rest', 'seed', 'reflection', 'bellShell', 'ribbon', 'feather', 'bile', 'coin', 'flame', 'spear', 'rime', 'crescent', 'swarm', 'dart', 'shard', 'plume', 'crack'] // prettier-ignore
const cell = (name: string): Cell => {
  const i = HUD.indexOf(name)
  if (i >= 0) return ['hud-0', i % 4, Math.floor(i / 4)]
  const j = Math.max(0, OBJ.indexOf(name))
  return [`objects-${j < 16 ? 0 : 1}`, j % 4, Math.floor((j % 16) / 4)]
}
/** Decorative picture from the supplied sheets. */
export function art(name: string, size: number, cls = '') {
  const [f, x, y] = cell(name)
  return h('span', {
    class: `art ${cls}`,
    'aria-hidden': 'true',
    style: {
      width: `${size}px`, height: `${size}px`, backgroundImage: `url("${media}art/shared/${f}.webp")`, backgroundSize: `${size * 4}px ${size * 4}px`,
      backgroundPosition: `${-x * size}px ${-y * size}px`,
    },
  }) // prettier-ignore
}
export function treasureArt(n: number, size = 52) {
  return h('span', {
    class: 'art',
    'aria-hidden': 'true',
    style: {
      width: size + 'px',
      height: size + 'px',
      backgroundImage: 'url("' + picture('road/treasures.png') + '")',
      backgroundSize: size * 6 + 'px ' + size * 4 + 'px',
      backgroundPosition: -size * (n % 6) + 'px ' + -size * Math.floor(n / 6) + 'px',
    },
  })
}
export const RELIC_ART = ['', 'bell', 'reflection', 'feather', 'flame', 'plume', 'rest', 'bellShell', 'crescent', 'coin', 'cache', 'swarm', 'letter'] // prettier-ignore
export const EFFECT_ART = ['shard', 'feather', 'coin', 'memory', 'ribbon']
