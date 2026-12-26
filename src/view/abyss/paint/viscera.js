globalThis.Viscera = (() => {
  const ink = {
    blood: '#a70628',
    mud: '#70412a',
    slime: '#96c925',
    fire: '#ff952b',
    acid: '#d1f63c',
    stone: '#aa917c',
    bone: '#efd3a4',
    bolt: '#ff624a',
  }
  const shine = { blood: '#ff715e', mud: '#c29363', slime: '#ebff92' }
  function terrain(c, s, r, w, images, tile, glow, _line) {
    const t = s.tick / 120,
      a = s.sites?.[r.n] || {},
      b = s.flow?.basins[r.n]
    const beat = Math.cos(
      (Math.PI * 2 * (s.tick - (s.lastBeat || 0))) / Math.max(36, (s.beatAt || 100) - (s.lastBeat || 0)),
    )
    const recoil = a.recoil > s.tick
    function item(id, x, y, width, height = width * 0.66) {
      tile(c, 'viscera', id, x - width / 2, y - height, width, height)
    }
    if (!a.spent)
      switch (r.feature) {
        case 'idol': {
          c.save()
          c.translate(42 * (a.shift || 0), 0)
          if (a.shake > s.tick) c.translate(Math.sin(s.tick) * 4, 0)
          tile(c, 'idols', r.i, -143, -182, 286, 190)
          if (b?.open) glow(c, 0, -75, 32 + beat * 6, '#ff3136')
          for (let j = 0; j < (a.cracks || 0); j++) {
            const x = (j - 1) * 52
            c.art('claws', x, -115, 40, 89)
          }
          c.restore()
          break
        }
        case 'wall': {
          const pressure = Math.sin(s.tick / 34)
          for (const side of [-1, 1]) {
            c.save()
            c.scale(-side, 1)
            item(0, recoil ? -220 : -121 + pressure * 32, 15, 245 + pressure * 20, 204)
            c.restore()
          }
          break
        }
        case 'hive':
          item(1, 0, 6, 185, 110 + beat * 5)
          glow(c, 22, -68, 28 + beat * 10, '#d6ed68')
          break
        case 'bones':
          item(2, 0, 8, 239, 131 + beat * 3)
          break
        case 'vein': {
          const size = 175 + Math.pow(Math.max(0, Math.cos(t * 7)), 5) * 31
          item(3, 0, 4, size)
          glow(c, 0, -50, 42 + beat * 12, '#ce1122')
          break
        }
        case 'iceHand':
        case 'hand': {
          const reach = Math.max(0, Math.min(1, ((s.tick % 240) - 74) / 71, (240 - (s.tick % 240)) / 40))
          item(4, 18 * beat, 20, 165, b?.ice > s.tick ? 36 : 48 + reach * 94)
          break
        }
        case 'gut': {
          const squeeze = recoil ? 0 : Math.min(1, (s.tick % 240) / 196)
          item(5, 0, 45, 432 - 135 * squeeze, 248)
          for (const d of [-1, 1]) c.prop('slime', d * 98, -115 + beat * 11, 13, 40 + beat * 22)
          break
        }
        case 'garden': {
          item(6, 0, 12, 312)
          for (let j = 0; j < 22; j++) {
            const f = (j / 22 + t * 1.3) % 1
            c.prop('drop', 50 + 7 * Math.sin(j), -111 + f * 110, 5, 10, '#9cf9ef')
          }
          for (let j = 0; j < 7; j++) {
            const x = Math.sin(t + j * 18) * (a.wash > s.tick ? 191 : 121),
              y = -99 + 45 * Math.cos(t * 2 + j)
            glow(c, x, y, 18, '#60ffec')
            c.prop('butterfly', x, y, 16 + 9 * Math.sin(t * 20 + j), 15)
          }
          break
        }
        case 'gas':
          item(8, 0, 4, 145)
          for (let j = 0; j < 8; j++)
            glow(c, 32 * Math.sin(j + t), -80 - ((t * 43 + j * 12) % 88), 27, a.ignition ? '#ff6022' : '#abc754')
          break
      }
    if (r.pool) {
      item(7, -126, -113, 135)
      if (b?.open) glow(c, -126, -135, 25 + beat * 6, shine[r.pool])
    }
    if (!b) return
    const kind = Flow.material(b)
    const depth = Flow.total(b) / r.w
    if (depth < 0.006) return
    c.save()
    c.scale(1, Math.min(1.6, 0.18 + 3.2 * depth))
    if (b.ice > s.tick) {
      c.prop('ice', 0, 4, w, 30)
    } else
      Pools.draw(
        c,
        kind,
        ((t * { blood: 0.65, slime: 0.45, mud: 0.28 }[kind] + r.n) % 1) * Math.PI * 2,
        w,
        s.fluids?.[r.n],
      )
    c.restore()
    if (b.charge > s.tick) {
      c.prop('shock', 0, -12, w, 42, '#b6fcff')
    }
    for (let j = 0; j < (b.bones || 0); j++) {
      const x = (w / 2 - 28) * Math.sin(t * 0.6 + j * 12)
      c.prop('ice', x, -8, 18, 22 + beat * 3, ink.bone)
    }
  }
  function actors(c, s, px, screen, images, glow, _line, text) {
    c.save()
    c.lineCap = 'round'
    const tick = s.tick
    for (const p of s.flow?.drops || []) {
      const x = px(p.x),
        y = screen(p.y)
      const dx = p.vx * (p.jet ? 1.1 : 1.45),
        dy = p.vy * (p.jet ? 1.1 : 1.45)
      const width = Math.max(2, Math.min(20, 72 * Math.sqrt(p.volume)))
      c.save()
      c.translate(x, y)
      c.rotate(Math.atan2(dy, dx) - Math.PI * 0.5)
      c.prop('drop', 0, 0, width * 1.2, Math.max(width, Math.hypot(dx, dy)), ink[p.kind])
      c.prop('spark', 0, -width * 0.18, width * 0.75, width, p.charge > tick ? '#89fcff' : shine[p.kind])
      if (p.debris) c.prop('ice', 0, 0, 15, 17, ink.bone)
      c.restore()
    }
    for (const p of s.fragments || []) {
      const x = px(p.x),
        y = screen(p.y)
      c.globalAlpha = Math.min(1, (110 - p.age) / 22)
      if (['fire', 'bolt', 'acid'].includes(p.kind)) glow(c, x, y, 26, ink[p.kind])
      const length = p.kind === 'bone' ? 9 : 4
      c.save()
      c.translate(x, y)
      c.rotate(p.age * 0.14)
      c.prop(p.kind === 'bone' ? 'ice' : 'drop', 0, 0, length * 1.8, length * 2.4, ink[p.kind])
      c.restore()
    }
    c.globalAlpha = 1
    for (const f of s.foes || []) {
      const e = Cast[f.id]
      const frame = e.frames[f.frame === 1 ? Math.floor(tick / 14) % 2 : f.frame]
      const x = px(f.x),
        y = screen(f.y)
      const size = frame.size * (f.small ? 40 : 52)
      c.save()
      c.translate(x, y + Math.sin(tick / 16 + e.id) * 3)
      c.scale(f.dir, 1)
      if (f.gold) c.filter = 'sepia(1) saturate(4) brightness(1.5)'
      if (f.surfing) c.prop('wave', 0, 2, 76, 14)
      if (f.trapped) glow(c, 0, -10, 40, '#875325')
      if (f.frame === 2) glow(c, 0, -44, 52 + 8 * Math.sin(tick * 0.3), f.stun ? '#81deff' : '#ff592d')
      c.rotate(f.stun ? 0.24 : f.frame === 3 ? 0.12 : 0)
      c.drawImage(images[e.sheet], ...frame.rect, -size * frame.pivot[0], -size * frame.pivot[1], size, size)
      c.restore()
      if (!f.small && Math.abs(f.y - s.y) < 2 && (!f.hunter || !s.foes.some((q) => q !== f && Math.abs(q.x - f.x) < 3)))
        text(c, e.name, x, y - size - 6, 17)
    }
    c.restore()
  }
  // The player renderer supplies the current traveller, including reflections.
  function courier() {}
  return { terrain, actors, courier }
})()
