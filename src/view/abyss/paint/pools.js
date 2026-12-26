globalThis.Pools = (() => {
  const colors = { blood: '#d5374f', slime: '#c7fa42', mud: '#b7926a' }
  function draw(c, kind, a, w) {
    c.prop(kind, 0, 5, w, 39)
    c.prop('surface', 0, -8 + Math.sin(a) * 2, w, 14, colors[kind])
    c.prop('caustic', 0, 3, w * 0.76, 17, colors[kind])
  }
  function contact(c, s, px, screen) {
    for (const mark of s.splashes || []) {
      const r = Descent.rowAt(mark.n),
        t = (s.tick - mark.tick) / 90,
        x = px(mark.x),
        y = screen(r.y)
      if (t < 0 || t > 1) continue
      c.save()
      c.globalAlpha = 1 - t
      const size = (mark.power ?? 1) * 130 * Math.sin(Math.PI * Math.sqrt(t))
      c.prop('spray', x, y - size * 0.32, size * 1.4, size * 0.8, colors[mark.kind ?? r.pool])
      c.restore()
    }
  }
  return { draw, contact }
})()
