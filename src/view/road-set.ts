import type { Block, Piece, Stage } from '../abyss/road/types.ts'
import { cell, chain, CIRCLES, ledge, part, PARTS, prop, ruin, TINT, WORKS, type PartName } from './road-works.ts'
import { wings } from '../abyss/road/wings.ts'
import { heartsOf } from './road-lair.ts'
import type { View } from './scene.ts'

/**
 * What stands, hangs and shines in a room without being part of its way. It is derived once from the plan of a stage, so
 * every visit finds the same room, and it never covers a machine, a sign, a traveller or a prize.
 */
interface Thing { k: 'prop' | 'arch' | 'cell' | 'part' | 'lamp' | 'cloth' | 'vines' | 'column'; x: number; y: number; h: number; key: string; i: number; flip: boolean; seed: number } // prettier-ignore
interface Room { back: Thing[]; stand: Thing[]; hang: Thing[]; rays: { x: number; y: number; h: number; w: number }[] } // prettier-ignore

/** Scene in the distance of every stretch, chosen for what happens there. */
export const VISTA: Record<string, readonly [string, number]> = {
  'limbo.transept': ['chapels', 0], 'limbo.gallery': ['vision3', 0], 'lust.gallery': ['vision2', 1],
  'gluttony.gallery': ['vision0', 2], 'greed.gallery': ['vision3', 3], 'wrath.gallery': ['vision3', 4],
  'heresy.gallery': ['vision0', 5], 'violence.gallery': ['vision3', 6], 'fraud.gallery': ['vision4', 7], 'treachery.gallery': ['vision3', 8],
  'limbo.bell': ['epics', 0], 'limbo.procession': ['vision1', 0], 'limbo.nave': ['chapels', 0], 'limbo.belfry': ['vision0', 0], 'limbo.falling': ['vision2', 0],
  'lust.sails': ['vision5', 1], 'lust.ballroom': ['vision1', 1], 'lust.hands': ['vision4', 1], 'lust.breath': ['epics', 1], 'lust.palm': ['vision3', 1],
  'gluttony.drain': ['chapels', 2], 'gluttony.throat': ['epics', 2], 'gluttony.teeth': ['vision2', 2], 'gluttony.rafts': ['vision1', 2], 'gluttony.gut': ['vision4', 2],
  'greed.scales': ['chapels', 3], 'greed.haul': ['vision2', 3], 'greed.twins': ['vision0', 3], 'greed.fractures': ['vision4', 3], 'greed.toll': ['vision1', 3],
  'wrath.sluice': ['vision0', 4], 'wrath.barge': ['epics', 4], 'wrath.cranes': ['vision4', 4], 'wrath.battery': ['vision1', 4], 'wrath.chains': ['chapels', 4],
  'heresy.mirror': ['chapels', 5], 'heresy.library': ['vision3', 5], 'heresy.lenses': ['vision4', 5], 'heresy.tomb': ['vision5', 5], 'heresy.faces': ['vision2', 5],
  'violence.anchors': ['vision4', 6], 'violence.tide': ['vision2', 6], 'violence.waves': ['vision0', 6], 'violence.snare': ['epics', 6], 'violence.wound': ['vision1', 6],
  'fraud.string': ['vision2', 7], 'fraud.mirror': ['chapels', 7], 'fraud.puppets': ['vision1', 7], 'fraud.shortcut': ['vision4', 7], 'fraud.puppeteer': ['vision5', 7],
  'treachery.freeze': ['vision1', 8], 'treachery.lake': ['epics', 8], 'treachery.footprint': ['vision4', 8], 'treachery.crevasse': ['vision0', 8], 'treachery.hammers': ['vision2', 8],
  'school.yard': ['vision5', 0], 'school.loft': ['vision0', 1], 'school.hall': ['vision5', 4], 'school.armoury': ['vision5', 3], 'school.works': ['vision5', 2],
  'school.shafts': ['vision3', 8], 'school.reading': ['vision1', 5], 'school.gallery': ['vision3', 7], 'school.tower': ['vision5', 6],
} // prettier-ignore
for (const [i, s] of wings.entries()) VISTA[s.id] = ['vision' + (i % 6), s.c]
/** Scenes of the lairs. One for each giant of a circle. */
export const DEN = [
  ['vision3', 'vision4', 'vision5'], ['vision0', 'vision2', 'chapels'], ['vision0', 'vision3', 'vision5'], ['vision3', 'vision5', 'epics'], ['vision3', 'vision2', 'vision5'],
  ['vision0', 'vision1', 'epics'], ['chapels', 'vision5', 'vision3'], ['vision0', 'vision3', 'vision2'], ['vision3', 'chapels', 'vision5'],
] // prettier-ignore

const hash = (n: number) => {
  const x = Math.sin(n * 91.7 + 4.3) * 24634.6345
  return x - Math.floor(x)
}
/** Large painted things that belong to a circle: they stand behind the way. Height in metres. */
const STANDS: [string, number, number][][] = [
  [
    ['idols', 0, 4.6],
    ['angel', 0, 4],
    ['viscera', 2, 2],
  ],
  [
    ['idols', 1, 4.6],
    ['angel', 5, 3],
    ['viscera', 6, 3.4],
  ],
  [
    ['idols', 2, 4.4],
    ['viscera', 1, 3],
    ['viscera', 2, 2],
  ],
  [
    ['idols', 3, 4.8],
    ['viscera', 8, 3.4],
    ['relicArt', 7, 4],
  ],
  [
    ['idols', 4, 4.8],
    ['angel', 3, 3.4],
    ['viscera', 2, 2],
  ],
  [
    ['idols', 5, 4.8],
    ['angel', 4, 3.4],
    ['viscera', 8, 3.2],
  ],
  [
    ['idols', 6, 4.8],
    ['viscera', 4, 4.4],
    ['viscera', 2, 2],
  ],
  [
    ['idols', 7, 4.8],
    ['angel', 5, 3],
    ['angel', 1, 3],
  ],
  [
    ['idols', 8, 4.8],
    ['angel', 6, 3.4],
    ['viscera', 2, 2],
  ],
  [
    ['angel', 0, 4.4],
    ['angel', 7, 3],
    ['relicArt', 8, 4],
  ],
]

const known = new Map<string, Room>()
const plain = (p: Piece) =>
  !p.move && !p.when && !p.crumble && !p.sham && ['stone', 'rest', 'deck', 'gate', 'spine'].includes(p.look)
/** Surfaces on which something may stand: shelves without a machine and the upper sides of rock. */
function floors(st: Stage): { x0: number; x1: number; y: number }[] {
  const out = st.pieces.filter(plain).map((p) => ({ x0: Math.max(-st.half, p.x - p.w / 2), x1: Math.min(st.half, p.x + p.w / 2), y: p.y }))
  for (const b of st.blocks) if (!b.when && b.x1 - b.x0 > 3) out.push({ x0: b.x0, x1: b.x1, y: b.y1 })
  return out
} // prettier-ignore

export function roomOf(st: Stage, c: number): Room {
  const had = known.get(st.id)
  if (had) return had
  const room: Room = { back: [], stand: [], hang: [], rays: [] }
  known.set(st.id, room)
  let seed = [...st.id].reduce((a, q) => a * 31 + q.charCodeAt(0), 7) % 9973
  const next = () => hash(seed++)
  // Upside down, the ground lies above. Everything is laid out the right way up and turned when it is drawn.
  const g = st.g ?? 1
  const keep = [
    ...st.switches.map((q) => ({ x: q.x, y: q.y, on: q.on, r: 2 })),
    ...st.signs.map((q) => ({ ...q, on: undefined, r: 1.7 })),
    ...heartsOf(st.id).map((q) => ({ ...q, on: undefined, r: 2.6 })),
    ...st.folk.map((q) => ({ x: q.x, y: q.y, on: undefined, r: 2.4 })),
    ...st.loot.map((q) => ({ x: q.x, y: q.y, on: q.on, r: 1.2 })),
    ...st.hooks.map((q) => ({ x: q.x, y: q.y, on: q.on, r: 1.4 })),
    ...st.pieces.filter((p) => p.cp).map((p) => ({ x: p.x + (p.w > 6 ? p.w / 2 - 1.2 : 0), y: p.y, on: undefined, r: 1.5 })),
  ].map((q) => (q.on === undefined ? q : { ...q, x: q.x + st.pieces[q.on]!.x, y: q.y + st.pieces[q.on]!.y })) // prettier-ignore
  const free = (x: number, y: number, r: number, h: number) =>
    Math.abs(x) < st.half - r * 0.5 &&
    !keep.some((q) => Math.abs(q.x - x) < q.r + r && g * (q.y - y) > -1 && g * (q.y - y) < h + 1)
  /** Room above a surface before the next shelf or rock begins. */
  const clear = (x: number, y: number, r: number) => {
    let d = 40
    for (const p of st.pieces) if (Math.abs(p.x - x) < p.w / 2 + r && g * (p.y - y) > 0.4) d = Math.min(d, g * (p.y - y) - 0.8)
    for (const b of st.blocks) if (b.x0 < x + r && b.x1 > x - r) {
      const near = g > 0 ? b.y0 : b.y1
      if (g * (near - y) > -0.1) d = Math.min(d, g * (near - y))
      else if (g * ((g > 0 ? b.y1 : b.y0) - y) > 0.2) d = 0
    }
    return d
  } // prettier-ignore
  const below = (x: number, y: number) => {
    let d = 40
    for (const p of st.pieces)
      if (Math.abs(p.x - x) < p.w / 2 + 0.8 && g * (y - p.y) > 0.4) d = Math.min(d, g * (y - p.y))
    for (const b of st.blocks) if (b.x0 < x + 0.8 && b.x1 > x - 0.8 && g * (y - (g > 0 ? b.y1 : b.y0)) > -0.2) d = Math.min(d, g * (y - (g > 0 ? b.y1 : b.y0))) // prettier-ignore
    for (const f of st.fields) if (f.k === 'water' && f.box.x0 < x && f.box.x1 > x && y > f.box.y0 && y < f.box.y1 + 1) d = Math.min(d, 2) // prettier-ignore
    return d
  }
  const wet = (x: number, y: number) =>
    st.fields.some((f) => f.k === 'water' && x > f.box.x0 - 0.5 && x < f.box.x1 + 0.5 && y > f.box.y0 - 0.5 && y < f.box.y1) ||
    st.harms.some((h) => !h.move && Math.abs(h.x - x) < h.w / 2 + 1 && Math.abs(h.y - y) < 2.4) // prettier-ignore

  for (const f of floors(st)) {
    const w = f.x1 - f.x0
    const taken: [number, number][] = []
    const place = (r: number) => {
      for (let i = 0; i < 9; i++) {
        const x = f.x0 + r * 0.7 + next() * (w - 1.4 * r)
        if (taken.every(([q, s]) => Math.abs(q - x) > (r + s) * 0.9) && free(x, f.y, r * 0.6, 4) && !wet(x, f.y + 0.5 * g)) return x
      }
      return null
    } // prettier-ignore
    const put = (list: Thing[], x: number | null, h: number, r: number, k: Thing['k'], key = '', i = 0) => {
      if (x === null) return
      taken.push([x, r])
      list.push({ k, x, y: f.y, h, key, i, flip: next() < 0.5, seed: Math.floor(next() * 1000) })
    }
    // Gates on long floors, statues and the machine of the circle on the others, bones and plants between them.
    const arches = w > 24 ? Math.round(w / 15) : w > 11 ? 1 : 0
    for (let n = 0; n < arches; n++) {
      const h = 7.5 + next() * 2.5
      const x = place(h * 0.42)
      if (x !== null && clear(x, f.y, h * 0.3) > h * 0.7) put(room.back, x, Math.min(h, clear(x, f.y, 1) + 1.5), h * 0.36, 'arch') // prettier-ignore
    }
    const many = Math.min(5, Math.floor(w / 5.5))
    for (let n = 0; n < many; n++) {
      const pick = next()
      if (pick < 0.36) {
        const h = 2.4 + next() * 0.7
        const x = place(h * 0.45)
        if (x !== null && clear(x, f.y, h * 0.3) > h) put(room.stand, x, h, h * 0.45, 'prop', 'local')
      } else {
        const [key, i, h] = STANDS[c]![Math.floor(next() * 3)]!
        const x = place(h * 0.6)
        if (x !== null && clear(x, f.y, h * 0.4) > h * 0.86) put(room.stand, x, h, h * 0.6, 'cell', key, i)
      }
    }
    // Lamps, cloth and vines below a shelf.
    if (w < 4.4) continue
    const under = Math.max(1, Math.round(w / 8))
    for (let n = 0; n < under; n++) {
      const x = f.x0 + ((n + 0.25 + next() * 0.5) * w) / under
      const block = st.blocks.find((b) => !b.when && b.y1 === f.y && b.x0 <= x && b.x1 >= x)
      const y = block ? (g > 0 ? block.y0 : block.y1) : f.y - g * 1.2
      const room0 = below(x, y - g * 0.3)
      const at = { x, y, key: '', i: 0, flip: next() < 0.5, seed: Math.floor(next() * 1000) }
      if (keep.some((q) => Math.abs(q.x - x) < 1.6 && g * (y - q.y) > -1 && g * (y - q.y) < 4)) continue
      if (next() < 0.55 && room0 > 5.4) room.hang.push({ ...at, k: 'lamp', h: 2.9 + next() * 0.8 })
      else if (room0 > 4.6) room.hang.push({ ...at, k: 'cloth', h: 2.2 + next() * 0.9 })
    }
  }
  // Columns far behind, and shafts of light between them.
  const span = 18
  for (let y = 4; y < st.top; y += span)
    for (let x = -st.half + 9; x < st.half - 4; x += 24) {
      const dx = (next() - 0.5) * 9
      room.back.push({ k: 'column', x: x + dx, y: y + next() * 4, h: 18 + next() * 7, key: next() < 0.62 ? 'arch' : 'landmark', i: 0, flip: next() < 0.5, seed: Math.floor(next() * 1000) }) // prettier-ignore
      if (next() < 0.75) room.rays.push({ x: x + dx + 5, y: y + 12, h: 15 + next() * 6, w: 4 + next() * 4 })
    }
  return room
}

/** Everything behind the machines: columns, light, gates, statues, lamps and cloth. */
export function dressRoom(v: View, st: Stage, c: number, by: number, t: number, only?: 'back' | 'front') {
  const room = roomOf(st, c)
  const world = v.assets.scene(st.by === undefined ? CIRCLES[c]! : c > 8 ? 'nadir' : CIRCLES[c]!) ? (c > 8 ? 'nadir' : CIRCLES[c]!) : '' // prettier-ignore
  if (!world) return
  const tint = TINT[c]!
  const g = st.g ?? 1
  const quiet = v.o.contrast ? 0.45 : 1
  const lean = v.o.calm ? 0 : v.o.parallax / 100
  const draw = (y: number, fn: () => void) => (g < 0 ? v.b.upended(y, fn) : fn())
  if (only !== 'front' && st.half >= 38 && c < 9) {
    // A receding line of monumental figures gives each district a landmark.
    for (const x of [-st.half * 0.72, 0, st.half * 0.72]) {
      const px = x + (v.x - x) * 0.43 * lean
      if (Math.abs(px - v.x) > v.vw * 0.5 + 18) continue
      const h = x === 0 ? 24 : 17
      cell(v, 'idols', c, px, by + h * 0.44 + (v.y - by - h * 0.44) * lean * 0.26, (h * 512) / 341, h, {
        gray: 0.58,
        tint: 0x9fabc6,
        a: 0.26 * quiet,
        flipX: x < 0,
      })
    }
  }
  for (const q of only === 'front' ? [] : room.back) {
    const y = by + q.y
    if (!v.onView(y + q.h / 2, q.h / 2 + 3)) continue
    if (q.k === 'column') {
      // It stands further away and moves less than the shelves.
      const x = q.x + (v.x - q.x) * 0.32 * lean
      const h = y + (v.y - y - q.h / 2) * 0.16 * lean
      // In a bright room of its own the haze is bright as well.
      const o = st.by === undefined ? { tint: 0x4a5676, a: 0.94 * quiet } : { tint: 0xa9b0c4, a: 0.46 * quiet }
      ruin(v, world, q.key as 'arch', x, h, q.h, { ...o, flipX: q.flip })
    } else {
      const x = q.x + (v.x - q.x) * 0.05 * lean
      draw(y, () => prop(v, world, 'arch', x, y - 0.35, q.h, { tint: 0x8f98ac, a: 0.94 * quiet, flipX: q.flip }))
    }
  }
  for (const [i, r] of (only === 'front' ? [] : room.rays).entries()) {
    const y = by + r.y
    if (!v.onView(y, r.h)) continue
    part(v, 'ray', r.x + (v.x - r.x) * 0.14 * lean, y - r.h / 2, r.w, r.h, { tint, a: (0.2 + 0.07 * Math.sin(t * 0.5 + i)) * quiet, add: 1, rot: 0.16 }) // prettier-ignore
  }
  if (only === 'back') return
  for (const q of room.stand) {
    const y = by + q.y
    if (!v.onView(y, q.h + 1)) continue
    const o = { tint: 0x8a96b2, gray: 0.45, a: 0.55 * quiet, flipX: q.flip }
    draw(y, () => {
      v.kit('glow', q.x, y + 0.2, q.h * 1.5, 1, { tint: 0x05060f, a: 0.6 })
      if (q.k === 'prop') part(v, `local${c}` as PartName, q.x, y + q.h / 2 - 0.12, q.h, q.h, o)
      else cell(v, q.key, q.i, q.x, y + q.h / 2 - 0.1, (q.h * 512) / 341, q.h, o)
    })
  }
  for (const q of room.hang) {
    const y = by + q.y
    if (!v.onView(y, q.h + 6)) continue
    const swing = 0.035 * Math.sin(t * 1.1 + q.seed)
    draw(y, () => {
      if (q.k === 'lamp') {
        const low = y - q.h
        const x = q.x + Math.sin(swing) * q.h
        lamplight(v, x, low + q.h * 0.3, 5.4, c, t + q.seed)
        prop(v, world, 'hanging', q.x + (Math.sin(swing) * q.h) / 2, low + 0.12, q.h, { rot: swing })
      } else {
        const n = `cloth${c}` as PartName
        const [, , w, h] = PARTS[n]
        const wide = (q.h * w) / h
        part(v, n, q.x + (Math.sin(swing) * q.h) / 2, y - q.h / 2 + 0.1, wide, q.h, { rot: swing, tint: 0xd8d4dc, flipX: q.flip }) // prettier-ignore
      }
    })
  }
}
/** Warm light around a lamp, with a cone that falls from it. */
export function lamplight(v: View, x: number, y: number, r: number, c: number, t: number, a = 1) {
  const k = v.o.calm ? 1 : 1 + 0.06 * Math.sin(t * 7.3) + 0.04 * Math.sin(t * 11.9)
  const tint = c === 8 || c === 0 || c === 7 ? 0xffe2ac : 0xffc67a
  v.kit('glow', x, y, r * k, r * k, { tint, a: 0.42 * a, add: 1 })
  part(v, 'ray', x, y - r * 0.72, r * 0.9, r * 1.6, { tint, a: 0.24 * a * k, add: 1 })
}

/** Rock keeps the light at its rim. Cornices run along its lower edge, and cloth or roots hang on broad sides. */
export function rockface(v: View, c: number, b: Block, y0: number, y1: number, i: number) {
  const [px, py, pw, ph] = PARTS.side
  const tex = v.assets.get(WORKS)
  const w = b.x1 - b.x0
  const h = y1 - y0
  const deep = Math.min(1.5, w / 2)
  const rim = TINT[c]!
  // Light touches both flanks and the middle stays in the dark.
  v.b.quad(tex, px, py, pw, ph, b.x0 + deep / 2, (y0 + y1) / 2, deep, h, { tint: rim, a: 0.34 })
  v.b.quad(tex, px, py, pw, ph, b.x1 - deep / 2, (y0 + y1) / 2, deep, h, { tint: rim, a: 0.34, flipX: true })
  if (w > 5) {
    const [fx, fy, fw, fh] = PARTS.fade
    const d = Math.min(2.6, h)
    v.b.quad(tex, fx, fy, fw, fh, (b.x0 + b.x1) / 2, y0 + d / 2, w, d, { tint: 0x05050c, a: 0.72, flipY: true })
  }
  if (w > 2.2 && h > 9) {
    const n = `cloth${c}` as PartName
    const [, , cw, ch] = PARTS[n]
    let k = i
    for (let y = y1 - 3 - 3 * hash(i); y > y0 + 3.4; y -= 8 + 4 * hash(k++)) {
      const tall = 2.4 + hash(k)
      const at = b.x0 + w * (0.3 + 0.4 * hash(k * 3))
      if (v.onView(y, 4)) part(v, n, at, y - tall / 2, Math.min(w * 0.8, (tall * cw) / ch), tall, { tint: 0xb9b4c4, flipX: hash(k * 5) < 0.5 }) // prettier-ignore
    }
  }
}
/**
 * First sight of the way down: the bell tower of Limbo comes out of the mist, and somebody with a red scarf is already
 * on the way. `gone` is the time since the other courier jumped, or a negative number before.
 */
export function overlook(v: View, t: number, gone: number) {
  const near = Math.max(0, Math.min(1, (47 - v.y) / 30))
  const calm = v.o.calm
  const sway = calm ? 0 : Math.sin(t * 0.5) * 0.4
  const a = 0.3 + 0.62 * near
  const [x, foot, h] = [5.4 + (v.x - 5.4) * 0.1 * (calm ? 0 : v.o.parallax / 100), 6, 25]
  v.kit('glow', x, foot + h * 0.62, 20, 20, { tint: 0xffe3b0, a: 0.26 * a, add: 1 })
  ruin(v, 'limbo', 'landmark', x, foot, h, { tint: 0x8ea6bd, a })
  // Its bell rings now and then. One hears it first and sees it later.
  const ring = (t * 0.18) % 1
  if (!calm)
    v.kit('ring', x, foot + h * 0.56, 2 + ring * 15, 2 + ring * 15, { tint: 0xffe9bb, a: 0.42 * a * (1 - ring) })
  v.kit('glow', x, foot + h * 0.56, 5, 5, { tint: 0xffd68a, a: 0.6 * a, add: 1 })
  for (let i = 0; i < 6; i++) {
    const k = i * 2.3
    part(v, 'mist', -12 + i * 5 + 1.6 * Math.sin(t * 0.12 + k) + sway, 7 + (i % 3) * 5.5, 15, 5, { tint: 0xd7e8e6, a: 0.5 - 0.06 * (i % 3) }) // prettier-ignore
  }
  // The other courier waits on a broken arch until somebody looks down.
  const [px, py] = [9.4, 40.6]
  ledge(v, 'ledges', 1, px, py, 3.4, { tint: 0x8c9fb0, a: 0.85 })
  const look = { tint: 0x8d8aa8, a: 0.95 }
  if (gone < 0) {
    v.rig('courier', { clip: 'idle', t: t * 120 }, px, py + 0.66, -1, 1, look, 0.8)
    const neck = v.scarf({ clip: 'idle', t: t * 120 }, px, py + 0.66, -1, 1, 0.8)
    if (neck) scarf(v, ...neck, t, 0, calm)
  } else if (gone < 2.6) {
    const fx = px - gone * 2.2
    const fy = py + 0.66 + 5 * gone - 7.5 * gone * gone
    const b = Math.min(1, (2.6 - gone) * 1.4)
    v.rig('courier', { clip: 'fall', t: 0 }, fx, fy, -1, 1, { ...look, a: 0.95 * b }, 0.8)
    const neck = v.scarf({ clip: 'fall', t: 0 }, fx, fy, -1, 1, 0.8)
    if (neck) scarf(v, ...neck, t, Math.min(1, gone), calm, b)
  }
}
function scarf(v: View, x: number, y: number, t: number, up: number, calm: boolean, a = 1) {
  // Use the loose embroidered silk below the brass peg. The top stays pinned at the neck.
  const rot = 1.4 + up * 1.02 + (calm ? 0 : 0.09 * Math.sin(t * 7))
  const drop = 0.68
  v.b.quad(
    v.assets.get('road/quiet.png'),
    29,
    94,
    216,
    583,
    x + Math.sin(rot) * drop,
    y - Math.cos(rot) * drop,
    0.38,
    drop * 2,
    { rot, a, add: 0.12 },
  )
}
export { chain }
