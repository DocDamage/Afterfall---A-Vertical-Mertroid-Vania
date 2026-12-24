/**
 * Paints the machine parts, doors, hazards, water and light of the long road on one page.
 *   node tools/road/works.mjs
 * Most parts are cut from the painted walls and props of the circles and joined to new ones. Everything else is painted
 * here with the same light from the upper left, dark ink and brushed colour. The result is public/road/works.webp.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

const W = ['limbo', 'lust', 'gluttony', 'greed', 'wrath', 'heresy', 'violence', 'fraud', 'treachery', 'nadir']
const uri = (f) => 'data:image/webp;base64,' + readFileSync(`public/${f}`).toString('base64')
const src = {}
for (const w of W) {
  src[`${w}.trim`] = uri(`art/${w}/trim.webp`)
  src[`${w}.props`] = uri(`art/${w}/props.webp`)
}
for (let i = 0; i < 5; i++) src[`common-${i}`] = uri(`abyss/common-${i}.webp`)

/** Runs inside the browser. */
async function paint(src) {
  const im = {}
  await Promise.all(
    Object.entries(src).map(async ([k, u]) => {
      const q = new Image()
      q.src = u
      await q.decode()
      im[k] = q
    }),
  )
  const W = ['limbo', 'lust', 'gluttony', 'greed', 'wrath', 'heresy', 'violence', 'fraud', 'treachery', 'nadir']
  const KEYS = [
    'viscera',
    'organic',
    'relicArt',
    'flesh',
    'angel',
    'spirits',
    'wild',
    'beasts',
    'idols',
    'relics',
    'ledges',
  ]
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) & 0xffffff) / 0xffffff
  const { PI, sin, cos, min, max, floor, hypot, abs } = Math
  const parts = []
  const add = (name, w, h, draw) => parts.push({ name, w, h, draw })
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
  /** Cell of a common sheet as an image source. */
  const cell = (key, i) => {
    const n = KEYS.indexOf(key) * 9 + i
    return [im[`common-${floor(n / 24)}`], ((n % 24) % 4) * 512, floor((n % 24) / 4) * 341]
  }
  /** Point of the contact sheet of walls (0.78125 of the page, 402 a row, upper half cut off) in pixels of its page. */
  const at = (c, x, y) => [x / 0.78125, (y - 402 * (c % 5) + 400) / 0.78125]
  const wall = (g, c, x0, y0, x1, y1, dx, dy, dw, dh, f = 'brightness(1.5) saturate(1.1)') => {
    const [a, b] = at(c, x0, y0)
    const [u, v] = at(c, x1, y1)
    g.save()
    g.filter = f
    g.drawImage(im[`${W[c]}.trim`], a, b, u - a, v - b, dx, dy, dw, dh)
    g.restore()
  }
  const poly = (g, pts) => {
    g.beginPath()
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.closePath()
  }
  /** Fills a shape as if with a loaded brush: light from the upper left, short strokes, a dark contour and a lit rim. */
  const brush = (g, path, o) => {
    const { x, y, w, h, light, base, dark, ink = '#1a1016', line = 3, grain = 1, rim = 0.5, dir = 0.5 } = o
    g.save()
    g.beginPath()
    path(g)
    g.lineJoin = g.lineCap = 'round'
    g.strokeStyle = ink
    g.lineWidth = line * 2
    g.stroke()
    const f = g.createLinearGradient(x, y, x + w * dir, y + h)
    f.addColorStop(0, light)
    f.addColorStop(0.45, base)
    f.addColorStop(1, dark)
    g.fillStyle = f
    g.fill()
    g.clip()
    const n = min(900, floor((w * h) / 60) * grain)
    for (let i = 0; i < n; i++) {
      const px = x + rnd() * w
      const py = y + rnd() * h
      const l = 3 + rnd() * 10
      const a = o.along === undefined ? rnd() * PI : o.along + (rnd() - 0.5) * 0.5
      g.globalAlpha = 0.08 + rnd() * 0.16
      g.strokeStyle = rnd() < 0.5 ? light : dark
      g.lineWidth = 1 + rnd() * 2
      g.beginPath()
      g.moveTo(px, py)
      g.lineTo(px + cos(a) * l, py + sin(a) * l)
      g.stroke()
    }
    // Shade gathers on the lower right, light on the upper left.
    g.globalAlpha = 0.5
    g.beginPath()
    path(g)
    g.lineWidth = max(5, min(w, h) * 0.16)
    g.strokeStyle = dark
    g.save()
    g.translate(2.5, 3)
    g.filter = 'blur(3px)'
    g.stroke()
    g.restore()
    g.globalAlpha = rim
    g.beginPath()
    path(g)
    g.strokeStyle = light
    g.lineWidth = 2.4
    g.translate(1.6, 1.8)
    g.stroke()
    g.restore()
  }
  const GOLD = { light: '#ffe9a6', base: '#d19a3f', dark: '#6b3d1c' }
  const IRON = { light: '#b7a9a2', base: '#6d5b58', dark: '#2a2026' }
  const WOOD = { light: '#c99a66', base: '#8a5a37', dark: '#3f2418' }
  const MARBLE = { light: '#fff6f2', base: '#eccfd0', dark: '#a9748a' }
  const round = (x, y, w, h, r) => (g) => g.roundRect(x, y, w, h, r)
  const disc = (x, y, r) => (g) => (g.moveTo(x + r, y), g.arc(x, y, r, 0, 7))
  const soft = (g, x, y, r, stops) => {
    const f = g.createRadialGradient(x, y, 0, x, y, r)
    stops.forEach(([p, c]) => f.addColorStop(p, c))
    g.fillStyle = f
    g.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  const pixels = (g, w, h, at) => {
    const d = g.createImageData(w, h)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const [r, gg, b, a] = at(x, y)
        const i = (y * w + x) * 4
        d.data[i] = r
        d.data[i + 1] = gg
        d.data[i + 2] = b
        d.data[i + 3] = a
      }
    const c = canvas(w, h)
    c.getContext('2d').putImageData(d, 0, 0)
    g.drawImage(c, 0, 0)
  }
  /** Smooth noise that repeats after `px` × `py` cells. */
  const noise = (px, py, s) => {
    let q = s
    const r = () => ((q = (q * 16807) % 2147483647) & 0xffff) / 0xffff
    const v = Array.from({ length: px * py }, r)
    const S = (t) => t * t * (3 - 2 * t)
    return (x, y) => {
      const ix = floor(x)
      const iy = floor(y)
      const [fx, fy] = [S(x - ix), S(y - iy)]
      const g = (a, b) => v[(((b % py) + py) % py) * px + (((a % px) + px) % px)]
      const top = g(ix, iy) * (1 - fx) + g(ix + 1, iy) * fx
      return top * (1 - fy) + (g(ix, iy + 1) * (1 - fx) + g(ix + 1, iy + 1) * fx) * fy
    }
  }

  /** Several sizes of that noise at once, still without a seam. */
  const clouds = (px, py, s, n = 4) => {
    const list = Array.from({ length: n }, (_, i) => noise(px << i, py << i, s + i * 37))
    return (x, y) => {
      let v = 0
      let k = 0.5
      let sum = 0
      list.forEach((f, i) => {
        v += k * f(x * (1 << i), y * (1 << i))
        sum += k
        k *= 0.55
      })
      return v / sum
    }
  }
  /** Rubs out what a test calls background, with a soft edge. */
  const rub = (g, w, h, keep) => {
    const d = g.getImageData(0, 0, w, h)
    const a = new Float32Array(w * h)
    for (let i = 0; i < w * h; i++) a[i] = max(0, min(1, keep(d.data[i * 4], d.data[i * 4 + 1], d.data[i * 4 + 2])))
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let v = 0
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) v += a[max(0, min(h - 1, y + j)) * w + max(0, min(w - 1, x + i))]
        d.data[(y * w + x) * 4 + 3] *= min(1, max(0, (v / 9 - 0.3) * 1.8))
      }
    g.putImageData(d, 0, 0)
  }
  const far = (r, g, b) => (x, y, z) => (hypot(x - r, y - g, z - b) - 24) / 16
  const leafy = (x, y, z) => ((x + y) / 2 - z - 34) / 16

  // Things that stand in every circle: the painted machine of each one.
  W.forEach((w, c) => {
    add(`local${c}`, 288, 288, (g) => g.drawImage(im[`${w}.props`], 0, 0, 512, 512, 0, 0, 288, 288))
  })
  // Wheels, cut out of the walls with their hubs.
  const wheel = (c, x, y, r, spokes, inner) => (g, w) => {
    const R = w / 2
    const through = (path, rule = 'nonzero') => {
      g.save()
      g.beginPath()
      path()
      g.clip(rule)
      wall(g, c, x - r, y - r, x + r, y + r, 0, 0, w, w, 'brightness(1.75) saturate(1.2) contrast(1.05)')
      g.restore()
    }
    through(() => (g.arc(R, R, R - 1, 0, 7), g.moveTo(R + R * inner, R), g.arc(R, R, R * inner, 0, 7)), 'evenodd')
    through(() => g.arc(R, R, R * 0.32, 0, 7))
    for (let i = 0; i < spokes; i++)
      through(() => {
        const a = (i * 2 * PI) / spokes + PI / 2
        const d = R * 0.11
        poly(g, [[R - sin(a) * d, R + cos(a) * d], [R + cos(a) * R - sin(a) * d, R + sin(a) * R + cos(a) * d], [R + cos(a) * R + sin(a) * d, R + sin(a) * R - cos(a) * d], [R + sin(a) * d, R - cos(a) * d]]) // prettier-ignore
      })
  }
  add('wheel', 176, 176, wheel(4, 616, 1717, 73, 8, 0.72))
  add('valve', 144, 144, wheel(9, 265, 1781, 47, 8, 0.7))
  // Oval mirror of the glass ledge.
  add('mirror', 132, 190, (g, w, h) => {
    const [q, x, y] = cell('relics', 7)
    g.save()
    g.beginPath()
    g.ellipse(w / 2, h / 2, w / 2 - 2, h / 2 - 2, 0, 0, 7)
    g.clip()
    g.filter = 'brightness(1.1)'
    g.drawImage(q, x + 194, y + 84, 124, 170, 0, 0, w, h)
    g.restore()
  })
  // Chains, ropes and what hangs on them.
  add('chain', 32, 160, (g) => g.drawImage(im['greed.props'], 512 + 232, 6, 48, 150, 2, 0, 28, 160))
  add('pendant', 120, 250, (g) => g.drawImage(im['greed.props'], 512 + 176, 150, 160, 340, 0, 0, 120, 250))
  add('tassel', 64, 200, (g) => g.drawImage(im['lust.props'], 512 + 100, 340, 110, 172, 0, 0, 64, 200))
  add('sack', 128, 128, (g) => {
    g.save()
    poly(g, [[14, 40], [40, 16], [70, 14], [88, 34], [112, 70], [118, 116], [60, 126], [8, 118], [4, 76]]) // prettier-ignore
    g.clip()
    g.filter = 'brightness(1.1)'
    g.drawImage(im['greed.props'], 118, 352, 150, 142, 0, 0, 128, 122)
    g.restore()
  })

  // Doors: a painted panel of the circle for upright and for lying ones.
  const V = [96, 304]
  const H = [304, 116]
  const turn = (g, w, h, draw) => {
    g.save()
    g.translate(0, h)
    g.rotate(-PI / 2)
    draw(g, h, w)
    g.restore()
  }
  /** Mirror of the walls of Fraud. Its torn places show a pale sky again. */
  const glass = (g, w, h, draw) => {
    const f = g.createLinearGradient(0, 0, w, h)
    f.addColorStop(0, '#f2fcff')
    f.addColorStop(0.5, '#8fc4d6')
    f.addColorStop(1, '#4d8299')
    g.fillStyle = f
    g.fillRect(0, 0, w, h)
    const c = canvas(w, h)
    const q = c.getContext('2d')
    draw(q)
    rub(q, w, h, (x, y, z) => (x + y + z - 250) / 60)
    g.drawImage(c, 0, 0)
  }
  /** Bronze grille with green rust and small flowers where the bars cross. */
  const bronze = (g, w, h) => {
    const rust = { light: '#c4e0c4', base: '#5f9183', dark: '#1f4247' }
    const f = g.createLinearGradient(0, 0, w, h)
    f.addColorStop(0, '#123038')
    f.addColorStop(1, '#07151d')
    g.fillStyle = f
    g.fillRect(0, 0, w, h)
    for (let x = 16; x < w; x += w > h ? 38 : 32) brush(g, (q) => q.rect(x - 5, -10, 10, h + 20), { x: x - 5, y: 0, w: 10, h, ...rust, along: PI / 2, line: 2.6, dir: 1, rim: 0.8 }) // prettier-ignore
    for (let y = w > h ? h / 2 : 38; y < h; y += 76) {
      brush(g, (q) => q.rect(-10, y - 6, w + 20, 12), {
        x: 0,
        y: y - 6,
        w,
        h: 12,
        ...GOLD,
        along: 0,
        line: 2.6,
        dir: 0,
      })
      for (let x = 16; x < w; x += w > h ? 38 : 32) {
        for (let k = 0; k < 5; k++) brush(g, disc(x + cos(k * 1.257) * 6, y + sin(k * 1.257) * 6, 5), { x: x - 12, y: y - 12, w: 24, h: 24, ...GOLD, line: 1.4, grain: 0, rim: 0.3 }) // prettier-ignore
        brush(g, disc(x, y, 4), {
          x: x - 4,
          y: y - 4,
          w: 8,
          h: 8,
          light: '#fff',
          base: '#8fd8d0',
          dark: '#23636c',
          line: 1.2,
          grain: 0,
        })
      }
    }
  }
  const doors = [
    [bronze, bronze],
    [(g, w, h) => wall(g, 1, 194, 490, 290, 755, 0, 0, w, h), (g, w, h) => wall(g, 1, 812, 408, 985, 470, 0, 0, w, h)],
    [
      (g, w, h) => {
        const [q, x, y] = cell('organic', 2)
        g.save()
        g.translate(w, 0)
        g.rotate(PI / 2)
        g.drawImage(q, x + 60, y + 104, 392, 112, 0, 0, h, w)
        g.restore()
      },
      (g, w, h) => {
        const [q, x, y] = cell('organic', 2)
        g.drawImage(q, x + 60, y + 104, 392, 112, 0, 0, w, h)
      },
    ],
    [
      (g, w, h) => {
        for (const k of [0, 1, 2]) wall(g, 3, 826, 1218, 950, 1372, 0, (k * h) / 3, w, h / 3)
      },
      (g, w, h) => {
        for (const k of [0, 1, 2]) wall(g, 3, 812, 1218, 966, 1372, (k * w) / 3, 0, w / 3, h)
      },
    ],
    [
      (g, w, h) => wall(g, 4, 1376, 1624, 1482, 1892, 0, 0, w, h),
      (g, w, h) => turn(g, w, h, (q, a, b) => wall(q, 4, 1376, 1624, 1482, 1892, 0, 0, a, b)),
    ],
    [(g, w, h) => wall(g, 5, 985, 92, 1076, 392, 0, 0, w, h), (g, w, h) => wall(g, 5, 640, 122, 790, 210, 0, 0, w, h)],
    [
      (g, w, h) => {
        const [q, x, y] = cell('organic', 1)
        g.save()
        g.translate(w, 0)
        g.rotate(PI / 2)
        g.filter = 'brightness(0.95)'
        g.drawImage(q, x + 70, y + 126, 372, 92, 0, 0, h, w)
        g.restore()
      },
      (g, w, h) => {
        const [q, x, y] = cell('organic', 1)
        g.drawImage(q, x + 70, y + 126, 372, 92, 0, 0, w, h)
      },
    ],
    [
      (g, w, h) => glass(g, w, h, (q) => wall(q, 7, 502, 888, 610, 1172, 0, 0, w, h)),
      (g, w, h) => glass(g, w, h, (q) => turn(q, w, h, (r, a, b) => wall(r, 7, 502, 888, 610, 1172, 0, 0, a, b))),
    ],
    [
      (g, w, h) => {
        const [q, x, y] = cell('ledges', 8)
        g.fillStyle = '#28567a'
        g.fillRect(0, 0, w, h)
        g.save()
        g.translate(w, 0)
        g.rotate(PI / 2)
        g.drawImage(q, x + 70, y + 112, 372, 116, 0, 0, h, w)
        g.restore()
      },
      (g, w, h) => {
        const [q, x, y] = cell('ledges', 8)
        g.fillStyle = '#28567a'
        g.fillRect(0, 0, w, h)
        g.drawImage(q, x + 70, y + 112, 372, 116, 0, 0, w, h)
      },
    ],
    [
      (g, w, h) => {
        for (const k of [0, 1]) wall(g, 9, 546, 1712, 610, 1846, 0, (k * h) / 2, w, h / 2, 'brightness(1.3)')
      },
      (g, w, h) => {
        for (const k of [0, 1, 2]) wall(g, 9, 540, 1716, 624, 1846, (k * w) / 3, 0, w / 3, h, 'brightness(1.3)')
      },
    ],
  ]
  doors.forEach(([v, h], c) => {
    const as = (draw) => (g, w, k) => {
      g.fillStyle = '#1c0a12'
      g.fillRect(0, 0, w, k)
      draw(g, w, k)
      // Deep edges make it a thing of its own in front of the rock.
      const f = g.createLinearGradient(0, 0, w > k ? 0 : w, w > k ? k : 0)
      f.addColorStop(0, '#0009')
      f.addColorStop(0.22, '#0000')
      f.addColorStop(0.78, '#0000')
      f.addColorStop(1, '#000a')
      g.fillStyle = f
      g.fillRect(0, 0, w, k)
    }
    add(`doorV${c}`, ...V, as(v))
    add(`doorH${c}`, ...H, as(h))
  })
  // Medallions in the middle of doors.
  const boss = (c, x, y, r, f) => (g, w) => {
    g.save()
    g.beginPath()
    g.arc(w / 2, w / 2, w / 2 - 12, 0, 7)
    g.clip()
    wall(g, c, x - r, y - r, x + r, y + r, 0, 0, w, w, f ?? 'brightness(1.8) saturate(1.15)')
    g.restore()
    for (const [r0, l] of [
      [w / 2 - 9, 9],
      [w / 2 - 15, 2],
    ]) {
      // prettier-ignore
      g.beginPath()
      g.arc(w / 2, w / 2, r0, 0, 7)
      g.lineWidth = l + 4
      g.strokeStyle = '#1b0f12'
      g.stroke()
      const q = g.createLinearGradient(0, 0, w, w)
      q.addColorStop(0, GOLD.light)
      q.addColorStop(0.5, GOLD.base)
      q.addColorStop(1, GOLD.dark)
      g.lineWidth = l
      g.strokeStyle = q
      g.stroke()
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4 + PI / 8
      brush(g, disc(w / 2 + cos(a) * (w / 2 - 9), w / 2 + sin(a) * (w / 2 - 9), 4), {
        x: 0,
        y: 0,
        w,
        h: w,
        ...GOLD,
        line: 1,
        grain: 0,
        rim: 0,
      })
    }
  }
  const seals = [
    [0, 0, 0], [1, 740, 730, 34], [2, 345, 1130, 52], [3, 887, 1296, 52], [4, 612, 1717, 66],
    [5, 678, 164, 34], [6, 180, 648, 44], [7, 80, 950, 32], [8, 1290, 1392, 34], [9, 265, 1781, 46],
  ] // prettier-ignore
  seals.forEach(([c, x, y, r]) =>
    add(`boss${c}`, 128, 128, (g, w) => {
      if (c && c !== 2) return boss(c, x, y, r)(g, w)
      // Rosette of the first pillar of Limbo and lotus of the porcelain of Gluttony.
      g.save()
      g.beginPath()
      g.arc(w / 2, w / 2, w / 2 - 12, 0, 7)
      g.clip()
      c
        ? g.drawImage(im['gluttony.props'], 262, 236, 104, 104, 0, 0, w, w)
        : g.drawImage(im['limbo.props'], 196, 286, 136, 136, 0, 0, w, w)
      g.restore()
      boss(c, -900, -900, 1)(g, w)
    }),
  )
  // Frames, rails and brackets.
  add('beam', 512, 30, (g, w, h) => {
    brush(g, (q) => q.rect(-20, 3, w + 40, h - 6), { x: 0, y: 0, w, h, light: '#fff', base: '#b9b1ab', dark: '#574c50', line: 3, along: 0, dir: 0, rim: 0.8 }) // prettier-ignore
    for (let x = 16; x < w; x += 32) {
      g.fillStyle = '#1b1218aa'
      g.beginPath()
      g.arc(x + 1, h / 2 + 2, 6, 0, 7)
      g.fill()
      soft(g, x, h / 2, 5.5, [[0, '#fff'], [0.55, '#cfc6bd'], [1, '#6a5b55']]) // prettier-ignore
    }
  })
  add('rail', 512, 34, (g, w, h) => {
    for (let x = 8; x < w; x += 32) brush(g, round(x, 2, 12, h - 4, 3), { x, y: 0, w: 12, h, ...WOOD, line: 2, along: PI / 2 }) // prettier-ignore
    for (const y of [8, 20]) brush(g, (q) => q.rect(-20, y, w + 40, 6), { x: 0, y, w, h: 6, ...IRON, line: 1.6, along: 0, dir: 0, rim: 0.9 }) // prettier-ignore
  })
  add('bracket', 160, 96, (g, w) => {
    brush(g, round(10, 12, w - 20, 20, 6), { x: 10, y: 12, w: w - 20, h: 20, ...WOOD, along: 0 })
    for (const x of [18, w - 34]) brush(g, round(x, 8, 16, 28, 4), { x, y: 8, w: 16, h: 28, ...GOLD, line: 2.4 })
    brush(g, (q) => (q.arc(w / 2, 56, 26, 0, 7), q.arc(w / 2, 56, 15, 0, 7, true)), { x: w / 2 - 26, y: 30, w: 52, h: 52, ...GOLD }) // prettier-ignore
    brush(g, round(w / 2 - 9, 24, 18, 22, 4), { x: w / 2 - 9, y: 24, w: 18, h: 22, ...IRON, line: 2.4 })
  })
  // A lever: stone foot, slot and brass arm with a knob.
  add('foot', 176, 96, (g, w, h) => {
    brush(g, (q) => { q.moveTo(8, h - 4); q.lineTo(26, 40); q.quadraticCurveTo(w / 2, 16, w - 26, 40); q.lineTo(w - 8, h - 4); q.closePath() }, { x: 8, y: 20, w: w - 16, h: h - 22, light: '#c9c2bd', base: '#83787a', dark: '#352b36' }) // prettier-ignore
    brush(g, round(30, h - 26, w - 60, 14, 5), { x: 30, y: h - 26, w: w - 60, h: 14, ...GOLD, along: 0, line: 2 })
    brush(g, (q) => q.ellipse(w / 2, 46, 46, 17, 0, 0, 7), { x: w / 2 - 46, y: 28, w: 92, h: 34, ...IRON, line: 2.4 })
    g.fillStyle = '#0e090d'
    g.beginPath()
    g.ellipse(w / 2, 45, 35, 8, 0, 0, 7)
    g.fill()
  })
  add('arm', 60, 210, (g, w, h) => {
    brush(g, (q) => { q.moveTo(w / 2 - 8, h - 4); q.lineTo(w / 2 - 5, 46); q.lineTo(w / 2 + 5, 46); q.lineTo(w / 2 + 8, h - 4); q.closePath() }, { x: w / 2 - 8, y: 40, w: 16, h: h - 44, ...GOLD, along: PI / 2, line: 2.6 }) // prettier-ignore
    for (const y of [62, 96, 150])
      brush(g, round(w / 2 - 11, y, 22, 9, 3), { x: w / 2 - 11, y, w: 22, h: 9, ...GOLD, line: 2, grain: 0.4 })
    brush(g, round(w / 2 - 12, 104, 24, 44, 5), { x: w / 2 - 12, y: 104, w: 24, h: 44, light: '#c8504a', base: '#8e2430', dark: '#3b0d1a', along: 0.4, line: 2 }) // prettier-ignore
    brush(g, disc(w / 2, 28, 22), {
      x: w / 2 - 22,
      y: 6,
      w: 44,
      h: 44,
      light: '#fff3c0',
      base: '#e0a544',
      dark: '#78411c',
      line: 3,
    })
    soft(g, w / 2 - 7, 20, 9, [[0, '#fffd'], [1, '#fff0']]) // prettier-ignore
  })
  // Nets, grates, hands and boards.
  add('net', 256, 72, (g, w, h) => {
    const rope = (x0, y0, x1, y1, l) => {
      for (const [c, k] of [
        ['#24150f', l + 4],
        ['#a3764a', l],
        ['#e6c48c', l * 0.35],
      ]) {
        // prettier-ignore
        g.strokeStyle = c
        g.lineWidth = k
        g.beginPath()
        g.moveTo(x0, y0)
        g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 3, x1, y1)
        g.stroke()
      }
    }
    for (let x = -32; x < w + 32; x += 32) {
      rope(x, 8, x + 32, h - 12, 4)
      rope(x + 32, 8, x, h - 12, 4)
    }
    for (const y of [8, h - 12]) rope(-8, y, w + 8, y, 7)
    for (let x = 0; x <= w; x += 32) for (const y of [8, h - 12, 34]) brush(g, disc(y === 34 ? x + 16 : x, y, 5), { x: x - 6, y: y - 6, w: 26, h: 12, light: '#f0d49c', base: '#b58652', dark: '#5a3a20', line: 1.6, grain: 0 }) // prettier-ignore
  })
  add('grate', 256, 84, (g, w, h) => {
    for (let x = 16; x < w; x += 32) {
      brush(g, round(x - 5, 6, 10, h - 26, 3), { x: x - 5, y: 6, w: 10, h: h - 26, ...GOLD, along: PI / 2, line: 2.4 })
      brush(g, (q) => { q.moveTo(x - 9, h - 24); q.lineTo(x + 9, h - 24); q.lineTo(x, h - 3); q.closePath() }, { x: x - 9, y: h - 24, w: 18, h: 21, ...GOLD, line: 2.4 }) // prettier-ignore
    }
    for (const y of [4, 38])
      brush(g, (q) => q.rect(-20, y, w + 40, 12), { x: 0, y, w, h: 12, ...GOLD, along: 0, dir: 0, line: 2.4 })
  })
  // A marble hand that holds a balcony from below. The fingers fold over its front.
  const limb = (g, pts, r0, r1, o = MARBLE) => {
    const path = (q) => {
      const L = []
      const R = []
      pts.forEach(([x, y], i) => {
        const [a, b] = pts[max(0, i - 1)]
        const [u, v] = pts[min(pts.length - 1, i + 1)]
        const d = hypot(u - a, v - b) || 1
        const r = r0 + ((r1 - r0) * i) / (pts.length - 1)
        L.push([x - ((v - b) / d) * r, y + ((u - a) / d) * r])
        R.unshift([x + ((v - b) / d) * r, y - ((u - a) / d) * r])
      })
      const smooth = (list, first) => {
        list.forEach(([x, y], i) => {
          if (!i) return first ? q.moveTo(x, y) : q.lineTo(x, y)
          const [a, b] = list[i - 1]
          q.quadraticCurveTo(a, b, (a + x) / 2, (b + y) / 2)
          if (i === list.length - 1) q.lineTo(x, y)
        })
      }
      smooth(L, true)
      const [ex, ey] = pts.at(-1)
      const [px, py] = pts.at(-2)
      const a = Math.atan2(ey - py, ex - px)
      q.arc(ex, ey, r1, a + PI / 2, a - PI / 2, true)
      smooth(R, false)
      q.closePath()
    }
    const xs = pts.map((p) => p[0])
    const ys = pts.map((p) => p[1])
    const x = min(...xs) - r0
    const y = min(...ys) - r0
    brush(g, path, {
      x,
      y,
      w: max(...xs) + r0 - x,
      h: max(...ys) + r0 - y,
      ...o,
      ink: '#4d2438',
      line: 2.6,
      grain: 0.7,
      rim: 0.7,
      dir: 1,
    })
  }
  add('hand', 420, 460, (g, w, h) => {
    // Modelled from round limbs, lit from the upper left and veined like the marble of this circle.
    const m = w / 2
    const limbs = []
    const L = (pts, r0, r1, z = 0) => {
      for (let i = 1; i < pts.length; i++) {
        const k0 = (i - 1) / (pts.length - 1)
        const k1 = i / (pts.length - 1)
        limbs.push([...pts[i - 1], ...pts[i], r0 + (r1 - r0) * k0, r0 + (r1 - r0) * k1, z])
      }
    }
    L([[m + 8, 500], [m + 4, 400], [m, 310], [m, 262]], 52, 38) // prettier-ignore
    L([[m, 250], [m - 20, 200], [m - 34, 150]], 44, 50) // prettier-ignore
    L([[m, 250], [m + 24, 200], [m + 38, 150]], 44, 48) // prettier-ignore
    L([[m - 74, 142], [m, 158], [m + 74, 142]], 38, 38, -4) // prettier-ignore
    L([[m - 34, 216], [m - 96, 182], [m - 142, 130], [m - 158, 74]], 30, 15, 10) // prettier-ignore
    for (const [x, u, t, y] of [[-66, -96, -92, 26], [-22, -34, -30, 8], [22, 32, 28, 10], [62, 92, 88, 30]]) L([[m + x, 140], [m + u, 86], [m + u * 1.06, 50], [m + t, y]], 25, 13, 6) // prettier-ignore
    const H = new Float32Array(w * h).fill(-99)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let e = 0
        let top = -99
        for (const [ax, ay, bx, by, r0, r1, z] of limbs) {
          const [dx, dy] = [bx - ax, by - ay]
          const t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
          const r = r0 + (r1 - r0) * t
          const d = hypot(x - ax - dx * t, y - ay - dy * t)
          if (d >= r) continue
          const v = z + Math.sqrt(r * r - d * d)
          e += Math.exp(v / 5)
          top = max(top, v)
        }
        if (top > -99) H[y * w + x] = 5 * Math.log(e)
      }
    const vein = clouds(5, 5, 23, 5)
    const soil = clouds(9, 9, 61, 4)
    const see = (x, y) => H[max(0, min(h - 1, y)) * w + max(0, min(w - 1, x))]
    pixels(g, w, h, (x, y) => {
      const v = see(x, y)
      if (v < -90) {
        // Ink around the outline.
        for (let j = -3; j <= 3; j++)
          for (let i = -3; i <= 3; i++)
            if (i * i + j * j < 11 && see(x + i, y + j) > -90)
              return [66, 26, 44, 235 * (y > 372 ? max(0, 1 - (y - 372) / 84) : 1)]
        return [0, 0, 0, 0]
      }
      const p = (q) => (q < -90 ? v - 14 : q)
      const nx = p(see(x - 2, y)) - p(see(x + 2, y))
      const ny = p(see(x, y - 2)) - p(see(x, y + 2))
      const l = hypot(nx, ny, 4)
      const key = max(0, (-0.52 * nx - 0.62 * ny + 0.6 * 4) / l)
      const back = max(0, (0.8 * nx + 0.4 * ny) / l)
      // Folds are darker than what lies open.
      let deep = 0
      for (const [i, j] of [[9, 0], [-9, 0], [0, 9], [0, -9], [6, 6], [-6, 6], [6, -6], [-6, -6]]) deep += max(0, min(12, p(see(x + i, y + j)) - v)) // prettier-ignore
      const a = 1 - min(0.55, deep / 60)
      const n = vein((x / w) * 5, (y / h) * 5)
      const thin = max(0, 1 - abs(n - 0.5) * 34)
      const s = 0.9 + 0.2 * soil((x / w) * 9, (y / h) * 9)
      const lit = (0.3 + 0.86 * key) * a * s
      let c = [248 * lit + 70 * back, 214 * lit + 34 * back, 216 * lit + 66 * back]
      c = c.map((q, i) => q * (1 - 0.35 * thin) + [212, 158, 72][i] * lit * 0.9 * 0.35 * thin * 1.6)
      const gone = y > 372 ? max(0, 1 - (y - 372) / 84) : 1
      return [...c.map((q) => min(255, q)), 255 * gone]
    })
    g.strokeStyle = '#8f4f66aa'
    g.lineCap = 'round'
    for (const [a, b, c, d, u, v, k] of [
      [m - 78, 132, m - 10, 168, m + 78, 128, 2.6],
      [m - 60, 170, m - 4, 196, m + 58, 168, 2.2],
      [m - 18, 238, m - 40, 206, m - 86, 184, 2.4],
    ]) {
      // prettier-ignore
      g.lineWidth = k
      g.beginPath()
      g.moveTo(a, b)
      g.quadraticCurveTo(c, d, u, v)
      g.stroke()
    }
    for (const [y, r] of [[300, 46], [342, 50]]) brush(g, round(m - r, y, 2 * r + 4, 16, 7), { x: m - r, y, w: 2 * r, h: 16, ...GOLD, along: 0, line: 2.4 }) // prettier-ignore
    for (let x = -36; x <= 40; x += 19) brush(g, disc(m + x + 2, 329, 6), { x: m + x - 4, y: 323, w: 12, h: 12, light: '#ffd0d8', base: '#d2476b', dark: '#5e1230', line: 1.6, grain: 0 }) // prettier-ignore
    brush(g, round(m - 52, 66, 40, 9, 4), { x: m - 52, y: 66, w: 40, h: 9, ...GOLD, line: 1.8 })
    g.save()
    g.beginPath()
    g.ellipse(m - 40, 322, 34, 31, 0.2, 0, 7)
    g.clip()
    wall(g, 1, 624, 492, 688, 556, m - 78, 286, 78, 72, 'brightness(1.6) saturate(1.1)')
    g.restore()
  })
  for (const k of ['risk', 'safe', 'way'])
    add(`sign-${k}`, 208, 250, (g, w, h) => {
      brush(g, round(w / 2 - 9, 60, 18, h - 62, 4), { x: w / 2 - 9, y: 60, w: 18, h: h - 62, ...WOOD, along: PI / 2 })
      brush(g, (q) => { q.moveTo(8, 22); q.lineTo(w - 14, 12); q.lineTo(w - 6, 116); q.lineTo(16, 122); q.closePath() }, { x: 6, y: 10, w: w - 12, h: 112, ...WOOD, along: 0 }) // prettier-ignore
      for (const y of [48, 86]) {
        g.strokeStyle = '#2c170f'
        g.lineWidth = 3
        g.beginPath()
        g.moveTo(12, y)
        g.lineTo(w - 10, y - 5)
        g.stroke()
      }
      for (const [x, y] of [[24, 34], [w - 26, 26], [28, 108], [w - 22, 102]]) brush(g, disc(x, y, 5), { x: x - 5, y: y - 5, w: 10, h: 10, ...GOLD, line: 1.6, grain: 0 }) // prettier-ignore
      const m = w / 2
      const mark = (path, c) => brush(g, path, { x: m - 40, y: 26, w: 80, h: 84, ...c, line: 3, grain: 0.5 })
      if (k === 'risk') {
        // Skull between two spikes.
        const bone = { light: '#fff4dc', base: '#e8c9a0', dark: '#8f5a4a' }
        for (const d of [-1, 1]) mark((q) => { q.moveTo(m + d * 66, 104); q.lineTo(m + d * 56, 34); q.lineTo(m + d * 44, 104); q.closePath() }, { light: '#ff9a82', base: '#e8473e', dark: '#7b1220' }) // prettier-ignore
        mark((q) => { q.arc(m, 58, 30, PI * 0.86, PI * 2.14); q.lineTo(m + 16, 86); q.lineTo(m + 16, 102); q.lineTo(m - 16, 102); q.lineTo(m - 16, 86); q.closePath() }, bone) // prettier-ignore
        g.fillStyle = '#2a0f16'
        for (const d of [-1, 1]) {
          g.beginPath()
          g.ellipse(m + d * 12, 62, 8, 10, d * 0.2, 0, 7)
          g.fill()
        }
        for (const d of [-8, 0, 8]) g.fillRect(m + d - 1.5, 88, 3, 13)
      } else if (k === 'safe') {
        // Lantern under a roof.
        mark((q) => { q.moveTo(m - 58, 62); q.lineTo(m, 24); q.lineTo(m + 58, 62); q.lineTo(m + 46, 66); q.lineTo(m, 38); q.lineTo(m - 46, 66); q.closePath() }, { light: '#c9fff6', base: '#4fc2b4', dark: '#17525c' }) // prettier-ignore
        mark(round(m - 15, 58, 30, 42, 6), GOLD)
        soft(g, m, 80, 24, [[0, '#fffbd0'], [0.5, '#ffd96a99'], [1, '#ffd96a00']]) // prettier-ignore
      } else
        mark((q) => { q.moveTo(m - 13, 26); q.lineTo(m + 13, 26); q.lineTo(m + 13, 66); q.lineTo(m + 38, 66); q.lineTo(m, 108); q.lineTo(m - 38, 66); q.lineTo(m - 13, 66); q.closePath() }, GOLD) // prettier-ignore
    })
  // Door of a hidden room: two leaves of old wood in a brass frame, and light between them.
  add('door', 236, 320, (g, w, h) => {
    const arch = (d) => (q) => {
      q.moveTo(d, h)
      q.lineTo(d, 116)
      q.bezierCurveTo(d, 50, w / 2 - 40, 20, w / 2, d * 0.7)
      q.bezierCurveTo(w / 2 + 40, 20, w - d, 50, w - d, 116)
      q.lineTo(w - d, h)
      q.closePath()
    }
    brush(g, arch(6), { x: 0, y: 0, w, h, ...GOLD, line: 4 })
    brush(g, arch(24), { x: 24, y: 20, w: w - 48, h: h - 20, ...WOOD, along: PI / 2, line: 3 })
    g.save()
    g.beginPath()
    arch(24)(g)
    g.clip()
    for (let x = 48; x < w - 30; x += 24) {
      g.strokeStyle = '#26140e'
      g.lineWidth = 2.6
      g.beginPath()
      g.moveTo(x, 0)
      g.lineTo(x, h)
      g.stroke()
    }
    for (const y of [130, 236])
      brush(g, (q) => q.rect(20, y, w - 40, 14), { x: 20, y, w: w - 40, h: 14, ...IRON, along: 0, line: 2.4 })
    for (const y of [137, 243]) for (let x = 40; x < w - 30; x += 26) brush(g, disc(x, y, 4.5), { x: x - 5, y: y - 5, w: 10, h: 10, ...GOLD, line: 1.4, grain: 0 }) // prettier-ignore
    const f = g.createLinearGradient(w / 2 - 26, 0, w / 2 + 26, 0)
    f.addColorStop(0, '#ffd77a00')
    f.addColorStop(0.45, '#ffd77acc')
    f.addColorStop(0.5, '#fffbe6')
    f.addColorStop(0.55, '#ffd77acc')
    f.addColorStop(1, '#ffd77a00')
    g.fillStyle = f
    g.fillRect(w / 2 - 26, 20, 52, h)
    g.restore()
    for (const d of [-1, 1]) brush(g, (q) => (q.arc(w / 2 + d * 24, 196, 14, 0, 7), q.arc(w / 2 + d * 24, 196, 8, 0, 7, true)), { x: w / 2 + d * 24 - 14, y: 182, w: 28, h: 28, ...GOLD, line: 2.4 }) // prettier-ignore
    brush(g, disc(w / 2, 62, 17), {
      x: w / 2 - 17,
      y: 45,
      w: 34,
      h: 34,
      light: '#d7fff7',
      base: '#5fd0c2',
      dark: '#1b5964',
      line: 3,
    })
  })

  // What bites, one strip for every circle. The bright edge is the same everywhere: it says danger.
  const spikes = [
    ['iron', '#d8e6df', '#6f8f8a', '#20353c'], ['rose', '#ffb9c4', '#a03a5a', '#3a0f2a'], ['tooth', '#fffbe9', '#e4d3a8', '#8a6a4a'],
    ['spear', '#fff0ae', '#d79a3c', '#6a3617'], ['harpoon', '#f0c1a4', '#8c4a3c', '#2f1418'], ['glass', '#f0d2ff', '#9a55d8', '#351a5c'],
    ['thorn', '#ff9a86', '#94202c', '#30070f'], ['shard', '#e6fbff', '#79b8c9', '#23485c'], ['ice', '#ffffff', '#a4d9f5', '#2f6a92'],
    ['spear', '#ffe9b0', '#b9803c', '#4a2818'],
  ] // prettier-ignore
  spikes.forEach(([kind, light, base, dark], c) =>
    add(`spike${c}`, 512, 116, (g, w, h) => {
      const one = (path, x, y, a, b, more = {}) => brush(g, path, { x, y, w: a, h: b, light, base, dark, ink: '#16080e', line: 3, along: PI / 2, ...more }) // prettier-ignore
      // The strip repeats, so whatever crosses its right end comes back on the left.
      const twice = (x, draw) => [x, x - w, x + w].forEach((q) => q > -80 && q < w + 80 && draw(q))
      const same = (n, draw) => {
        for (let i = 0; i < n; i++) {
          const s = seed
          twice(((i + 0.5) * w) / n, (x) => ((seed = s), draw(x, i)))
        }
      }
      if (kind === 'thorn' || kind === 'rose') {
        // Brambles: two arcs of wood that cross, with thorns that point up and out.
        const wood =
          kind === 'rose'
            ? { light: '#9ab07a', base: '#4f6a48', dark: '#1c2c22' }
            : { light: '#d9b0a0', base: '#7a4a44', dark: '#2b1218' }
        for (const [n, y, r, p] of [
          [4, 86, 9, 0],
          [4, 92, 8, 0.5],
        ])
          // prettier-ignore
          for (let i = -1; i <= n; i++) {
            const x0 = ((i + p) * w) / n
            const x1 = x0 + w / n
            const tall = 34 + ((i + n) % 2) * 12
            const pts = Array.from({ length: 9 }, (_, k) => [x0 + ((x1 - x0) * k) / 8, y - sin((k * PI) / 8) * tall])
            limb(g, pts, r, r, wood)
          }
        same(16, (x, i) => {
          const y = 62 - ((i * 7) % 5) * 7
          const lean = (i % 3) - 1
          one((q) => { q.moveTo(x - 9, y + 34); q.quadraticCurveTo(x - 2 + lean * 4, y + 6, x + lean * 9, y - 34); q.quadraticCurveTo(x + 5 + lean * 4, y + 8, x + 10, y + 32); q.closePath() }, x - 14, y - 36, 28, 72) // prettier-ignore
        })
        if (kind === 'rose')
          same(5, (x, i) => {
            const s = 34 + (i % 2) * 10
            g.save()
            g.beginPath()
            g.arc(x + 14, 86, s / 2, 0, 7)
            g.clip()
            wall(g, 1, 632, 500, 682, 550, x + 14 - s / 2, 86 - s / 2, s, s, 'brightness(1.6)')
            g.restore()
          })
        else
          same(7, (x) => {
            g.fillStyle = '#d3222c'
            g.beginPath()
            g.ellipse(x + 20, 96, 5, 9, 0, 0, 7)
            g.fill()
          })
        return
      }
      if (kind === 'tooth') {
        // Gums with two rows of teeth.
        const tooth = (x, y, a, b) => one((q) => { q.moveTo(x - a, 104); q.bezierCurveTo(x - a * 1.15, y + b * 0.5, x - a * 0.5, y + 4, x, y); q.bezierCurveTo(x + a * 0.6, y + 6, x + a * 1.15, y + b * 0.5, x + a, 104); q.closePath() }, x - a, y, a * 2, 104 - y) // prettier-ignore
        same(11, (x, i) => tooth(x + 23, 30 + ((i * 5) % 3) * 6, 15, 60))
        brush(g, (q) => { q.moveTo(-10, h); q.lineTo(-10, 74); for (let i = 0; i < 12; i++) q.quadraticCurveTo(((i + 0.5) * w) / 11, 58, ((i + 1) * w) / 11, 78); q.lineTo(w + 60, h); q.closePath() }, { x: 0, y: 60, w, h: 56, light: '#ff9a92', base: '#b8404e', dark: '#4a0f22', line: 3 }) // prettier-ignore
        same(11, (x, i) => tooth(x, 14 + ((i * 7) % 4) * 6, 17, 70))
        return
      }
      const n = kind === 'glass' || kind === 'shard' || kind === 'ice' ? 17 : 12
      if (kind === 'iron' || kind === 'spear' || kind === 'harpoon') {
        for (const y of [84, 102]) brush(g, (q) => q.rect(-10, y, w + 20, 8), { x: 0, y, w, h: 8, light: '#b9aca6', base: '#5e5054', dark: '#221a22', along: 0, dir: 0 }) // prettier-ignore
        same(n, (x, i) => {
          const y = 10 + ((i * 5) % 4) * 7
          const lean = kind === 'harpoon' ? (((i * 3) % 5) - 2) * 4 : 0
          brush(g, (q) => { q.moveTo(x - 4, h - 4); q.lineTo(x - 4 + lean, y + 34); q.lineTo(x + 4 + lean, y + 34); q.lineTo(x + 4, h - 4); q.closePath() }, { x: x - 6, y, w: 12, h: h - y, light: '#c4b4a4', base: '#6a5450', dark: '#2a1a20', along: PI / 2, line: 2.6 }) // prettier-ignore
          const u = x + lean * 1.4
          one((q) => { q.moveTo(u, y); q.quadraticCurveTo(u + 4, y + 16, u + 12, y + 30); q.lineTo(u + 4, y + 42); q.lineTo(u, y + 38); q.lineTo(u - 4, y + 42); q.lineTo(u - 12, y + 30); q.quadraticCurveTo(u - 4, y + 16, u, y) }, u - 12, y, 24, 42) // prettier-ignore
          if (kind === 'harpoon' && i % 2) one((q) => { q.moveTo(u + 4, y + 50); q.lineTo(u + 20, y + 40); q.lineTo(u + 6, y + 62); q.closePath() }, u, y + 40, 20, 24) // prettier-ignore
        })
        return
      }
      same(n, (x, i) => {
        const y = 8 + ((i * 7) % 5) * 9
        const lean = (((i * 5) % 7) - 3) * 3.4
        const r = 13 + ((i * 3) % 4) * 3
        one((q) => { q.moveTo(x - r, h - 6); q.lineTo(x - r * 0.7 + lean * 0.4, y + 34); q.lineTo(x + lean, y); q.lineTo(x + r * 0.5 + lean * 0.5, y + 26); q.lineTo(x + r, h - 6); q.closePath() }, x - r, y, 2 * r, h - y, { rim: 0.9 }) // prettier-ignore
        g.save()
        g.globalAlpha = 0.65
        g.strokeStyle = light
        g.lineWidth = 2
        g.beginPath()
        g.moveTo(x + lean, y + 4)
        g.lineTo(x + lean * 0.3 + 2, y + 40)
        g.lineTo(x + 3, h - 12)
        g.stroke()
        g.restore()
      })
    }),
  )
  // One row of teeth of a jaw.
  add('jaw', 392, 128, (g, w, h) => {
    const [q, x, y] = cell('organic', 2)
    g.drawImage(q, x + 60, y + 86, 392, 128, 0, 0, w, h)
  })
  add('ball', 128, 128, (g, w) => {
    soft(g, w / 2, w / 2, w / 2, [[0, '#ffdf8e'], [0.45, '#ff7a2ecc'], [1, '#ff3a1000']]) // prettier-ignore
    brush(g, disc(w / 2, w / 2, 34), {
      x: w / 2 - 34,
      y: w / 2 - 34,
      w: 68,
      h: 68,
      light: '#ffcf8a',
      base: '#5c3230',
      dark: '#170a0e',
      line: 3,
    })
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4
      const r = 8 + ((i * 11) % 20)
      g.strokeStyle = i % 2 ? '#ffb04a' : '#ff5a2a'
      g.lineWidth = 3
      g.beginPath()
      g.moveTo(w / 2 + cos(a) * r, w / 2 + sin(a) * r)
      g.lineTo(w / 2 + cos(a + 0.6) * (r + 10), w / 2 + sin(a + 0.6) * (r + 10))
      g.stroke()
    }
  })

  // Water, fire and light. White, so that every circle gives them its own colour.
  add('caustic', 256, 256, (g, w, h) => {
    const n = 34
    const pts = Array.from({ length: n }, () => [rnd() * w, rnd() * h])
    const warp = noise(4, 4, 91)
    const warp2 = noise(4, 4, 57)
    pixels(g, w, h, (x, y) => {
      const px = x + (warp(x / 64, y / 64) - 0.5) * 46
      const py = y + (warp2(x / 64, y / 64) - 0.5) * 46
      let a = 1e9
      let b = 1e9
      for (const [u, v] of pts) {
        let dx = abs(px - u) % w
        let dy = abs(py - v) % h
        dx = min(dx, w - dx)
        dy = min(dy, h - dy)
        const d = hypot(dx, dy)
        if (d < a) [a, b] = [d, a]
        else if (d < b) b = d
      }
      // Thick where three cells meet, almost gone along the long sides.
      const k = max(0, 1 - (b - a) / 7)
      const swell = max(0, min(1, (a - 12) / 20))
      return [255, 255, 255, 255 * (0.95 * k * k * swell + 0.12 * max(0, 1 - (b - a) / 30))]
    })
  })
  add('surface', 512, 64, (g, w, h) => {
    const a = noise(16, 2, 13)
    const b = noise(32, 4, 29)
    pixels(g, w, h, (x, y) => {
      const crest = 14 + 7 * sin((x / w) * 2 * PI * 4) + 9 * (a((x / w) * 16, 0.5) - 0.5)
      const d = y - crest
      if (d < -2) return [255, 255, 255, 0]
      const edge = max(0, 1 - abs(d - 1.5) / 3.2)
      const foam = d > 0 && d < 24 ? max(0, b((x / w) * 32, d / 7) - 0.52 - d * 0.012) * 2.6 : 0
      const body = d > 0 ? 0.34 * max(0, 1 - d / 46) : 0
      return [255, 255, 255, 255 * min(1, edge + foam + body)]
    })
  })
  add('fall', 128, 256, (g, w, h) => {
    const a = noise(22, 2, 31)
    const b = noise(11, 5, 77)
    pixels(g, w, h, (x, y) => {
      const s = a((x / w) * 22, (y / h) * 2)
      const t = b((x / w) * 11, (y / h) * 5)
      const edge = min(1, min(x, w - x) / 16)
      return [255, 255, 255, 255 * edge * max(0, min(1, 0.22 + (s - 0.45) * 1.5 + (t - 0.5) * 0.5))]
    })
  })
  add('fade', 32, 256, (g, w, h) => pixels(g, w, h, (x, y) => [255, 255, 255, 255 * (1 - y / h) ** 1.5]))
  add('side', 128, 32, (g, w, h) => pixels(g, w, h, (x) => [255, 255, 255, 255 * (1 - x / w) ** 2]))
  add('bubble', 40, 40, (g, w) => {
    g.strokeStyle = '#ffffffcc'
    g.lineWidth = 2.5
    g.beginPath()
    g.arc(w / 2, w / 2, 14, 0, 7)
    g.stroke()
    soft(g, 14, 14, 7, [[0, '#fff'], [1, '#fff0']]) // prettier-ignore
  })
  add('ray', 160, 512, (g, w, h) => {
    const a = noise(12, 1, 5)
    pixels(g, w, h, (x, y) => {
      const k = y / h
      const half = 22 + 56 * k
      const d = (x - w / 2) / half
      const e = max(0, 1 - d * d) ** 1.6
      return [255, 255, 255, 255 * e * (0.55 + 0.45 * a((d + 1) * 5, 0)) * (1 - k) ** 1.1 * min(1, k * 14)]
    })
  })
  add('mist', 256, 128, (g, w, h) => {
    const a = clouds(5, 3, 3, 5)
    pixels(g, w, h, (x, y) => {
      const e = max(0, 1 - hypot((x / w - 0.5) * 2, (y / h - 0.5) * 2)) ** 0.8
      return [255, 255, 255, 255 * e * max(0, min(1, (a((x / w) * 5, (y / h) * 3) - 0.22) * 1.5))]
    })
  })
  add('wisp', 384, 56, (g, w, h) => {
    for (const [y, l, k] of [
      [20, 2.4, 1],
      [30, 4, 0.8],
      [40, 1.8, 0.6],
    ]) {
      // prettier-ignore
      const f = g.createLinearGradient(0, 0, w, 0)
      f.addColorStop(0, '#fff0')
      f.addColorStop(0.62, `rgba(255,255,255,${0.8 * k})`)
      f.addColorStop(1, '#fff0')
      g.strokeStyle = f
      g.lineWidth = l
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(4, y + 6)
      g.bezierCurveTo(w * 0.3, y - 16, w * 0.55, y + 16, w - 34, y - 6)
      if (k === 1) g.bezierCurveTo(w - 8, y - 14, w - 8, y + 12, w - 26, y + 6)
      g.stroke()
    }
    void h
  })
  add('flames', 512, 170, (g, w, h) => {
    const a = clouds(9, 3, 71, 5)
    const b = noise(14, 1, 33)
    const ramp = [[0, 40, 4, 10], [0.25, 176, 26, 18], [0.5, 255, 104, 26], [0.75, 255, 196, 82], [1, 255, 250, 214]] // prettier-ignore
    pixels(g, w, h, (x, y) => {
      const up = 1 - y / h
      const tall = 0.42 + 0.58 * b((x / w) * 14 + 0.3 * sin(up * 7), 0)
      const n = a((x / w) * 9 + 0.35 * sin(up * 9 + (x / w) * 12 * PI) * up, (y / h) * 3 + 0.4)
      const v = max(0, min(1, (1 - up / tall) * 1.25 + (n - 0.5) * 1.5))
      let i = 0
      while (i < 3 && v > ramp[i + 1][0]) i++
      const k = (v - ramp[i][0]) / (ramp[i + 1][0] - ramp[i][0])
      return [1, 2, 3]
        .map((j) => ramp[i][j] + (ramp[i + 1][j] - ramp[i][j]) * k)
        .concat(255 * min(1, v * 3.4) * min(1, up * 2.6))
    })
  })
  add('shade', 512, 170, (g, w, h) => {
    // Smoke with fingers, for whatever is darker than the dark.
    const a = clouds(10, 3, 41, 5)
    pixels(g, w, h, (x, y) => {
      const n = a((x / w) * 10 + 0.3 * sin((x / w) * 6 * PI + y * 0.05), (y / h) * 3)
      const k = max(0, min(1, (y / h - 0.92 + n * 1.1) * 2.6))
      const l = (1 - k) * k * 4
      return [14 + 96 * l, 7 + 44 * l, 24 + 126 * l, 255 * k]
    })
  })
  // Cloth of the circles, for walls, columns and dark corners.
  const cloth = [
    [0, 1133, 176, 1196, 372], [1, 806, 406, 968, 664], [2, 1392, 814, 1524, 942], [3, 500, 1214, 612, 1424],
    [4, 294, 1640, 388, 1954], [5, 846, 4, 926, 204], [6, 480, 518, 546, 796], [7, 32, 834, 124, 1134],
    [8, 1250, 1294, 1332, 1540], [9, 706, 1640, 782, 1894],
  ] // prettier-ignore
  const cut = {
    4: [[0, 0.02], [1, 0.02], [1, 0.82], [0.88, 1], [0.6, 1], [0.12, 0.78], [0, 0.74]],
    5: [[0, 0], [1, 0], [1, 0.98], [0.5, 0.74], [0, 0.66]],
    6: [[0.04, 0], [0.96, 0], [0.96, 0.78], [0.72, 0.84], [0.5, 1], [0.28, 0.84], [0.04, 0.78]],
    7: [[0, 0], [1, 0], [1, 0.8], [0.5, 1], [0, 0.8]],
    8: [[0, 0], [1, 0], [0.96, 0.7], [0.7, 0.8], [0.58, 1], [0.42, 0.8], [0.06, 0.78]],
    9: [[0, 0], [1, 0], [0.94, 0.99], [0.5, 0.86], [0.08, 0.96]],
  } // prettier-ignore
  cloth.forEach(([c, x0, y0, x1, y1]) => {
    const s = 1.28
    add(`cloth${c}`, Math.round((x1 - x0) * s), Math.round((y1 - y0) * s), (g, w, h) => {
      if (cut[c]) {
        poly(g, cut[c].map(([x, y]) => [x * w, y * h])) // prettier-ignore
        g.clip()
      }
      if (c === 1) {
        // Only the drapery, without the window behind it.
        poly(g, [[0, 0], [w, 0], [w, 0.2 * h], [0.93 * w, 0.24 * h], [0.72 * w, 0.4 * h], [0.5 * w, 0.42 * h], [0.32 * w, 0.62 * h], [0.24 * w, 0.92 * h], [0.18 * w, h], [0, h]]) // prettier-ignore
        g.clip()
      }
      wall(g, c, x0, y0, x1, y1, 0, 0, w, h, 'none')
      const flat = { 0: [29, 61, 76], 4: [46, 43, 53] }[c]
      if (flat) rub(g, w, h, far(...flat))
      if (c === 2 || c === 3) rub(g, w, h, leafy)
      const q = canvas(w, h)
      const r = q.getContext('2d')
      r.filter = 'brightness(1.4) saturate(1.1)'
      r.drawImage(g.canvas, 0, 0)
      g.clearRect(0, 0, w, h)
      g.drawImage(q, 0, 0)
    })
  })

  // Pack: tall parts first, in rows.
  const side = 2048
  parts.sort((a, b) => b.h - a.h || b.w - a.w)
  const out = {}
  let x = 0
  let y = 0
  let tall = 0
  for (const p of parts) {
    if (x + p.w > side) {
      x = 0
      y += tall + 4
      tall = 0
    }
    out[p.name] = [x, y, p.w, p.h]
    x += p.w + 4
    tall = max(tall, p.h)
  }
  const sheet = canvas(side, y + tall)
  const g = sheet.getContext('2d')
  for (const p of parts) {
    const c = canvas(p.w, p.h)
    const q = c.getContext('2d')
    q.imageSmoothingQuality = 'high'
    seed = 7 + p.name.length * 131 + p.name.charCodeAt(0)
    p.draw(q, p.w, p.h)
    g.drawImage(c, out[p.name][0], out[p.name][1])
  }
  const blob = await new Promise((ok) => sheet.toBlob(ok, 'image/webp', 0.92))
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return { data: btoa(s), size: [side, sheet.height], parts: out }
}

const browser = await chromium.launch({ channel: 'msedge', headless: true })
const tab = await browser.newPage()
await tab.setContent('<body></body>')
const r = await tab.evaluate(paint, src)
await browser.close()
mkdirSync('public/road', { recursive: true })
writeFileSync('public/road/works.webp', Buffer.from(r.data, 'base64'))
const names = Object.keys(r.parts).sort()
writeFileSync(
  'src/view/road-parts.ts',
  `// Written by tools/road/works.mjs. Places of the painted parts on public/road/works.webp, in pixels.\n// prettier-ignore\nexport const PARTS = {\n${names.map((n) => `  '${n}': [${r.parts[n].join(', ')}],`).join('\n')}\n} as const\nexport type PartName = keyof typeof PARTS\n`,
)
console.log(r.size.join('×'), names.length, 'parts', Math.round((r.data.length * 3) / 4 / 1024), 'kB')
