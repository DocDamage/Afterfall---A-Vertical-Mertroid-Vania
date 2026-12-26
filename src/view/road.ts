import { watch, figure } from './watch.ts'
import { art } from './illustrations.ts'
import { visitor } from '../abyss/road/visitors.ts'
import { witness } from './returns.ts'
import { keepsakes } from '../abyss/road/cloister.ts'
import { barred, exits, gifts, giftOf, visible, westDone, eastDone, westSwitch } from '../abyss/road/passages.ts'
import { crests, paths } from '../abyss/road/wings.ts'
import { circleNow, lifeOf, near, stageHere } from '../abyss/road/road.ts'
import {
  all,
  baseOf,
  halves,
  harmBox,
  harmState,
  levelOf,
  placeOf,
  poseAt,
  switchAt,
  type Pose,
} from '../abyss/road/engine.ts'
import type { Live, Motion, Piece, Stage } from '../abyss/road/types.ts'
import type { S } from '../sim/kit.ts'
import type { Run } from '../sim/types.ts'
import type { SceneDef } from './assets.ts'
import type { Look } from './batch.ts'
import { dressRoom, lamplight, rockface } from './road-set.ts'
import {
  basin, cell, chain, CIRCLES, CORAL, CYAN, door as gate, flood, GOLD, INK, IVORY, ledge, part, prop, spikes, stand, strip, TINT, wind, type Edge,
} from './road-works.ts' // prettier-ignore
import type { View } from './scene.ts'

const U = 5 / 512
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}

interface Eye { v: View; S: S; st: Stage; L: Live; sc: SceneDef | undefined; by: number; t: number; tint: number; c: number } // prettier-ignore
const eyes = (v: View, S: S): Eye[] =>
  near(S, 7).map((st) => ({
    v, S, st, L: lifeOf(S, st), sc: v.assets.scene(S.geo.room.world), by: baseOf(st), t: v.o.calm ? 0 : v.time, tint: TINT[st.c]!, c: st.c,
  })) // prettier-ignore

/** Rock, water behind the figures, machines, prizes and signs. */
export function paintStages(v: View, S: S) {
  for (const e of eyes(v, S)) {
    dressRoom(v, e.st, e.c, e.by, e.t)
    if (S.R.af?.ab?.sin?.road?.spine && e.c < 9) districtLight(e)
    paint(e)
  }
}
// Repeated motifs identify each district even when the camera is close to a ledge.
// The same shapes appear over its chapel and its half of the guardian gate.
const motifs = ['organ', 'piano', 'pot', 'scales', 'flag', 'shelf', 'deadTree', 'mirror', 'scope'] as const
const drift = ['drop', 'rose', 'bubble', 'diamond', 'spark', 'page', 'briar', 'butterfly', 'ice'] as const
function districtLight({ v, st, by, t, c, tint, S }: Eye) {
  const k = S.G.af!.ab!.atlas!
  const west = westDone(k, c),
    east = eastDone(k, c)
  const chapel = st.id.startsWith('rest.')
  const threshold = st.id.startsWith('threshold.')
  const walk = st.id.startsWith('walk.')
  if (!(walk || chapel || threshold || st.id.startsWith('cloister.'))) return
  const quiet = v.o.contrast ? 0.32 : 1
  const time = v.o.calm ? 0 : S.R.act / 120
  if (chapel) {
    // A bell framed by two pointed windows, with the room entrance on the left.
    part(v, 'arch', 0, by + 5.8, 11, 12, { tint: 0x949bbb, a: 0.92 })
    for (const d of [-1, 1]) {
      part(v, 'window', d * 6, by + 5, 3, 8, { tint, a: 0.78 })
      part(v, 'ray', d * 4, by + 4, 4, 10, { tint, a: 0.24 * quiet, rot: d * 0.38, add: 1 })
      stand(v, 'candles', d * 3, by, 1.6)
      v.kit('glow', d * 3, by + 1.5, 4, 4, { tint: GOLD, a: 0.37 + 0.04 * Math.sin(t * 3 + d), add: 1 })
    }
    stand(v, motifs[c]!, 9, by, 4.7, { tint, a: 0.82 })
    chain(v, 0, by + 7, 0, by + 15)
    part(v, 'bell', 0, by + 5.7, 3.3, 3.4, { rot: v.o.calm ? 0 : Math.sin(time * 4) * 0.06 })
    v.kit('glow', 0, by + 4.4, 9, 8, { tint: 0xff556b, a: 0.38, add: 1 })
  } else if (threshold) {
    for (const d of [-1, 1]) {
      const lit = d < 0 ? west : east
      part(v, 'banner', d * 4, by + 6, 3.2, 9, { tint: lit ? GOLD : 0x6e5977, a: 0.78 })
      part(v, d < 0 ? motifs[c]! : 'runes', d * 4, by + 6.5, 2.2, 2.2, { tint: lit ? IVORY : 0xa47c83 })
      if (lit) v.kit('glow', d * 4, by + 6.5, 6, 6, { tint: GOLD, a: 0.44, add: 1 })
    }
  } else if (walk) {
    const major = st.id.endsWith('.2')
    const x = major ? 0 : st.id.endsWith('.4') ? -22 : 22
    part(v, motifs[c]!, x, by + 5.1, major ? 12 : 7, major ? 10 : 7, { tint, a: (major ? 0.51 : 0.32) * quiet })
    if (major && !west)
      st.switches.forEach((q, i) => {
        if (westSwitch(st, i))
          v.kit('glow', q.x, by + q.y, 4.3, 4.3, { tint: GOLD, a: 0.44 + 0.09 * Math.sin(time * 3), add: 1 })
      })
  }
  // Seed each particle in world space so panning never drags the curtain with the camera.
  if (v.o.contrast || v.o.calm) return
  const rising = chapel || [2, 4, 7].includes(c) || (c === 0 && west)
  for (let i = 0; i < 52; i++) {
    const u = (hash(i + 32) + time * (0.025 + hash(i + 1) * 0.045)) % 1
    const x = (hash(i + 54) * 2 - 1) * st.half + Math.sin(i * 7 + time * 0.65) * 1.3
    if (Math.abs(x - v.x) > v.vw / 2 + 1) continue
    const y = by + 19 * (rising ? u : 1 - u)
    if (!v.onView(y, 1)) continue
    const size = 0.17 + hash(i + 123) * 0.27
    const ink = chapel ? 'firefly' : drift[c]!
    part(v, ink, x, y, size, size * (c === 0 ? 1.6 : 1), {
      a: 0.52 * Math.sin(u * Math.PI),
      tint: chapel ? GOLD : tint,
      rot: c === 0 ? 0 : time * 0.6 + i,
    })
  }
}
/** Columns and light at the back of a giant's hall. */
export const paintHall = (v: View, st: Stage) => dressRoom(v, st, st.c, baseOf(st), v.o.calm ? 0 : v.time, 'back')
/** The ground of a giant and the machines around it. */
export function paintLair(v: View, S: S, st: Stage, L: Live) {
  const e = { v, S, st, L, sc: v.assets.scene(S.geo.room.world), by: baseOf(st), t: v.o.calm ? 0 : v.time, tint: TINT[st.c]!, c: st.c } // prettier-ignore
  dressRoom(v, st, st.c, e.by, e.t, 'front')
  rock(e, { x0: -15, x1: 15, y0: -13, y1: 0, look: 'rock' }, 1)
  paint(e, 1)
}
function paint(e: Eye, from = 0) {
  if (e.st.id === 'redpost') {
    for (const x of [-21, -15, -9, 9, 15, 21]) {
      part(e.v, 'shelf', x, e.by + 3.95, 5.95, 8, { tint: 0x90829a })
      part(e.v, 'candles', x, e.by + 8.8, 1.5, 1.8)
    }
    part(e.v, 'picture', 0, e.by + 9, 8, 8)
    part(e.v, 'desk', 0, e.by + 1.2, 5, 2.4)
  }
  if (e.st.id.startsWith('cloister.')) {
    const { v, by, t, st, S } = e
    part(v, 'chair', -23, by + 11.9, 2.6, 3.8)
    const art = keepsakes[st.c % 3]!
    part(v, art, 23, by + 11.9, art === 'piano' ? 4.8 : 3.6, 3.8)
    const startled = Math.abs(S.P.x + 20) < 5
    part(v, 'raven', -20, by + 10.6 + (startled ? 1.3 : 0), 1.2, 1.2, { flipX: startled })
    for (let n = 0; n < 3; n++)
      part(v, 'butterfly', 20 + Math.cos(t + n * 3) * 2, by + 13 + Math.sin(t + n) * 0.9, 0.82, 0.51, { a: 0.75 })
    const road = S.R.af!.ab!.sin!.road!,
      lamp = road.lamp
    if (!road.dropped?.includes(st.id) || lamp?.id === st.id) {
      const x = lamp?.x ?? 0,
        y = by + 8 - (lamp ? 7 * ((S.R.act - lamp.at) / 47) ** 2 : 0)
      if (!lamp) chain(v, x, y + 2, x, by + 20)
      part(v, 'chandelier', x, y, 5, 4.6, { rot: Math.sin(t) * 0.05 })
    }
  }
  for (const f of e.st.fields) if (all(e.L, f.when)) f.k === 'wind' ? gust(e, f) : f.k === 'flip' ? turned(e, f) : water(e, f, false) // prettier-ignore
  for (const [i, b] of e.st.blocks.entries()) rock(e, b, i)
  links(e)
  // Where everything falls upward, shelves and machines hang the other way round.
  const up = e.st.g === -1
  e.st.pieces.forEach((q, i) => {
    if (i < from) return
    if (up) {
      const p = poseAt(e.st, e.L, i)
      if (q.move && p.on && e.v.onView(e.by + p.y, 9)) rails(e, q, p, q.move, -1)
      e.v.b.upended(e.by + p.y, () => piece(e, q, i))
    } else piece(e, q, i)
  })
  const atlas = e.S.G.af?.ab?.atlas,
    road = e.S.R.af?.ab?.sin?.road
  if (atlas && road && road.bounty !== undefined) {
    if (road.spine) watch(e.v, e.S, e.st.id, e.c, e.by)
    if (road.spine && e.st.id === 'walk.' + e.c + '.5' && !atlas.hunts.includes(e.c)) {
      part(e.v, 'portal', -32, e.by + 2.6, 4.2, 5.4, { tint: 0xbb96ff })
      e.v.kit('glow', -32, e.by + 2.8, 5, 6, { tint: 0x9462ff, a: 0.46, add: 1 })
      part(e.v, 'eye', -32, e.by + 3, 1.7, 1.6)
    }
    const guest = visitor(e.st)
    if (guest)
      witness(
        e.v,
        e.S.R.act,
        30 + guest.i,
        guest.x,
        e.by + guest.y,
        e.S.P.x > guest.x ? 1 : -1,
        !!atlas.ledger?.visitors?.includes(guest.key),
      )
    if (e.st.id === 'walk.' + e.st.c + '.2' && !atlas.ledger?.feats.includes('freed.' + e.st.c)) {
      figure(e.v, e.S, 'kit', 12, e.by + 10, 3.3)
      figure(e.v, e.S, 'imp', 13, e.by + 10, 2.4, true)
      e.v.object('memory', 12, e.by + 13.4, 1.1)
    }
    if (e.st.id === 'nadir.home') {
      const landings = [
        [-25, 6],
        [-20, 6],
        [-14, 7.6],
        [-6, 9],
        [2, 7.6],
        [10, 9],
        [17, 7],
        [20, 7],
        [23, 7],
      ] as const
      landings.forEach(([x, y], c) => {
        if (!atlas.ledger?.feats.includes('freed.' + c)) return
        figure(
          e.v,
          e.S,
          (['sentry', 'music', 'cook', 'thief', 'heavy', 'bishop', 'kit', 'keeper', 'ferry'] as const)[c]!,
          x + 1,
          e.by + y,
          2.7,
          c > 4,
        )
        figure(e.v, e.S, 'imp', x + 0.2, e.by + y, 2, c <= 4)
      })
    }
    for (const port of exits.get(e.st.id) ?? []) {
      if (!visible(port, atlas) || Math.abs(port.x - e.v.x) > e.v.vw / 2 + 5) continue
      const { x } = port,
        y = e.by + port.y
      const close = Math.hypot(x - e.S.P.x, y + 1 - e.S.P.y) < 3
      e.v.b.scaled(x, y, 1.42, () => door(e, x, y, close))
      const locked = !!barred(port, atlas, road)
      const colour = port.kind === 'save' ? 0xff265b : locked ? CORAL : port.kind === 'breach' ? GOLD : CYAN
      if (port.kind === 'save') {
        part(e.v, 'arch', x, y + 3.2, 4.8, 6.6, { tint: 0xff3858, a: 0.9 })
        e.v.kit('glow', x, y + 2.6, 6, 7, { tint: 0xff1646, add: 1, a: 0.6 })
        for (const d of [-1, 1]) stand(e.v, 'candles', x + d * 1.95, y, 0.83)
      }
      e.v.kit('glow', x, y + 5.3, 3, 3, { tint: colour, add: 1, a: 0.62 })
      if (locked) chain(e.v, x - 1.3, y + 1.1, x + 1.3, y + 2.2)
      e.v.object(
        locked ? 'bellShell' : port.kind === 'bridge' ? 'feather' : port.kind === 'breach' ? 'memory' : 'lantern',
        x,
        y + 5.1,
        1.65,
      )
    }
  }
  e.st.hooks.forEach((q) => hook(e, q))
  e.st.switches.forEach((_, i) => {
    if (up) e.v.b.upended(switchAt(e.st, e.L, i, e.by).y, () => lever(e, i))
    else lever(e, i)
  })
  e.st.loot.forEach((_, i) => loot(e, i))
  e.st.signs.forEach((q) => sign(e, q))
  e.st.folk.forEach((q) => folk(e, q))
  finished(e)
  e.st.harms.forEach((_, i) => harm(e, i))
}
/** Water and tides in front of the figures. */
export function coverStages(v: View, S: S) {
  for (const e of eyes(v, S)) for (const f of e.st.fields) if (f.k === 'water' && all(e.L, f.when)) water(e, f, true)
}
/** Groups of travellers that a place needs, so that their pictures are there in time. */
export function folkOf(tid: string, R: Run): number[] {
  if (!R.af?.ab?.sin?.road) return []
  if (tid === 'rd.nadir.home') return [0, 1, 2, 3, 4, 5, 6, 7, 8]
  if (tid.startsWith('rd.nadir')) return [9]
  const c = CIRCLES.indexOf(tid.split('.')[0]!)
  return c >= 0 && tid.endsWith('.shaft') ? (c === 8 ? [c, 9] : [c]) : []
}
/** Half width of a cavern around the courier, or 0 in the shaft. */
export const cavern = (S: S): number => {
  const st = stageHere(S)
  return st && st.half > 14 ? st.half : 0
}

function rock(e: Eye, b: Stage['blocks'][number], i: number) {
  const { v, L, sc, by } = e
  const y0 = by + b.y0
  const y1 = by + b.y1
  if (y0 > v.y + v.vh / 2 + 2 || y1 < v.y - v.vh / 2 - 2) return
  if (!all(L, b.when)) {
    // An open door leaves its ends in the wall.
    const [w, h] = [b.x1 - b.x0, y1 - y0]
    const rest = 0.55
    if (b.look === 'rock') return
    if (h > w) {
      gate(v, e.c, b.x0, y1 - rest, b.x1, y1, 0.85)
      gate(v, e.c, b.x0, y0, b.x1, y0 + rest * 0.6, 0.85)
    } else {
      gate(v, e.c, b.x0, y0, b.x0 + rest, y1, 0.85)
      gate(v, e.c, b.x1 - rest, y0, b.x1, y1, 0.85)
    }
    return
  }
  for (const [x0, x1] of halves(L, b.x0, b.x1)) {
    if (x0 > v.x + v.vw / 2 + 2 || x1 < v.x - v.vw / 2 - 2) continue
    if (b.look === 'screen') {
      part(v, 'mirror', (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, { a: 0.89 })
      continue
    }
    if (b.look !== 'rock') {
      gate(v, e.c, x0, y0, x1, y1)
      continue
    }
    v.fill(x0, y0, x1, y1, INK, 1)
    const tex = sc && v.assets.get(`art/${sc.world}/${sc.trim.file}`)
    if (tex && sc) {
      const top = Math.min(y1, v.y + v.vh / 2 + 5)
      const low = Math.max(y0, v.y - v.vh / 2 - 5)
      const left = Math.max(x0, v.x - v.vw / 2 - 5)
      const right = Math.min(x1, v.x + v.vw / 2 + 5)
      const n = 4.7
      for (let kx = Math.floor((left - x0) / n); x0 + kx * n < right; kx++)
        for (let ky = Math.floor((y1 - top) / n); y1 - ky * n > low; ky++) {
          const f = sc.trim.faces[Math.floor(hash(kx * 7 + ky * 13 + i) * 4) % 4]!
          const w = Math.min(n, x1 - x0 - kx * n)
          const h = Math.min(n, y1 - y0 - ky * n)
          if (w > 0.02 && h > 0.02)
            v.b.quad(tex, f[0] + 14, f[1] + 14, w / U, h / U, x0 + kx * n + w / 2, y1 - ky * n - h / 2, w, h, { tint: 0x7b8096, gray: sc.gray }) // prettier-ignore
        }
      rockface(v, e.c, { ...b, x0, x1 }, y0, y1, i)
      if (x1 - x0 > 1) {
        // A cornice with its arches and roots closes the lower side.
        const low = { ...sc, tint: 0x9196a8 }
        const thin = y1 - y0 < 2.6
        if (e.st.g && !thin)
          v.b.upended(y1 - 0.75, () => v.shelf(low, { key: '', i: i + 5, x0, x1, y: y1 - 0.75, mat: 'stone' }, 1, 1, 0))
        else if (!thin) v.shelf(low, { key: '', i: i + 5, x0, x1, y: y0 + 0.75, mat: 'stone' }, 1, 1, 0)
        const at = e.st.g ? y0 : y1
        const ledge = () => v.shelf(sc, { key: '', i: i + 3, x0, x1, y: at, mat: 'stone' }, 1, 1, 0)
        if (e.st.g) v.b.upended(at, ledge)
        else ledge()
      }
    }
    const k = v.o.contrast ? 0.14 : 0.07
    const side = v.o.contrast ? 0.6 : 0.16
    v.line(x0, y0, x0, y1, k, IVORY, side)
    v.line(x1, y0, x1, y1, k, IVORY, side)
    v.line(x0, e.st.g ? y1 : y0, x1, e.st.g ? y1 : y0, k, IVORY, side)
    v.line(x0, e.st.g ? y0 : y1, x1, e.st.g ? y0 : y1, k, IVORY, 0.9)
  }
}

/** Chains, pulleys and tracks of a machine, along the way that it takes. */
function rails(e: Eye, q: Piece, p: Pose, moves: readonly Motion[], g: 1 | -1 = 1) {
  const { v, L, by } = e
  const y = by + p.y
  // Hands reach up from below, and what floats needs no track.
  if (q.look === 'hand') return
  for (const m of moves) {
    if ('arc' in m) {
      const py = by + q.y + g * (m.arc + 1.4)
      for (const d of [-1, 1]) {
        const x = p.x + d * (p.w / 2 - 0.35)
        if (g > 0) chain(v, x, y, q.x + d * 0.22, py - 0.1)
        else chain(v, q.x + d * 0.22, py + 0.1, x, y)
      }
      part(v, 'bracket', q.x, py + g * 0.1, 2.2, 1.3, { flipY: g < 0 })
    } else {
      const c = e.st.channels[m.ch]!
      const lo = c.k === 'clock' ? -1 : 0
      const hi = c.k === 'lever' ? c.n - 1 : 1
      const [dx, dy] = [m.dx ?? 0, m.dy ?? 0]
      const l = Math.hypot(dx, dy) * (hi - lo)
      if (l < 1.2) continue
      if (q.look === 'raft' || q.look === 'floe') {
        v.line(q.x + dx * lo, by + q.y + dy * lo - 0.35, q.x + dx * hi, by + q.y + dy * hi - 0.35, 0.07, e.tint, 0.4, 0.6)
        continue
      }
      const at = (k: number): [number, number] => [q.x + dx * k, by + q.y + dy * k - g * 0.35]
      const [ax, ay] = at(lo)
      const [bx, bz] = at(hi)
      const turn = (L.v[m.ch]! * (dx + dy)) / 0.7
      if (Math.abs(dy) > Math.abs(dx) * 1.5) {
        // Whatever rises hangs on two chains over a wheel.
        const top = Math.max(ay, bz) + 3
        for (const d of [-1, 1]) chain(v, p.x + d * (p.w / 2 - 0.3), y, p.x + d * (p.w / 2 - 0.3), top, { tint: 0xc9c2cc })
        for (const d of [-1, 1]) part(v, 'valve', p.x + d * (p.w / 2 - 0.3), top, 1, 1, { rot: d * turn })
      } else {
        strip(v, 'rail', ax, ay, bx, bz, 0.0125, { tint: 0xd6cfd2 })
        for (const [x, h] of [[ax, ay], [bx, bz]] as const) part(v, 'valve', x, h, 0.8, 0.8, { rot: turn })
      }
    }
  }
} // prettier-ignore

/** Painted ledge that a machine carries. What is missing here keeps the stone of the circle. */
const SHELF: Record<string, readonly [string, number]> = {
  cradle: ['ledges', 0], lift: ['relics', 3], pan: ['ledges', 3], wreck: ['relics', 4], book: ['relics', 5], tendon: ['relics', 6],
  floe: ['relics', 8], leaf: ['relics', 1], hand: ['ledges', 1], tooth: ['organic', 2], glass: ['relics', 7], water: ['relics', 0], pall: ['organic', 3],
} // prettier-ignore
/** Where the same machine belongs to another circle. */
const OTHER: Record<string, readonly [string, number][]> = {
  raft: [['relics', 0], ['relics', 1], ['relics', 2], ['ledges', 3], ['ledges', 4], ['relics', 5], ['organic', 5], ['relics', 7], ['relics', 8], ['ledges', 4]],
  cart: [['relics', 0], ['ledges', 1], ['ledges', 2], ['relics', 3], ['ledges', 4], ['ledges', 5], ['ledges', 6], ['ledges', 7], ['ledges', 8], ['relics', 3]],
  stone: [['ledges', 0], ['ledges', 1], ['ledges', 2], ['ledges', 3], ['ledges', 4], ['ledges', 5], ['ledges', 6], ['ledges', 7], ['ledges', 8], ['relics', 3]],
  spine: [['organic', 0], ['flesh', 0], ['flesh', 1], ['flesh', 7], ['flesh', 6], ['flesh', 4], ['flesh', 3], ['flesh', 5], ['organic', 5], ['organic', 0]],
} // prettier-ignore

const PLAIN = new Set(['stone', 'rest', 'deck', 'gate'])
function piece(e: Eye, q: Piece, i: number) {
  const { v, st, L, sc, by, t, tint } = e
  const p = poseAt(st, L, i)
  const y = by + p.y
  if (!v.onView(y, 9)) return
  if (q.move && p.on && !st.g) rails(e, q, p, q.move)
  const all0 = Math.max(-st.half, p.x - p.w / 2)
  const all1 = Math.min(st.half, p.x + p.w / 2)
  const gone = L.cr[i]! < 0
  if (!p.on) {
    if (!gone || L.cr[i]! > -90) v.outline({ key: '', i, x0: all0, x1: all1, y, mat: q.mat }, gone ? 0.5 : 0.22)
    return
  }
  const firm = q.mat === 'gate' || q.mat === 'rest'
  const jig = L.cr[i]! > 0 && !v.o.calm ? Math.sin(v.time * 90) * 0.06 : 0
  for (const [x0, x1] of firm ? halves(L, all0, all1) : ([[all0, all1]] as [number, number][])) {
    const g = { key: '', i, x0, x1, y, mat: q.crumble ? 'crumble' : q.mat === 'gate' ? 'gate' : 'stone' }
    const mid = (x0 + x1) / 2
    const own = q.look === 'stone' && !q.move ? undefined : (SHELF[q.look] ?? OTHER[q.look]?.[e.c])
    if (q.look === 'net') strip(v, 'net', x0, y - 0.31, x1, y - 0.31, 0.0098)
    else if (own) {
      const see = q.sham ? (q.tell && within(L, q) ? 0.3 : 0.94) : 1
      under(e, q, mid, y, x1 - x0, i)
      ledge(v, own[0], own[1], mid + jig, y, x1 - x0, { a: see, gray: q.sham && see < 0.5 ? 0.8 : 0, tint: q.crumble ? 0xe4d2c2 : 0xffffff }) // prettier-ignore
    } else if (sc) {
      v.shelf(sc, g, 1, q.sham ? 0.85 : 1, jig, q.mat === 'gate')
      if (q.look === 'hatch') strip(v, 'grate', x0, y - 0.42, x1, y - 0.42, 0.0105)
    } else strip(v, 'beam', x0, y - 0.24, x1, y - 0.24, 0.016)
    // One pale line marks what carries. A sham loses it as soon as the light falls right.
    const seen = q.sham ? !(q.tell && within(L, q)) : true
    if (seen)
      v.fill(
        x0,
        y - (v.o.contrast ? 0.14 : 0.075),
        x1,
        y,
        L.cr[i]! > 0 ? CORAL : PLAIN.has(q.look) ? IVORY : tint,
        0.92,
      )
    else v.line(x0, y, x1, y, 0.09, CORAL, 0.9, 0.4)
  }
  if (q.cp) {
    const here = L.cp === i && L.t > 0
    const x = Math.max(all0 + 0.6, Math.min(all1 - 0.6, p.x + (p.w > 6 ? p.w / 2 - 1.2 : 0)))
    // The lamp of a resting place hangs on its own post. Lit, it is the brightest thing around.
    stand(v, 'arm', x + 0.42, y - 0.05, 0.56, { gray: here ? 0 : 0.6 })
    strip(v, 'beam', x - 0.18, y + 1.98, x + 0.62, y + 1.98, 0.0062, { tint: here ? 0xffd98c : 0x8d8890 })
    v.object('lantern', x - 0.08, y + 1.42, 1.25, { gray: here ? 0 : 0.85, rot: 0.05 * Math.sin(t * 1.7 + i) })
    if (here) lamplight(v, x - 0.08, y + 1.35, 4.6, e.c, t)
  }
}
const within = (L: Live, q: Piece) => !!q.tell && L.v[q.tell[0]]! >= q.tell[1] && (q.tell[2] === undefined || L.v[q.tell[0]]! <= q.tell[2]) // prettier-ignore

/** What holds a machine from below or walks with it. */
function under(e: Eye, q: Piece, x: number, y: number, w: number, i: number) {
  const { v, t, tint } = e
  const calm = v.o.calm
  switch (q.look) {
    case 'hand': {
      // The fingers rise behind whoever stands on the palm.
      const k = Math.max(w, 3.6) / 262
      const bend = calm ? 0 : Math.sin(t * 0.9 + i) * 0.012
      part(v, 'hand', x, y - 460 * k * 0.5 + 104 * k, 420 * k, 460 * k, { rot: bend })
      break
    }
    case 'pall':
      // Hooded bearers walk below the bier.
      for (const d of [-1, 1])
        cell(v, 'spirits', d < 0 ? 2 : 3, x + d * (w / 2 - 0.5), y - 1.5 + 0.12 * Math.sin(t * 2 + d), 4.4, 2.9, { a: 0.75, flipX: d > 0 })
      break
    case 'pan':
      part(v, 'valve', x, y + 4.6, 0.9, 0.9, { rot: e.L.v[0]! * 3 })
      for (const d of [-1, 1]) chain(v, x + d * (w / 2 - 0.2), y, x, y + 4.5)
      break
    case 'raft':
    case 'floe':
      for (let k = -1; k <= 1; k++) part(v, 'mist', x + (k * w) / 3 + 0.3 * Math.sin(t + k), y - 0.9, w * 0.8, 1.1, { tint, a: 0.35 })
      break
    case 'cradle':
      v.kit('glow', x, y - 1.2, w * 1.3, 3, { tint, a: 0.22, add: 1 })
      break
    case 'lift':
      v.kit('arrow', x, y - 2.1 - (calm ? 0 : 0.15 * Math.sin(t * 3)), 0.8, 0.7, { tint: CYAN, a: 0.9, rot: Math.PI })
      break
    case 'tendon':
      for (const d of [-1, 1]) {
        const beat = calm ? 0 : Math.max(0, Math.sin(t * 5 + i)) ** 6
        v.kit('glow', x + d * w * 0.26, y - 1, 1.6 + beat, 1.6 + beat, { tint: 0xff3b46, a: 0.4, add: 1 })
      }
      break
  }
} // prettier-ignore

/** A dotted line shows which machine a switch belongs to while it is close or has just been struck. */
function links(e: Eye) {
  const { v, S, st, L, by, tint } = e
  st.switches.forEach((q, i) => {
    if (!all(L, q.when)) return
    const a = switchAt(st, L, i, by)
    const close = Math.hypot(S.P.x - a.x, S.P.y - a.y) < 6
    if (!close && !L.sw[i]) return
    const mine = (moves: readonly Motion[] | undefined) => moves?.some((m) => m.ch === q.ch)
    st.pieces.forEach((p, j) => {
      if (!mine(p.move) && !p.when?.some((c) => c[0] === q.ch)) return
      const b = poseAt(st, L, j)
      v.line(a.x, a.y, b.x, by + b.y, 0.06, L.sw[i] ? GOLD : tint, L.sw[i] ? 0.9 : 0.4, 0.55)
    })
    for (const b of st.blocks)
      if (b.when?.some((c) => c[0] === q.ch))
        v.line(
          a.x,
          a.y,
          (b.x0 + b.x1) / 2,
          by + (b.y0 + b.y1) / 2,
          0.06,
          L.sw[i] ? GOLD : tint,
          L.sw[i] ? 0.9 : 0.4,
          0.55,
        )
  })
}

function lever(e: Eye, i: number) {
  const { v, S, st, L, by, t, tint } = e
  const q = st.switches[i]!
  const { x, y } = switchAt(st, L, i, by)
  if (!v.onView(y, 3)) return
  const on = all(L, q.when)
  if(q.look==='picture'||q.look==='cascade'){
   if(on)part(v,q.look==='picture'?'picture':'fall',x,y+.65,3.7,4.5)
   return
  }
  if(q.look==='crack'){
    if(on){
      const pulse=v.o.calm?.4:.44+.22*Math.sin(t*3)
      v.kit('glow',x,y,4.4,4.5,{tint:GOLD,a:pulse,add:1})
      part(v,'ray',x,y+.8,.62,3.7,{tint:GOLD,a:pulse+.2,add:1})
      v.object('crack',x,y-1.15,2.85,{tint:GOLD})
    }
    return
  }
  if(!on&&e.st.id.startsWith('walk.'))return
  const near0 = Math.hypot(S.P.x - x, S.P.y - y) < 3.4
  const hit = Math.min(1, L.sw[i]! / 26)
  const val = L.v[q.ch]!
  const o: Look = { gray: on ? 0 : 0.85, a: on ? 1 : 0.6 }
  const shake = hit && !v.o.calm ? Math.sin(v.time * 50) * 0.05 * hit : 0
  // Machines stand on what lies below them. Without any ground they hang.
  const foot = footing(e, x, y)
  const floor = foot ?? y - 1.35
  v.kit('glow', x, y, 5, 5, { tint, a: (on ? 0.3 : 0.08) + 0.4 * hit, add: 1 })
  if (foot === null && q.look !== 'bell' && q.look !== 'string' && q.look !== 'anchor') {
    for (const d of [-0.7, 0.7]) chain(v, x + d, y - 1.2, x + d, y + 5, { tint: 0xb9b2c0 })
    strip(v, 'beam', x - 1.2, y - 1.35, x + 1.2, y - 1.35, 0.0088)
  }
  switch (q.look) {
    case 'bell':
      if (q.on === undefined) {
        chain(v, x, y + 0.7, x, y + 3.2)
        part(v, 'bracket', x, y + 3.2, 1.9, 1.12)
      }
      v.object('bell', x + Math.sin(val) * 0.5 + shake, y - 1.15, 2.6, { ...o, rot: -val * 0.7 })
      break
    case 'valve':
      cell(v, 'viscera', 7, x, y - 0.35, 4.4, 2.95, o)
      part(v, 'valve', x + shake, y + 0.72, 1.7, 1.7, { ...o, rot: -val * 2.4 })
      break
    case 'wheel':
    case 'sluice':
      for (const d of [-0.62, 0.62]) strip(v, 'beam', x + d, floor, x + d * 0.5, y + 0.2, 0.0105, { ...o, tint: 0xb98a70 })
      strip(v, 'beam', x - 1, floor + 0.14, x + 1, floor + 0.14, 0.012, { ...o, tint: 0xb98a70 })
      part(v, 'wheel', x + shake, y + 0.15, 2.5, 2.5, { ...o, rot: -val * 2.4 })
      break
    case 'winch':
      stand(v, 'local4', x + shake, floor - 0.12, 3, o)
      part(v, 'valve', x + 0.42 + shake, floor + 1.18, 1.2, 1.2, { ...o, rot: -val * 3 })
      break
    case 'sail': {
      const d = Math.max(-1, Math.min(1, val * 2 - 1))
      stand(v, 'local1', x + shake, floor - 0.1, 3.1, { ...o, flipX: d < 0 })
      // Its streamers show where the wind goes.
      for (const k of [0, 1, 2])
        part(v, 'wisp', x + d * (1.7 + 0.35 * k), floor + 2.5 - 0.42 * k + 0.1 * Math.sin(t * 4 + k), 2.6 * Math.abs(d) + 0.2, 0.44, { tint: 0xffd0e4, a: 0.95 * o.a!, flipX: d < 0, rot: 0.12 * Math.sin(t * 3 + k) })
      v.object('ribbon', x + d * 1.5, floor + 1.95, 1.5, { ...o, rot: Math.PI / 2 + 0.2 * Math.sin(t * 3), flipY: d < 0 })
      break
    }
    case 'mirror': {
      const a = val * 0.9
      stand(v, 'foot', x, floor - 0.06, 2, o)
      strip(v, 'beam', x, floor + 0.3, x, y - 0.5, 0.0085, { ...o, tint: 0xd8b070 })
      if (on) part(v, 'ray', x + Math.sin(a) * 3.4, y + 0.2 - Math.cos(a) * 3.4, 2.8, 7.4, { tint: 0xf3e4ff, a: 0.5, add: 1, rot: a })
      part(v, 'mirror', x + shake, y + 0.25, 1.65, 2.37, { ...o, rot: a - 0.45 })
      break
    }
    case 'anchor': {
      // A heart on three cords. The studs above it count.
      const beat = v.o.calm ? 0 : 0.09 * Math.max(0, Math.sin(t * 4.4 + i)) ** 5
      for (const d of [-0.5, 0, 0.5]) chain(v, x + d * 0.5, y + 0.6, x + d * 1.8, y + 4.4, { tint: 0xb07a9a, a: o.a! })
      // Pale and small, so that nobody takes it for the golden heart of a giant.
      cell(v, 'viscera', 3, x + shake, y - 0.1, 3.3 * (1 + beat), 2.2 * (1 + beat), { ...o, tint: hit ? 0xffffff : 0xa88bb4 })
      for (let k = 0; k <= q.n; k++) {
        const mx = x + (k - q.n / 2) * 0.56
        part(v, 'boss6', mx, y + 1.85, 0.5, 0.5, { gray: val > q.n ? 1 : 0, tint: val > q.n ? 0x777777 : 0xffffff })
        if (val <= q.n) v.kit('glow', mx, y + 1.85, 0.9, 0.9, { tint: GOLD, a: 0.6, add: 1 })
      }
      break
    }
    case 'crystal':
      stand(v, 'local8', x + shake, floor - 0.12, 3.1, o)
      for (let k = 0; k < 4; k++) {
        const r = Math.max(0, Math.sin(t * 2 + k * 1.9)) ** 8
        v.kit('glow', x + (hash(k) - 0.5) * 1.8, floor + 0.6 + hash(k + 9) * 1.8, 0.7 * r + 0.05, 0.7 * r + 0.05, { tint: 0xffffff, a: 0.9 * r, add: 1 })
      }
      break
    case 'string': {
      const wave = hit && !v.o.calm ? 0.16 * hit * Math.sin(v.time * 46) : 0
      art(v,'silk',x+wave*.5,y+5.45,.32,9.14,{a:o.a!,rot:wave*.1})
      part(v, 'pendant', x + shake, y - 0.12 - 0.25 * hit, 1.05, 2.18, { ...o, rot: 0.05 * Math.sin(t * 1.6 + i) })
      break
    }
    default: {
      const a = -0.75 + Math.min(1, val) * 1.5
      const low = floor - 0.08
      part(v, 'arm', x + Math.sin(a) * 0.95, low + 0.62 + Math.cos(a) * 0.95, 0.6, 2.1, { ...o, rot: -a })
      stand(v, 'foot', x, low, 1.9, o)
      v.kit('glow', x + Math.sin(a) * 1.8, low + 0.62 + Math.cos(a) * 1.8, 1.2, 1.2, { tint: GOLD, a: 0.5 * o.a!, add: 1 })
    }
  }
  // A thin halo marks what answers a blow, a brighter one what lies within reach.
  if (on) {
    const r = 2.5 + (v.o.calm ? 0 : 0.12 * Math.sin(t * 4)) + hit * 1.6
    v.kit('ring', x, y, r, r, { tint: near0 ? GOLD : tint, a: near0 ? 0.9 : 0.4 })
  }
} // prettier-ignore
/** Highest thing that carries something at this place, not deeper than the arm of a machine. */
function footing({ st, L, by }: Eye, x: number, y: number): number | null {
  let best: number | null = null
  const g = st.g ?? 1
  st.pieces.forEach((q, i) => {
    const p = poseAt(st, L, i)
    const h = by + p.y
    if (p.on && Math.abs(p.x - x) < p.w / 2 + 0.3 && g * (y - h) > 0 && g * (y - h) < 2.4) best = y - g * (y - h)
  })
  if (best === null)
    for (const b of st.blocks) {
      const h = by + (g > 0 ? b.y1 : b.y0)
      if (b.x0 < x && b.x1 > x && all(L, b.when) && g * (y - h) > 0 && g * (y - h) < 2.4) best = h
    }
  // Upside down the whole machine is turned around its middle, so its ground lies as far below as it lay above.
  return best === null ? null : g > 0 ? best : 2 * y - best
}

function hook(e: Eye, q: Stage['hooks'][number]) {
  const { v, S, st, L, by } = e
  if (!all(L, q.when)) return
  const p = placeOf(st, L, q)
  const y = by + p.y
  if (!v.onView(y, 2)) return
  const close = Math.hypot(S.P.x - p.x, S.P.y - y) < 9.5
  chain(v, p.x, y + 0.5, p.x, y + 2.4)
  part(v, 'bracket', p.x, y + 2.4, 1.5, 0.9)
  if (close) v.kit('glow', p.x, y, 3.4, 3.4, { tint: CYAN, a: 0.4, add: 1 })
  v.kit('ring', p.x, y, 1.9, 1.9, { tint: close ? CYAN : IVORY, a: close ? 0.9 : 0.45 })
  v.object('hook', p.x, y, 1.6)
}

function loot(e: Eye, i: number) {
  const { v, S, st, L, by, t } = e
  const q = st.loot[i]!
  if (L.got.includes(i) || !all(L, q.when)) return
  const taken = q.k !== 'sack' && S.G.af?.ab?.atlas?.loot.includes(`${st.id}.${i}`)
  if (taken) return
  const p = placeOf(st, L, q)
  const y = by + p.y + Math.sin(t * 2 + i) * 0.1
  if (!v.onView(y, 2)) return
  v.kit('glow', p.x, y, 2.6, 2.6, { tint: q.k === 'heart' ? CORAL : GOLD, a: 0.5, add: 1 })
  if (q.k === 'crest' || q.k === 'gem') {
    const index = paths.get(st.id)?.find((w) => w.prize === i)?.reward ?? 0
    const icon = q.k === 'gem' ? gifts[giftOf(q.n)]![2] : crests[index]![2]
    v.object('altar', p.x, by + p.y - 1.2, 2.6)
    v.object(icon, p.x, y + (icon === 'memory' ? 0.4 : 1.35), 2.25)
    v.kit('glow', p.x, y + 1.3, 4.8, 4.8, { tint: CYAN, add: 1, a: 0.4 })
  } else if (q.k === 'shard') v.object('shard', p.x, y, 1)
  else if (q.k === 'heart') cell(v, 'viscera', 3, p.x, y, 2.1, 1.4)
  else if (q.k === 'plate') cell(v, 'angel', 2, p.x, y, 2.3, 1.54)
  else if (q.k === 'sack') part(v, 'sack', p.x, y + 0.05, 1.6, 1.6)
  else if (q.k === 'relic') v.object('altar', p.x, by + p.y - 0.8, 2.4)
  else if (q.k === 'lift') v.object('lantern', p.x, y, 1.6)
  else v.object('lantern', p.x, y, 1.1)
}

function sign({ v, by }: Eye, q: Stage['signs'][number]) {
  const y = by + q.y
  if (!v.onView(y, 3)) return
  const n = `sign-${q.look}` as const
  v.kit('glow', q.x, y + 1.7, 3.6, 3, {
    tint: q.look === 'risk' ? CORAL : q.look === 'safe' ? CYAN : GOLD,
    a: 0.26,
    add: 1,
  })
  stand(v, n, q.x, y - 0.08, 2.05)
}

function folk(e: Eye, q: Stage['folk'][number]) {
  const { v, S, L, by } = e
  if (!all(L, q.when) || !v.onView(by + q.y, 4)) return
  const y = by + q.y
  const close = Math.abs(S.P.x - q.x) < 3 && Math.abs(S.P.y - y) < 3
  if (q.look === 'door') return door(e, q.x, y, close)
  v.kit('glow', q.x, y + 1, 3.4, 3.4, { tint: GOLD, a: 0.3, add: 1 })
  if (q.look === 'altar') return void v.object('altar', q.x, y, 2.4)
  const home = q.id.startsWith('home.') ? CIRCLES.indexOf(q.id.slice(5)) : -1
  const group = q.look === 'pilgrim' ? (home >= 0 ? home : 9) : Number(q.look.slice(7))
  v.after.pilgrim(group, close, q.x, y, S.P.x < q.x ? -1 : 1)
  // A lantern beside the one who waits says from afar that this is no enemy.
  v.object('lantern', q.x + 1.1, y + 1.3, 1)
}

/** A low door with a lit seam in an arch of the circle. Door and light are the same everywhere. */
function door({ v, sc, tint, t }: Eye, x: number, y: number, close: boolean) {
  if (sc) prop(v, sc.world, 'arch', x, y - 0.25, 4.7, { tint: 0xd0ccd8 })
  v.kit('glow', x, y + 1.4, 5.4, 5.6, { tint, a: 0.45 + (v.o.calm ? 0 : 0.08 * Math.sin(t * 2)), add: 1 })
  stand(v, 'door', x, y - 0.03, 2.85)
  part(v, 'ray', x, y + 1.2, 1.6, 2.6, { tint: GOLD, a: close ? 0.55 : 0.28, add: 1 })
  if (close) v.kit('ring', x, y + 1.4, 3.6, 3.6, { tint: CYAN, a: 0.6 })
}

/** When the stretch in sight was finished, or long ago if it already was. */
const last = { id: '', done: false, at: -9 }
function finished({ v, st, L }: Eye) {
  if (last.id !== st.id || (L.done && !last.done)) last.at = last.id === st.id ? v.time : -9
  last.id = st.id
  last.done = L.done
}

function harm(e: Eye, i: number) {
  const { v, st, L, by, t } = e
  const h = st.harms[i]!
  const k = harmState(L, h)
  const b = harmBox(st, L, h, by)
  if (k < 0) {
    // Thorns and floods of a finished stretch sink into the ground.
    const left = L.done && !h.beat && all(L, h.when) ? 1 - (v.time - last.at) / (v.o.calm ? 0.2 : 0.9) : 0
    if (left <= 0) return
    if (st.g === -1) b.y0 = b.y1 - (b.y1 - b.y0) * left
    else b.y1 = b.y0 + (b.y1 - b.y0) * left
  }
  if (b.y0 > v.y + v.vh / 2 + 2 || b.y1 < v.y - v.vh / 2 - 2) return
  if (h.look === 'tide' || h.look === 'fire' || h.look === 'dark') {
    // It grows on the side towards which it moves. A still one lies on the ground like water.
    const m = h.move?.find((q) => 'dy' in q || 'dx' in q) as { dx?: number; dy?: number } | undefined
    const edges: Edge[] = m?.dy ? [m.dy > 0 ? 'up' : 'down'] : m?.dx ? [m.dx > 0 ? 'right' : 'left'] : ['up']
    return flood(v, h.look, e.c, b, edges, t)
  }
  if (h.look === 'thorn' || h.look === 'ice') return spikes(v, h.look === 'ice' ? 8 : e.c, b.x0, b.x1, b.y0, b.y1 - b.y0, st.g ?? 1)
  if (k > 0) v.warn(b, Math.min(1, k), CORAL, k === 2)
  const x = (b.x0 + b.x1) / 2
  const y = (b.y0 + b.y1) / 2
  const w = b.x1 - b.x0
  const tall = b.y1 - b.y0
  if (h.look === 'teeth') {
    // Two jaws. They tremble before they shut.
    const shut = k === 2 ? 1 : k > 0 ? 0.12 + 0.1 * Math.sin(v.time * 30) * (v.o.calm ? 0 : 1) * k : 0
    const s = Math.max(0.0085, Math.min(0.013, tall / 300))
    for (const d of [-1, 1]) {
      const wait = d < 0 ? b.y0 - 0.1 : b.y1 + 0.1
      const bite = y + d * 60 * s
      const at = wait + (bite - wait) * shut
      if (d < 0) strip(v, 'jaw', b.x0 - 0.2, at, b.x1 + 0.2, at, s)
      else strip(v, 'jaw', b.x1 + 0.2, at, b.x0 - 0.2, at, s)
    }
  } else if (h.look === 'shell' && k > 0)
    for (let j = 0; j < 3; j++) {
      const sx = b.x0 + ((j + 0.5) * w) / 3
      const sy = k === 2 ? b.y0 + 0.9 : b.y1 + (1 - k) * 9 + j * 0.8
      if (!v.o.calm) for (let q = 1; q < 5; q++) v.clip('fire', t * 14 + q + j, sx, sy + q * 0.75, 1.7 - q * 0.22, { a: 0.8 - q * 0.15, add: 0.6 })
      part(v, 'ball', sx, sy, 2.1, 2.1, { rot: t * 6 + j })
      if (k === 2) v.clip('danger', t * 16 + j, sx, b.y0 + 0.9, 3, { a: 0.9, add: 0.5 })
    }
  else if (h.look === 'hammer') {
    // A weight as wide as its shadow, on two chains.
    const drop = k === 2 ? 0 : k > 0 ? 2.4 + k : 3
    const size = Math.min(w, 7)
    const n = Math.max(1, Math.round(w / size))
    for (let j = 0; j < n; j++) {
      const hx = b.x0 + ((j + 0.5) * w) / n
      const low = b.y0 + drop + shake(v, k)
      for (const d of [-0.5, 0.5]) chain(v, hx + d, low + size * 0.86, hx + d, low + size * 0.86 + 12)
      v.object('bellShell', hx, low + size * 0.42, size, { tint: e.c === 8 ? 0xbfe4ff : 0xffffff })
    }
  } else if (h.look === 'blade') {
    const size = Math.max(2.4, w)
    if (k > 0 && !v.o.calm) for (let q = 3; q > 0; q--) v.object('crescent', x, y, size, { rot: t * 6 - q * 0.28, a: 0.24 - q * 0.05, add: 0.6, tint: CORAL })
    v.object('crescent', x, y, size, { rot: k > 0 ? t * 6 : Math.sin(t) * 0.2, a: k > 0 ? 1 : 0.8 })
  } else if (h.look === 'orb') {
    v.kit('glow', x, y, w * 2, tall * 2, { tint: CORAL, a: 0.6, add: 1 })
    v.object('flame', x, y, Math.max(w, tall) * 1.25, { rot: t * 2 })
  }
} // prettier-ignore
const shake = (v: View, k: number) => (k > 0 && k < 2 && !v.o.calm ? 0.06 * Math.sin(v.time * 40) : 0)

type FieldOf = Stage['fields'][number]
function gust(e: Eye, f: FieldOf) {
  const { v, L, by, t } = e
  const k = f.by === undefined ? 1 : L.v[f.by]!
  if (Math.abs(k) < 0.05) return
  const up = f.vy * k
  const side = f.vx * k
  wind(v, e.c, { x0: f.box.x0, x1: f.box.x1, y0: by + f.box.y0, y1: by + f.box.y1 }, side, up, t)
  // Arrows say the same without any motion.
  const rot = Math.abs(up) >= Math.abs(side) ? (up > 0 ? Math.PI : 0) : side > 0 ? Math.PI / 2 : -Math.PI / 2
  for (let y = f.box.y0 + 2; y < f.box.y1; y += 6)
    if (v.onView(by + y, 1))
      v.kit('arrow', (f.box.x0 + f.box.x1) / 2, by + y, 1.1, 0.9, { tint: IVORY, a: 0.4 * Math.abs(k), rot })
}
function water(e: Eye, f: FieldOf, front: boolean) {
  const { v, L, by, t } = e
  const g = e.st.g ?? 1
  const low = g > 0 ? f.box.y0 : f.box.y1
  // Without a floor below, the water hangs in the air and rains out of its lower side.
  const held = e.st.blocks.some((b) => b.x0 <= f.box.x0 + 1 && b.x1 >= f.box.x1 - 1 && Math.abs((g > 0 ? b.y1 : b.y0) - low) < 0.6 && all(L, b.when)) || Math.abs(low) < 0.7 // prettier-ignore
  basin(v, e.c, f.box.x0, f.box.x1, by + low, by + levelOf(L, f, g), t, front, !held)
}
function turned({ v, by, t, tint }: Eye, f: FieldOf) {
  v.fill(f.box.x0, by + f.box.y0, f.box.x1, by + f.box.y1, tint, 0.08)
  // Dust and feathers fall upward here.
  for (let i = 0; i < 26; i++) {
    const k = (((hash(i * 3.7) + t * (0.05 + 0.06 * hash(i))) % 1) + 1) % 1
    const x = f.box.x0 + 0.6 + hash(i * 8.3) * (f.box.x1 - f.box.x0 - 1.2)
    const y = by + f.box.y0 + k * (f.box.y1 - f.box.y0)
    if (!v.onView(y, 2)) continue
    const a = Math.min(1, k * 8, (1 - k) * 8)
    if (i % 4) v.kit('glow', x, y, 0.5, 0.9, { tint: GOLD, a: 0.6 * a, add: 1 })
    else
      v.object(i % 8 ? 'plume' : 'feather', x + 0.4 * Math.sin(t + i), y, 0.9, {
        rot: Math.sin(t * 0.8 + i) * 0.8,
        a: 0.8 * a,
      })
  }
  for (const y of [f.box.y0, f.box.y1]) v.line(f.box.x0, by + y, f.box.x1, by + y, 0.12, GOLD, 0.8, 0.8)
  for (let x = f.box.x0 + 1.5; x < f.box.x1; x += 4)
    for (let y = f.box.y0 + 1; y < f.box.y1; y += 5) {
      const h = by + y + ((t * 1.6) % 5)
      if (v.onView(h, 1) && h < by + f.box.y1) v.kit('arrow', x, h, 0.6, 0.6, { tint: GOLD, a: 0.45, rot: Math.PI })
    }
}
export { circleNow }
