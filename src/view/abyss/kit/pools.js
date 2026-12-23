globalThis.Pools = (() => {
  const colors = {
    blood: ["#280415", "#83051e", "#da1735", "#ffb29b"],
    slime: ["#082b2a", "#47760e", "#b3e730", "#f4ffa0"],
    mud: ["#21161a", "#563123", "#9b653e", "#d3a373"],
  };
  const tau = Math.PI * 2;
  function oval(c, x, y, w, h, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, tau);
    c.fill();
  }
  function draw(c, kind, a, w, field) {
    const [dark, body, lit, shine] = colors[kind];
    const sticky = kind === "slime",
      mud = kind === "mud";
    c.save();
    c.scale(w / 480, 1);
    const pulse = kind === "blood" ? Math.pow((1 + Math.sin(a * 2)) / 2, 6) : 0;
    const level = (x) =>
      Fluid.sample(field, 0.5 + x / 480) * 42 +
      Math.sin(x * 0.054 + a) * 3 +
      Math.sin(x * 0.107 - a * 2) * 1.7 -
      pulse * 5;
    const surface = c.createLinearGradient(0, -23, 0, 26);
    for (const [p, col] of [
      [0, lit],
      [0.3, body],
      [0.52, dark],
      [0.67, lit],
      [0.82, body],
      [1, dark],
    ])
      surface.addColorStop(p, col);
    c.beginPath();
    for (let x = -240; x <= 240; x += 4)
      c.lineTo(x, level(x) - 16 * Math.sqrt(1 - (x / 240) ** 2));
    for (let x = 240; x >= -240; x -= 4)
      c.lineTo(x, level(x) + 22 * Math.sqrt(1 - (x / 240) ** 2));
    c.closePath();
    c.fillStyle = surface;
    c.fill();
    c.save();
    c.clip();
    for (let j = 0; j < 65; j++) {
      const x = 225 * Math.sin(39 * j) + 9 * Math.sin(a + j);
      const y = level(x) + 15 * Math.cos(j * 7);
      oval(
        c,
        x,
        y,
        3 + (j % 16),
        1 + (j % 3) * 0.4,
        j % 5 === 0 ? shine : body,
      );
    }
    c.restore();
    for (let j = 0; j < 15; j++) {
      const x = -215 + j * 31 + 6 * Math.sin(31 * j);
      const y = level(x) + 14 * Math.sqrt(1 - (x / 240) ** 2);
      const f = (a / tau + j * 0.371) % 1;
      const length =
        (sticky ? 83 : mud ? 15 : 47) * (0.34 + 0.66 * Math.sin(j * 12) ** 2);
      const tip = y + length * (0.55 + 0.45 * Math.sin(a + j));
      const width = (mud ? 16 : sticky ? 9 : 5) + 3 * Math.sin(a + j);
      const gloss = c.createLinearGradient(x - width, 0, x + width, 0);
      gloss.addColorStop(0, dark);
      gloss.addColorStop(0.42, body);
      gloss.addColorStop(0.7, lit);
      gloss.addColorStop(1, dark);
      c.fillStyle = gloss;
      c.beginPath();
      c.moveTo(x - width * 1.7, y - 4);
      c.bezierCurveTo(x, y, x - width * 0.6, tip - 9, x - width * 0.55, tip);
      c.bezierCurveTo(
        x - width * 0.55,
        tip + width,
        x + width * 0.55,
        tip + width,
        x + width * 0.55,
        tip,
      );
      c.quadraticCurveTo(x + width * 0.16, y, x + width * 1.7, y - 4);
      c.fill();
      oval(c, x + 2, tip, 1.5, 3, shine);
      if (!mud && j % 3 === 0) {
        c.save();
        c.globalAlpha = 1 - f;
        oval(c, x, tip + 8 + 120 * f * f, 4, 7, lit);
        c.restore();
      }
      const bx = x + 8,
        by = level(x) - 6;
      const radius =
        (mud ? 14 : sticky ? 11 : 6) *
        Math.sin(Math.min(1, f * 1.22) * Math.PI);
      if (radius > 0.1) {
        oval(c, bx, by, radius * 1.32, radius, dark);
        oval(c, bx, by - 1, radius, radius * 0.95, body);
        oval(
          c,
          bx - radius * 0.35,
          by - radius * 0.6,
          radius * 0.35,
          radius * 0.16,
          shine,
        );
      } else if (f > 0.81) {
        c.strokeStyle = lit;
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(bx, by, 3 + 65 * (f - 0.81), 2, 0, 0, tau);
        c.stroke();
      }
    }
    c.restore();
  }
  function contact(c, s, px, screen) {
    for (const mark of s.splashes || []) {
      const r = Descent.rowAt(mark.n);
      const [dark, body, lit, shine] = colors[mark.kind ?? r.pool];
      const f = (s.tick - mark.tick) / 90;
      const x = px(mark.x),
        y = screen(r.y);
      const power = mark.power ?? 1;
      c.save();
      c.globalAlpha = 1 - f;
      if (s.tether?.n === r.n && mark.action === "jump" && f < 0.39) {
        for (const sign of [-1, 1]) {
          c.lineWidth = 7 - 14 * f;
          c.strokeStyle = lit;
          c.beginPath();
          c.moveTo(x + sign * 12, y);
          c.quadraticCurveTo(x, y - 12, px(s.x) + sign * 6, 385);
          c.stroke();
        }
      }
      if (mark.kind === "mud") oval(c, x, y, 14, 6, dark);
      c.lineWidth = 2;
      c.strokeStyle = shine;
      c.beginPath();
      c.ellipse(x, y, 5 + f * 72 * power, 3 + f * 8, 0, 0, tau);
      c.stroke();
      for (let j = 0; j < 14; j++) {
        const dx = Math.sin(j * 31) * f * 170 * power;
        const dy = f * (435 * f - 205 - 148 * Math.sin(j * 13)) * power;
        if (dy > 10) continue;
        const size = (mark.kind === "mud" ? 6 : 3) * power;
        oval(c, x + dx, y + dy, size, size * 1.45, j % 2 ? body : lit);
        oval(c, x + dx - 1, y + dy - 2, 1, 1, shine);
      }
      c.restore();
    }
  }
  return { draw, contact };
})();
