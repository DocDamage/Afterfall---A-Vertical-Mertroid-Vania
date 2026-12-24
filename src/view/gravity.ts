import { fallen } from './arena.ts'
import { D } from '../afterfall/kit/rules.ts'
import type { View } from './scene.ts'
import type { S } from '../sim/kit.ts'
import { circleOrd, isShaft, rowOf, starts } from '../abyss/state.ts'
import { pose } from '../abyss/rows.ts'
import { fragile } from '../abyss/gravity.ts'
import { obstacle } from '../abyss/course.ts'
import { bossPose } from './anim.ts'
import type { Sin } from '../abyss/sin.ts'

const village = new URL('./gravity-art/village.png', import.meta.url).href
function carving(v: View, row: number, i: number, x: number, y: number, h: number, flipX = false, a = 1) {
  const tex = v.assets.get(village)
  if (!tex) return
  const k = tex.w / 1254
  const sy = [2, 371, 792][row]!,
    height = [363, 414, 447][row]!
  v.b.quad(tex, (i * 418 + 3) * k, sy * k, 412 * k, height * k, x, y + h / 2, (h * 412) / height, h, { a, flipX })
}
const gold = 0xffd37b,
  red = 0xff6558,
  cyan = 0x89fff1
const palette = [cyan, 0xe583ad, 0x9fa65a, gold, red, 0xd1b5ff, 0xcd3535, 0x6cdaae, 0xbbe4ff]
function shade(v: View, x: number, y: number, t: number, tint: number, a: number) {
  v.kit('glow', x, y, 3, 3, { tint, a: a * 0.4, add: 1 })
  v.rig('courier', { clip: 'idle', t }, x, y - 0.8, -1, 1, { gray: 0.9, tint, a }, 1.15)
}
export function accents(v: View, S: S, g: Sin) {
  const { P, R } = S,
    m = S.G.af!.ab!.memory!,
    a = R.af!.ab!,
    t = R.act
  if (g.titan) return
  if (g.impact) {
    const r = (1 - g.impact / 38) * g.radius * 2
    v.kit('ring', g.ix, g.iy, r, r * 0.38, { tint: gold, a: g.impact / 36, add: 0.5 })
  }
  if (g.slow || g.grace || g.miss) v.kit('ring', P.x, P.y, 2.7, 2.7, { tint: g.miss ? red : cyan, a: 0.65 })
  if (g.plane && !v.o.calm)
    v.kit('ring', P.x, P.y, 3 + g.plane * 0.18, 3 + g.plane * 0.18, { tint: cyan, a: g.plane / 95 })
  for (const q of R.shots) {
    const dy = q.y - v.y
    if (!q.spent && Math.abs(dy) > v.vh / 2 && dy * q.vy < 0 && Math.abs(dy) < v.vh / 2 + 9)
      v.kit('arrow', q.x, v.y + Math.sign(dy) * (v.vh / 2 - 1.7), 0.9, 0.8, {
        rot: dy > 0 ? Math.PI : 0,
        tint: red,
        a: 0.95,
      })
  }
  for (const f of R.foes)
    if (v.onView(f.y) && f.max >= 55 && f.hp > 0) {
      const left = Math.ceil((f.hp / f.max) * 3)
      for (let i = 0; i < 3; i++) {
        const broken = i >= left,
          k = broken && f.hurtT > 0 ? 1 - f.hurtT / 10 : 0
        if (!broken || k)
          v.kit('hex', f.x + (i - 1) * (0.39 + k), f.y + 1.7 - k * k * 1.5, 0.34, 0.38, {
            a: broken ? 1 - k : 0.85,
            tint: broken ? red : gold,
            rot: k * 4,
          })
      }
    }
  if (S.geo.room.role === 'sanctuary' && g.met < 9) {
    const y = S.geo.plats[0]!.y
    if (m.camps.includes(g.met)) {
      for (let j = 0; j < 3; j++) {
        const x = -12.25 + j * 2.62
        if (m.projects?.includes(g.met * 3 + j)) {
          carving(v, 1, j, x, y, 3.28, false, 0.9)
          v.kit('glow', x, y + 1.65, 3, 3, {
            tint: gold,
            a: v.o.calm ? 0.35 : 0.35 + 0.12 * Math.sin(t * 0.05 + j),
            add: 1,
          })
        }
        carving(v, 0, j, x + 0.6, y, 1.93, P.x < x)
      }
      const p = S.G.af!.p
      for (const [i, b] of D.branches.entries())
        if (p.letters.includes(b.id) && (i + (p.choices[b.id] ?? 0)) % 9 === g.met)
          v.after.npc(b.id, Math.abs(P.x - 3) < 3 ? 'talk' : 'work', 2 + (p.choices[b.id] ?? 0) * 2, y, -1)
    }
    for (let i = 0; i < m.won.length; i++) v.kit('hex', -4 + i, y + 5, 0.8, 0.9, { a: 0.8, tint: palette[i % 9]! })
  }
  if (!isShaft(R.ord) || a.s.back) return
  const c = circleOrd(R.ord)
  let best = -Infinity,
    land = 0
  for (const p of S.sups) {
    const n = rowOf(p.key)
    const staged = p.key.startsWith('rd:') || p.key.startsWith('rk:')
    if ((n === null && !staged) || !v.onView(p.y, 2)) continue
    const x = (p.x0 + p.x1) / 2,
      y = p.y
    const pred = P.x + P.vx * Math.min(0.55, Math.max(0, (P.y - 0.8 - y) / Math.max(12, -P.vy)))
    if (y < P.y - 0.9 && y > best && pred >= p.x0 - 0.35 && pred <= p.x1 + 0.35) {
      best = y
      land = Math.min(p.x1, Math.max(p.x0, pred))
    }
    if (n === null) continue
    const hunger = c === 2 && n % 3 === 0 && fragile(n)
    v.line(
      p.x0,
      y + 0.05,
      p.x1,
      y + 0.05,
      v.o.contrast ? 0.11 : 0.055,
      hunger ? red : n === a.s.gate ? gold : cyan,
      v.o.contrast ? 0.96 : 0.58,
    )
    if (hunger && n === g.last)
      v.line(p.x0, y + 0.16, p.x0 + (p.x1 - p.x0) * Math.min(1, g.wait / 145), y + 0.16, 0.11, red, 1)
    if (m.dead.includes(n) && !g.claims.includes(n)) {
      shade(v, x, y + (c === 8 ? -1 : 0.8), 0, c === 8 ? cyan : red, 0.5)
      for (let i = -1; i <= 1; i++) v.line(x + i * 0.75, y, x + i * 0.14, y - 1.2, 0.06, red, 0.86)
    }
    if (c === 0 && n % 50 === 12) shade(v, x, y + 0.8, t / 2, cyan, 0.68)
    if (c === 0 && n % 5 === 2 && n % 50 !== 12) {
      const next = pose(a.s, n + 1),
        k = v.o.calm ? 0 : (t % 240) / 240
      shade(v, x + (next.x - x) * k, y + 0.8 + (y * -1 - next.y) * k + Math.sin(k * Math.PI) * 2, t / 2, cyan, 0.44)
    }
    if (c === 1) v.kit('glow', x, y + 0.45, 4, 1, { a: 0.53, tint: 0xff89bd })
    if (c === 5 && n % 4 === 0) {
      const dx = x > 0 ? -8 : 8
      v.fill(x + dx - 2, y - 0.38, x + dx + 2, y, 0x756285, g.peek ? 0.09 : 0.87)
      v.line(x + dx - 2, y, x + dx + 2, y, 0.065, 0xc098ff, g.peek ? 0.32 : 0.9, 0.3)
    }
    if (c === 7 && n % 7 === 0 && fragile(n) && !g.claims.includes(n)) {
      v.object('shard', x, y + 0.7, 1.3)
      for (const d of [-1, 1]) v.kit('dot', x + d * 0.2, y + 0.76, 0.16, 0.16, { tint: red, a: 1 })
    }
    if (n === starts[c]! + 8 && g.rival && g.rival !== 3)
      fallen(v, x, y + 1.4, P.x < x ? -1 : 1, m.allegiance < 0 ? 3 : 0)
    if (n % 40 === 7 && m.won.includes(c * 5 + 4)) v.object('bell', x, y + 2, 2.2, { tint: gold })
    if (n % 40 === 16) {
      const count = m.won.length
      for (let i = 0; i < count; i++)
        v.kit('hex', x + (i - count / 2) * 0.56, y + 2 + 0.2 * Math.abs(i - count / 2), 0.58, 0.68, {
          tint: palette[i % 9]!,
          a: 0.58,
        })
      carving(v, 2, count >= 6 ? 2 : count >= 2 ? 1 : 0, x, y + 2.25, 3.3, false, 0.7)
    }
  }
  if (best !== -Infinity && (P.vy < -10 || g.peek)) {
    v.kit('arrow', land, best + 0.85, 0.92, 0.65, { tint: gold, a: 0.95 })
    v.line(land - 0.85, best + 0.1, land + 0.85, best + 0.1, 0.14, gold, 1)
  }
  if (g.rescue > 1720) fallen(v, P.x - 2, P.y, 1, 6, (g.rescue - 1720) / 80)
  if (g.flight) {
    const dy = v.o.calm ? 0 : ((g.wind * 0.29) % 32) - 16
    v.rig(
      'valkyrie',
      { clip: 'idle', t: t / 2 },
      P.x > 0 ? -8 : 8,
      v.y + dy,
      -1,
      1,
      { a: 0.19, gray: 1, tint: cyan },
      6.8,
    )
  }
  if (g.distance > 7 && P.vy < -14) {
    v.kit('glow', P.x, P.y, 3, 4, { tint: gold, a: 0.6, add: 1 })
    if (!v.o.calm && v.o.particles)
      for (const d of [-1, 1])
        v.line(P.x + d * 0.5, P.y, P.x + d * 0.8, P.y + Math.min(6, g.distance * 0.25), 0.08, gold, 0.8)
  }
  if (c === 4 && g.storm) v.line(g.target, v.y - 13, g.target, v.y + 13, 0.1 + (60 - g.storm) * 0.047, red, 0.65)
  if (g.thorn)
    for (let i = -2; i <= 2; i++) {
      const l = 1 - g.thorn / 106
      v.line(g.tx + i * 0.6, g.ty - 0.8, g.tx + i * 0.89, g.ty + 2 * l, 0.12, red, 0.98)
    }
}

export function passage(v: View, S: S, g: Sin) {
  const { R } = S,
    o = obstacle(g, R.ord),
    y = v.y,
    x = g.target
  const tint = palette[o.theme]!
  const sc = v.assets.scene(S.geo.room.world)
  v.fill(-25, y - 18, 25, y + 18, 0x080c19, 0.89)
  v.kit('glow', 0, y, 32, 24, { a: 0.33, tint })
  if (R.boss) {
    const b = R.boss
    v.rig(b.id, bossPose(b, R.act / 120), 0, y - 5, -1, 1, { a: 0.36, tint }, 2.3)
  }
  for (let i = 0; i < 13; i++) {
    const dy = v.o.calm ? i * 2 - 12 : o.direction * (((i * 2 + g.course * 0.18) % 26) - 13)
    for (const side of [-1, 1]) {
      const edge = side * (13 + (o.c === 0 || o.c === 6 ? Math.sin(i * 0.7) * 1.9 : 0))
      if (sc) v.shelf(sc, { x0: edge - 2, x1: edge + 2, y: y + dy, key: '', i: 0, mat: 'stone' }, o.direction, 0.6, 0)
      if (o.theme === 0 || o.theme === 6) {
        v.object('spear', edge - side * 1.9, y + dy, 2.4, { tint, rot: side * 1.05, a: 0.85 })
        v.kit('glow', edge - side * 1.8, y + dy, 2, 1, { tint, a: 0.35 })
      } else if (i % 3 === 0)
        v.object(o.theme === 3 ? 'shard' : 'lantern', edge - side * 1.5, y + dy, 1.65, { tint, a: 0.78 })
    }
  }
  const h = y + o.y
  if (o.theme === 7) shade(v, -o.x, h, R.act / 2, cyan, 0.7)
  if (o.theme === 5 && o.t > 26) v.kit('ring', -o.x, h, 5, 1.35, { tint: 0xa585ea, a: 0.47 })
  if (o.cut) {
    if (o.theme === 7) shade(v, o.x, h, R.act / 2, red, 1)
    if (o.theme === 2 || o.theme === 6)
      for (let i = 0; i < 10; i++) {
        const angle = (i * Math.PI) / 5
        v.object('spear', o.x + Math.cos(angle) * 2, h + Math.sin(angle) * 2, 1.7, {
          rot: angle + Math.PI / 2,
          tint: red,
        })
      }
    v.kit('glow', o.x, h, 6, 6, { tint: red, a: 0.85, add: 1 })
    v.kit('hex', o.x, h, 2.25, 2.6, { tint: red, a: 1 })
    v.line(o.x - 0.7, h - 0.7, o.x + 0.7, h + 0.7, 0.19, 0xffefdf, 1)
  } else {
    for (const d of [-1, 1]) {
      const edge = o.x + d * 2.5
      if (sc)
        v.shelf(
          sc,
          { x0: Math.min(edge, d * 14), x1: Math.max(edge, d * 14), key: '', i: 0, mat: 'crumble', y: h },
          o.direction,
          1,
          0,
        )
      v.line(edge, h, d * 14, h, 0.12, red, 0.88)
      if (o.t > 76 && !v.o.calm && v.o.particles)
        for (let i = 0; i < 5; i++)
          v.object('shard', edge + d * i, h - o.direction * (o.t - 76) * i * 0.04, 0.65, { rot: i, tint })
      v.object('spear', o.x + d * 2.6, h, 0.98, { tint: red })
    }
    v.kit('ring', o.x, h, 5, 1.35, { tint: gold, a: 0.97 })
  }
  v.kit('arrow', o.x, y - o.direction * 3.6, 1, 1, {
    rot: o.direction < 0 ? Math.PI : 0,
    tint: o.cut ? red : gold,
    a: 0.95,
  })
  v.rig(
    'courier',
    g.ready ? { clip: 'scythe.open', k: 1 - g.ready / 24 } : { clip: 'fall', t: R.act / 2 },
    x,
    y - 0.86,
    1,
    1,
    { a: 1 },
    1.45,
  )
  if (g.ready) v.kit('ring', x, y, 6, 3, { tint: cyan, a: g.ready / 24 })
  for (let i = 0; i < o.count; i++)
    v.kit('hex', (i - (o.count - 1) / 2) * 0.7, y + 5.8, 0.56, 0.63, {
      a: i < g.marks ? 1 : 0.35,
      tint: i < g.marks ? gold : cyan,
    })
}
