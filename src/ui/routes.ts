import { galleries } from '../abyss/road/galleries.ts'
import { wings, paths } from '../abyss/road/wings.ts'
import {
  exits,
  redpost,
  refuges,
  thresholds,
  westDone,
  eastDone,
  unwritten,
  cloisters,
  halls,
  vaults,
  visible,
  barred,
  giftOf,
  gifts,
  pairsWon,
  cracks,
  toBoss,
} from '../abyss/road/passages.ts'
import { bit } from '../abyss/road/survey.ts'
import type { Stage } from '../abyss/road/types.ts'
import type { Road, Atlas } from '../abyss/road/state.ts'
import { CIRCLE } from '../abyss/words.ts'

type Dot = [number, number]
const blue = '#1951bd',
  teal = '#087d78',
  gold = '#ffe29a',
  ivory = '#e1ebff',
  outline = '#071126'
function label(g: CanvasRenderingContext2D, x: number, y: number, text: string, col = ivory, max = 360, size = 24) {
  g.fillStyle = col
  g.font = '600 ' + size + 'px "Segoe UI", sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, x, y, max)
}
function backdrop(g: CanvasRenderingContext2D) {
  g.clearRect(0, 0, 1728, 624)
  g.fillStyle = '#7caae014'
  for (let x = 0; x < 1728; x += 48) g.fillRect(x, 0, 1, 624)
  for (let y = 0; y < 624; y += 48) g.fillRect(0, y, 1728, 1)
}
export function visitedArea(s: Stage, k: Atlas) {
  if (k.routes?.[s.id + '.0'] || k.routes?.[s.id + '.1']) return true
  if (s.by !== undefined) return false
  for (let i = s.first; i <= s.last; i++) if (k.survey?.[i]) return true
  return false
}
export const districtKnown = (c: number, k: Atlas) =>
  [...halls, ...wings, ...galleries].some((s) => s.c === c && visitedArea(s, k))
/** The world counts every room. A district counts just the rooms in that circle. */
export function outerProgress(k: Atlas, circle?: number) {
  const rooms = [
    ...(k.journey ? [...thresholds, ...refuges] : []),
    redpost,
    ...unwritten,
    ...cloisters,
    ...wings,
    ...halls,
    ...vaults,
    ...galleries,
  ]
  const scope = circle === undefined ? rooms : rooms.filter((s) => s.c === circle)
  return scope.length ? Math.floor((scope.filter((s) => visitedArea(s, k)).length * 1000) / scope.length) / 10 : 0
}
export function district(
  g: CanvasRenderingContext2D,
  c: number,
  k: Atlas,
  r: Road,
  here: Stage | null,
  px = 0,
  py = 0,
): Dot | null {
  backdrop(g)
  const nodes = new Map<Stage, Dot>()
  const place = (s: Stage, x: number, y: number) => {
    if (s === here || visitedArea(s, k)) nodes.set(s, [x, y])
  }
  if (c === 0) place(galleries[0]!, 864, 39)
  place(galleries[c + 1]!, 864, 110)
  if (k.journey) {
    place(thresholds[c]!, 864, 588)
    place(refuges[c]!, 530, 105)
  }
  for (let i = 0; i < 6; i++) {
    place(wings[c * 6 + i]!, 864, 188 + (k.journey ? 66 : 77) * i)
    place(halls[c * 6 + i]!, i < 3 ? 205 : 1523, 192 + 154 * (i % 3))
  }
  for (let i = 0; i < 3; i++) place(vaults[c * 3 + i]!, 530, 236 + i * 154)
  if (!c) place(redpost, 1214, 186)
  place(cloisters[c]!, 1214, 358)
  place(unwritten[c]!, 1214, 510)
  const draw = (points: Dot[], colour: string, width: number, dashed = false) => {
    g.strokeStyle = colour
    g.lineWidth = width
    g.setLineDash(dashed ? [8, 7] : [])
    g.beginPath()
    points.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)))
    g.stroke()
    g.setLineDash([])
  }
  label(g, 205, 45, k.journey ? 'WEST  ' + (westDone(k, c) ? '✓' : '◇') : 'WESTERN ROAD', gold, 334, 23)
  label(g, 1523, 45, k.journey ? 'EAST  ' + (eastDone(k, c) ? '✓' : '◇') : 'EASTERN ROAD', gold, 334, 23)
  if (k.journey && c !== 0) label(g, 864, 39, 'SHAFT', ivory, 300, 22)
  const visited = new Set(k.crossed)
  // Do not connect previously visited places across a stretch the courier skipped.
  for (const [s, [x, y]] of nodes) {
    if (s.by === undefined) {
      const below = [...nodes.keys()]
        .filter((t) => t.by === undefined && t.first > s.last)
        .sort((a, b) => a.first - b.first)[0]
      if (below) {
        let joined = true
        for (let n = s.last + 1; n < below.first; n++)
          if (!k.survey?.[n]) {
            joined = false
            break
          }
        if (joined)
          draw(
            [
              [x, y],
              [x, nodes.get(below)![1]],
            ],
            '#547fe5',
            9,
          )
      }
    }
    for (const e of exits.get(s.id) ?? []) {
      if (!visible(e, k)) continue
      const there = nodes.get(e.to.st)
      if (visited.has(e.key) && there && e.key < e.other) {
        const [tx, ty] = there
        if (e.kind === 'bridge') {
          const xx = 1140 + (s.first % 60) * 2
          draw(
            [
              [x, y],
              [xx, y],
              [xx, ty],
              [tx, ty],
            ],
            '#5ee6ec',
            4,
            true,
          )
        } else if (e.kind === 'breach') {
          const yy = (s.kind === 'vault' ? y : ty) + 30
          draw(
            [
              [x, y],
              [x, yy],
              [tx, yy],
              [tx, ty],
            ],
            gold,
            5,
          )
        } else {
          const xx = x === tx ? x : (x + tx) / 2
          draw(
            [
              [x, y],
              [xx, y],
              [xx, ty],
              [tx, ty],
            ],
            '#759ffd',
            6,
          )
        }
      } else if (!visited.has(e.key) && s.kind === 'passage' && e.kind === 'arch' && e.to.st.kind === 'passage') {
        const top = e.x < 0 ? -1 : 1
        draw(
          [
            [x, y + top * 24],
            [x, y + top * 64],
          ],
          gold,
          4,
          true,
        )
      }
    }
  }
  let dot: Dot | null = null
  for (const [s, [x, y]] of nodes) {
    const secret = s.kind === 'vault'
    const half = secret ? 133 : 158
    const done =
      k.ledger?.feats.includes(s.id) ||
      (s === halls[c * 6 + 2] && westDone(k, c)) ||
      (secret ? k.gems?.includes(vaults.indexOf(s)) : r.solved.includes(s.id))
    const seals = paths.get(s.id)?.filter((w) => k.marks?.includes(w.id)).length
    g.fillStyle = outline
    g.fillRect(x - half - 4, y - 31, 2 * half + 8, 62)
    const floors = s.by === undefined ? Math.min(5, s.last - s.first + 1) : secret ? 1 : 2
    const span = s.by === undefined ? 15 : Math.round(s.half / 4)
    const w = (2 * half) / (2 * span + 1),
      h = 32 / floors
    for (let j = 0; j < floors; j++) {
      const bits = s.by === undefined ? k.survey?.[s.last - j] : k.routes?.[s.id + '.' + j]
      for (let col = -span; col <= span; col++) {
        if (!((bits ?? 0) & bit(col))) continue
        const a = x + col * w - w / 2,
          b = y + 27 - (j + 1) * h
        g.fillStyle = secret ? gold : ivory
        g.fillRect(a, b, w + 0.5, h)
        g.fillStyle = s.id.startsWith('rest.') ? '#cb2947' : done ? teal : secret ? '#653e83' : blue
        g.fillRect(a + 1, b + 1, w - 1, h - 2)
      }
    }
    for (const e of exits.get(s.id) ?? []) {
      if (!visible(e, k) || !visited.has(e.key)) continue
      g.fillStyle = e.kind === 'bridge' ? '#5ee6ec' : gold
      g.fillRect(x + (half * e.x) / s.half - 3, y + (e.y > 8 ? -4 : 18), 6, 9)
    }
    const index = wings.indexOf(s)
    const group = index >= 0 && !k.journey ? String(1 + Math.floor((index % 6) / 2)) + '  ·  ' : ''
    label(g, x, y - 17, group + (done ? '✓ ' : '') + s.name, ivory, half * 2 - 25, 23)
    if (seals)
      for (let i = 0; i < seals; i++) {
        g.fillStyle = gold
        g.fillRect(x + half - 22 - i * 19, y + 24, 12, 7)
      }
    if (s === here)
      dot = [
        x + half * Math.max(-1, Math.min(1, px / s.half)),
        y + 27 - h * (0.5 + Math.min(floors - 1, Math.max(0, Math.round(py / (s.by === undefined ? 5 : 10))))),
      ]
  }
  for (const d of [0, 1]) {
    if (!k.journey && nodes.has(halls[c * 6 + d * 3 + 2]!))
      label(
        g,
        d ? 1523 : 205,
        578,
        r.beaten.includes(c)
          ? c === 8
            ? 'Sanctuary'
            : 'To ' + CIRCLE[c + 1]
          : 'Guardian gate   ' + pairsWon(c, k) + ' / 3',
        gold,
      )
  }
  if (!nodes.size && r.spine) {
    // A compass for the first descent, without recording unexplored rooms.
    draw(
      [
        [864, 119],
        [864, 484],
      ],
      '#5582b4',
      7,
      true,
    )
    draw(
      [
        [427, 272],
        [864, 272],
        [1301, 272],
      ],
      '#5582b4',
      5,
      true,
    )
    for (const x of [427, 864, 1301]) {
      g.fillStyle = outline
      g.fillRect(x - 146, 245, 292, 54)
      g.strokeStyle = x === 864 ? gold : '#5976a7'
      g.lineWidth = 2
      g.strokeRect(x - 146, 245, 292, 54)
    }
    label(g, 864, 83, c === 0 ? 'Village Bridge' : CIRCLE[c]!, ivory, 360, 29)
    label(g, 427, 272, 'Western landmark', ivory, 256)
    label(g, 864, 272, 'Main shaft', gold, 260)
    label(g, 1301, 272, 'Eastern cloister', ivory, 250)
    label(g, 864, 525, 'Guardian gate', ivory, 360, 27)
    label(g, 864, 576, 'Explored rooms will appear as you descend.', '#9dbbe7', 800, 21)
    if (c === 0) dot = [864, 124]
  } else if (!nodes.size) label(g, 864, 312, 'The outer road is still unexplored.', ivory, 700, 30)
  return dot
}

// The compressed survey uses the same discovery bits as the local floor plan.
export function panorama(
  g: CanvasRenderingContext2D,
  k: Atlas,
  r: Road,
  here: Stage | null,
  area: number,
  px: number,
  py: number,
) {
  backdrop(g)
  let point: Dot | null = null
  for (let c = 0; c < 9; c++) {
    const y = 34 + c * 69
    const known = districtKnown(c, k) || c === here?.c
    if (c === area) {
      g.fillStyle = '#36518252'
      g.fillRect(0, y - 32, 1728, 64)
    }
    label(g, 111, y, known ? CIRCLE[c]! : '·', c === area ? gold : ivory, 202, 22)
    if (!known) continue
    const pieces = [
      ...halls.slice(c * 6, c * 6 + 3),
      ...wings.slice(c * 6, c * 6 + 6),
      ...halls.slice(c * 6 + 3, c * 6 + 6),
    ]
    for (const [i, s] of pieces.entries()) {
      const x = 286 + i * 106
      const max = s.by === undefined ? 15 : Math.round(s.half / 4)
      const dx = 100 / (max * 2 + 1)
      const count = s.by === undefined ? 5 : 2
      let visited = false
      for (let h = 0; h < count; h++) {
        const bits = s.by === undefined ? k.survey?.[s.last - h] : k.routes?.[s.id + '.' + h]
        if (!bits) continue
        visited = true
        for (let col = -max; col <= max; col++)
          if (bits & bit(col)) {
            g.fillStyle = r.solved.includes(s.id) ? teal : i < 3 || i >= 9 ? '#5285e9' : '#98b8ef'
            g.fillRect(x + (col - 0.5) * dx, y + 19 - ((h + 1) * 38) / count, dx + 0.35, 38 / count - 1)
          }
      }
      if (visited)
        for (const e of exits.get(s.id) ?? []) {
          if (!visible(e, k) || k.crossed?.includes(e.key)) continue
          const n = Math.round(e.x / (s.by === undefined ? 8 : 4))
          const row =
            s.by === undefined ? k.survey?.[s.last - Math.round(e.y / 5)] : k.routes?.[s.id + '.' + Number(e.y > 8)]
          if (row && row & bit(n)) {
            g.fillStyle = barred(e, k, r) ? '#ff8868' : gold
            g.fillRect(x + n * dx - 2, y - 25, 5, 6)
          }
        }
      if (s === here)
        point = [
          x + (px / (s.by === undefined ? 8 : 4)) * dx,
          y + 16 - Math.min(34, py * (s.by === undefined ? 1.5 : 2)),
        ]
    }
    const found = k.gems?.filter((n) => Math.floor(n / 3) === c).length ?? 0
    label(g, 1587, y, found + ' / 3     ' + (r.beaten.includes(c) ? '✓' : '◇'), gold, 170, 21)
    if (c === here?.c && !point) point = [218, y]
  }
  return point
}
/** The high and low passages keep separate exploration records, even inside a side room. */
export function localPassage(
  g: CanvasRenderingContext2D,
  s: Stage,
  k: Atlas,
  r: Road,
  px: number,
  py: number,
  z: number,
  panX: number,
  panY: number,
  mark: Dot | null,
): Dot {
  backdrop(g)
  const width = [32, 44, 58, 76, 100][z]!
  const X = (x: number) => 864 + (x / 4 - panX) * width
  const Y = (y: number) => 312 - ((y / 10 + panY) * 220 * width) / 58
  const seen = (n: number, h: number) => !!((k.routes?.[s.id + '.' + h] ?? 0) & bit(n))
  const dot: Dot = [X(Math.round(px / 4) * 4), Y(py > 9 ? 10 : 0)]
  const visibleDoor = (x: number, y: number) => seen(Math.round(x / 4), y > 8 ? 1 : 0)
  for (const d of [-1, 1]) {
    const stairs = s.pieces.find((p) => Math.sign(p.x) === d && Math.abs(p.x) > 20 && p.y >= 3 && p.y <= 7)
    if (!stairs) continue
    const column = Math.round(stairs.x / 4)
    if (seen(column, 1) && seen(column, 0)) {
      g.fillStyle = ivory
      g.fillRect(X(4 * column) - 15, Y(10), 30, Y(0) - Y(10))
      g.fillStyle = blue
      g.fillRect(X(4 * column) - 12, Y(10), 24, Y(0) - Y(10))
    }
  }
  for (const h of [0, 1]) {
    const y = Y(h * 10)
    for (let i = -12; i <= 12; i++) {
      if (!seen(i, h)) continue
      const x = X(i * 4)
      const cp = k.journey
        ? s.id.startsWith('rest.') ||
          exits.get(s.id)?.some((e) => e.kind === 'save' && Math.round(e.x / 4) === i && Number(e.y > 8) === h)
        : s.pieces.some((p) => p.cp && Math.round(p.x / 4) === i && Number(p.y > 8) === h)
      g.fillStyle = cp ? '#cb2947' : blue
      g.fillRect(x - width / 2, y - 22, width, 44)
      g.fillStyle = ivory
      for (const d of [-1, 1]) {
        g.fillRect(x - width / 2, y + d * 21 - 1, width, 3)
        if (seen(i + d, h)) continue
        g.fillRect(x + (d * width) / 2 - 1, y - 22, 3, 44)
        if (Math.abs((i + d) * 4) <= s.half) {
          g.fillStyle = gold
          g.fillRect(x + d * (width / 2 + 4) - 2, y - 8, 4, 16)
          g.fillStyle = ivory
        }
      }
    }
  }
  for (const e of exits.get(s.id) ?? []) {
    if (!visible(e, k) || !visibleDoor(e.x, e.y)) continue
    const x = X(Math.round(e.x / 4) * 4),
      y = Y(e.y > 8 ? 10 : 0)
    if (x < 0 || x > 1728) continue
    const locked = barred(e, k, r)
    const title = toBoss(e, r)
      ? r.beaten.includes(s.c)
        ? 'Sanctuary'
        : 'Guardian gate'
      : e.kind === 'breach' && !k.crossed?.includes(e.key)
        ? 'Hidden arch'
        : e.to.st.name
    const dir = e.y > 8 || (Math.abs(e.x) < 30 && s.kind === 'passage') ? -1 : 1
    const colour = e.kind === 'save' ? '#ff7893' : locked ? '#ffad88' : gold
    g.fillStyle = colour
    g.fillRect(x - 4, y + dir * 44 - 20, 8, 40)
    label(g, Math.max(158, Math.min(1570, x)), y + dir * 86, (locked ? '× ' : '') + title, colour, 289)
  }
  const crack = cracks.get(s.id)
  for (const p of s.pieces) {
    if (p.y <= 0 || !seen(Math.round(p.x / 4), p.y > 8 ? 1 : 0)) continue
    const yy = Y(p.y),
      wide = Math.min(300, (p.w * width) / 4)
    if (yy > 12 && yy < 610) {
      g.fillStyle = p.cp ? '#e84269' : '#98ccf4'
      g.fillRect(X(p.x) - wide / 2, yy, wide, 4)
    }
  }
  if (crack && !k.fissures?.includes(crack.id) && k.gems?.some((n) => giftOf(n) === 0))
    label(g, X(crack.x), Y(10) - 60, '◇ Hollow stone', gold)
  for (const pin of k.ledger?.pins ?? [])
    if (pin.startsWith(s.id + '.')) {
      const [x, y] = pin.split('.').slice(-2).map(Number)
      label(g, X(x! * 4), Y(y! * 10) - 37, ['⚑', '◆', '×', '?'][k.ledger?.signs?.[pin] ?? 0]!, '#ffaff7', 48, 36)
    }
  if (mark) label(g, X(mark[0] * 4), Y(mark[1] * 10) - 37, '⚑', '#ffaff7', 48, 36)
  g.lineWidth = 2
  g.strokeStyle = gold
  g.strokeRect(864 - width / 2, 312 - 24, width, 48)
  return dot
}
export function vaultCaption(s: Stage, k: Atlas) {
  const n = vaults.indexOf(s)
  const [name, bonus] = gifts[giftOf(n)]!
  return (k.gems?.includes(n) ? '✓ ' : '') + name + '   ·   ' + bonus
}
