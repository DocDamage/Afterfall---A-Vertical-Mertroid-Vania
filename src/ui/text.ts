import type { Control } from '../input/frame.ts'
import type { MenuAction } from '../app/settings.ts'

/** All interface copy. Content names live in catalog.json and story.json. */
export const T = {
  title: "Go to Hell : GOD Won't Follow",
  boot: 'Preparing the well…',
  noStore: 'Progress cannot be saved here.',
  volatile: 'This session is not being saved',
  retry: 'Retry',
  playAnyway: 'Play without saving',
  import: 'Import',
  export: 'Export',
  back: 'Back',
  cancel: 'Cancel',
  resume: 'Resume',
  proceed: 'Continue',
  begin: 'New descent',
  quantum: 'Quantum',
  slots: 'Save slots',
  settings: 'Settings',
  credits: 'Credits',
  quit: 'Quit',
  emptySlot: 'Start here',
  arrivalSafe: 3,
  breaks: 'The thread breaks',
  retired: 'The company turns back',
  delivered: 'The bell falls silent',
  gate: 'A defeat ends this descent.',
  locked: 'Edit at a Sanctuary',
  abandon: 'Abandon the saved descent and its carried shards?',
  loading: 'Listening for the next bell…',
} as const

export const ACTION: Record<Control, string> = {
  left: 'Move left', right: 'Move right', up: 'Aim up', down: 'Aim down', jump: 'Jump and glide', strike: 'Slash and parry', dash: 'Dash',
  hook: 'Grapple', super: 'Weapon Super', interact: 'Interact', loadout: 'Inspect loadout', map: 'Tether map', pause: 'Pause',
  swap: 'Swap weapon', transform: 'Transform', ability: 'World ability', execute: 'Execute', photo: 'Photo mode', skill: 'Weapon skill',
  leisure: 'Quiet actions', heavy: 'Heavy attack', art: 'Weapon art', travel: 'Traversal technique', cycle: 'Change technique',
  overdrive: 'Overdrive', finish: 'Form finisher', power: 'Guardian power', stride: 'Backstep / Form step', parry: 'Guard and parry',
  near: 'Cross to the nearer plane', far: 'Cross to the farther plane', flood: 'Turn the valve',
} // prettier-ignore
export const MENUS: Record<MenuAction, string> = {
  confirm: 'Confirm',
  back: 'Back',
  prev: 'Previous tab',
  next: 'Next tab',
}

const KEYS: Record<string, string> = {
  Space: 'Space', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Left Alt',
  AltRight: 'Right Alt', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Escape: 'Esc', Enter: 'Enter', Tab: 'Tab',
  Backspace: 'Backspace', PageUp: 'Page Up', PageDown: 'Page Down', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
  Backslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', CapsLock: 'Caps Lock',
} // prettier-ignore
const PADS: Record<string, string> = {
  A: 'A', B: 'B', X: 'X', Y: 'Y', LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT', View: 'View', RDown: 'R stick ↓', RSide: 'R stick ↔', Start: 'Menu', LS: 'L3', RS: 'R3', DUp: 'D-pad ↑',
  DDown: 'D-pad ↓', DLeft: 'D-pad ←', DRight: 'D-pad →',
} // prettier-ignore
/** Readable name of a physical control. */
export function keyName(code: string): string {
  if (!code) return '—'
  if (code.includes('+')) return code.split('+').map(keyName).join(' + ')
  return KEYS[code] ?? PADS[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ')
}

export const DURATION = (ticks: number) => {
  const s = Math.floor(ticks / 120)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const z = (n: number) => String(n).padStart(2, '0')
  return h ? `${h}:${z(m)}:${z(s % 60)}` : `${m}:${z(s % 60)}`
}
export const NUM = (n: number) => Math.round(n).toLocaleString('en-US')
export const METRES = (d: number) => `${NUM(Math.max(0, d))} m`

export const ENEMY: Record<string, { name: string; tell: string; safe: string }> = {
  gargoyle: { name: 'Gargoyle', tell: 'Crouches behind an ivory lane, then rushes along its shelf.', safe: 'Jump the rush, or strike as it touches you.' },
  wisp: { name: 'Wisp', tell: 'A dashed line fixes on you before the bolt leaves.', safe: 'Step off the line. The bolt can be parried or cut.' },
  sentinel: { name: 'Sentinel', tell: 'Raises both arms over a hatched coral area.', safe: 'Leave the area. Its shield only covers the front, so bounce on its head.' },
  leech: { name: 'Leech', tell: 'Coils, then marks where it will land.', safe: 'Walk under the arc and strike when it lands.' },
  imp: { name: 'Imp', tell: 'Scrapes the ground, then charges.', safe: 'Parry the charge or bounce over it.' },
  acolyte: { name: 'Acolyte', tell: 'Opens three dashed lines.', safe: 'Stand between two lines, or cut the middle flame.' },
  duelist: { name: 'Duelist', tell: 'Draws the blade back for a quick lunge.', safe: 'Wait for the diamond, then strike to parry.' },
  valkyrie: { name: 'Valkyrie', tell: 'Marks a straight dive.', safe: 'Leave the strip. It is slow to climb back.' },
  fly: { name: 'Bell Fly', tell: 'Harmless.', safe: 'Bounce on it. Another always returns.' },
} // prettier-ignore

export const ASK: Record<string, string> = {
  bell: 'Ring the bell', broker: 'Speak with the broker', forge: 'Use the forge', altar: 'Approach the altar', exit: 'Descend',
  reaperGate: 'Look into the dark mirror',
} // prettier-ignore

export const LESSONS: { id: string; title: string; text: string }[] = [
  { id: 'edge', title: 'The first step', text: 'Move to the edge • {jump}' },
  { id: 'glide', title: 'Gliding', text: 'Hold {jump} to glide' },
  { id: 'drop', title: 'Dropping through', text: '{down} + {jump} to drop through a thin ledge' },
  { id: 'lantern', title: 'Bouncing', text: '{down} + {strike} above a lantern to bounce' },
  { id: 'hook', title: 'Grappling', text: 'Aim + {hook} to grapple' },
  { id: 'parry', title: 'Parrying', text: '{strike} on the diamond to parry' },
  { id: 'dash', title: 'Dashing', text: '{dash} passes through danger for an instant' },
  { id: 'wall', title: 'Walls', text: 'Hold toward a wall to slide • {jump} to kick away' },
  { id: 'ice', title: 'Ice', text: 'Brake on rough stone' },
  { id: 'wind', title: 'Crosswind', text: 'Wait for the gust to pass, or dash across it' },
  { id: 'super', title: 'Weapon Super', text: '{super} spends a full Soul for a weapon Super' },
  { id: 'crack', title: 'Cracked doors', text: '{strike} a cracked door twice to open it' },
  { id: 'observer', title: 'Unwatched lanterns', text: 'These lanterns fade when you stand below or above them' },
  {
    id: 'arch',
    title: 'Tidal arches',
    text: 'Arches become solid as they arrive. The coral line warns that one is leaving',
  },
  { id: 'reverse', title: 'Reversed gravity', text: 'You fall upward here • Enter the central stream to descend' },
]

export const PROMPTS: Record<string, string> = Object.fromEntries(LESSONS.map((l) => [l.id, l.text]))
