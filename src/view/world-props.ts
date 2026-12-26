import { part, type PartName } from './road-works.ts'
import type { Look } from './batch.ts'
import type { View } from './scene.ts'

// The old motion banks also include flat placeholder drawings. Select a
// painted plate by subject before looking up an action in those banks.
const wonder: Record<string, [PartName, number]> = {
  wave: ['wave', 2.1],
  gust: ['wisp', 3.4],
  decay: ['deadTree', 0.98],
  gaze: ['eye', 1.4],
  leviathan: ['leviathan', 2.4],
  restore: ['book', 1.32],
  tree: ['oak', 0.94],
  mirror: ['mirror', 0.7],
  frozen: ['ice', 1.1],
  heart: ['heart', 0.94],
  village: ['village', 1.7],
  lamp: ['lamp', 0.71],
  spark: ['spark', 1],
  ripples: ['surface', 3.6],
  flower: ['rose', 1],
  note: ['note', 0.7],
  surrender: ['whiteFlag', 0.94],
  armor: ['armor', 0.85],
  track: ['foot', 1.6],
  clock: ['clock', 1],
  steam: ['mist', 1.35],
  firefly: ['firefly', 1.25],
  fish: ['koi', 1.78],
  scar: ['slash', 1.7],
  candles: ['candles', 0.9],
  meal: ['meal', 1.6],
  seat: ['chair', 0.8],
  window: ['window', 0.68],
  telescope: ['scope', 1.02],
  train: ['train', 2.2],
  shadow: ['shade', 1.6],
  book: ['book', 1.15],
  trace: ['foot', 1.4],
}
export function livingProp(v: View, id: string, x: number, y: number, h: number, o: Look, face: number) {
  if (id === 'crack') {
    v.object('crack', x, y - h / 2, h, o)
    return true
  }
  const piece = wonder[id]
  if (!piece) return false
  const [key, aspect] = piece
  const beat = v.o.calm ? 0 : Math.sin(v.time * 4 + x)
  if (key === 'lamp' || key === 'firefly')
    v.kit('glow', x, y, h * 2.5, h * 2.5, { tint: 0xffc66b, add: 1, a: (o.a ?? 1) * (0.27 + beat * 0.08) })
  const wing = key === 'firefly' ? 0.8 + 0.2 * beat : 1
  const tilt = key === 'koi' || key === 'leviathan' ? beat * 0.075 : 0
  part(v, key, x, y, h * aspect * wing, h, { ...o, rot: (o.rot ?? 0) + tilt, flipX: face < 0 })
  return true
}
const seals: Record<string, PartName> = {
  courier: 'ruby',
  cathedral: 'amethyst',
  angel: 'sapphire',
  distance: 'emerald',
  unborn: 'sun',
  archivist: 'book',
  ninth: 'hourglass',
  god: 'eye',
}
const lifts: Record<string, PartName> = {
  bellspring: 'bell',
  balcony: 'rose',
  kitchen: 'meal',
  mint: 'sun',
  ferry: 'koi',
  ash: 'fire',
  root: 'emerald',
  glass: 'mirror',
  lake: 'sapphire',
}
const keeps: Record<string, PartName> = {
  blood: 'heart',
  toll: 'bell',
  flood: 'drop',
  hunt: 'blade',
  caravan: 'stall',
  invasion: 'armor',
  silence: 'raven',
}
const sockets: Record<string, PartName> = {
  mobius: 'runes',
  garden: 'rose',
  fractal: 'diamond',
  library: 'book',
  negative: 'koi',
  clock: 'clock',
  nursery: 'butterfly',
  color: 'amethyst',
  dream: 'spirit',
  observer: 'eye',
}

export function stationProp(v: View, clip: string, x: number, y: number, size: number, o: Look) {
  const [type, id = ''] = clip.split('.')
  if (type === 'window') {
    part(v, 'window', x, y, size * 0.39, size * 0.61, {
      ...o,
      ...(id === 'dark' ? { tint: 0x719ac0, gray: 0.68 } : {}),
    })
    return true
  }
  if (clip === 'station.letter') {
    part(v, 'letter', x, y, size * 0.49, size * 0.37, o)
    return true
  }
  const item =
    type === 'seal'
      ? seals[id]
      : type === 'lift'
        ? lifts[id]
        : type === 'decor'
          ? keeps[id]
          : type === 'socket'
            ? sockets[id]
            : undefined
  if (!item) return false
  if (type === 'socket') part(v, 'wreath', x, y, size * 0.81, size * 0.81, o)
  const tall = size * (type === 'decor' ? 0.68 : 0.48)
  part(v, item, x, y, tall, tall, o)
  return true
}
export function stationFloor(v: View, clip: string, x: number, y: number, size: number, k: number, o: Look) {
  if (clip === 'station.gate') part(v, 'blueGate', x, y + size * 0.38, size * 0.59, size * 0.76, o)
  else if (clip === 'station.lift') part(v, 'lift', x, y + 0.25, size * 0.86, 0.68, o)
  else if (clip === 'station.lock') {
    part(v, 'door', x, y + size * 0.4, size * 0.67, size * 0.8, o)
    part(v, 'clock', x, y + size * 0.77, size * 0.38, size * 0.38, o)
    const unlocked = Math.min(9, Math.floor(k * 10))
    for (let n = 0; n < 9; n++)
      part(v, 'key', x + (n - 4) * 0.29, y + size * 0.47, 0.27, 0.56, {
        gray: n < unlocked ? 0 : 1,
        a: n < unlocked ? 1 : 0.38,
      })
  } else if (clip.startsWith('garden.')) {
    const id = clip.slice(7)
    const flower = ['root', 'ash', 'ferry'].includes(id)
      ? 'plant'
      : ['glass', 'mint', 'kitchen'].includes(id)
        ? 'lily'
        : 'rose'
    part(v, flower, x, y + size * 0.26, size * 0.43, size * 0.52, o)
  } else return false
  return true
}
