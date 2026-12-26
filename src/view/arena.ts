import { art } from './illustrations.ts'
import { memories as CIRCLES } from '../abyss/arena.ts'
import type { View } from './scene.ts'
import type { S, Sup } from '../sim/kit.ts'
import { beat, ledges, flying, memoryIndex, type Arena } from '../abyss/arena.ts'
import type { Boss } from '../sim/types.ts'
import { bossPose } from './anim.ts'
const oath = new URL('./gravity-art/oath.png', import.meta.url).href
const mask = new URL('./gravity-art/fallen.png', import.meta.url).href
export function fallen(v: View, x: number, y: number, face: number, frame: number, a = 1) {
  const tex = v.assets.get(mask)
  if (!tex) return
  const w = tex.w / 3,
    h = tex.h / 3
  v.b.quad(tex, w * (frame % 3), h * Math.floor(frame / 3), w, h, x, y, 2.95, 2.95, { flipX: face < 0, a })
}
const colours = [0x8cfff8, 0xf2a7d0, 0xc7d17c, 0xffcd72, 0xff7564, 0xca9af5, 0xe14354, 0x8be7cb, 0x9fddff]
export function arenaView(v: View, S: S, a: Arena, world: string) {
  const b = S.R.boss!,
    t = beat(a),
    sc = v.assets.scene(world),
    tex = v.assets.get(oath)
  const c = a.c === 9 ? memoryIndex(a) : a.c,
    tint = colours[c]!,
    y = b.by
  const floors: Sup[] = []
  ledges(S, floors, a)
  if (flying(a)) {
    if (a.c === 9) {
      const next = CIRCLES[Math.max(c - 1, 0)]
      if (c > 0) v.assets.get('art/' + next + '/sky.webp')
      const sky = v.assets.get('art/' + CIRCLES[c] + '/sky.webp')
      if (sky) {
        const k = (a.ascent % 132) / 132
        const h = Math.max(v.vh * 1.45, (v.vw * sky.h) / sky.w)
        const offset = v.o.calm ? 0 : (0.5 - k) * (h - v.vh)
        v.b.quad(sky, 0, 0, sky.w, sky.h, 0, v.y + offset, (h * sky.w) / sky.h, h, {
          a: 0.66 * Math.min(1, k * 7, (1 - k) * 7),
          tint,
        })
      }
    }
    v.fill(-15, y - 4, 15, y + 19, tint, 0.09)
    for (let i = 0; i < 52; i++) {
      const k = (i * 13.4 + (v.o.calm ? 0 : a.t * (0.04 + (i % 4) * 0.04))) % 23
      const x = -14 + ((i * 8.12) % 28),
        h = y + (a.c === 9 ? 17 - k : k - 5)
      art(v, 'feather', x, h, 0.34, 0.56 + (i % 5) * 0.19, { tint, a: 0.41, rot: Math.sin(i + t * 0.01) })
    }
    if (a.c === 9)
      for (let j = 0; j < 9; j++)
        v.kit('ring', (j - 4) * 1.15, y + 12.4, 0.85, 0.85, { tint: colours[8 - j]!, a: j * 132 < a.ascent ? 1 : 0.2 })
  }
  for (const p of floors) {
    if (a.c === 1 && p.i && tex) {
      v.b.quad(tex, tex.w / 2, tex.h / 2, tex.w / 2, tex.h / 2, (p.x0 + p.x1) / 2, p.y - 0.8, 10, 5, {
        flipX: p.i === 1,
      })
      v.line(p.x0, p.y, p.x1, p.y, 0.06, tint, 0.9)
    } else if (sc) v.shelf(sc, p, a.c === 4 ? -1 : 1, 1, 0)
    if ((a.c === 3 || a.c === 8) && a.breakAt === p.i && t < 80)
      art(v, 'claws', (p.x0 + p.x1) / 2, p.y - 0.43, p.x1 - p.x0, 1, { tint: 0xff5233, a: 0.4 + t / 145 })
  }
  if (a.c !== 0 || !serpent(v, b, a.t)) {
    const pose = bossPose(b, S.R.act / 120)
    if (c === 5 || c === 7) v.rig(b.id, pose, -b.x, b.y - b.size / 2, -b.face, 1, { a: 0.66, tint })
    const feet = b.y - b.size / 2
    if (a.c === 2) v.kit('glow', b.x, feet, 7.4, 0.58, { tint: 0x050812, a: 0.94 })
    const lies = a.c === 4 ? v.flood.steer(v, 'wrath', b.x, b.face, 1) : null
    if (lies) v.flood.draw(v, feet, 0, 1)
    v.rig(b.id, pose, b.x, b.id === 'nadir' ? b.y : feet + (lies?.lift ?? 0) - (a.c === 2 ? 0.13 : 0), b.face, 1, {
      flash: b.hurtT / 14,
      rot: lies?.tilt ?? 0,
    })
    if (lies) {
      v.flood.spray(v, b.x, feet, b.face, 1)
      v.flood.draw(v, feet, 1, 1)
    }
    if (c === 5) v.kit('ring', b.x, b.y, 4, 4, { tint: 0xffbc55, a: 0.9 })
  }
  if (t >= 80 && t < 106 && !v.o.calm) {
    const k = (t - 80) / 26
    for (let i = 0; i < 14; i++) {
      const theta = (i * Math.PI) / 7
      const r = 1 + 3 * k
      v.kit('dot', a.aim + Math.cos(theta) * r, a.ay + Math.sin(theta) * r - k * k, 0.19, 0.33, {
        tint,
        a: 1 - k,
        rot: theta,
        add: 0.7,
      })
    }
  }
  if (a.cycle && t >= 92 && t < a.cycle - 8) {
    v.kit('ring', b.x, b.y, b.size + 0.9, b.size + 0.9, { tint: 0xffdb86, a: 0.58 })
  }
  if (t < 92) {
    const r = t < 80 ? 3.3 + (80 - t) * 0.065 : 3.3
    v.kit('ring', a.aim, a.ay, r, r, { tint: 0xff6242, a: 0.9 })
    v.kit('glow', a.aim, a.ay, 4, 4, { tint: 0xff4433, a: t < 80 ? 0.22 : 0.97, add: 1 })
    v.line(c === 7 ? -b.x : b.x, b.y, a.aim, a.ay, 0.045, 0xff944c, 0.55)
  }
}

// The arena is released on the killing blow. Retain the last coil through
// the defeat so the serpent never changes back into the ferryman.
export function serpent(v: View, b: Boss, tick: number, death = 0) {
  const tex = v.assets.get(oath)
  if (!tex) return false
  const drop = v.o.calm ? 0 : death * death
  const y = b.y - 1.42 * drop
  const opacity = Math.min(1, (1 - death) * 3.5)
  for (let i = 12; i > 0; i--) {
    const phase = (tick - i * 10) / 45
    const x = b.x + Math.sin(phase) * Math.min(4, i * 0.6) * (1 - drop)
    const h = y + i * 1.15 * (1 - drop)
    v.b.quad(tex, 0, tex.h / 2, tex.w / 2, tex.h / 2, x, h, 3.6, 3.2, {
      rot: Math.sin(phase) * 0.32 + drop * i * 0.1,
      a: opacity * (1 - drop),
    })
  }
  v.b.quad(tex, tex.w / 2, 0, tex.w / 2, tex.h / 2, b.x, y, 5, 5, {
    flash: v.o.calm ? 0 : b.hurtT / 14,
    flipX: b.face > 0,
    rot: Math.sin(tick / 45) * 0.15 + drop * b.face * 0.62,
    a: opacity,
    gray: death * 0.85,
  })
  return true
}
