import { baseOf } from '../abyss/road/engine.ts'
import {
  exits,
  isPassage,
  barred,
  pairWon,
  pairsWon,
  visible,
  westDone,
  eastDone,
  nextTask,
  cloisters,
  halls,
} from '../abyss/road/passages.ts'
import { panorama, outerProgress, district, districtKnown, localPassage, vaultCaption } from './routes.ts'
import type { App } from '../app/app.ts'
import { chapelOf, circleAt, endOf, isShaft, LAST } from '../abyss/state.ts'
import { CIRCLE } from '../abyss/words.ts'
import { stageAtRow, stageHere } from '../abyss/road/road.ts'
import { branch, column, known, locate } from '../abyss/road/survey.ts'
import { all } from '../abyss/road/engine.ts'
import { crests, paths } from '../abyss/road/wings.ts'
import type { Stage } from '../abyss/road/types.ts'
import { art, h } from './dom.ts'
import type { Screen } from './nav.ts'

type Point = [number, number]

const sizes = [
  [10, 7],
  [26, 18],
  [52, 36],
  [80, 56],
  [112, 78],
] as const
const W = 1728,
  H = 624
const ink = '#040b1a',
  wall = '#d3e6ff',
  gold = '#ffdc88'
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))

/** This is a view of the saved survey, including earlier circles. Navigation
 * never steps the game, and drawing a cursor never discovers a room. */
export function castleMap(app: App, back: () => void, tethers: () => void): Screen {
  const R = app.G.run!,
    k = app.G.af!.ab!.atlas!,
    a = R.af!.ab!,
    r = a.sin!.road!
  const here = stageHere({ R, P: R.p })
  const local = here && isPassage(here) ? here : null
  const shaft = isShaft(R.ord)
  const bridge = R.ord === 0
  const [px, py]: Point = shaft
    ? locate(here, R.p.x, R.p.y)
    : bridge
      ? [0, -1]
      : (branch(R.ord, a.door) ?? [0, clamp(a.from, 0, LAST - 1)])
  const chart = k.survey ?? {}
  const rows = Object.keys(chart)
    .map(Number)
    .sort((a, b) => a - b)
  const deepest = Math.max(py, rows.at(-1) ?? 0)
  const visited = (x: number, y: number) => (y === -1 ? Math.abs(x) <= 1 : (x === px && y === py) || known(k, x, y))
  const level = (n: number) => (n >= 0 && n < LAST ? stageAtRow(n, r) : undefined)
  const surfaceArea = (n: number) => (!shaft && n === py && here ? here : level(n))
  const marks = () =>
    (k.ledger?.pins ?? []).filter((p) => p.startsWith('shaft.')).map((p) => p.split('.').slice(-2).map(Number) as Point)
  let cx = px,
    cy = py,
    z = local || (here && here.half > 50) ? 2 : 3
  const canvas = h('canvas', { width: W, height: H, 'aria-label': 'Explored passages' })
  const player = h('span', { class: 'atlas-player' })
  const title = h('h2'),
    place = h('div', { class: 'atlas-place' }),
    detail = h('div', { class: 'atlas-detail' })
  const left = h('div'),
    right = h('div'),
    zoom = h('b')
  const panel = h('div', { class: 'atlas-grid' }, canvas, player)
  const home = here?.c ?? circleAt(Math.max(0, py))
  const localX = local ? Math.round(R.p.x / 4) : 0
  const localY = local && R.p.y - baseOf(local) > 9 ? -1 : 0
  let globalMap = false
  let routes = false,
    area = Math.min(8, home),
    panX = localX,
    panY = localY
  const mode = h('span', null, 'Routes')
  const legend = h('div', { class: 'atlas-legend' })
  const navLabel = h('span')
  function updateLegend() {
    const items = routes
      ? [
          ['#ffe06c', 'You'],
          ['#215dda', 'Explored'],
          ['#00877f', 'Cleared'],
          ['#5ee6ec', 'Skybridge'],
          ['#ffdc88', 'Secret'],
        ]
      : local
        ? [
            ['#ffe06c', 'You'],
            ['#215dda', 'Explored'],
            ['#cb2947', 'Save'],
            ['#ff835e', 'Locked'],
            ['#ffdc88', 'Exit'],
          ]
        : [
            ['#ffe06c', 'You'],
            ['#215dda', 'Explored'],
            ['#cb2947', 'Save'],
            ['#00877f', 'Lift'],
            ['#ffdc88', 'Open end'],
          ]
    legend.replaceChildren(
      ...items.map(([colour, label]) => h('span', null, h('i', { style: { background: colour } }), label)),
    )
    navLabel.textContent = routes ? ' Circle' : ' Pan'
  }
  const show = (at: Point | null) => {
    player.hidden = !at
    if (at)
      Object.assign(player.style, {
        left: (100 * at[0]) / W + '%',
        top: (100 * at[1]) / H + '%',
        width: '20px',
        height: '20px',
      })
  }
  function toggle() {
    if (!routes) area = local ? local.c : circleAt(Math.max(0, cy))
    globalMap = false
    routes = !routes
    paint()
  }
  function region(d: number) {
    for (let c = area + d; c >= 0 && c < 9; c += d)
      if (c === home || districtKnown(c, k)) {
        area = c
        break
      }
    paint()
  }
  const g = canvas.getContext('2d')
  const lifts = new Set(k.stops.filter((n) => n >= 10 && n < 19).map((n) => chapelOf(n - 10)))
  const solved = new Set(r.solved)
  const surveyed = (s: Stage) => {
    for (let n = s.first; n <= s.last; n++) if (chart[n]) return true
    return false
  }
  const stages = new Set<Stage>()
  for (const n of rows) {
    const s = level(n)
    if (s && paths.has(s.id)) stages.add(s)
  }
  const stops = [-1, ...rows.filter((n) => lifts.has(n)), ...[...stages].map((s) => s.first)].sort((a, b) => a - b)

  function caption() {
    const n = clamp(cy, 0, LAST - 1)
    const c = circleAt(n)
    const area = surfaceArea(n)
    const s = area && surveyed(area) ? area : null
    const wings = s && paths.get(s.id)
    const surface = cy < 0
    title.textContent = surface ? 'Village Bridge' : (s?.name ?? CIRCLE[c]!)
    if (!shaft && cy === py && cx === px && !bridge)
      title.textContent =
        here?.name ?? (R.ord === 46 ? 'Nadir' : R.ord <= 45 && R.ord % 5 === 0 ? 'Sanctuary' : CIRCLE[c]!)
    place.textContent = surface
      ? 'The surface'
      : 'Circle ' + (c + 1) + '   /   ' + CIRCLE[c] + '   /   ' + (n * 5).toLocaleString() + ' m'
    let total = 0,
      count = 0
    if (s && wings) {
      const bell = wings[0]!.id < 2
      for (let i = 0; i < (bell ? 2 : 3); i++) {
        for (let col = -column(s.half - 0.5); col <= column(s.half - 0.5); col++) {
          if (bell && i === 1 && Math.abs(col) < 5) continue
          total++
          if (visited(col, s.last - i * 2)) count++
        }
      }
    }
    detail.textContent = surface
      ? ''
      : total && wings
        ? Math.floor((count * 100) / total) +
          '% explored    ·    ' +
          wings.filter((w) => k.marks?.includes(w.id)).length +
          ' / ' +
          wings.length +
          ' crests'
        : outerProgress(k, c) + '% of outer rooms found'
    zoom.textContent = ['×¼', '×½', '×1', '×1½', '×2'][z]!
    if (r.spine) {
      left.textContent = surface
        ? 'Follow the well down to Limbo.'
        : r.beaten.includes(c)
          ? 'Guardian defeated'
          : nextTask(k, c)
      right.textContent = surface ? 'Red arches lead to save rooms.' : 'Last save · ' + r.saveRoom
      return
    }
    const sides = [left, right]
    if (wings) {
      for (const [i, w] of wings.entries()) {
        const [name, bonus] = crests[w.reward]!
        const got = k.marks?.includes(w.id)
        sides[i]!.replaceChildren(
          h('b', null, i === 0 ? 'West' : 'East'),
          h('span', null, (got ? '✓ ' : '') + name),
          h('span', { class: 'quiet' }, bonus),
        )
      }
    } else {
      left.textContent = surface
        ? 'Descend through the well to reach Limbo.'
        : (s?.goal ?? 'Follow the shaft to the next seal.')
      right.textContent = marks().length ? marks().length + ' pins in the shaft' : ''
    }
  }
  function paint() {
    mode.textContent = routes ? 'Local' : 'Routes'
    updateLegend()
    panel.parentElement?.classList.toggle('regional', routes)
    if (routes && globalMap) {
      title.textContent = 'The Nine Circles'
      place.textContent = 'Outer roads   ·   ' + outerProgress(k) + '% discovered'
      detail.textContent = 'West   /   Courts   /   East     ·     Relics'
      left.textContent = 'Gold marks a way onward. Red marks a locked door.'
      right.textContent = 'Zoom in to examine ' + CIRCLE[area]
      zoom.textContent = 'World'
      if (g) show(panorama(g, k, r, here, area, R.p.x, here ? R.p.y - baseOf(here) : 0))
      return
    }
    if (routes) {
      title.textContent = CIRCLE[area]!
      place.textContent = 'Outer roads  /  Circle ' + (area + 1) + '   ·   ' + outerProgress(k, area) + '% discovered'
      detail.textContent =
        pairsWon(area, k) +
        ' / 3 court pairs     ·     ' +
        (k.gems ?? []).filter((n) => Math.floor(n / 3) === area).length +
        ' / 3 relics'
      left.textContent = r.beaten.includes(area)
        ? 'Guardian defeated  ·  The road continues below'
        : 'One crest per pair unlocks the outer guardian gate'
      right.textContent = [0, 1, 2]
        .map((i) => (pairWon(area, i, k) ? '✓ ' : '◇ ') + 'Pair ' + (i + 1))
        .join('     ·     ')
      if (r.spine) {
        detail.textContent =
          outerProgress(k, area) +
          '% discovered  ·  ' +
          (r.beaten.includes(area) ? 'Guardian defeated' : 'Guardian gate')
        place.textContent = 'Circle ' + (area + 1) + '  /  The shaft'
        left.textContent = (westDone(k, area) ? '✓  ' : '◇  ') + 'West · ' + halls[area * 6 + 2]!.name
        right.textContent = (eastDone(k, area) ? '✓  ' : '◇  ') + 'East · ' + cloisters[area]!.name
      }
      zoom.textContent = '◂  ' + (area + 1) + '  ▸'
      if (g) show(district(g, area, k, r, here, R.p.x, here ? R.p.y - baseOf(here) : 0))
      return
    }
    if (local) {
      title.textContent = local.name
      place.textContent = CIRCLE[local.c] + (local.kind === 'vault' ? '   /   Secret chamber' : '   /   Outer road')
      const ports = exits.get(local.id) ?? []
      detail.textContent = 'Crossings used   ·   ' + ports.filter((e) => k.crossed?.includes(e.key)).length
      left.textContent =
        local.kind === 'vault' ? vaultCaption(local, k) : 'Climb at either end to follow the upper road'
      right.textContent =
        local.kind === 'vault' ? 'Both arches open after the relic is taken' : 'Lower arches lead into the courts'
      if (r.spine && local.kind !== 'vault') {
        left.textContent = local.id.startsWith('rest.') ? 'Saved · Return through the red arch' : nextTask(k, local.c)
        right.textContent = 'Last save · ' + r.saveRoom
      }
      zoom.textContent = ['×½', '×¾', '×1', '×1¼', '×1¾'][z]!
      if (g) show(localPassage(g, local, k, r, R.p.x, R.p.y - baseOf(local), z, panX, panY, null))
      return
    }
    player.hidden = false
    caption()
    if (!g) return
    const [w, h] = sizes[z]!
    const xAt = (x: number) => W / 2 + (x - cx) * w
    const yAt = (y: number) => H / 2 + (y - cy) * h
    const x0 = xAt(px),
      y0 = yAt(py)
    Object.assign(player.style, {
      left: (100 * x0) / W + '%',
      top: (100 * y0) / H + '%',
      width: Math.min(22, w * 0.62) + 'px',
      height: Math.min(22, w * 0.62) + 'px',
    })
    const box = (x: number, y: number, width: number, height: number, colour: string) => {
      g.fillStyle = colour
      g.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height))
    }
    const glyph = (text: string, x: number, y: number, colour: string, size: number) => {
      g.font = 'bold ' + size + 'px "Segoe UI Symbol", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.lineWidth = 4
      g.strokeStyle = ink
      g.strokeText(text, x, y)
      g.fillStyle = colour
      g.fillText(text, x, y)
    }
    g.clearRect(0, 0, W, H)
    const from = Math.max(-1, cy - Math.ceil(H / h / 2)),
      to = Math.min(LAST - 1, cy + Math.ceil(H / h / 2))
    const thickness = z === 0 ? 1 : z === 1 ? 2 : 3
    const grid = Math.max(1, Math.floor(60 / w))
    for (let x = W / 2 - w / 2; x < W; x += w * grid) box(x, 0, 1, H, '#739bcc22')
    for (let x = W / 2 - w / 2 - w * grid; x >= 0; x -= w * grid) box(x, 0, 1, H, '#739bcc22')
    for (let y = H / 2 - h / 2; y < H; y += h * grid) box(0, y, W, 1, '#739bcc22')
    for (let y = H / 2 - h / 2 - h * grid; y >= 0; y -= h * grid) box(0, y, W, 1, '#739bcc22')
    for (let y = from; y <= to; y++) {
      if (y >= 0 && !chart[y] && y !== py) continue
      const s = level(y)
      const wings = s && paths.get(s.id)
      const floor = s ? s.last - y : 0
      const entry = wings?.[0]?.id === 0
      const success = s && solved.has(s.id)
      const gallery = s?.id.endsWith('.gallery')
      const checkpoints = s?.pieces.filter((p) => p.cp).map((p) => locate(s, p.x, p.y - s.last * 5)) ?? []
      const live = r.live?.id === s?.id ? r.live : undefined
      const doors =
        s && live
          ? s.blocks
              .filter((b) => b.look === 'door' && all(live, b.when))
              .map((b) => locate(s, (b.x0 + b.x1) / 2, b.y0 + 1 - s.last * 5))
          : []
      const arena = y >= 0 && y === endOf(circleAt(y)) - 1
      const chapel = y >= 0 && y === chapelOf(circleAt(y))
      const icons = s?.switches.map((q) => ({ p: locate(s, q.x, q.y - s.last * 5), q })) ?? []
      for (let x = -15; x <= 15; x++) {
        if (!visited(x, y)) continue
        const X = xAt(x),
          Y = yAt(y),
          l = X - w / 2,
          t = Y - h / 2
        if (l > W || l + w < 0) continue
        const wing = wings?.[Number(x >= 0)]
        const express =
          wing && (entry ? x === -11 : Math.abs(x) === column(s!.half - 6) && k.shortcuts?.includes(wing.id))
        const travel =
          (x === 0 && (lifts.has(y) || !!(wings && success && floor === (entry ? 0 : 4)))) ||
          !!express ||
          (!!wings && !entry && !!success && Math.abs(x) === 1 && floor % 2 === 1)
        const save =
          (arena && x === 2) ||
          (r.spine
            ? s &&
              exits.get(s.id)?.some((e) => {
                const [u, v] = locate(s, e.x, e.y + 1 - s.last * 5)
                return e.kind === 'save' && u === x && v === y
              })
            : checkpoints.some(([u, v]) => u === x && v === y))
        const icon = icons.find(({ p }) => p[0] === x && p[1] === y)
        const crest =
          wing && !k.marks?.includes(wing.id) && Math.abs(x) === column(wing.altar) && floor === (entry ? 2 : 0)
        const colour = travel ? '#00877f' : save ? '#cb2947' : '#184cbd'
        box(l, t, w, h, colour)
        if (z > 0) {
          box(l, t, w, 4, travel ? '#38d6be' : save ? '#ff7081' : '#4c8bff')
          box(l, t + h - 4, w, 4, '#030c4066')
          box(l, t, 1, h, '#05102c66')
        }
        for (const [dx, dy] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ] as const) {
          const u = x + dx,
            v = y + dy
          const nx = visited(u, v)
          const side = dx !== 0
          const rail = side ? l + (dx > 0 ? w - thickness : 0) : t + (dy > 0 ? h - thickness : 0)
          // Only shafts and stairs connect stacked floors. A painted wall with a gap
          // is an exit the courier hasn't yet crossed.
          let joins = nx && (s || side || x === 0)
          let exit = false
          if (side) {
            if (wings && floor % 2 === 1) joins = false
            if (wings && !entry && floor > 4) joins = false
            if (wings && s && floor % 2 === 0 && floor <= 4 && (entry ? floor <= 2 : true))
              exit = Math.abs(u) <= column(s.half - 0.5) && (!entry || floor === 0 || Math.abs(u) >= 5)
            else if (gallery && (floor === 4 || floor === 0)) exit = Math.abs(u) <= column(s!.half - 1)
            else if (!s && chapel && x <= 0) exit = u >= -3 && u <= 0
            else if (!s && arena && x >= 0) exit = u >= 0 && u <= (y === LAST - 1 ? 3 : 2)
          } else {
            if (y === -1) exit = x === 0 && dy === 1
            else if (!s) exit = x === 0 && v < LAST
            else if (wing) {
              const step = dy > 0 ? floor : floor + 1
              const stairs =
                step >= 1 &&
                (entry
                  ? Math.abs(x) === 11 && step <= 2
                  : step <= 4 &&
                    (Math.abs(x) === column(step > 2 ? wing.drop : wing.turn) ||
                      express ||
                      (Math.abs(x) === 1 && success)))
              const central = x === 0 && (step > (entry ? 0 : 4) || step === 0)
              if (!stairs && !central) joins = false
              exit = !!(stairs || central)
            } else exit = x === 0 && (v > s.last || v < s.first)
          }
          if (s && x === 0 && y === s.last && dy === 1 && !success) {
            box(X - w * 0.28, rail, w * 0.56, thickness + 1, '#ff8364')
            continue
          }
          if (joins) continue
          if (side) box(rail, t, thickness, h, wall)
          else box(l, rail, w, thickness, wall)
          if (exit && !nx) {
            if (side) box(rail, Y - h * 0.23, thickness, h * 0.46, ink)
            else box(X - w * 0.22, rail, w * 0.44, thickness, ink)
            if (z > 0) {
              if (side) box(rail + dx * 5, Y - h * 0.13, thickness, h * 0.26, gold)
              else box(X - w * 0.12, rail + dy * 5, w * 0.24, thickness, gold)
            }
          }
        }
        if (z > 0) {
          const arch =
            s &&
            exits.get(s.id)?.find((e) => {
              const [u, v] = locate(s, e.x, e.y + 1 - s.last * 5)
              return visible(e, k) && u === x && v === y
            })
          const mark = arch
            ? barred(arch, k, r)
              ? '×'
              : '⇄'
            : doors.some(([u, v]) => u === x && v === y)
              ? '×'
              : travel
                ? '↕'
                : crest
                  ? '♦'
                  : icon?.q.look === 'bell'
                    ? '♢'
                    : icon
                      ? '⚙'
                      : save
                        ? '✦'
                        : ''
          if (mark) glyph(mark, X, Y, arch ? '#7affec' : travel || save ? '#fff' : gold, Math.min(32, h * 0.68))
        }
      }
    }
    for (const marked of marks())
      glyph(
        ['⚑', '◆', '×', '?'][k.ledger?.signs?.['shaft.' + marked.join('.')] ?? 0]!,
        xAt(marked[0]),
        yAt(marked[1]) - h * 0.32,
        '#ffaff7',
        30,
      )
    if (cx !== px || cy !== py) {
      g.lineWidth = 2
      g.strokeStyle = gold
      g.strokeRect(W / 2 - w / 2 - 4, H / 2 - h / 2 - 4, w + 8, h + 8)
    }
  }
  function move(x: number, y: number) {
    if (local) {
      const span = Math.round(local.half / 4)
      panX = clamp(x - px, -span, span)
      panY = clamp(y - py, -1, 0)
    }
    cx = clamp(x, -15, 15)
    cy = clamp(y, -1, deepest)
    paint()
  }
  function scale(d: number) {
    if (routes) {
      if (d < 0) globalMap = true
      else if (globalMap) globalMap = false
      else if (area === home) {
        routes = false
        z = 0
      }
      paint()
      return
    }
    if (z === 0 && d < 0) {
      toggle()
      return
    }
    z = clamp(z + d, 0, sizes.length - 1)
    paint()
  }
  let symbol = 0
  function flag() {
    if (routes) {
      toggle()
      return
    }
    const id = local ? [local.id, panX, -panY].join('.') : ['shaft', cx, cy].join('.')
    void app.act({ type: 'af', do: 'abyss', act: 'pin', id, n: symbol }).then(() => paint())
    paint()
  }
  function jump(d: number) {
    if (routes) {
      region(d)
      return
    }
    if (local) {
      panX = d * 8
      paint()
      return
    }
    const target = d < 0 ? stops.findLast((n) => n < cy) : stops.find((n) => n > cy)
    move(0, target ?? (d < 0 ? -1 : deepest))
  }
  let drag: Point | null = null
  const point = (e: PointerEvent): Point => {
    const rect = canvas.getBoundingClientRect(),
      [w, h] = sizes[z]!
    return [(((e.clientX - rect.left) / rect.width) * W) / w, (((e.clientY - rect.top) / rect.height) * H) / h]
  }
  let start: Point = [0, 0]
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    drag = point(e)
    start = local ? [px + panX, py + panY] : [cx, cy]
  }
  canvas.onpointermove = (e) => {
    if (!drag) return
    const [x, y] = point(e)
    move(start[0] + Math.round(drag[0] - x), start[1] + Math.round(drag[1] - y))
  }
  canvas.onlostpointercapture = () => {
    drag = null
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    scale(-Math.sign(e.deltaY))
  }
  const actions: [string, string, string, () => void][] = [
    ['LT', 'Minus', '−', () => scale(-1)],
    ['RT', 'Equal', '+', () => scale(1)],
    [
      'A',
      'Enter',
      'Centre',
      () => {
        area = Math.min(8, home)
        move(px + localX, py + localY)
      },
    ],
    ['X', 'KeyX', 'Pin', flag],
    [
      'Y',
      'KeyT',
      r.spine ? 'Journal' : 'Tethers',
      r.spine ? () => app.nav.push(app.deep.road.book(() => app.nav.pop(), 1)) : tethers,
    ],
    ['RB', 'KeyR', 'Travel', () => app.nav.push(app.deep.road.book(() => app.nav.pop()))],
    ['B', 'Escape', 'Back', back],
  ]
  return {
    id: 'map',
    back,
    raw(code, pad) {
      if (code === 'KeyG' || code === 'Tab' || code === 'Start') {
        toggle()
        return true
      }
      if (app.settings.game.map.includes(code)) {
        back()
        return true
      }
      if (!routes && (code === 'KeyP' || code === 'RS')) {
        symbol = (symbol + 1) % 4
        zoom.textContent = 'Pin   ' + ['⚑ Flag', '◆ Reward', '× Danger', '? Return'][symbol]
        return true
      }
      if (code === 'PageUp' || code === 'PageDown' || code === 'LS' || code === 'RS') {
        jump(code === 'PageUp' || code === 'LS' ? -1 : 1)
        return true
      }
      const action = actions.find((q) => q[pad ? 0 : 1] === code)
      if (!action) return false
      action[3]()
      return true
    },
    pan(d) {
      if (routes) {
        region(d === 'right' || d === 'down' ? 1 : -1)
        return
      }
      if (local) {
        move(
          px + panX + Number(d === 'right') - Number(d === 'left'),
          py + panY + Number(d === 'down') - Number(d === 'up'),
        )
        return
      }
      move(
        cx + Number(d === 'right') - Number(d === 'left'),
        cy + (Number(d === 'down') - Number(d === 'up')) * (z === 0 ? 5 : 1),
      )
    },
    build() {
      paint()
      const pad = app.sampler.device === 'pad'
      const key = (t: string) => h('b', { class: 'atlas-key' }, t)

      return h(
        'section',
        { class: routes ? 'atlas-map regional' : 'atlas-map', 'aria-label': 'Map' },
        h(
          'header',
          null,
          art('compass', 96),
          h('div', null, place, title),
          h('div', { class: 'atlas-score' }, detail, legend),
        ),
        panel,
        h('div', { class: 'atlas-branches' }, left, right),
        h(
          'footer',
          null,
          h('span', null, key(pad ? 'D-pad' : 'Arrows'), navLabel),
          zoom,
          h('button', { onclick: toggle }, key(pad ? 'Menu' : 'G'), mode),
          actions.map(([button, code, label, act]) =>
            h(
              'button',
              { onclick: act, class: label === 'Pin' ? 'local-action' : undefined },
              key(
                pad
                  ? button
                  : code === 'Minus'
                    ? '−'
                    : code === 'Equal'
                      ? '+'
                      : code === 'Escape'
                        ? 'Esc'
                        : code.replace('Key', ''),
              ),
              label === '−' ? 'Out' : label === '+' ? 'In' : label,
            ),
          ),
        ),
      )
    },
  }
}
